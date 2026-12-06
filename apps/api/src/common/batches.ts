/** Resultado de procesar en lotes: filas afectadas y si quedaron más por hacer. */
export interface BatchResult {
  total: number;
  /** true si el último lote vino lleno al llegar al tope: puede quedar trabajo para la próxima pasada. */
  more: boolean;
}

/**
 * Repite `step(size)` (que procesa hasta `size` filas y devuelve cuántas tocó) hasta que un lote
 * venga incompleto o se llegue a `maxBatches`. Cada lote es su propia sentencia corta, así que no
 * bloquea la tabla por mucho rato.
 */
export async function inBatches(
  step: (size: number) => Promise<number>,
  size: number,
  maxBatches: number,
): Promise<BatchResult> {
  let total = 0;
  for (let i = 0; i < maxBatches; i++) {
    const n = await step(size);
    total += n;
    if (n < size) return { total, more: false };
  }
  return { total, more: maxBatches > 0 };
}
