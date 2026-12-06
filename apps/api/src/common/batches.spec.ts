import { describe, expect, it } from 'vitest';
import { inBatches } from './batches';

/** Paso falso sobre `rows` filas pendientes: procesa hasta `size` y anota cada llamada. */
function fakeStep(rows: number) {
  const calls: number[] = [];
  let left = rows;
  const step = async (size: number) => {
    calls.push(size);
    const n = Math.min(size, left);
    left -= n;
    return n;
  };
  return { step, calls, left: () => left };
}

describe('inBatches', () => {
  it('sin filas: un solo lote vacío y no quedan más', async () => {
    const f = fakeStep(0);
    expect(await inBatches(f.step, 10, 5)).toEqual({ total: 0, more: false });
    expect(f.calls).toEqual([10]);
  });

  it('se detiene en el primer lote incompleto', async () => {
    const f = fakeStep(25);
    expect(await inBatches(f.step, 10, 5)).toEqual({ total: 25, more: false });
    expect(f.calls).toEqual([10, 10, 10]);
  });

  it('respeta el tope de lotes y avisa que quedan más', async () => {
    const f = fakeStep(5);
    expect(await inBatches(f.step, 2, 2)).toEqual({ total: 4, more: true });
    expect(f.left()).toBe(1);
  });

  it('justo size × max filas: avisa más (la próxima pasada lo confirma)', async () => {
    const f = fakeStep(4);
    expect(await inBatches(f.step, 2, 2)).toEqual({ total: 4, more: true });
  });

  it('con 0 lotes no hace nada', async () => {
    const f = fakeStep(3);
    expect(await inBatches(f.step, 2, 0)).toEqual({ total: 0, more: false });
    expect(f.calls).toEqual([]);
  });
});
