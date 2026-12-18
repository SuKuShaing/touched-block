// Títulos de las capturas. [corchetes] = va dentro de un bloque como los del juego; | = salto de línea.
// Orden del arreglo = orden en la tienda. `color` es uno de COLORS del motor.
export const CAPTURAS = [
  { archivo: '01', base: '1-numeros', color: '#0091ff', es: ['un-4-se-toca-4-veces', 'Un [4] se toca|4 veces'], en: ['a-4-takes-4-taps', 'A [4] takes|4 taps'] },
  { archivo: '02', base: '2-calculo', color: '#6e56cf', es: ['calculo-contra-el-reloj', 'Cálculo mental|contra el [reloj]'], en: ['math-against-the-clock', 'Mental math|against the [clock]'] },
  { archivo: '03', base: '3-trampas', color: '#d93a40', trampa: true, es: ['numero-rojo-trampa', '¿Número [rojo]?|¡Es una trampa!'], en: ['red-number-trap', 'A [red] number?|It’s a trap!'] },
  { archivo: '04', base: '4-combos', color: '#d6409f', es: ['combos-y-segundos', 'Arma [combos]|y gana segundos'], en: ['combos-and-seconds', 'Build [combos],|gain seconds'] },
  { archivo: '05', base: 'inicio', color: '#c2500a', es: ['reto-del-dia', 'Cada día,|un [reto] distinto'], en: ['daily-challenge', 'A different|[challenge] every day'] },
  { archivo: '06', base: 'rankings', color: '#1f7d51', es: ['rankings', 'Compite en tu país|y en el [mundo]'], en: ['rankings', 'Compete nationwide|and [worldwide]'] },
  { archivo: '07', base: 'coleccion', color: '#8e4ec6', es: ['insignias', 'Gana [insignias],|de Papel a Diamante'], en: ['badges', 'Earn [badges],|Paper to Diamond'] },
  { archivo: '08', base: '8-premios', color: '#0c7c70', es: ['fondos-y-efectos', 'Desbloquea [fondos]|y efectos'], en: ['backgrounds-and-effects', 'Unlock [backgrounds]|and effects'] },
];

export const GRAFICO = {
  es: { archivo: 'grafico-funciones-es', frase: 'Toca cada bloque tantas veces|como su resultado' },
  en: { archivo: 'feature-graphic-en', frase: 'Tap each block as many times|as its result' },
};
