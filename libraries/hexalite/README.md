# hexalite

A renderer-independent TypeScript hex-grid library, covering the topics in Amit Patel's [Hexagonal Grids guide at Red Blob Games](https://www.redblobgames.com/grids/hexagons/), from geometry through pathfinding. The [implementation guide](https://www.redblobgames.com/grids/hexagons/implementation.html) and [A* guide](https://www.redblobgames.com/pathfinding/a-star/implementation.html) are additional references. These articles supply the mathematical foundation; this package provides its own functional API, storage, graph adapters, validation, and tests.

## Build and test

Requires Node.js 20.x (20.19+) or Node.js 22.12+ as supported by Vite. Run inside `libraries/hexalite`:

```sh
npm ci
npm run build
npm test
```

The standalone build produces an ES module (`dist/hexalite.js`), source maps, and TypeScript declarations (`dist/index.d.ts`). It has no runtime dependencies and requires no root package or application build. Sources are included in the package for declaration-map navigation.

`npm run typecheck` checks source types. `npm run build:watch` watches and rebuilds JavaScript; run the full build to regenerate declarations. `npm test` builds, checks the declarations as a package consumer, and runs Node's test runner, including randomized shortest-path comparisons against Bellman-Ford.

To consume it from another local npm package, add `"hexalite": "file:../path/to/libraries/hexalite"` to its dependencies after building this library.

## Quick start

### Interactive map example

```sh
npm run dev:example
```

Open the printed URL (normally `http://127.0.0.1:5173/`). The example lives in `examples/playground` and imports the library source directly, so library edits update through Vite.

- Choose **Rect**, **Diamond** (an axial rhombus), or **Round** (a hexagonal disk). Set width/height or radius and press **Generate map**. Generation resets terrain and undo history.
- Paint **Blocked** or **Walkable** terrain by clicking or dragging. Solid and ring brushes support radii 0–3, with a live footprint preview. Fast strokes interpolate between sampled cells. Start and goal stay walkable.
- Choose **Start** or **Goal**, then click a cell to move that endpoint. This opens its terrain if necessary. Endpoints cannot occupy the same cell.
- Paths update automatically. Compare A*, Dijkstra, and BFS; toggle discovered cells or axial coordinates. **Load obstacles** adds a repeatable layout, **Clear terrain** removes obstacles, and **Undo** reverses a stroke, clear, obstacle load, or endpoint move (up to 50 edits).
- Scroll to zoom, middle-drag to pan, or use **Fit**. Coordinates appear only when zoomed in enough to remain readable.
- Keyboard: **B** blocked, **W** walkable, **S** start, **G** goal, **F** fit, **Ctrl/Cmd+Z** undo. Focus the canvas, use arrow keys to move a cell cursor, and press **Enter** or **Space** to apply the tool.

`npm run build:example` builds a standalone static example into `example-dist/`; `npm run preview:example` serves that build. The example has its own Vite configuration and does not replace the library build in `dist/`. `npm test` also checks the example's TypeScript and tests its generation, brushes, undo, endpoint placement, and routing model.

### Library usage

```ts
import {
  hex, range, layout, hexToPixel, pixelToHex, corners,
  HexMap, gridGraph, findPath, distance, dijkstra, fieldOfView,
} from 'hexalite';

const origin = hex(0, 0);
const terrain = new HexMap<{ blocked: boolean; cost: number }>(
  range(origin, 5).map(h => [h, { blocked: false, cost: 1 }] as const),
);
terrain.set(hex(1, 0), { blocked: true, cost: 1 });

const view = layout('pointy', 24, { x: 320, y: 240 });
const center = hexToPixel(hex(2, -1), view);
const polygon = corners(hex(2, -1), view);
const selected = pixelToHex({ x: 360, y: 250 }, view);

const graph = gridGraph(terrain.keys(), {
  blocked: h => terrain.get(h)!.blocked,
  cost: (_, to) => terrain.get(to)!.cost,
});
// Axial distance is admissible here because every move costs at least one.
const path = findPath(graph, origin, hex(3, -1), { heuristic: distance });
// path is { cells: Hex[], cost: number }, or null when unreachable.
const movement = dijkstra(graph, origin, { maxCost: 4 }).costs;
const visible = fieldOfView(origin, 5, h => terrain.get(h)?.blocked ?? true);
```

## Conventions

- `Hex` stores axial `q, r`; the cube component is `s = -q - r`. Coordinates are plain readonly TypeScript interfaces. `hex(q, r)` rejects non-finite values. Arithmetic, interpolation, and layout accept fractions; grid enumeration, keys, conversions, and search require safe integer coordinates.
- Layouts use a downward screen y-axis by default. Negative `size.y` flips it upward. The size is the center-to-corner radius, or independent x/y scales for stretched hexes. The origin is the pixel center of hex `(0,0)`.
- Neighbor indices are `(1,0), (1,-1), (0,-1), (-1,0), (-1,1), (0,1)`. Integer indices wrap modulo six. Positive rotation steps turn clockwise in default layouts.
- Line endpoints are included. A canonical endpoint order and a small nudge choose one side of an exact edge tie consistently in both directions. This is a single-cell-wide line, rather than a supercover of every touched cell.
- Radius zero contains the center. Negative or fractional radii and dimensions throw. Shape dimensions count cells, so a triangle of side 4 contains 10 cells.

## API by guide topic

All public exports are available from `hexalite`. Source modules organize the implementation; callers use the package entry point.

