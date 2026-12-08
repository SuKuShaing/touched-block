import { DICTS, tr } from '@/i18n';
import { runPlatform } from '@/platform/runPlatform';
import { storage } from '@/platform/storage';
import { type UnlockState, dailyVisible } from './daily';
import { SITE_URL } from './shareText';

/**
 * Reto a un amigo (plan, fase 3.3): el enlace, sus textos y el código pendiente mientras se ve
 * el tutorial. Funciones puras salvo las de `tb_reto1` (almacenamiento, con try/catch).
 */

/** Parámetro del enlace: `https://web.touchedblock.app/?reto=K7M2QXAB`. Va por parámetro y no por ruta: así nació en GitHub Pages, donde una ruta respondía 404 y rompía la vista previa en WhatsApp; se mantiene para no romper los enlaces ya compartidos. */
export const CHALLENGE_PARAM = 'reto';

/** Mismo alfabeto y largo que la API (`challenge-code.ts`): sin I, L, O, 0 ni 1. */
export const CHALLENGE_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CHALLENGE_CODE_LENGTH = 8;
const CODE_RE = new RegExp(`^[${CHALLENGE_CODE_ALPHABET}]{${CHALLENGE_CODE_LENGTH}}$`);

/**
 * Código de reto normalizado (mayúsculas, sin espacios ni guiones), o null si no tiene la forma de
 * un código. Así un enlace mal copiado no hace una petición inútil.
 */
export function parseChallengeCode(raw: unknown): string | null {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (typeof v !== 'string') return null;
  const code = v.replace(/[\s-]+/g, '').toUpperCase();
  return CODE_RE.test(code) ? code : null;
}

/** Lee el parámetro `reto` de una query (`"?reto=k7m2qxab&x=1"`) o de los parámetros de la ruta. */
export function readChallengeParam(src: string | Record<string, unknown> | null | undefined): string | null {
  if (!src) return null;
  if (typeof src !== 'string') return parseChallengeCode(src[CHALLENGE_PARAM]);
  const q = src.startsWith('?') ? src.slice(1) : src;
  for (const part of q.split('&')) {
    const eq = part.indexOf('=');
    const k = eq < 0 ? part : part.slice(0, eq);
    if (k !== CHALLENGE_PARAM) continue;
    try {
      return parseChallengeCode(decodeURIComponent((eq < 0 ? '' : part.slice(eq + 1)).replace(/\+/g, ' ')));
    } catch {
      return null;
    }
  }
  return null;
}

/** Enlace del reto. En desarrollo también apunta al sitio publicado (está bien). */
export const challengeLink = (code: string, site = SITE_URL) => `${site}?${CHALLENGE_PARAM}=${code}`;

/** Texto que acompaña el enlace al crear un reto. */
export const challengeShareText = (killed: number) => tr().daily.challenge.shareText(killed);

// ---------------------------------------------------------------- resultados

/** Resultado de alguien en el reto (como `ChallengeEntry` de la API). */
export interface ChallengeScore {
  username: string | null;
  killed: number;
  missed: number;
  isMe?: boolean;
  isCreator?: boolean;
}

/** "@seba" o "un invitado". */
export const playerName = (username: string | null | undefined) => (username ? '@' + username : tr().daily.challenge.guest);

/** Mismo orden que los rankings: más bloques; a igualdad, menos escapados. >0 si `a` va primero. */
export function compareScores(a: { killed: number; missed: number }, b: { killed: number; missed: number }): number {
  if (a.killed !== b.killed) return a.killed - b.killed;
  return b.missed - a.missed;
}

/**
 * Comparación de la pantalla final: "Tú 52 · @seba 47. ¡Ganaste por 5!". A igualdad de bloques
 * decide quién dejó escapar menos (como en los rankings); si también empatan, empate.
 */
export function compareText(me: { killed: number; missed: number }, other: ChallengeScore): string {
  const t = tr().daily.challenge;
  const head = t.compareHead(me.killed, playerName(other.username), other.killed);
  const diff = me.killed - other.killed;
  if (diff > 0) return `${head} ${t.wonBy(diff)}`;
  if (diff < 0) return `${head} ${t.lostBy(-diff)}`;
  const c = compareScores(me, other);
  if (c > 0) return `${head} ${t.wonFewer}`;
  if (c < 0) return `${head} ${t.lostMore}`;
  return `${head} ${t.tie}`;
}

/**
 * Contra quién se compara mi partida: quien creó el reto (si no soy yo) o, si no, el mejor de
 * los demás. null si no hay nadie más.
 */
export function rivalOf(entries: readonly ChallengeScore[]): ChallengeScore | null {
  const others = entries.filter((e) => !e.isMe);
  const creator = entries.some((e) => e.isMe && e.isCreator) ? null : (others.find((e) => e.isCreator) ?? null);
  if (creator) return creator;
  let best: ChallengeScore | null = null;
  for (const e of others) if (!best || compareScores(e, best) > 0) best = e;
  return best;
}

/**
 * Encabezado del resultado de un reto en la pantalla final:
 * - `compare`: hay con quién comparar ("Tú 52 · @seba 47…");
 * - `loading`: la partida todavía se envía, o se está pidiendo el reto;
 * - `failed`: la partida ya se envió, no hay vista y `GET /challenges/:code` falló ("No se pudo
 *   cargar el reto" + "Reintentar"; antes quedaba "Cargando el reto…" para siempre);
 * - `first`: se cargó y no hay nadie más ("Eres el primero en terminar este reto").
 */
