import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { langFromTags, parseLang, pickLang } from './detect';
import { DICTS, fmtInt, tr } from './index';
import { getLang, LANG_KEY, resetLangForTests, setLang, subscribeLang } from './lang';

describe('detección del idioma', () => {
  it('español con cualquier es-*; inglés con otro idioma', () => {
    expect(langFromTags(['es-CL'])).toBe('es');
    expect(langFromTags(['es'])).toBe('es');
    expect(langFromTags(['ES_419'])).toBe('es');
    expect(langFromTags(['en-US'])).toBe('en');
    expect(langFromTags(['fr-FR'])).toBe('en');
    expect(langFromTags(['pt-BR', 'de'])).toBe('en');
  });

  it('toma el primero que sea español o inglés', () => {
    expect(langFromTags(['fr-FR', 'es-ES'])).toBe('es');
    expect(langFromTags(['en-GB', 'es-ES'])).toBe('en');
  });

  it('sin datos: null (y pickLang cae al español)', () => {
    expect(langFromTags([])).toBeNull();
    expect(langFromTags(['', null, undefined])).toBeNull();
    expect(pickLang(null, [])).toBe('es');
  });

  it('lo elegido por el jugador manda sobre el dispositivo; un valor guardado inválido se ignora', () => {
    expect(pickLang('en', ['es-CL'])).toBe('en');
    expect(pickLang('es', ['en-US'])).toBe('es');
    expect(pickLang('fr', ['en-US'])).toBe('en');
    expect(pickLang('{"x":1}', ['es-MX'])).toBe('es');
    expect(parseLang('EN')).toBeNull();
  });
});

describe('idioma guardado (tb_lang1)', () => {
  const mem = new Map<string, string>();
  beforeEach(() => {
    mem.clear();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
        setItem: (k: string, v: string) => void mem.set(k, String(v)),
        removeItem: (k: string) => void mem.delete(k),
      },
    });
    resetLangForTests();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetLangForTests();
  });

  it('sin elección sigue al navegador y no guarda nada', () => {
    vi.stubGlobal('navigator', { languages: ['en-US', 'en'], language: 'en-US' });
    expect(getLang()).toBe('en');
    expect(mem.has(LANG_KEY)).toBe(false);
  });

  it('setLang guarda, cambia al instante y avisa', () => {
    vi.stubGlobal('navigator', { languages: ['es-CL'], language: 'es-CL' });
    expect(getLang()).toBe('es');
    const fn = vi.fn();
    const off = subscribeLang(fn);
    setLang('en');
    expect(getLang()).toBe('en');
    expect(mem.get(LANG_KEY)).toBe('en');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(tr()).toBe(DICTS.en);
    off();
    // al volver a abrir, se respeta lo elegido aunque el navegador esté en español
    resetLangForTests();
    expect(getLang()).toBe('en');
  });

  it('almacenamiento que falla: no rompe y usa el idioma del dispositivo', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('bloqueado');
        },
        setItem: () => {
          throw new Error('bloqueado');
        },
      },
    });
    vi.stubGlobal('navigator', { languages: ['de-DE'] });
    expect(getLang()).toBe('en');
    expect(() => setLang('es')).not.toThrow();
    expect(getLang()).toBe('es');
  });
});

/** Recorre un diccionario y devuelve "ruta: tipo" de cada hoja (texto, función o lista). */
function shape(o: unknown, path = ''): string[] {
  if (typeof o === 'string') return [`${path}: string`];
  // sin comparar la aridad: una traducción puede no usar todos los parámetros (tsc ya exige la misma firma)
  if (typeof o === 'function') return [`${path}: function`];
  if (Array.isArray(o)) return [`${path}: array[${o.length}]`, ...o.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  if (o && typeof o === 'object') return Object.keys(o).sort().flatMap((k) => shape((o as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  return [`${path}: ${typeof o}`];
}

describe('diccionarios', () => {
  it('español e inglés tienen exactamente las mismas claves, tipos y largos de listas', () => {
    expect(shape(DICTS.en)).toEqual(shape(DICTS.es));
  });

  it('ningún texto vacío', () => {
    const empty = (o: unknown, p: string): string[] =>
      typeof o === 'string'
        ? o.trim() ? [] : [p]
        : o && typeof o === 'object'
          ? Object.entries(o).flatMap(([k, v]) => empty(v, `${p}.${k}`))
          : [];
    expect(empty(DICTS.es, 'es')).toEqual([]);
    expect(empty(DICTS.en, 'en')).toEqual([]);
  });

  it('el nombre de cada idioma va en su propio idioma, igual en los dos diccionarios', () => {
    expect(DICTS.es.common.langName).toEqual({ es: 'Español', en: 'English' });
    expect(DICTS.en.common.langName).toEqual({ es: 'Español', en: 'English' });
  });
});

describe('fmtInt', () => {
  it('separador de miles según el idioma', () => {
    expect(fmtInt(4500, 'es')).toBe('4.500');
    expect(fmtInt(4500, 'en')).toBe('4,500');
    expect(fmtInt(999, 'en')).toBe('999');
    expect(fmtInt(1234567, 'es')).toBe('1.234.567');
    expect(fmtInt(-1650, 'es')).toBe('-1.650');
  });
});

describe('fmtDate (lib/format.ts)', () => {
  it('dd/mm en español; mes abreviado en inglés', async () => {
    const { fmtDate } = await import('@/lib/format');
    const ms = new Date(2026, 11, 8, 0, 48).getTime();
    expect(fmtDate(ms)).toBe('08/12 00:48');
    resetLangForTests('en');
    expect(fmtDate(ms)).toBe('Dec 8 00:48');
  });
});
