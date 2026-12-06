import { describe, expect, it } from 'vitest';
import { pager, rankText, showAsOf } from './leaderboardPages';

describe('pager', () => {
  it('API vieja (sin page): sin controles ni fila fuera del tope', () => {
    const p = pager({ me: { rank: 4500 } });
    expect(p.show).toBe(false);
    expect(p.outOfTop).toBeNull();
    expect(pager(undefined).show).toBe(false);
  });

  it('una sola página: sin controles', () => {
    expect(pager({ page: 1, pages: 1, me: { rank: 3, inTop: true } }).show).toBe(false);
  });

  it('página del medio: Anterior y Siguiente', () => {
    expect(pager({ page: 2, pages: 4 })).toMatchObject({ show: true, page: 2, pages: 4, canPrev: true, canNext: true });
  });

  it('primera y última página', () => {
    expect(pager({ page: 1, pages: 4 })).toMatchObject({ canPrev: false, canNext: true });
    expect(pager({ page: 4, pages: 4 })).toMatchObject({ canPrev: true, canNext: false });
  });

  it('fuera del tope: "…" + puesto real solo en la última página', () => {
    expect(pager({ page: 4, pages: 4, me: { rank: 4500, inTop: false } }).outOfTop).toEqual({ rankText: '#4.500' });
    expect(pager({ page: 3, pages: 4, me: { rank: 4500, inTop: false } }).outOfTop).toBeNull();
    expect(pager({ page: 4, pages: 4, me: { rank: 80, inTop: true } }).outOfTop).toBeNull();
    expect(pager({ page: 4, pages: 4, me: null }).outOfTop).toBeNull();
  });

  it('fuera del tope con una sola página (pocos jugadores no pasa, pero no se esconde)', () => {
    expect(pager({ page: 1, pages: 1, me: { rank: 1200, inTop: false } }).outOfTop).toEqual({ rankText: '#1.200' });
  });

  it('reto diario: nunca se pagina', () => {
    expect(pager({ page: 2, pages: 4 }, true).show).toBe(false);
  });
});

describe('showAsOf', () => {
  it('decide por la presencia de asOf', () => {
    expect(showAsOf({ asOf: '2026-12-05' })).toBe(true);
    expect(showAsOf({})).toBe(false);
    expect(showAsOf(undefined)).toBe(false);
    expect(showAsOf({ asOf: '2026-12-05' }, true)).toBe(false);
  });
});

it('rankText usa separador de miles', () => {
  expect(rankText(7)).toBe('#7');
  expect(rankText(1000)).toBe('#1.000');
});
