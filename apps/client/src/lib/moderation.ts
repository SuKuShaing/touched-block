import type { ReportReason } from '@/api/types';
import { tr } from '@/i18n';

/**
 * Reportar y bloquear jugadores (guía 1.2 de Apple). El menú no se ve por defecto: aparece al
 * pasar el mouse (botón "⋯") o con un toque sostenido sobre el nombre.
 */

/** Toque sostenido para abrir el menú de un jugador (también en la web táctil). */
export const LONG_PRESS_MS = 500;

/** Plazo en que se revisa un reporte (debe coincidir con la API y los términos). */
export const REPORT_REVIEW_HOURS = 24;

/** Largo máximo del texto opcional de un reporte (como la API). */
export const REPORT_DETAILS_MAX = 200;

const reason = (value: ReportReason): { value: ReportReason; readonly label: string } => ({
  value,
  // en el idioma actual cada vez que se lee (i18n: account.moderation.reasons)
  get label() {
    return tr().account.moderation.reasons[value];
  },
});

export const REPORT_REASONS: { value: ReportReason; readonly label: string }[] = [reason('offensive_name'), reason('impersonation'), reason('other')];

/**
 * La API todavía no tiene la ruta (404 de ruta desconocida, no "ese usuario no existe"): la web
 * se publica antes que la API. El menú normalmente ni se muestra (useApiFeatures), esto es por si acaso.
 */
export function moderationUnavailable(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const { status, code } = e as { status?: unknown; code?: unknown };
  // solo el 404 genérico de ruta desconocida (Nest: "not_found"; sin cuerpo: "http_404"); un 404 con
  // un código propio (user_not_found, report_not_found…) es un error real y se muestra tal cual
  return status === 404 && (code === 'not_found' || code === 'http_404');
}

/** "Disponible pronto." en el idioma actual. */
export const moderationSoon = () => tr().account.moderation.soon;

/** Recorta a `max` caracteres reales (como @MaxLength de la API) sin partir emojis. */
export function truncateChars(s: string, max: number): string {
  if (s.length <= max) return s;
  return Array.from(s).slice(0, Math.max(0, max)).join('');
}
