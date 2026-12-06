import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RULES_VERSION } from '@tb/engine';
import { BestScoresService } from '../src/leaderboards/best-scores.service';
import { LeaderboardsService } from '../src/leaderboards/leaderboards.service';
import { RunsService } from '../src/runs/runs.service';
import { type TestApp, type TestUser, bearer, createTestApp } from './helpers/app';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
  await t.reset();
});
afterAll(async () => {
  await t?.app.close();
});

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const names = (body: { entries: { username: string }[] }) => body.entries.map((e) => e.username);

/** Guarda una partida válida de modo normal terminada en `at`, con sus récords, como lo hace la API al terminarla. */
async function seedRun(u: TestUser, killed: number, missed: number, at: Date, country: string | null) {
  const run = await t.prisma.run.create({
    data: {
      userId: u.id,
      seed: 1,
      rulesVersion: RULES_VERSION,
      maxLives: 5,
      fieldW: 390,
      fieldH: 640,
      status: 'valid',
      mode: 'normal',
      killed,
      missed,
      ticks: 600,
      durationMs: 10_000,
      startedAt: new Date(at.getTime() - 10_000),
      finishedAt: at,
    },
  });
  await t.app.get(BestScoresService).record(u.id, run.id, { killed, missed, achievedAt: at }, country);
  return run.id;
}

describe('ventanas móviles con un reloj fijo (cortes exactos de 7/30/365 días)', () => {
  // ahora = 15-jun-2030 12:00 UTC → la semana empieza el 8-jun 12:00, el mes el 16-may 12:00 y el año el 15-jun-2029 12:00
  const now = new Date('2030-06-15T12:00:00Z');
  const at = (iso: string) => new Date(iso);
  let ana: TestUser, beto: TestUser, ciro: TestUser, dani: TestUser, eva: TestUser, fede: TestUser, gabi: TestUser;
  const lb = (period: 'week' | 'month' | 'year' | 'all', extra: { userId?: string; limit?: number; scope?: 'world' | 'country' | 'friends'; country?: string } = {}) =>
    t.app.get(LeaderboardsService).get({ scope: extra.scope ?? 'world', period, limit: extra.limit ?? 50, userId: extra.userId, country: extra.country, now });

  beforeAll(async () => {
    ana = await t.login('rw-a', 'Ana', 'CL');
    beto = await t.login('rw-b', 'Beto', 'CL');
    ciro = await t.login('rw-c', 'Ciro', 'AR');
    dani = await t.login('rw-d', 'Dani', 'AR');
    eva = await t.login('rw-e', 'Eva', 'CL');
    fede = await t.login('rw-f', 'Fede', 'AR');
    gabi = await t.login('rw-g', 'Gabi', 'CL');
    await seedRun(ana, 5, 0, at('2030-06-15T11:00:00Z'), 'CL'); // hace 1 h
    await seedRun(ana, 50, 0, at('2030-06-08T01:00:00Z'), 'CL'); // el día del corte, antes del corte
    await seedRun(beto, 9, 0, at('2030-06-07T12:00:00Z'), 'CL'); // hace 8 días
    await seedRun(ciro, 11, 0, at('2030-05-15T12:00:00Z'), 'AR'); // hace 31 días
    await seedRun(dani, 13, 0, at('2029-06-14T12:00:00Z'), 'AR'); // hace 366 días
    await seedRun(eva, 20, 0, at('2030-06-08T11:00:00Z'), 'CL'); // el día del corte: antes…
    await seedRun(eva, 4, 0, at('2030-06-08T13:00:00Z'), 'CL'); // …y después del corte (mismo día UTC)
    await seedRun(fede, 6, 0, at('2030-06-08T12:00:00Z'), 'AR'); // justo en el corte: cuenta
    await seedRun(gabi, 30, 0, at('2030-06-08T11:59:59.999Z'), 'CL'); // 1 ms antes del corte: no cuenta
  });

  it('semana = últimos 7 días, aunque el mejor del día del corte haya quedado fuera', async () => {
    const res = await lb('week', { userId: eva.id });
    expect(res).toMatchObject({ period: 'week', periodKey: '7d', from: '2030-06-08T12:00:00.000Z', total: 3 });
    expect(names(res)).toEqual(['fede', 'ana', 'eva']);
    expect(res.entries.map((e) => e.killed)).toEqual([6, 5, 4]);
    expect(res.entries[2]).toMatchObject({ rank: 3, isMe: true, achievedAt: '2030-06-08T13:00:00.000Z', country: 'CL' });
    expect(res.me).toMatchObject({ rank: 3, killed: 4, missed: 0, achievedAt: '2030-06-08T13:00:00.000Z' });
  });

  it('mes = últimos 30 días; año = últimos 365 días; histórico = todo', async () => {
    const month = await lb('month');
    // mundo y país de 30/365 días: la foto de los días UTC completos hasta ayer (sin la partida de hoy de ana)
    expect(month).toMatchObject({ periodKey: '30d', from: '2030-05-16T00:00:00.000Z', asOf: '2030-06-14', total: 5 });
    expect(names(month)).toEqual(['ana', 'gabi', 'eva', 'beto', 'fede']);
    expect(month.me).toBeUndefined();

    const year = await lb('year');
    expect(year).toMatchObject({ periodKey: '365d', from: '2029-06-15T00:00:00.000Z', asOf: '2030-06-14', total: 6 });
    expect(names(year)).toEqual(['ana', 'gabi', 'eva', 'ciro', 'beto', 'fede']);

    const all = await lb('all');
    expect(all).toMatchObject({ periodKey: 'all', from: null, total: 7 });
    expect(names(all)).toEqual(['ana', 'gabi', 'eva', 'dani', 'ciro', 'beto', 'fede']);
  });

  it('me fuera del top, sin puntaje en la ventana y por país o amigos', async () => {
    let res = await lb('week', { userId: eva.id, limit: 1 });
    expect(names(res)).toEqual(['fede']);
    expect(res.total).toBe(3);
    expect(res.me).toMatchObject({ rank: 3, killed: 4 });

    res = await lb('week', { userId: beto.id });
    expect(res.me).toBeNull(); // jugó hace 8 días

    res = await lb('week', { scope: 'country', userId: eva.id });
    expect(res).toMatchObject({ country: 'CL', total: 2 });
    expect(names(res)).toEqual(['ana', 'eva']);
    expect(res.me).toMatchObject({ rank: 2 });

    res = await lb('week', { scope: 'country', country: 'CL', userId: fede.id });
    expect(res.me).toBeNull(); // no es de ese país

    await t.http().post(`/follows/${gabi.id}`).set(bearer(eva)).expect(204);
    await t.http().post(`/follows/${ana.id}`).set(bearer(eva)).expect(204);
    res = await lb('week', { scope: 'friends', userId: eva.id });
    expect(names(res)).toEqual(['ana', 'eva']); // gabi quedó 1 ms antes del corte
    res = await lb('month', { scope: 'friends', userId: eva.id });
    expect(names(res)).toEqual(['ana', 'gabi', 'eva']);
    expect(res.me).toMatchObject({ rank: 3, killed: 20 });
    // amigos: en vivo y con la ventana móvil, sin asOf
    expect(res.from).toBe('2030-05-16T12:00:00.000Z');
    expect(res).not.toHaveProperty('asOf');
  });

  it('historial: la mejor de la ventana y solo sus partidas', async () => {
    const runs = t.app.get(RunsService);
    let h = await runs.history(eva.id, 'week', 50, now);
    expect(h).toMatchObject({ periodKey: '7d', best: { killed: 4 } });
    expect(h.runs.map((r) => r.killed)).toEqual([4]);
    h = await runs.history(eva.id, 'month', 50, now);
    expect(h.best).toMatchObject({ killed: 20 });
    expect(h.runs.map((r) => [r.killed, r.isBest])).toEqual([
      [4, false],
      [20, true],
    ]);
    h = await runs.history(dani.id, 'year', 50, now);
    expect(h).toMatchObject({ best: null, runs: [] });
    h = await runs.history(dani.id, 'all', 50, now);
    expect(h).toMatchObject({ periodKey: 'all', from: null, best: { killed: 13 } });
  });
});

