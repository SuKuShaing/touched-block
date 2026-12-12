import { storage } from '@/platform/storage';
import type { Storage } from '@/platform/storage.types';

/**
 * Textos de la barra de pestañas: cuando el jugador ya entró a CADA pestaña (Jugar, Rankings,
 * Colección, Perfil) al menos LABELS_HIDE_AFTER veces, los textos se quitan y quedan solo los
 * íconos, más grandes (pedido del usuario: quien ya juega reconoce los íconos). Los cuatro a la
 * vez, nunca unos sí y otros no.
 *
 * El cambio no se ve en la misma sesión: la decisión se lee una sola vez al abrir el juego y, si
 * durante la sesión se completan las visitas, solo se marca `done` para la próxima. Una vez
 * escondidos, no vuelven.
 *
 * `done` se guarda solo como marca: al leer se recalcula con los contadores, así un `done` que
 * quedó de un umbral anterior (fue 3 el 11 dic 2026 y se subió a 5 el mismo día) no esconde los
 * textos antes de tiempo; esas cuentas siguen sumando hasta el umbral actual.
 *
 * Una visita = entrar a la pestaña desde otra (o la que se ve al abrir); volver a dibujar la
 * misma, o pasar por una pantalla fuera de las pestañas (/como-jugar) y regresar, no cuenta.
 */
export type NavTab = 'play' | 'rankings' | 'coleccion' | 'perfil';
export const NAV_TABS: readonly NavTab[] = ['play', 'rankings', 'coleccion', 'perfil'];
export const NAV_KEY = 'tb_nav1';
/** Visitas a cada pestaña para quitar los textos (el tope de la mudanza en public/index.html usa el mismo número). */
export const LABELS_HIDE_AFTER = 5;

export type NavState = Record<NavTab, number> & { done: boolean };

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

const complete = (s: Record<NavTab, number>) => NAV_TABS.every((t) => s[t] >= LABELS_HIDE_AFTER);

/** Lee `tb_nav1`; `done` no se cree a ciegas: vale solo si las cuatro llegan al umbral actual. */
export function parseNav(raw: string | null): NavState {
  let o: Record<string, unknown> = {};
  try {
    const p: unknown = raw ? JSON.parse(raw) : null;
    if (p && typeof p === 'object' && !Array.isArray(p)) o = p as Record<string, unknown>;
  } catch {}
  const c = { play: count(o.play), rankings: count(o.rankings), coleccion: count(o.coleccion), perfil: count(o.perfil) };
  return { ...c, done: complete(c) };
}

/** ¿Ya entró a todas las pestañas lo suficiente? */
export const shouldHideLabels = (s: NavState) => complete(s);

/** Suma una visita a `tab` (sin pasar del tope: no hace falta contar más) y marca `done` al completar. */
export function addVisit(s: NavState, tab: NavTab): NavState {
  const next = { ...s, [tab]: Math.min(LABELS_HIDE_AFTER, s[tab] + 1) };
  return { ...next, done: shouldHideLabels(next) };
}

/** Pestaña de una ruta (usePathname), o null si no es una pestaña. */
export function tabForPath(path: string): NavTab | null {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (p === '/' || p === '') return 'play';
  if (p === '/rankings') return 'rankings';
  if (p === '/coleccion') return 'coleccion';
  if (p === '/perfil') return 'perfil';
  return null;
}

/** Lleva la cuenta sobre un almacenamiento (el de la plataforma; en los tests, uno falso). */
export function createNavTracker(store: Storage) {
  let hidden: boolean | null = null;
  let last: NavTab | null = null;
  const read = () => parseNav(store.get(NAV_KEY));
  return {
    /** Si esta sesión se juega sin textos: se decide la primera vez y no cambia hasta reabrir. */
    labelsHidden(): boolean {
      if (hidden === null) hidden = shouldHideLabels(read());
      return hidden;
    },
    /** Entró a `tab`. Seguir en la misma pestaña no cuenta. */
    visit(tab: NavTab) {
      this.labelsHidden(); // la foto de la sesión se toma antes de contar
      if (tab === last) return;
      last = tab;
      const s = read();
      if (s.done) return;
      const next = addVisit(s, tab);
      try {
        store.set(NAV_KEY, JSON.stringify(next));
      } catch {}
    },
  };
}

export const navTracker = createNavTracker(storage);
