import { describe, expect, it } from 'vitest';
import type { Storage } from '@/platform/storage.types';
import { LABELS_HIDE_AFTER, NAV_KEY, addVisit, createNavTracker, parseNav, shouldHideLabels, tabForPath } from './navLabels';

function mem(init: Record<string, string> = {}): Storage & { m: Map<string, string> } {
  const m = new Map(Object.entries(init));
  return {
    m,
    get: (k) => (m.has(k) ? m.get(k)! : null),
    set: (k, v) => void m.set(k, v),
    remove: (k) => void m.delete(k),
  };
}

const ALL = ['/', '/rankings', '/coleccion', '/perfil'];

describe('parseNav', () => {
  it('sin datos o datos rotos: todo en cero', () => {
    const zero = { play: 0, rankings: 0, coleccion: 0, perfil: 0, done: false };
    expect(parseNav(null)).toEqual(zero);
    expect(parseNav('{roto')).toEqual(zero);
    expect(parseNav('[1,2]')).toEqual(zero);
    expect(parseNav(JSON.stringify({ play: -2, rankings: 'x', coleccion: 2.7, done: 'si' }))).toEqual({ ...zero, coleccion: 2 });
  });
});

describe('addVisit / shouldHideLabels', () => {
  it('solo se esconden cuando las cuatro llegan al tope', () => {
    let s = parseNav(null);
    for (let i = 0; i < LABELS_HIDE_AFTER; i++) for (const t of ['play', 'rankings', 'coleccion'] as const) s = addVisit(s, t);
    expect(shouldHideLabels(s)).toBe(false);
    for (let i = 0; i < 10; i++) s = addVisit(s, 'play');
    expect(s.play).toBe(LABELS_HIDE_AFTER); // no cuenta más allá del tope
    expect(s.done).toBe(false);
    for (let i = 0; i < LABELS_HIDE_AFTER - 1; i++) s = addVisit(s, 'perfil');
    expect(s.done).toBe(false);
    s = addVisit(s, 'perfil');
    expect(s.done).toBe(true);
    expect(shouldHideLabels(s)).toBe(true);
  });
});

describe('tabForPath', () => {
  it('reconoce las pestañas y deja fuera lo demás', () => {
    expect(ALL.map(tabForPath)).toEqual(['play', 'rankings', 'coleccion', 'perfil']);
    expect(tabForPath('/perfil/')).toBe('perfil');
    expect(tabForPath('/como-jugar')).toBeNull();
    expect(tabForPath('/u/alguien')).toBeNull();
  });
});

describe('createNavTracker', () => {
  it('cuenta al cambiar de pestaña, no al quedarse ni al pasar por otra pantalla', () => {
    const st = mem();
    const tr = createNavTracker(st);
    for (const p of ['/', '/', '/como-jugar', '/', '/rankings', '/rankings', '/']) {
      const t = tabForPath(p);
      if (t) tr.visit(t);
    }
    expect(parseNav(st.get(NAV_KEY))).toMatchObject({ play: 2, rankings: 1, coleccion: 0, perfil: 0 });
  });

  it('el cambio se ve recién en la sesión siguiente y después no vuelve', () => {
    const st = mem();
    const s1 = createNavTracker(st);
    expect(s1.labelsHidden()).toBe(false);
    for (let i = 0; i < LABELS_HIDE_AFTER; i++) for (const p of ALL) s1.visit(tabForPath(p)!);
    expect(parseNav(st.get(NAV_KEY)).done).toBe(true);
    expect(s1.labelsHidden()).toBe(false); // misma sesión: siguen los textos
    const s2 = createNavTracker(st);
    expect(s2.labelsHidden()).toBe(true);
    s2.visit('play');
    expect(createNavTracker(st).labelsHidden()).toBe(true);
  });

  it('si ya estaba completo al abrir, se esconden desde el principio', () => {
    const st = mem({ [NAV_KEY]: JSON.stringify({ play: 5, rankings: 5, coleccion: 5, perfil: 5 }) });
    expect(createNavTracker(st).labelsHidden()).toBe(true);
  });

  it('el umbral es 5 visitas por pestaña', () => {
    expect(LABELS_HIDE_AFTER).toBe(5);
    const four = { play: 4, rankings: 4, coleccion: 4, perfil: 4 };
    expect(createNavTracker(mem({ [NAV_KEY]: JSON.stringify(four) })).labelsHidden()).toBe(false);
  });

  it('un done que quedó del umbral anterior (3) no vale: siguen los textos y se sigue contando', () => {
    const st = mem({ [NAV_KEY]: JSON.stringify({ play: 3, rankings: 3, coleccion: 3, perfil: 3, done: true }) });
    expect(parseNav(st.get(NAV_KEY)).done).toBe(false);
    const s1 = createNavTracker(st);
    expect(s1.labelsHidden()).toBe(false);
    for (let i = 0; i < 2; i++) for (const p of ALL) s1.visit(tabForPath(p)!);
    expect(parseNav(st.get(NAV_KEY))).toEqual({ play: 5, rankings: 5, coleccion: 5, perfil: 5, done: true });
    expect(createNavTracker(st).labelsHidden()).toBe(true);
  });

  it('un almacenamiento que falla no rompe', () => {
    const tr = createNavTracker({ get: () => null, set: () => {}, remove: () => {} });
    expect(tr.labelsHidden()).toBe(false);
    expect(() => tr.visit('play')).not.toThrow();
  });
});
