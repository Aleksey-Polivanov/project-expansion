import test from 'node:test';
import assert from 'node:assert/strict';
import { Playground } from '../.example-test/examples/playground/model.js';
import { distance, equals, fromOffset, hex, HexSet, line, range } from '../dist/hexalite.js';

const options = { shape: 'rect', width: 12, height: 10, radius: 4 };
function stroke(model, ...cells) {
  model.beginStroke(); for (const cell of cells) model.paint(cell); model.endStroke(); model.solve();
}

test('playground generates rectangular, diamond, and round maps at requested sizes', () => {
  const model = new Playground(options);
  assert.equal(model.cells.length, 120);
  model.generate({ ...options, shape: 'diamond', width: 7, height: 5 });
  assert.equal(model.cells.length, 35);
  model.generate({ ...options, shape: 'round', radius: 4 });
  assert.equal(model.cells.length, 61);
  assert.ok(model.domain.has(model.start)); assert.ok(model.domain.has(model.goal));
  assert.ok(model.path);
  assert.throws(() => model.generate({ ...options, width: 0 }), RangeError);
  assert.throws(() => model.generate({ ...options, radius: 1.5 }), RangeError);
});

test('solid and ring brushes have distinct footprints, clipped at map edges', () => {
  const model = new Playground({ ...options, shape: 'round' });
  model.brushRadius = 2;
  assert.equal(model.footprint(hex(0, 0)).length, 19);
  model.brush = 'ring';
  const footprint = model.footprint(hex(0, 0));
  assert.equal(footprint.length, 12);
  assert.ok(footprint.every(h => distance(h, hex(0, 0)) === 2));
  const edge = model.footprint(hex(4, 0));
  assert.ok(edge.length < footprint.length);
  assert.ok(edge.every(h => model.domain.has(h)));
});

test('fast painting fills gaps between samples and undo restores the entire stroke', () => {
  const model = new Playground(options), a = hex(2, 2), b = hex(6, 2);
  stroke(model, a, b);
  assert.equal(model.blocked.size, line(a, b).length);
  assert.ok(line(a, b).every(h => model.blocked.has(h)));
  assert.ok(model.canUndo);
  model.undo(); assert.equal(model.blocked.size, 0); assert.equal(model.canUndo, false);
});

test('walkable brush erases obstacles and endpoints are protected from large brushes', () => {
  const model = new Playground({ ...options, shape: 'round' });
  model.brushRadius = 3;
  stroke(model, hex(0, 0));
  assert.ok(model.blocked.size > 0);
  stroke(model, model.start, model.goal);
  assert.ok(!model.blocked.has(model.start)); assert.ok(!model.blocked.has(model.goal));
  model.tool = 'walk';
  for (const h of model.cells) stroke(model, h);
  assert.equal(model.blocked.size, 0); assert.ok(model.path);
});

test('ring painting leaves its center walkable', () => {
  const model = new Playground({ ...options, shape: 'round' });
  model.brush = 'ring'; model.brushRadius = 2;
  stroke(model, hex(0, 0));
  assert.equal(model.blocked.size, 12); assert.equal(model.blocked.has(hex(0, 0)), false);
});

test('moving endpoints opens blocked cells and undo restores the previous terrain', () => {
  const model = new Playground(options), target = hex(3, 3), start = model.start;
  stroke(model, target); assert.ok(model.blocked.has(target));
  model.tool = 'start'; stroke(model, target);
  assert.deepEqual(model.start, target); assert.ok(!model.blocked.has(target));
  model.undo(); assert.deepEqual(model.start, start); assert.ok(model.blocked.has(target));
  const goal = model.goal;
  stroke(model, goal); assert.deepEqual(model.start, start); // Endpoints cannot overlap.
  model.tool = 'goal'; stroke(model, target);
  assert.deepEqual(model.goal, target); assert.ok(!model.blocked.has(target));
});

test('a complete wall reports no route and erasing a doorway restores a path', () => {
  const model = new Playground({ ...options, width: 9, height: 7 });
  for (let row = 0; row < 7; row++) stroke(model, fromOffset({ col: 4, row }, 'odd-r'));
  assert.equal(model.path, null);
  model.tool = 'walk'; stroke(model, fromOffset({ col: 4, row: 3 }, 'odd-r'));
  assert.ok(model.path);
  assert.ok(model.path.every(h => !model.blocked.has(h)));
});

test('all demo algorithms agree on optimal path length and avoid painted terrain', () => {
  const model = new Playground(options); model.loadObstacles();
  const costs = [];
  for (const algorithm of ['astar', 'dijkstra', 'bfs']) {
    model.algorithm = algorithm; model.solve(); assert.ok(model.path);
    costs.push(model.path.length - 1);
    assert.ok(equals(model.path[0], model.start)); assert.ok(equals(model.path.at(-1), model.goal));
    assert.ok(model.path.every(h => !model.blocked.has(h)));
    for (let i = 1; i < model.path.length; i++) assert.equal(distance(model.path[i - 1], model.path[i]), 1);
  }
  assert.equal(new Set(costs).size, 1);
});

test('regeneration clears terrain and undo history while clear terrain remains undoable', () => {
  const model = new Playground(options); model.loadObstacles();
  const before = new HexSet(model.blocked); assert.ok(before.size > 0);
  model.clear(); assert.equal(model.blocked.size, 0);
  model.undo(); assert.equal(model.blocked.size, before.size);
  assert.ok([...before].every(h => model.blocked.has(h)));
  model.generate({ ...options, shape: 'round' });
  assert.equal(model.blocked.size, 0); assert.equal(model.canUndo, false);
  assert.equal(model.cells.length, range(hex(0, 0), options.radius).length);
});

test('largest UI map dimensions support a path without changing cell count', () => {
  const model = new Playground({ ...options, width: 40, height: 32 });
  assert.equal(model.cells.length, 1280); assert.ok(model.path);
  model.generate({ ...options, shape: 'round', radius: 18 });
  assert.equal(model.cells.length, 1027); assert.ok(model.path);
});
