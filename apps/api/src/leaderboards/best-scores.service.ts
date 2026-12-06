import { Injectable } from '@nestjs/common';
import { RULES_VERSION } from '@tb/engine';
import { inBatches } from '../common/batches';
import { Prisma } from '../generated/prisma/client';
import type { Db } from '../prisma/db';
import { PrismaService } from '../prisma/prisma.service';
import {
  type StoredPeriod,
  WINDOW_PERIODS,
  type WindowPeriod,
  dayRowsCutoffKey,
  storedKeysFor,
  windowStart,
} from './periods';
import { type Score, betterThan, isBetter, worseThan, writeIfBetter } from './ranking';

/** Partidas que cuentan para los rankings: válidas, de modo normal y con las reglas actuales. */
export const RANKED_RUN = { status: 'valid', mode: 'normal', rulesVersion: RULES_VERSION } as const;

export interface Ranks {
  world: number | null;
  country: number | null;
}

/** Mejor partida de un jugador en una ventana. */
export interface WindowBest {
  runId: string;
  killed: number;
  missed: number;
  achievedAt: Date;
}

@Injectable()
export class BestScoresService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registra una partida válida en sus filas de BestScore (el día UTC y el histórico; ver
   * STORED_PERIODS) solo donde mejora el puntaje guardado, sin errores de clave única (ver
   * writeIfBetter). Devuelve las filas donde quedó como nuevo récord. `db` permite hacerlo dentro
   * de una transacción.
   */
  async record(
    userId: string,
    runId: string,
    score: Score,
    country: string | null,
    db: Db = this.prisma,
  ): Promise<StoredPeriod[]> {
    const improved: StoredPeriod[] = [];
    for (const { periodType, periodKey: key } of storedKeysFor(score.achievedAt)) {
      const id = { userId, rulesVersion: RULES_VERSION, periodType, periodKey: key };
      const data = { killed: score.killed, missed: score.missed, achievedAt: score.achievedAt, runId, country };
      const ok = await writeIfBetter(
        () => db.bestScore.updateMany({ where: { ...id, ...worseThan(score) }, data }),
        () => db.bestScore.createMany({ data: [{ ...id, ...data }], skipDuplicates: true }),
      );
      if (ok) improved.push(periodType);
    }
    return improved;
  }

  /** Mejor puntaje histórico del usuario (fila `all`). */
  bestAll(userId: string) {
    return this.prisma.bestScore.findUnique({
      where: {
        userId_rulesVersion_periodType_periodKey: { userId, rulesVersion: RULES_VERSION, periodType: 'all', periodKey: 'all' },
      },
    });
  }

  /**
   * Mejor partida del usuario en la ventana móvil `period` que termina en `now` (exacta, leída de
   * Run con el índice [userId, status, finishedAt]). `excludeRunId` deja fuera una partida. `db` permite
   * leer dentro de una transacción.
   */
  async windowBest(
    userId: string,
    period: WindowPeriod,
    now: Date,
    excludeRunId?: string,
    db: Db = this.prisma,
  ): Promise<WindowBest | null> {
    const run = await db.run.findFirst({
      where: {
        userId,
        ...RANKED_RUN,
        finishedAt: { gte: windowStart(period, now)! },
        ...(excludeRunId ? { id: { not: excludeRunId } } : {}),
      },
      orderBy: [{ killed: 'desc' }, { missed: 'asc' }, { finishedAt: 'asc' }],
      select: { id: true, killed: true, missed: true, finishedAt: true },
    });
    return run ? { runId: run.id, killed: run.killed ?? 0, missed: run.missed ?? 0, achievedAt: run.finishedAt! } : null;
  }

  /**
   * Ventanas móviles (que terminan en `now`) donde la partida `runId`, ya guardada, quedó como el
   * mejor puntaje del usuario: ninguna otra partida de la ventana es igual o mejor. `db` permite leerlo dentro de una
   * transacción (por eso las consultas van una tras otra: el cliente de una transacción usa una
   * sola conexión).
   */
  async improvedWindows(userId: string, runId: string, score: Score, now: Date, db: Db = this.prisma): Promise<WindowPeriod[]> {
    const improved: WindowPeriod[] = [];
    for (const p of WINDOW_PERIODS) {
      if (score.achievedAt < windowStart(p, now)!) continue;
      const other = await this.windowBest(userId, p, now, runId, db);
      if (!other || isBetter(score, other)) improved.push(p);
    }
    return improved;
  }

  /**
   * Posición de un puntaje en el histórico: cuántos tienen uno estrictamente mejor + 1.
   * `filter` acota el universo (país o lista de amigos).
   */
  async rankOf(score: Score, filter: Prisma.BestScoreWhereInput = {}): Promise<number> {
    const better = await this.prisma.bestScore.count({
      where: { rulesVersion: RULES_VERSION, periodType: 'all', periodKey: 'all', ...filter, ...betterThan(score) },
    });
    return better + 1;
  }

  /** Posición mundial y en su país del mejor puntaje histórico del usuario. */
  async ranksOf(userId: string): Promise<Ranks | null> {
    const best = await this.bestAll(userId);
    if (!best) return null;
    const [world, country] = await Promise.all([
      this.rankOf(best),
      best.country ? this.rankOf(best, { country: best.country }) : Promise.resolve(null),
    ]);
    return { world, country };
  }

  /**
   * Limpieza de filas que ya nadie lee, en lotes de `size` (a lo más `maxBatches` por paso):
   * - `week`/`month`/`year`: las filas de calendario anteriores a la v0.8.0 (ya no se escriben).
   * - `day` de hace más de DAY_ROW_RETENTION_DAYS (ver dayRowsCutoffKey: deja margen sobre la
   *   ventana de 365 días). Comparación de texto 'AAAA-MM-DD', con `<` estricto.
   * Ninguna tabla tiene FK hacia BestScore. Las filas `all` no se tocan.
   */
  async pruneRows(now: Date, size: number, maxBatches: number) {
    const calendar = await inBatches(
      (n) => this.prisma.$executeRaw`
        DELETE FROM "BestScore"
        WHERE ctid IN (
          SELECT ctid FROM "BestScore" WHERE "periodType" IN ('week', 'month', 'year') LIMIT ${n}
        )`,
      size,
      maxBatches,
    );
    const cutoffKey = dayRowsCutoffKey(now);
    const oldDays = await inBatches(
      (n) => this.prisma.$executeRaw`
        DELETE FROM "BestScore"
        WHERE ctid IN (
          SELECT ctid FROM "BestScore" WHERE "periodType" = 'day' AND "periodKey" < ${cutoffKey} LIMIT ${n}
        )`,
      size,
      maxBatches,
    );
    return { calendarRows: calendar.total, oldDayRows: oldDays.total, more: calendar.more || oldDays.more };
  }
}

