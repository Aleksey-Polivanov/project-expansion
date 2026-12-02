import { finite, hex, round } from './coordinates.js';
import type { Hex } from './coordinates.js';
export interface Point { readonly x: number; readonly y: number }
export type Orientation = 'pointy' | 'flat';
export interface Layout {
  readonly orientation: Orientation;
  /** Center-to-corner radii. Negative y flips the vertical axis. */
  readonly size: Point;
  readonly origin: Point;
}
export function layout(orientation: Orientation = 'pointy', size: number | Point = 1, origin: Point = { x: 0, y: 0 }): Layout {
  if (orientation !== 'pointy' && orientation !== 'flat') throw new RangeError('Invalid orientation');
  const p = typeof size === 'number' ? { x: size, y: size } : { ...size };
  for (const v of [p.x, p.y, origin.x, origin.y]) finite(v, 'layout component');
  if (p.x === 0 || p.y === 0) throw new RangeError('Layout size must be non-zero');
  return { orientation, size: p, origin: { ...origin } };
}
/** Dimensions, spacing, and area for a regular hex of the given circumradius. */
export function geometry(radius: number, orientation: Orientation = 'pointy'): {
  width: number; height: number; horizontalSpacing: number; verticalSpacing: number;
  inradius: number; circumradius: number; area: number;
} {
  finite(radius, 'radius'); if (radius <= 0) throw new RangeError('radius must be positive');
  layout(orientation);
  const short = Math.sqrt(3) * radius, long = 2 * radius, step = 1.5 * radius;
  return {
    width: orientation === 'pointy' ? short : long, height: orientation === 'pointy' ? long : short,
    horizontalSpacing: orientation === 'pointy' ? short : step,
    verticalSpacing: orientation === 'pointy' ? step : short,
    inradius: short / 2, circumradius: radius, area: 3 * Math.sqrt(3) / 2 * radius * radius,
  };
}
export function hexToPixel(h: Hex, l: Layout): Point {
  const root = Math.sqrt(3);
  const x = l.orientation === 'pointy' ? root * (h.q + h.r / 2) : 1.5 * h.q;
  const y = l.orientation === 'pointy' ? 1.5 * h.r : root * (h.r + h.q / 2);
  return { x: l.origin.x + x * l.size.x, y: l.origin.y + y * l.size.y };
}
export function pixelToFractionalHex(p: Point, l: Layout): Hex {
  const x = (p.x - l.origin.x) / l.size.x, y = (p.y - l.origin.y) / l.size.y;
  return l.orientation === 'pointy'
    ? hex(x / Math.sqrt(3) - y / 3, 2 * y / 3)
    : hex(2 * x / 3, y / Math.sqrt(3) - x / 3);
}
export function pixelToHex(p: Point, l: Layout): Hex { return round(pixelToFractionalHex(p, l)); }
/** Radians in screen coordinates. */
export function cornerAngle(index: number, orientation: Orientation = 'pointy'): number {
  finite(index, 'index'); return (index + (orientation === 'pointy' ? 0.5 : 0)) * Math.PI / 3;
}
export function corners(h: Hex, l: Layout): Point[] {
  const center = hexToPixel(h, l);
  return Array.from({ length: 6 }, (_, i) => {
    const angle = cornerAngle(i, l.orientation);
    return { x: center.x + l.size.x * Math.cos(angle), y: center.y + l.size.y * Math.sin(angle) };
  });
}
export function polygonBounds(h: Hex, l: Layout): { min: Point; max: Point } {
  const points = corners(h, l), xs = points.map(p => p.x), ys = points.map(p => p.y);
  return { min: { x: Math.min(...xs), y: Math.min(...ys) }, max: { x: Math.max(...xs), y: Math.max(...ys) } };
}
