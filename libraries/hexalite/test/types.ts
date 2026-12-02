// Compile against the package exports and generated declarations, as a consumer would.
import {
  hex, toCube, toOffset, fromDoubled, layout, corners, rectangle, range,
  HexMap, HexSet, gridGraph, aStar, distance, findPath, fieldOfView,
} from 'hexalite';
import type { Hex, Cube, Offset, Point, HexGraph, SearchResult, Path } from 'hexalite';

const origin: Hex = hex(0, 0);
const cube: Cube = toCube(origin);
const offset: Offset = toOffset(origin, 'odd-r');
const point: Point = corners(origin, layout('pointy', 10))[0]!;
const map = new HexMap<number>([[origin, 1]]);
const set: HexSet = fieldOfView(origin, 2, h => map.get(h) === 0);
const graph: HexGraph = gridGraph(range(origin, 5), { blocked: h => !set.has(h) });
const result: SearchResult = aStar(graph, origin, hex(1, 0), { heuristic: distance });
const path: Path | null = findPath(graph, origin, hex(1, 0));
const cells: Hex[] = rectangle(3, 4, 'even-q');
const doubled: Hex = fromDoubled({ col: 2, row: 0 }, 'double-width');
void [cube, offset, point, result, path, cells, doubled];

const terrain = new HexMap<{ blocked: boolean; cost: number }>(
  range(origin, 5).map(h => [h, { blocked: false, cost: 1 }] as const),
);
terrain.set(hex(1, 0), { blocked: true, cost: 1 });
const terrainGraph = gridGraph(terrain.keys(), {
  blocked: h => terrain.get(h)!.blocked,
  cost: (_, to) => terrain.get(to)!.cost,
});
findPath(terrainGraph, origin, hex(3, -1), { heuristic: distance });

// @ts-expect-error Invalid coordinate system.
toOffset(origin, 'oddr');
// @ts-expect-error Invalid orientation.
layout('vertical');
// @ts-expect-error Map values preserve their declared type.
map.set(origin, 'terrain');
