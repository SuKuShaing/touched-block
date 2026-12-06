import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { LeaderboardCacheService } from './leaderboard-cache.service';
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
    expect((await svc.snapshot('month', NOW)).rows.map((r) => r.userId)).toEqual(['c']);
    expect(load).not.toHaveBeenCalled();
    expect(snap).toHaveBeenCalledTimes(1);
  });
});
