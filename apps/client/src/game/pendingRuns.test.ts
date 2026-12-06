import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mem, failSet, finishRun } = vi.hoisted(() => ({
  mem: new Map<string, string>(),
  failSet: { on: false, maxLen: Infinity },
  finishRun: vi.fn(),
}));
vi.mock('@/platform/storage', () => ({
  storage: {
    get: (k: string) => mem.get(k) ?? null,
    // como localStorage: si no cabe, no guarda nada (y storage.set no avisa)
    set: (k: string, v: string) => {
      if (failSet.on || v.length > failSet.maxLen) return;
      mem.set(k, v);
    },
    remove: (k: string) => void mem.delete(k),
  },
}));
vi.mock('@/api/endpoints', () => ({ finishRun }));

import { ApiError } from '@/api/client';
import { session } from '@/api/session';
import type { RunResult } from '@/api/types';
import {
  AUTH_WAIT_MS,
  BACKOFF_MS,
  EARLY_RETRY_MIN_MS,
  MAX_ATTEMPTS,
  MAX_CHARS,
  MAX_RUN_AGE_MS,
  MAX_SINGLE_CHARS,
  PEND_KEY,
  type PendingRun,
  RATE_LIMIT_WAIT_MS,
  SESSION_MISMATCH,
  backoffMs,
  canSendWith,
  classifyFailure,
  enqueue,
  failKindOf,
  flushPending,
  isDue,
  isPendingRun,
  loadPending,
  nextPendingAt,
  parsePending,
  removePending,
  resetPendingForTests,
  sendPending,
  shouldAutoClaim,
  submitPending,
  subscribePending,
} from './pendingRuns';

const NOW = 1_800_000_000_000;

const run = (id: string, over: Partial<PendingRun> = {}): PendingRun => ({
  runId: id,
  mode: 'normal',
  userId: null,
  claimToken: 'ct-' + id,
  startedAt: new Date(NOW).toISOString(),
  localStart: NOW,
  killed: 10,
  missed: 1,
  inputs: [[1, 2, 3]],
  attempts: 0,
  nextAt: 0,
  ...over,
});

/** Partida con toques suficientes para ocupar ~`chars` caracteres de JSON. */
const big = (id: string, chars: number, over: Partial<PendingRun> = {}) => {
  const n = Math.ceil(chars / 14); // "[12345,111,222]," ~ 16
  const inputs = Array.from({ length: n }, (_, i) => [10000 + i, 111, 222] as [number, number, number]);
  return run(id, { inputs, ...over });
};

const ok = (id: string, over: Partial<RunResult> = {}): RunResult => ({ runId: id, valid: true, killed: 10, missed: 1, durationMs: 1000, ...over });
const ids = () => loadPending(NOW).map((r) => r.runId);
const stored = () => JSON.parse(mem.get(PEND_KEY) ?? '{"runs":[]}') as { v: number; runs: PendingRun[] };

const authed = (id: string) =>
  session.apply({
    accessToken: 'a',
    accessTokenExpiresIn: 900,
    refreshToken: 'r',
    user: { id, username: 'u' + id } as never,
  } as never);

