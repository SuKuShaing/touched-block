import { describe, expect, it } from 'vitest';
import type { AppConfig } from '../config/app-config';
import { poolConfig } from './prisma.service';

const base = {
  databaseUrl: 'postgresql://u:p@h:5432/db',
  dbPoolMax: 10,
  dbConnectionTimeoutMs: 5_000,
  dbStatementTimeoutMs: 10_000,
  dbIdleInTransactionTimeoutMs: 15_000,
} as AppConfig;

describe('poolConfig', () => {
  it('pasa los límites al pool de pg (y no a la URL)', () => {
    expect(poolConfig(base)).toEqual({
      connectionString: 'postgresql://u:p@h:5432/db',
      max: 10,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 10_000,
      idle_in_transaction_session_timeout: 15_000,
    });
  });

  it('0 (o negativo) desactiva cada límite de tiempo', () => {
    const c = poolConfig({ ...base, dbConnectionTimeoutMs: 0, dbStatementTimeoutMs: 0, dbIdleInTransactionTimeoutMs: -1 } as AppConfig);
    expect(c.connectionTimeoutMillis).toBe(0); // pg-pool: 0 = espera sin límite
    expect(c.statement_timeout).toBeUndefined();
    expect(c.idle_in_transaction_session_timeout).toBeUndefined();
  });

  it('un máximo de conexiones inválido vuelve a 10', () => {
    expect(poolConfig({ ...base, dbPoolMax: 0 } as AppConfig).max).toBe(10);
    expect(poolConfig({ ...base, dbPoolMax: 20 } as AppConfig).max).toBe(20);
  });
});
