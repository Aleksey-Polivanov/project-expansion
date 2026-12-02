import {
  aStar, breadthFirstSearch, dijkstra, distance, equals, gridGraph, hex,
  HexSet, line, range, rectangle, rhombus, ring, toOffset,
} from '../../src/index.js';
import type { Hex, SearchResult } from '../../src/index.js';

export type Shape = 'rect' | 'diamond' | 'round';
export type Tool = 'block' | 'walk' | 'start' | 'goal';
export type Brush = 'solid' | 'ring';
export type Algorithm = 'astar' | 'dijkstra' | 'bfs';
export interface MapOptions { shape: Shape; width: number; height: number; radius: number }
interface Snapshot { blocked: Hex[]; start: Hex; goal: Hex }

/** Example state delegates all grid math and search to hexalite. */
export class Playground {
  cells: Hex[] = [];
  domain = new HexSet();
  blocked = new HexSet();
  start: Hex = hex(0, 0);
  goal: Hex = hex(1, 0);
  tool: Tool = 'block';
  brush: Brush = 'solid';
  brushRadius = 0;
  algorithm: Algorithm = 'astar';
  result!: SearchResult;
  path: Hex[] | null = null;
  private history: Snapshot[] = [];
  private stroke: Snapshot | null = null;
  private last: Hex | null = null;
  options: MapOptions;

  constructor(options: MapOptions = { shape: 'rect', width: 24, height: 16, radius: 9 }) {
    this.options = { ...options }; this.generate(options);
  }
  get canUndo(): boolean { return this.history.length > 0; }
  generate(options: MapOptions): void {
    for (const [name, value] of Object.entries({ width: options.width, height: options.height, radius: options.radius })) {
      if (!Number.isInteger(value) || value < 1 || value > 48) throw new RangeError(`${name} must be an integer from 1 to 48`);
    }
    this.options = { ...options };
    switch (options.shape) {
      case 'rect': this.cells = rectangle(options.width, options.height); break;
      case 'diamond': this.cells = rhombus(options.width, options.height); break;
      case 'round': this.cells = range(hex(0, 0), options.radius); break;
      default: throw new RangeError('Unknown map shape');
    }
    this.domain = new HexSet(this.cells); this.blocked = new HexSet();
    this.start = this.cells[0]!;
    // Pick the opposite side of the map without relying on array traversal order.
    this.goal = this.cells.reduce((best, h) => distance(h, this.start) > distance(best, this.start) ? h : best, this.start);
    this.history = []; this.stroke = null; this.last = null; this.solve();
  }
  footprint(center: Hex): Hex[] {
    const area = this.tool === 'start' || this.tool === 'goal' ? [center]
      : this.brush === 'solid' ? range(center, this.brushRadius) : ring(center, this.brushRadius);
    return area.filter(h => this.domain.has(h));
  }
  beginStroke(): void { this.stroke = this.snapshot(); this.last = null; }
  paint(center: Hex): void {
    if (!this.domain.has(center)) { this.last = null; return; }
    if (this.tool === 'start' || this.tool === 'goal') {
      if (equals(center, this.tool === 'start' ? this.goal : this.start)) return;
      this[this.tool] = center; this.blocked.delete(center);
    } else {
      // Interpolate between pointer samples so fast dragging leaves no holes.
      for (const sample of this.last ? line(this.last, center) : [center]) {
        for (const h of this.footprint(sample)) {
          if (equals(h, this.start) || equals(h, this.goal)) continue;
          if (this.tool === 'block') this.blocked.add(h); else this.blocked.delete(h);
        }
      }
    }
    this.last = center;
  }
  endStroke(): void {
    if (this.stroke && !this.matches(this.stroke)) this.pushHistory(this.stroke);
    this.stroke = null; this.last = null;
  }
  clear(): void {
    if (this.blocked.size === 0) return;
    this.pushHistory(this.snapshot()); this.blocked.clear(); this.solve();
  }
  undo(): void {
    const snapshot = this.history.pop();
    if (!snapshot) return;
    this.blocked = new HexSet(snapshot.blocked); this.start = snapshot.start; this.goal = snapshot.goal; this.solve();
  }
  /** A repeatable obstacle arrangement to explore immediately. */
  loadObstacles(): void {
    this.pushHistory(this.snapshot()); this.blocked.clear();
    for (const h of this.cells) {
      const { col, row } = toOffset(h, 'odd-r');
      const obstacle = this.options.shape === 'rect'
        ? (col === Math.floor(this.options.width * 0.38) && row !== Math.floor(this.options.height * 0.65))
          || (col === Math.floor(this.options.width * 0.67) && row !== Math.floor(this.options.height * 0.3))
        : (h.q === Math.floor((this.start.q + this.goal.q) / 2) && h.r % 5 !== 0);
      if (obstacle && !equals(h, this.start) && !equals(h, this.goal)) this.blocked.add(h);
    }
    this.solve();
  }
  solve(): void {
    const graph = gridGraph(this.cells, { blocked: h => this.blocked.has(h) });
    this.result = this.algorithm === 'astar'
      ? aStar(graph, this.start, this.goal, { heuristic: distance })
      : this.algorithm === 'dijkstra'
        ? dijkstra(graph, this.start, { goal: this.goal })
        : breadthFirstSearch(graph, this.start, { goal: this.goal });
    this.path = this.result.pathTo(this.goal);
  }
  private snapshot(): Snapshot { return { blocked: [...this.blocked], start: this.start, goal: this.goal }; }
  private matches(s: Snapshot): boolean {
    return equals(s.start, this.start) && equals(s.goal, this.goal)
      && s.blocked.length === this.blocked.size && s.blocked.every(h => this.blocked.has(h));
  }
  private pushHistory(snapshot: Snapshot): void {
    this.history.push(snapshot); if (this.history.length > 50) this.history.shift();
  }
}
