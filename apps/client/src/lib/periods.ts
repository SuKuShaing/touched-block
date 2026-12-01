import type { Period } from '@/api/types';

/**
 * Días de cada ventana móvil, igual que la API: `week`, `month` y `year` son los últimos 7, 30 y
 * 365 días contados desde ahora (no la semana, el mes ni el año del calendario). Los nombres de
 * los períodos no cambian porque son los que entiende la API.
 */
export const PERIOD_DAYS: Record<Exclude<Period, 'all'>, number> = { week: 7, month: 30, year: 365 };

const DAY_MS = 86_400_000;

/** Comienzo (ms) de la ventana móvil que termina en `now`; 0 para el histórico. */
export function periodStart(period: Period, now = Date.now()): number {
  return period === 'all' ? 0 : now - PERIOD_DAYS[period] * DAY_MS;
}

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'week', label: '7 días' },
  { value: 'month', label: '30 días' },
  { value: 'year', label: '365 días' },
  { value: 'all', label: 'Histórico' },
];

/** Para frases como "No tienes partidas {…}." o "Sin puntaje {…}.". Con espacio duro entre el número y "días" para que "días" no quede solo en otra línea. */
export const PERIOD_EMPTY: Record<Period, string> = {
  week: 'en los últimos 7\u00a0días',
  month: 'en los últimos 30\u00a0días',
  year: 'en los últimos 365\u00a0días',
  all: 'todavía',
};
