import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES_VERSION } from '@tb/engine';
import { LeaderboardCacheService } from '../src/leaderboards/leaderboard-cache.service';
import { LeaderboardsService } from '../src/leaderboards/leaderboards.service';
import { dayKey } from '../src/leaderboards/periods';
import { type TestApp, type TestUser, bearer, createTestApp } from './helpers/app';

let t: TestApp;
let lists: LeaderboardCacheService;

beforeAll(async () => {
  t = await createTestApp();
  lists = t.app.get(LeaderboardCacheService);
});
afterAll(async () => {
  vi.restoreAllMocks();
  await t?.app.close();
});

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const names = (body: { entries: { username: string }[] }) => body.entries.map((e) => e.username);
const lb = (query: Record<string, unknown>, user?: TestUser) => {
  const r = t.http().get('/leaderboards').query(query);
  return user ? r.set(bearer(user)) : r;
};

/**
 * Jugadores sintéticos `${prefix}${i}` (i = 1..n) con una partida válida terminada en `at` y su
 * fila `day` de BestScore; con `all`, también la del histórico. Destruidos = `killed(i)`.
 */
async function seed(
  prefix: string,
  n: number,
  opts: { killed: string; at: Date; country?: string; all?: boolean | number; missed?: number },
) {
  const country = opts.country ?? 'CL';
  const at = `('${opts.at.toISOString()}'::timestamptz AT TIME ZONE 'UTC')`;
  const g = `generate_series(1, ${n}) AS i`;
  const uid = `md5('${prefix}' || i)::uuid`;
  const rid = `md5('run-${prefix}' || i)::uuid`;
  const killed = opts.killed;
  const missed = opts.missed ?? 0;
  await t.prisma.$executeRawUnsafe(
    `INSERT INTO "User"("id", "username", "country", "updatedAt") SELECT ${uid}, '${prefix}' || i, '${country}', now() FROM ${g}`,
  );
  await t.prisma.$executeRawUnsafe(
    `INSERT INTO "Run"("id", "userId", "seed", "rulesVersion", "maxLives", "fieldW", "fieldH", "status", "killed", "missed", "ticks", "durationMs", "mode", "startedAt", "finishedAt")
     SELECT ${rid}, ${uid}, 1, ${RULES_VERSION}, 5, 390, 640, 'valid'::"RunStatus", ${killed}, ${missed}, 600, 10000, 'normal'::"RunMode", ${at}, ${at} FROM ${g}`,
  );
  const rows = (type: string, key: string, where = 'TRUE') =>
    t.prisma.$executeRawUnsafe(
      `INSERT INTO "BestScore"("userId", "rulesVersion", "periodType", "periodKey", "country", "killed", "missed", "achievedAt", "runId")
       SELECT ${uid}, ${RULES_VERSION}, '${type}'::"PeriodType", '${key}', '${country}', ${killed}, ${missed}, ${at}, ${rid} FROM ${g} WHERE ${where}`,
    );
  await rows('day', dayKey(opts.at));
  if (opts.all) await rows('all', 'all', opts.all === true ? 'TRUE' : `i <= ${opts.all}`);
}

/** Juega una partida real (con el bot) y devuelve sus destruidos. */
async function play(u: TestUser, kills: number) {
  const { finish } = await t.playRun(u, { kills });
  expect(finish.body.valid).toBe(true);
  const run = await t.prisma.run.findFirstOrThrow({ where: { userId: u.id }, orderBy: { finishedAt: 'desc' } });
  return { killed: run.killed!, missed: run.missed!, at: run.finishedAt! };
}

