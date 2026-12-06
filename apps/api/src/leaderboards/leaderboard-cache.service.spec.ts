import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { LeaderboardCacheService, MAX_AHEAD_MS, WEEK_TTL_MS, snapshotFresh, weekFresh } from './leaderboard-cache.service';
import { DAY_MS } from './periods';
import type { Score } from './ranking';
import { type BoardRow, makeBoard } from './sorted-board';

const NOW = new Date('2026-12-06T12:00:00Z');
const T0 = NOW.getTime() - 3_600_000;
const id = (i: number) => `u${String(i).padStart(5, '0')}`;
const row = (userId: string, killed: number, country = 'CL'): BoardRow => ({ userId, username: userId, country, killed, missed: 0, at: T0 });
const score = (killed: number, at = new Date(T0 + 1)): Score => ({ killed, missed: 0, achievedAt: at });

/** Servicio con la lista de 7 días ya cargada con `rows`. Devuelve también el espía de cargas. */
async function withBoard(rows: BoardRow[]) {
  const svc = new LeaderboardCacheService({} as PrismaService);
  const load = vi.spyOn(svc, 'loadWeek').mockImplementation(async () => makeBoard(rows));
  await svc.weekWorld(NOW);
  load.mockClear();
  /** ¿Se invalidó? (la siguiente petición vuelve a cargar). */
  const reloaded = async () => {
    await svc.weekWorld(new Date(NOW.getTime() + 1000));
    return load.mock.calls.length > 0;
  };
  return { svc, load, reloaded };
}

/** 150 jugadores: id(i) con 1000 − i destruidos (el puesto 100 tiene 901). */
const big = (country = (i: number) => (i % 2 ? 'AR' : 'CL')) => Array.from({ length: 150 }, (_, i) => row(id(i), 1000 - i, country(i)));

describe('LeaderboardCacheService.noteImproved (regla 2)', () => {
  it('lista con menos de 100: siempre invalida', async () => {
    const { svc, reloaded } = await withBoard([row('a', 10), row('b', 5)]);
    svc.noteImproved('nuevo', score(1), 'CL', NOW);
    expect(await reloaded()).toBe(true);
  });

  it('supera al puesto 100: invalida', async () => {
    const { svc, reloaded } = await withBoard(big());
    svc.noteImproved('nuevo', score(902), null, NOW);
    expect(await reloaded()).toBe(true);
  });

  it('ya estaba entre los 100 y mejora: invalida', async () => {
    const { svc, reloaded } = await withBoard(big());
    svc.noteImproved(id(50), score(951), 'CL', NOW);
    expect(await reloaded()).toBe(true);
  });

  it('mejora pero sigue fuera del top: no invalida', async () => {
    const { svc, reloaded } = await withBoard(big(() => 'CL'));
    svc.noteImproved(id(140), score(870), 'CL', NOW); // tenía 860; el 100 del mundo y de CL tiene 901
    expect(await reloaded()).toBe(false);
  });

  it('no mejora su fila guardada: no invalida', async () => {
    const { svc, reloaded } = await withBoard([row('a', 10)]);
    svc.noteImproved('a', score(9), 'CL', NOW);
    expect(await reloaded()).toBe(false);
  });

  it('entra solo en el top de su país: invalida', async () => {
    // 150 en AR (todos mejores) y 10 en CL: con 870 no entra al mundial pero sí a CL
    const rows = [...big(() => 'AR'), ...Array.from({ length: 10 }, (_, i) => row(`cl${i}`, 100 - i, 'CL'))];
    const { svc, reloaded } = await withBoard(rows);
    svc.noteImproved('nuevo', score(870), 'AR', NOW);
    expect(await reloaded()).toBe(false);
    svc.noteImproved('nuevo', score(870), 'CL', NOW);
    expect(await reloaded()).toBe(true);
  });

  it('partida fuera de la ventana de 7 días: no hace nada', async () => {
    const { svc, reloaded } = await withBoard([row('a', 10)]);
    svc.noteImproved('nuevo', score(99, new Date(NOW.getTime() - 8 * DAY_MS)), 'CL', NOW);
    expect(await reloaded()).toBe(false);
  });

  it('sin lista guardada no hace nada; con una carga en vuelo la invalida', async () => {
    const svc = new LeaderboardCacheService({} as PrismaService);
    svc.noteImproved('x', score(1), 'CL', NOW); // nada que invalidar
    let release!: () => void;
    const load = vi.spyOn(svc, 'loadWeek').mockImplementation(
      () => new Promise((res) => (release = () => res(makeBoard([row('a', 1)])))),
    );
    const p = svc.weekWorld(NOW);
    svc.noteImproved('x', score(1), 'CL', NOW);
    release();
    await p;
    load.mockImplementation(async () => makeBoard([]));
    await svc.weekWorld(NOW);
    expect(load).toHaveBeenCalledTimes(2); // lo cargado en vuelo no quedó guardado
  });
});

