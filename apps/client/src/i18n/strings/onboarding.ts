import type { Dict } from '../types';

// Textos del área "onboarding" (tutoriales básico y avanzado, /como-jugar). Español original (no se
// reescribe); inglés con las mismas claves.

/**
 * Trozo de texto de una slide: texto normal, en negrita ({ b }) o con el color de las trampas rojas
 * ({ red }). Las slides se escriben como listas de trozos para que los dos idiomas tengan la misma forma.
 */
export type Seg = string | { b: string } | { red: string };

/** Números que usan los textos de las slides: salen de las constantes del motor (nunca a mano). */
export interface SlideNums {
  /** Segundos al empezar (START_TIME). */
  start: number;
  /** Número de ejemplo que se completa y lo que suma (gainFor). */
  gainN: number;
  gain: number;
  /** Número de ejemplo que se escapa y lo que resta al comienzo (escapePenaltyFor). */
  escN: number;
  escPenalty: number;
  /** Multiplicadores del castigo por escape en cada etapa (MISS_MULT_*_STAGE). */
  missNum: number;
  missAdd: number;
  missMul: number;
  /** Vidas al empezar (BASE_LIVES). */
  lives: number;
  /** Segundos que quita una trampa (BOMB_PENALTY). */
  bomb: number;
  /** Racha que hace aparecer el corazón (HEART_COMBO) y cuánto dura (HEART_LIFE). */
  heartCombo: number;
  heartLife: number;
  /** Símbolo del corazón (♥ en la web). */
  heart: string;
  /** Después de cuántos bloques vuelve a empezar el ciclo de combos (COMBO_CYCLE). */
  cycle: number;
  /** Máximo de corazones con invitaciones (MAX_LIVES_CAP). */
  cap: number;
}

export type SlideKey =
  | 'tocar'
  | 'tiempo'
  | 'escapa'
  | 'vidas'
  | 'trampas'
  | 'operaciones'
  | 'restas'
  | 'positivos'
  | 'corazon'
  | 'combos'
  | 'invitar'
  | 'ranking';

interface SlideText {
  text: (p: SlideNums) => Seg[];
  /** Nota bajo el texto; '' si la slide no tiene. */
  note: (p: SlideNums) => string;
}

const none = () => '';

const slidesEs: Record<SlideKey, SlideText> = {
  tocar: {
    text: () => ['Toca cada bloque ', { b: 'tantas veces' }, ' como diga su número.'],
    note: none,
  },
  tiempo: {
    text: (p) => ['Empiezas con ', { b: `${p.start} s` }, '. Completar un bloque te ', { b: 'suma' }, ' su número en segundos.'],
    note: (p) => `Un ${p.gainN} completado = +${p.gain} s.`,
  },
  escapa: {
    text: (p) => ['Si un bloque se escapa, te ', { b: 'resta' }, ` su número ×${p.missNum}.`],
    note: (p) =>
      `Un ${p.escN} que se escapa = −${p.escPenalty} s. Cuando llegan las sumas y restas, cualquier bloque que se escape resta ×${p.missAdd}; con las multiplicaciones y divisiones, ×${p.missMul}.`,
  },
  vidas: {
    text: (p) => ['Tocar fuera de un bloque te quita ', { b: 'una vida' }, '. Tienes ', { b: `${p.lives}` }, '.'],
    note: none,
  },
  trampas: {
    text: (p) => ['Hay bloques ', { b: 'trampa' }, ': su número es ', { red: 'rojo' }, '. Tocar uno te quita ', { b: `${p.bomb} s` }, '.'],
    note: () => 'Fíjate bien: son iguales a los demás.',
  },
  operaciones: {
    text: () => ['Más adelante llegan bloques con ', { b: 'operaciones' }, ': tócalos tantas veces como su ', { b: 'resultado' }, '.'],
    note: () => 'La operación no cambia mientras tocas: cuenta tú.',
  },
  restas: {
    text: () => [
      'Una resta que da ',
      { b: '0 o negativo' },
      ' también es ',
      { b: 'trampa' },
      ': habría que tocarla 0 veces, o menos… o sea, ',
      { b: 'déjala pasar' },
      '.',
    ],
    note: (p) => `Si la dejas pasar no pasa nada; si la tocas: −${p.bomb} s.`,
  },
  positivos: {
    text: () => ['Solo toca ', { b: 'números' }, ' o resultados ', { b: 'positivos' }, '. Si da 0 o menos, es trampa.'],
    note: (p) => `Ojo: las operaciones también pueden tener el texto rojo. Tocar una trampa: −${p.bomb} s.`,
  },
  corazon: {
    text: (p) => [
      'Con una racha de ',
      { b: `${p.heartCombo}` },
      ` (y ${p.heartCombo * 2}, ${p.heartCombo * 3}…), si perdiste un corazón aparece un `,
      { b: `bloque con ${p.heart}` },
      ': tócalo y ',
      { b: 'recuperas una vida' },
      '.',
    ],
    note: (p) => `Dura solo ${p.heartLife} s. Si se escapa no pasa nada: no resta tiempo ni corta la racha.`,
  },
  combos: {
    text: () => ['Destruye bloques ', { b: 'seguidos' }, ' sin errores y gana ', { b: 'segundos extra' }, '.'],
    note: (p) =>
      `Un escape, una trampa o un toque fuera cortan la racha, pero lo ganado se queda. Después de ${p.cycle} vuelve a empezar.`,
  },
  invitar: {
    text: (p) => ['Invita amigos: ', { b: '+1 corazón' }, ' por cada uno, hasta ', { b: `${p.cap}` }, '.'],
    note: none,
  },
  ranking: {
    text: () => ['Inicia sesión para competir en el ranking de ', { b: 'tu país' }, ' y del ', { b: 'mundo' }, '.'],
    note: none,
  },
};

