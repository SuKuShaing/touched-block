import { describe, expect, it } from 'vitest';
import type { Score } from './ranking';
import { type BoardRow, LB_CAP, betterCount, makeBoard, pageInfo, positionOf, slicePage, withoutUsers } from './sorted-board';

const T0 = Date.UTC(2026, 11, 1);
const row = (userId: string, killed: number, missed = 0, at = T0, country: string | null = 'CL'): BoardRow => ({
  userId,
  username: userId,
  country,
  killed,
  missed,
  at,
});
const score = (killed: number, missed = 0, at = T0): Score => ({ killed, missed, achievedAt: new Date(at) });
const id = (i: number) => `u${String(i).padStart(5, '0')}`;

describe('makeBoard', () => {
  it('ordena por puntaje y, a empate total, por userId; índice por jugador', () => {
    const b = makeBoard([row('c', 5), row('b', 9), row('a', 5), row('d', 5, 1), row('e', 5, 0, T0 - 1)]);
    expect(b.rows.map((r) => r.userId)).toEqual(['b', 'e', 'a', 'c', 'd']);
    expect(b.index.get('c')).toBe(3);
    expect(b.total).toBe(5);
  });

  it('RANK() con empates totales: el mismo puesto para todos los empatados', () => {
    const b = makeBoard([row('a', 5), row('b', 5), row('c', 5), row('d', 3)]);
    expect(['a', 'b', 'c'].map((u) => betterCount(b, score(5), u) + 1)).toEqual([1, 1, 1]);
    expect(betterCount(b, score(3), 'd') + 1).toBe(4);
    // pero el lugar (para la página) sigue el orden por userId
    expect(['a', 'b', 'c'].map((u) => positionOf(b, score(5), u))).toEqual([1, 2, 3]);
  });

  it('byCountry filtra y queda guardado en el objeto', () => {
    const b = makeBoard([row('a', 5, 0, T0, 'CL'), row('b', 9, 0, T0, 'AR'), row('c', 1, 0, T0, 'CL')]);
    const cl = b.byCountry('CL');
    expect(cl.rows.map((r) => r.userId)).toEqual(['a', 'c']);
    expect(cl.index.get('c')).toBe(1);
    expect(b.byCountry('CL')).toBe(cl);
    expect(b.byCountry('PE').total).toBe(0);
  });

  it('withoutUsers saca al jugador y rehace el índice', () => {
    const b = makeBoard([row('a', 5), row('b', 4), row('c', 3)]);
    const w = withoutUsers(b, ['b']);
    expect(w.rows.map((r) => r.userId)).toEqual(['a', 'c']);
    expect(w.index.get('c')).toBe(1);
    expect(withoutUsers(b, ['zz'])).toBe(b);
  });
});

describe('betterCount / positionOf', () => {
  const b = makeBoard([row('a', 10), row('b', 8), row('me', 7), row('c', 6), row('d', 4)]);

  it('sin contar la fila vieja propia', () => {
    // mejoró de 7 a 9: lo superan solo a (no su propia fila de 7)
    expect(betterCount(b, score(9), 'me')).toBe(1);
    expect(positionOf(b, score(9), 'me')).toBe(2);
    // su fila vieja (7) salió de la ventana y ahora tiene 5: no se cuenta a sí mismo como mejor
    expect(betterCount(b, score(5), 'me')).toBe(3);
    expect(positionOf(b, score(5), 'me')).toBe(4);
  });

  it('si no estaba en la lista: el lugar donde entraría', () => {
    expect(betterCount(b, score(5), 'nuevo')).toBe(4);
    expect(positionOf(b, score(5), 'nuevo')).toBe(5);
    expect(positionOf(b, score(1), 'nuevo')).toBe(6);
  });

  it('empate total: el lugar depende del userId', () => {
    const t = makeBoard([row('b', 5), row('d', 5)]);
    expect(positionOf(t, score(5), 'a')).toBe(1);
    expect(positionOf(t, score(5), 'c')).toBe(2);
    expect(positionOf(t, score(5), 'e')).toBe(3);
    expect(betterCount(t, score(5), 'c')).toBe(0);
  });
});

describe('pageInfo / slicePage', () => {
  it('sin jugadores: 1 página vacía', () => {
    expect(pageInfo({ total: 0, cap: 100 })).toEqual({ page: 1, pageSize: 25, pages: 1, visibleTotal: 0 });
    expect(pageInfo({ total: 0, cap: 100, page: 5 }).page).toBe(1);
  });

  it('page mayor que pages: la última', () => {
    expect(pageInfo({ total: 4500, cap: LB_CAP.week, page: 999 })).toEqual({ page: 4, pageSize: 25, pages: 4, visibleTotal: 100 });
    expect(pageInfo({ total: 30, cap: 100, page: 3 }).page).toBe(2);
  });

  it('around=me: lugar 37 → página 2; fuera del tope → la última; sin lugar → la 1', () => {
    expect(pageInfo({ total: 4500, cap: 100, meIndex: 37 }).page).toBe(2);
    expect(pageInfo({ total: 4500, cap: 100, meIndex: 25 }).page).toBe(1);
    expect(pageInfo({ total: 4500, cap: 100, meIndex: 26 }).page).toBe(2);
    const out = pageInfo({ total: 4500, cap: 100, meIndex: 4500 });
    expect(out).toMatchObject({ page: 4, pages: 4, visibleTotal: 100 });
    expect(4500 <= out.visibleTotal).toBe(false); // inTop
    expect(pageInfo({ total: 4500, cap: 100, meIndex: null }).page).toBe(1);
    // page manda sobre around
    expect(pageInfo({ total: 4500, cap: 100, page: 1, meIndex: 80 }).page).toBe(1);
  });

  it('histórico: puesto 1.200 con tope 1.000 → página 40', () => {
    expect(pageInfo({ total: 5000, cap: LB_CAP.all, meIndex: 1200 })).toEqual({ page: 40, pageSize: 25, pages: 40, visibleTotal: 1000 });
  });

  it('sin tope (amigos): visibleTotal = total', () => {
    expect(pageInfo({ total: 130, meIndex: 130 })).toEqual({ page: 6, pageSize: 25, pages: 6, visibleTotal: 130 });
  });

  it('slicePage no pasa del tope; empates en el borde de página siguen el orden por userId', () => {
    const rows = Array.from({ length: 120 }, (_, i) => row(id(i), i < 20 ? 50 : 100 - i));
    // los 20 primeros empatan en todo (50): …quedan después de los de 100−i>50
    const b = makeBoard(rows);
    const p4 = slicePage(b.rows, pageInfo({ total: b.total, cap: 100, page: 4 }));
    expect(p4).toHaveLength(25);
    expect(p4.at(-1)).toBe(b.rows[99]);
    const tie = b.rows.filter((r) => r.killed === 50).map((r) => r.userId);
    expect(tie).toEqual([...tie].sort());
    // borde entre la página 1 y 2 dentro de un bloque de empatados
    const tied = makeBoard(Array.from({ length: 30 }, (_, i) => row(id(29 - i), 5)));
    const p1 = slicePage(tied.rows, pageInfo({ total: 30, cap: 100, page: 1 }));
    const p2 = slicePage(tied.rows, pageInfo({ total: 30, cap: 100, page: 2 }));
    expect(p1.at(-1)!.userId).toBe(id(24));
    expect(p2[0].userId).toBe(id(25));
  });
});
