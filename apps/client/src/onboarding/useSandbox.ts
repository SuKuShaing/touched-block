import { useCallback, useEffect, useRef, useState } from 'react';
import { DT, type Block, type GameEvent, type GameState, drainEvents, step, tap } from '@tb/engine';
import { HEART } from '@/components/heart';
import { type Piece, type Rect, createSandbox, hitsBlock, putBlock } from '@/lib/tutorialSandbox';

/**
 * Un lugar del campo de práctica donde van apareciendo bloques: cuando el que está se destruye,
 * se escapa o se toca (trampa), aparece el siguiente de la lista (en ciclo) tras `respawn` ms.
 */
export interface Slot {
  pieces: readonly Piece[];
  /** Posición de cada aparición (en ciclo; basta con una). */
  rects: readonly Rect[];
  /** Vida de cada bloque (s). */
  life: number;
  /** Espera antes del siguiente (ms). Por defecto 900. */
  respawn?: number;
}

export interface SandboxConfig {
  /** Tamaño del campo (px). */
  w: number;
  h: number;
  /** Reloj y vidas al empezar. Sin reloj a la vista conviene uno muy alto (nunca se acaba). */
  time?: number;
  lives?: number;
  slots: readonly Slot[];
  /** Los toques fuera de un bloque cuentan (quitan una vida, como en el juego). Si no, se ignoran. */
  misses?: boolean;
  /** Si se escapa un bloque normal, se vuelve a la animación (pantallas que no tratan de escapes). */
  autoOnExpire?: boolean;
  /** Cada evento del motor, para dibujarlo (sonido, partículas, textos). */
  onEvent: (ev: GameEvent, s: GameState) => void;
  /** Después de que aparece un bloque (p. ej. para volver a quitar la vida que recuperó el corazón). */
  onSpawn?: (s: GameState, slot: number) => void;
}

/** Texto del bloque, igual que en la partida: números = toques que faltan; operaciones = su operación. */
export const blockLabel = (b: Block) => (b.heart ? HEART : b.kind === 'num' ? String(b.left) : b.label);

interface Pending {
  tick: number;
  slot: number;
}

/**
 * Práctica interactiva de una slide del tutorial. Mientras nadie toca, la slide muestra su
 * animación; al primer toque (`touch`) empieza una partida de práctica del motor con los bloques
 * de `slots`, y sigue mientras la slide esté a la vista. Al salir de la slide vuelve a la animación.
 */
export function useSandbox(cfg: SandboxConfig, active: boolean) {
  const [live, setLive] = useState(false);
  const [, setFrame] = useState(0);
  const sRef = useRef<GameState | null>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;
  const slotOf = useRef(new Map<number, number>());
  const counts = useRef<number[]>([]);
  const pending = useRef<Pending[]>([]);

  const redraw = useCallback(() => setFrame((f) => (f + 1) % 1_000_000), []);

  const spawnSlot = useCallback((s: GameState, i: number, left?: number) => {
    const slot = cfgRef.current.slots[i];
    if (!slot) return;
    const n = counts.current[i] ?? 0;
    counts.current[i] = n + 1;
    const piece = slot.pieces[n % slot.pieces.length];
    const rect = slot.rects[n % slot.rects.length];
    const b = putBlock(s, piece, rect, slot.life, left);
    slotOf.current.set(b.id, i);
    cfgRef.current.onSpawn?.(s, i);
  }, []);

  /** Partida de práctica nueva. `left[i]`: toques que le faltan al primer bloque del lugar i. */
  const fresh = useCallback(
    (left?: readonly (number | undefined)[]) => {
      const c = cfgRef.current;
      const s = createSandbox({ w: c.w, h: c.h, time: c.time, lives: c.lives });
      slotOf.current.clear();
      counts.current = [];
      pending.current = [];
      sRef.current = s;
      c.slots.forEach((_, i) => spawnSlot(s, i, left?.[i]));
      return s;
    },
    [spawnSlot],
  );

  const stop = useCallback(() => {
    sRef.current = null;
    pending.current = [];
    setLive(false);
  }, []);

  /** Reparte los eventos: dibujo, siguiente bloque y reinicio si la práctica se acabó. */
  const handle = useCallback(
    (s: GameState, evs: GameEvent[]) => {
      const c = cfgRef.current;
      for (const ev of evs) {
        if (sRef.current !== s) return;
        if (ev.type === 'expire' && c.autoOnExpire) {
          // nadie está practicando: sin castigo a la vista, vuelve la animación
          stop();
          return;
        }
        try {
          c.onEvent(ev, s);
        } catch {}
        switch (ev.type) {
          case 'expire':
          case 'kill':
          case 'trap':
          case 'trapGone':
          case 'heal':
          case 'heartGone': {
            const i = slotOf.current.get(ev.block.id);
            slotOf.current.delete(ev.block.id);
            if (i != null) {
              const ms = c.slots[i]?.respawn ?? 900;
              pending.current.push({ tick: s.tick + Math.max(1, Math.round(ms / 1000 / DT)), slot: i });
            }
            break;
          }
          case 'end':
            // sin tiempo o sin vidas: la práctica vuelve a empezar
            fresh();
            return;
        }
      }
    },
    [fresh, stop],
  );

  /**
   * Un toque en el campo (px del campo). La primera vez empieza la práctica (`left`: para seguir
   * desde lo que mostraba la animación). Devuelve si el toque hizo algo.
   */
  const touch = useCallback(
    (x: number, y: number, left?: readonly (number | undefined)[]) => {
      let s = sRef.current;
      if (!s) {
        s = fresh(left);
        setLive(true);
      }
      if (!cfgRef.current.misses && !hitsBlock(s, x, y)) {
        redraw();
        return false;
      }
      tap(s, x, y);
      handle(s, drainEvents(s));
      redraw();
      return true;
    },
    [fresh, handle, redraw],
  );

  // reloj de la práctica: pasos fijos del motor, como en la partida
  useEffect(() => {
    if (!live || !active) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      acc += Math.min(250, Math.max(0, now - last)) / 1000;
      last = now;
      const s = sRef.current;
      if (s) {
        let n = 0;
        while (acc >= DT && n < 15 && sRef.current === s) {
          acc -= DT;
          n++;
          step(s);
          const due = pending.current.filter((p) => p.tick <= s.tick);
          if (due.length) {
            pending.current = pending.current.filter((p) => p.tick > s.tick);
            for (const p of due) spawnSlot(s, p.slot);
          }
          handle(s, drainEvents(s));
        }
        redraw();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, active, handle, redraw, spawnSlot]);

  // al salir de la slide, de vuelta a la animación
  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);

  return { live, s: live ? sRef.current : null, touch, stop };
}
