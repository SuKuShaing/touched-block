import { type Lang, getLang } from '@/i18n';
import { deviceLocale } from '@/platform/locale';

/** Códigos ISO 3166-1 alfa-2 (los mismos que acepta la API: apps/api/src/common/countries.ts). */
const CODES =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ ' +
  'UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW';

export const COUNTRY_CODES: readonly string[] = CODES.split(' ');
const VALID = new Set(COUNTRY_CODES);

export const isCountry = (c: unknown): c is string => typeof c === 'string' && VALID.has(c.toUpperCase());

// un Intl.DisplayNames por idioma (null = no existe en este motor JS)
const names: Partial<Record<Lang, { of(code: string): string | undefined } | null>> = {};

/**
 * Nombre del país en el idioma del juego ("CL" → "Chile"). Si Intl.DisplayNames no existe (Hermes,
 * en la app), la tabla de respaldo de la plataforma; si tampoco, el código.
 */
export function countryName(code: string | null | undefined, lang: Lang = getLang()): string {
  if (!code) return '';
  if (names[lang] === undefined) {
    try {
      names[lang] = new Intl.DisplayNames([lang], { type: 'region' });
    } catch {
      names[lang] = null;
    }
  }
  try {
    const n = names[lang]?.of(code);
    if (n) return n;
  } catch {
    // Intl.DisplayNames parcial: sigue con la tabla de respaldo
  }
  try {
    return deviceLocale.countryNameFallback(code, lang) ?? code;
  } catch {
    return code;
  }
}

/** Bandera emoji a partir del código ISO-2 (indicadores regionales). */
export function flag(code: string | null | undefined): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return '';
  const up = code.toUpperCase();
  return String.fromCodePoint(0x1f1e6 + up.charCodeAt(0) - 65, 0x1f1e6 + up.charCodeAt(1) - 65);
}

/** Países ordenados por su nombre en el idioma del juego. */
export function sortedCountries(lang: Lang = getLang()): { code: string; name: string }[] {
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, lang) })).sort((a, b) => a.name.localeCompare(b.name, lang));
}

/**
 * Región del navegador ("es-CL" → "CL") si es un código ISO válido; si no, null. En la app,
 * primero la región del dispositivo (expo-localization).
 */
export function browserCountry(): string | null {
  try {
    for (const r of deviceLocale.regions()) if (isCountry(r)) return r.toUpperCase();
  } catch {}
  try {
    const langs: string[] = [];
    if (typeof navigator !== 'undefined') {
      if (Array.isArray(navigator.languages)) langs.push(...navigator.languages);
      if (navigator.language) langs.push(navigator.language);
    }
    try {
      langs.push(Intl.DateTimeFormat().resolvedOptions().locale);
    } catch {}
    for (const l of langs) {
      let region: string | undefined;
      try {
        region = new Intl.Locale(l).region;
      } catch {
        // sin Intl.Locale (Hermes): desde la primera subetiqueta de una letra empiezan las
        // extensiones (-u-…, -t-…, -x-…), que no son la región ("en-u-ca-gregory" no es Canadá)
        const base = l.split(/[-_][0-9A-Za-z](?=[-_]|$)/)[0];
        region = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(base)?.[1];
      }
      if (region && isCountry(region)) return region.toUpperCase();
    }
  } catch {}
  return null;
}
