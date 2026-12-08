import { getLang, useLang } from './lang';
import type { Dict, Lang } from './types';
import * as account from './strings/account';
import * as common from './strings/common';
import * as cosmetics from './strings/cosmetics';
import * as daily from './strings/daily';
import * as game from './strings/game';
import * as onboarding from './strings/onboarding';
import * as share from './strings/share';

/**
 * Textos visibles del juego en español e inglés. Cada área vive en `strings/<área>.ts` con `es` (el
 * original) y `en` (tipado con `Dict<typeof es>`: si falta una clave, `tsc` falla). Uso:
 *   - en componentes: `const t = useT(); <Text>{t.game.play}</Text>` (se vuelve a dibujar al cambiar el idioma);
 *   - fuera de React (lib/, textos para compartir…): `tr().share.x` con el idioma actual.
 */
const ES = {
  common: common.es,
  game: game.es,
  daily: daily.es,
  onboarding: onboarding.es,
  cosmetics: cosmetics.es,
  account: account.es,
  share: share.es,
};

export type Strings = Dict<typeof ES>;

const EN: Strings = {
  common: common.en,
  game: game.en,
  daily: daily.en,
  onboarding: onboarding.en,
  cosmetics: cosmetics.en,
  account: account.en,
  share: share.en,
};

export const DICTS: Record<Lang, Strings> = { es: ES, en: EN };

/** Textos del idioma actual (fuera de React). */
export function tr(): Strings {
  return DICTS[getLang()];
}

/** Hook: textos del idioma actual; el componente se vuelve a dibujar al cambiar el idioma. */
export function useT(): Strings {
  return DICTS[useLang()];
}

/** Etiqueta BCP 47 para Intl / toLocale*: 'es' o 'en'. */
export function intlLocale(lang: Lang = getLang()): string {
  return lang;
}

/** Número con separador de miles del idioma (es: 4.500 · en: 4,500). Sin Intl, el número tal cual. */
export function fmtInt(n: number, lang: Lang = getLang()): string {
  const v = Math.round(n);
  const s = String(Math.abs(v));
  const sep = lang === 'es' ? '.' : ',';
  // a mano y no con Intl: Hermes y los navegadores no siempre agrupan igual (es-ES no agrupa 4 cifras)
  const out = s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return v < 0 ? '-' + out : out;
}

export { getLang, setLang, subscribeLang, useLang, LANG_KEY } from './lang';
export type { Lang } from './types';
export { LANGS } from './types';
