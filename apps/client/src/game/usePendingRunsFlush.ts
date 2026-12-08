import type { QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { isAccountDaily } from '@/api/daily';
import { claimRun } from '@/api/endpoints';
import { applyRunStats } from '@/api/hooks';
import { type SessionState, session } from '@/api/session';
import type { RunResult } from '@/api/types';
import { toast } from '@/components/Toast';
import { features } from '@/config';
import { tr } from '@/i18n';
import { markDailyClaimed, recordDailyGuestResult } from '@/lib/daily';
import { lifecycle } from '@/platform/lifecycle';
import { type FlushOptions, type PendingRun, flushPending, nextPendingAt, shouldAutoClaim, subscribePending } from './pendingRuns';

/** Aviso discreto cuando se guarda una partida reenviada en segundo plano. */
export const deferredSavedText = () => tr().game.deferredSaved;

/** Lo mismo que invalida la pantalla final al guardar una partida. */
const KEYS = ['lb', 'myRuns', 'me', 'profile', 'challenge', 'daily', 'dailyLb', 'missions'];
/** Mínimo entre dos reenvíos programados (p. ej. mientras la pantalla final todavía la está enviando). */
const MIN_WAIT_MS = 5_000;
/** setTimeout no acepta más de ~24,8 días. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const invalidate = (qc: QueryClient) => {
  for (const k of KEYS) void qc.invalidateQueries({ queryKey: [k] });
};

/** Reenvío aceptado (2xx): estadísticas, reto del día, reclamo automático y aviso. */
async function onDeferredSent(qc: QueryClient, rec: PendingRun, res: RunResult) {
  let final = res;
  let owner = rec.userId;
  if (res.valid && res.claimable) {
    // invitado: dónde habría quedado en el reto del día (como GameScreen al terminar)
    if (rec.dailyDate && res.daily && !isAccountDaily(res.daily)) recordDailyGuestResult(rec.dailyDate, res.daily);
    // provisional: con sesión en este dispositivo, la partida de invitado se reclama para esa cuenta
    const s = session.get();
    if (shouldAutoClaim(rec, res, s) && rec.claimToken && s.user) {
      try {
        final = await claimRun(rec.runId, rec.claimToken);
        owner = s.user.id;
        if (rec.dailyDate) markDailyClaimed(rec.dailyDate);
      } catch {
        // no se pudo: queda como partida de invitado (el reto del día se reintenta al iniciar sesión)
      }
    }
  }
  if (final.valid && owner) applyRunStats(final.stats, owner);
  invalidate(qc);
  if (res.valid) toast(deferredSavedText());
}

const sessionKey = (s: SessionState) => s.status + ':' + (s.user?.id ?? '');

/**
 * Reenvía las partidas de la cola `tb_pend1` (ver `pendingRuns.ts`): al abrir, al volver a ver la
 * app, al recuperar la conexión (web), al iniciar sesión con la cuenta con que se jugó y cuando
 * toca el próximo intento. Solo con cuentas activadas.
 */
export function usePendingRunsFlush(qc: QueryClient) {
  useEffect(() => {
    if (!features.accounts) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (!alive) return;
      const at = nextPendingAt();
      if (at === null) return;
      const wait = Math.min(MAX_TIMEOUT_MS, Math.max(MIN_WAIT_MS, at - Date.now()));
      timer = setTimeout(() => run(), wait);
    };
    const run = (opts: FlushOptions = {}) => {
      if (!alive) return;
      void flushPending(
        {
          onSent: (rec, res) => onDeferredSent(qc, rec, res),
          // API anterior al finish idempotente: ya estaba enviada; se refresca sin aviso
          onAlready: () => invalidate(qc),
        },
        opts,
      ).finally(schedule);
    };

    // al abrir o volver a ver la app pudo volver la red (y el servidor): las que fallaron por red o
    // por un 5xx se intentan sin esperar el resto del intervalo (ver FlushOptions)
    const resumed: FlushOptions = { networkBack: true, appResumed: true };
    run(resumed);
    const offVisibility = lifecycle.onVisibility((visible) => {
      if (visible) run(resumed);
    });
    const offQueue = subscribePending(schedule);
    let lastSession = sessionKey(session.get());
    const offSession = session.subscribe(() => {
      const k = sessionKey(session.get());
      if (k === lastSession) return;
      lastSession = k;
      // las que esperaban por un 401 del servidor se intentan ya con la sesión nueva
      run({ sessionChanged: true });
    });
    let offOnline = () => {};
    if (Platform.OS === 'web') {
      try {
        // volvió la red: solo las que fallaron por red (no las de 5xx, 429 ni 401)
        const onOnline = () => run({ networkBack: true });
        window.addEventListener('online', onOnline);
        offOnline = () => {
          try {
            window.removeEventListener('online', onOnline);
          } catch {}
        };
      } catch {}
    }

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      offVisibility();
      offQueue();
      offSession();
      offOnline();
    };
  }, [qc]);
}