beforeEach(() => {
  mem.clear();
  failSet.on = false;
  failSet.maxLen = Infinity;
  finishRun.mockReset();
  resetPendingForTests();
  session.clear();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe('almacenamiento', () => {
  it('guarda {"v":1,"runs":[…]} y lo lee de vuelta', () => {
    expect(enqueue(run('a'), NOW)).toBe(true);
    expect(stored().v).toBe(1);
    expect(ids()).toEqual(['a']);
  });

  it('reemplaza por runId conservando los intentos', () => {
    enqueue(run('a', { attempts: 3 }), NOW);
    enqueue(run('a', { killed: 99 }), NOW);
    const all = loadPending(NOW);
    expect(all).toHaveLength(1);
    expect(all[0].killed).toBe(99);
    expect(all[0].attempts).toBe(3);
  });

  it('tope de 3 partidas: saca la más vieja', () => {
    for (const [i, id] of ['a', 'b', 'c', 'd'].entries()) enqueue(run(id, { localStart: NOW - 1000 + i }), NOW);
    expect(ids()).toEqual(['b', 'c', 'd']);
  });

  it('tope de caracteres: saca las más viejas, nunca la nueva', () => {
    enqueue(big('a', 600_000, { localStart: NOW - 3 }), NOW);
    enqueue(big('b', 600_000, { localStart: NOW - 2 }), NOW);
    enqueue(big('c', 600_000, { localStart: NOW - 1 }), NOW);
    expect(ids()).toEqual(['b', 'c']);
    expect(mem.get(PEND_KEY)!.length).toBeLessThanOrEqual(MAX_CHARS);
  });

  it('excepción: una sola partida de más de MAX_CHARS se guarda si queda sola', () => {
    enqueue(run('a', { localStart: NOW - 5 }), NOW);
    expect(enqueue(big('b', 2_000_000), NOW)).toBe(true);
    expect(ids()).toEqual(['b']);
    expect(mem.get(PEND_KEY)!.length).toBeGreaterThan(MAX_CHARS);
  });

  it('más de MAX_SINGLE_CHARS no se guarda y no toca la cola', () => {
    enqueue(run('a'), NOW);
    expect(enqueue(big('b', MAX_SINGLE_CHARS + 50_000), NOW)).toBe(false);
    expect(ids()).toEqual(['a']);
  });

  it('si storage.set falla en silencio, saca la más vieja y reintenta una vez', () => {
    enqueue(big('a', 300_000, { localStart: NOW - 2 }), NOW);
    enqueue(big('b', 300_000, { localStart: NOW - 1 }), NOW);
    // el navegador ya no acepta 3 partidas, pero sí 2
    failSet.maxLen = 700_000;
    expect(enqueue(big('c', 300_000), NOW)).toBe(true);
    expect(ids()).toEqual(['b', 'c']);
  });

  it('si storage.set sigue fallando, no se guarda (devuelve false)', () => {
    enqueue(run('a'), NOW);
    failSet.on = true;
    expect(enqueue(run('b'), NOW)).toBe(false);
    expect(ids()).toEqual(['a']);
  });

  it('descarta las de más de 2 h (desde localStart) y lo inválido', () => {
    enqueue(run('viejo', { localStart: NOW - MAX_RUN_AGE_MS + 1000 }), NOW);
    enqueue(run('nuevo'), NOW);
    expect(loadPending(NOW + 2000).map((r) => r.runId)).toEqual(['nuevo']);
    // se borró también del almacenamiento
    expect(stored().runs.map((r) => r.runId)).toEqual(['nuevo']);
    expect(enqueue(run('x', { localStart: NOW - MAX_RUN_AGE_MS - 1 }), NOW)).toBe(false);
  });

  it('detecta que storage.set no guardó aunque lo viejo tenga el mismo largo', () => {
    enqueue(run('a'), NOW);
    const before = mem.get(PEND_KEY)!;
    failSet.on = true;
    expect(enqueue(run('a', { killed: 11 }), NOW)).toBe(false);
    expect(mem.get(PEND_KEY)).toBe(before);
  });

  it('serializa cada partida una sola vez al encolar (sin rehacer la cola entera al recortar)', () => {
    enqueue(big('a', 600_000, { localStart: NOW - 3 }), NOW);
    enqueue(big('b', 600_000, { localStart: NOW - 2 }), NOW);
    const spy = vi.spyOn(JSON, 'stringify');
    try {
      enqueue(big('c', 600_000, { localStart: NOW - 1 }), NOW);
      // una por partida (a, b, c): el recorte y el texto final usan esos mismos pedazos
      expect(spy).toHaveBeenCalledTimes(3);
    } finally {
      spy.mockRestore();
    }
    expect(ids()).toEqual(['b', 'c']);
    const raw = mem.get(PEND_KEY)!;
    expect(raw.length).toBeLessThanOrEqual(MAX_CHARS);
    expect(JSON.parse(raw).runs).toHaveLength(2);
  });

  it('versión futura de la cola: no se borra ni se pisa', () => {
    const future = JSON.stringify({ v: 2, items: [{ x: 1 }] });
    mem.set(PEND_KEY, future);
    expect(loadPending(NOW)).toEqual([]);
    expect(enqueue(run('a'), NOW)).toBe(false);
    removePending('a', NOW);
    expect(mem.get(PEND_KEY)).toBe(future);
  });

  it('formato inválido (sin versión conocida) sí se borra', () => {
    mem.set(PEND_KEY, '{"runs":[]}');
    expect(loadPending(NOW)).toEqual([]);
    expect(mem.has(PEND_KEY)).toBe(false);
  });

  it('parsePending tolera basura', () => {
    expect(parsePending(null)).toEqual([]);
    expect(parsePending('{no es json')).toEqual([]);
    expect(parsePending('{"v":2,"runs":[]}')).toEqual([]);
    const good = run('a');
    expect(parsePending(JSON.stringify({ v: 1, runs: [good, { runId: 'b' }, null] }), NOW)).toEqual([good]);
  });

  it('removePending y isPendingRun', () => {
    enqueue(run('a'), NOW);
    expect(isPendingRun('a', NOW)).toBe(true);
    removePending('a', NOW);
    expect(isPendingRun('a', NOW)).toBe(false);
    expect(mem.has(PEND_KEY)).toBe(false);
  });

  it('subscribePending avisa los cambios guardados', () => {
    const fn = vi.fn();
    subscribePending(fn);
    enqueue(run('a'), NOW);
    expect(fn).toHaveBeenCalled();
  });
});

describe('clasificación de errores y espera', () => {
  it.each([
    [new ApiError(0, 'network', ''), 'retry'],
    [new ApiError(0, 'timeout', ''), 'retry'],
    [new ApiError(0, 'aborted', ''), 'retry'],
    [new ApiError(0, 'no_api', ''), 'final'],
    [new ApiError(500, 'http_500', ''), 'retry'],
    [new ApiError(503, 'http_503', ''), 'retry'],
    [new ApiError(429, 'http_429', ''), 'retry'],
    [new ApiError(401, 'unauthorized', ''), 'wait'],
    [new ApiError(409, 'run_already_finished', ''), 'already'],
    [new ApiError(409, 'run_already_claimed', ''), 'final'],
    [new ApiError(400, 'bad', ''), 'final'],
    [new ApiError(403, 'not_your_run', ''), 'final'],
    [new ApiError(404, 'run_not_found', ''), 'final'],
    [new ApiError(410, 'gone', ''), 'final'],
    [new ApiError(413, 'too_large', ''), 'final'],
    [new Error('x'), 'retry'],
  ])('%s → %s', (e, kind) => expect(classifyFailure(e)).toBe(kind));

  it('espera creciente (10 s, 30 s, 2 min, 5 min, 10 min…) y mínimo tras 429', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map((n) => backoffMs(n))).toEqual([10_000, 30_000, 120_000, 300_000, 600_000, 600_000, 600_000]);
    expect(backoffMs(1, new ApiError(429, 'x', ''))).toBe(RATE_LIMIT_WAIT_MS);
    expect(backoffMs(5, new ApiError(429, 'x', ''))).toBe(BACKOFF_MS[4]);
  });
});

