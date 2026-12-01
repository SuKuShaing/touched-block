import { Injectable } from '@nestjs/common';
import { RULES_VERSION } from '@tb/engine';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type StoredPeriod, WINDOW_PERIODS, type WindowPeriod, storedKeysFor, windowStart } from './periods';
import { type Score, betterThan, isBetter, worseThan } from './ranking';

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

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
   * Registra una partida válida en sus filas de BestScore (día, semana/mes/año de calendario e
   * histórico; ver STORED_PERIODS) solo donde mejora el puntaje guardado. Devuelve las filas
   * donde quedó como nuevo récord.
   */
  async record(userId: string, runId: string, score: Score, country: string | null): Promise<StoredPeriod[]> {
    const improved: StoredPeriod[] = [];
    for (const { periodType, periodKey: key } of storedKeysFor(score.achievedAt)) {
      const id = { userId, rulesVersion: RULES_VERSION, periodType, periodKey: key };
      const data = { killed: score.killed, missed: score.missed, achievedAt: score.achievedAt, runId, country };
      for (let attempt = 0; attempt < 2; attempt++) {
        // actualización condicional y atómica: solo si lo guardado es peor
        const upd = await this.prisma.bestScore.updateMany({ where: { ...id, ...worseThan(score) }, data });
        if (upd.count > 0) {
          improved.push(periodType);
          break;
        }
        try {
          await this.prisma.bestScore.create({ data: { ...id, ...data } });
          improved.push(periodType);
          break;
        } catch (e) {
          if (!isUniqueViolation(e)) throw e;
          // ya existía uno igual o mejor (o lo creó otra petición): reintenta la actualización una vez
        }
      }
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
   * Run con el índice [userId, status, finishedAt]). `excludeRunId` deja fuera una partida.
   */
  async windowBest(userId: string, period: WindowPeriod, now: Date, excludeRunId?: string): Promise<WindowBest | null> {
    const run = await this.prisma.run.findFirst({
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
   * mejor puntaje del usuario: ninguna otra partida de la ventana es igual o mejor.
   */
  async improvedWindows(userId: string, runId: string, score: Score, now: Date): Promise<WindowPeriod[]> {
    const res = await Promise.all(
      WINDOW_PERIODS.map(async (p) => {
        if (score.achievedAt < windowStart(p, now)!) return false;
        const other = await this.windowBest(userId, p, now, runId);
        return !other || isBetter(score, other);
      }),
    );
    return WINDOW_PERIODS.filter((_, i) => res[i]);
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
}

