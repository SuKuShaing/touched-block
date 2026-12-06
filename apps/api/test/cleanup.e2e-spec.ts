import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RULES_VERSION } from '@tb/engine';
import { BestScoresService } from '../src/leaderboards/best-scores.service';
import { LeaderboardCacheService } from '../src/leaderboards/leaderboard-cache.service';
import { LeaderboardsService } from '../src/leaderboards/leaderboards.service';
import { dayKey } from '../src/leaderboards/periods';
import { RunsService } from '../src/runs/runs.service';
import { type TestApp, type TestUser, bearer, createTestApp } from './helpers/app';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
});
beforeEach(async () => {
  await t.reset();
});
afterAll(async () => {
  await t?.app.close();
});

const DAY = 24 * 3_600_000;
const TAPS = [
  [10, 100, 200],
  [20, 150, 250],
];

/** Partida terminada en `at`, insertada a mano (con toques salvo `inputs: false`); las válidas guardan sus récords. */
async function insertRun(
  u: TestUser,
  at: Date,
  opts: { status?: 'valid' | 'rejected'; killed?: number; inputs?: boolean; country?: string | null } = {},
) {
  const status = opts.status ?? 'valid';
  const killed = opts.killed ?? 5;
  const run = await t.prisma.run.create({
    data: {
      userId: u.id,
      seed: 1,
      rulesVersion: RULES_VERSION,
      maxLives: 5,
      fieldW: 390,
      fieldH: 640,
      status,
      mode: 'normal',
      killed,
      missed: 0,
      ticks: 600,
      durationMs: 10_000,
      bestStreak: 3,
      endReason: 'tiempo',
      ...(status === 'rejected' ? { rejectReason: 'mismatch' } : {}),
      ...(opts.inputs === false ? {} : { inputs: TAPS }),
      startedAt: new Date(at.getTime() - 10_000),
      finishedAt: at,
    },
  });
  if (status === 'valid') {
    await t.app.get(BestScoresService).record(u.id, run.id, { killed, missed: 0, achievedAt: at }, opts.country ?? null);
  }
  return run.id;
}

/** id → ¿la columna inputs es NULL de SQL? (null si la fila ya no existe). */
async function inputsNull(ids: string[]) {
  const rows = await t.prisma.$queryRaw<{ id: string; n: boolean }[]>`
    SELECT "id", "inputs" IS NULL AS n FROM "Run" WHERE "id" = ANY(${ids})`;
  const m = new Map(rows.map((r) => [r.id, r.n]));
  return ids.map((id) => m.get(id) ?? null);
}

/** Sin `from` (el inicio de la ventana sale del reloj real y cambia entre una llamada y otra). */
const withoutFrom = ({ from: _f, ...rest }: Record<string, unknown>) => rest;

const sansInputs = <T extends { inputs?: unknown }>(r: T) => {
  const { inputs: _i, ...rest } = r;
  return rest;
};