describe('sesión', () => {
  it('con cuenta solo se manda con la sesión de esa cuenta', () => {
    const r = run('a', { userId: 'u1', claimToken: undefined });
    expect(canSendWith(r, { status: 'guest', user: null })).toBe(false);
    expect(canSendWith(r, { status: 'authed', user: null })).toBe(false);
    expect(canSendWith(r, { status: 'authed', user: { id: 'u2' } as never })).toBe(false);
    expect(canSendWith(r, { status: 'authed', user: { id: 'u1' } as never })).toBe(true);
    expect(canSendWith(run('b'), { status: 'guest', user: null })).toBe(true);
  });

  it('otra cuenta: no se envía, no gasta intento, queda esperando', async () => {
    authed('u2');
    const r = run('a', { userId: 'u1', claimToken: undefined });
    enqueue(r, NOW);
    await expect(sendPending(r)).rejects.toMatchObject({ status: 401, code: SESSION_MISMATCH });
    expect(finishRun).not.toHaveBeenCalled();
    expect(loadPending(NOW)[0].attempts).toBe(0);
    expect(nextPendingAt(NOW)).toBeNull();
  });

  it('con cuenta usa auth "required"; invitado "optional" con claimToken', async () => {
    authed('u1');
    finishRun.mockResolvedValue(ok('a'));
    await sendPending(run('a', { userId: 'u1', claimToken: undefined }));
    expect(finishRun).toHaveBeenLastCalledWith('a', { inputs: [[1, 2, 3]], killed: 10, missed: 1 }, 'required');
    await sendPending(run('b'));
    expect(finishRun).toHaveBeenLastCalledWith('b', { inputs: [[1, 2, 3]], killed: 10, missed: 1, claimToken: 'ct-b' }, 'optional');
  });

  it('401 del servidor: espera AUTH_WAIT_MS sin gastar intento (no reintenta cada 5 s)', async () => {
    authed('u1');
    const r = run('a', { userId: 'u1', claimToken: undefined });
    enqueue(r, NOW);
    finishRun.mockRejectedValue(new ApiError(401, 'invalid_refresh_token', ''));
    await expect(sendPending(r)).rejects.toThrow();
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 0, nextAt: NOW + AUTH_WAIT_MS, authWait: true });
    expect(nextPendingAt(NOW)).toBe(NOW + AUTH_WAIT_MS);
    // un reenvío normal antes de tiempo no la manda
    await flushPending({ onSent: vi.fn() });
    expect(finishRun).toHaveBeenCalledTimes(1);
    // al cambiar la sesión se intenta ya
    finishRun.mockResolvedValue(ok('a'));
    const onSent = vi.fn();
    await flushPending({ onSent }, { sessionChanged: true });
    expect(finishRun).toHaveBeenCalledTimes(2);
    expect(onSent).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual([]);
  });

  it('un error posterior al 401 quita la marca de espera por sesión', async () => {
    authed('u1');
    const r = run('a', { userId: 'u1', claimToken: undefined });
    enqueue(r, NOW);
    finishRun.mockRejectedValueOnce(new ApiError(401, 'unauthorized', '')).mockRejectedValueOnce(new ApiError(503, 'http_503', ''));
    await expect(sendPending(r)).rejects.toThrow();
    await expect(sendPending(r)).rejects.toThrow();
    const s = loadPending(NOW)[0];
    expect(s).toMatchObject({ attempts: 1, nextAt: NOW + BACKOFF_MS[0] });
    expect('authWait' in s).toBe(false);
  });
});

