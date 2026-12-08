import { fmtInt } from '@/i18n';

/**
 * Páginas de los rankings (`page`/`around=me` de GET /leaderboards) y el aviso de la foto diaria
 * (`asOf`). Lógica pura, sin React: la pantalla solo dibuja lo que esto decide.
 */

/** Lo que se mira de una respuesta de GET /leaderboards (todo lo nuevo es opcional: API vieja). */
export interface PagedLike {
  page?: number;
  pages?: number;
  asOf?: string;
  me?: { rank: number; inTop?: boolean } | null;
}

export interface PagerState {
  /** Mostrar "Anterior" / "Siguiente". */
  show: boolean;
  page: number;
  pages: number;
  canPrev: boolean;
  canNext: boolean;
  /** Fila "…" + "#4.500 · Tú" al final de la última página, si estoy fuera del tope. */
  outOfTop: { rankText: string } | null;
}

/** Puesto con el separador de miles del idioma: "#4.500" (en inglés, "#4,500"). */
export const rankText = (rank: number) => `#${fmtInt(rank)}`;

const NONE: PagerState = { show: false, page: 1, pages: 1, canPrev: false, canNext: false, outOfTop: null };

/**
 * Controles de página: solo si la respuesta trae `page` (API nueva) y hay más de una página. El
 * ranking del reto diario no se pagina (`daily`).
 */
export function pager(data: PagedLike | undefined, daily = false): PagerState {
  if (!data || daily || typeof data.page !== 'number') return NONE;
  const pages = Math.max(1, data.pages ?? 1);
  const page = Math.min(Math.max(1, data.page), pages);
  const outOfTop = data.me && data.me.inTop === false && page === pages ? { rankText: rankText(data.me.rank) } : null;
  return { show: pages > 1, page, pages, canPrev: page > 1, canNext: page < pages, outOfTop };
}

/** "Actualizado hasta ayer": solo si la respuesta trae `asOf` (foto diaria), nunca en el diario. */
export const showAsOf = (data: PagedLike | undefined, daily = false): boolean => !daily && !!data?.asOf;
