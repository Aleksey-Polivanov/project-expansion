import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../dist/hexalite.js';

const O = H.hex(0, 0);
const keySet = cells => new Set([...cells].map(H.hexKey));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const disk = H.range(O, 5);

test('axial, cube, arithmetic, distance, and invalid coordinates', () => {
  assert.deepEqual(H.toCube(H.hex(2, -3)), { q: 2, r: -3, s: 1 });
  assert.deepEqual(H.fromCube(H.cube(2, -3, 1)), H.hex(2, -3));
  assert.deepEqual(H.add(H.hex(1, 2), H.hex(3, -1)), H.hex(4, 1));
  assert.deepEqual(H.subtract(H.hex(4, 1), H.hex(3, -1)), H.hex(1, 2));
  assert.deepEqual(H.scale(H.hex(2, -1), 3), H.hex(6, -3));
  assert.equal(H.distance(H.hex(2, -3), H.hex(-2, 1)), 4);
  close(H.euclideanDistance(O, H.hex(1, 1)), Math.sqrt(3));
  assert.throws(() => H.cube(1, 2, 3), RangeError);
  assert.throws(() => H.hex(Infinity, 0), RangeError);
  assert.throws(() => H.hex(NaN, 0), RangeError);
  assert.deepEqual(H.hex(-0, -0), O);
});

test('all offset and doubled conversions round trip over positive and negative coordinates', () => {
  for (const h of disk) {
    for (const kind of ['odd-r', 'even-r', 'odd-q', 'even-q']) {
      assert.deepEqual(H.fromOffset(H.toOffset(h, kind), kind), h);
    }
    for (const kind of ['double-width', 'double-height']) {
      assert.deepEqual(H.fromDoubled(H.toDoubled(h, kind), kind), h);
    }
  }
  assert.deepEqual(H.toOffset(H.hex(0, -1), 'odd-r'), { col: -1, row: -1 });
  assert.deepEqual(H.toOffset(H.hex(0, -1), 'even-r'), { col: 0, row: -1 });
  assert.throws(() => H.fromDoubled({ col: 0, row: 1 }, 'double-width'), RangeError);
  assert.throws(() => H.toOffset(H.hex(0.2, 0), 'odd-r'), RangeError);
  assert.throws(() => H.fromOffset({ col: 0, row: 0 }, 'invalid'), RangeError);
});

test('neighbors and direction wrapping', () => {
  assert.equal(keySet(H.neighbors(O)).size, 6);
  assert.deepEqual(H.direction(-1), H.direction(5));
  assert.deepEqual(H.direction(6), H.direction(0));
  for (let i = 0; i < 6; i++) {
    assert.equal(H.length(H.neighbor(O, i)), 1);
    assert.equal(H.length(H.diagonalNeighbor(O, i)), 2);
    assert.deepEqual(H.neighbor(H.neighbor(O, i), i + 3), O);
  }
  assert.throws(() => H.direction(0.5), RangeError);
});

test('rotation and reflection preserve distance and invert around arbitrary centers', () => {
  const center = H.hex(3, -2);
  assert.deepEqual(H.rotate(H.hex(1, 0)), H.hex(0, 1));
  for (const h of disk) {
    for (let steps = -6; steps <= 6; steps++) {
      const rotated = H.rotate(h, steps, center);
      assert.equal(H.distance(rotated, center), H.distance(h, center));
      assert.deepEqual(H.rotate(rotated, -steps, center), h);
    }
    for (const axis of ['q', 'r', 's']) {
      const reflected = H.reflect(h, axis, center);
      assert.equal(H.distance(reflected, center), H.distance(h, center));
      assert.deepEqual(H.reflect(reflected, axis, center), h);
    }
  }
});

test('rounding picks the nearest center in cube space', () => {
  for (let q = -2.1; q < 2; q += 0.17) for (let r = -2.1; r < 2; r += 0.23) {
    const fractional = H.hex(q, r), rounded = H.round(fractional);
    const d = H.euclideanDistance(fractional, rounded);
    for (const n of H.neighbors(rounded)) assert.ok(d <= H.euclideanDistance(fractional, n) + 1e-10);
  }
  assert.deepEqual(H.lerp(O, H.hex(4, -2), 0.5), H.hex(2, -1));
});

test('lines include endpoints, stay contiguous, and resolve reversed ties consistently', () => {
  for (const a of H.range(O, 2)) for (const b of disk) {
    const line = H.line(a, b);
    assert.equal(line.length, H.distance(a, b) + 1);
    assert.deepEqual(line[0], a);
    assert.deepEqual(line.at(-1), b);
    assert.deepEqual(H.line(b, a).reverse(), line);
    for (let i = 1; i < line.length; i++) assert.equal(H.distance(line[i - 1], line[i]), 1);
  }
});

