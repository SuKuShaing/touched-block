/** Datos de idioma/región del dispositivo que el motor JS no siempre trae (Hermes no tiene Intl.DisplayNames ni Intl.Locale). */
export interface DeviceLocale {
  /** Idiomas preferidos del dispositivo o del navegador ("es-CL", "en-US"…), en orden. Deciden el idioma del juego si el jugador no eligió uno (`i18n/lang.ts`). */
  languages(): string[];
  /** Regiones del dispositivo en orden de preferencia ("CL", …), sin validar. En la web, vacío: se usan navigator.languages e Intl. */
  regions(): string[];
  /** Nombre de un país ISO-2 en el idioma pedido cuando Intl.DisplayNames no existe; null si no hay respaldo. */
  countryNameFallback(code: string, lang?: 'es' | 'en'): string | null;
}
