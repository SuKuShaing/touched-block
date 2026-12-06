import { Injectable } from '@nestjs/common';
import { RULES_VERSION } from '@tb/engine';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { BestScoresService } from './best-scores.service';
import { LeaderboardCacheService } from './leaderboard-cache.service';
import { type Period, type SnapshotPeriod, windowKey, windowStart } from './periods';
import { RANKING_ORDER, type Score } from './ranking';
import { type ResolvedScope, type Scope, resolveScope, scopeFilter } from './scope';
import {
  type BoardRow,
  LB_CAP,
  type PageInfo,
  type SortedBoard,
  betterCount,
  makeBoard,
  pageInfo,
  slicePage,
} from './sorted-board';

export { SCOPES, type Scope } from './scope';

export interface LeaderboardOpts {
  scope: Scope;
  period: Period;
  country?: string;
  /** Sin paginar: cuántas filas devolver (1–100). Con `page` o `around` se ignora. */
  limit: number;
  userId?: string;
  now?: Date;
  /** Página pedida (desde 1). Manda sobre `around`. */
  page?: number;
  /** `me`: abre en la página del jugador (sin sesión o sin puntaje, la 1). */
  around?: 'me';
}

/**
 * Mi posición en un ranking. `row` = lugar (desde 1) de mi fila en la lista que se muestra, o null
 * si mi fila no está en ella (7 días: la lista guardada aún no me incluye). Con `row` se elige la
 * página de `around=me` y se calcula `inTop`, para que el cliente siempre me muestre: o mi fila
 * (`isMe`) en la página, o (`inTop: false`) la fila "… #N · Tú" al final de la última página.
 */
interface MeInfo {
  rank: number;
  row: number | null;
  killed: number;
  missed: number;
  at: number;
}

type Entry = { rank: number; row: BoardRow };

/** Lo que hace falta para armar la respuesta. */
interface View {
  from: string | null;
  asOf?: string;
  total: number;
  /** Filas a mostrar, con su posición global. */
  entries: Entry[];
  /** undefined sin sesión; null si no tengo puntaje en este ranking. */
  me?: MeInfo | null;
  /** Solo con página: la página devuelta y el tope (undefined en amigos). */
  paging?: { info: PageInfo; cap?: number };
  /** Las filas salen de una lista guardada: hay que leer los nombres actuales. */
  cached: boolean;
}

type BoardView = Pick<View, 'total' | 'entries' | 'me' | 'paging'>;

/**
 * Ranking de una lista ya ordenada: forma clásica (`limit`) o paginada. Las páginas salen del largo
 * real de la lista (`board.total`), no de `total` (que en 7 días puede contar al jugador que aún no
 * está en la lista guardada): así no hay páginas vacías ni `visibleTotal` con filas que no existen.
 */
function viewOfBoard(
  board: SortedBoard,
  me: MeInfo | null | undefined,
  total: number,
  opts: { paged: boolean; page?: number; limit: number; cap?: number },
): BoardView {
  if (!opts.paged) {
    return { total, me, entries: board.rows.slice(0, opts.limit).map((row, i) => ({ rank: i + 1, row })) };
  }
  const meIndex = me ? (me.row ?? Number.POSITIVE_INFINITY) : undefined; // sin fila: la última página
  const info = pageInfo({ total: board.total, cap: opts.cap, page: opts.page, meIndex });
  const start = (info.page - 1) * info.pageSize;
  return {
    total,
    me,
    entries: slicePage(board.rows, info).map((row, i) => ({ rank: start + i + 1, row })),
    paging: { info, cap: opts.cap },
  };
}

/** Mi posición a partir de mi fila en la lista (fotos y amigos). */
function meFromBoard(board: SortedBoard, userId: string): MeInfo | null {
  const i = board.index.get(userId);
  if (i === undefined) return null;
  const r = board.rows[i];
  const score: Score = { killed: r.killed, missed: r.missed, achievedAt: new Date(r.at) };
  return { rank: betterCount(board, score, userId) + 1, row: i + 1, killed: r.killed, missed: r.missed, at: r.at };
}

function toRow(
  r: { userId: string; country: string | null; killed: number; missed: number; achievedAt: Date },
  username: string,
): BoardRow {
  return { userId: r.userId, username, country: r.country, killed: r.killed, missed: r.missed, at: r.achievedAt.getTime() };
}

/**
 * Rankings (GET /leaderboards).
 * - 7 días, mundo y país: la lista compartida de 60 s (LeaderboardCacheService); `me` en vivo.
 * - 30 y 365 días, mundo y país: la foto diaria hasta ayer (`from` = su inicio, `asOf` = su último
 *   día); `me` sale de la foto.
 * - Amigos (cualquier ventana) e histórico: en vivo.
 * Posiciones: `rank` de las filas = lugar en la lista; el de `me` = cuántos tienen un puntaje
 * estrictamente mejor + 1 (RANK()). Con `page`/`around` se pagina de a 25, con tope de 100 (1.000
 * en el histórico; amigos sin tope).
 */
