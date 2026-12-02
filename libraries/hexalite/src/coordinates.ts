/** Axial coordinates; fractional values support interpolation and layout. */
export interface Hex { readonly q: number; readonly r: number }
export interface Cube extends Hex { readonly s: number }
export interface Offset { readonly col: number; readonly row: number }
export type OffsetKind = 'odd-r' | 'even-r' | 'odd-q' | 'even-q';
export type DoubledKind = 'double-width' | 'double-height';
export type Axis = 'q' | 'r' | 's';

/** @internal */
export function finite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
}
/** @internal */
export function integer(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${name} must be a safe integer`);
}
/** @internal */
export function nonNegativeInteger(value: number, name: string): void {
  integer(value, name);
  if (value < 0) throw new RangeError(`${name} must be non-negative`);
}
/** @internal */
export function cell(value: Hex): void { integer(value.q, 'q'); integer(value.r, 'r'); }
/** Positive modulo, including negative coordinates. */
export function modulo(value: number, divisor: number): number { return ((value % divisor) + divisor) % divisor; }
export function hex(q: number, r: number): Hex {
  finite(q, 'q'); finite(r, 'r'); return { q: q || 0, r: r || 0 };
}
export function cube(q: number, r: number, s = -q - r): Cube {
  finite(q, 'q'); finite(r, 'r'); finite(s, 's');
  if (Math.abs(q + r + s) > 1e-10 * Math.max(1, Math.abs(q), Math.abs(r), Math.abs(s))) {
    throw new RangeError('Cube coordinates must satisfy q + r + s = 0');
  }
  return { ...hex(q, r), s: s || 0 };
}
export const toCube = (h: Hex): Cube => cube(h.q, h.r);
export const fromCube = (h: Cube): Hex => { cube(h.q, h.r, h.s); return hex(h.q, h.r); };
export const equals = (a: Hex, b: Hex): boolean => a.q === b.q && a.r === b.r;
export const add = (a: Hex, b: Hex): Hex => hex(a.q + b.q, a.r + b.r);
export const subtract = (a: Hex, b: Hex): Hex => hex(a.q - b.q, a.r - b.r);
export const scale = (h: Hex, factor: number): Hex => hex(h.q * factor, h.r * factor);
export function distance(a: Hex, b: Hex): number {
  const q = a.q - b.q, r = a.r - b.r;
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}
export const length = (h: Hex): number => distance(h, hex(0, 0));
/** Center distance in units of adjacent center spacing. */
export function euclideanDistance(a: Hex, b: Hex): number {
  const q = a.q - b.q, r = a.r - b.r; return Math.sqrt(q * q + r * r + q * r);
}
const directions: readonly Hex[] = Object.freeze([
  hex(1, 0), hex(1, -1), hex(0, -1), hex(-1, 0), hex(-1, 1), hex(0, 1),
].map(h => Object.freeze(h)));
const diagonals: readonly Hex[] = Object.freeze([
  hex(2, -1), hex(1, -2), hex(-1, -1), hex(-2, 1), hex(-1, 2), hex(1, 1),
].map(h => Object.freeze(h)));
/** Indices wrap modulo six. Direction 0 is east in pointy, y-down layouts. */
export function direction(index: number): Hex {
  integer(index, 'direction'); return directions[modulo(index, 6)]!;
}
export function neighbor(h: Hex, index: number): Hex { return add(h, direction(index)); }
export function neighbors(h: Hex): Hex[] { return directions.map(d => add(h, d)); }
export function diagonalNeighbor(h: Hex, index: number): Hex {
  integer(index, 'direction'); return add(h, diagonals[modulo(index, 6)]!);
}
function offsetSign(kind: OffsetKind): number {
  if (!['odd-r', 'even-r', 'odd-q', 'even-q'].includes(kind)) throw new RangeError('Invalid offset kind');
  return kind.startsWith('even') ? 1 : -1;
}
export function toOffset(h: Hex, kind: OffsetKind): Offset {
  cell(h); const sign = offsetSign(kind);
  return kind.endsWith('r')
    ? { col: h.q + (h.r + sign * modulo(h.r, 2)) / 2, row: h.r }
    : { col: h.q, row: h.r + (h.q + sign * modulo(h.q, 2)) / 2 };
}
export function fromOffset(h: Offset, kind: OffsetKind): Hex {
  integer(h.col, 'col'); integer(h.row, 'row'); const sign = offsetSign(kind);
  return kind.endsWith('r')
    ? hex(h.col - (h.row + sign * modulo(h.row, 2)) / 2, h.row)
    : hex(h.col, h.row - (h.col + sign * modulo(h.col, 2)) / 2);
}
function doubledKind(kind: DoubledKind): void {
  if (kind !== 'double-width' && kind !== 'double-height') throw new RangeError('Invalid doubled kind');
}
export function toDoubled(h: Hex, kind: DoubledKind): Offset {
  cell(h); doubledKind(kind);
  return kind === 'double-width' ? { col: 2 * h.q + h.r, row: h.r } : { col: h.q, row: 2 * h.r + h.q };
}
export function fromDoubled(h: Offset, kind: DoubledKind): Hex {
  integer(h.col, 'col'); integer(h.row, 'row'); doubledKind(kind);
  if (modulo(h.col + h.row, 2) !== 0) throw new RangeError('Doubled coordinates must have matching parity');
  return kind === 'double-width' ? hex((h.col - h.row) / 2, h.row) : hex(h.col, (h.row - h.col) / 2);
}
export function lerp(a: Hex, b: Hex, t: number): Hex {
  finite(t, 't'); return hex(a.q + (b.q - a.q) * t, a.r + (b.r - a.r) * t);
}
/** Cube rounding corrects the component with greatest rounding error. */
export function round(h: Hex): Hex {
  const c = toCube(h);
  let q = Math.round(c.q), r = Math.round(c.r);
  const s = Math.round(c.s), dq = Math.abs(q - c.q), dr = Math.abs(r - c.r), ds = Math.abs(s - c.s);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return hex(q, r);
}
/** Includes endpoints. Canonical endpoint ordering and a tiny nudge resolve edge ties symmetrically. */
export function line(a: Hex, b: Hex): Hex[] {
  cell(a); cell(b); const steps = distance(a, b);
  if (steps === 0) return [hex(a.q, a.r)];
  if (a.q > b.q || (a.q === b.q && a.r > b.r)) return line(b, a).reverse();
  const epsilon = hex(1e-6, 2e-6), start = add(a, epsilon), end = add(b, epsilon);
  return Array.from({ length: steps + 1 }, (_, i) => round(lerp(start, end, i / steps)));
}
/** Positive steps turn clockwise in the default y-down layouts. */
export function rotate(h: Hex, steps = 1, center: Hex = hex(0, 0)): Hex {
  integer(steps, 'steps'); let v = subtract(h, center);
  for (let i = 0; i < modulo(steps, 6); i++) v = hex(-v.r, v.q + v.r);
  return add(center, v);
}
/** Reflects across a cube axis through center. */
export function reflect(h: Hex, axis: Axis, center: Hex = hex(0, 0)): Hex {
  const { q, r, s } = toCube(subtract(h, center)); let v: Hex;
  switch (axis) {
    case 'q': v = hex(q, s); break;
    case 'r': v = hex(s, r); break;
    case 's': v = hex(r, q); break;
    default: throw new RangeError('Invalid reflection axis');
  }
  return add(center, v);
}
