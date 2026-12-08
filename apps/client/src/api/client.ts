import { config } from '@/config';
import { DICTS, getLang, tr } from '@/i18n';
import { session } from './session';
import type { LoginResponse } from './types';

/**
 * Error de la API (o de red) con su mensaje en español (el de la API o el del cliente). Para mostrarlo,
 * `errorMessage()`: en inglés lo traduce por su `code`.
 */
export class ApiError extends Error {
  constructor(
    /** HTTP status; 0 si no hubo respuesta (sin red, tiempo agotado, sin API). */
    readonly status: number,
    readonly code: string,
    message: string,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** Mensajes en español del cliente (el `message` de ApiError queda siempre en español, como el de la API). */
const ES = DICTS.es.account.errors;

/** Mensaje para mostrar de cualquier error, en el idioma del juego. */
export function errorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return tr().account.errors.unexpected;
  if (getLang() === 'es') return e.message;
  return translatedApiError(e);
}

/**
 * Inglés: el texto de un error a partir de su `code` (la API responde siempre en español). Los
 * mensajes con datos (usuario, días…) se arman con lo que trae el mensaje en español.
 */
function translatedApiError(e: ApiError): string {
  const t = tr().account.errors;
  const msg = e.message ?? '';
  const num = (fallback: number) => {
    // el último número del mensaje (el usuario de "@pepa23 … 24 horas" también puede tener cifras)
    const m = /(\d+)\D*$/.exec(msg);
    return m ? Number(m[1]) : fallback;
  };
  switch (e.code) {
    case 'already_reported': {
      const u = /@([a-z0-9._]+)/i.exec(msg)?.[1];
      return u ? t.alreadyReported(u, num(24)) : t.codes.already_reported;
    }
    case 'daily_attempts_exhausted':
      if (msg === ES.guestDailyClaim) return t.guestDailyClaim;
      return /\d/.test(msg) ?t.attemptsExhausted(num(0)) : t.codes.daily_attempts_exhausted;
    case 'country_change_too_soon':
      return t.countryTooSoon(num(30));
    case 'provider_unavailable': {
      const p = / con (\S+) no está/.exec(msg)?.[1];
      return p ? t.providerUnavailable(p) : t.codes.provider_unavailable;
    }
    case 'invalid_access_token':
      return msg === ES.accountGone ? t.accountGone : t.codes.invalid_access_token;
    case 'challenge_expired':
      return msg === ES.challengeOld ? t.challengeOld : t.codes.challenge_expired;
    case 'unauthorized':
      return msg === ES.friendsLogin ? t.friendsLogin : t.codes.unauthorized;
    case 'invalid_claim_token':
      return msg === ES.claimTokenMissing ? t.claimTokenMissing : t.codes.invalid_claim_token;
    case 'invalid_username':
      return localizeServerText(msg) ?? t.codes.invalid_username;
  }
  const byCode = (t.codes as Record<string, string | undefined>)[e.code];
  if (byCode) return byCode;
  if (e.status === 0) return t.codes.network;
  if (e.status === 401) return t.mustLogin;
  if (e.status === 404) return t.notFound;
  if (e.status === 429) return t.tooMany;
  if (e.status >= 500) return t.server;
  return t.failed;
}

/**
 * Texto suelto de la API (el `message` de GET /users/check-username o el problema de un nombre de
 * usuario) en el idioma del juego. En español, tal cual; en inglés, la traducción si es uno de los
 * textos conocidos, si no null.
 */
export function localizeServerText(msg: string | null | undefined): string | null {
  if (!msg) return null;
  if (getLang() === 'es') return msg;
  const t = tr().account.errors;
  const len = /^Debe tener entre (\d+) y (\d+) caracteres\.$/.exec(msg);
  if (len) return t.usernameLength(Number(len[1]), Number(len[2]));
  const known: [string, string][] = [
    [ES.usernameChars, t.usernameChars],
    [ES.usernameDots, t.usernameDots],
    [ES.usernameOffensive, t.usernameOffensive],
    [ES.usernameImpersonation, t.usernameImpersonation],
    [ES.codes.invalid_username, t.codes.invalid_username],
    [ES.codes.username_taken, t.codes.username_taken],
  ];
  for (const [es, other] of known) if (msg === es) return other;
  return null;
}

/** Sesión: `none` nunca manda el token; `optional` lo manda si hay sesión; `required` exige sesión. */
export type AuthMode = 'none' | 'optional' | 'required';

export interface RequestOpts {
  body?: unknown;
  auth?: AuthMode;
  signal?: AbortSignal;
  /** Tiempo máximo de la petición (por defecto 15 s). */
  timeoutMs?: number;
}

const GENERIC: Record<number, string> = {
  401: ES.mustLogin,
  404: ES.notFound,
  429: ES.tooMany,
};

async function rawFetch(method: string, path: string, body: unknown, token: string | null, opts: RequestOpts) {
  if (!config.apiUrl) throw new ApiError(0, 'no_api', ES.codes.no_api);
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  opts.signal?.addEventListener('abort', onAbort);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, opts.timeoutMs ?? 15_000);
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    let res: Response;
    try {
      res = await fetch(config.apiUrl + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl.signal,
      });
    } catch {
      if (timedOut) throw new ApiError(0, 'timeout', ES.codes.timeout);
      if (opts.signal?.aborted) throw new ApiError(0, 'aborted', ES.codes.aborted);
      throw new ApiError(0, 'network', ES.codes.network);
    }
    let data: Record<string, unknown> = {};
    if (res.status !== 204) {
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }
    return { status: res.status, ok: res.ok, data };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

