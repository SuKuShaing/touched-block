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
 * Filas que se escriben en BestScore: `day` (el mejor de cada día UTC, con el que se arman las
 * ventanas móviles) y `all` (el histórico). Las filas `week`/`month`/`year` de calendario ya no
 * se escriben ni se leen (el enum PeriodType las conserva para no hacer una migración
 * destructiva).
 */
export type StoredPeriod = 'day' | 'all';
export const STORED_PERIODS: readonly StoredPeriod[] = ['day', 'all'];

/** Día UTC de `d`: "2026-12-01". */
export const dayKey = (d: Date): string => d.toISOString().slice(0, 10);

/** Comienzo (00:00 UTC) del día siguiente al de `d`. */
export const nextDayStart = (d: Date): Date => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));

/** Clave guardada de `d` en cada tipo de fila: "2026-12-01" o "all". */
export const storedKey = (period: StoredPeriod, d: Date): string => (period === 'day' ? dayKey(d) : 'all');

/** Las 2 filas (día UTC e histórico) en que cuenta un puntaje logrado en `d`. */
export function storedKeysFor(d: Date): { periodType: StoredPeriod; periodKey: string }[] {
  return STORED_PERIODS.map((p) => ({ periodType: p, periodKey: storedKey(p, d) }));
}

/**
 * Días que se conservan las filas `day` de BestScore (la limpieza borra las más viejas). Sigue a
 * la ventana más larga: la móvil de 365 días lee desde `dayKey(now − 364 días)` y la foto diaria
 * (corte 00:00 UTC) desde `dayKey(hoy 00:00 − 365 días)`; conservar desde `dayKey(now − 366 días)`
 * deja 2 días y 1 día de margen, respectivamente.
 */
export const DAY_ROW_RETENTION_DAYS = WINDOW_DAYS.year + 1;

/**
 * Corte de la limpieza de filas `day`: se pueden borrar las de `periodKey` estrictamente menor que
 * este día (comparar el texto "AAAA-MM-DD" equivale a comparar fechas).
 */
export function dayRowsCutoffKey(now: Date): string {
  return dayKey(new Date(now.getTime() - DAY_ROW_RETENTION_DAYS * DAY_MS));
}

/** Comienzo (inclusive) de la ventana móvil que termina en `now`; null para `all`. */
export function windowStart(period: Period, now: Date): Date | null {
  return period === 'all' ? null : new Date(now.getTime() - WINDOW_DAYS[period] * DAY_MS);
}

/** `periodKey` de las respuestas: "7d", "30d", "365d" o "all". */
export const windowKey = (period: Period): string => (period === 'all' ? 'all' : `${WINDOW_DAYS[period]}d`);

/** Períodos con foto diaria (rankings mundial y de país de 30 y 365 días). */
export type SnapshotPeriod = 'month' | 'year';

/**
 * Ventana de la foto diaria de `period` (rankings mundial y de país de 30 y 365 días): los N días
 * UTC completos que terminan ayer, `[hoy 00:00 − N días, hoy 00:00)`. `asOf` es el último día que
 * incluye ("AAAA-MM-DD"). Es distinta de windowStart, que sigue siendo móvil (la usan el
 * historial, windowBest e improvedWindows).
 */
export function snapshotWindow(period: SnapshotPeriod, now: Date): { start: Date; end: Date; asOf: string } {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end.getTime() - WINDOW_DAYS[period] * DAY_MS);
  return { start, end, asOf: dayKey(new Date(end.getTime() - DAY_MS)) };
}