export const es = {
  /** Encabezado de arriba: el avanzado solo, o el básico/completo. */
  kicker: '¿Cómo se juega?',
  kickerAdvanced: 'Nivel avanzado',
  skip: 'Saltar',
  next: 'Siguiente',
  play: '¡Jugar!',
  goToSlide: (n: number) => `Ir a la slide ${n}`,
  slides: slidesEs,
  /** Textos dentro de las demos (escenarios animados y prácticas). */
  demo: {
    hint: {
      tap: 'Pruébalo: toca el bloque',
      gain: 'Pruébalo: complétalo y mira el reloj',
      escape: 'Pruébalo: tócalo o déjalo escapar',
      miss: 'Pruébalo: toca fuera del bloque',
      trap: 'Pruébalo: toca uno de los dos',
      ops: 'Pruébalo: resuélvelo tocando',
      positive: 'Pruébalo: toca solo los positivos',
      zero: 'Pruébalo: ¿las tocas o las dejas pasar?',
      combo: 'Pruébalo: tócalos seguidos',
      heart: 'Pruébalo: tócalo antes de que se vaya',
    },
    cheer: '¡Así!',
    noPenalty: 'Sin castigo',
    combo: (bonus: number, streak: number) => `+${bonus}s · ¡Combo ×${streak}!`,
    endLives: 'Sin vidas: se acabó. ¡Otra vez!',
    endTime: 'Sin tiempo: se acabó. ¡Otra vez!',
    /** Bajo los ejemplos "2×3" y "8÷2". */
    taps: (n: number) => `${n} toques`,
    /** `neg` ya viene con su signo (−1). */
    zeroAsk: (neg: string, zero: number) => `¿Tocar ${neg} veces? ¿${zero} veces?`,
    zeroAnswer: 'No se tocan: déjalas pasar',
    inviteChip: '@amiga se unió con tu invitación',
    maxHearts: (n: number) => `Máximo ${n} corazones`,
    tabCountry: 'Tu país',
    tabWorld: 'Mundo',
    you: 'Tú',
  },
};

