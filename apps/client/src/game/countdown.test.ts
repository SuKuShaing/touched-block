import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COUNTDOWN_FROM, COUNTDOWN_STEP_MS, countdownRuns, runCountdown } from './countdown';

describe('cuenta regresiva antes de la partida', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = () => {
    const seen: number[] = [];
    const done = vi.fn();
    const cancel = runCountdown({ onNumber: (n) => seen.push(n), onDone: done });
    return { seen, done, cancel };
  };

  it('muestra 3, 2, 1 y empieza a los 3 s justos, una sola vez', () => {
    expect(COUNTDOWN_FROM * COUNTDOWN_STEP_MS).toBe(3000);
    const { seen, done } = setup();
    expect(seen).toEqual([3]);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([3, 2]);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([3, 2, 1]);
    vi.advanceTimersByTime(999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(done).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([3, 2, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([0, 500, 1500, 2999])('cancelada a los %i ms no empieza ni deja temporizadores', (ms) => {
    const { seen, done, cancel } = setup();
    vi.advanceTimersByTime(ms);
    const before = [...seen];
    cancel();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(10_000);
    expect(done).not.toHaveBeenCalled();
    expect(seen).toEqual(before);
  });

  it('se puede cancelar desde onNumber', () => {
    const done = vi.fn();
    let cancel = () => {};
    cancel = runCountdown({ onNumber: (n) => void (n === 2 && cancel()), onDone: done });
    vi.advanceTimersByTime(10_000);
    expect(done).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancelar después de terminar (o dos veces) no hace nada', () => {
    const { done, cancel } = setup();
    vi.advanceTimersByTime(3000);
    cancel();
    cancel();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('al volver empieza otra completa', () => {
    const first = setup();
    vi.advanceTimersByTime(2500);
    first.cancel();
    vi.advanceTimersByTime(60_000);
    const second = setup();
    vi.advanceTimersByTime(2999);
    expect(second.done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(second.seen).toEqual([3, 2, 1]);
    expect(second.done).toHaveBeenCalledTimes(1);
    expect(first.done).not.toHaveBeenCalled();
  });

  it('solo corre con una partida por empezar, a la vista y con la app visible', () => {
    expect(countdownRuns({ pending: true, focused: true, visible: true })).toBe(true);
    expect(countdownRuns({ pending: false, focused: true, visible: true })).toBe(false);
    expect(countdownRuns({ pending: true, focused: false, visible: true })).toBe(false);
    expect(countdownRuns({ pending: true, focused: true, visible: false })).toBe(false);
  });
});