describe('E: caché de 7 días (60 s)', () => {
  let loadWeek: ReturnType<typeof vi.spyOn>;
  beforeAll(async () => {
    await t.reset();
    await seed('hi', 150, { killed: '1000 - i', at: new Date(Date.now() - HOUR), all: true });
    await seed('lo', 3, { killed: '4', missed: 0, at: new Date(Date.now() - HOUR) });
  });
  beforeEach(() => {
    lists.clear();
    loadWeek = vi.spyOn(lists, 'loadWeek');
    loadWeek.mockClear();
  });

  it('dos peticiones dentro de 60 s, y el ranking de país, hacen una sola consulta', async () => {
    await lb({ period: 'week' }).expect(200);
    await lb({ period: 'week', scope: 'country', country: 'CL' }).expect(200);
    await lb({ period: 'week', limit: 3 }).expect(200);
    expect(loadWeek).toHaveBeenCalledTimes(1);
  });

  it('50 peticiones simultáneas con la caché vacía hacen una sola consulta', async () => {
    const svc = t.app.get(LeaderboardsService);
    const res = await Promise.all(Array.from({ length: 50 }, () => svc.get({ scope: 'world', period: 'week', limit: 5 })));
    expect(loadWeek).toHaveBeenCalledTimes(1);
    expect(res.every((r) => r.total === 153)).toBe(true);
  });

  it('a los 61 s vuelve a consultar', async () => {
    const svc = t.app.get(LeaderboardsService);
    const now = Date.now();
    await svc.get({ scope: 'world', period: 'week', limit: 5, now: new Date(now) });
    await svc.get({ scope: 'world', period: 'week', limit: 5, now: new Date(now + 59_000) });
    expect(loadWeek).toHaveBeenCalledTimes(1);
    await svc.get({ scope: 'world', period: 'week', limit: 5, now: new Date(now + 61_000) });
    expect(loadWeek).toHaveBeenCalledTimes(2);
  });

  it('regla 1: mejora sin entrar al top y su `me` cambia al instante, sin otra consulta', async () => {
    const p = await t.login('e-p', 'Pepa', 'CL');
    const first = await play(p, 3);
    let res = await lb({ period: 'week' }, p).expect(200);
    expect(res.body.me).toMatchObject({ rank: 154, killed: first.killed });
    expect(res.body.total).toBe(154);
    expect(loadWeek).toHaveBeenCalledTimes(1);

    const second = await play(p, 6);
    expect(second.killed).toBeGreaterThan(4);
    // la regla 2 no invalidaría: no entra en los 100 primeros (el 100 tiene 901)
    lists.noteImproved(p.id, { killed: second.killed, missed: second.missed, achievedAt: second.at }, 'CL', new Date());
    res = await lb({ period: 'week' }, p).expect(200);
    expect(res.body.me).toMatchObject({ rank: 151, killed: second.killed });
    expect(res.body.total).toBe(154);
    // su fila vieja (en la caché) sigue en la lista, pero no se cuenta para su posición
    res = await lb({ period: 'week', scope: 'country' }, p).expect(200);
    expect(res.body.me).toMatchObject({ rank: 151 });
    expect(loadWeek).toHaveBeenCalledTimes(1);
  });

  it('regla 2: un puntaje que entra al top invalida y la siguiente petición lo muestra', async () => {
    const q = await t.login('e-q', 'Quique', 'AR');
    const run = await play(q, 2);
    await lb({ period: 'week' }).expect(200);
    expect(loadWeek).toHaveBeenCalledTimes(1);
    // simula una partida que lo deja primero (lo que avisará el finish)
    await t.prisma.run.updateMany({ where: { userId: q.id }, data: { killed: 5000 } });
    await t.prisma.bestScore.updateMany({ where: { userId: q.id, periodType: 'day' }, data: { killed: 5000 } });
    lists.noteImproved(q.id, { killed: 5000, missed: run.missed, achievedAt: run.at }, 'AR', new Date());
    const res = await lb({ period: 'week' }, q).expect(200);
    expect(loadWeek).toHaveBeenCalledTimes(2);
    expect(res.body.entries[0]).toMatchObject({ rank: 1, username: q.username, isMe: true });
    expect(res.body.me).toMatchObject({ rank: 1, killed: 5000 });
  });

  it('un cambio de nombre se ve al instante (los nombres se leen por petición)', async () => {
    await lb({ period: 'week', limit: 1 }).expect(200);
    await t.prisma.user.updateMany({ where: { username: 'hi1' }, data: { username: 'hi1_nuevo' } });
    const res = await lb({ period: 'week', limit: 2 }).expect(200);
    expect(names(res.body)).toContain('hi1_nuevo');
    expect(loadWeek).toHaveBeenCalledTimes(1);
  });
});

