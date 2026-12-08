/** Idiomas del juego. El español es el original; el inglés se agregó el 8 dic 2026. */
export type Lang = 'es' | 'en';
export const LANGS: readonly Lang[] = ['es', 'en'];

/**
 * Forma que debe tener la traducción de un diccionario: las mismas claves que el español, con un
 * texto donde hay un texto y una función con los mismos parámetros donde hay una función. Si falta
 * una clave en inglés, `tsc` falla.
 */
export type Dict<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends (...args: infer A) => infer R
      ? (...args: A) => R
      : T[K] extends readonly (infer E)[]
        ? readonly (E extends string ? string : Dict<E>)[]
        : Dict<T[K]>;
};
