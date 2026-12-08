import type { Period } from '@/api/types';
import { tr } from '@/i18n';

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

const period = (value: Period): { value: Period; readonly label: string } => ({
  value,
  // en el idioma actual cada vez que se lee (i18n: textos de account.periods)
  get label() {
    return tr().account.periods.label[value];
  },
});

export const PERIODS: { value: Period; readonly label: string }[] = [period('week'), period('month'), period('year'), period('all')];

/**
 * Para frases como "No tienes partidas {…}." o "Sin puntaje {…}.". Con espacio duro entre el número y "días" para que "días" no quede solo en otra línea.
 * Cada lectura devuelve el texto en el idioma actual.
 */
export const PERIOD_EMPTY: Readonly<Record<Period, string>> = {
  get week() {
    return tr().account.periods.empty.week;
  },
  get month() {
    return tr().account.periods.empty.month;
  },
  get year() {
    return tr().account.periods.empty.year;
  },
  get all() {
    return tr().account.periods.empty.all;
  },
};
