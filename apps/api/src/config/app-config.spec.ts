import { afterEach, describe, expect, it } from 'vitest';
import { AppConfig } from './app-config';

const KEYS = ['DB_POOL_MAX', 'DB_CONNECTION_TIMEOUT_MS', 'DB_STATEMENT_TIMEOUT_MS', 'DB_IDLE_IN_TRANSACTION_TIMEOUT_MS'] as const;
const saved = { ...process.env };

function config(env: Partial<Record<(typeof KEYS)[number], string>>) {
  process.env.DATABASE_URL = 'postgresql://u:p@h:5432/db';
  process.env.JWT_SECRET = 'x';
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  return new AppConfig();
}

describe('AppConfig: pool de la base', () => {
  afterEach(() => {
    process.env = { ...saved };
  });

  it('valores por defecto (también con las variables vacías, como las pasa el Compose)', () => {
    for (const c of [config({}), config({ DB_POOL_MAX: '', DB_CONNECTION_TIMEOUT_MS: '', DB_STATEMENT_TIMEOUT_MS: '', DB_IDLE_IN_TRANSACTION_TIMEOUT_MS: '' })]) {
      expect([c.dbPoolMax, c.dbConnectionTimeoutMs, c.dbStatementTimeoutMs, c.dbIdleInTransactionTimeoutMs]).toEqual([10, 5_000, 10_000, 15_000]);
    }
  });

  it('lee las variables (0 desactiva)', () => {
    const c = config({ DB_POOL_MAX: '20', DB_CONNECTION_TIMEOUT_MS: '2000', DB_STATEMENT_TIMEOUT_MS: '0', DB_IDLE_IN_TRANSACTION_TIMEOUT_MS: '30000' });
    expect([c.dbPoolMax, c.dbConnectionTimeoutMs, c.dbStatementTimeoutMs, c.dbIdleInTransactionTimeoutMs]).toEqual([20, 2_000, 0, 30_000]);
  });
});
