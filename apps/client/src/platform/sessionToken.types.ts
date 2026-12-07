/**
 * Dónde vive el refresh token de la sesión. Síncrono como `Storage` (la sesión lo lee al cargar
 * el módulo). Nunca lanza: si falla, devuelve null o no guarda.
 */
export interface SessionToken {
  get(): string | null;
  set(value: string): void;
  remove(): void;
}
