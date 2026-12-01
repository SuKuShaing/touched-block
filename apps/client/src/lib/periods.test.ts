import { describe, expect, it } from 'vitest';
import { PERIOD_EMPTY, PERIODS, periodStart } from './periods';

describe('ventanas móviles (igual que la API)', () => {
  const now = Date.parse('2026-12-01T00:05:00Z'); // 1 de diciembre: el "mes" no parte vacío

  it('últimos 7, 30 y 365 días contados desde ahora', () => {
    expect(new Date(periodStart('week', now)).toISOString()).toBe('2026-11-24T00:05:00.000Z');
    expect(new Date(periodStart('month', now)).toISOString()).toBe('2026-11-01T00:05:00.000Z');
    expect(new Date(periodStart('year', now)).toISOString()).toBe('2025-12-01T00:05:00.000Z');
    expect(periodStart('all', now)).toBe(0);
  });

  it('una partida de hace 8 días sale de la semana pero queda en el mes', () => {
    const d = now - 8 * 86_400_000;
    expect(d >= periodStart('week', now)).toBe(false);
    expect(d >= periodStart('month', now)).toBe(true);
  });

  it('etiquetas cortas para las pestañas', () => {
    expect(PERIODS.map((p) => p.label)).toEqual(['7 días', '30 días', '365 días', 'Histórico']);
  });

  it('frases con espacio duro antes de «días» (no queda sola en otra línea)', () => {
    expect(PERIOD_EMPTY.week).toBe('en los últimos 7\u00a0días');
    expect(PERIOD_EMPTY.month).toBe('en los últimos 30\u00a0días');
    expect(PERIOD_EMPTY.year).toBe('en los últimos 365\u00a0días');
  });
});