describe('E, regla 2 por HTTP: finish y claim avisan a la caché de 7 días', () => {
  let loadWeek: ReturnType<typeof vi.spyOn>;
  const top = (body: { entries: { username: string; isMe?: boolean }[] }, username: string) =>
    body.entries.find((e) => e.username === username);

  describe('con 60 por encima y 100 por debajo', () => {
    let other: TestUser;
    beforeEach(async () => {
      await t.reset();
      // 60 mejores (1000 − i) y 100 peores (1 destruido, 99 escapados): un bot con 5 queda 61.º
      await seed('hi', 60, { killed: '1000 - i', at: new Date(Date.now() - HOUR) });
      await seed('lo', 100, { killed: '1', missed: 99, at: new Date(Date.now() - HOUR) });
      other = await t.login('r2-o', 'Otro', 'CL');
      lists.clear();
      loadWeek = vi.spyOn(lists, 'loadWeek');
      loadWeek.mockClear();
    });

    it('un finish que entra al top se ve en la petición siguiente, suya y de otro, sin esperar 60 s', async () => {
      let res = await lb({ scope: 'world', period: 'week', limit: 100 }, other).expect(200);
      expect(res.body.total).toBe(160);
      expect(loadWeek).toHaveBeenCalledTimes(1);

      const a = await t.login('r2-a', 'Ana', 'CL');
      const mine = await play(a, 5);
      expect(mine.killed).toBeGreaterThan(1);

      res = await lb({ scope: 'world', period: 'week', limit: 100 }, a).expect(200);
      expect(loadWeek).toHaveBeenCalledTimes(2);
      expect(top(res.body, a.username)).toMatchObject({ rank: 61, killed: mine.killed, isMe: true });
      expect(res.body.me).toMatchObject({ rank: 61, killed: mine.killed });
      expect(res.body.total).toBe(161);

      res = await lb({ scope: 'world', period: 'week', limit: 100 }, other).expect(200);
      expect(loadWeek).toHaveBeenCalledTimes(2);
      expect(top(res.body, a.username)).toMatchObject({ rank: 61, isMe: false });
      res = await lb({ scope: 'country', period: 'week', limit: 100 }, other).expect(200);
      expect(top(res.body, a.username)).toMatchObject({ rank: 61 });
      expect(loadWeek).toHaveBeenCalledTimes(2);
    });

    it('una partida de invitado reclamada que entra al top también invalida', async () => {
      await lb({ scope: 'world', period: 'week', limit: 100 }, other).expect(200);
      expect(loadWeek).toHaveBeenCalledTimes(1);

      const { start, finish } = await t.playRun(null, { kills: 5 });
      expect(finish.body).toMatchObject({ valid: true, claimable: true });
      // el finish de invitado no toca la caché
      await lb({ scope: 'world', period: 'week', limit: 100 }, other).expect(200);
      expect(loadWeek).toHaveBeenCalledTimes(1);

      const c = await t.login('r2-c', 'Cata', 'CL');
      await t.http().post(`/runs/${start.runId}/claim`).set(bearer(c)).send({ claimToken: start.claimToken }).expect(200);
      const res = await lb({ scope: 'world', period: 'week', limit: 100 }, other).expect(200);
      expect(loadWeek).toHaveBeenCalledTimes(2);
      expect(top(res.body, c.username)).toMatchObject({ rank: 61, killed: finish.body.killed });
    });
  });

  it('un récord que no entra al top no vuelve a cargar la lista, pero su `me` cambia al instante', async () => {
    await t.reset();
    await seed('hi', 120, { killed: '1000 - i', at: new Date(Date.now() - HOUR) });
    await seed('lo', 3, { killed: '4', missed: 0, at: new Date(Date.now() - HOUR) });
    const b = await t.login('r2-b', 'Beto', 'CL');
    const first = await play(b, 3);
    expect(first.killed).toBeLessThan(4);
    lists.clear();
    loadWeek = vi.spyOn(lists, 'loadWeek');
    loadWeek.mockClear();

    let res = await lb({ scope: 'world', period: 'week' }, b).expect(200);
    expect(res.body.me).toMatchObject({ rank: 124, killed: first.killed });
    expect(loadWeek).toHaveBeenCalledTimes(1);

    const second = await play(b, 6);
    expect(second.killed).toBeGreaterThan(4);
    res = await lb({ scope: 'world', period: 'week' }, b).expect(200);
    expect(loadWeek).toHaveBeenCalledTimes(1);
    expect(res.body.me).toMatchObject({ rank: 121, killed: second.killed });
    res = await lb({ scope: 'country', period: 'week' }, b).expect(200);
    expect(res.body.me).toMatchObject({ rank: 121 });
    expect(loadWeek).toHaveBeenCalledTimes(1);
  });
});

