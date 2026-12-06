import { describe, expect, it } from 'vitest';
import {
  DAY_ROW_RETENTION_DAYS,
  DAY_MS,
  PERIODS,
  WINDOW_DAYS,
  dayKey,
  dayRowsCutoffKey,
  nextDayStart,
  snapshotWindow,
  storedKey,
  storedKeysFor,
  windowKey,
  windowStart,
} from './periods';
import { type Score, compareScores, isBetter } from './ranking';

const d = (s: string) => new Date(s);

describe('filas guardadas', () => {
  const t = d('2026-11-12T15:04:05Z');
  it('solo escribe el día UTC y el histórico', () => {
    expect(storedKeysFor(t)).toEqual([
      { periodType: 'day', periodKey: '2026-11-12' },
      { periodType: 'all', periodKey: 'all' },
    ]);
  });

  it('usa UTC y no la hora local', () => {
    // 30-nov 23:30 en Chile (UTC−3) ya es 1-dic en UTC
    expect(storedKey('day', d('2026-11-30T23:30:00-03:00'))).toBe('2026-12-01');
    expect(storedKey('all', t)).toBe('all');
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

describe('retención de filas day', () => {
  const now = d('2027-12-10T03:00:00Z');
  const daysAgo = (n: number) => dayKey(new Date(now.getTime() - n * DAY_MS));

  it('sigue a la ventana más larga (365 + 1 días)', () => {
    expect(DAY_ROW_RETENTION_DAYS).toBe(WINDOW_DAYS.year + 1);
  });

  it('conserva el día de hace 366 días y permite borrar el de hace 367 (< estricto)', () => {
    const cutoff = dayRowsCutoffKey(now);
    expect(cutoff).toBe(daysAgo(366));
    expect(daysAgo(366) < cutoff).toBe(false);
    expect(daysAgo(367) < cutoff).toBe(true);
  });

  it('no borra nada que lean la ventana de 365 días ni la foto diaria', () => {
    for (const iso of ['2027-12-10T00:00:00Z', '2027-12-10T23:59:59.999Z', '2028-03-01T12:00:00Z']) {
      const t = d(iso);
      const cutoff = dayRowsCutoffKey(t);
      // ventana móvil: lee periodKey > dayKey(t − 365 días)
      expect(dayKey(new Date(t.getTime() - 364 * DAY_MS)) >= cutoff).toBe(true);
      // foto diaria: lee periodKey >= dayKey(hoy 00:00 − 365 días)
      const today = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
      expect(dayKey(new Date(today - 365 * DAY_MS)) > cutoff).toBe(true);
    }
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

describe('foto diaria (snapshotWindow)', () => {
  it('a las 00:00:00.000 y a las 23:59:59.999 UTC da los días completos que terminan ayer', () => {
    for (const iso of ['2026-12-06T00:00:00.000Z', '2026-12-06T23:59:59.999Z']) {
      const m = snapshotWindow('month', d(iso));
      expect(m.start.toISOString()).toBe('2026-11-06T00:00:00.000Z');
      expect(m.end.toISOString()).toBe('2026-12-06T00:00:00.000Z');
      expect(m.asOf).toBe('2026-12-05');
      const y = snapshotWindow('year', d(iso));
      expect(y.start.toISOString()).toBe('2025-12-06T00:00:00.000Z');
      expect(y.asOf).toBe('2026-12-05');
    }
  });

  it('no cambia windowStart (sigue móvil)', () => {
    expect(windowStart('month', d('2026-12-06T12:00:00Z'))!.toISOString()).toBe('2026-11-06T12:00:00.000Z');
  });
});
