import { describe, expect, it, vi } from 'vitest';
import { SingleFlightCache } from './single-flight-cache';

const TTL = 60_000;
const fresh = (now: number) => (s: number) => now - s >= 0 && now - s < TTL;

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('SingleFlightCache', () => {
  it('dos pedidos dentro de 60 s hacen una sola carga', async () => {
    const c = new SingleFlightCache<string>();
    const load = vi.fn(async () => 'v1');
    expect(await c.get('k', 0, fresh(0), load)).toBe('v1');
    expect(await c.get('k', 59_999, fresh(59_999), load)).toBe('v1');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('50 pedidos simultáneos con la entrada vencida hacen una sola carga', async () => {
    const c = new SingleFlightCache<number>();
    await c.get('k', 0, fresh(0), async () => 0);
    const d = deferred<number>();
    const load = vi.fn(() => d.promise);
    const now = 120_000;
    const all = Promise.all(Array.from({ length: 50 }, () => c.get('k', now, fresh(now), load)));
    d.resolve(7);
    expect(await all).toEqual(Array(50).fill(7));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('a los 61 s vuelve a cargar', async () => {
    const c = new SingleFlightCache<string>();
    let n = 0;
    const load = async () => `v${++n}`;
    await c.get('k', 0, fresh(0), load);
    expect(await c.get('k', 61_000, fresh(61_000), load)).toBe('v2');
  });

  it('un reloj anterior al sello (now < stamp) la da por vencida', async () => {
    const c = new SingleFlightCache<string>();
    let n = 0;
    const load = async () => `v${++n}`;
    await c.get('k', 10_000, fresh(10_000), load);
    expect(await c.get('k', 5_000, fresh(5_000), load)).toBe('v2');
  });

  it('invalidar durante la carga: sus esperas reciben el resultado, pero no se guarda', async () => {
    const c = new SingleFlightCache<string>();
    const d = deferred<string>();
    const p = c.get('k', 0, fresh(0), () => d.promise);
    c.invalidate('k');
    expect(c.hasInflight('k')).toBe(false);
    d.resolve('viejo');
    expect(await p).toBe('viejo');
    expect(c.peek('k')).toBeUndefined();
    const load = vi.fn(async () => 'nuevo');
    expect(await c.get('k', 1, fresh(1), load)).toBe('nuevo');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('una carga fallida no se guarda y todos los que esperaban reciben el error', async () => {
    const c = new SingleFlightCache<string>();
    const d = deferred<string>();
    const load = vi.fn(() => d.promise);
    const a = c.get('k', 0, fresh(0), load);
    const b = c.get('k', 0, fresh(0), load);
    d.reject(new Error('db'));
    await expect(a).rejects.toThrow('db');
    await expect(b).rejects.toThrow('db');
    expect(load).toHaveBeenCalledTimes(1);
    expect(c.peek('k')).toBeUndefined();
    expect(c.hasInflight('k')).toBe(false);
    expect(await c.get('k', 0, fresh(0), async () => 'ok')).toBe('ok');
  });

  it('no se suma a una carga en vuelo que no le sirve (otro día)', async () => {
    const c = new SingleFlightCache<string, string>();
    const d = deferred<string>();
    const ayer = c.get('k', '2026-12-05', (s) => s === '2026-12-05', () => d.promise);
    const hoy = await c.get('k', '2026-12-06', (s) => s === '2026-12-06', async () => 'hoy');
    d.resolve('ayer');
    expect(await ayer).toBe('ayer');
    expect(hoy).toBe('hoy');
    expect(c.peek('k')).toBe('hoy'); // la carga vieja no pisa la nueva
  });

  it('update conserva el sello; clear descarta todo', async () => {
    const c = new SingleFlightCache<number>();
    await c.get('k', 0, fresh(0), async () => 1);
    c.update('k', (v) => v + 1);
    const load = vi.fn(async () => 99);
    expect(await c.get('k', 1, fresh(1), load)).toBe(2);
    c.clear();
    expect(await c.get('k', 1, fresh(1), load)).toBe(99);
  });
});
