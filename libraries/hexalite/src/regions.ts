import { add, cell, distance, fromOffset, hex, modulo, neighbor, nonNegativeInteger, scale, subtract, toCube, toOffset, direction } from './coordinates.js';
import type { Hex, OffsetKind } from './coordinates.js';

export interface HexBounds {
  readonly qMin: number; readonly qMax: number;
  readonly rMin: number; readonly rMax: number;
  readonly sMin: number; readonly sMax: number;
}
export function rangeBounds(center: Hex, radius: number): HexBounds {
  cell(center); nonNegativeInteger(radius, 'radius'); const c = toCube(center);
  return { qMin: c.q - radius, qMax: c.q + radius, rMin: c.r - radius, rMax: c.r + radius, sMin: c.s - radius, sMax: c.s + radius };
}
/** Empty intersections have a minimum greater than its maximum. */
export function intersectBounds(a: HexBounds, b: HexBounds): HexBounds {
  return {
    qMin: Math.max(a.qMin, b.qMin), qMax: Math.min(a.qMax, b.qMax),
    rMin: Math.max(a.rMin, b.rMin), rMax: Math.min(a.rMax, b.rMax),
    sMin: Math.max(a.sMin, b.sMin), sMax: Math.min(a.sMax, b.sMax),
  };
}
export function* cellsInBounds(bounds: HexBounds): Generator<Hex> {
  for (const value of Object.values(bounds)) {
    if (!Number.isSafeInteger(value)) throw new RangeError('Bounds must contain safe integers');
  }
  for (let q = bounds.qMin; q <= bounds.qMax; q++) {
    const first = Math.max(bounds.rMin, -q - bounds.sMax), last = Math.min(bounds.rMax, -q - bounds.sMin);
    for (let r = first; r <= last; r++) yield hex(q, r);
  }
}
export function range(center: Hex, radius: number): Hex[] { return [...cellsInBounds(rangeBounds(center, radius))]; }
export function rangeIntersection(a: Hex, aRadius: number, b: Hex, bRadius: number): Hex[] {
  return [...cellsInBounds(intersectBounds(rangeBounds(a, aRadius), rangeBounds(b, bRadius)))];
}
/** Radius zero contains the center. Other rings contain exactly 6 * radius cells. */
export function ring(center: Hex, radius: number): Hex[] {
  cell(center); nonNegativeInteger(radius, 'radius');
  if (radius === 0) return [hex(center.q, center.r)];
  const result: Hex[] = []; let cursor = add(center, scale(direction(4), radius));
  for (let side = 0; side < 6; side++) {
    for (let step = 0; step < radius; step++) { result.push(cursor); cursor = neighbor(cursor, side); }
  }
  return result;
}
export function spiral(center: Hex, radius: number): Hex[] {
  cell(center); nonNegativeInteger(radius, 'radius'); const result = [hex(center.q, center.r)];
  for (let i = 1; i <= radius; i++) result.push(...ring(center, i));
  return result;
}
export function rhombus(width: number, height: number, origin: Hex = hex(0, 0)): Hex[] {
  nonNegativeInteger(width, 'width'); nonNegativeInteger(height, 'height'); cell(origin);
  const result: Hex[] = [];
  for (let q = 0; q < width; q++) for (let r = 0; r < height; r++) result.push(add(origin, hex(q, r)));
  return result;
}
/** Offset rectangle; dimensions count cells. Origin is the axial position of offset (0,0). */
export function rectangle(width: number, height: number, kind: OffsetKind = 'odd-r', origin: Hex = hex(0, 0)): Hex[] {
  nonNegativeInteger(width, 'width'); nonNegativeInteger(height, 'height'); cell(origin);
  const result: Hex[] = [];
  for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) result.push(add(origin, fromOffset({ col, row }, kind)));
  return result;
}
/** Side length counts cells. Reversed triangles point along the negative q/r axes. */
export function triangle(side: number, origin: Hex = hex(0, 0), reversed = false): Hex[] {
  nonNegativeInteger(side, 'side'); cell(origin); const result: Hex[] = [], sign = reversed ? -1 : 1;
  for (let q = 0; q < side; q++) for (let r = 0; r < side - q; r++) result.push(add(origin, hex(sign * q, sign * r)));
  return result;
}
/** Offset rectangle wrapping. For a seamless torus, r layouts need even height; q layouts need even width. */
export function wrapRectangle(h: Hex, width: number, height: number, kind: OffsetKind = 'odd-r', origin: Hex = hex(0, 0)): Hex {
  nonNegativeInteger(width, 'width'); nonNegativeInteger(height, 'height'); cell(h); cell(origin);
  if (width === 0 || height === 0) throw new RangeError('Wrap dimensions must be positive');
  if ((kind.endsWith('r') ? height : width) % 2 !== 0) throw new RangeError('The staggered wrap dimension must be even');
  const offset = toOffset(subtract(h, origin), kind);
  return add(origin, fromOffset({ col: modulo(offset.col, width), row: modulo(offset.row, height) }, kind));
}
/** Canonical cell on a hexagonal torus, including positions many map widths away. */
export function wrapHexagon(h: Hex, radius: number, center: Hex = hex(0, 0)): Hex {
  cell(h); cell(center); nonNegativeInteger(radius, 'radius');
  if (radius === 0) return hex(center.q, center.r);
  const v = subtract(h, center), n = radius, determinant = 3 * n * n + 3 * n + 1;
  const a = Math.round(((n + 1) * v.q - n * v.r) / determinant);
  const b = Math.round((n * v.q + (2 * n + 1) * v.r) / determinant);
  for (let i = a - 1; i <= a + 1; i++) {
    for (let j = b - 1; j <= b + 1; j++) {
      const candidate = hex(v.q - i * (2 * n + 1) - j * n, v.r + i * n - j * (n + 1));
      if (distance(candidate, hex(0, 0)) <= n) return add(center, candidate);
    }
  }
  throw new RangeError('Coordinates exceed wrap precision');
}
