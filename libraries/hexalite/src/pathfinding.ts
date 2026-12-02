import { cell, equals, finite, neighbors, nonNegativeInteger } from './coordinates.js';
import type { Hex } from './coordinates.js';
import { HexMap, HexSet } from './storage.js';

export interface HexGraph {
  /** Must return a finite collection. Use this to implement portals or wrapped neighbors. */
  neighbors(h: Hex): Iterable<Hex>;
  /** Non-negative, finite edge weights. Defaults to one. */
  cost?(from: Hex, to: Hex): number;
  /** Optional domain check, including whether endpoints are passable. */
  contains?(h: Hex): boolean;
}
export interface GridGraphOptions {
  blocked?: (h: Hex) => boolean;
  cost?: (from: Hex, to: Hex) => number;
  /** Applied to neighbors before domain checks, e.g. h => wrapHexagon(h, 4). */
  wrap?: (h: Hex) => Hex;
}
/** Takes a snapshot of the map domain. Terrain callbacks remain live. */
export function gridGraph(cells: Iterable<Hex>, options: GridGraphOptions = {}): HexGraph {
  const domain = new HexSet(cells);
  const contains = (h: Hex): boolean => domain.has(h) && !(options.blocked?.(h) ?? false);
  return {
    contains,
    neighbors(h) {
      if (!contains(h)) return [];
      const candidates = neighbors(h).map(next => options.wrap ? options.wrap(next) : next);
      return new HexSet(candidates.filter(contains));
    },
    cost: options.cost ?? (() => 1),
  };
}
export interface SearchOptions {
  goal?: Hex;
  /** Inclusive movement budget. Infinity by default. */
  maxCost?: number;
  /** Throws if the expansion limit is exceeded; useful for unbounded graphs. */
  maxVisited?: number;
}
export interface AStarOptions extends Omit<SearchOptions, 'goal'> {
  /** Must be admissible, non-negative, and zero at the goal for shortest-path guarantees.
   * Defaults to zero, which is safe for any edge weights and topology.
   */
  heuristic?: (h: Hex, goal: Hex) => number;
}
export interface SearchResult {
  readonly start: Hex;
  readonly costs: HexMap<number>;
  readonly cameFrom: HexMap<Hex | null>;
  readonly reachedGoal: boolean;
  readonly expanded: number;
  /** Returns null when target was not reached; endpoints are included otherwise. */
  pathTo(target: Hex): Hex[] | null;
}
interface QueueEntry { h: Hex; cost: number; priority: number; order: number }
/** Stable binary minimum heap: O(log n) insertion/removal. */
class Frontier {
  private readonly items: QueueEntry[] = [];
  get size(): number { return this.items.length; }
  private before(a: QueueEntry, b: QueueEntry): boolean {
    return a.priority < b.priority || (a.priority === b.priority && a.order < b.order);
  }
  push(value: QueueEntry): void {
    const a = this.items; a.push(value); let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.before(value, a[parent]!)) break;
      a[i] = a[parent]!; i = parent;
    }
    a[i] = value;
  }
  pop(): QueueEntry {
    const a = this.items, result = a[0]!, tail = a.pop()!;
    if (a.length > 0) {
      let i = 0;
      while (i * 2 + 1 < a.length) {
        let child = i * 2 + 1;
        if (child + 1 < a.length && this.before(a[child + 1]!, a[child]!)) child++;
        if (!this.before(a[child]!, tail)) break;
        a[i] = a[child]!; i = child;
      }
      a[i] = tail;
    }
    return result;
  }
}
function search(graph: HexGraph, start: Hex, options: SearchOptions, unitCost: boolean, heuristic?: (h: Hex, goal: Hex) => number): SearchResult {
  cell(start); if (options.goal) cell(options.goal);
  const maxCost = options.maxCost ?? Infinity, maxVisited = options.maxVisited ?? Infinity;
  if (maxCost !== Infinity) { finite(maxCost, 'maxCost'); if (maxCost < 0) throw new RangeError('maxCost must be non-negative'); }
  if (maxVisited !== Infinity) { nonNegativeInteger(maxVisited, 'maxVisited'); }
  const costs = new HexMap<number>(), cameFrom = new HexMap<Hex | null>();
  const frontier = new Frontier(), fifo: QueueEntry[] = [];
  let head = 0, sequence = 0, expanded = 0, reachedGoal = false;
  const estimate = (h: Hex): number => {
    const value = options.goal && heuristic ? heuristic(h, options.goal) : 0;
    finite(value, 'heuristic'); if (value < 0) throw new RangeError('heuristic must be non-negative');
    if (options.goal && equals(h, options.goal) && value !== 0) throw new RangeError('heuristic must be zero at the goal');
    return value;
  };
  const enqueue = (h: Hex, cost: number): void => {
    const priority = cost + estimate(h); finite(priority, 'priority');
    const entry = { h, cost, priority, order: sequence++ };
    if (unitCost) fifo.push(entry); else frontier.push(entry);
  };
  if (!graph.contains || graph.contains(start)) {
    costs.set(start, 0); cameFrom.set(start, null); enqueue(start, 0);
  }
  while (unitCost ? head < fifo.length : frontier.size > 0) {
    const current = unitCost ? fifo[head++]! : frontier.pop();
    if (costs.get(current.h) !== current.cost) continue;
    if (expanded >= maxVisited) throw new RangeError('Search exceeded maxVisited');
    expanded++;
    if (options.goal && equals(current.h, options.goal)) { reachedGoal = true; break; }
    for (const next of graph.neighbors(current.h)) {
      cell(next); if (graph.contains && !graph.contains(next)) continue;
      const weight = unitCost ? 1 : (graph.cost?.(current.h, next) ?? 1);
      finite(weight, 'edge cost'); if (weight < 0) throw new RangeError('Edge costs must be non-negative');
      const cost = current.cost + weight; finite(cost, 'path cost');
      if (cost > maxCost) continue;
      const previous = costs.get(next);
      if (previous === undefined || cost < previous) {
        costs.set(next, cost); cameFrom.set(next, current.h); enqueue(next, cost);
      }
    }
  }
  return {
    start, costs, cameFrom, reachedGoal, expanded,
    pathTo(target) { return reconstructPath(cameFrom, start, target); },
  };
}
/** Unit-cost flood fill / shortest paths. Ignores graph.cost. */
export function breadthFirstSearch(graph: HexGraph, start: Hex, options: SearchOptions = {}): SearchResult {
  return search(graph, start, options, true);
}
/** Weighted movement range, or shortest path when goal is supplied. */
export function dijkstra(graph: HexGraph, start: Hex, options: SearchOptions = {}): SearchResult {
  return search(graph, start, options, false);
}
export function aStar(graph: HexGraph, start: Hex, goal: Hex, options: AStarOptions = {}): SearchResult {
  return search(graph, start, { ...options, goal }, false, options.heuristic);
}
export function reconstructPath(cameFrom: HexMap<Hex | null>, start: Hex, target: Hex): Hex[] | null {
  if (!cameFrom.has(target)) return null;
  const result: Hex[] = [], seen = new HexSet(); let cursor = target;
  while (true) {
    if (seen.has(cursor)) throw new Error('Cycle in path predecessors');
    seen.add(cursor); result.push(cursor);
    if (equals(cursor, start)) return result.reverse();
    const parent = cameFrom.get(cursor);
    if (parent == null) return null;
    cursor = parent;
  }
}
export interface Path { readonly cells: Hex[]; readonly cost: number }
export function findPath(graph: HexGraph, start: Hex, goal: Hex, options: AStarOptions = {}): Path | null {
  const result = aStar(graph, start, goal, options), cells = result.pathTo(goal);
  return cells ? { cells, cost: result.costs.get(goal)! } : null;
}
/** Unit-cost reachable cells including the start. */
export function reachable(graph: HexGraph, start: Hex, movement: number): HexSet {
  nonNegativeInteger(movement, 'movement');
  return new HexSet(breadthFirstSearch(graph, start, { maxCost: movement }).costs.keys());
}
