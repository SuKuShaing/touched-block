import type { TapInput } from '@tb/engine';
import { ApiError } from '@/api/client';
import { finishRun } from '@/api/endpoints';
import { type SessionState, session } from '@/api/session';
import type { RunModeName, RunResult } from '@/api/types';
import { storage } from '@/platform/storage';

/**
 * Cola persistente de partidas por enviar (POST /runs/:id/finish).
 *
 * Antes de mandar el finish, la partida queda guardada en `tb_pend1`; se borra cuando el servidor
 * responde 2xx (o con un error definitivo). Si falla la red o el servidor, o se cierra la app, la
 * partida se reenvía después (`flushPending`, desde `usePendingRunsFlush`). El finish del servidor
 * es idempotente para el dueño: repetirlo devuelve el mismo resultado.
 *
 * No se lleva en la mudanza desde la web vieja (son partidas de menos de 2 h y no caben en su tope).
 */
export const PEND_KEY = 'tb_pend1';
/** Más vieja que esto (desde que respondió POST /runs) ya no sirve: el servidor la rechaza por `expired`. */
export const MAX_RUN_AGE_MS = 2 * 60 * 60 * 1000;
/** Tope normal de la cola: partidas y caracteres de JSON (localStorage tiene ~5 MB para todo). */
export const MAX_RUNS = 3;
export const MAX_CHARS = 1_500_000;
/** Excepción: una sola partida muy larga se guarda hasta este tamaño si es la única de la cola. */
export const MAX_SINGLE_CHARS = 2_600_000;
/** Intentos fallidos (red, 5xx, 429) antes de descartarla. */
export const MAX_ATTEMPTS = 8;
/** Espera antes del siguiente intento, según los fallidos hasta ahora (el último se repite). */
export const BACKOFF_MS = [10_000, 30_000, 120_000, 300_000, 600_000] as const;
/** Mínimo a esperar tras un 429 (el cliente no lee Retry-After). */
export const RATE_LIMIT_WAIT_MS = 60_000;
/** Tras un 401 del servidor: esperar esto (sin gastar intento) o a que cambie la sesión. */
export const AUTH_WAIT_MS = 60_000;

export interface PendingRun {
  runId: string;
  mode: RunModeName;
  /** Cuenta con que se jugó (null: invitado, con `claimToken`). Solo se envía con esa sesión. */
  userId: string | null;
  claimToken?: string;
  /** `startedAt` de POST /runs (hora del servidor). */
  startedAt: string;
  /** Date.now() al llegar la respuesta de POST /runs: de aquí se cuentan las 2 h. */
  localStart: number;
  killed: number;
  missed: number;
  inputs: TapInput[];
  /** Reto diario: fecha del reto. */
  dailyDate?: string;
  attempts: number;
  /** No reintentar antes de esto (Date.now()). */
  nextAt: number;
  /** La espera es por un 401 del servidor: un cambio de sesión la adelanta. */
  authWait?: boolean;
  /**
   * Tipo del último fallo reintentable: `net` (sin respuesta, status 0), `server` (5xx) o `rate`
   * (429). Decide si volver la conexión o abrir la app adelantan la espera (ver `FlushOptions`).
   * Opcional: las colas guardadas antes no lo traen (y entonces se espera `nextAt`, como antes).
   */
  lastFail?: FailKind;
}

export type FailKind = 'net' | 'server' | 'rate';

// ---------------------------------------------------------------- almacenamiento

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

function validRun(x: unknown): x is PendingRun {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  return (
    isStr(r.runId) &&
    isStr(r.mode) &&
    (r.userId === null || isStr(r.userId)) &&
    (r.claimToken === undefined || isStr(r.claimToken)) &&
    isStr(r.startedAt) &&
    isNum(r.localStart) &&
    isNum(r.killed) &&
    isNum(r.missed) &&
    Array.isArray(r.inputs) &&
    (r.dailyDate === undefined || isStr(r.dailyDate)) &&
    isNum(r.attempts) &&
    isNum(r.nextAt) &&
    (r.authWait === undefined || typeof r.authWait === 'boolean') &&
    // cualquier texto: un valor que esta versión no conoce no descarta la partida, solo no adelanta nada
    (r.lastFail === undefined || typeof r.lastFail === 'string')
  );
}

