import type { Score } from './ranking';

/** Tamaño de página de los rankings paginados (`page` / `around=me`). */
export const LB_PAGE_SIZE = 25;

/**
 * Tope de lo que se muestra y se pagina en mundo y país (amigos no tiene tope). No se borra nada
 * por el tope: la lista completa sigue sirviendo para la posición real de quien está fuera.
 */
export const LB_CAP = { week: 100, month: 100, year: 100, all: 1000 } as const;

/** Una fila de un ranking: la parte pública, sin nada del que pregunta. */
export interface BoardRow {
  userId: string;
  username: string;
  country: string | null;
  killed: number;
  missed: number;
  /** achievedAt, en ms. */
  at: number;
}

/** Lista completa y ordenada de un ranking, con el índice de cada jugador. */
export interface SortedBoard {
  rows: readonly BoardRow[];
  index: ReadonlyMap<string, number>;
  total: number;
  /** La lista filtrada por país (se calcula una vez y queda guardada en el objeto). */
  byCountry(country: string): SortedBoard;
}

/** Compara sin crear fechas: < 0 si `a` va antes. */
function cmpScore(a: { killed: number; missed: number; at: number }, b: { killed: number; missed: number; at: number }): number {
  if (a.killed !== b.killed) return b.killed - a.killed;
  if (a.missed !== b.missed) return a.missed - b.missed;
  return a.at - b.at;
}

/** Orden total de la lista: el de compareScores y, a igualdad en todo, userId ascendente. */
export function compareRows(a: BoardRow, b: BoardRow): number {
  return cmpScore(a, b) || (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0);
}

/** Arma una lista (la ordena si hace falta; no modifica `rows`). */
export function makeBoard(rows: readonly BoardRow[]): SortedBoard {
  const sorted = [...rows].sort(compareRows);
  const index = new Map<string, number>();
  sorted.forEach((r, i) => index.set(r.userId, i));
  const countries = new Map<string, SortedBoard>();
  return {
    rows: sorted,
    index,
    total: sorted.length,
    byCountry(country: string) {
      let b = countries.get(country);
      if (!b) {
        b = makeBoard(sorted.filter((r) => r.country === country));
        countries.set(country, b);
      }
      return b;
    },
  };
}

/** La misma lista sin uno o más jugadores. */
export function withoutUsers(board: SortedBoard, userIds: readonly string[]): SortedBoard {
  if (!userIds.some((id) => board.index.has(id))) return board;
  const drop = new Set(userIds);
  return makeBoard(board.rows.filter((r) => !drop.has(r.userId)));
}

/** Primer índice de `rows` para el que `before(row)` es falso (`before` debe ser monótono). */
function lowerBound(rows: readonly BoardRow[], before: (r: BoardRow) => boolean): number {
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (before(rows[mid])) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const toKey = (s: Score) => ({ killed: s.killed, missed: s.missed, at: s.achievedAt.getTime() });

/**
 * Cuántos tienen un puntaje estrictamente mejor que `score` (lo que da RANK() − 1), sin contar la
 * fila de `excludeUserId` (la entrada vieja del propio jugador, que puede ser mejor si ya salió de
 * la ventana).
 */
export function betterCount(board: SortedBoard, score: Score, excludeUserId?: string): number {
  const k = toKey(score);
  let n = lowerBound(board.rows, (r) => cmpScore(r, k) < 0);
  const own = excludeUserId !== undefined ? board.index.get(excludeUserId) : undefined;
  if (own !== undefined && own < n) n--;
  return n;
}

/**
 * Lugar (desde 1) que ocupa (o que ocuparía) `userId` con `score` en el orden total de la lista,
 * sin contar su fila vieja. Si no estaba en la lista, es el lugar donde entraría.
 */
export function positionOf(board: SortedBoard, score: Score, userId: string): number {
  const me: BoardRow = { userId, username: '', country: null, ...toKey(score) };
  let n = lowerBound(board.rows, (r) => compareRows(r, me) < 0);
  const own = board.index.get(userId);
  if (own !== undefined && own < n) n--;
  return n + 1;
}

/** ¿`score` de `userId` quedaría antes que la fila `row` en el orden total? */
export function goesBefore(score: Score, userId: string, row: BoardRow): boolean {
  return compareRows({ userId, username: '', country: null, ...toKey(score) }, row) < 0;
}

export interface PageInfo {
  page: number;
  pageSize: number;
  pages: number;
  visibleTotal: number;
}

/**
 * Página de un ranking paginado.
 * - `visibleTotal` = min(total, cap) (sin tope: total); `pages` = max(1, ceil(visibleTotal / 25)).
 * - Con `page` manda esa (si pasa de `pages`, la última). Si no, `around=me`: la página de
 *   `meIndex` (lugar desde 1), o la última si está fuera del tope; sin `meIndex`, la 1.
 */
export function pageInfo(opts: { total: number; cap?: number; page?: number; meIndex?: number | null }): PageInfo {
  const visibleTotal = opts.cap === undefined ? opts.total : Math.min(opts.total, opts.cap);
  const pages = Math.max(1, Math.ceil(visibleTotal / LB_PAGE_SIZE));
  let page: number;
  if (opts.page !== undefined) page = Math.min(Math.max(1, opts.page), pages);
  else if (opts.meIndex) page = opts.meIndex <= visibleTotal ? Math.ceil(opts.meIndex / LB_PAGE_SIZE) : pages;
  else page = 1;
  return { page, pageSize: LB_PAGE_SIZE, pages, visibleTotal };
}

/** Las filas de la página `page` (índices globales desde (page − 1) × 25), sin pasar del tope. */
export function slicePage<T>(rows: readonly T[], info: PageInfo): T[] {
  const from = (info.page - 1) * info.pageSize;
  return rows.slice(from, Math.min(from + info.pageSize, info.visibleTotal));
}
