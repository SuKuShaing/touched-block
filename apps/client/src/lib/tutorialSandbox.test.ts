import { describe, expect, it } from 'vitest';
import { BASE_LIVES, BOMB_PENALTY, COMBO_REWARDS, DT, MISS_MULT_NUM_STAGE, drainEvents, step, tap } from '@tb/engine';
import { createSandbox, escapePenaltyFor, gainFor, putBlock, trapPenaltyFor } from './tutorialSandbox';

const R = { x: 10, y: 10, w: 40, h: 40 };

describe('campo de práctica del tutorial', () => {
  it('el motor no genera bloques por su cuenta', () => {
    const s = createSandbox({ w: 300, h: 200 });
    for (let i = 0; i < 600; i++) step(s);
    expect(s.blocks).toHaveLength(0);
  });

  it('los valores de los textos salen del motor', () => {
    expect(gainFor(4)).toBe(4);
    expect(gainFor(3)).toBe(3);
    expect(escapePenaltyFor(3)).toBe(3 * MISS_MULT_NUM_STAGE);
    expect(trapPenaltyFor()).toBe(BOMB_PENALTY);
    expect(trapPenaltyFor({ value: -1, label: '3−4', kind: 'sub' })).toBe(BOMB_PENALTY);
  });

  it('tocar un bloque baja sus toques y al completarlo suma su número', () => {
    const s = createSandbox({ w: 300, h: 200, time: 10 });
    putBlock(s, { value: 3 }, R, 5);
    tap(s, 20, 20);
    tap(s, 20, 20);
    expect(s.blocks[0].left).toBe(1);
    tap(s, 20, 20);
    expect(s.blocks).toHaveLength(0);
    expect(s.timeLeft).toBe(13);
    expect(drainEvents(s).map((e) => e.type)).toEqual(['hit', 'hit', 'hit', 'kill']);
  });

  it('un bloque que se escapa resta su número × el multiplicador', () => {
    const s = createSandbox({ w: 300, h: 200, time: 30 });
    putBlock(s, { value: 3 }, R, 0.5);
    for (let i = 0; i < 40; i++) step(s);
    const ev = drainEvents(s).find((e) => e.type === 'expire');
    expect(ev && ev.type === 'expire' && ev.penalty).toBe(3 * MISS_MULT_NUM_STAGE);
    expect(s.timeLeft).toBeCloseTo(30 - 40 * DT - 3 * MISS_MULT_NUM_STAGE, 6);
  });

  it('se puede empezar con toques ya dados, sin pasarse del total', () => {
    const s = createSandbox({ w: 300, h: 200 });
    expect(putBlock(s, { value: 3 }, R, 5, 1).left).toBe(1);
    expect(putBlock(s, { value: 3 }, R, 5, 0).left).toBe(1);
    expect(putBlock(s, { value: 3 }, R, 5, 9).left).toBe(3);
  });

  it('tocar fuera quita una vida y el corazón la devuelve', () => {
    const s = createSandbox({ w: 300, h: 200, lives: BASE_LIVES - 1 });
    tap(s, 200, 150);
    expect(s.lives).toBe(BASE_LIVES - 2);
    putBlock(s, { value: 1, heart: true }, R, 2);
    tap(s, 20, 20);
    expect(s.lives).toBe(BASE_LIVES - 1);
  });

  it('las restas con resultado ≤ 0 son trampa y si se van no castigan', () => {
    const s = createSandbox({ w: 300, h: 200, time: 45 });
    const b = putBlock(s, { value: 0, label: '2−2', kind: 'sub' }, R, 0.1);
    expect(b.trap).toBe(true);
    for (let i = 0; i < 10; i++) step(s);
    expect(drainEvents(s).some((e) => e.type === 'trapGone')).toBe(true);
    expect(s.timeLeft).toBeCloseTo(45 - 10 * DT, 6);
  });

  it('los combos los da el motor', () => {
    const s = createSandbox({ w: 300, h: 200 });
    const [at, bonus] = COMBO_REWARDS[0];
    for (let i = 0; i < at; i++) {
      putBlock(s, { value: 1 }, R, 5);
      tap(s, 20, 20);
    }
    const ev = drainEvents(s).find((e) => e.type === 'combo');
    expect(ev && ev.type === 'combo' && ev.bonus).toBe(bonus);
  });
});