describe('F: foto diaria de 30 y 365 días', () => {
  let p: TestUser;
  let friend: TestUser;
  let loadSnapshot: ReturnType<typeof vi.spyOn>;
  const svc = () => t.app.get(LeaderboardsService);

  beforeAll(async () => {
    await t.reset();
    await seed('old', 3, { killed: '50 - i', at: new Date(Date.now() - 2 * DAY) });
    p = await t.login('f-p', 'Paula', 'CL');
    friend = await t.login('f-f', 'Fer', 'CL');
    await play(p, 4); // hoy
    await t.http().post(`/follows/${friend.id}`).set(bearer(p)).expect(204);
  });
  beforeEach(() => {
    lists.clear();
    loadSnapshot = vi.spyOn(lists, 'loadSnapshot');
    loadSnapshot.mockClear();
  });

  it('una partida de hoy no está en la foto; mañana sí; asOf = ayer', async () => {
    const yesterday = dayKey(new Date(Date.now() - DAY));
    const res = await lb({ period: 'month' }, p).expect(200);
    expect(res.body).toMatchObject({ asOf: yesterday, total: 3, me: null });
    expect(names(res.body)).toEqual(['old1', 'old2', 'old3']);
    const today = new Date();
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - 30 * DAY);
    expect(res.body.from).toBe(start.toISOString());

    const tomorrow = new Date(Date.now() + DAY);
    for (const period of ['month', 'year'] as const) {
      const next = await svc().get({ scope: 'world', period, limit: 50, userId: p.id, now: tomorrow });
      expect(next.asOf).toBe(dayKey(new Date()));
      expect(names(next)).toContain('paula');
      expect(next.me).toMatchObject({ rank: 4 });
      // país: el de la foto, también para `me`
      const cl = await svc().get({ scope: 'country', period, limit: 50, userId: p.id, now: tomorrow });
      expect(cl.me).toMatchObject({ rank: 4 });
    }
  });

  it('amigos de 30 y 365 días: en vivo, con la partida de hoy y sin asOf', async () => {
    for (const period of ['month', 'year']) {
      const res = await lb({ period, scope: 'friends' }, p).expect(200);
      expect(names(res.body)).toEqual(['paula']);
      expect(res.body.me).toMatchObject({ rank: 1 });
      expect(res.body).not.toHaveProperty('asOf');
      expect(Date.now() - Date.parse(res.body.from)).toBeGreaterThanOrEqual((period === 'month' ? 30 : 365) * DAY);
    }
    expect(loadSnapshot).not.toHaveBeenCalled();
  });

  it('una sola consulta por día y por clave', async () => {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + DAY);
    await Promise.all(Array.from({ length: 20 }, () => svc().get({ scope: 'world', period: 'month', limit: 5, now })));
    await svc().get({ scope: 'country', period: 'month', country: 'CL', limit: 5, now });
    expect(loadSnapshot).toHaveBeenCalledTimes(1);
    await svc().get({ scope: 'world', period: 'year', limit: 5, now });
    expect(loadSnapshot).toHaveBeenCalledTimes(2);
    await svc().get({ scope: 'world', period: 'month', limit: 5, now: tomorrow });
    await svc().get({ scope: 'world', period: 'month', limit: 5, now: tomorrow });
    expect(loadSnapshot).toHaveBeenCalledTimes(3);
  });
});

