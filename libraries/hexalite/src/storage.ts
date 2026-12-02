import { cell, hex } from './coordinates.js';
import type { Hex } from './coordinates.js';
/** Stable value key, unlike JavaScript object identity. Integer cells only. */
export function hexKey(h: Hex): string { cell(h); return `${h.q},${h.r}`; }
export function hexFromKey(key: string): Hex {
  if (!/^-?\d+,-?\d+$/.test(key)) throw new RangeError('Invalid hex key');
  const [q, r] = key.split(',').map(Number); const h = hex(q!, r!); cell(h); return h;
}
/** Sparse map keyed by coordinate value. Supports undefined values using has(). */
export class HexMap<T> implements Iterable<[Hex, T]> {
  private readonly data = new Map<string, T>();
  constructor(entries: Iterable<readonly [Hex, T]> = []) { for (const [h, value] of entries) this.set(h, value); }
  get size(): number { return this.data.size; }
  has(h: Hex): boolean { return this.data.has(hexKey(h)); }
  get(h: Hex): T | undefined { return this.data.get(hexKey(h)); }
  set(h: Hex, value: T): this { this.data.set(hexKey(h), value); return this; }
  delete(h: Hex): boolean { return this.data.delete(hexKey(h)); }
  clear(): void { this.data.clear(); }
  *keys(): Generator<Hex> { for (const key of this.data.keys()) yield hexFromKey(key); }
  values(): IterableIterator<T> { return this.data.values(); }
  *entries(): Generator<[Hex, T]> { for (const [key, value] of this.data) yield [hexFromKey(key), value]; }
  [Symbol.iterator](): Generator<[Hex, T]> { return this.entries(); }
}
export class HexSet implements Iterable<Hex> {
  private readonly data = new HexMap<true>();
  constructor(cells: Iterable<Hex> = []) { for (const h of cells) this.add(h); }
  get size(): number { return this.data.size; }
  has(h: Hex): boolean { return this.data.has(h); }
  add(h: Hex): this { this.data.set(h, true); return this; }
  delete(h: Hex): boolean { return this.data.delete(h); }
  clear(): void { this.data.clear(); }
  [Symbol.iterator](): Generator<Hex> { return this.data.keys(); }
}