test('geometry dimensions, area, angles, and polygon bounds', () => {
  const pointy = H.geometry(10), flat = H.geometry(10, 'flat');
  close(pointy.width, Math.sqrt(3) * 10); assert.equal(pointy.height, 20);
  assert.equal(pointy.verticalSpacing, 15); assert.equal(flat.horizontalSpacing, 15);
  assert.equal(flat.width, 20); close(flat.height, pointy.width);
  close(pointy.area, 150 * Math.sqrt(3)); close(H.cornerAngle(0), Math.PI / 6);
  for (const orientation of ['pointy', 'flat']) {
    const l = H.layout(orientation, 10), points = H.corners(O, l), bounds = H.polygonBounds(O, l);
    assert.equal(points.length, 6);
    for (let i = 0; i < 6; i++) {
      close(Math.hypot(points[i].x, points[i].y), 10);
      close(Math.hypot(points[i].x - points[(i + 1) % 6].x, points[i].y - points[(i + 1) % 6].y), 10);
    }
    close(bounds.max.x - bounds.min.x, H.geometry(10, orientation).width);
    close(bounds.max.y - bounds.min.y, H.geometry(10, orientation).height);
  }
  assert.throws(() => H.geometry(0), RangeError);
  assert.throws(() => H.layout('pointy', { x: 1, y: 0 }), RangeError);
});

test('pixel transforms invert for both orientations, stretched cells, flipped axes, and translated origins', () => {
  for (const orientation of ['pointy', 'flat']) for (const size of [12, { x: 7, y: 13 }, { x: 7, y: -13 }]) {
    const l = H.layout(orientation, size, { x: 100, y: -200 });
    for (const h of disk) {
      assert.deepEqual(H.pixelToHex(H.hexToPixel(h, l), l), h);
      const fractional = H.add(h, H.hex(0.1, -0.2));
      const roundTrip = H.pixelToFractionalHex(H.hexToPixel(fractional, l), l);
      close(roundTrip.q, fractional.q); close(roundTrip.r, fractional.r);
    }
  }
});

test('ranges, rings, and spirals have expected counts, unique cells, and distances', () => {
  const center = H.hex(4, -3);
  for (let radius = 0; radius <= 8; radius++) {
    const range = H.range(center, radius), ring = H.ring(center, radius), spiral = H.spiral(center, radius);
    assert.equal(range.length, 1 + 3 * radius * (radius + 1));
    assert.equal(ring.length, radius === 0 ? 1 : 6 * radius);
    assert.equal(keySet(range).size, range.length); assert.equal(keySet(ring).size, ring.length);
    assert.deepEqual(keySet(spiral), keySet(range));
    for (const h of ring) assert.equal(H.distance(h, center), radius);
  }
  assert.throws(() => H.range(O, -1), RangeError);
  assert.throws(() => H.ring(O, 0.5), RangeError);
});

test('range intersection agrees with independent distance filtering', () => {
  for (const b of disk) for (let radius = 0; radius <= 4; radius++) {
    const expected = H.range(O, 3).filter(h => H.distance(h, b) <= radius);
    assert.deepEqual(keySet(H.rangeIntersection(O, 3, b, radius)), keySet(expected));
  }
  assert.equal(H.rangeIntersection(O, 1, H.hex(10, 10), 1).length, 0);
});

test('shape generators and rectangular array indexing', () => {
  const origin = H.hex(-3, 4);
  assert.equal(H.rhombus(4, 3).length, 12);
  assert.equal(H.triangle(4).length, 10); assert.equal(H.triangle(0).length, 0);
  assert.equal(H.rectangle(0, 3).length, 0);
  for (const kind of ['odd-r', 'even-r', 'odd-q', 'even-q']) {
    const cells = H.rectangle(4, 3, kind, origin);
    assert.equal(keySet(cells).size, 12);
    cells.forEach((h, i) => assert.deepEqual(H.toOffset(H.subtract(h, origin), kind), { col: i % 4, row: Math.floor(i / 4) }));
  }
});

test('sparse storage uses coordinate value and supports undefined', () => {
  const map = new H.HexMap([[H.hex(1, 2), 'a']]);
  assert.equal(map.get(H.hex(1, 2)), 'a');
  map.set(H.hex(1, 2), 'b'); assert.equal(map.size, 1);
  map.set(O, undefined); assert.equal(map.has(O), true);
  assert.deepEqual([...map.values()], ['b', undefined]);
  assert.equal([...map].length, 2); assert.equal(map.delete(H.hex(1, 2)), true);
  map.clear(); assert.equal(map.size, 0);
  const set = new H.HexSet([O, H.hex(0, 0)]); assert.equal(set.size, 1);
  assert.equal(set.delete(O), true); set.add(O); set.clear(); assert.equal(set.size, 0);
  assert.deepEqual(H.hexFromKey('-2,3'), H.hex(-2, 3));
  assert.throws(() => H.hexFromKey('1,2,3'), RangeError);
  assert.throws(() => H.hexKey(H.hex(0.5, 0)), RangeError);
});

