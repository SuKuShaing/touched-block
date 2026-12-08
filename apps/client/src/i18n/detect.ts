import type { Lang } from './types';

/** `'es'`/`'en'` si el valor guardado es válido; si no, null. */
export function parseLang(v: unknown): Lang | null {
  return v === 'es' || v === 'en' ? v : null;
}

/**
 * Idioma a partir de las preferencias del dispositivo o del navegador ("es-CL", "en-US", "fr"…), en
 * orden: el primero que sea español o inglés; si hay idiomas pero ninguno de esos dos, inglés; sin
 * ningún dato, null (quien llama decide; el juego cae al español, su idioma original).
 */
export function langFromTags(tags: readonly (string | null | undefined)[]): Lang | null {
  let any = false;
  for (const t of tags) {
    if (typeof t !== 'string' || !t.trim()) continue;
    any = true;
    const code = t.trim().toLowerCase().split(/[-_]/)[0];
    if (code === 'es') return 'es';
    if (code === 'en') return 'en';
  }
  return any ? 'en' : null;
}

/** Idioma al arrancar: el elegido por el jugador (`tb_lang1`) o el del dispositivo; si no hay nada, español. */
export function pickLang(stored: string | null, deviceTags: readonly (string | null | undefined)[]): Lang {
  return parseLang(stored) ?? langFromTags(deviceTags) ?? 'es';
}