const expired = (r: PendingRun, now: number) => now - r.localStart > MAX_RUN_AGE_MS || r.localStart - now > MAX_RUN_AGE_MS;

interface Parsed {
  runs: PendingRun[];
  /** Había algo inválido o vencido (se reescribe sin eso). */
  dropped: boolean;
  /** Formato de una versión futura (`v` > 1): no se entiende, pero tampoco se borra ni se pisa. */
  foreign: boolean;
}

function parseCounted(raw: string | null, now: number): Parsed {
  if (!raw) return { runs: [], dropped: false, foreign: false };
  try {
    const d = JSON.parse(raw) as { v?: unknown; runs?: unknown };
    if (d && isNum(d.v) && d.v > 1) return { runs: [], dropped: false, foreign: true };
    if (!d || d.v !== 1 || !Array.isArray(d.runs)) return { runs: [], dropped: true, foreign: false };
    const runs = d.runs.filter(validRun).filter((r) => !expired(r, now));
    return { runs, dropped: runs.length !== d.runs.length, foreign: false };
  } catch {
    return { runs: [], dropped: true, foreign: false };
  }
}

/** Lee la cola del texto guardado (lo inválido o vencido se descarta). Nunca lanza. */
export const parsePending = (raw: string | null, now = Date.now()): PendingRun[] => parseCounted(raw, now).runs;

/*
 * Formato guardado: {"v":1,"w":"<marca>","runs":[…]}. Cada partida se pasa a JSON una sola vez
 * (`encode`) y el texto final se arma uniendo esos pedazos: una partida larga ocupa cientos de kB y
 * volver a serializar la cola entera en cada paso trababa el final de la partida en Android.
 * `w` cambia en cada escritura: así basta comparar el comienzo (y el largo) de lo que se lee de
 * vuelta para saber si storage.set guardó, sin comparar todo el texto.
 */
const MARK_LEN = 10;
const head = (w: string) => '{"v":1,"w":"' + w + '","runs":[';
const TAIL = ']}';
/** Largo fijo de lo que no son partidas (cabecera con la marca y cierre). */
const OVERHEAD = head('x'.repeat(MARK_LEN)).length + TAIL.length;

const encode = (r: PendingRun) => JSON.stringify(r);
/** Largo del JSON guardado para estas partidas ya codificadas (sin armarlo). */
const sizeOf = (parts: string[]) => parts.reduce((n, p) => n + p.length, OVERHEAD + Math.max(parts.length - 1, 0));

let markSeq = 0;
function newMark(): string {
  markSeq = (markSeq + 1) % 1296;
  const rnd = Math.floor(Math.random() * 36 ** 8).toString(36).padStart(8, '0');
  return rnd + markSeq.toString(36).padStart(2, '0');
}

const listeners = new Set<() => void>();

