import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RULES_VERSION } from '@tb/engine';
import { DailyService } from '../src/daily/daily.service';
import { BestScoresService } from '../src/leaderboards/best-scores.service';
import { type TestApp, type TestUser, createTestApp } from './helpers/app';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
  await t.reset();
});
afterAll(async () => {
  await t?.app.close();
});

const at = new Date('2030-03-10T12:00:00Z');

/** Partida válida de modo normal guardada directamente (BestScore exige una partida existente). */
async function seedRun(u: TestUser, killed: number, missed: number, finishedAt: Date, mode: 'normal' | 'daily' = 'normal') {
  const run = await t.prisma.run.create({
    data: {
      userId: u.id,
      seed: 1,
      rulesVersion: RULES_VERSION,
      maxLives: 5,
      fieldW: 390,
      fieldH: 640,
      status: 'valid',
      mode,
      ...(mode === 'daily' ? { dailyDate: '2030-03-10' } : {}),
      killed,
      missed,
      ticks: 600,
      durationMs: 10_000,
      startedAt: new Date(finishedAt.getTime() - 10_000),
      finishedAt,
    },
  });
  return run.id;
}

const rowsOf = (userId: string) =>
  t.prisma.bestScore.findMany({ where: { userId }, orderBy: { periodType: 'asc' }, select: { periodType: true, periodKey: true, killed: true, missed: true, runId: true } });

/** Conexiones de esta base abiertas después de `since` (hora del servidor). */
async function backendsSince(since: Date): Promise<number> {
  const [row] = await t.prisma.$queryRaw<{ n: bigint }[]>`
    SELECT count(*) AS n FROM pg_stat_activity WHERE datname = current_database() AND backend_start > ${since}`;
  return Number(row.n);
}

describe('BestScoresService.record', () => {
  it('peor, igual y mejor: resultado correcto y sin errores de clave única', async () => {
    const u = await t.login('bs-1', 'Ana', 'CL');
    const best = t.app.get(BestScoresService);
    const r1 = await seedRun(u, 10, 2, at);
    expect(await best.record(u.id, r1, { killed: 10, missed: 2, achievedAt: at }, 'CL')).toEqual(['day', 'all']);

    // peor (más tarde, mismo día) e igual (mismo momento): no cambian nada
    const later = new Date(at.getTime() + 60_000);
    const r2 = await seedRun(u, 9, 0, later);
    expect(await best.record(u.id, r2, { killed: 9, missed: 0, achievedAt: later }, 'CL')).toEqual([]);
    const r3 = await seedRun(u, 10, 2, at);
    expect(await best.record(u.id, r3, { killed: 10, missed: 2, achievedAt: at }, 'CL')).toEqual([]);
    expect((await rowsOf(u.id)).map((r) => r.runId)).toEqual([r1, r1]);

    // mejor: reemplaza las dos filas
    const r4 = await seedRun(u, 12, 3, later);
    expect(await best.record(u.id, r4, { killed: 12, missed: 3, achievedAt: later }, 'CL')).toEqual(['day', 'all']);
    expect(await rowsOf(u.id)).toEqual([
      { periodType: 'day', periodKey: '2030-03-10', killed: 12, missed: 3, runId: r4 },
      { periodType: 'all', periodKey: 'all', killed: 12, missed: 3, runId: r4 },
    ]);
  });

  it('no abre conexiones nuevas cuando la partida no mejora el récord', async () => {
    const u = await t.login('bs-2', 'Beto', 'CL');
    const best = t.app.get(BestScoresService);
    const top = await seedRun(u, 20, 0, at);
    await best.record(u.id, top, { killed: 20, missed: 0, achievedAt: at }, 'CL');
    const worse = await seedRun(u, 5, 0, at);
    await best.record(u.id, worse, { killed: 5, missed: 0, achievedAt: at }, 'CL'); // calienta el pool
    const [{ now }] = await t.prisma.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
    for (let i = 0; i < 10; i++) {
      expect(await best.record(u.id, worse, { killed: 5, missed: 0, achievedAt: at }, 'CL')).toEqual([]);
    }
    expect(await backendsSince(now)).toBe(0);
  });

  it('20 llamadas simultáneas del mismo usuario dejan el mejor puntaje en día e histórico', async () => {
    const u = await t.login('bs-3', 'Ciro', 'AR');
    const best = t.app.get(BestScoresService);
    const scores = Array.from({ length: 20 }, (_, i) => ({ killed: (i * 7) % 20, missed: i % 3, achievedAt: new Date(at.getTime() + i * 1000) }));
    const runs = await Promise.all(scores.map((s) => seedRun(u, s.killed, s.missed, s.achievedAt)));
    await Promise.all(scores.map((s, i) => best.record(u.id, runs[i], s, 'AR')));
    // el mejor: más destruidos (19), menos escapados y antes
    const top = scores.map((s, i) => ({ ...s, runId: runs[i] })).filter((s) => s.killed === 19).sort((a, b) => a.missed - b.missed || +a.achievedAt - +b.achievedAt)[0];
    const rows = await rowsOf(u.id);
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r).toMatchObject({ killed: 19, missed: top.missed, runId: top.runId });
  });

  it('al terminar una partida se guardan solo las filas día e histórico', async () => {
    const u = await t.login('bs-4', 'Dani', 'AR');
    const { finish } = await t.playRun(u, { kills: 3 });
    expect(finish.status).toBe(200);
    const rows = await rowsOf(u.id);
    expect(rows.map((r) => r.periodType)).toEqual(['day', 'all']);
    expect(await t.prisma.bestScore.count({ where: { periodType: { in: ['week', 'month', 'year'] } } })).toBe(0);
  });
});

describe('DailyService.recordEntry', () => {
  it('un intento peor no reemplaza al mejor, suma el intento y no falla; uno mejor lo reemplaza', async () => {
    const u = await t.login('bs-5', 'Eva', 'CL');
    const daily = t.app.get(DailyService);
    const date = '2030-03-10';
    const extra = (runId: string) => ({ runId, ticks: 600, bestStreak: 1 });
    const r1 = await seedRun(u, 8, 1, at, 'daily');
    expect(await daily.recordEntry(u.id, date, { killed: 8, missed: 1, achievedAt: at }, extra(r1), 'CL')).toBe(true);
    const r2 = await seedRun(u, 3, 0, at, 'daily');
    expect(await daily.recordEntry(u.id, date, { killed: 3, missed: 0, achievedAt: at }, extra(r2), 'CL')).toBe(false);
    expect(await t.prisma.dailyEntry.findUnique({ where: { userId_date: { userId: u.id, date } } })).toMatchObject({
      killed: 8,
      runId: r1,
      attempts: 2,
    });
    const r3 = await seedRun(u, 9, 0, at, 'daily');
    expect(await daily.recordEntry(u.id, date, { killed: 9, missed: 0, achievedAt: at }, extra(r3), 'CL')).toBe(true);
    expect(await t.prisma.dailyEntry.findUnique({ where: { userId_date: { userId: u.id, date } } })).toMatchObject({
      killed: 9,
      runId: r3,
      attempts: 3,
    });
  });
});
