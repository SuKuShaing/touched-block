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
}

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
    isNum(r.nextAt)
  );
}

const expired = (r: PendingRun, now: number) => now - r.localStart > MAX_RUN_AGE_MS || r.localStart - now > MAX_RUN_AGE_MS;

function parseCounted(raw: string | null, now: number): { runs: PendingRun[]; dropped: boolean } {
  if (!raw) return { runs: [], dropped: false };
  try {
    const d = JSON.parse(raw) as { v?: unknown; runs?: unknown };
    if (!d || d.v !== 1 || !Array.isArray(d.runs)) return { runs: [], dropped: true };
    const runs = d.runs.filter(validRun).filter((r) => !expired(r, now));
    return { runs, dropped: runs.length !== d.runs.length };
  } catch {
    return { runs: [], dropped: true };
  }
}

/** Lee la cola del texto guardado (lo inválido o vencido se descarta). Nunca lanza. */
export const parsePending = (raw: string | null, now = Date.now()): PendingRun[] => parseCounted(raw, now).runs;

const serialize = (runs: PendingRun[]) => JSON.stringify({ v: 1, runs });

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
function persist(runs: PendingRun[]): boolean {
  const ok = write(runs);
  // solo si quedó guardado (si no, quien escucha volvería a leer lo mismo y a intentar guardarlo)
  if (ok) emit();
  return ok;
}

function write(runs: PendingRun[]): boolean {
  try {
    if (runs.length === 0) {
      storage.remove(PEND_KEY);
      return storage.get(PEND_KEY) === null;
    }
    const json = serialize(runs);
    storage.set(PEND_KEY, json);
    return storage.get(PEND_KEY) === json;
  } catch {
    return false;
  }
}

/** La cola guardada, sin las vencidas (si había vencidas, se borran del almacenamiento). */
export function loadPending(now = Date.now()): PendingRun[] {
  let raw: string | null = null;
  try {
    raw = storage.get(PEND_KEY);
  } catch {
    return [];
  }
  const { runs, dropped } = parseCounted(raw, now);
  if (dropped) persist(runs);
  return runs;
}

/**
 * Agrega (o reemplaza, por runId) una partida. Tope: MAX_RUNS y MAX_CHARS, sacando primero las más
 * viejas; una sola partida de hasta MAX_SINGLE_CHARS se acepta si queda sola. Devuelve si quedó
 * guardada (si no, igual se envía desde la memoria, como antes).
 */
export function enqueue(rec: PendingRun, now = Date.now()): boolean {
  if (expired(rec, now)) return false;
  const all = loadPending(now);
  const prev = all.find((r) => r.runId === rec.runId);
  const item: PendingRun = prev ? { ...rec, attempts: Math.max(rec.attempts, prev.attempts) } : rec;
  const alone = serialize([item]).length;
  if (alone > MAX_SINGLE_CHARS) return false;
  // las demás, de la más vieja a la más nueva
  const others = all.filter((r) => r.runId !== rec.runId).sort((a, b) => a.localStart - b.localStart);
  const build = () => [...others, item];
  if (alone > MAX_CHARS) others.length = 0;
  while (others.length > 0 && (others.length + 1 > MAX_RUNS || serialize(build()).length > MAX_CHARS)) others.shift();
  if (persist(build())) return true;
  // no cupo (cupo del navegador compartido con las demás claves): se saca la más vieja y se prueba otra vez
  if (others.length > 0) {
    others.shift();
    if (persist(build())) return true;
  }
  return false;
}

/** Saca una partida de la cola. */
export function removePending(runId: string, now = Date.now()) {
  const all = loadPending(now);
  const rest = all.filter((r) => r.runId !== runId);
  if (rest.length !== all.length) persist(rest);
}

function updatePending(runId: string, patch: Partial<PendingRun>, now: number) {
  const all = loadPending(now);
  const i = all.findIndex((r) => r.runId === runId);
  if (i < 0) return;
  all[i] = { ...all[i], ...patch };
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
 * - `wait`: falta la sesión de la cuenta con que se jugó (401); se espera sin gastar un intento.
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

/**
 * Manda el finish de una partida (un solo envío a la vez por partida en este cliente: si ya se está
 * enviando, devuelve esa misma promesa). Con 2xx la saca de la cola; con un error la deja para
 * reintentar o la descarta según `classifyFailure`, y lanza el error.
 */
export function sendPending(rec: PendingRun): Promise<RunResult> {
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
      afterFailure(rec, e);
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

function afterFailure(rec: PendingRun, e: unknown) {
  const now = Date.now();
  const kind = classifyFailure(e);
  if (kind === 'wait') return;
  if (kind !== 'retry') return removePending(rec.runId, now);
  const stored = loadPending(now).find((r) => r.runId === rec.runId);
  const attempts = Math.max(stored?.attempts ?? 0, rec.attempts) + 1;
  rec.attempts = attempts;
  if (attempts >= MAX_ATTEMPTS) return removePending(rec.runId, now);
  const nextAt = now + backoffMs(attempts, e);
  rec.nextAt = nextAt;
  updatePending(rec.runId, { attempts, nextAt }, now);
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
  return sendPending(rec);
}

// ---------------------------------------------------------------- reenvío en segundo plano

export interface FlushHandlers {
  /** El servidor respondió 2xx a un reenvío. */
  onSent(rec: PendingRun, res: RunResult): void | Promise<void>;
  /** API vieja: 409 run_already_finished (ya se había enviado). */
  onAlready?(rec: PendingRun): void;
}

let flushing: Promise<void> | null = null;

/**
 * Reenvía, una por una, las partidas de la cola que ya tocan y que se pueden mandar con la sesión
 * actual. Si ya hay un reenvío en curso, devuelve ese.
 */
export function flushPending(h: FlushHandlers): Promise<void> {
  if (!flushing) {
    flushing = (async () => {
      for (const rec of loadPending()) {
        if (inflight.has(rec.runId) || rec.nextAt > Date.now() || !canSendWith(rec, session.get())) continue;
        // pudo enviarse (y salir de la cola) mientras se reenviaba la anterior
        if (!loadPending().some((r) => r.runId === rec.runId)) continue;
        let res: RunResult;
        try {
          res = await sendPending(rec);
        } catch (e) {
          if (classifyFailure(e) === 'already') {
            try {
              h.onAlready?.(rec);
            } catch {}
          }
          continue;
        }
        try {
          await h.onSent(rec, res);
        } catch {}
      }
    })().finally(() => (flushing = null));
  }
  return flushing;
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
  listeners.clear();
}