/** Avisa cada vez que cambia la cola guardada (para programar el próximo reenvío). */
export function subscribePending(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

function emit() {
  for (const l of listeners) {
    try {
      l();
    } catch {}
  }
}

/** Guarda la cola y la vuelve a leer para confirmar (storage.set falla en silencio). */
const persist = (runs: PendingRun[]) => persistParts(runs.map(encode));

function persistParts(parts: string[]): boolean {
  const ok = write(parts);
  // solo si quedó guardado (si no, quien escucha volvería a leer lo mismo y a intentar guardarlo)
  if (ok) emit();
  return ok;
}

function write(parts: string[]): boolean {
  try {
    if (parts.length === 0) {
      storage.remove(PEND_KEY);
      return storage.get(PEND_KEY) === null;
    }
    const h = head(newMark());
    const json = h + parts.join(',') + TAIL;
    storage.set(PEND_KEY, json);
    const got = storage.get(PEND_KEY);
    // la marca nueva al comienzo, el mismo largo y el mismo final: es lo que se acaba de guardar
    return got !== null && got.length === json.length && got.startsWith(h) && got.endsWith(parts[parts.length - 1].slice(-64) + TAIL);
  } catch {
    return false;
  }
}

/** Lee la cola guardada (con lo vencido ya sacado del almacenamiento). */
function loadParsed(now: number): Parsed {
  let raw: string | null = null;
  try {
    raw = storage.get(PEND_KEY);
  } catch {
    return { runs: [], dropped: false, foreign: true };
  }
  const p = parseCounted(raw, now);
  if (p.dropped) persist(p.runs);
  return p;
}

/** La cola guardada, sin las vencidas (si había vencidas, se borran del almacenamiento). */
export const loadPending = (now = Date.now()): PendingRun[] => loadParsed(now).runs;

/**
 * Agrega (o reemplaza, por runId) una partida. Tope: MAX_RUNS y MAX_CHARS, sacando primero las más
 * viejas; una sola partida de hasta MAX_SINGLE_CHARS se acepta si queda sola. Devuelve si quedó
 * guardada (si no, igual se envía desde la memoria, como antes).
 */
export function enqueue(rec: PendingRun, now = Date.now()): boolean {
  if (expired(rec, now)) return false;
  const { runs: all, foreign } = loadParsed(now);
  // cola de una versión más nueva de la app: no se pisa (igual se envía desde la memoria)
  if (foreign) return false;
  const prev = all.find((r) => r.runId === rec.runId);
  const item: PendingRun = prev ? { ...rec, attempts: Math.max(rec.attempts, prev.attempts) } : rec;
  const itemJson = encode(item);
  const alone = sizeOf([itemJson]);
  if (alone > MAX_SINGLE_CHARS) return false;
  // las demás, de la más vieja a la más nueva, cada una serializada una sola vez
  const others = all
    .filter((r) => r.runId !== rec.runId)
    .sort((a, b) => a.localStart - b.localStart)
    .map(encode);
  if (alone > MAX_CHARS) others.length = 0;
  let total = sizeOf([...others, itemJson]);
  while (others.length > 0 && (others.length + 1 > MAX_RUNS || total > MAX_CHARS)) total -= others.shift()!.length + 1;
  if (persistParts([...others, itemJson])) return true;
  // no cupo (cupo del navegador compartido con las demás claves): se saca la más vieja y se prueba otra vez
  if (others.length > 0) {
    others.shift();
    if (persistParts([...others, itemJson])) return true;
  }
  return false;
}

/** Saca una partida de la cola (si era la única, solo borra la clave, sin volver a serializar). */
export function removePending(runId: string, now = Date.now()) {
  const all = loadPending(now);
  const rest = all.filter((r) => r.runId !== runId);
  if (rest.length !== all.length) persist(rest);
}

function updatePending(runId: string, patch: Partial<PendingRun>, now: number) {
  const all = loadPending(now);
  const i = all.findIndex((r) => r.runId === runId);
  if (i < 0) return;
  const next: PendingRun = { ...all[i], ...patch };
  if (next.authWait === undefined) delete next.authWait;
  if (next.lastFail === undefined) delete next.lastFail;
  all[i] = next;
  persist(all);
}

/** ¿Esa partida está por enviarse (en la cola o enviándose)? */
export function isPendingRun(runId: string, now = Date.now()): boolean {
  return inflight.has(runId) || loadPending(now).some((r) => r.runId === runId);
}

// ---------------------------------------------------------------- envío

/**
 * Qué hacer con un error del finish:
 * - `retry`: sin respuesta, 5xx o 429; se reintenta con espera creciente.
 * - `wait`: falta la sesión de la cuenta con que se jugó (401); se espera sin gastar un intento
 *   (a que cambie la sesión, o AUTH_WAIT_MS si el 401 vino del servidor).
 * - `already`: 409 run_already_finished de una API anterior al finish idempotente: ya se envió.
 * - `final`: definitivo (400, 403, 404, 410, 413, otro 409, sin API); se descarta.
 */
export type FailureKind = 'retry' | 'wait' | 'already' | 'final';

export function classifyFailure(e: unknown): FailureKind {
  if (!(e instanceof ApiError)) return 'retry';
  if (e.status === 0) return e.code === 'no_api' ? 'final' : 'retry';
  if (e.status === 401) return 'wait';
  if (e.status === 409 && e.code === 'run_already_finished') return 'already';
  if (e.status === 429 || e.status >= 500) return 'retry';
  return 'final';
}

/** Tipo de un fallo reintentable (`retry`); undefined si no es de red, 5xx ni 429. */
export function failKindOf(e: unknown): FailKind | undefined {
  if (!(e instanceof ApiError)) return undefined;
  if (e.status === 0) return 'net';
  if (e.status === 429) return 'rate';
  if (e.status >= 500) return 'server';
  return undefined;
}

/** Espera tras `attempts` intentos fallidos (1 = el primero). */
export function backoffMs(attempts: number, e?: unknown): number {
  const base = BACKOFF_MS[Math.min(Math.max(attempts, 1), BACKOFF_MS.length) - 1];
  return e instanceof ApiError && e.status === 429 ? Math.max(base, RATE_LIMIT_WAIT_MS) : base;
}

/** ¿Se puede mandar ahora? Una partida con cuenta solo con la sesión de esa misma cuenta. */
export function canSendWith(rec: PendingRun, s: SessionState): boolean {
  if (!rec.userId) return true;
  return s.status === 'authed' && s.user?.id === rec.userId;
}

/** Error cuando la sesión no es la de la cuenta con que se jugó (la partida queda esperando). */
export const SESSION_MISMATCH = 'pending_session_mismatch';

const inflight = new Map<string, Promise<RunResult>>();

export interface SendOptions {
  /**
   * Envío adelantado: se mandó antes de `nextAt` solo porque pudo volver la red o se abrió la app
   * (`FlushOptions.networkBack` / `appResumed`). Si vuelve a fallar sin respuesta o con un 5xx, no
   * gasta un intento (ver `afterFailure`).
   */
  early?: boolean;
}

/**
 * Manda el finish de una partida (un solo envío a la vez por partida en este cliente: si ya se está
 * enviando, devuelve esa misma promesa). Con 2xx la saca de la cola; con un error la deja para
 * reintentar o la descarta según `classifyFailure`, y lanza el error.
 */
export function sendPending(rec: PendingRun, opts: SendOptions = {}): Promise<RunResult> {
  const cur = inflight.get(rec.runId);
  if (cur) return cur;
  const p = (async () => {
    if (!canSendWith(rec, session.get())) {
      throw new ApiError(401, SESSION_MISMATCH, 'Inicia sesión con la cuenta con que jugaste para guardar esta partida.');
    }
    try {
      const res = await finishRun(
        rec.runId,
        {
          inputs: rec.inputs,
          killed: rec.killed,
          missed: rec.missed,
          ...(rec.claimToken ? { claimToken: rec.claimToken } : {}),
        },
        // con cuenta, 'required': con 'optional', si la sesión se cae se reenviaría como invitado (403)
        rec.userId ? 'required' : 'optional',
      );
      removePending(rec.runId);
      return res;
    } catch (e) {
      afterFailure(rec, e, opts.early === true);
      throw e;
    }
  })();
  inflight.set(rec.runId, p);
  const clear = () => {
    if (inflight.get(rec.runId) === p) inflight.delete(rec.runId);
  };
  p.then(clear, clear);
  return p;
}

function afterFailure(rec: PendingRun, e: unknown, early: boolean) {
  const now = Date.now();
  const kind = classifyFailure(e);
  if (kind === 'wait') {
    // sesión local de otra cuenta: no se mandó nada; se espera a que cambie la sesión
    if (e instanceof ApiError && e.code === SESSION_MISMATCH) return;
    // 401 del servidor: sin esto se reintentaría cada pocos segundos hasta vencer
    rec.nextAt = now + AUTH_WAIT_MS;
    rec.authWait = true;
    delete rec.lastFail;
    return updatePending(rec.runId, { nextAt: rec.nextAt, authWait: true, lastFail: undefined }, now);
  }
  if (kind !== 'retry') return removePending(rec.runId, now);
  const stored = loadPending(now).find((r) => r.runId === rec.runId);
  const lastFail = failKindOf(e);
  if (early && (lastFail === 'net' || lastFail === 'server')) {
    /*
     * Intento adelantado que vuelve a fallar sin respuesta o con un 5xx: no cuenta para MAX_ATTEMPTS.
     * Si contara, sin red (o con el servidor caído) cambiar de app cada 10 s gastaría los 8 intentos
     * en un minuto y se perdería la partida. Los 5xx tampoco cuentan: perder una partida por abrir la
     * app durante una caída es peor que un reintento de más; un 5xx que se repite siempre igual se
     * descarta con los intentos programados (que sí cuentan) o a las 2 h. La espera se corre desde
     * ahora (y nunca se acorta), así `isDue` cuenta EARLY_RETRY_MIN_MS desde este fallo.
     */
    const attempts = Math.max(stored?.attempts ?? 0, rec.attempts);
    const nextAt = Math.max(stored?.nextAt ?? rec.nextAt, rec.nextAt, now + backoffMs(attempts));
    rec.attempts = attempts;
    rec.nextAt = nextAt;
    delete rec.authWait;
    rec.lastFail = lastFail;
    return updatePending(rec.runId, { attempts, nextAt, authWait: undefined, lastFail }, now);
  }
  const attempts = Math.max(stored?.attempts ?? 0, rec.attempts) + 1;
  rec.attempts = attempts;
  if (attempts >= MAX_ATTEMPTS) return removePending(rec.runId, now);
  const nextAt = now + backoffMs(attempts, e);
  rec.nextAt = nextAt;
  delete rec.authWait;
  if (lastFail) rec.lastFail = lastFail;
  else delete rec.lastFail;
  updatePending(rec.runId, { attempts, nextAt, authWait: undefined, lastFail }, now);
}

/** Lo necesario de una partida terminada para guardarla en la cola. */
export interface FinishedServerRun {
  runId: string;
  mode: RunModeName;
  userId: string | null;
  claimToken?: string;
  startedAt: string;
  localStart: number;
  dailyDate?: string;
}

/**
 * Envío al terminar (y "Reintentar" de la pantalla final): guarda la partida en la cola y la manda.
 * Los errores se lanzan como hasta ahora (la pantalla final los muestra).
 */
export function submitPending(run: FinishedServerRun, r: { inputs: TapInput[]; killed: number; missed: number }): Promise<RunResult> {
  const rec: PendingRun = {
    runId: run.runId,
    mode: run.mode,
    userId: run.userId,
    ...(run.claimToken ? { claimToken: run.claimToken } : {}),
    startedAt: run.startedAt,
    localStart: run.localStart,
    killed: r.killed,
    missed: r.missed,
    inputs: r.inputs,
    ...(run.dailyDate ? { dailyDate: run.dailyDate } : {}),
    attempts: 0,
    nextAt: 0,
  };
  if (!inflight.has(rec.runId)) enqueue(rec);
  const p = sendPending(rec);
  // la pantalla final se encarga del resultado de este envío (aunque lo haya empezado el reenvío)
  uiOwned.add(p);
  return p;
}

/**
 * Envíos cuyo resultado muestra la pantalla final (`submitPending`). Es por promesa, no por partida:
 * un reenvío posterior (después de recargar, o tras un error que la pantalla ya mostró) es otra
 * promesa y sí avisa.
 */
const uiOwned = new WeakSet<Promise<RunResult>>();

// ---------------------------------------------------------------- reenvío en segundo plano

export interface FlushHandlers {
  /** El servidor respondió 2xx a un reenvío. */
  onSent(rec: PendingRun, res: RunResult): void | Promise<void>;
  /** API vieja: 409 run_already_finished (ya se había enviado). */
  onAlready?(rec: PendingRun): void;
}

export interface FlushOptions {
  /** Cambió la sesión: las que esperaban por un 401 del servidor se intentan ya. */
  sessionChanged?: boolean;
  /**
   * Pudo volver la conexión (evento `online`, abrir la app o volver a verla): las que fallaron por red
   * (`lastFail: 'net'`) se intentan ya, sin esperar el resto del intervalo.
   */
  networkBack?: boolean;
  /**
   * Se abrió la app o se volvió a ver: además, las que fallaron por un 5xx se intentan ya. No con
   * `online` (la red del cliente no dice nada del servidor, y en móvil ese evento se repite) ni para
   * un 429 o un 401 (esas esperas se respetan siempre).
   */
  appResumed?: boolean;
}

/**
 * Entre dos intentos adelantados de la misma partida, al menos esto desde el último fallo: abrir y
 * cerrar la app sin red no debe mandar un envío cada pocos segundos. (Un adelantado que vuelve a
 * fallar por red o 5xx no gasta intento; ver `afterFailure`.)
 */
export const EARLY_RETRY_MIN_MS = BACKOFF_MS[0];

/** ¿Toca esta partida ahora? (`nextAt` pasado o una de las excepciones de `opts`). */
export function isDue(rec: PendingRun, opts: FlushOptions = {}, now = Date.now()): boolean {
  if (rec.nextAt <= now) return true;
  if (opts.sessionChanged && rec.authWait) return true;
  if (rec.authWait) return false;
  const early = (opts.networkBack && rec.lastFail === 'net') || (opts.appResumed && (rec.lastFail === 'net' || rec.lastFail === 'server'));
  if (!early) return false;
  // hora del último fallo: nextAt menos la espera que se le dio (red y 5xx no usan la de 429)
  const failedAt = rec.nextAt - backoffMs(rec.attempts);
  return now - failedAt >= EARLY_RETRY_MIN_MS;
}

let flushing: Promise<void> | null = null;
/** Pedidos que llegaron con un reenvío en curso: se juntan y se hace una pasada más al terminar. */
let queued: { h: FlushHandlers; opts: FlushOptions } | null = null;

const mergeOpts = (a: FlushOptions, b: FlushOptions): FlushOptions => {
  const m: FlushOptions = {};
  if (a.sessionChanged || b.sessionChanged) m.sessionChanged = true;
  if (a.networkBack || b.networkBack) m.networkBack = true;
  if (a.appResumed || b.appResumed) m.appResumed = true;
  return m;
};

/**
 * Reenvía, una por una, las partidas de la cola que ya tocan y que se pueden mandar con la sesión
 * actual. Si ya hay un reenvío en curso, el pedido (con sus opciones, juntas con las de otros que
 * lleguen mientras tanto) se hace en una pasada más al terminar ese, y se devuelve la promesa de todo.
 * Si la pantalla final se sumó al mismo envío ("Reintentar"), el resultado lo maneja ella y aquí no
 * se llama a `onSent`.
 */
export function flushPending(h: FlushHandlers, opts: FlushOptions = {}): Promise<void> {
  if (flushing) {
    // no se pierde el aviso (p. ej. `online` mientras corre el reenvío al abrir la app)
    queued = { h, opts: mergeOpts(queued?.opts ?? {}, opts) };
    return flushing;
  }
  flushing = (async () => {
    let next: { h: FlushHandlers; opts: FlushOptions } | null = { h, opts };
    while (next) {
      await flushOnce(next.h, next.opts);
      next = queued;
      queued = null;
    }
  })().finally(() => (flushing = null));
  return flushing;
}

async function flushOnce(h: FlushHandlers, opts: FlushOptions): Promise<void> {
  for (const rec of loadPending()) {
    if (inflight.has(rec.runId) || !isDue(rec, opts) || !canSendWith(rec, session.get())) continue;
    // pudo enviarse (y salir de la cola) mientras se reenviaba la anterior
    if (!loadPending().some((r) => r.runId === rec.runId)) continue;
    let res: RunResult;
    // adelantado: antes de nextAt solo por volver la red o abrir la app (no la espera de un 401)
    const early = rec.nextAt > Date.now() && !rec.authWait;
    const p = sendPending(rec, { early });
    try {
      res = await p;
    } catch (e) {
      if (classifyFailure(e) === 'already') {
        try {
          h.onAlready?.(rec);
        } catch {}
      }
      continue;
    }
    if (uiOwned.has(p)) continue;
    try {
      await h.onSent(rec, res);
    } catch {}
  }
}

/** Cuándo toca el próximo reenvío posible con la sesión actual (null si no hay ninguno). */
export function nextPendingAt(now = Date.now()): number | null {
  let next: number | null = null;
  for (const r of loadPending(now)) {
    if (!canSendWith(r, session.get())) continue;
    if (next === null || r.nextAt < next) next = r.nextAt;
  }
  return next;
}

/**
 * Partida de invitado reenviada: ¿se reclama sola para la cuenta con sesión en este dispositivo?
 * (Decisión provisional: sí, si es válida, reclamable y hay sesión.)
 */
export function shouldAutoClaim(rec: PendingRun, res: RunResult, s: SessionState): boolean {
  return !rec.userId && !!rec.claimToken && res.valid && !!res.claimable && s.status === 'authed' && !!s.user;
}

/** Solo para tests. */
export function resetPendingForTests() {
  inflight.clear();
  flushing = null;
  queued = null;
  listeners.clear();
}