test('rectangular wraps are canonical and each seam has an inverse neighbor', () => {
  for (const kind of ['odd-r', 'even-r', 'odd-q', 'even-q']) {
    const cells = H.rectangle(6, 4, kind), domain = new H.HexSet(cells);
    const wrap = h => H.wrapRectangle(h, 6, 4, kind);
    for (const h of cells) for (let i = 0; i < 6; i++) {
      const n = wrap(H.neighbor(h, i)); assert.ok(domain.has(n));
      assert.deepEqual(wrap(H.neighbor(n, i + 3)), h);
    }
    for (const h of disk) assert.deepEqual(wrap(wrap(h)), wrap(h));
  }
  assert.throws(() => H.wrapRectangle(O, 4, 3), RangeError);
  assert.throws(() => H.wrapRectangle(O, 0, 4), RangeError);
});

test('hexagonal wrapping handles distant coordinates and every seam', () => {
  const center = H.hex(5, -8);
  for (let radius = 0; radius <= 5; radius++) {
    const domain = new H.HexSet(H.range(center, radius));
    const wrap = h => H.wrapHexagon(h, radius, center);
    for (let q = -50; q <= 50; q += 3) for (let r = -50; r <= 50; r += 3) {
      const wrapped = wrap(H.hex(q, r)); assert.ok(domain.has(wrapped)); assert.deepEqual(wrap(wrapped), wrapped);
      const shifted = H.add(H.hex(q, r), H.hex(2 * radius + 1, -radius));
      assert.deepEqual(wrap(shifted), wrapped);
    }
    for (const h of domain) for (let i = 0; i < 6; i++) {
      const n = wrap(H.neighbor(h, i));
      assert.deepEqual(wrap(H.neighbor(n, i + 3)), h);
    }
  }
});

test('visibility sees walls and hides cells behind them', () => {
  const wall = H.hex(1, 0), blocks = h => H.equals(h, wall);
  assert.ok(H.lineOfSight(O, wall, blocks));
  assert.equal(H.lineOfSight(O, H.hex(2, 0), blocks), false);
  assert.ok(H.lineOfSight(O, H.hex(0, 2), blocks));
  assert.ok(H.lineOfSight(O, O, () => true));
  const visible = H.fieldOfView(O, 3, blocks);
  assert.ok(visible.has(O)); assert.ok(visible.has(wall)); assert.ok(!visible.has(H.hex(2, 0)));
  assert.deepEqual(keySet(H.fieldOfView(O, 3, () => false)), keySet(H.range(O, 3)));
});

test('BFS, Dijkstra, A*, and movement budgets on an open grid', () => {
  const graph = H.gridGraph(disk), goal = H.hex(4, -2);
  const bfs = H.breadthFirstSearch(graph, O), weighted = H.dijkstra(graph, O);
  for (const h of disk) {
    assert.equal(bfs.costs.get(h), H.distance(O, h));
    assert.equal(weighted.costs.get(h), H.distance(O, h));
  }
  const astar = H.aStar(graph, O, goal, { heuristic: H.distance });
  assert.ok(astar.reachedGoal); assert.equal(astar.costs.get(goal), 4);
  assert.equal(astar.pathTo(goal).length, 5); assert.ok(astar.expanded < weighted.expanded);
  assert.deepEqual(keySet(H.reachable(graph, O, 2)), keySet(H.range(O, 2)));
  assert.equal(H.findPath(graph, O, goal).cost, 4);
  assert.deepEqual(H.findPath(graph, O, O), { cells: [O], cost: 0 });
});

test('obstacles, blocked endpoints, unreachable goals, and expansion limits', () => {
  const goal = H.hex(2, 0), blocked = new H.HexSet(H.neighbors(goal));
  const graph = H.gridGraph(disk, { blocked: h => blocked.has(h) });
  assert.equal(H.findPath(graph, O, goal), null);
  assert.equal(H.findPath(graph, H.hex(100, 0), O), null);
  assert.equal(H.findPath(graph, O, H.hex(1, 0)), null);
  assert.equal(H.reachable(graph, H.hex(1, 0), 3).size, 0);
  assert.throws(() => H.dijkstra(H.gridGraph(disk), O, { maxVisited: 2 }), /maxVisited/);
  assert.throws(() => H.dijkstra(graph, O, { maxCost: -1 }), RangeError);
  assert.throws(() => H.reachable(graph, O, 1.5), RangeError);
});