const slidesEn: Dict<Record<SlideKey, SlideText>> = {
  tocar: {
    text: () => ['Tap each block ', { b: 'as many times' }, ' as its number says.'],
    note: none,
  },
  tiempo: {
    text: (p) => ['You start with ', { b: `${p.start} s` }, '. Clearing a block ', { b: 'adds' }, ' its number in seconds.'],
    note: (p) => `A cleared ${p.gainN} = +${p.gain} s.`,
  },
  escapa: {
    text: (p) => ['If a block escapes, you ', { b: 'lose' }, ` its number ×${p.missNum}.`],
    note: (p) =>
      `An escaped ${p.escN} = −${p.escPenalty} s. Once additions and subtractions arrive, any escape costs ×${p.missAdd}; with multiplications and divisions, ×${p.missMul}.`,
  },
  vidas: {
    text: (p) => ['Tapping outside a block costs ', { b: 'one life' }, '. You have ', { b: `${p.lives}` }, '.'],
    note: none,
  },
  trampas: {
    text: (p) => ['Some blocks are ', { b: 'traps' }, ': their number is ', { red: 'red' }, '. Tapping one costs ', { b: `${p.bomb} s` }, '.'],
    note: () => 'Look closely: they look just like the rest.',
  },
  operaciones: {
    text: () => ['Later, blocks with ', { b: 'operations' }, ' arrive: tap them as many times as their ', { b: 'result' }, '.'],
    note: () => "The operation doesn't change as you tap: keep count.",
  },
  restas: {
    text: () => [
      'A subtraction that gives ',
      { b: '0 or less' },
      ' is also a ',
      { b: 'trap' },
      ': you’d tap it 0 times, or fewer… so ',
      { b: 'let it pass' },
      '.',
    ],
    note: (p) => `Let it pass and nothing happens; tap it: −${p.bomb} s.`,
  },
  positivos: {
    text: () => ['Only tap ', { b: 'numbers' }, ' or ', { b: 'positive' }, ' results. If it’s 0 or less, it’s a trap.'],
    note: (p) => `Careful: operations can have red text too. Tapping a trap: −${p.bomb} s.`,
  },
  corazon: {
    text: (p) => [
      'At a streak of ',
      { b: `${p.heartCombo}` },
      ` (and ${p.heartCombo * 2}, ${p.heartCombo * 3}…), if you lost a heart, a `,
      { b: `${p.heart} block` },
      ' appears: tap it to ',
      { b: 'get a life back' },
      '.',
    ],
    note: (p) => `It lasts only ${p.heartLife} s. If it escapes, no harm: no time lost, streak kept.`,
  },
  combos: {
    text: () => ['Clear blocks ', { b: 'in a row' }, ' without mistakes to earn ', { b: 'bonus seconds' }, '.'],
    note: (p) => `An escape, a trap or a missed tap breaks the streak, but you keep what you earned. After ${p.cycle} it starts over.`,
  },
  invitar: {
    text: (p) => ['Invite friends: ', { b: '+1 heart' }, ' for each one, up to ', { b: `${p.cap}` }, '.'],
    note: none,
  },
  ranking: {
    text: () => ['Sign in to climb the rankings of ', { b: 'your country' }, ' and the ', { b: 'world' }, '.'],
    note: none,
  },
};

export const en: Dict<typeof es> = {
  kicker: 'How to play',
  kickerAdvanced: 'Advanced level',
  skip: 'Skip',
  next: 'Next',
  play: 'Play!',
  goToSlide: (n: number) => `Go to slide ${n}`,
  slides: slidesEn,
  demo: {
    hint: {
      tap: 'Try it: tap the block',
      gain: 'Try it: clear it and watch the clock',
      escape: 'Try it: tap it or let it escape',
      miss: 'Try it: tap outside the block',
      trap: 'Try it: tap one of the two',
      ops: 'Try it: solve it by tapping',
      positive: 'Try it: tap only the positives',
      zero: 'Try it: tap them or let them pass?',
      combo: 'Try it: tap them in a row',
      heart: 'Try it: tap it before it goes',
    },
    cheer: 'Nice!',
    noPenalty: 'No penalty',
    combo: (bonus: number, streak: number) => `+${bonus}s · Combo ×${streak}!`,
    endLives: 'Out of lives: game over. Again!',
    endTime: 'Out of time: game over. Again!',
    taps: (n: number) => (n === 1 ? '1 tap' : `${n} taps`),
    zeroAsk: (neg: string, zero: number) => `Tap ${neg} times? ${zero} times?`,
    zeroAnswer: "Don't tap them: let them pass",
    inviteChip: '@friend joined with your invite',
    maxHearts: (n: number) => `Max ${n} hearts`,
    tabCountry: 'Your country',
    tabWorld: 'World',
    you: 'You',
  },
};