describe('submitPending / sendPending', () => {
  const base = { runId: 'a', mode: 'normal' as const, userId: null, claimToken: 'ct', startedAt: 'x', localStart: NOW };
  const result = { inputs: [[1, 2, 3]] as [number, number, number][], killed: 5, missed: 0 };

  it('guarda antes de enviar y borra con 2xx', async () => {
    let seen: string[] = [];
    finishRun.mockImplementation(async () => {
      seen = ids();
      return ok('a');
    });
    await expect(submitPending(base, result)).resolves.toMatchObject({ valid: true });
    expect(seen).toEqual(['a']);
    expect(ids()).toEqual([]);
  });

  it('error de red: queda con intento y espera, y lanza el error', async () => {
    finishRun.mockRejectedValue(new ApiError(0, 'network', 'sin red'));
    await expect(submitPending(base, result)).rejects.toMatchObject({ code: 'network' });
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 1, nextAt: NOW + BACKOFF_MS[0] });
  });

  it('error definitivo: se descarta y lanza', async () => {
    finishRun.mockRejectedValue(new ApiError(403, 'invalid_claim_token', ''));
    await expect(submitPending(base, result)).rejects.toMatchObject({ status: 403 });
    expect(ids()).toEqual([]);
  });

  it('409 run_already_finished (API vieja): se saca de la cola y lanza como hoy', async () => {
    finishRun.mockRejectedValue(new ApiError(409, 'run_already_finished', ''));
    await expect(submitPending(base, result)).rejects.toMatchObject({ status: 409 });
    expect(ids()).toEqual([]);
  });

  it(`se descarta tras ${MAX_ATTEMPTS} intentos fallidos`, async () => {
    finishRun.mockRejectedValue(new ApiError(503, 'http_503', ''));
    enqueue(run('a', { attempts: MAX_ATTEMPTS - 2 }), NOW);
    await expect(sendPending(run('a'))).rejects.toThrow();
    expect(loadPending(NOW)[0].attempts).toBe(MAX_ATTEMPTS - 1);
    await expect(sendPending(run('a'))).rejects.toThrow();
    expect(ids()).toEqual([]);
  });

  it('un solo envío a la vez por partida', async () => {
    let resolve!: (r: RunResult) => void;
    finishRun.mockImplementation(() => new Promise((r) => (resolve = r)));
    const p1 = submitPending(base, result);
    const p2 = submitPending(base, result);
    const p3 = sendPending(run('a'));
    expect(p2).toBe(p1);
    expect(p3).toBe(p1);
    expect(isPendingRun('a', NOW)).toBe(true);
    resolve(ok('a'));
    await p1;
    expect(finishRun).toHaveBeenCalledTimes(1);
    expect(isPendingRun('a', NOW)).toBe(false);
  });

  it('sin almacenamiento igual se envía desde la memoria', async () => {
    failSet.on = true;
    finishRun.mockResolvedValue(ok('a'));
    await expect(submitPending(base, result)).resolves.toMatchObject({ valid: true });
  });
});

