import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import type { HostInstance } from 'react-native';
import type { Rect, TourCtx, TourTargetId } from '@/lib/resultsTour';

/**
 * Registro de los elementos que señala el recorrido de la pantalla final. Cada componente
 * registra su elemento con `useTourTarget` (o una medida propia con `useTourMeasure`, p. ej. un
 * tramo del camino de etapas); fuera de un `TourContext` no hace nada. Las medidas son en
 * coordenadas de la ventana (`measureInWindow`), que en la web y en Android coinciden con las del
 * `Modal` del recorrido (a pantalla completa).
 */

export interface TourTarget {
  measure: () => Promise<Rect | null>;
  ctx?: TourCtx;
}

export interface TourRegistry {
  set(id: TourTargetId, t: TourTarget): void;
  remove(id: TourTargetId, t: TourTarget): void;
  get(id: TourTargetId): TourTarget | undefined;
  has(id: TourTargetId): boolean;
}

export function createTourRegistry(): TourRegistry {
  const map = new Map<TourTargetId, TourTarget>();
  return {
    set: (id, t) => void map.set(id, t),
    remove: (id, t) => {
      if (map.get(id) === t) map.delete(id);
    },
    get: (id) => map.get(id),
    has: (id) => map.has(id),
  };
}

export const TourContext = createContext<TourRegistry | null>(null);

type Measurable = Pick<HostInstance, 'measureInWindow'>;

/** Rectángulo de un elemento en la ventana, o null si no está o no tiene tamaño. */
export function measureNode(node: Measurable | null | undefined): Promise<Rect | null> {
  return new Promise((resolve) => {
    if (!node || typeof node.measureInWindow !== 'function') return resolve(null);
    let done = false;
    const end = (r: Rect | null) => {
      if (done) return;
      done = true;
      resolve(r);
    };
    // si nunca responde (elemento desmontado), se da por ausente
    const t = setTimeout(() => end(null), 400);
    try {
      node.measureInWindow((x, y, w, h) => {
        clearTimeout(t);
        end(w > 0 && h > 0 && Number.isFinite(x) && Number.isFinite(y) ? { x, y, w, h } : null);
      });
    } catch {
      clearTimeout(t);
      end(null);
    }
  });
}

/** Registra una medida propia para `id` mientras el componente esté montado (y `on`). */
export function useTourMeasure(id: TourTargetId, measure: () => Promise<Rect | null>, ctx?: TourCtx, on = true) {
  const reg = useContext(TourContext);
  // la última versión de la medida y del contexto, sin volver a registrar en cada dibujo
  const latest = useRef({ measure, ctx });
  latest.current = { measure, ctx };
  useEffect(() => {
    if (!reg || !on) return;
    const t: TourTarget = {
      measure: () => latest.current.measure(),
      get ctx() {
        return latest.current.ctx;
      },
    };
    reg.set(id, t);
    return () => reg.remove(id, t);
  }, [reg, id, on]);
}

/** `ref` para el elemento (un `View` con `collapsable={false}`) que señala el paso `id`. */
export function useTourTarget<T extends Measurable = HostInstance>(id: TourTargetId, on = true, ctx?: TourCtx) {
  const node = useRef<T | null>(null);
  useTourMeasure(id, () => measureNode(node.current), ctx, on);
  return useCallback((n: T | null) => {
    node.current = n;
  }, []);
}