@Injectable()
export class LeaderboardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly best: BestScoresService,
    private readonly stats: StatsService,
    private readonly lists: LeaderboardCacheService,
  ) {}

  async get(opts: LeaderboardOpts) {
    const { scope, period, userId } = opts;
    const now = opts.now ?? new Date();
    const resolved = await resolveScope(this.prisma, scope, opts.country, userId);
    const country = resolved.country;

    let view = await this.view(opts, now, resolved);
    let entries = view.entries;
    if (view.cached && entries.length > 0) {
      // nombres al día (un cambio de nombre se ve al instante); si alguien ya no existe (cuenta
      // borrada desde otro proceso, p. ej. la CLI de moderación), se lo saca de las listas.
      // Aceptado: una cuenta así borrada sigue contando en `total` (y en posiciones) hasta que su
      // fila aparece en alguna página pedida o la lista se recarga (≤ 60 s en 7 días, ≤ 24 h en
      // 30/365 días). Las borradas por la API (DELETE /me) se sacan al instante (forgetUser).
      const names = await this.usernames(entries);
      const gone = entries.filter((e) => !names.has(e.row.userId)).map((e) => e.row.userId);
      if (gone.length > 0) {
        this.lists.forgetUsers(gone);
        view = await this.view(opts, now, resolved);
        for (const [id, name] of await this.usernames(view.entries)) names.set(id, name);
        entries = view.entries.filter((e) => names.has(e.row.userId));
      }
      entries = entries.map((e) => ({ ...e, row: { ...e.row, username: names.get(e.row.userId) ?? e.row.username } }));
    }

    const tiers = await this.stats.tiersFor([...entries.map((e) => e.row.userId), ...(userId ? [userId] : [])]);
    const paging = view.paging;
    return {
      scope,
      period,
      periodKey: windowKey(period),
      from: view.from,
      ...(view.asOf !== undefined ? { asOf: view.asOf } : {}),
      ...(country ? { country } : {}),
      total: view.total,
      ...(paging
        ? {
            page: paging.info.page,
            pageSize: paging.info.pageSize,
            pages: paging.info.pages,
            visibleTotal: paging.info.visibleTotal,
            ...(paging.cap !== undefined ? { cap: paging.cap } : {}),
          }
        : {}),
      entries: entries.map(({ rank, row: r }) => ({
        rank,
        userId: r.userId,
        username: r.username,
        country: r.country,
        killed: r.killed,
        missed: r.missed,
        achievedAt: new Date(r.at).toISOString(),
        tier: tiers.get(r.userId) ?? null,
        ...(userId ? { isMe: r.userId === userId } : {}),
      })),
      ...(view.me !== undefined
        ? {
            me: view.me
              ? {
                  rank: view.me.rank,
                  killed: view.me.killed,
                  missed: view.me.missed,
                  achievedAt: new Date(view.me.at).toISOString(),
                  tier: tiers.get(userId!) ?? null,
                  ...(paging ? { inTop: view.me.row !== null && view.me.row <= paging.info.visibleTotal } : {}),
                }
              : null,
          }
        : {}),
    };
  }

  private async usernames(entries: Entry[]): Promise<Map<string, string>> {
    if (entries.length === 0) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: entries.map((e) => e.row.userId) } },
      select: { id: true, username: true },
    });
    return new Map(users.map((u) => [u.id, u.username]));
  }

  private async view(opts: LeaderboardOpts, now: Date, resolved: ResolvedScope): Promise<View> {
    const { scope, period, userId } = opts;
    const paged = opts.page !== undefined || opts.around === 'me';
    const pg = { paged, page: opts.page, limit: opts.limit };

    if (period === 'all') {
      const v = paged
        ? await this.allTimePaged(scope, resolved, opts.page, userId)
        : await this.allTimeBoard(scope, resolved, opts.limit, userId);
      return { ...v, from: null, cached: false };
    }

    const rollingFrom = windowStart(period, now)!.toISOString();

    if (scope === 'friends') {
      // en vivo (es barato) y con la ventana móvil, también en 30 y 365 días
      const ids = resolved.userIds!;
      const board = makeBoard(
        await this.lists.windowRows(period, now, Prisma.sql`b."userId" IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`),
      );
      const me = userId ? meFromBoard(board, userId) : undefined;
      return { from: rollingFrom, ...viewOfBoard(board, me, board.total, pg), cached: false };
    }

    if (period === 'week') {
      const world = await this.lists.weekWorld(now);
      const board = resolved.country ? world.byCountry(resolved.country) : world;
      let me: MeInfo | null | undefined;
      let total = board.total;
      if (userId) {
        // en vivo: mi mejor puntaje actual de la ventana, comparado con la lista guardada (sin mi
        // fila vieja); en el de país, solo si mi país actual es ese
        const [wb, myCountry] = await Promise.all([
          this.best.windowBest(userId, 'week', now),
          !resolved.country
            ? Promise.resolve(null)
            : resolved.userCountry !== undefined
              ? Promise.resolve(resolved.userCountry) // ya leído por resolveScope
              : this.prisma.user.findUnique({ where: { id: userId }, select: { country: true } }).then((u) => u?.country ?? null),
        ]);
        if (!wb || (resolved.country && myCountry !== resolved.country)) me = null;
        else {
          const score: Score = { killed: wb.killed, missed: wb.missed, achievedAt: wb.achievedAt };
          // mi fila en la página es la de la lista guardada (si estoy); si no estoy (lista de hasta
          // 60 s de antigüedad), `inTop` es false y el cliente me muestra con la fila extra
          const own = board.index.get(userId);
          me = {
            rank: betterCount(board, score, userId) + 1,
            row: own === undefined ? null : own + 1,
            killed: wb.killed,
            missed: wb.missed,
            at: wb.achievedAt.getTime(),
          };
          if (own === undefined) total += 1;
        }
      }
      return { from: rollingFrom, ...viewOfBoard(board, me, total, { ...pg, cap: LB_CAP.week }), cached: true };
    }

    // 30 y 365 días, mundo y país: la foto de ayer (también `me`, con el país de la foto)
    // `from`/`asOf` son los de la foto servida (puede ser la del día siguiente si llegó justo después
    // de las 00:00 UTC), no los del reloj de esta petición
    const sp: SnapshotPeriod = period;
    const snap = await this.lists.snapshot(sp, now);
    const board = resolved.country ? snap.board.byCountry(resolved.country) : snap.board;
    const me = userId ? meFromBoard(board, userId) : undefined;
    return {
      from: snap.start.toISOString(),
      asOf: snap.asOf,
      ...viewOfBoard(board, me, board.total, { ...pg, cap: LB_CAP[sp] }),
      cached: true,
    };
  }

  /** Histórico, forma clásica: las filas `all` de BestScore. */
  private async allTimeBoard(scope: Scope, resolved: ResolvedScope, limit: number, userId?: string): Promise<BoardView> {
    const filter: Prisma.BestScoreWhereInput = scopeFilter(resolved);
    const where: Prisma.BestScoreWhereInput = { rulesVersion: RULES_VERSION, periodType: 'all', periodKey: 'all', ...filter };
    const [rows, total] = await Promise.all([
      this.prisma.bestScore.findMany({ where, orderBy: RANKING_ORDER, take: limit, include: { user: { select: { username: true } } } }),
      this.prisma.bestScore.count({ where }),
    ]);
    const view: BoardView = { total, entries: rows.map((r, i) => ({ rank: i + 1, row: toRow(r, r.user.username) })) };
    if (userId) {
      const mine = await this.myAllTime(scope, resolved, userId);
      view.me = mine ? { ...mine, row: mine.rank } : null;
    }
    return view;
  }

  /**
   * Histórico paginado: en vivo, con skip/take sobre el índice del orden (a lo más skip 975 con el
   * tope de 1.000). Mi lugar exacto = RANK() + los empatados en todo que van antes por userId.
   */
  private async allTimePaged(scope: Scope, resolved: ResolvedScope, page: number | undefined, userId?: string): Promise<BoardView> {
    const filter: Prisma.BestScoreWhereInput = scopeFilter(resolved);
    const where: Prisma.BestScoreWhereInput = { rulesVersion: RULES_VERSION, periodType: 'all', periodKey: 'all', ...filter };
    const [total, mine] = await Promise.all([
      this.prisma.bestScore.count({ where }),
      userId ? this.myAllTime(scope, resolved, userId) : Promise.resolve(undefined),
    ]);
    let me: MeInfo | null | undefined = mine === undefined ? undefined : null;
    if (mine) {
      const ties = await this.prisma.bestScore.count({
        where: { ...where, killed: mine.killed, missed: mine.missed, achievedAt: new Date(mine.at), userId: { lt: userId } },
      });
      me = { ...mine, row: mine.rank + ties };
    }
    const cap = scope === 'friends' ? undefined : LB_CAP.all;
    const info = pageInfo({ total, cap, page, meIndex: me?.row });
    const skip = (info.page - 1) * info.pageSize;
    const take = Math.max(0, Math.min(info.pageSize, info.visibleTotal - skip));
    const rows = take
      ? await this.prisma.bestScore.findMany({
          where,
          orderBy: [...RANKING_ORDER, { userId: 'asc' as const }],
          skip,
          take,
          include: { user: { select: { username: true } } },
        })
      : [];
    return { total, me, entries: rows.map((r, i) => ({ rank: skip + i + 1, row: toRow(r, r.user.username) })), paging: { info, cap } };
  }

  /** Mi récord histórico y su RANK() en el alcance (null si no tengo, o no es de ese país). */
  private async myAllTime(scope: Scope, resolved: ResolvedScope, userId: string): Promise<Omit<MeInfo, 'row'> | null> {
    const mine = await this.best.bestAll(userId);
    // en el ranking de país solo aparece si su récord cuenta para ese país
    if (!mine || (scope === 'country' && mine.country !== resolved.country)) return null;
    const rank = await this.best.rankOf(mine, scopeFilter(resolved));
    return { rank, killed: mine.killed, missed: mine.missed, at: mine.achievedAt.getTime() };
  }
}
