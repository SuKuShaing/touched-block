import { Injectable } from '@nestjs/common';
import { RULES_VERSION, type TierRef } from '@tb/engine';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { BestScoresService } from './best-scores.service';
import { type Period, type WindowPeriod, dayKey, nextDayStart, windowKey, windowStart } from './periods';
import { RANKING_ORDER } from './ranking';
import { type ResolvedScope, type Scope, resolveScope, scopeFilter } from './scope';

export { SCOPES, type Scope } from './scope';

/** Una fila de ranking ya resuelta (antes de agregarle la insignia). */
interface Row {
  userId: string;
  username: string;
  country: string | null;
  killed: number;
  missed: number;
  achievedAt: Date;
}

interface Board {
  rows: Row[];
  total: number;
  /** undefined sin sesión; null si no tengo puntaje en este ranking. */
  me?: { rank: number; row: Row } | null;
}

/** Fila de la consulta de una ventana móvil. */
interface WindowSqlRow {
  userId: string;
  username: string;
  country: string | null;
  killed: number;
  missed: number;
  at: number;
  rn: number;
  rk: number;
  total: number;
}

/** Timestamp UTC para comparar con columnas `timestamp(3)` (sin zona) de Prisma, sin depender de la zona de la sesión. */
const utcTs = (d: Date) => Prisma.sql`(${d.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;

@Injectable()
export class LeaderboardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly best: BestScoresService,
    private readonly stats: StatsService,
  ) {}

  async get(opts: { scope: Scope; period: Period; country?: string; limit: number; userId?: string; now?: Date }) {
    const { scope, period, limit, userId } = opts;
    const now = opts.now ?? new Date();
    const resolved = await resolveScope(this.prisma, scope, opts.country, userId);
    const country = resolved.country;

    const board =
      period === 'all'
        ? await this.allTimeBoard(scope, resolved, limit, userId)
        : await this.windowBoard(period, now, resolved, limit, userId);

    const tiers = await this.stats.tiersFor([...board.rows.map((r) => r.userId), ...(userId ? [userId] : [])]);
    const from = windowStart(period, now);
    return {
      scope,
      period,
      periodKey: windowKey(period),
      from: from ? from.toISOString() : null,
      ...(country ? { country } : {}),
      total: board.total,
      entries: board.rows.map((r, i) => ({
        rank: i + 1,
        userId: r.userId,
        username: r.username,
        country: r.country,
        killed: r.killed,
        missed: r.missed,
        achievedAt: r.achievedAt.toISOString(),
        tier: tiers.get(r.userId) ?? null,
        ...(userId ? { isMe: r.userId === userId } : {}),
      })),
      ...(board.me !== undefined
        ? {
            me: board.me
              ? {
                  rank: board.me.rank,
                  killed: board.me.row.killed,
                  missed: board.me.row.missed,
                  achievedAt: board.me.row.achievedAt.toISOString(),
                  tier: tiers.get(board.me.row.userId) ?? null,
                }
              : null,
          }
        : {}),
    };
  }

  /** Histórico: las filas `all` de BestScore. */
  private async allTimeBoard(scope: Scope, resolved: ResolvedScope, limit: number, userId?: string): Promise<Board> {
    const filter: Prisma.BestScoreWhereInput = scopeFilter(resolved);
    const where: Prisma.BestScoreWhereInput = { rulesVersion: RULES_VERSION, periodType: 'all', periodKey: 'all', ...filter };
    const [rows, total] = await Promise.all([
      this.prisma.bestScore.findMany({ where, orderBy: RANKING_ORDER, take: limit, include: { user: { select: { username: true } } } }),
      this.prisma.bestScore.count({ where }),
    ]);
    const toRow = (r: Omit<Row, 'username'>, username: string): Row => ({
      userId: r.userId,
      username,
      country: r.country,
      killed: r.killed,
      missed: r.missed,
      achievedAt: r.achievedAt,
    });
    const board: Board = { rows: rows.map((r) => toRow(r, r.user.username)), total };
    if (userId) {
      const mine = await this.best.bestAll(userId);
      // en el ranking de país solo aparece si su récord cuenta para ese país
      const inScope = mine && (scope !== 'country' || mine.country === resolved.country);
      board.me = inScope ? { rank: await this.best.rankOf(mine, filter), row: toRow(mine, '') } : null;
    }
    return board;
  }

  /**
   * Ventana móvil [now − N días, now]: el mejor puntaje de cada jugador en la ventana.
   *
   * Para no recorrer todas las partidas del año, los días completos dentro de la ventana salen
   * de las filas `day` de BestScore (el mejor de cada día UTC) y solo el día en que empieza la
   * ventana, que queda cortado a la mitad, se lee de Run (desde la hora exacta del corte hasta
   * el fin de ese día). El resultado es exacto.
   *
   * Posiciones: `rank` de las filas = orden (1, 2, 3…); la de `me` = cuántos tienen un puntaje
   * estrictamente mejor + 1 (RANK()), igual que en el histórico. País: el actual del jugador
   * (el mismo que se denormaliza en BestScore).
   */
  private async windowBoard(period: WindowPeriod, now: Date, resolved: ResolvedScope, limit: number, userId?: string): Promise<Board> {
    const from = windowStart(period, now)!;
    const scopeSql = resolved.country
      ? Prisma.sql`u."country" = ${resolved.country}`
      : resolved.userIds
        ? Prisma.sql`b."userId" IN (${Prisma.join(resolved.userIds.map((id) => Prisma.sql`${id}::uuid`))})`
        : Prisma.sql`TRUE`;
    const meSql = userId ? Prisma.sql`OR "userId" = ${userId}::uuid` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<WindowSqlRow[]>`
      WITH cand AS (
        SELECT d."userId", d."killed", d."missed", d."achievedAt"
        FROM "BestScore" d
        WHERE d."rulesVersion" = ${RULES_VERSION}::int AND d."periodType" = 'day' AND d."periodKey" > ${dayKey(from)}
        UNION ALL
        SELECT r."userId", r."killed", r."missed", r."finishedAt"
        FROM "Run" r
        WHERE r."status" = 'valid' AND r."mode" = 'normal' AND r."rulesVersion" = ${RULES_VERSION}::int
          AND r."userId" IS NOT NULL AND r."killed" IS NOT NULL AND r."missed" IS NOT NULL
          AND r."finishedAt" >= ${utcTs(from)} AND r."finishedAt" < ${utcTs(nextDayStart(from))}
      ),
      best AS (
        SELECT DISTINCT ON ("userId") "userId", "killed", "missed", "achievedAt"
        FROM cand
        ORDER BY "userId", "killed" DESC, "missed" ASC, "achievedAt" ASC
      ),
      ranked AS (
        SELECT b."userId", u."username", u."country", b."killed", b."missed", b."achievedAt",
               ROW_NUMBER() OVER w AS rn, RANK() OVER w AS rk, COUNT(*) OVER () AS total
        FROM best b JOIN "User" u ON u."id" = b."userId"
        WHERE ${scopeSql}
        WINDOW w AS (ORDER BY b."killed" DESC, b."missed" ASC, b."achievedAt" ASC)
      )
      SELECT "userId", "username", "country"::text AS "country", "killed", "missed",
             round(extract(epoch FROM "achievedAt") * 1000)::float8 AS "at",
             rn::int AS "rn", rk::int AS "rk", total::int AS "total"
      FROM ranked
      WHERE rn <= ${limit}::int ${meSql}
      ORDER BY rn`;

    const toRow = (r: WindowSqlRow): Row => ({
      userId: r.userId,
      username: r.username,
      country: r.country,
      killed: r.killed,
      missed: r.missed,
      achievedAt: new Date(r.at),
    });
    const board: Board = { rows: rows.filter((r) => r.rn <= limit).map(toRow), total: rows[0]?.total ?? 0 };
    if (userId) {
      const mine = rows.find((r) => r.userId === userId);
      board.me = mine ? { rank: mine.rk, row: toRow(mine) } : null;
    }
    return board;
  }
}
