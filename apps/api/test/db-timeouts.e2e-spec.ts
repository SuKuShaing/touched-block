import 'reflect-metadata';
import { ArgumentsHost, Logger } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AllExceptionsFilter } from '../src/common/http-exception.filter';
import { AppConfig } from '../src/config/app-config';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * Límites del pool de conexiones (prisma.service.ts, `poolConfig`) contra Postgres real: cada cliente
 * tiene su propio pool, con valores chicos para que los tests sean rápidos.
 */
const real = new AppConfig();
const clients: PrismaService[] = [];
const make = (over: Partial<AppConfig>) => {
  const c = new PrismaService({ ...real, ...over } as AppConfig);
  clients.push(c);
  return c;
};

/** Respuesta que da AllExceptionsFilter a un error. */
function filtered(exception: unknown) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  const host = { switchToHttp: () => ({ getResponse: () => res }) } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: res.status.mock.calls[0][0] as number, code: (res.json.mock.calls[0][0] as { code: string }).code };
}

type DbError = Error & { code?: string; meta?: Record<string, unknown> };
async function caught(p: PromiseLike<unknown>): Promise<DbError> {
  try {
    await p;
  } catch (e) {
    return e as DbError;
  }
  throw new Error('se esperaba un error');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const BUSY = { status: 503, code: 'db_unavailable' };

beforeAll(() => {
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await Promise.all(clients.map((c) => c.$disconnect()));
});

describe('statement_timeout (DB_STATEMENT_TIMEOUT_MS)', () => {
  const db = make({ dbStatementTimeoutMs: 200, dbPoolMax: 1, dbConnectionTimeoutMs: 1_000 });

  it('corta la consulta cruda lenta (P2010, 57014) y el pool sigue sirviendo', async () => {
    const t = Date.now();
    const e = await caught(db.$queryRaw`SELECT pg_sleep(2)::text`);
    expect(Date.now() - t).toBeLessThan(1_500);
    expect(e.code).toBe('P2010');
    expect(e.meta).toMatchObject({ driverAdapterError: { cause: { originalCode: '57014' } } });
    expect(filtered(e)).toEqual(BUSY);

    // con una sola conexión: la siguiente consulta funciona
    expect(await db.$queryRaw`SELECT 1::int AS a`).toEqual([{ a: 1 }]);
  });

  it('corta también las consultas de modelo (P2039, 57014)', async () => {
    // otro cliente, sin statement_timeout, bloquea la tabla para que la consulta de modelo se quede esperando
    const locker = make({ dbStatementTimeoutMs: 0 });
    let release!: () => void;
    const released = new Promise<void>((r) => (release = r));
    let locked!: () => void;
    const isLocked = new Promise<void>((r) => (locked = r));
    const hold = locker.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe('LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE');
        locked();
        await released;
      },
      { timeout: 10_000 },
    );
    await isLocked;
    try {
      const e = await caught(db.user.count());
      expect(e.code).toBe('P2039');
      expect(e.meta).toMatchObject({ driverAdapterError: { cause: { originalCode: '57014' } } });
      expect(filtered(e)).toEqual(BUSY);
    } finally {
      release();
      await hold;
    }
    expect(await db.user.count()).toBeTypeOf('number');
  });

  it('dentro de una $transaction: falla, se revierte y no deja la sesión "idle in transaction"', async () => {
    const e = await caught(
      db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT 1`;
        await tx.$queryRaw`SELECT pg_sleep(2)::text`;
      }),
    );
    expect(e.code).toBe('P2010');
    expect(filtered(e)).toEqual(BUSY);
    const rows = await db.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND state LIKE 'idle in transaction%'`;
    expect(rows[0].n).toBe(0);
  });
});

describe('espera por una conexión libre (DB_CONNECTION_TIMEOUT_MS)', () => {
  // sin statement_timeout, para poder ocupar la única conexión más tiempo que la espera
  const db = make({ dbStatementTimeoutMs: 0, dbPoolMax: 1, dbConnectionTimeoutMs: 300 });

  it('con el pool lleno, una consulta nueva falla a los ~300 ms en vez de esperar sin límite', async () => {
    // las consultas de Prisma son perezosas: Promise.resolve las arranca ya
    const busy = Promise.resolve(db.$queryRaw`SELECT pg_sleep(1)::text`);
    await sleep(50);
    const t = Date.now();
    const e = await caught(db.$queryRaw`SELECT 1`);
    const waited = Date.now() - t;
    expect(waited).toBeGreaterThanOrEqual(250);
    expect(waited).toBeLessThan(900);
    expect(e.message).toBe('timeout exceeded when trying to connect');
    expect(filtered(e)).toEqual(BUSY);

    // lo mismo para consultas de modelo y transacciones
    expect(filtered(await caught(db.user.count()))).toEqual(BUSY);
    expect(filtered(await caught(db.$transaction(async (tx) => tx.user.count())))).toEqual(BUSY);

    await busy;
    expect(await db.$queryRaw`SELECT 1::int AS a`).toEqual([{ a: 1 }]);
  });

  it('una $transaction que no puede empezar a tiempo (P2028) también da 503', async () => {
    const busy = Promise.resolve(db.$queryRaw`SELECT pg_sleep(0.2)::text`);
    await sleep(50);
    const e = await caught(db.$transaction(async (tx) => tx.user.count(), { maxWait: 20 }));
    await busy;
    expect(e.code).toBe('P2028');
    expect(filtered(e)).toEqual(BUSY);
  });
});

describe('idle_in_transaction_session_timeout (DB_IDLE_IN_TRANSACTION_TIMEOUT_MS)', () => {
  const db = make({ dbIdleInTransactionTimeoutMs: 300, dbPoolMax: 1, dbConnectionTimeoutMs: 1_000 });

  it('Postgres cierra la transacción olvidada y el pool se recupera', async () => {
    const e = await caught(
      db.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT 1`;
          await sleep(700);
          await tx.$queryRaw`SELECT 2`;
        },
        { timeout: 5_000 },
      ),
    );
    expect(e.message).toMatch(/connection error|terminat/i);
    // no es sobrecarga sino un error del código: sigue siendo un 500
    expect(filtered(e).status).toBe(500);
    expect(await db.$queryRaw`SELECT 1::int AS a`).toEqual([{ a: 1 }]);
  });
});
