import { line } from './coordinates.js';
import type { Hex } from './coordinates.js';
import { range } from './regions.js';
import { HexSet } from './storage.js';

/** Center-to-center ray. The source and target never block their own visibility. */
export function lineOfSight(from: Hex, to: Hex, blocks: (h: Hex) => boolean): boolean {
  const ray = line(from, to);
  for (let i = 1; i < ray.length - 1; i++) if (blocks(ray[i]!)) return false;
  return true;
}
/** Simple ray casting; opaque target cells are visible, but cells behind them are hidden. */
export function fieldOfView(origin: Hex, radius: number, blocks: (h: Hex) => boolean): HexSet {
  return new HexSet(range(origin, radius).filter(h => lineOfSight(origin, h, blocks)));
}
