/**
 * Períodos de ranking e historial. Desde el 1 dic 2026 `week`, `month` y `year` son **ventanas
 * móviles** (los últimos 7, 30 y 365 días contados desde ahora, a la hora exacta) y ya no
 * períodos de calendario; los nombres se mantienen porque los usan los clientes ya instalados.
 * `all` es el histórico. Todo se calcula en UTC.
 */
export type Period = 'week' | 'month' | 'year' | 'all';
export const PERIODS: readonly Period[] = ['week', 'month', 'year', 'all'];

/** Períodos con ventana móvil. */
export type WindowPeriod = Exclude<Period, 'all'>;
export const WINDOW_PERIODS: readonly WindowPeriod[] = ['week', 'month', 'year'];

/** Largo de cada ventana, en días. */
export const WINDOW_DAYS: Record<WindowPeriod, number> = { week: 7, month: 30, year: 365 };

export const DAY_MS = 86_400_000;

/**
 * Filas guardadas en BestScore: `day` (el mejor de cada día UTC, con el que se arman las
 * ventanas móviles), `all`, y `week`/`month`/`year` de calendario, que ya no se leen y se siguen
 * escribiendo solo para poder volver a una versión anterior de la API sin perder récords.
 */
export type StoredPeriod = 'day' | Period;
export const STORED_PERIODS: readonly StoredPeriod[] = ['day', 'week', 'month', 'year', 'all'];

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Semana ISO 8601 (lunes a domingo, la semana 1 contiene el primer jueves): "2026-W45". */
export function isoWeekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7; // lunes = 1 … domingo = 7
  t.setUTCDate(t.getUTCDate() + 4 - day); // jueves de esta semana
  const year = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7);
  return `${year}-W${pad(week)}`;
}

/** Día UTC de `d`: "2026-12-01". */
export const dayKey = (d: Date): string => d.toISOString().slice(0, 10);

/** Comienzo (00:00 UTC) del día siguiente al de `d`. */
export const nextDayStart = (d: Date): Date => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));

/** Clave guardada de `d` en cada tipo de fila: "2026-12-01", "2026-W45", "2026-11", "2026" o "all". */
export function storedKey(period: StoredPeriod, d: Date): string {
  switch (period) {
    case 'day':
      return dayKey(d);
    case 'week':
      return isoWeekKey(d);
    case 'month':
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    case 'year':
      return String(d.getUTCFullYear());
    case 'all':
      return 'all';
  }
}

/** Las 5 filas (día, semana, mes y año de calendario, histórico) en que cuenta un puntaje logrado en `d`. */
export function storedKeysFor(d: Date): { periodType: StoredPeriod; periodKey: string }[] {
  return STORED_PERIODS.map((p) => ({ periodType: p, periodKey: storedKey(p, d) }));
}

/** Comienzo (inclusive) de la ventana móvil que termina en `now`; null para `all`. */
export function windowStart(period: Period, now: Date): Date | null {
  return period === 'all' ? null : new Date(now.getTime() - WINDOW_DAYS[period] * DAY_MS);
}

/** `periodKey` de las respuestas: "7d", "30d", "365d" o "all". */
export const windowKey = (period: Period): string => (period === 'all' ? 'all' : `${WINDOW_DAYS[period]}d`);
