import {
  BASE_LIVES,
  type Block,
  type BlockKind,
  COLORS,
  HEART_COLOR,
  type GameEvent,
  type GameState,
  blockAt,
  blockCount,
  createGame,
  drainEvents,
  step,
  tap,
} from '@tb/engine';

/**
 * Campo de práctica del tutorial (`/como-jugar`): una partida del motor de verdad, pero sin
 * bloques al azar. El tutorial pone los bloques que quiere mostrar (`putBlock`) y todo lo demás
 * (toques, destruir, tiempo ganado, castigo por escape, trampas, vidas, combos, corazón) lo decide
 * el motor con `tap()` y `step()`, igual que en una partida. El cliente solo dibuja los eventos.
 *
 * Nada de esto se guarda ni se envía: es solo para practicar.
 */

/** Un bloque a poner en el campo de práctica. */
export interface Piece {
  /** Resultado (toques necesarios si es positivo; 0 o menos = trampa, como en el motor). */
  value: number;
  /** Texto del bloque ("3", "2+3"). Por defecto, el número. */
  label?: string;
  kind?: BlockKind;
  a?: number;
  b?: number;
  /** Trampa roja. */
  red?: boolean;
  /** Corazón de recuperación. */
  heart?: boolean;
  /** Color del motor; por defecto, el mismo que el motor le da a ese número. */
  color?: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SandboxOptions {
  /** Tamaño del campo (px). */
  w: number;
  h: number;
  /** Segundos en el reloj al empezar (por defecto, los de una partida). */
  time?: number;
  /** Vidas al empezar (por defecto, todas). */
  lives?: number;
  maxLives?: number;
}

/** Color del corazón de recuperación (el del motor). */
export { HEART_COLOR };

/** Partida vacía en la que el motor no genera bloques por su cuenta. */
export function createSandbox(o: SandboxOptions): GameState {
  const s = createGame({ seed: 1, maxLives: o.maxLives ?? BASE_LIVES, fieldW: Math.max(1, o.w), fieldH: Math.max(1, o.h) });
  // el tutorial pone sus propios bloques: con la espera infinita, step() nunca genera uno
  s.spawnCd = Number.POSITIVE_INFINITY;
  if (o.time != null) {
    s.timeLeft = o.time;
    s.barMax = o.time;
  }
  if (o.lives != null) s.lives = Math.max(1, Math.min(s.config.maxLives, o.lives));
  return s;
}

/** Color que el motor le da a un número (los bloques con operación lo eligen al azar). */
export const colorForValue = (value: number) => COLORS[(Math.max(1, value) - 1) % COLORS.length];

/**
 * Pone un bloque en el campo, con la misma forma que los que genera el motor (trampa si es roja o
 * si su resultado es ≤ 0; toques = resultado). `life` en segundos; `left` permite empezarlo ya
 * tocado (para seguir desde la animación).
 */
export function putBlock(s: GameState, piece: Piece, rect: Rect, life: number, left?: number): Block {
  const heart = !!piece.heart;
  const value = heart ? 1 : piece.value;
  const red = !heart && !!piece.red;
  // la misma regla que los bloques del motor (trampa si es roja o si su resultado es ≤ 0)
  const { trap, total } = blockCount(value, red);
  const block: Block = {
    id: s.nextId++,
    kind: piece.kind ?? 'num',
    a: piece.a ?? value,
    b: piece.b ?? 0,
    label: heart ? '♥' : (piece.label ?? String(value)),
    value,
    total,
    left: left != null ? Math.max(1, Math.min(total, left)) : total,
    trap: !heart && trap,
    red,
    heart,
    life,
    max: life,
    x: rect.x,
    y: rect.y,
    w: rect.w,
    h: rect.h,
    color: piece.color ?? (heart ? HEART_COLOR : colorForValue(value)),
  };
  s.blocks.push(block);
  return block;
}

/** Hay un bloque bajo el punto. */
export const hitsBlock = (s: GameState, x: number, y: number) => blockAt(s, x, y) != null;

// ---------------------------------------------------------------- valores para los textos

const RECT: Rect = { x: 0, y: 0, w: 50, h: 50 };

/** Segundos que suma completar un bloque con ese resultado (lo calcula el motor). */
export function gainFor(value: number): number {
  const s = createSandbox({ w: 100, h: 100 });
  putBlock(s, { value }, RECT, 10);
  for (let i = 0; i < value; i++) tap(s, 1, 1);
  const ev = drainEvents(s).find((e): e is Extract<GameEvent, { type: 'kill' }> => e.type === 'kill');
  return ev?.gain ?? 0;
}

/** Segundos que resta un bloque con ese resultado que se escapa al comienzo de la partida (motor). */
export function escapePenaltyFor(value: number): number {
  const s = createSandbox({ w: 100, h: 100, time: 1000 });
  putBlock(s, { value }, RECT, 1e-9);
  step(s);
  const ev = drainEvents(s).find((e): e is Extract<GameEvent, { type: 'expire' }> => e.type === 'expire');
  return ev?.penalty ?? 0;
}

/** Segundos que quita tocar una trampa (motor). */
export function trapPenaltyFor(piece: Piece = { value: 4, red: true }): number {
  const s = createSandbox({ w: 100, h: 100, time: 1000 });
  putBlock(s, piece, RECT, 10);
  tap(s, 1, 1);
  const ev = drainEvents(s).find((e): e is Extract<GameEvent, { type: 'trap' }> => e.type === 'trap');
  return ev?.penalty ?? 0;
}
