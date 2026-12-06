import type { GameMods } from '@tb/engine';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { utcDateKey } from '../src/common/dates';
import { StatsService } from '../src/stats/stats.service';
import { type TestApp, type TestUser, bearer, createTestApp } from './helpers/app';
import { type BotResult, playBot } from './helpers/bot';

let t: TestApp;

beforeAll(async () => {
  t = await createTestApp();
  await t.reset();
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await t?.app.close();
});

const today = utcDateKey(new Date());

type Start = { runId: string; seed: number; maxLives: number; fieldW: number; fieldH: number; mods?: unknown; claimToken?: string; challengeCode?: string };
type Mode = 'normal' | 'daily' | 'duel';

const bodyFor = (mode: Mode, code?: string): Record<string, unknown> =>
  mode === 'daily' ? { mode, date: today } : mode === 'duel' ? { mode, ...(code ? { challenge: code } : {}) } : {};

/** Empieza una partida, la atrasa y la juega con el bot (sin enviarla). */
async function prepare(user: TestUser | null, mode: Mode, kills = 4) {
  const start: Start = (await t.startRun(user, bodyFor(mode)).expect(201)).body;
  await t.backdate(start.runId);
  const game = playBot(
    { seed: start.seed, maxLives: start.maxLives, fieldW: start.fieldW, fieldH: start.fieldH, mods: (start.mods ?? null) as GameMods | null },
    { kills },
  );
  return { start, game };
}

/** POST /runs/:id/finish con los toques del bot (`as`: la sesión con que se envía). */
function send(as: TestUser | null, start: Start, game: BotResult, claimToken = start.claimToken) {
  const req = t.http().post(`/runs/${start.runId}/finish`);
  if (as) req.set(bearer(as));
  return req.send({ inputs: game.inputs, killed: game.killed, missed: game.missed, ...(claimToken ? { claimToken } : {}) });
}

const claim = (user: TestUser, start: Start) => t.http().post(`/runs/${start.runId}/claim`).set(bearer(user)).send({ claimToken: start.claimToken });

const counts = async (userId: string) => ({
  best: await t.prisma.bestScore.count({ where: { userId } }),
  daily: await t.prisma.dailyEntry.count({ where: { userId } }),
  duel: await t.prisma.challengeEntry.count({ where: { userId } }),
  stats: (await t.prisma.userStats.findUnique({ where: { userId } }))?.totalRuns ?? 0,
});

let n = 0;
const login = (country = 'CL') => t.login(`idem-${++n}`, `Idem ${n}`, country);

