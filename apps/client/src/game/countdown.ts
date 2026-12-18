/**
 * Cuenta regresiva antes de cada partida ("3, 2, 1"), para alcanzar a prepararse. Es solo del
 * cliente: el motor, el reloj de 1/60 s y el registro de toques empiezan cuando llega a cero, así
 * que la repetición del servidor no la ve.
 */
export const COUNTDOWN_FROM = 3;
/** Cuánto dura cada número (ms). */
export const COUNTDOWN_STEP_MS = 1000;

export interface CountdownHandlers {
  /** Cada número, empezando al tiro por el primero. */
  onNumber(n: number): void;
  /** Llegó a cero: empieza la partida. Se llama una sola vez. */
  onDone(): void;
}

/**
 * Cuenta desde `from` hasta 1, `stepMs` por número, y llama a `onDone`. Devuelve la función que la
 * cancela: después de cancelar no se llama a nada más ni queda ningún temporizador. No se retoma a
 * medias: al volver a la pantalla se empieza otra desde el principio.
 *
 * Los pasos van encadenados (cada uno se agenda al mostrar el anterior): si el dispositivo se traba,
 * la cuenta se alarga, pero nunca se salta un número.
 */
export function runCountdown(h: CountdownHandlers, from = COUNTDOWN_FROM, stepMs = COUNTDOWN_STEP_MS): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let live = true;
  const show = (n: number) => {
    timer = null;
    if (!live) return;
    if (n <= 0) {
      live = false;
      h.onDone();
      return;
    }
    // se agenda antes de avisar: si onNumber cancela, también se lleva este temporizador
    timer = setTimeout(() => show(n - 1), stepMs);
    h.onNumber(n);
  };
  show(from);
  return () => {
    live = false;
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
}

/** Solo corre a la vista: con otra pantalla encima, otra pestaña o la app en segundo plano, espera. */
export const countdownRuns = (c: { pending: boolean; focused: boolean; visible: boolean }) => c.pending && c.focused && c.visible;