describe('J: páginas, topes y around=me', () => {
  let p: TestUser;
  let nobody: TestUser;
  let mine: { killed: number };
  const at = () => new Date(Date.now() - HOUR);

  beforeAll(async () => {
    await t.reset();
    p = await t.login('j-p', 'Pato', 'CL');
    nobody = await t.login('j-n', 'Nadie', 'CL');
    mine = await play(p, 5);
    // 36 mejores (con histórico) y 200 peores → Pato es el 37
    await seed('b', 36, { killed: `${mine.killed + 2000} - i`, at: at(), all: true });
    await seed('w', 200, { killed: `${mine.killed - 1}`, at: at(), missed: 0, all: true });
    lists.clear();
  });

  it('around=me con el jugador en el puesto 37 → página 2 con su fila', async () => {
    const res = await lb({ period: 'week', around: 'me', limit: 3 }, p).expect(200);
    expect(res.body).toMatchObject({ page: 2, pageSize: 25, pages: 4, visibleTotal: 100, cap: 100, total: 237 });
    expect(res.body.entries.map((e: { rank: number }) => e.rank)).toEqual(Array.from({ length: 25 }, (_, i) => 26 + i));
    expect(res.body.entries[11]).toMatchObject({ rank: 37, username: 'pato', isMe: true });
    expect(res.body.me).toMatchObject({ rank: 37, inTop: true });
  });

  it('sin sesión, o sin puntaje, around=me abre la página 1; page manda sobre around', async () => {
    let res = await lb({ period: 'week', around: 'me' }).expect(200);
    expect(res.body).toMatchObject({ page: 1, pages: 4 });
    expect(res.body).not.toHaveProperty('me');
    res = await lb({ period: 'week', around: 'me' }, nobody).expect(200);
    expect(res.body).toMatchObject({ page: 1, me: null });
    res = await lb({ period: 'week', around: 'me', page: 3 }, p).expect(200);
    expect(res.body.page).toBe(3);
  });

  it('page 0 da 400; page mayor que pages devuelve la última', async () => {
    const bad = await lb({ period: 'week', page: 0 }).expect(400);
    expect(bad.body.code).toBe('validation_error');
    await lb({ period: 'week', around: 'tu' }).expect(400);
    const res = await lb({ period: 'week', page: 999 }).expect(200);
    expect(res.body).toMatchObject({ page: 4, pages: 4 });
    expect(res.body.entries.at(-1).rank).toBe(100);
  });

  it('amigos: paginado y sin tope', async () => {
    await t.prisma.$executeRawUnsafe(
      `INSERT INTO "Follow"("followerId", "followeeId") SELECT '${p.id}'::uuid, "id" FROM "User" WHERE "username" LIKE 'w%'`,
    );
    const res = await lb({ period: 'week', scope: 'friends', around: 'me' }, p).expect(200);
    expect(res.body).toMatchObject({ page: 1, pages: 9, visibleTotal: 201, total: 201 });
    expect(res.body).not.toHaveProperty('cap');
    expect(res.body.me).toMatchObject({ rank: 1, inTop: true });
    const last = await lb({ period: 'week', scope: 'friends', page: 9 }, p).expect(200);
    expect(last.body.entries.map((e: { rank: number }) => e.rank)).toEqual([201]);
  });

  it('fuera del tope: puesto 4.500 → página 4, me.rank 4500, inTop false; histórico 1.200 → página 40', async () => {
    // 4.463 mejores más (1.163 con histórico) → 4.499 mejores en 7 días y 1.199 en el histórico
    await seed('c', 4463, { killed: `${mine.killed + 1000}`, at: at(), all: 1163 });
    lists.clear();
    const res = await lb({ period: 'week', around: 'me' }, p).expect(200);
    expect(res.body).toMatchObject({ page: 4, pages: 4, visibleTotal: 100, cap: 100, total: 4700 });
    expect(res.body.me).toMatchObject({ rank: 4500, inTop: false });
    expect(res.body.entries.map((e: { rank: number }) => e.rank)).toEqual(Array.from({ length: 25 }, (_, i) => 76 + i));
    expect(res.body.entries.some((e: { isMe: boolean }) => e.isMe)).toBe(false);

    const all = await lb({ period: 'all', around: 'me' }, p).expect(200);
    expect(all.body).toMatchObject({ page: 40, pages: 40, visibleTotal: 1000, cap: 1000, total: 1400 });
    expect(all.body.me).toMatchObject({ rank: 1200, inTop: false });
    expect(all.body.entries.map((e: { rank: number }) => e.rank)).toEqual(Array.from({ length: 25 }, (_, i) => 976 + i));
  });

  it('empates totales en el borde de una página: orden por userId, sin repetir ni saltar a nadie', async () => {
    // los 4.463 "c" empatan en todo: las páginas 2 y 3 caen dentro del bloque
    const pages = await Promise.all([1, 2, 3, 4].map((page) => lb({ period: 'week', page }).expect(200)));
    const ids = pages.flatMap((r) => r.body.entries.map((e: { userId: string }) => e.userId));
    expect(new Set(ids).size).toBe(100);
    const tied = pages.flatMap((r) => r.body.entries).filter((e: { username: string }) => e.username.startsWith('c'));
    const tiedIds = tied.map((e: { userId: string }) => e.userId);
    expect(tiedIds).toEqual([...tiedIds].sort());
    expect(new Set(tied.map((e: { killed: number }) => e.killed)).size).toBe(1);

    const allPages = await Promise.all([1, 2].map((page) => lb({ period: 'all', page }).expect(200)));
    const allTied = allPages.flatMap((r) => r.body.entries).filter((e: { username: string }) => e.username.startsWith('c'));
    const allIds = allTied.map((e: { userId: string }) => e.userId);
    expect(allIds).toEqual([...allIds].sort());
    expect(new Set(allPages.flatMap((r) => r.body.entries.map((e: { userId: string }) => e.userId))).size).toBe(50);
  });
});