describe('finish idempotente', () => {
  for (const mode of ['normal', 'daily', 'duel'] as const) {
    it(`con cuenta, modo ${mode}: el reintento devuelve lo mismo (200) y no suma dos veces`, async () => {
      const u = await login();
      const { start, game } = await prepare(u, mode);
      const first = await send(u, start, game).expect(200);
      expect(first.body).toMatchObject({ valid: true, killed: game.killed, stats: { totalRuns: 1 } });
      const again = await send(u, start, game).expect(200);
      expect(again.body).toEqual(first.body);
      // los toques del reintento se ignoran: cuenta solo la identidad
      const other = await t.http().post(`/runs/${start.runId}/finish`).set(bearer(u)).send({ inputs: [], killed: 99, missed: 0 }).expect(200);
      expect(other.body).toEqual(first.body);
      expect(await counts(u.id)).toEqual({
        best: mode === 'normal' ? 2 : 0,
        daily: mode === 'daily' ? 1 : 0,
        duel: mode === 'duel' ? 1 : 0,
        stats: 1,
      });
      const row = await t.prisma.run.findUniqueOrThrow({ where: { id: start.runId } });
      expect(row.result).toMatchObject({ v: 1, kind: 'account', stats: { totalRuns: 1 } });
    });

    it(`invitado, modo ${mode}: el reintento con el claimToken devuelve lo mismo`, async () => {
      const { start, game } = await prepare(null, mode);
      const first = await send(null, start, game).expect(200);
      expect(first.body).toMatchObject({ valid: true, claimable: true });
      const again = await send(null, start, game).expect(200);
      expect(again.body).toEqual(first.body);
      // sin claimToken o con otro: 403 como siempre
      expect((await send(null, start, game, 'x'.repeat(43)).expect(403)).body.code).toBe('invalid_claim_token');
      if (mode === 'duel') expect(await t.prisma.challengeEntry.count({ where: { runId: start.runId } })).toBe(1);
      expect((await t.prisma.run.findUniqueOrThrow({ where: { id: start.runId } })).result).toEqual({ v: 1, kind: 'guest' });
    });
  }

  it('una partida rechazada: el reintento devuelve el mismo rechazo', async () => {
    const u = await login();
    const { start, game } = await prepare(u, 'normal');
    const bad = { ...game, killed: game.killed + 30 };
    const first = await send(u, start, bad).expect(200);
    expect(first.body).toMatchObject({ valid: false, reason: 'mismatch', message: expect.any(String) });
    expect((await send(u, start, game).expect(200)).body).toEqual(first.body);
    expect(await counts(u.id)).toEqual({ best: 0, daily: 0, duel: 0, stats: 0 });
  });

  for (const mode of ['normal', 'daily', 'duel'] as const) {
    it(`modo ${mode}: si falla a mitad no queda nada escrito y el reintento funciona`, async () => {
      const u = await login();
      const { start, game } = await prepare(u, mode);
      const spy = vi.spyOn(t.app.get(StatsService), 'record').mockRejectedValueOnce(new Error('falla simulada'));
      await send(u, start, game).expect(500);
      expect(spy).toHaveBeenCalledTimes(1);
      const row = await t.prisma.run.findUniqueOrThrow({ where: { id: start.runId } });
      expect(row).toMatchObject({ status: 'started', finishedAt: null, result: null });
      expect(await counts(u.id)).toEqual({ best: 0, daily: 0, duel: 0, stats: 0 });

      const retry = await send(u, start, game).expect(200);
      expect(retry.body).toMatchObject({ valid: true, killed: game.killed, stats: { totalRuns: 1 } });
      expect(await counts(u.id)).toEqual({
        best: mode === 'normal' ? 2 : 0,
        daily: mode === 'daily' ? 1 : 0,
        duel: mode === 'duel' ? 1 : 0,
        stats: 1,
      });
    });
  }

  it('dos finish simultáneos: los dos 200 con la misma respuesta y un solo efecto', async () => {
    const u = await login();
    const { start, game } = await prepare(u, 'normal', 6);
    const [a, b] = await Promise.all([send(u, start, game), send(u, start, game)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body).toEqual(b.body);
    expect(a.body).toMatchObject({ valid: true, isNewBest: true, stats: { totalRuns: 1 } });
    expect(await counts(u.id)).toEqual({ best: 2, daily: 0, duel: 0, stats: 1 });

    // también en el diario
    const d = await prepare(u, 'daily');
    const [c, e] = await Promise.all([send(u, d.start, d.game), send(u, d.start, d.game)]);
    expect([c.status, e.status]).toEqual([200, 200]);
    expect(c.body).toEqual(e.body);
    expect(await counts(u.id)).toEqual({ best: 2, daily: 1, duel: 0, stats: 2 });
  });

  it('una partida terminada por la API anterior (sin result): el reintento da 409 run_already_finished', async () => {
    const u = await login();
    const { start, game } = await prepare(u, 'normal');
    await send(u, start, game).expect(200);
    await t.prisma.$executeRaw`UPDATE "Run" SET "result" = NULL WHERE "id" = ${start.runId}::uuid`;
    const res = await send(u, start, game).expect(409);
    expect(res.body.code).toBe('run_already_finished');
  });
});

describe('claim idempotente', () => {
  it('la misma cuenta: 200 con lo mismo (también pasada la hora); otra cuenta: 409 sin datos', async () => {
    const { start, game } = await prepare(null, 'normal', 5);
    await send(null, start, game).expect(200);
    const x = await login();
    const first = await claim(x, start).expect(200);
    expect(first.body).toMatchObject({ valid: true, isNewBest: true, stats: { totalRuns: 1 } });
    expect((await claim(x, start).expect(200)).body).toEqual(first.body);

    await t.prisma.run.update({ where: { id: start.runId }, data: { finishedAt: new Date(Date.now() - 2 * 60 * 60_000) } });
    const late = await claim(x, start).expect(200);
    expect(late.body).toMatchObject({ runId: start.runId, isNewBest: true, stats: { totalRuns: 1 } });

    const y = await login();
    const res = await claim(y, start).expect(409);
    expect(res.body).toEqual({ statusCode: 409, code: 'run_already_claimed', message: expect.any(String) });
    expect(await counts(x.id)).toMatchObject({ best: 2, stats: 1 });
  });

  it('dos reclamos simultáneos de la misma partida diaria y la misma cuenta: los dos 200', async () => {
    const { start, game } = await prepare(null, 'daily', 3);
    await send(null, start, game).expect(200);
    const x = await login();
    const [a, b] = await Promise.all([claim(x, start), claim(x, start)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body).toEqual(b.body);
    expect(a.body).toMatchObject({ daily: { isBestToday: true, attemptsLeft: 2 }, stats: { totalRuns: 1 } });
    expect(await counts(x.id)).toEqual({ best: 0, daily: 1, duel: 0, stats: 1 });
  });

  it('dos reclamos simultáneos de cuentas distintas: uno 200 y el otro 409 run_already_claimed', async () => {
    const { start, game } = await prepare(null, 'normal', 2);
    await send(null, start, game).expect(200);
    const [x, y] = [await login(), await login()];
    const res = await Promise.all([claim(x, start), claim(y, start)]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(res.find((r) => r.status === 409)!.body.code).toBe('run_already_claimed');
  });

  it('reto: reclamar la de invitado mientras la cuenta termina otra del mismo reto deja una sola entrada', async () => {
    const owner = await login();
    const created = await prepare(owner, 'duel', 2);
    await send(owner, created.start, created.game).expect(200);
    const code = created.start.challengeCode!;
    const x = await login();
    for (let i = 0; i < 3; i++) {
      const guestStart: Start = (await t.startRun(null, bodyFor('duel', code)).expect(201)).body;
      await t.backdate(guestStart.runId);
      const guestGame = playBot({ ...guestStart, mods: null }, { kills: 3 });
      await send(null, guestStart, guestGame).expect(200);
      const mineStart: Start = (await t.startRun(x, bodyFor('duel', code)).expect(201)).body;
      await t.backdate(mineStart.runId);
      const mineGame = playBot({ ...mineStart, mods: null }, { kills: 4 });
      const [c, f] = await Promise.all([claim(x, guestStart), send(x, mineStart, mineGame)]);
      expect([c.status, f.status]).toEqual([200, 200]);
      expect(await t.prisma.challengeEntry.count({ where: { challengeCode: code, userId: x.id } })).toBe(1);
    }
  });

  it('partida de invitado reclamada por X: un reintento del finish con la sesión de X devuelve el resultado con cuenta', async () => {
    const { start, game } = await prepare(null, 'normal', 4);
    const guest = await send(null, start, game).expect(200);
    const x = await login();
    const claimed = await claim(x, start).expect(200);
    expect(guest.body.claimable).toBe(true);

    const retry = await send(x, start, game).expect(200);
    expect(retry.body).toEqual(claimed.body);
    expect(retry.body.claimable).toBeUndefined();
    // sin sesión (el invitado) o con otra cuenta: 403 como siempre, sin el resultado
    expect((await send(null, start, game).expect(403)).body.code).toBe('not_your_run');
    const y = await login();
    const other = await send(y, start, game).expect(403);
    expect(other.body).toEqual({ statusCode: 403, code: 'not_your_run', message: expect.any(String) });
  });
});