describe('flushPending', () => {
  it('manda en orden las que tocan, de a una, y salta las que no', async () => {
    authed('u1');
    enqueue(run('a', { localStart: NOW - 3 }), NOW);
    enqueue(run('b', { localStart: NOW - 2, nextAt: NOW + 60_000 }), NOW); // todavía no toca
    enqueue(run('c', { localStart: NOW - 1, userId: 'u2', claimToken: undefined }), NOW); // otra cuenta
    const order: string[] = [];
    let active = 0;
    finishRun.mockImplementation(async (id: string) => {
      active++;
      expect(active).toBe(1);
      order.push(id);
      await Promise.resolve();
      active--;
      return ok(id);
    });
    const onSent = vi.fn();
    await flushPending({ onSent });
    expect(order).toEqual(['a']);
    expect(onSent).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual(['b', 'c']);
    expect(nextPendingAt(NOW)).toBe(NOW + 60_000);
  });

  it('409 run_already_finished cuenta como enviada (onAlready), sin onSent', async () => {
    enqueue(run('a'), NOW);
    finishRun.mockRejectedValue(new ApiError(409, 'run_already_finished', ''));
    const onSent = vi.fn();
    const onAlready = vi.fn();
    await flushPending({ onSent, onAlready });
    expect(onSent).not.toHaveBeenCalled();
    expect(onAlready).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual([]);
  });

  it('error de red: sigue en la cola con la próxima espera', async () => {
    enqueue(run('a'), NOW);
    finishRun.mockRejectedValue(new ApiError(0, 'network', ''));
    await flushPending({ onSent: vi.fn() });
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 1, nextAt: NOW + BACKOFF_MS[0] });
    expect(nextPendingAt(NOW)).toBe(NOW + BACKOFF_MS[0]);
  });

  it('un pedido con opciones durante un reenvío en curso no se pierde: se hace una pasada más', async () => {
    enqueue(run('a', { localStart: NOW - 2 }), NOW);
    // falló por red hace 1 min: solo se manda con networkBack
    enqueue(run('b', { localStart: NOW - 1, attempts: 3, nextAt: NOW + 60_000, lastFail: 'net' }), NOW);
    let resolveA!: (r: RunResult) => void;
    const sent: string[] = [];
    finishRun.mockImplementation((id: string) => {
      sent.push(id);
      return id === 'a' ? new Promise((r) => (resolveA = r)) : Promise.resolve(ok(id));
    });
    const onSent = vi.fn();
    const first = flushPending({ onSent });
    await vi.waitFor(() => expect(sent).toEqual(['a']));
    // llega `online` (y otro pedido sin opciones) mientras se manda 'a'
    const second = flushPending({ onSent }, { networkBack: true });
    const third = flushPending({ onSent });
    expect(second).toBe(first);
    expect(third).toBe(first);
    resolveA(ok('a'));
    await second;
    expect(sent).toEqual(['a', 'b']);
    expect(onSent).toHaveBeenCalledTimes(2);
    expect(ids()).toEqual([]);
    // terminó: un pedido nuevo empieza otro reenvío
    expect(flushPending({ onSent })).not.toBe(first);
  });

  it('junta las opciones de varios pedidos en curso', async () => {
    authed('u1');
    enqueue(run('a', { localStart: NOW - 3 }), NOW);
    enqueue(run('srv', { localStart: NOW - 2, attempts: 3, nextAt: NOW + 60_000, lastFail: 'server' }), NOW);
    enqueue(run('auth', { localStart: NOW - 1, userId: 'u1', claimToken: undefined, attempts: 1, nextAt: NOW + AUTH_WAIT_MS, authWait: true }), NOW);
    let resolveA!: (r: RunResult) => void;
    const sent: string[] = [];
    finishRun.mockImplementation((id: string) => {
      sent.push(id);
      return id === 'a' ? new Promise((r) => (resolveA = r)) : Promise.resolve(ok(id));
    });
    const p = flushPending({ onSent: vi.fn() });
    await vi.waitFor(() => expect(sent).toEqual(['a']));
    void flushPending({ onSent: vi.fn() }, { appResumed: true });
    void flushPending({ onSent: vi.fn() }, { sessionChanged: true });
    resolveA(ok('a'));
    await p;
    expect(sent).toEqual(['a', 'srv', 'auth']);
  });

  it('salta la que ya se está enviando', async () => {
    enqueue(run('a'), NOW);
    let resolve!: (r: RunResult) => void;
    finishRun.mockImplementation(() => new Promise((r) => (resolve = r)));
    const p = sendPending(run('a'));
    const onSent = vi.fn();
    await flushPending({ onSent });
    expect(finishRun).toHaveBeenCalledTimes(1);
    expect(onSent).not.toHaveBeenCalled();
    resolve(ok('a'));
    await p;
  });
});

