import type { DeviceLocale } from './locale.types';

// En la web basta con navigator.languages e Intl (ver src/lib/countries.ts): no hay datos extra.
export const deviceLocale: DeviceLocale = {
  languages() {
    const out: string[] = [];
    try {
      if (typeof navigator !== 'undefined') {
        if (Array.isArray(navigator.languages)) out.push(...navigator.languages);
        if (navigator.language) out.push(navigator.language);
      }
    } catch {}
    return out;
  },
  regions: () => [],
  countryNameFallback: () => null,
};