describe('limpieza: toques y partidas rechazadas (20 días)', () => {
  it('quita los toques a las válidas de 21 días, borra las rechazadas de 21 días y no cambia historial, récord ni posición', async () => {
    const now = new Date();
    const u = await t.login('cl-1', 'Limpia', 'CL');
    const other = await t.login('cl-2', 'Otro', 'CL');
    const played = await t.playRun(u, { kills: 4 }); // una partida real, recién terminada
    expect(played.finish.body).toMatchObject({ valid: true });
    const v21 = await insertRun(u, new Date(now.getTime() - 21 * DAY), { killed: 12, country: 'CL' });
    const v19 = await insertRun(u, new Date(now.getTime() - 19 * DAY), { killed: 7, country: 'CL' });
    const r21 = await insertRun(u, new Date(now.getTime() - 21 * DAY), { status: 'rejected' });
    const r19 = await insertRun(u, new Date(now.getTime() - 19 * DAY), { status: 'rejected' });
    await insertRun(other, new Date(now.getTime() - 25 * DAY), { killed: 20, country: 'CL' });
    const best = t.app.get(BestScoresService);

    const historyBefore = (await t.http().get('/me/runs?period=all&limit=100').set(bearer(u)).expect(200)).body;
    const yearBefore = withoutFrom((await t.http().get('/me/runs?period=year&limit=100').set(bearer(u)).expect(200)).body);
    const bestBefore = await best.bestAll(u.id);
    const ranksBefore = await best.ranksOf(u.id);
    const v21Before = await t.prisma.run.findUniqueOrThrow({ where: { id: v21 } });
    expect(await inputsNull([played.start.runId, v21, v19, r21, r19])).toEqual([false, false, false, false, false]);

    const res = await t.app.get(RunsService).cleanup(now);
    expect(res).toMatchObject({ inputsCleared: 2, rejectedRuns: 1, more: false }); // v21 y la de `other`

    expect(await inputsNull([played.start.runId, v21, v19, r21, r19])).toEqual([false, true, false, null, false]);
    const v21After = await t.prisma.run.findUniqueOrThrow({ where: { id: v21 } });
    expect(sansInputs(v21After)).toEqual(sansInputs(v21Before));

    expect((await t.http().get('/me/runs?period=all&limit=100').set(bearer(u)).expect(200)).body).toEqual(historyBefore);
    expect(withoutFrom((await t.http().get('/me/runs?period=year&limit=100').set(bearer(u)).expect(200)).body)).toEqual(yearBefore);
    expect(await best.bestAll(u.id)).toEqual(bestBefore);
    expect(bestBefore).toMatchObject({ runId: v21, killed: 12 });
    expect(await best.ranksOf(u.id)).toEqual(ranksBefore);

    // una segunda pasada no hace nada más
    expect(await t.app.get(RunsService).cleanup(now)).toMatchObject({ inputsCleared: 0, rejectedRuns: 0, more: false });
  });

  it('va en lotes con tope: 5 partidas, lotes de 2, a lo más 2 lotes → 4 y avisa que quedan más', async () => {
    const now = new Date();
    const u = await t.login('cl-3', 'Lotes');
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.push(await insertRun(u, new Date(now.getTime() - (30 + i) * DAY), { killed: i + 1 }));
    const runs = t.app.get(RunsService);

    const first = await runs.cleanup(now, { batchSize: 2, maxBatches: 2 });
    expect(first).toMatchObject({ inputsCleared: 4, more: true });
    expect((await inputsNull(ids)).filter((n) => n === false)).toHaveLength(1);

    const second = await runs.cleanup(now, { batchSize: 2, maxBatches: 2 });
    expect(second).toMatchObject({ inputsCleared: 1, more: false });
    expect(await inputsNull(ids)).toEqual([true, true, true, true, true]);
  });

  it('las rechazadas también van en lotes y nunca se borran partidas válidas', async () => {
    const now = new Date();
    const u = await t.login('cl-4', 'Rechazos');
    for (let i = 0; i < 3; i++) await insertRun(u, new Date(now.getTime() - (40 + i) * DAY), { status: 'rejected' });
    const valid = await insertRun(u, new Date(now.getTime() - 400 * DAY), { inputs: false });

    expect(await t.app.get(RunsService).cleanup(now, { batchSize: 2, maxBatches: 1 })).toMatchObject({ rejectedRuns: 2, more: true });
    expect(await t.app.get(RunsService).cleanup(now, { batchSize: 2, maxBatches: 1 })).toMatchObject({ rejectedRuns: 1, more: false });
    expect(await t.prisma.run.count({ where: { userId: u.id, status: 'rejected' } })).toBe(0);
    expect(await t.prisma.run.findUnique({ where: { id: valid } })).not.toBeNull();
  });
});