describe('cuentas eliminadas', () => {
  it('desaparecen de la lista de 7 días y de la foto sin volver a consultar', async () => {
    await t.reset();
    await seed('z', 3, { killed: '10 - i', at: new Date(Date.now() - HOUR) });
    const r = await t.login('d-r', 'Rita', 'CL');
    await play(r, 3);
    const svc = t.app.get(LeaderboardsService);
    const tomorrow = new Date(Date.now() + DAY);
    expect(names(await svc.get({ scope: 'world', period: 'week', limit: 50 }))).toContain('rita');
    expect(names(await svc.get({ scope: 'world', period: 'month', limit: 50, now: tomorrow }))).toContain('rita');
    const loadWeek = vi.spyOn(lists, 'loadWeek');
    const loadSnapshot = vi.spyOn(lists, 'loadSnapshot');
    loadWeek.mockClear();
    loadSnapshot.mockClear();

    await t.http().delete('/me').set(bearer(r)).expect(204);
    const week = await svc.get({ scope: 'world', period: 'week', limit: 50 });
    expect(names(week)).toEqual(['z1', 'z2', 'z3']);
    expect(week.total).toBe(3);
    const month = await svc.get({ scope: 'world', period: 'month', limit: 50, now: tomorrow });
    expect(names(month)).toEqual(['z1', 'z2', 'z3']);
    expect(loadWeek).not.toHaveBeenCalled();
    expect(loadSnapshot).not.toHaveBeenCalled();

    // borrada desde otro proceso (p. ej. la CLI de moderación): se nota al leer los nombres
    await t.prisma.user.deleteMany({ where: { username: 'z2' } });
    const again = await svc.get({ scope: 'world', period: 'week', limit: 50 });
    expect(names(again)).toEqual(['z1', 'z3']);
    expect(again.entries.map((e) => e.rank)).toEqual([1, 2]);
    expect(loadWeek).not.toHaveBeenCalled();
  });
});

