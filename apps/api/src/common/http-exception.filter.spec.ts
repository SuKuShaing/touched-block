import { ArgumentsHost, HttpStatus, Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client';
import { notFound } from './errors';
import { AllExceptionsFilter, isDbBusy } from './http-exception.filter';

/** Ejecuta el filtro con una respuesta falsa y devuelve el status y el cuerpo enviados. */
function run(exception: unknown) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  const host = { switchToHttp: () => ({ getResponse: () => res }) } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: res.status.mock.calls[0][0] as number, body: res.json.mock.calls[0][0] as Record<string, unknown> };
}

// Formas reales (test/db-timeouts.e2e-spec.ts) de los errores de Prisma 7 con @prisma/adapter-pg.
const prismaError = (code: string, message: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: 'test', meta });
const pgCause = (originalCode: string, originalMessage: string) => ({
  driverAdapterError: { name: 'DriverAdapterError', cause: { originalCode, originalMessage, kind: 'postgres', code: originalCode } },
});
const statementTimeoutRaw = prismaError(
  'P2010',
  'Invalid `prisma.$queryRaw()` invocation:\n\n\nRaw query failed. Code: `57014`. Message: `canceling statement due to statement timeout`',
  pgCause('57014', 'canceling statement due to statement timeout'),
);
const statementTimeoutModel = prismaError(
  'P2039',
  'Invalid `db.user.findMany()` invocation\n\nDatabase error. Code: `57014`. Message: `canceling statement due to statement timeout`',
  { modelName: 'User', ...pgCause('57014', 'canceling statement due to statement timeout') },
);

describe('isDbBusy', () => {
  it('reconoce el statement_timeout (P2010 en consultas crudas, P2039 en las de modelo)', () => {
    expect(isDbBusy(statementTimeoutRaw)).toBe(true);
    expect(isDbBusy(statementTimeoutModel)).toBe(true);
    // sin meta, por el código en el mensaje
    expect(isDbBusy(prismaError('P2010', 'Raw query failed. Code: `57014`. Message: `x`'))).toBe(true);
  });

  it('reconoce la falta de conexión libre (pg-pool) y la transacción que no pudo empezar (P2028)', () => {
    expect(isDbBusy(new Error('timeout exceeded when trying to connect'))).toBe(true);
    expect(isDbBusy(prismaError('P2028', 'Transaction API error: Unable to start a transaction in the given time.'))).toBe(true);
  });

  it('no confunde otros errores de la base', () => {
    expect(isDbBusy(prismaError('P2002', 'Unique constraint failed', { target: ['username'] }))).toBe(false);
    expect(isDbBusy(prismaError('P2039', 'Database error. Code: `22P02`.', pgCause('22P02', 'invalid input syntax')))).toBe(false);
    expect(isDbBusy(prismaError('P2010', 'Raw query failed. Code: `N/A`.', { driverAdapterError: { cause: { kind: 'UnsupportedNativeDataType' } } }))).toBe(false);
    expect(isDbBusy(new Error('Client has encountered a connection error and is not queryable'))).toBe(false);
    expect(isDbBusy('timeout exceeded when trying to connect')).toBe(false);
    expect(isDbBusy(undefined)).toBe(false);
  });
});

describe('AllExceptionsFilter', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['statement_timeout (P2010)', statementTimeoutRaw],
    ['statement_timeout (P2039)', statementTimeoutModel],
    ['pool lleno', new Error('timeout exceeded when trying to connect')],
    ['P2028', prismaError('P2028', 'Transaction API error: Unable to start a transaction in the given time.')],
  ])('%s → 503 db_unavailable, con aviso y sin error en el log', (_name, e) => {
    const { status, body } = run(e);
    expect(status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(body).toEqual({ statusCode: 503, code: 'db_unavailable', message: 'El servidor está ocupado. Inténtalo de nuevo.' });
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(1);
    expect(Logger.prototype.error).not.toHaveBeenCalled();
  });

  it('el resto de errores no cambia', () => {
    expect(run(new Error('boom'))).toEqual({ status: 500, body: { statusCode: 500, code: 'internal_error', message: 'Error interno del servidor.' } });
    expect(Logger.prototype.error).toHaveBeenCalledTimes(1);
    expect(run(prismaError('P2002', 'Unique constraint failed')).status).toBe(500);
    expect(run(notFound('No existe.', 'user_not_found'))).toEqual({
      status: 404,
      body: { statusCode: 404, code: 'user_not_found', message: 'No existe.' },
    });
    expect(run(Object.assign(new Error('too large'), { status: 413, type: 'entity.too.large' })).body.code).toBe('payload_too_large');
  });
});
