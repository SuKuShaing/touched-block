import { useSyncExternalStore } from 'react';
import { deviceLocale } from '@/platform/locale';
import { storage } from '@/platform/storage';
import { parseLang, pickLang } from './detect';
import type { Lang } from './types';

/**
 * Idioma elegido por el jugador en el Perfil. Solo se guarda cuando lo elige: mientras no lo haga,
 * se sigue el idioma del dispositivo (navigator.languages en la web, expo-localization en la app).
 */
export const LANG_KEY = 'tb_lang1';

function deviceTags(): string[] {
  try {
    return deviceLocale.languages();
  } catch {
    return [];
  }
}

function readStored(): string | null {
  try {
    return storage.get(LANG_KEY);
  } catch {
    return null;
  }
}

let current: Lang | null = null;
const listeners = new Set<() => void>();

function syncDocument(lang: Lang) {
  try {
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = lang;
  } catch {}
}

/** Idioma actual (se decide una vez y queda en memoria). */
export function getLang(): Lang {
  if (!current) {
    current = pickLang(readStored(), deviceTags());
    syncDocument(current);
  }
  return current;
}

/** El jugador elige un idioma: se guarda y toda la interfaz se vuelve a dibujar en ese idioma. */
export function setLang(lang: Lang): void {
  if (!parseLang(lang)) return;
  try {
    storage.set(LANG_KEY, lang);
  } catch {}
  if (current === lang) return;
  current = lang;
  syncDocument(lang);
  listeners.forEach((l) => {
    try {
      l();
    } catch {}
  });
}

export function subscribeLang(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Hook: idioma actual; el componente se vuelve a dibujar al cambiarlo. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLang, getLang);
}

/** Solo para tests: olvida el idioma en memoria (se vuelve a decidir en la próxima lectura). */
export function resetLangForTests(lang: Lang | null = null): void {
  current = lang;
}
