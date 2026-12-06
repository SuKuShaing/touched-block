import { type Query, type QueryClient, keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { tierRefForTicks } from '@tb/engine';
import { features } from '@/config';
import { lastClosedDaily } from '@/lib/daily';
import { ApiError } from './client';
import type { DailyOverview } from './daily';
import { fetchBlocks, fetchChallenge, fetchFollowing, fetchHealth, fetchLeaderboard, fetchMe, fetchMyRuns, fetchProfile } from './endpoints';
import { session, useSession } from './session';
import type { Leaderboard, Period, PlayerStats, Scope, TierRef } from './types';

/**
 * Consultas con TanStack Query. Las claves incluyen el id del usuario (o 'guest'), así que al
 * iniciar o cerrar sesión se vuelven a pedir solas.
 */
export function useViewer() {
  const s = useSession();
  return { ...s, key: s.user?.id ?? (s.status === 'authed' ? 'authed' : 'guest'), loggedIn: s.status === 'authed' };
}

/** Por cada QueryClient, para qué (usuario, fecha, último día cerrado) ya se volvió a pedir /me. */
const meSyncedFor = new WeakMap<QueryClient, Set<string>>();

/** Pide /me de nuevo, descartando la petición en vuelo (pudo salir antes de que el servidor guardara). */
async function refetchMe(qc: QueryClient) {
  await qc.cancelQueries({ queryKey: ['me'] });
  await qc.invalidateQueries({ queryKey: ['me'] });
}

/**
 * `GET /daily` con sesión es lo que guarda en la cuenta el porcentaje de los días ya cerrados: si
 * `GET /me` salió antes, no lo trae (y no se celebraría hasta recargar). Por eso, al responder
 * /daily a una cuenta que alguna vez jugó el reto, se vuelve a pedir /me: una vez por fecha y por
 * día que se cierra, no en cada respuesta. Devuelve cómo dejar de mirar.
 */
export function watchDailyForMe(qc: QueryClient): () => void {
  const check = (q: Query) => {
    const [root, date, viewer] = q.queryKey;
    if (root !== 'daily' || typeof date !== 'string' || viewer === 'guest') return;
    const data = q.state.data as DailyOverview | undefined;
    if (!data || !((data.streak?.best ?? 0) > 0)) return;
    const done = meSyncedFor.get(qc) ?? new Set<string>();
    meSyncedFor.set(qc, done);
    const mark = `${String(viewer)}|${date}|${lastClosedDaily(date, q.state.dataUpdatedAt)}`;
    if (done.has(mark)) return;
    done.add(mark);
    void refetchMe(qc).catch(() => {});
  };
  const cache = qc.getQueryCache();
  const off = cache.subscribe((e) => {
    if (e.type === 'updated' && e.action.type === 'success') check(e.query);
  });
  cache.findAll({ queryKey: ['daily'] }).forEach(check); // la respuesta pudo llegar antes
  return off;
}

/** GET /me en segundo plano (actualiza invitados, corazones…); el valor vive en la sesión. */
export function useMeRefresh() {
  const v = useViewer();
  const qc = useQueryClient();
  const watch = features.accounts && v.loggedIn;
  useEffect(() => (watch ? watchDailyForMe(qc) : undefined), [qc, watch]);
  return useQuery({ queryKey: ['me', v.key], queryFn: fetchMe, enabled: features.accounts && v.loggedIn, staleTime: 15_000 });
}

/**
 * Un ranking general. `page` null = abrir en mi página (`around=me`); un número = esa página. Las
 * páginas solo se piden si la API anuncia 'leaderboardPages' (la vieja responde 400 a `page`); con
 * la API vieja se pide la lista de siempre y la respuesta no trae `page`. Mientras no se sepa qué
 * tiene la API (1.ª respuesta de /health), se espera.
 */
export function useLeaderboard(scope: Scope, period: Period, country: string | null, page: number | null, enabled = true) {
  const v = useViewer();
  const qc = useQueryClient();
  const api = useApiFeatures();
  return useQuery({
    queryKey: ['lb', scope, period, country, page ?? 'me', v.key],
    queryFn: async () => {
      if (!api.leaderboardPages) return fetchLeaderboard(scope, period, country);
      const data = await fetchLeaderboard(scope, period, country, page ? { page } : { around: 'me' });
      // la página de "mi posición" también queda bajo su número, para no pedirla otra vez
      if (page == null && typeof data.page === 'number') qc.setQueryData(['lb', scope, period, country, data.page, v.key], data);
      return data;
    },
    enabled: features.accounts && enabled && api.ready,
    // al cambiar de pestaña o filtro se sigue viendo la lista anterior (atenuada) hasta que llega la nueva
    placeholderData: keepPreviousData,
  });
}

/**
 * Pide el ranking semanal de amigos **completo** (sin páginas), para los avisos de la partida y la
 * cercanía de la pantalla final. Su clave (`'full'`) no choca con las páginas de `useLeaderboard`
 * y comparte el prefijo 'lb', así que se invalida con el resto. Sin sesión o sin API devuelve
 * null; nunca lanza.
 */
export function useFetchFriendsWeek() {
  const qc = useQueryClient();
  return useCallback(async (): Promise<Leaderboard | null> => {
    const s = session.get();
    if (!features.accounts || s.status !== 'authed') return null;
    const key = s.user?.id ?? 'authed';
    try {
      return await qc.fetchQuery({
        queryKey: ['lb', 'friends', 'week', null, 'full', key],
        queryFn: () => fetchLeaderboard('friends', 'week', null),
        staleTime: 30_000,
      });
    } catch {
      return null;
    }
  }, [qc]);
}

export function useMyRuns(period: Period, enabled = true) {
  const v = useViewer();
  return useQuery({
    queryKey: ['myRuns', period, v.key],
    queryFn: () => fetchMyRuns(period),
    enabled: features.accounts && v.loggedIn && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useProfile(username: string) {
  const v = useViewer();
  return useQuery({
    queryKey: ['profile', username.toLowerCase(), v.key],
    queryFn: () => fetchProfile(username),
    enabled: features.accounts && !!username,
  });
}

export function useFollowing() {
  const v = useViewer();
  return useQuery({ queryKey: ['following', v.key], queryFn: fetchFollowing, enabled: features.accounts && v.loggedIn });
}

/**
 * Funciones opcionales de la API (`features` de GET /health). La web se publica antes que la API:
 * el menú de reportar/bloquear solo aparece si la API ya lo tiene (`moderation`). Mientras no se
 * sepa, o si /health falla, se asume que no.
 */
export function useApiFeatures() {
  const q = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    enabled: features.accounts,
    staleTime: 10 * 60_000,
    retry: 1,
  });
  return {
    moderation: !!q.data?.features?.includes('moderation'),
    leaderboardPages: !!q.data?.features?.includes('leaderboardPages'),
    /** Ya se sabe qué tiene la API (respondió /health o falló). */
    ready: q.isFetched,
  };
}

/** Jugadores que bloqueé (GET /me/blocks). */
export function useBlocks(enabled = true) {
  const v = useViewer();
  return useQuery({ queryKey: ['blocks', v.key], queryFn: fetchBlocks, enabled: features.accounts && v.loggedIn && enabled });
}

/**
 * GET /challenges/:code (la invitación al abrir un enlace de reto). Sin reintentos para un reto que
 * no existe; los errores de red se reintentan una vez (por defecto del QueryClient).
 */
export function useChallenge(code: string | null) {
  const v = useViewer();
  return useQuery({
    queryKey: ['challenge', code, v.key],
    queryFn: () => fetchChallenge(code!),
    enabled: features.accounts && !!code,
    staleTime: 15_000,
    retry: (count, e) => e instanceof ApiError && e.status === 0 && e.code !== 'no_api' && count < 1,
  });
}

/** Insignia pública como la calcula el servidor (`tierOf`): null si todavía no hay partidas válidas. */
export const tierOfStats = (s: Pick<PlayerStats, 'bestTicks' | 'totalRuns'>): TierRef | null =>
  s.totalRuns > 0 ? tierRefForTicks(s.bestTicks) : null;

/**
 * Después de una partida válida con sesión: `RunResult.stats` pasa al usuario de la sesión (y su
 * insignia), para que la Colección y la insignia queden al día sin esperar a GET /me. Solo si la
 * sesión sigue siendo la de quien jugó (`ownerId`).
 */
export function applyRunStats(stats: PlayerStats | undefined, ownerId: string | null) {
  const u = session.get().user;
  if (!stats || !u || (ownerId && u.id !== ownerId)) return;
  session.setUser({ ...u, stats, tier: tierOfStats(stats) });
}

/** Invalida lo que depende de mis datos (después de jugar, seguir, cambiar país…). */
export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: string[]) => {
    for (const k of keys) void qc.invalidateQueries({ queryKey: [k] });
  };
}