describe('limpieza: filas viejas de BestScore', () => {
  it('borra las filas de semana/mes/año y deja day y all', async () => {
    const u = await t.login('cl-5', 'Calendario', 'CL');
    const at = new Date();
    const runId = await insertRun(u, at, { killed: 9, inputs: false, country: 'CL' });
    const row = { userId: u.id, rulesVersion: RULES_VERSION, killed: 9, missed: 0, achievedAt: at, runId, country: 'CL' };
    await t.prisma.bestScore.createMany({
      data: [
        { ...row, periodType: 'week', periodKey: '2026-W48' },
        { ...row, periodType: 'week', periodKey: '2026-W49' },
        { ...row, periodType: 'month', periodKey: '2026-12' },
        { ...row, periodType: 'year', periodKey: '2026' },
      ],
    });
    const res = await t.app.get(RunsService).cleanup(at, { batchSize: 3, maxBatches: 5 });
    expect(res).toMatchObject({ calendarBestScores: 4, oldDayBestScores: 0, more: false });
    const left = await t.prisma.bestScore.findMany({ where: { userId: u.id }, select: { periodType: true, periodKey: true } });
    expect(left.map((r) => r.periodType).sort()).toEqual(['all', 'day']);
  });

  describe('filas day de más de 366 días, con un reloj fijo', () => {
    // ahora = 15-jun-2030 12:00 UTC
    const now = new Date('2030-06-15T12:00:00Z');
    const ago = (days: number, hours = 0) => new Date(now.getTime() - days * DAY + hours * 3_600_000);

    it('conserva dayKey(now − 366 d), borra dayKey(now − 367 d) y el ranking de 365 días queda igual', async () => {
      const ana = await t.login('cl-a', 'Ana', 'CL');
      const beto = await t.login('cl-b', 'Beto', 'CL');
      const ciro = await t.login('cl-c', 'Ciro', 'AR');
      const dani = await t.login('cl-d', 'Dani', 'AR');
      const eva = await t.login('cl-e', 'Eva', 'CL');
      await insertRun(ana, ago(1), { killed: 10, inputs: false, country: 'CL' });
      await insertRun(ana, ago(366), { killed: 60, inputs: false, country: 'CL' }); // fila day que se conserva
      await insertRun(beto, ago(367), { killed: 70, inputs: false, country: 'CL' }); // fila day que se borra
      await insertRun(beto, ago(200), { killed: 8, inputs: false, country: 'CL' });
      await insertRun(ciro, ago(364), { killed: 30, inputs: false, country: 'AR' }); // el día más viejo que lee la ventana
      await insertRun(dani, ago(365, 1), { killed: 40, inputs: false, country: 'AR' }); // el día del corte, dentro
      await insertRun(dani, ago(365, -1), { killed: 90, inputs: false, country: 'AR' }); // el día del corte, fuera
      await insertRun(eva, ago(100), { killed: 15, inputs: false, country: 'CL' });
      await t.http().post(`/follows/${ana.id}`).set(bearer(eva)).expect(204);
      await t.http().post(`/follows/${beto.id}`).set(bearer(eva)).expect(204);
      await t.http().post(`/follows/${dani.id}`).set(bearer(eva)).expect(204);

      const lbs = t.app.get(LeaderboardsService);
      const boards = () =>
        Promise.all([
          lbs.get({ scope: 'world', period: 'year', limit: 50, userId: eva.id, now }),
          lbs.get({ scope: 'friends', period: 'year', limit: 50, userId: eva.id, now }),
          lbs.get({ scope: 'country', period: 'year', limit: 50, userId: eva.id, now }),
          lbs.get({ scope: 'world', period: 'all', limit: 50, userId: eva.id, now }),
        ]);
      const before = await boards();
      // mundo y país: la foto de los días UTC completos hasta ayer, que incluye todo el día del corte
      // (dani 90); amigos: la ventana móvil, en vivo (dani 40)
      expect(before[0].entries.map((e) => [e.username, e.killed])).toEqual([
        ['dani', 90],
        ['ciro', 30],
        ['eva', 15],
        ['ana', 10],
        ['beto', 8],
      ]);
      const dayKeys = async () =>
        (await t.prisma.bestScore.findMany({ where: { periodType: 'day' }, select: { periodKey: true } })).map((r) => r.periodKey);
      expect(await dayKeys()).toContain(dayKey(ago(367)));

      const res = await t.app.get(RunsService).cleanup(now);
      expect(res).toMatchObject({ oldDayBestScores: 1, calendarBestScores: 0, more: false });
      const keys = await dayKeys();
      expect(keys).toContain(dayKey(ago(366)));
      expect(keys).not.toContain(dayKey(ago(367)));
      expect(keys).toContain(dayKey(ago(364)));
      expect(before[1].entries.map((e) => [e.username, e.killed])).toEqual([
        ['dani', 40],
        ['eva', 15],
        ['ana', 10],
        ['beto', 8],
      ]);
      t.app.get(LeaderboardCacheService).clear(); // que la foto se vuelva a calcular
      expect(await boards()).toEqual(before);
    });
  });
});