test('weighted paths prefer a longer cheaper detour, while BFS ignores weights', () => {
  const expensive = H.hex(1, 0), goal = H.hex(2, 0);
  const graph = H.gridGraph(H.range(O, 3), { cost: (_, to) => H.equals(to, expensive) ? 20 : 1 });
  const path = H.findPath(graph, O, goal, { heuristic: H.distance });
  assert.equal(path.cost, 3); assert.equal(path.cells.length, 4);
  assert.ok(!path.cells.some(h => H.equals(h, expensive)));
  assert.equal(H.breadthFirstSearch(graph, O, { goal }).costs.get(goal), 2);
  const budget = H.dijkstra(graph, O, { maxCost: 2 });
  assert.equal(budget.costs.has(expensive), false); assert.equal(budget.costs.has(goal), false);
});

test('wrapped search uses custom topology and a safe zero heuristic', () => {
  const cells = H.range(O, 3), wrap = h => H.wrapHexagon(h, 3);
  const graph = H.gridGraph(cells, { wrap });
  const start = H.hex(3, 0), goal = wrap(H.neighbor(start, 0));
  assert.ok(H.distance(start, goal) > 1);
  assert.equal(H.findPath(graph, start, goal).cost, 1);
});

test('zero and fractional costs, directed portals, stale queue entries, and invalid weights', () => {
  const a = H.hex(1, 0), b = H.hex(2, 0), goal = H.hex(10, 0);
  const links = new H.HexMap([[O, [[a, 4], [b, 0.25]]], [b, [[a, 0.25]]], [a, [[goal, 0]]], [goal, []]]);
  const graph = { neighbors: h => links.get(h).map(([next]) => next), cost: (h, n) => links.get(h).find(([next]) => H.equals(n, next))[1] };
  const result = H.dijkstra(graph, O);
  assert.equal(result.costs.get(goal), 0.5);
  assert.deepEqual(result.pathTo(goal), [O, b, a, goal]);
  assert.equal(H.findPath(graph, O, goal).cost, 0.5);
  assert.equal(H.findPath(graph, goal, O), null);
  for (const cost of [-1, Infinity, NaN]) {
    assert.throws(() => H.dijkstra(H.gridGraph(H.range(O, 1), { cost: () => cost }), O), RangeError);
  }
  assert.throws(() => H.aStar(H.gridGraph(disk), O, a, { heuristic: () => -1 }), RangeError);
  assert.throws(() => H.aStar(H.gridGraph(disk), O, O, { heuristic: () => 1 }), RangeError);
});

test('A* reopens a node when an admissible inconsistent heuristic finds a cheaper route', () => {
  const a = H.hex(1, 0), b = H.hex(2, 0), goal = H.hex(10, 0);
  const links = new H.HexMap([[O, [[a, 3], [b, 1]]], [b, [[a, 1], [goal, 100]]], [a, [[goal, 2]]], [goal, []]]);
  const graph = {
    neighbors: h => links.get(h).map(([next]) => next),
    cost: (h, n) => links.get(h).find(([next]) => H.equals(n, next))[1],
  };
  const result = H.aStar(graph, O, goal, { heuristic: h => H.equals(h, b) ? 3 : 0 });
  assert.equal(result.costs.get(goal), 4);
  assert.deepEqual(result.pathTo(goal), [O, b, a, goal]);
  assert.equal(result.expanded, 5);
});

test('random directed weighted maps agree with independent Bellman-Ford distances', () => {
  let state = 91827;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
  const cells = H.range(O, 3);
  for (let trial = 0; trial < 20; trial++) {
    const edges = new Map();
    const domain = new H.HexSet(cells);
    for (const h of cells) for (const n of H.neighbors(h)) {
      if (domain.has(n) && random() > 0.25) edges.set(`${H.hexKey(h)}:${H.hexKey(n)}`, Math.floor(random() * 9) / 4);
    }
    const graph = {
      neighbors: h => H.neighbors(h).filter(n => edges.has(`${H.hexKey(h)}:${H.hexKey(n)}`)),
      cost: (h, n) => edges.get(`${H.hexKey(h)}:${H.hexKey(n)}`),
    };
    const expected = new H.HexMap([[O, 0]]);
    for (let pass = 1; pass < cells.length; pass++) {
      let changed = false;
      for (const h of cells) for (const n of graph.neighbors(h)) {
        const cost = (expected.get(h) ?? Infinity) + graph.cost(h, n);
        if (cost < (expected.get(n) ?? Infinity)) { expected.set(n, cost); changed = true; }
      }
      if (!changed) break;
    }
    const actual = H.dijkstra(graph, O);
    for (const h of cells) {
      assert.equal(actual.costs.get(h), expected.get(h));
      const path = H.findPath(graph, O, h);
      assert.equal(path?.cost, expected.get(h));
      if (path) {
        let sum = 0;
        for (let i = 1; i < path.cells.length; i++) sum += graph.cost(path.cells[i - 1], path.cells[i]);
        assert.equal(sum, path.cost);
      }
    }
  }
});
