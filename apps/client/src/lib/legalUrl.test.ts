import { afterEach, describe, expect, it } from 'vitest';
import { resetLangForTests } from '@/i18n/lang';
import { legalUrl } from './legalUrl';

describe('legalUrl', () => {
  afterEach(() => resetLangForTests());

  it('en español abre las páginas en español', () => {
    expect(legalUrl('privacidad', 'es')).toBe('https://touchedblock.app/privacidad/?lang=es');
    expect(legalUrl('terminos', 'es')).toBe('https://touchedblock.app/terminos/?lang=es');
  });

  it('en inglés abre las páginas en inglés', () => {
    expect(legalUrl('privacidad', 'en')).toBe('https://touchedblock.app/en/privacy/?lang=en');
    expect(legalUrl('terminos', 'en')).toBe('https://touchedblock.app/en/terms/?lang=en');
  });

  it('sin idioma explícito usa el del juego', () => {
    resetLangForTests('en');
    expect(legalUrl('privacidad')).toBe('https://touchedblock.app/en/privacy/?lang=en');
    resetLangForTests('es');
    expect(legalUrl('terminos')).toBe('https://touchedblock.app/terminos/?lang=es');
  });
});