describe('volver la conexión adelanta la espera', () => {
  /** Partida con `n` fallos del tipo `e`, el último hace `ago` ms (la hora vuelve a NOW). */
  async function failed(id: string, e: ApiError, n: number, ago: number) {
    vi.setSystemTime(NOW - ago);
    enqueue(run(id), NOW - ago);
    finishRun.mockRejectedValue(e);
    for (let i = 0; i < n; i++) {
      await expect(sendPending(run(id))).rejects.toThrow();
    }
    vi.setSystemTime(NOW);
    finishRun.mockReset();
    return loadPending(NOW).find((r) => r.runId === id)!;
  }
  const net = new ApiError(0, 'network', '');
  const s503 = new ApiError(503, 'http_503', '');
  const s429 = new ApiError(429, 'rate_limited', '');

  it('guarda el tipo del último fallo (y lo quita con un 401)', async () => {
    expect(failKindOf(net)).toBe('net');
    expect(failKindOf(new ApiError(0, 'timeout', ''))).toBe('net');
    expect(failKindOf(s503)).toBe('server');
    expect(failKindOf(s429)).toBe('rate');
    expect(failKindOf(new Error('x'))).toBeUndefined();
    expect((await failed('a', net, 1, 0)).lastFail).toBe('net');
    expect((await failed('b', s503, 1, 0)).lastFail).toBe('server');
    expect((await failed('c', s429, 1, 0)).lastFail).toBe('rate');
    // un error que no es ApiError no deja tipo (no se adelanta)
    const d = await failed('d', new Error('raro') as never, 1, 0);
    expect(d.attempts).toBe(1);
    expect('lastFail' in d).toBe(false);
    // 401 después de un fallo de red: manda la espera por sesión
    authed('u1');
    const r = run('e', { userId: 'u1', claimToken: undefined, attempts: 2, nextAt: NOW + 1, lastFail: 'net' });
    enqueue(r, NOW);
    finishRun.mockRejectedValue(new ApiError(401, 'unauthorized', ''));
    await expect(sendPending(r)).rejects.toThrow();
    const e = loadPending(NOW).find((x) => x.runId === 'e')!;
    expect(e).toMatchObject({ attempts: 2, authWait: true });
    expect('lastFail' in e).toBe(false);
    expect(isDue(e, { networkBack: true, appResumed: true }, NOW)).toBe(false);
  });

  it('online: manda ya la que falló por red, aunque falten minutos del intervalo', async () => {
    const r = await failed('a', net, 4, 60_000); // 4.º fallo hace 1 min: espera 5 min
    expect(r).toMatchObject({ attempts: 4, nextAt: NOW - 60_000 + BACKOFF_MS[3], lastFail: 'net' });
    // sin la opción, no toca
    await flushPending({ onSent: vi.fn() });
    expect(finishRun).not.toHaveBeenCalled();
    finishRun.mockResolvedValue(ok('a'));
    const onSent = vi.fn();
    await flushPending({ onSent }, { networkBack: true });
    expect(finishRun).toHaveBeenCalledTimes(1);
    expect(onSent).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual([]);
  });

  it('si el adelantado vuelve a fallar por red, no gasta intento y la espera se corre desde ahora', async () => {
    await failed('a', net, 3, 60_000); // nextAt = NOW + 1 min
    finishRun.mockRejectedValue(net);
    await flushPending({ onSent: vi.fn() }, { networkBack: true });
    expect(finishRun).toHaveBeenCalledTimes(1);
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 3, nextAt: NOW + BACKOFF_MS[2], lastFail: 'net' });
  });

  it('sin red, cambiar de app cada 10 s durante 10 min no gasta intentos ni pierde la partida', async () => {
    await failed('a', net, 4, 0); // espera 5 min: cada cambio de app es un intento adelantado
    finishRun.mockRejectedValue(net);
    let t = NOW;
    for (let i = 0; i < 60; i++) {
      t += EARLY_RETRY_MIN_MS;
      vi.setSystemTime(t);
      await flushPending({ onSent: vi.fn() }, { networkBack: true, appResumed: true });
    }
    expect(finishRun.mock.calls.length).toBeGreaterThan(MAX_ATTEMPTS);
    expect(loadPending(t)[0]).toMatchObject({ attempts: 4, nextAt: t + BACKOFF_MS[3], lastFail: 'net' });
  });

  it('el adelantado con 5xx tampoco gasta intento; con 429 sí (y ya no se adelanta)', async () => {
    await failed('a', s503, 3, 60_000); // nextAt = NOW + 1 min
    finishRun.mockRejectedValue(s503);
    await flushPending({ onSent: vi.fn() }, { appResumed: true });
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 3, nextAt: NOW + BACKOFF_MS[2], lastFail: 'server' });
    vi.setSystemTime(NOW + EARLY_RETRY_MIN_MS);
    finishRun.mockRejectedValue(s429);
    await flushPending({ onSent: vi.fn() }, { appResumed: true });
    const r = loadPending(NOW)[0];
    expect(r).toMatchObject({ attempts: 4, nextAt: NOW + EARLY_RETRY_MIN_MS + backoffMs(4, s429), lastFail: 'rate' });
    expect(isDue(r, { networkBack: true, appResumed: true }, NOW + 2 * EARLY_RETRY_MIN_MS)).toBe(false);
  });

  it('un intento que ya tocaba (nextAt pasado) cuenta aunque venga con networkBack', async () => {
    await failed('a', net, 2, BACKOFF_MS[1] + 1);
    finishRun.mockRejectedValue(net);
    await flushPending({ onSent: vi.fn() }, { networkBack: true, appResumed: true });
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 3, nextAt: NOW + BACKOFF_MS[2] });
  });

  it('el adelantado que falla nunca acorta la espera guardada', async () => {
    const r = run('a', { attempts: 2, nextAt: NOW + 3_600_000, lastFail: 'net' });
    enqueue(r, NOW);
    finishRun.mockRejectedValue(net);
    await expect(sendPending(r, { early: true })).rejects.toThrow();
    expect(loadPending(NOW)[0]).toMatchObject({ attempts: 2, nextAt: NOW + 3_600_000 });
  });

  it('online no adelanta 5xx, 429 ni 401; abrir la app adelanta red y 5xx pero no 429 ni 401', async () => {
    await failed('net', net, 3, 60_000);
    await failed('srv', s503, 3, 60_000);
    // la cola guarda hasta MAX_RUNS (3): el 429 se revisa aparte
    const rate = await failed('rate', s429, 3, 60_000);
    removePending('rate', NOW);
    expect(isDue(rate, { networkBack: true, appResumed: true, sessionChanged: true }, NOW)).toBe(false);
    authed('u1');
    enqueue(run('auth', { userId: 'u1', claimToken: undefined, attempts: 3, nextAt: NOW + AUTH_WAIT_MS, authWait: true }), NOW);
    const sent: string[] = [];
    finishRun.mockImplementation(async (id: string) => {
      sent.push(id);
      return ok(id);
    });
    await flushPending({ onSent: vi.fn() }, { networkBack: true });
    expect(sent).toEqual(['net']);
    await flushPending({ onSent: vi.fn() }, { networkBack: true, appResumed: true });
    expect(sent).toEqual(['net', 'srv']);
    expect(ids()).toEqual(['auth']);
  });

  it('no adelanta si el último fallo fue hace menos de EARLY_RETRY_MIN_MS (no gasta intentos sin red)', async () => {
    const r = await failed('a', net, 3, EARLY_RETRY_MIN_MS - 1);
    expect(isDue(r, { networkBack: true, appResumed: true }, NOW)).toBe(false);
    expect(isDue(r, { networkBack: true }, NOW + 1)).toBe(true);
    await flushPending({ onSent: vi.fn() }, { networkBack: true, appResumed: true });
    expect(finishRun).not.toHaveBeenCalled();
  });

  it('cola guardada antes (sin lastFail) y valores desconocidos: se leen y esperan nextAt', () => {
    const old = run('a', { attempts: 3, nextAt: NOW + 60_000 });
    const raw = JSON.stringify({ v: 1, runs: [old, { ...run('b', { attempts: 3, nextAt: NOW + 60_000 }), lastFail: 'otro' }] });
    const runs = parsePending(raw, NOW);
    expect(runs.map((x) => x.runId)).toEqual(['a', 'b']);
    for (const x of runs) {
      expect(isDue(x, { networkBack: true, appResumed: true }, NOW)).toBe(false);
      expect(isDue(x, {}, NOW + 60_000)).toBe(true);
    }
    // un tipo que no es texto sí invalida (como los demás campos)
    expect(parsePending(JSON.stringify({ v: 1, runs: [{ ...old, lastFail: 3 }] }), NOW)).toEqual([]);
  });
});

