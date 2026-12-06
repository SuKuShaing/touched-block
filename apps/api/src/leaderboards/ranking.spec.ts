import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { BestScoresService } from './best-scores.service';
import { writeIfBetter } from './ranking';

/** Funciones falsas que devuelven, en orden, los `count` dados. */
const counts = (...values: number[]) => {
  const fn = vi.fn<() => Promise<{ count: number }>>();
  for (const count of values) fn.mockResolvedValueOnce({ count });
  return fn;
};

describe('writeIfBetter', () => {
  it('sin fila guardada: la inserta', async () => {
    const update = counts(0);
    const insert = counts(1);
    expect(await writeIfBetter(update, insert)).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('lo guardado es igual o mejor: no cambia nada y no falla', async () => {
    const update = counts(0, 0);
    const insert = counts(0);
    expect(await writeIfBetter(update, insert)).toBe(false);
    expect(update).toHaveBeenCalledTimes(2);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('lo guardado es peor: lo actualiza sin intentar insertar', async () => {
    const update = counts(1);
    const insert = counts();
    expect(await writeIfBetter(update, insert)).toBe(true);
    expect(insert).not.toHaveBeenCalled();
  });

  it('carrera: otra petición insertó uno peor entre medio, y la segunda actualización lo corrige', async () => {
    const update = counts(0, 1);
    const insert = counts(0);
    expect(await writeIfBetter(update, insert)).toBe(true);
    expect(update).toHaveBeenCalledTimes(2);
  });
});

describe('BestScoresService.record', () => {
  const fakePrisma = (updateCounts: number[], insertCounts: number[]) => {
    const bestScore = {
      updateMany: counts(...updateCounts),
      createMany: counts(...insertCounts),
      create: vi.fn(),
    };
    return { prisma: { bestScore } as unknown as PrismaService, bestScore };
  };
  const score = { killed: 10, missed: 2, achievedAt: new Date('2026-12-05T10:00:00Z') };

  it('escribe solo las filas día e histórico, con insert sin error y nunca con create', async () => {
    // día: no existía (insert); histórico: ya había uno mejor (update, insert vacío, update)
    const { prisma, bestScore } = fakePrisma([0, 0, 0], [1, 0]);
    const improved = await new BestScoresService(prisma).record('u1', 'r1', score, 'CL');
    expect(improved).toEqual(['day']);
    expect(bestScore.create).not.toHaveBeenCalled();
    const inserted = bestScore.createMany.mock.calls.map((c) => (c as unknown as [{ data: { periodType: string; periodKey: string }[]; skipDuplicates: boolean }])[0]);
    expect(inserted.map((a) => [a.data[0].periodType, a.data[0].periodKey, a.skipDuplicates])).toEqual([
      ['day', '2026-12-05', true],
      ['all', 'all', true],
    ]);
  });

  it('usa el cliente que recibe (p. ej. una transacción) en vez del suyo', async () => {
    const own = fakePrisma([], []);
    const tx = fakePrisma([1, 1], []);
    const improved = await new BestScoresService(own.prisma).record('u1', 'r1', score, null, tx.prisma);
    expect(improved).toEqual(['day', 'all']);
    expect(own.bestScore.updateMany).not.toHaveBeenCalled();
    expect(tx.bestScore.updateMany).toHaveBeenCalledTimes(2);
  });
});
