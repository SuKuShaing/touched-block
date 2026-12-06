import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_INPUTS } from '../src/runs/run-verification';
import { type TestApp, type TestUser, bearer, createTestApp } from './helpers/app';

let t: TestApp;
let u: TestUser;

beforeAll(async () => {
  t = await createTestApp();
  await t.reset();
  u = await t.login('lim-1', 'Limites');
});
afterAll(async () => {
  await t?.app.close();
});

const MB = 1024 * 1024;

/** `n` toques bien formados, en orden, uno cada 4 ticks (15/s) y dentro del campo de 390×640. */
const taps = (n: number) => Array.from({ length: n }, (_, i) => [i * 4, 100 + (i % 2000) / 10, 300 + (i % 3000) / 10]);

async function newRun() {
  const s = await t.startRun(u).expect(201);
  return s.body.runId as string;
}

async function inputsIsNull(runId: string) {
  const [row] = await t.prisma.$queryRaw<{ isNull: boolean }[]>`SELECT inputs IS NULL AS "isNull" FROM "Run" WHERE id = ${runId}`;
  return row.isNull;
}

describe('límites del cuerpo y de los toques', () => {
  it('el finish acepta un cuerpo de ~2 MB y la partida se verifica (rechazada por el juego, sin guardar toques)', async () => {
    const runId = await newRun();
    await t.backdate(runId, 115);
    const body = { inputs: taps(100_000), killed: 0, missed: 0 };
    const size = Buffer.byteLength(JSON.stringify(body));
    expect(size).toBeGreaterThan(1.9 * MB);
    expect(size).toBeLessThan(2.5 * MB);

    const res = await t.http().post(`/runs/${runId}/finish`).set(bearer(u)).send(body);
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(false);
    expect(['not_finished', 'unused_inputs', 'mismatch']).toContain(res.body.reason);
    const run = await t.prisma.run.findUnique({ where: { id: runId } });
    expect(run).toMatchObject({ status: 'rejected', rejectReason: res.body.reason });
    expect(await inputsIsNull(runId)).toBe(true);
  });

  it('el finish con más de 2,5 MB da 413 payload_too_large y no toca la partida', async () => {
    const runId = await newRun();
    const body = { inputs: taps(130_000), killed: 0, missed: 0 };
    expect(Buffer.byteLength(JSON.stringify(body))).toBeGreaterThan(2.5 * MB);
    const res = await t.http().post(`/runs/${runId}/finish`).set(bearer(u)).send(body);
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('payload_too_large');
    const run = await t.prisma.run.findUnique({ where: { id: runId } });
    expect(run).toMatchObject({ status: 'started', finishedAt: null });
  });

  it('otra ruta sigue con 1 MB: POST /runs con ~2 MB da 413', async () => {
    const res = await t
      .http()
      .post('/runs')
      .set(bearer(u))
      .send({ fieldW: 390, fieldH: 640, platform: 'x'.repeat(2 * MB) });
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('payload_too_large');
  });

  it('más de MAX_INPUTS toques da 400 validation_error', async () => {
    const runId = await newRun();
    const inputs = Array.from({ length: MAX_INPUTS + 1 }, () => [0, 0, 0]);
    const res = await t.http().post(`/runs/${runId}/finish`).set(bearer(u)).send({ inputs, killed: 0, missed: 0 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('validation_error');
    expect(res.body.fields).toEqual([expect.objectContaining({ field: 'inputs' })]);
    const run = await t.prisma.run.findUnique({ where: { id: runId } });
    expect(run?.status).toBe('started');
  });

  it('un 413 lleva las cabeceras CORS', async () => {
    const runId = await newRun();
    const res = await t
      .http()
      .post(`/runs/${runId}/finish`)
      .set(bearer(u))
      .set('Origin', 'http://localhost:8081')
      .send({ inputs: taps(130_000), killed: 0, missed: 0 });
    expect(res.status).toBe(413);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:8081');
  });
});