| Topic | Exports |
| --- | --- |
| Geometry and angles | `geometry(radius, orientation?)`, `cornerAngle(index, orientation?)`, `corners(hex, layout)`, `polygonBounds(hex, layout)` |
| Coordinates | `hex(q, r)`, `cube(q, r, s?)`, `toCube`, `fromCube`, `equals`, `add`, `subtract`, `scale` |
| Offset conversions | `toOffset(hex, kind)`, `fromOffset(offset, kind)` with `odd-r`, `even-r`, `odd-q`, `even-q` |
| Doubled conversions | `toDoubled(hex, kind)`, `fromDoubled(offset, kind)` with `double-width`, `double-height` |
| Neighbors and diagonals | `direction(index)`, `neighbor(hex, index)`, `neighbors(hex)`, `diagonalNeighbor(hex, index)` |
| Distances | `length(hex)`, `distance(a, b)`, `euclideanDistance(a, b)` in adjacent-center units |
| Lines and rounding | `lerp(a, b, t)`, `round(hex)`, `line(a, b)` |
| Coordinate ranges | `range(center, radius)`, `rangeIntersection(a, aRadius, b, bRadius)` |
| General range intersections | `rangeBounds`, `intersectBounds`, lazy `cellsInBounds` with q/r/s minimum and maximum constraints |
| Rotation and reflection | `rotate(hex, steps?, center?)`, `reflect(hex, axis, center?)` with `q`, `r`, `s` axes |
| Rings and spirals | `ring(center, radius)`, `spiral(center, radius)` |
| Field of view | `lineOfSight(from, to, blocks)`, `fieldOfView(origin, radius, blocks)` |
| Pixel conversion | `layout(orientation?, size?, origin?)`, `hexToPixel`, `pixelToFractionalHex`, `pixelToHex` |
| Map storage and shapes | `HexMap<T>`, `HexSet`, `hexKey`, `hexFromKey`, `range`, `rectangle`, `rhombus`, `triangle` |
| Wraparound maps | `wrapRectangle(hex, width, height, kind?, origin?)`, `wrapHexagon(hex, radius, center?)` |
| Movement and pathfinding | `gridGraph`, `reachable`, `breadthFirstSearch`, `dijkstra`, `aStar`, `findPath`, `reconstructPath` |

`HexMap` and `HexSet` compare coordinates by value, including newly allocated objects. `HexMap` exposes `get`, `set`, `has`, `delete`, `clear`, `size`, `keys`, `values`, and iterable entries. `HexSet` exposes `add`, `has`, `delete`, `clear`, `size`, and iteration. For dense rectangular array storage, convert cells to offset coordinates and index with `row * width + col`; `rectangle` generates that same row-major order. Rectangle and shape origins translate axial coordinates.

## Visibility

Visibility casts center-to-center rays to each cell in range. Source and target cells do not block their own ray, so a wall is visible and cells behind it are hidden. The origin remains visible even when opaque. Supply a `blocks` callback to define walls and any map boundary behavior. This simple algorithm takes O(radius³) time and chooses one deterministic ray at edge ties; it does not implement partial-cell or polygon visibility.

## Search and movement

`gridGraph(cells, { blocked?, cost?, wrap? })` snapshots the cell domain and reads terrain callbacks during search. It excludes blocked cells, including blocked endpoints. Custom graphs can implement `HexGraph` directly for directed edges, portals, or other topologies. Graph callbacks must remain consistent during a search. Edge costs must be finite and non-negative; zero and fractional costs are supported.

- `breadthFirstSearch(graph, start, options?)` finds unit-cost paths and ignores `graph.cost`.
- `reachable(graph, start, movement)` returns a `HexSet` of cells reachable within a whole number of unit-cost moves, including the start when passable.
- `dijkstra(graph, start, { goal?, maxCost?, maxVisited? })` computes weighted paths or a weighted movement range.
- `aStar(graph, start, goal, { heuristic?, maxCost?, maxVisited? })` searches toward a goal. Its default heuristic is zero, which is safe for arbitrary weights, portals, and wrapped maps. On a normal adjacent grid with a minimum step cost `m`, use `(h, goal) => distance(h, goal) * m`. The supplied heuristic must never overestimate remaining cost, must be non-negative, and must be zero at the goal.
- `findPath` takes the same arguments as `aStar` and returns `{ cells, cost }` or `null`. Paths include both endpoints; start equal to goal yields one cell and cost zero.

Search results contain `start`, `costs: HexMap<number>`, `cameFrom: HexMap<Hex | null>`, `reachedGoal`, `expanded`, and `pathTo(target)`. A goal search stops when it removes the goal from the frontier; costs for other discovered cells may still be tentative. A search without a goal computes the entire reachable region within `maxCost`. Unreachable targets return `null` from `pathTo`.

Searches need a finite reachable domain or explicit bounds. For an unbounded custom graph, use a finite `maxCost` with positive step costs, or `maxVisited`. Exceeding `maxVisited` throws rather than returning an apparently complete result. Dijkstra and A* use a stable binary heap; BFS uses a FIFO queue.

## Wraparound maps

`wrapHexagon` canonicalizes any integer coordinate into a regular hexagonal map. `wrapRectangle` canonicalizes coordinates in an offset rectangle. A seamless offset torus needs an even staggered dimension: even height for `odd-r`/`even-r`, or even width for `odd-q`/`even-q`; unsupported dimensions throw.

```ts
import { hex, range, wrapHexagon, gridGraph, findPath } from 'hexalite';

const radius = 4;
const graph = gridGraph(range(hex(0, 0), radius), {
  wrap: h => wrapHexagon(h, radius),
});
const path = findPath(graph, hex(4, 0), hex(-4, 4));
```

Use the default zero heuristic for wrapped pathfinding unless you supply an admissible topology-aware heuristic. Ordinary axial distance can overestimate across a seam.
