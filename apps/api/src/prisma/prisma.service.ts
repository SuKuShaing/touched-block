import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { AppConfig } from '../config/app-config';
import { PrismaClient } from '../generated/prisma/client';

/** `pg.PoolConfig`, sacado del constructor de PrismaPg (la API no depende de `pg` directamente). */
export type PoolConfig = Exclude<ConstructorParameters<typeof PrismaPg>[0], string | { query: unknown }>;

const positive = (n: number) => (n > 0 ? n : undefined);

/**
 * Configuración del pool de `pg` (ver AppConfig: DB_POOL_MAX y los tres DB_*_MS; 0 desactiva cada límite).
 * Los límites van aquí y no en DATABASE_URL: las migraciones usan su propia conexión (prisma.config.ts).
 */
export function poolConfig(c: AppConfig): PoolConfig {
  return {
    connectionString: c.databaseUrl,
    max: positive(c.dbPoolMax) ?? 10,
    // pg-pool: 0 = esperar una conexión libre sin límite
    connectionTimeoutMillis: positive(c.dbConnectionTimeoutMs) ?? 0,
    statement_timeout: positive(c.dbStatementTimeoutMs),
    idle_in_transaction_session_timeout: positive(c.dbIdleInTransactionTimeoutMs),
  };
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: AppConfig) {
    super({ adapter: new PrismaPg(poolConfig(config)) });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
