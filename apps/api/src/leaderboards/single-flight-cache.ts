/**
 * Caché en memoria del proceso con una sola carga en vuelo por clave (coalescing): si llegan
 * muchas peticiones con la entrada vencida, solo una va a la base y las demás esperan ese
 * resultado.
 *
 * - Cada entrada guarda su `stamp` (sello de cuándo/para qué se cargó); quien pide decide con
 *   `isFresh(stamp)` si le sirve. El reloj lo pasa siempre quien llama (inyectable en tests).
 * - Una carga fallida no se guarda: todos los que la esperaban reciben el error y la siguiente
 *   petición vuelve a intentar.
 * - `invalidate(key)` descarta la entrada y la carga en vuelo: lo que esa carga devuelva ya no se
 *   guarda (sus esperas sí lo reciben), y la próxima petición carga de nuevo.
 */
export class SingleFlightCache<V, S = number> {
  private readonly entries = new Map<string, { value: V; stamp: S }>();
  private readonly inflight = new Map<string, { promise: Promise<V>; gen: number; stamp: S }>();
  private readonly gens = new Map<string, number>();

  /**
   * Devuelve la entrada si `isFresh` la acepta; si no, se suma a la carga en vuelo (si también le
   * sirve) o empieza una con `load`, que queda guardada con el sello `stamp`.
   */
  get(key: string, stamp: S, isFresh: (stamp: S) => boolean, load: () => Promise<V>): Promise<V> {
    const e = this.entries.get(key);
    if (e && isFresh(e.stamp)) return Promise.resolve(e.value);
    const f = this.inflight.get(key);
    if (f && isFresh(f.stamp)) return f.promise;

    const gen = this.bump(key);
    const promise = (async () => {
      try {
        const value = await load();
        if (this.gens.get(key) === gen) this.entries.set(key, { value, stamp });
        return value;
      } finally {
        if (this.inflight.get(key)?.gen === gen) this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, { promise, gen, stamp });
    return promise;
  }

  /** Valor guardado (aunque esté vencido), sin cargar nada. */
  peek(key: string): V | undefined {
    return this.entries.get(key)?.value;
  }

  hasInflight(key: string): boolean {
    return this.inflight.has(key);
  }

  /** Reemplaza el valor guardado conservando su sello (no toca la carga en vuelo). */
  update(key: string, fn: (value: V) => V): void {
    const e = this.entries.get(key);
    if (e) this.entries.set(key, { value: fn(e.value), stamp: e.stamp });
  }

  invalidate(key: string): void {
    this.bump(key);
    this.entries.delete(key);
    this.inflight.delete(key);
  }

  clear(): void {
    for (const key of this.gens.keys()) this.bump(key);
    this.entries.clear();
    this.inflight.clear();
  }

  private bump(key: string): number {
    const gen = (this.gens.get(key) ?? 0) + 1;
    this.gens.set(key, gen);
    return gen;
  }
}
