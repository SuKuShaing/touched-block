import { Injectable } from '@nestjs/common';
import { RULES_VERSION } from '@tb/engine';
import { utcTs } from '../common/sql';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type SnapshotPeriod, type WindowPeriod, dayKey, nextDayStart, snapshotWindow, windowStart } from './periods';
import type { Score } from './ranking';
import { SingleFlightCache } from './single-flight-cache';
import { type BoardRow, LB_CAP, type SortedBoard, goesBefore, makeBoard, withoutUsers } from './sorted-board';

/** Vida de la lista de 7 días (ms). */
export const WEEK_TTL_MS = 60_000;

/** Fila de las consultas de rankings. */
interface SqlRow {
  userId: string;
  username: string;
  country: string | null;
  killed: number;
  missed: number;
  at: number;
}

const KEYS = ['week', 'month', 'year'] as const;

/**
 * Listas compartidas de los rankings mundial y de país (un solo proceso de API):
 * - 7 días: la lista mundial completa y ordenada, recalculada cada 60 s con una sola consulta en
 *   vuelo; la de cada país sale filtrándola en memoria por el país **actual** de cada jugador al
 *   cargarla (un cambio de país se ve en ≤ 60 s).
 * - 30 y 365 días: una foto por día (los días UTC completos hasta ayer, ver snapshotWindow), que se
 *   calcula en la primera petición después de las 00:00 UTC; el país es el que tenía cada jugador
 *   al calcularla.
 * Nada de lo guardado depende de quién pregunta. Los nombres y las insignias se leen por petición.
 */
@Injectable()
export class LeaderboardCacheService {
  private readonly cache = new SingleFlightCache<SortedBoard, number | string>();

  constructor(private readonly prisma: PrismaService) {}

  /** Lista mundial de 7 días (móvil), con vida de 60 s. */
  weekWorld(now: Date): Promise<SortedBoard> {
    const t = now.getTime();
    return this.cache.get(
      'week',
      t,
      (s) => t - (s as number) >= 0 && t - (s as number) < WEEK_TTL_MS,
      () => this.loadWeek(now),
    );
  }

  /** Foto mundial de 30 o 365 días hasta ayer; vale todo el día UTC de `now`. */
  snapshot(period: SnapshotPeriod, now: Date): Promise<SortedBoard> {
    const day = dayKey(now);
    return this.cache.get(period, day, (s) => s === day, () => this.loadSnapshot(period, now));
  }

  /** Carga la lista mundial de 7 días (público para contar cargas en los tests). */
  async loadWeek(now: Date): Promise<SortedBoard> {
    return makeBoard(await this.windowRows('week', now, Prisma.sql`TRUE`));
  }

  /** Carga la foto de 30 o 365 días: solo filas `day` de los días completos de la ventana. */
  async loadSnapshot(period: SnapshotPeriod, now: Date): Promise<SortedBoard> {
    const { start, end } = snapshotWindow(period, now);
    const rows = await this.prisma.$queryRaw<SqlRow[]>`
      WITH best AS (
        SELECT DISTINCT ON (d."userId") d."userId", d."killed", d."missed", d."achievedAt"
        FROM "BestScore" d
        WHERE d."rulesVersion" = ${RULES_VERSION}::int AND d."periodType" = 'day'
          AND d."periodKey" >= ${dayKey(start)} AND d."periodKey" < ${dayKey(end)}
        ORDER BY d."userId", d."killed" DESC, d."missed" ASC, d."achievedAt" ASC
      )
      SELECT b."userId"::text AS "userId", u."username", u."country"::text AS "country", b."killed", b."missed",
             round(extract(epoch FROM b."achievedAt") * 1000)::float8 AS "at"
      FROM best b JOIN "User" u ON u."id" = b."userId"
      ORDER BY b."killed" DESC, b."missed" ASC, b."achievedAt" ASC, b."userId" ASC`;
    return makeBoard(rows);
  }

  /**
   * Ventana móvil [now − N días, now]: el mejor puntaje de cada jugador del universo `scopeSql`
   * (sobre `b."userId"` y `u."country"`), toda la lista ordenada.
   *
   * Para no recorrer todas las partidas del año, los días completos dentro de la ventana salen de
   * las filas `day` de BestScore (el mejor de cada día UTC) y solo el día en que empieza la
   * ventana, que queda cortado a la mitad, se lee de Run (desde la hora exacta del corte hasta el
   * fin de ese día). El resultado es exacto. País: el actual del jugador.
   */
  async windowRows(period: WindowPeriod, now: Date, scopeSql: Prisma.Sql): Promise<BoardRow[]> {
    const from = windowStart(period, now)!;
    return this.prisma.$queryRaw<SqlRow[]>`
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
      )
      SELECT b."userId"::text AS "userId", u."username", u."country"::text AS "country", b."killed", b."missed",
             round(extract(epoch FROM b."achievedAt") * 1000)::float8 AS "at"
      FROM best b JOIN "User" u ON u."id" = b."userId"
      WHERE ${scopeSql}
      ORDER BY b."killed" DESC, b."missed" ASC, b."achievedAt" ASC, b."userId" ASC`;
  }

  /**
   * Aviso después de guardar (y confirmar) una partida que mejoró el mejor puntaje del día del
   * jugador (`best.record` devolvió 'day'). Invalida la lista de 7 días solo si el puntaje entra
   * en el top visible (los primeros 100) del mundo o de su país actual: si la lista tiene menos de
   * 100, si ya estaba entre los 100 y mejora, o si supera al puesto 100. Si hay una carga en vuelo,
   * la invalida siempre (pudo leer antes de la partida).
   */
  noteImproved(userId: string, score: Score, country: string | null, now: Date): void {
    if (score.achievedAt < windowStart('week', now)!) return;
    if (this.cache.hasInflight('week')) {
      this.cache.invalidate('week');
      return;
    }
    const world = this.cache.peek('week');
    if (!world) return;
    if (entersTop(world, userId, score) || (country !== null && entersTop(world.byCountry(country), userId, score))) {
      this.cache.invalidate('week');
    }
  }

  /** Saca a un jugador (cuenta eliminada) de todas las listas guardadas. */
  forgetUser(userId: string): void {
    this.forgetUsers([userId]);
  }

  forgetUsers(userIds: readonly string[]): void {
    for (const key of KEYS) {
      if (this.cache.hasInflight(key)) this.cache.invalidate(key);
      else this.cache.update(key, (b) => withoutUsers(b, userIds));
    }
  }

  clear(): void {
    this.cache.clear();
  }
}

/** ¿El puntaje `score` de `userId` entra (o mejora dentro de) los primeros 100 de `board`? */
export function entersTop(board: SortedBoard, userId: string, score: Score, cap: number = LB_CAP.week): boolean {
  const own = board.index.get(userId);
  if (own !== undefined && !goesBefore(score, userId, board.rows[own])) return false; // no mejora su fila
  if (board.total < cap) return true;
  if (own !== undefined && own < cap) return true;
  return goesBefore(score, userId, board.rows[cap - 1]);
}