describe('sin page ni around: la misma forma de siempre', () => {
  let u: TestUser;
  beforeAll(async () => {
    await t.reset();
    u = await t.login('k-u', 'Kiko', 'CL');
    await play(u, 3);
    // algo en la foto de 30/365 días (ayer)
    await seed('y', 2, { killed: '10 - i', at: new Date(Date.now() - DAY), all: true });
    lists.clear();
  });

  const TOP = ['scope', 'period', 'periodKey', 'from', 'total', 'entries'];
  const ENTRY = ['rank', 'userId', 'username', 'country', 'killed', 'missed', 'achievedAt', 'tier'];
  const ME = ['rank', 'killed', 'missed', 'achievedAt', 'tier'];
  const sorted = (a: string[]) => [...a].sort();

  for (const scope of ['world', 'country', 'friends'] as const) {
    for (const period of ['week', 'month', 'year', 'all'] as const) {
      for (const session of [false, true]) {
        if (scope === 'friends' && !session) continue;
        it(`${scope} · ${period} · ${session ? 'con sesión' : 'sin sesión'}`, async () => {
          const res = await lb({ scope, period, ...(scope === 'country' && !session ? { country: 'CL' } : {}) }, session ? u : undefined).expect(200);
          const top = [...TOP];
          if (scope === 'country') top.push('country');
          if ((period === 'month' || period === 'year') && scope !== 'friends') top.push('asOf');
          if (session) top.push('me');
          expect(sorted(Object.keys(res.body))).toEqual(sorted(top));
          expect(res.body.entries.length).toBeGreaterThan(0);
          for (const e of res.body.entries) expect(sorted(Object.keys(e))).toEqual(sorted(session ? [...ENTRY, 'isMe'] : ENTRY));
          if (session && res.body.me) expect(sorted(Object.keys(res.body.me))).toEqual(sorted(ME));
          expect(res.body.entries.map((e: { rank: number }) => e.rank)).toEqual(res.body.entries.map((_: unknown, i: number) => i + 1));
        });
      }
    }
  }

  it('limit sigue funcionando (por defecto 50, máximo 100) y la fila propia va en me aunque quede fuera', async () => {
    await seed('x', 120, { killed: '500 - i', at: new Date(Date.now() - HOUR), all: true });
    lists.clear();
    let res = await lb({ period: 'week' }, u).expect(200);
    expect(res.body.entries).toHaveLength(50);
    expect(res.body.me).toMatchObject({ rank: 123 }); // 120 "x" y 2 "y" (ayer) por delante
    res = await lb({ period: 'all', limit: 100 }, u).expect(200);
    expect(res.body.entries).toHaveLength(100);
    await lb({ period: 'week', limit: 101 }).expect(400);
  });
});

describe('regla 1: ranking de país de 7 días de otro país', () => {
  it('me es null si el ranking no es de su país actual (también con around=me)', async () => {
    await t.reset();
    await seed('ca', 5, { killed: '100 - i', at: new Date(Date.now() - HOUR), country: 'AR' });
    const p = await t.login('c-p', 'Chile', 'CL');
    await play(p, 3);
    lists.clear();
    let res = await lb({ period: 'week', scope: 'country', country: 'AR' }, p).expect(200);
    expect(res.body).toMatchObject({ country: 'AR', total: 5, me: null });
    expect(res.body.entries.every((e: { isMe: boolean }) => !e.isMe)).toBe(true);
    res = await lb({ period: 'week', scope: 'country', country: 'AR', around: 'me' }, p).expect(200);
    expect(res.body).toMatchObject({ page: 1, pages: 1, visibleTotal: 5, total: 5, me: null });
    // su país (leído una sola vez por resolveScope) sí lo muestra
    res = await lb({ period: 'week', scope: 'country', around: 'me' }, p).expect(200);
    expect(res.body).toMatchObject({ country: 'CL', total: 1, page: 1 });
    expect(res.body.me).toMatchObject({ rank: 1, inTop: true });
  });
});

