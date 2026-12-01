import { describe, expect, it } from 'vitest';
import { PERIODS, WINDOW_DAYS, isoWeekKey, nextDayStart, storedKey, storedKeysFor, windowKey, windowStart } from './periods';
import { type Score, compareScores, isBetter } from './ranking';

const d = (s: string) => new Date(s);

describe('semanas ISO (UTC)', () => {
  it.each([
    ['2026-01-01T12:00:00Z', '2026-W01'], // jueves
    ['2025-12-29T00:00:00Z', '2026-W01'], // lunes de la semana 1 de 2026
    ['2025-12-28T23:59:59Z', '2025-W52'], // domingo anterior
    ['2027-01-01T00:00:00Z', '2026-W53'], // 2026 tiene 53 semanas
    ['2024-12-30T08:00:00Z', '2025-W01'],
    ['2021-01-03T00:00:00Z', '2020-W53'],
    ['2026-11-09T00:00:00Z', '2026-W46'],
    ['2026-11-08T23:59:59Z', '2026-W45'],
  ])('%s → %s', (iso, key) => {
    expect(isoWeekKey(d(iso))).toBe(key);
  });

  it('usa UTC y no la hora local', () => {
    // 30-nov 23:30 en Chile (UTC−3) ya es diciembre en UTC
    const t = d('2026-11-30T23:30:00-03:00');
    expect(storedKey('month', t)).toBe('2026-12');
    expect(storedKey('day', t)).toBe('2026-12-01');
    expect(storedKey('year', d('2026-12-31T22:00:00-03:00'))).toBe('2027');
  });
});

describe('filas guardadas', () => {
  const t = d('2026-11-12T15:04:05Z'); // jueves
  it('genera las 5 claves (día, semana/mes/año de calendario e histórico)', () => {
    expect(storedKeysFor(t)).toEqual([
      { periodType: 'day', periodKey: '2026-11-12' },
      { periodType: 'week', periodKey: '2026-W46' },
      { periodType: 'month', periodKey: '2026-11' },
      { periodType: 'year', periodKey: '2026' },
      { periodType: 'all', periodKey: 'all' },
    ]);
  });

  it('las claves caben en la columna (varchar 10)', () => {
    for (const { periodKey } of storedKeysFor(d('2099-12-31T23:59:59Z'))) expect(periodKey.length).toBeLessThanOrEqual(10);
  });

  it('día siguiente a las 00:00 UTC', () => {
    expect(nextDayStart(t).toISOString()).toBe('2026-11-13T00:00:00.000Z');
    expect(nextDayStart(d('2026-12-31T00:00:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(nextDayStart(d('2026-12-31T23:59:59.999Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('ventanas móviles', () => {
  it('semana, mes y año son los últimos 7, 30 y 365 días contados desde ahora', () => {
    const now = d('2026-12-01T00:05:00Z'); // 1 de diciembre: el "mes" ya no parte vacío
    expect(windowStart('week', now)?.toISOString()).toBe('2026-11-24T00:05:00.000Z');
    expect(windowStart('month', now)?.toISOString()).toBe('2026-11-01T00:05:00.000Z');
    expect(windowStart('year', now)?.toISOString()).toBe('2025-12-01T00:05:00.000Z');
    expect(windowStart('all', now)).toBeNull();
  });

  it('cruza fin de año y años bisiestos sin calendario (365 × 24 h exactas)', () => {
    const now = d('2028-03-01T12:00:00Z'); // 2028 es bisiesto
    expect(windowStart('year', now)?.toISOString()).toBe('2027-03-02T12:00:00.000Z');
    expect(windowStart('week', d('2027-01-02T08:00:00Z'))?.toISOString()).toBe('2026-12-26T08:00:00.000Z');
  });

  it('claves de las respuestas', () => {
    expect(PERIODS.map(windowKey)).toEqual(['7d', '30d', '365d', 'all']);
    expect(WINDOW_DAYS).toEqual({ week: 7, month: 30, year: 365 });
  });
});

describe('orden del ranking', () => {
  const s = (killed: number, missed: number, at: string): Score => ({ killed, missed, achievedAt: d(at) });

  it('más destruidos, luego menos escapados, luego el que lo logró antes', () => {
    const a = s(10, 3, '2026-11-10T00:00:00Z');
    const b = s(10, 1, '2026-11-11T00:00:00Z');
    const c = s(12, 9, '2026-11-12T00:00:00Z');
    const e = s(10, 1, '2026-11-09T00:00:00Z');
    expect([a, b, c, e].sort(compareScores)).toEqual([c, e, b, a]);
    expect(isBetter(c, a)).toBe(true);
    expect(isBetter(b, e)).toBe(false);
    expect(compareScores(a, a)).toBe(0);
  });
});