describe('LeaderboardCacheService.forgetUser', () => {
  it('saca al jugador de la lista de 7 días y de las fotos sin volver a cargar', async () => {
    const { svc, load } = await withBoard([row('a', 10), row('b', 5)]);
    const snap = vi.spyOn(svc, 'loadSnapshot').mockImplementation(async () => makeBoard([row('a', 10), row('c', 2)]));
    await svc.snapshot('month', NOW);
    svc.forgetUser('a');
    expect((await svc.weekWorld(NOW)).rows.map((r) => r.userId)).toEqual(['b']);
    expect((await svc.snapshot('month', NOW)).board.rows.map((r) => r.userId)).toEqual(['c']);
    expect(load).not.toHaveBeenCalled();
    expect(snap).toHaveBeenCalledTimes(1);
  });

  it('no descarta una carga en vuelo: le saca al jugador cuando llega', async () => {
    const svc = new LeaderboardCacheService({} as PrismaService);
    let release!: () => void;
    const load = vi.spyOn(svc, 'loadWeek').mockImplementation(
      () => new Promise((res) => (release = () => res(makeBoard([row('a', 10), row('b', 5)])))),
    );
    const p = svc.weekWorld(NOW);
    svc.forgetUser('a');
    release();
    expect((await p).rows.map((r) => r.userId)).toEqual(['b']);
    expect((await svc.weekWorld(NOW)).rows.map((r) => r.userId)).toEqual(['b']);
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('frescura con relojes desordenados', () => {
  const D = Date.parse('2026-12-06T00:00:00Z'); // medianoche UTC

  it('weekFresh: −60 s < now − sello < 60 s', () => {
    expect(weekFresh(1000, 1000)).toBe(true);
    expect(weekFresh(1000 + WEEK_TTL_MS - 1, 1000)).toBe(true);
    expect(weekFresh(1000 + WEEK_TTL_MS, 1000)).toBe(false);
    expect(weekFresh(1000 - MAX_AHEAD_MS + 1, 1000)).toBe(true); // sello un poco más nuevo: sirve
    expect(weekFresh(1000 - MAX_AHEAD_MS, 1000)).toBe(false); // sello muy adelantado: no
  });

  it('snapshotFresh: mismo día, o el siguiente si el sello va menos de 60 s por delante', () => {
    expect(snapshotFresh(D + 5 * 3_600_000, D + 1)).toBe(true); // misma foto del día
    expect(snapshotFresh(D + 1, D - 1)).toBe(false); // foto de ayer: vencida
    expect(snapshotFresh(D - 100, D + 100)).toBe(true); // 23:59:59.9 tras cargar la de las 00:00
    expect(snapshotFresh(D - 100, D + DAY_MS)).toBe(false); // "mañana" (tests): no
    expect(snapshotFresh(D - MAX_AHEAD_MS, D + 1)).toBe(false);
  });

  it('7 días: una petición con un reloj un poco anterior al sello no recarga', async () => {
    const svc = new LeaderboardCacheService({} as PrismaService);
    const load = vi.spyOn(svc, 'loadWeek').mockImplementation(async () => makeBoard([row('a', 1)]));
    await svc.weekWorld(new Date(NOW.getTime() + 500));
    await svc.weekWorld(NOW);
    expect(load).toHaveBeenCalledTimes(1);
    // un `now` fijo muy en el futuro no se le sirve a la hora real
    await svc.weekWorld(new Date(NOW.getTime() + DAY_MS));
    await svc.weekWorld(NOW);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('7 días: una petición un poco anterior se suma a la carga en vuelo y no la descarta', async () => {
    const svc = new LeaderboardCacheService({} as PrismaService);
    let release!: () => void;
    const load = vi.spyOn(svc, 'loadWeek').mockImplementation(
      () => new Promise((res) => (release = () => res(makeBoard([row('a', 1)])))),
    );
    const a = svc.weekWorld(new Date(NOW.getTime() + 500));
    const b = svc.weekWorld(NOW);
    release();
    expect(await a).toBe(await b);
    await svc.weekWorld(NOW);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('foto a medianoche: la petición del día D que llega tras cargar la de D+1 recibe la de D+1 y no la pisa', async () => {
    const svc = new LeaderboardCacheService({} as PrismaService);
    const snap = vi.spyOn(svc, 'loadSnapshot').mockImplementation(async (_p, now) => makeBoard([row(`at-${now.toISOString()}`, 1)]));
    const after = new Date(D + 100); // 00:00:00.100 del 6
    const before = new Date(D - 100); // 23:59:59.900 del 5
    const nueva = await svc.snapshot('month', after);
    expect(nueva.asOf).toBe('2026-12-05');
    const tarde = await svc.snapshot('month', before);
    expect(snap).toHaveBeenCalledTimes(1);
    expect(tarde.board).toBe(nueva.board);
    // from/asOf son los de la foto servida, no los del reloj de la petición
    expect(tarde).toMatchObject({ asOf: '2026-12-05', start: new Date(D - 30 * DAY_MS) });
    expect((await svc.snapshot('month', after)).board).toBe(nueva.board);
    expect(snap).toHaveBeenCalledTimes(1);
  });

  it('foto a medianoche, en vuelo: la petición de D se suma a la carga de D+1; la de D+1 no se suma a la de D', async () => {
    const svc = new LeaderboardCacheService({} as PrismaService);
    const releases: (() => void)[] = [];
    const snap = vi.spyOn(svc, 'loadSnapshot').mockImplementation(
      (_p, now) => new Promise((res) => releases.push(() => res(makeBoard([row(dayKeyOf(now), 1)])))),
    );
    const dayKeyOf = (d: Date) => d.toISOString().slice(0, 10);
    // D+1 en vuelo; llega una de D (reloj atrasado 200 ms): se suma
    const p1 = svc.snapshot('year', new Date(D + 100));
    const p2 = svc.snapshot('year', new Date(D - 100));
    expect(snap).toHaveBeenCalledTimes(1);
    releases[0]();
    expect((await p2).board).toBe((await p1).board);
    expect((await p2).asOf).toBe('2026-12-05');

    // al revés: D en vuelo y llega D+1: carga la suya, y la de D (que termina después) no la pisa
    svc.clear();
    const q1 = svc.snapshot('year', new Date(D - 100));
    const q2 = svc.snapshot('year', new Date(D + 100));
    expect(snap).toHaveBeenCalledTimes(3);
    releases[2]();
    releases[1]();
    expect((await q1).asOf).toBe('2026-12-04');
    expect((await q2).asOf).toBe('2026-12-05');
    const later = await svc.snapshot('year', new Date(D - 50));
    expect(later.board).toBe((await q2).board);
    expect(snap).toHaveBeenCalledTimes(3);
  });
});