describe('J en la foto de 30 y 365 días: páginas y around=me', () => {
  const svc = () => t.app.get(LeaderboardsService);
  let id40: string;
  let id120: string;
  const ranks = (b: { entries: { rank: number }[] }) => b.entries.map((e) => e.rank);
  const seq = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);

  beforeAll(async () => {
    await t.reset();
    const yesterday = new Date(Date.now() - DAY);
    await seed('sa', 20, { killed: '2000 - i', at: yesterday, country: 'AR' });
    await seed('sb', 130, { killed: '1000 - i', at: yesterday, country: 'CL' });
    id40 = (await t.prisma.user.findFirstOrThrow({ where: { username: 'sb40' } })).id;
    id120 = (await t.prisma.user.findFirstOrThrow({ where: { username: 'sb120' } })).id;
    lists.clear();
  });

  for (const period of ['month', 'year'] as const) {
    it(`${period}: around=me dentro del tope (mundo puesto 60, país puesto 40)`, async () => {
      const w = await svc().get({ scope: 'world', period, limit: 50, userId: id40, around: 'me' });
      expect(w).toMatchObject({ page: 3, pages: 4, pageSize: 25, visibleTotal: 100, cap: 100, total: 150 });
      expect(ranks(w)).toEqual(seq(51, 25));
      expect(w.entries[9]).toMatchObject({ rank: 60, username: 'sb40', isMe: true });
      expect(w.me).toMatchObject({ rank: 60, inTop: true });

      const c = await svc().get({ scope: 'country', period, country: 'CL', limit: 50, userId: id40, around: 'me' });
      expect(c).toMatchObject({ country: 'CL', page: 2, pages: 4, visibleTotal: 100, cap: 100, total: 130 });
      expect(ranks(c)).toEqual(seq(26, 25));
      expect(c.entries[14]).toMatchObject({ rank: 40, username: 'sb40', isMe: true });
      expect(c.me).toMatchObject({ rank: 40, inTop: true });
    });

    it(`${period}: fuera del tope → última página, inTop false y su puesto real`, async () => {
      const w = await svc().get({ scope: 'world', period, limit: 50, userId: id120, around: 'me' });
      expect(w).toMatchObject({ page: 4, pages: 4, visibleTotal: 100, total: 150 });
      expect(ranks(w)).toEqual(seq(76, 25));
      expect(w.entries.some((e) => e.isMe)).toBe(false);
      expect(w.me).toMatchObject({ rank: 140, inTop: false });

      const c = await svc().get({ scope: 'country', period, country: 'CL', limit: 50, userId: id120, around: 'me' });
      expect(c).toMatchObject({ page: 4, pages: 4, visibleTotal: 100, total: 130 });
      expect(ranks(c)).toEqual(seq(76, 25));
      expect(c.me).toMatchObject({ rank: 120, inTop: false });
    });

    it(`${period}: page manda; página fuera de rango da la última; por HTTP con asOf`, async () => {
      const w = await svc().get({ scope: 'world', period, limit: 50, userId: id120, page: 2 });
      expect(w.page).toBe(2);
      expect(ranks(w)).toEqual(seq(26, 25));
      const res = await lb({ period, scope: 'country', country: 'AR', page: 9 }).expect(200);
      expect(res.body).toMatchObject({ page: 1, pages: 1, visibleTotal: 20, total: 20, asOf: dayKey(new Date(Date.now() - DAY)) });
      expect(ranks(res.body)).toEqual(seq(1, 20));
    });
  }
});

describe('7 días con la lista guardada sin el jugador (aún no recargada)', () => {
  it('inTop false, se abre la última página (sin páginas vacías) y total lo cuenta', async () => {
    await t.reset();
    await seed('st', 50, { killed: '1000 - i', at: new Date(Date.now() - HOUR) });
    lists.clear();
    await lb({ period: 'week' }).expect(200); // carga la lista (50)
    // un puntaje que la lista guardada no tiene (sin pasar por el finish, que avisaría a la caché)
    await seed('su', 1, { killed: '975', at: new Date(Date.now() - HOUR) });
    const su = (await t.prisma.user.findFirstOrThrow({ where: { username: 'su1' } })).id;
    const svc = t.app.get(LeaderboardsService);
    const res = await svc.get({ scope: 'world', period: 'week', limit: 50, userId: su, around: 'me' });
    expect(res).toMatchObject({ total: 51, visibleTotal: 50, pages: 2, page: 2 });
    expect(res.entries.map((e) => e.rank)).toEqual(Array.from({ length: 25 }, (_, i) => 26 + i));
    expect(res.entries.some((e) => e.isMe)).toBe(false);
    expect(res.me).toMatchObject({ rank: 26, killed: 975, inTop: false });
    const last = await svc.get({ scope: 'world', period: 'week', limit: 50, userId: su, page: 3 });
    expect(last).toMatchObject({ page: 2, pages: 2 });
    expect(last.entries).toHaveLength(25);
  });
});