export type ChallengeHead = 'compare' | 'loading' | 'failed' | 'first';

export function challengeHead(o: { settled: boolean; hasView: boolean; hasRival: boolean; fetchFailed: boolean }): ChallengeHead {
  if (o.hasRival) return 'compare';
  if (!o.settled) return 'loading';
  if (o.hasView) return 'first';
  return o.fetchFailed ? 'failed' : 'loading';
}

// ---------------------------------------------------------------- dónde se ofrece

/**
 * ¿Se ofrece "Retar a un amigo" (inicio y pantalla final)? Con la API configurada, junto con el
 * reto del día (`dailyVisible`: 2.ª visita o DAILY_FROM_RUNS partidas); o antes si el jugador llegó
 * por un enlace de reto (ya sabe de qué se trata).
 */
export const challengeOfferVisible = (o: UnlockState & { arrivedByLink: boolean }) =>
  o.accounts && (dailyVisible(o) || o.arrivedByLink);

/** Texto para compartir el resultado: "Tú 52 · @seba 47 en un reto de Touched Block. ¿Me superas?". */
export function resultShareText(me: { killed: number }, rival: ChallengeScore | null): string {
  if (!rival) return challengeShareText(me.killed);
  return tr().daily.challenge.resultShareText(me.killed, playerName(rival.username), rival.killed);
}

/**
 * Título de la invitación al abrir el enlace: "Reto de @seba: 47 bloques", "Reto de un invitado:
 * 20 bloques", "Tu reto: 47 bloques" o, si quien lo creó todavía no lo termina, "Te retaron a
 * una partida".
 */
export function inviteTitle(creator: ChallengeScore | null): string {
  const t = tr().daily.challenge;
  if (!creator) return t.inviteNone;
  if (creator.isMe) return t.inviteMine(creator.killed);
  return t.inviteFrom(playerName(creator.username), creator.killed);
}

// ---------------------------------------------------------------- errores al empezar

/** Por qué no se pudo empezar una partida de reto (duel) o del reto diario (daily). */
export type RunStartFailReason =
  | 'off'
  | 'offline'
  | 'outdated'
  | 'challenge_not_found'
  | 'challenge_expired'
  | 'daily_attempts_exhausted'
  | 'daily_date_invalid'
  | 'error';

/** ¿El reto ya no se puede jugar (no tiene sentido reintentar)? */
export const isFatalChallengeReason = (r: RunStartFailReason) => r === 'challenge_not_found' || r === 'challenge_expired';

/** ¿Es la app (Android o iOS) y no la web? Si no se sabe, web. */
function isApp(): boolean {
  const p = runPlatform();
  return p === 'app_android' || p === 'app_ios';
}

/** Metas conocidas de `outdatedText` (se traducen). */
export type OutdatedGoal = keyof (typeof DICTS)['es']['daily']['challenge']['goal'];

/**
 * Aviso de versión vieja: la web se arregla recargando; la app, instalando la versión nueva.
 * `goal` completa la frase: una meta conocida ('ranking', 'challenge') o su texto en español
 * ("volver al ranking", "jugar el reto"), que se traduce; cualquier otro texto va tal cual.
 */
export const outdatedText = (goal: OutdatedGoal | string, app = isApp()) => {
  const t = tr().daily.challenge;
  const esGoals = DICTS.es.daily.challenge.goal;
  const key = (Object.keys(esGoals) as OutdatedGoal[]).find((k) => k === goal || esGoals[k] === goal);
  return t.outdated(app, key ? t.goal[key] : goal);
};

/** Mensaje para el jugador. `serverMessage` se usa solo en los errores sin texto propio. */
export function startFailureText(mode: 'duel' | 'daily', reason: RunStartFailReason, serverMessage?: string): string {
  const t = tr().daily.challenge;
  const daily = mode === 'daily';
  switch (reason) {
    case 'off':
    case 'offline':
      return t.needsConnection(daily);
    case 'outdated':
      return outdatedText('challenge');
    case 'challenge_not_found':
      return t.notFound;
    case 'challenge_expired':
      return t.expired;
    case 'daily_attempts_exhausted':
      return t.attemptsExhausted;
    case 'daily_date_invalid':
      return t.dateInvalid;
    case 'error':
      return serverMessage || t.couldNotStart(daily);
  }
}

// ---------------------------------------------------------------- código pendiente

/**
 * Código de un enlace que todavía no se juega (p. ej. mientras se ve el tutorial de la 1.ª
 * visita, o si se recarga entremedio). Vence solo, para que un enlace viejo no reaparezca días después.
 */
const PENDING_KEY = 'tb_reto1';
export const PENDING_TTL_MS = 2 * 60 * 60 * 1000;

export function savePendingChallenge(code: string, now = Date.now()) {
  try {
    storage.set(PENDING_KEY, JSON.stringify({ code, at: now }));
  } catch {}
}

export function loadPendingChallenge(now = Date.now()): string | null {
  try {
    const raw = storage.get(PENDING_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as { code?: unknown; at?: unknown };
    const code = parseChallengeCode(o.code);
    if (!code || typeof o.at !== 'number' || !(now - o.at < PENDING_TTL_MS) || o.at > now + 60_000) {
      storage.remove(PENDING_KEY);
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

export function clearPendingChallenge() {
  try {
    storage.remove(PENDING_KEY);
  } catch {}
}