describe('ventanas móviles con el reloj real (HTTP)', () => {
  let hugo: TestUser;
  let ines: TestUser;

  beforeAll(async () => {
    hugo = await t.login('rw-h', 'Hugo', 'PE');
    ines = await t.login('rw-i', 'Ines', 'PE');
    // 1 de diciembre: lo jugado a fines de noviembre sigue contando en "semana" y "mes"
    await seedRun(hugo, 40, 1, new Date(Date.now() - 8 * DAY), 'PE');
    await seedRun(ines, 7, 0, new Date(Date.now() - 2 * DAY), 'PE');
  });

  it('una partida peor que la de hace 8 días es récord de la semana, no del mes', async () => {
    const { finish } = await t.playRun(hugo, { kills: 3 });
    expect(finish.body).toMatchObject({ valid: true, isNewBest: false, newBestPeriods: ['week'] });

    const week = await t.http().get('/leaderboards').query({ scope: 'country', country: 'PE', period: 'week' }).set(bearer(hugo)).expect(200);
    expect(week.body.periodKey).toBe('7d');
    expect(Date.now() - Date.parse(week.body.from)).toBeGreaterThanOrEqual(7 * DAY);
    expect(Date.now() - Date.parse(week.body.from)).toBeLessThan(7 * DAY + 60_000);
    expect(names(week.body)).toEqual(['ines', 'hugo']);
    expect(week.body.me).toMatchObject({ rank: 2, killed: 3 });

    const month = await t.http().get('/leaderboards').query({ scope: 'country', country: 'PE', period: 'month' }).set(bearer(hugo)).expect(200);
    expect(month.body.periodKey).toBe('30d');
    expect(names(month.body)).toEqual(['hugo', 'ines']);
    expect(month.body.me).toMatchObject({ rank: 1, killed: 40 });

    const h = await t.http().get('/me/runs').query({ period: 'week' }).set(bearer(hugo)).expect(200);
    expect(h.body).toMatchObject({ period: 'week', periodKey: '7d', best: { killed: 3 } });
    expect(h.body.runs).toHaveLength(1);
    const hm = await t.http().get('/me/runs').query({ period: 'month' }).set(bearer(hugo)).expect(200);
    expect(hm.body.best).toMatchObject({ killed: 40 });
    expect(hm.body.runs).toHaveLength(2);
  });

  it('el día UTC queda guardado como fila `day` de BestScore', async () => {
    const rows = await t.prisma.bestScore.findMany({ where: { userId: ines.id, periodType: 'day' } });
    expect(rows).toHaveLength(1);
    expect(rows[0].periodKey).toBe(rows[0].achievedAt.toISOString().slice(0, 10));
  });
});
