import { tr } from '@/i18n';
import { stageGuideReached, stageGuideRows, stageGuideSeen } from './stageGuide';

/**
 * Recorrido guiado de la pantalla final (coach marks): oscurece todo menos un elemento, con una
 * burbuja de texto, "Siguiente" y "Saltar". Funciones puras (orden de los pasos, cuáles se
 * saltan, cuándo empieza solo, dónde va la burbuja y cuánto desplazar). El dibujo está en
 * `components/tour/`.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Los pasos, en el orden en que se recorren. `help` es el "?" del final (no es un paso). */
export const TOUR_STEPS = [
  'track',
  'fill',
  'best',
  'num',
  'add',
  'mul',
  'life',
  'again',
  'ranking',
  'share',
  'record',
  'history',
] as const;
export type TourStepId = (typeof TOUR_STEPS)[number];
export type TourTargetId = TourStepId | 'help';

/**
 * Sale solo la primera vez que aparece la pantalla final en el dispositivo. Usa la misma marca
 * que la tarjeta "¿Qué es esta barra?" que reemplaza (`tb_resexp1`): quien ya la vio no lo ve solo.
 */
export const shouldAutoStartTour = (seen: boolean = stageGuideSeen()): boolean => !seen;

/**
 * Índice del próximo paso desde `from` (exclusivo; -1 para empezar) cuyo elemento está en
 * pantalla, o -1 si no queda ninguno. `has` dice si un elemento existe y se puede medir.
 */
export function nextStepIndex(from: number, has: (id: TourStepId) => boolean): number {
  for (let i = Math.max(-1, from) + 1; i < TOUR_STEPS.length; i++) if (has(TOUR_STEPS[i])) return i;
  return -1;
}

/** Los pasos que se van a mostrar con los elementos que hay ahora. */
export const availableSteps = (has: (id: TourStepId) => boolean): TourStepId[] => TOUR_STEPS.filter(has);

/** Marco del resaltado: el elemento con `pad` alrededor y al menos `min` de lado (centrado). */
export function spotRect(r: Rect, pad = 6, min = 36): Rect {
  let { x, y, w, h } = { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
  if (w < min) {
    x -= (min - w) / 2;
    w = min;
  }
  if (h < min) {
    y -= (min - h) / 2;
    h = min;
  }
  return { x, y, w, h };
}

export interface BubblePlace {
  top: number;
  left: number;
  /** La burbuja va arriba o abajo del elemento. */
  side: 'above' | 'below';
  /** Punta que señala el elemento: x dentro de la burbuja. */
  arrowX: number;
}

export interface Screen {
  w: number;
  h: number;
  /** Lo que no se puede tapar arriba y abajo (área segura). */
  top: number;
  bottom: number;
}

export const BUBBLE_GAP = 12;
export const BUBBLE_MARGIN = 12;
export const BUBBLE_MAX_W = 320;

export const bubbleWidth = (screenW: number): number => Math.max(0, Math.min(BUBBLE_MAX_W, screenW - BUBBLE_MARGIN * 2));

/**
 * Dónde va la burbuja (`bw` × `bh`) junto al resaltado `spot`: abajo si cabe, si no arriba, y si
 * no cabe en ninguno, del lado con más espacio, siempre dentro de la pantalla.
 */
export function placeBubble(spot: Rect, bw: number, bh: number, s: Screen): BubblePlace {
  const minTop = s.top + BUBBLE_MARGIN;
  const maxTop = Math.max(minTop, s.h - s.bottom - BUBBLE_MARGIN - bh);
  const below = spot.y + spot.h + BUBBLE_GAP;
  const above = spot.y - BUBBLE_GAP - bh;
  let side: BubblePlace['side'];
  let top: number;
  if (below <= maxTop) {
    side = 'below';
    top = below;
  } else if (above >= minTop) {
    side = 'above';
    top = above;
  } else {
    const roomBelow = s.h - s.bottom - (spot.y + spot.h);
    const roomAbove = spot.y - s.top;
    side = roomBelow >= roomAbove ? 'below' : 'above';
    top = side === 'below' ? below : above;
  }
  top = Math.min(Math.max(top, minTop), maxTop);
  const cx = spot.x + spot.w / 2;
  const left = Math.min(Math.max(cx - bw / 2, BUBBLE_MARGIN), Math.max(BUBBLE_MARGIN, s.w - BUBBLE_MARGIN - bw));
  const arrowX = Math.min(Math.max(cx - left, 18), Math.max(18, bw - 18));
  return { top, left, side, arrowX };
}

export interface ScrollState {
  /** Desplazamiento actual. */
  y: number;
  /** Lo máximo que se puede desplazar (contenido − alto visible, ≥ 0). */
  max: number;
  /** Franja visible en coordenadas de la ventana (sin la barra de pestañas ni el área segura). */
  top: number;
  bottom: number;
}

/**
 * Cuánto desplazar (en px, + hacia abajo) para que `spot` quede a la vista con lugar para una
 * burbuja de alto `bh`: nada si ya se ve entero y cabe la burbuja arriba o abajo; si no, se
 * centra (o se alinea arriba si es más alto que la franja). Respeta los topes del desplazamiento.
 */
export function scrollDelta(spot: Rect, bh: number, s: ScrollState, margin = 16): number {
  const top = s.top + margin;
  const bottom = s.bottom - margin;
  const fits = spot.y >= top && spot.y + spot.h <= bottom;
  const room = spot.y - top >= bh + BUBBLE_GAP || bottom - (spot.y + spot.h) >= bh + BUBBLE_GAP;
  if (fits && room) return 0;
  // centra el conjunto elemento + burbuja, o alinea arriba si es muy alto
  const want = spot.h + bh + BUBBLE_GAP > bottom - top ? spot.y - top : spot.y + spot.h / 2 - (top + bottom) / 2 + (bh + BUBBLE_GAP) / 2;
  const next = Math.min(Math.max(s.y + want, 0), Math.max(0, s.max));
  return Math.round(next - s.y);
}

/** Lo que necesita el texto de algunos pasos. */
export interface TourCtx {
  /** Segundos de dificultad alcanzados (para "Esta vez llegaste al 7"). */
  reached?: number;
  /** Alguna fila de "Tus partidas" lleva la estrella del récord. */
  star?: boolean;
}

/** Texto de la burbuja de un paso, en el idioma actual (los números salen del motor). */
export function tourStepText(id: TourStepId, ctx: TourCtx = {}): string {
  const t = tr().game;
  const row = (kind: 'num' | 'add' | 'mul' | 'life') => {
    const r = stageGuideRows().find((x) => x.kind === kind);
    return r ? t.guide.rowA11y(r.text, r.from) : '';
  };
  switch (id) {
    case 'track':
      return t.tour.track;
    case 'fill':
      return ctx.reached === undefined ? t.tour.fill : `${t.tour.fill} ${stageGuideReached(ctx.reached).text}`;
    case 'best':
      return t.tour.best;
    case 'num':
    case 'add':
    case 'mul':
    case 'life':
      return row(id);
    case 'again':
      return t.tour.again;
    case 'ranking':
      return t.tour.ranking;
    case 'share':
      return t.tour.share;
    case 'record':
      return t.tour.record;
    case 'history':
      return ctx.star ? t.tour.history : t.tour.historyPlain;
  }
}