describe('envío compartido con la pantalla final', () => {
  const base = { runId: 'a', mode: 'normal' as const, userId: null, claimToken: 'ct-a', startedAt: 'x', localStart: NOW };
  const result = { inputs: [[1, 2, 3]] as [number, number, number][], killed: 10, missed: 1 };

  it('"Reintentar" se suma al reenvío en curso: el resultado lo maneja solo la pantalla', async () => {
    enqueue(run('a'), NOW);
    let resolve!: (r: RunResult) => void;
    finishRun.mockImplementation(() => new Promise((r) => (resolve = r)));
    const onSent = vi.fn();
    const flush = flushPending({ onSent });
    await Promise.resolve();
    expect(finishRun).toHaveBeenCalledTimes(1);
    const ui = submitPending(base, result);
    resolve(ok('a'));
    await expect(ui).resolves.toMatchObject({ valid: true });
    await flush;
    expect(finishRun).toHaveBeenCalledTimes(1);
    expect(onSent).not.toHaveBeenCalled();
  });

  it('si la pantalla ya recibió su error, un reenvío posterior sí avisa (onSent)', async () => {
    finishRun.mockRejectedValueOnce(new ApiError(0, 'network', ''));
    await expect(submitPending(base, result)).rejects.toMatchObject({ code: 'network' });
    vi.setSystemTime(NOW + BACKOFF_MS[0]);
    finishRun.mockResolvedValue(ok('a'));
    const onSent = vi.fn();
    await flushPending({ onSent });
    expect(onSent).toHaveBeenCalledTimes(1);
  });

  it('tras recargar (sin pantalla), el reenvío avisa', async () => {
    enqueue(run('a'), NOW);
    resetPendingForTests();
    finishRun.mockResolvedValue(ok('a'));
    const onSent = vi.fn();
    await flushPending({ onSent });
    expect(onSent).toHaveBeenCalledTimes(1);
  });
});

describe('reclamo automático (provisional)', () => {
  const guest = run('a');
  const res = ok('a', { claimable: true });
  it('solo invitado válido y reclamable, con sesión', () => {
    expect(shouldAutoClaim(guest, res, { status: 'authed', user: { id: 'u1' } as never })).toBe(true);
    expect(shouldAutoClaim(guest, res, { status: 'guest', user: null })).toBe(false);
    expect(shouldAutoClaim(guest, ok('a'), { status: 'authed', user: { id: 'u1' } as never })).toBe(false);
    expect(shouldAutoClaim(guest, { ...res, valid: false }, { status: 'authed', user: { id: 'u1' } as never })).toBe(false);
    expect(shouldAutoClaim(run('a', { userId: 'u1', claimToken: undefined }), res, { status: 'authed', user: { id: 'u1' } as never })).toBe(false);
  });
});