function toError(status: number, data: Record<string, unknown>) {
  const code = typeof data.code === 'string' ? data.code : 'http_' + status;
  const message =
    typeof data.message === 'string' && data.message
      ? data.message
      : (GENERIC[status] ?? (status >= 500 ? ES.server : ES.failed));
  return new ApiError(status, code, message, data);
}

// ---- refresh con una sola petición en vuelo ----

let refreshing: Promise<void> | null = null;

async function doRefresh(): Promise<void> {
  let rt = session.refreshToken();
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!rt) break;
    const r = await rawFetch('POST', '/auth/refresh', { refreshToken: rt }, null, { timeoutMs: 10_000 });
    if (r.ok) {
      session.apply(r.data as unknown as LoginResponse);
      return;
    }
    if (r.status !== 401) throw toError(r.status, r.data);
    // Otra pestaña pudo rotarlo: si en el almacenamiento hay uno distinto, se prueba con ese.
    const now = session.refreshToken();
    if (!now || now === rt) break;
    rt = now;
  }
  session.clear();
  throw new ApiError(401, 'invalid_refresh_token', ES.codes.invalid_refresh_token);
}

/** Renueva la sesión (una sola petición a la vez; las demás esperan su resultado). */
export function refreshSession(): Promise<void> {
  if (!refreshing) refreshing = doRefresh().finally(() => (refreshing = null));
  return refreshing;
}

/** Access token válido, renovándolo si hace falta. null si no hay sesión. */
async function accessToken(): Promise<string | null> {
  if (session.get().status !== 'authed') return null;
  const t = session.accessToken();
  if (t) return t;
  await refreshSession();
  return session.accessToken();
}

/** Petición JSON a la API. Lanza ApiError (nunca otra cosa). */
export async function api<T>(method: string, path: string, opts: RequestOpts = {}): Promise<T> {
  const auth = opts.auth ?? 'optional';
  let token: string | null = null;
  if (auth !== 'none') {
    try {
      token = await accessToken();
    } catch (e) {
      // sesión inválida: ya quedó como invitado
      if (!(e instanceof ApiError && e.status === 401)) throw e;
    }
    if (!token && auth === 'required') throw new ApiError(401, 'unauthorized', ES.mustLogin);
  }
  let r = await rawFetch(method, path, opts.body, token, opts);
  if (r.status === 401 && token && r.data.code === 'invalid_access_token') {
    try {
      await refreshSession();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && auth === 'optional') {
        // se cerró la sesión: se reintenta como invitado
        r = await rawFetch(method, path, opts.body, null, opts);
        if (r.ok) return r.data as T;
        throw toError(r.status, r.data);
      }
      throw e;
    }
    r = await rawFetch(method, path, opts.body, session.accessToken(), opts);
  }
  if (!r.ok) throw toError(r.status, r.data);
  return r.data as T;
}

/** Calienta la sesión (renueva el access token si venció) sin lanzar errores. */
export function warmSession() {
  warmConnection();
  if (!config.apiUrl || session.get().status !== 'authed' || session.accessToken()) return;
  refreshSession().catch(() => {});
}

/** Cada cuánto se vuelve a abrir la conexión con la API (los navegadores cierran las inactivas). */
const WARM_EVERY_MS = 60_000;
let lastWarm = 0;

/**
 * Abre de antemano la conexión con la API (DNS + TCP + TLS) con un GET /health sin cabeceras
 * extra (no necesita preflight de CORS). En frío, el primer POST /runs tardaba ~1,5 s y la
 * partida empezaba sin semilla del servidor; con la conexión abierta tarda ~0,15 s.
 */
export function warmConnection() {
  if (!config.apiUrl) return;
  const now = Date.now();
  if (now - lastWarm < WARM_EVERY_MS) return;
  lastWarm = now;
  try {
    fetch(config.apiUrl + '/health', { method: 'GET', cache: 'no-store' }).catch(() => {});
  } catch {
    // sin red: la partida igual empieza con semilla local
  }
}
