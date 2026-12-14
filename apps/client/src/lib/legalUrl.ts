import { config } from '@/config';
import { getLang } from '@/i18n/lang';
import type { Lang } from '@/i18n/types';

/**
 * Dirección de una página legal de la landing en el idioma del juego (común a legal.ts y
 * legal.native.ts). Lleva `?lang=`: la landing tiene su propio tb_lang1 (otro origen) y, sin
 * él, la redirigiría según el idioma del navegador; con él lo toma como elección explícita.
 */
export type LegalPage = 'privacidad' | 'terminos';

const EN_PATH: Record<LegalPage, string> = { privacidad: 'en/privacy', terminos: 'en/terms' };

export function legalUrl(page: LegalPage, lang: Lang = getLang()): string {
  // Con barra final: así el servidor no responde primero con una redirección.
  const path = lang === 'en' ? EN_PATH[page] : page;
  return `${config.landingUrl}${path}/?lang=${lang}`;
}
