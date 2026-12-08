import type { Dict } from '../types';

// Textos compartidos por varias pantallas. Español original (no se reescribe); inglés con las mismas claves.
export const es = {
  /** Nombre de cada idioma en su propio idioma (el selector del Perfil los muestra así en los dos idiomas). */
  langName: { es: 'Español', en: 'English' },
  langLabel: 'Idioma',
  /** Fecha corta de una partida (lib/format.ts): "08/12 00:48" (día/mes). */
  shortDate: (day: string, month: string, mon: number, time: string) => `${day}/${month} ${time}`,
};

export const en: Dict<typeof es> = {
  langName: { es: 'Español', en: 'English' },
  langLabel: 'Language',
  // "Dec 8 00:48": en inglés dd/mm se leería al revés (mm/dd)
  shortDate: (day, _month, mon, time) =>
    `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][mon]} ${Number(day)} ${time}`,
};
