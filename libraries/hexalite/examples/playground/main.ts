import './style.css';
import { corners, equals, hexKey, hexToPixel, layout, neighbor, pixelToHex, polygonBounds } from '../../src/index.js';
import type { Hex, Layout, Point } from '../../src/index.js';
import { Playground } from './model.js';
import type { Algorithm, Brush, Shape, Tool } from './model.js';

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element: ${selector}`);
  return found;
}
const canvas = element<HTMLCanvasElement>('#map');
const context = canvas.getContext('2d');
if (!context) throw new Error('This example needs Canvas 2D support.');
const ctx: CanvasRenderingContext2D = context;
const stage = element('#map-stage');
const model = new Playground();
model.loadObstacles();

const widthInput = element<HTMLInputElement>('#map-width');
const heightInput = element<HTMLInputElement>('#map-height');
const radiusInput = element<HTMLInputElement>('#map-radius');
const brushRadius = element<HTMLInputElement>('#brush-radius');
const showSearch = element<HTMLInputElement>('#show-search');
const showCoordinates = element<HTMLInputElement>('#show-coordinates');
const undoButton = element<HTMLButtonElement>('#undo');
const titleByShape = { rect: 'Rectangular grid', diamond: 'Diamond grid', round: 'Round grid' };
const nameByTool = { block: 'Blocked brush', walk: 'Walkable brush', start: 'Place start', goal: 'Place goal' };
let selectedShape: Shape = 'rect';
let hover: Hex | null = null;
let pointer: number | null = null;
let pan: { id: number; previous: Point } | null = null;
let view: Layout = layout();
let fitView: Layout = view;
let zoom = 1;
let sceneWidth = 1, sceneHeight = 1;
let frame = 0, needsSolve = false;

function schedule(solve = false): void {
  needsSolve ||= solve;
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (needsSolve) { model.solve(); needsSolve = false; updateStats(); }
    draw();
  });
}
function updateStats(): void {
  element('#map-title').textContent = titleByShape[model.options.shape];
  element('#map-description').textContent = `${model.cells.length.toLocaleString()} cells · pointy-top hexes`;
  element('#walkable-count').textContent = String(model.cells.length - model.blocked.size);
  element('#blocked-count').textContent = String(model.blocked.size);
  undoButton.disabled = !model.canUndo;
  element<HTMLButtonElement>('#clear').disabled = model.blocked.size === 0;
  const status = element('#path-status'), found = model.path !== null;
  status.classList.toggle('no-path', !found);
  element('.status-symbol').textContent = found ? '✓' : '×';
  element('#path-message').textContent = found ? 'Path found' : 'No path available';
  element('#path-detail').textContent = found
    ? `${model.result.expanded.toLocaleString()} cells expanded · updates as you paint`
    : 'Paint cells walkable or move an endpoint to reconnect.';
  element('#path-length').textContent = found ? `${model.path!.length - 1} steps` : 'Unreachable';
}
function updateBrush(): void {
  const radius = model.brushRadius;
  const count = model.brush === 'solid' ? 1 + 3 * radius * (radius + 1) : Math.max(1, 6 * radius);
  element('#brush-value').textContent = `${radius} · ${count} ${count === 1 ? 'cell' : 'cells'}`;
  element('#active-tool').textContent = nameByTool[model.tool];
  element('#brush-controls').hidden = model.tool === 'start' || model.tool === 'goal';
  element('#tool-note').textContent = model.tool === 'start' || model.tool === 'goal'
    ? `Click a hex to move the ${model.tool}. Its cell becomes walkable.`
    : model.tool === 'block' ? 'Paint obstacles. Start and goal stay walkable.' : 'Erase obstacles to open a new route.';
  element<HTMLElement>('.stage-dot').style.background = { block: '#cd8884', walk: '#c5ef87', start: '#72d3bf', goal: '#e9bd76' }[model.tool];
}
function setTool(tool: Tool): void {
  model.tool = tool;
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tool === tool)));
  updateBrush(); schedule();
}
function setHover(h: Hex | null): void {
  hover = h && model.domain.has(h) ? h : null;
  element('#hover-coordinate').textContent = hover ? `q ${hover.q}, r ${hover.r}` : 'Hover a hex';
}
function fit(): void {
  const unit = layout('pointy');
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const h of model.cells) {
    const bounds = polygonBounds(h, unit);
    minX = Math.min(minX, bounds.min.x); minY = Math.min(minY, bounds.min.y);
    maxX = Math.max(maxX, bounds.max.x); maxY = Math.max(maxY, bounds.max.y);
  }
  const top = sceneWidth < 750 ? 100 : 75, bottom = 120, margin = sceneWidth < 500 ? 20 : 40;
  const size = Math.max(1, Math.min((sceneWidth - margin * 2) / (maxX - minX), (sceneHeight - top - bottom) / (maxY - minY), 34));
  fitView = layout('pointy', size, {
    x: sceneWidth / 2 - (minX + maxX) / 2 * size,
    y: top + (sceneHeight - top - bottom) / 2 - (minY + maxY) / 2 * size,
  });
  view = fitView; zoom = 1; updateZoom(); schedule();
}
function updateZoom(): void { element('#zoom-value').textContent = `${Math.round(zoom * 100)}%`; }
function zoomAt(factor: number, anchor: Point = { x: sceneWidth / 2, y: sceneHeight / 2 }): void {
  const nextZoom = Math.max(0.45, Math.min(5, zoom * factor)), ratio = nextZoom / zoom;
  zoom = nextZoom;
  view = layout('pointy', fitView.size.x * zoom, {
    x: anchor.x + (view.origin.x - anchor.x) * ratio,
    y: anchor.y + (view.origin.y - anchor.y) * ratio,
  });
  updateZoom(); schedule();
}
function localPoint(event: PointerEvent | WheelEvent): Point {
  const bounds = canvas.getBoundingClientRect(); return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}
function hit(point: Point): Hex { return pixelToHex(point, view); }
function polygon(h: Hex, inset = 0.92): void {
  const center = hexToPixel(h, view), points = corners(h, view);
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = center.x + (p.x - center.x) * inset, y = center.y + (p.y - center.y) * inset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
}
function draw(): void {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, sceneWidth, sceneHeight);
  const pathKeys = new Set((model.path ?? []).map(hexKey));
  for (const h of model.cells) {
    const p = hexToPixel(h, view), size = view.size.x;
    if (p.x < -size * 2 || p.y < -size * 2 || p.x > sceneWidth + size * 2 || p.y > sceneHeight + size * 2) continue;
    const blocked = model.blocked.has(h), onPath = pathKeys.has(hexKey(h));
    const discovered = showSearch.checked && model.result.costs.has(h);
    polygon(h);
    ctx.fillStyle = blocked ? '#64464d' : onPath ? '#3b4e35' : discovered ? '#253c43' : '#24303f';
    ctx.fill(); ctx.strokeStyle = blocked ? '#986c72' : onPath ? '#809e5c' : discovered ? '#3b5760' : '#3a485c';
    ctx.lineWidth = 0.8; ctx.stroke();
    if (blocked && size >= 12) {
      ctx.beginPath(); ctx.moveTo(p.x - size * .2, p.y - size * .2); ctx.lineTo(p.x + size * .2, p.y + size * .2);
      ctx.moveTo(p.x + size * .2, p.y - size * .2); ctx.lineTo(p.x - size * .2, p.y + size * .2);
      ctx.strokeStyle = '#ae8186'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (showCoordinates.checked && size >= 16 && !blocked && !equals(h, model.start) && !equals(h, model.goal)) {
      ctx.fillStyle = onPath ? '#d1e3b8' : '#91a4b9'; ctx.font = `${Math.max(8, Math.min(size * .36, 11))}px ui-monospace, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${h.q},${h.r}`, p.x, p.y);
    }
  }
  if (model.path) {
    ctx.beginPath();
    model.path.forEach((h, i) => { const p = hexToPixel(h, view); if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.strokeStyle = '#c5ef87'; ctx.lineWidth = Math.max(1.5, view.size.x * .1); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    if (view.size.x > 10) for (const h of model.path.slice(1, -1)) {
      const p = hexToPixel(h, view); ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fillStyle = '#d9f8ae'; ctx.fill();
    }
  }
  for (const [h, label, color] of [[model.start, 'S', '#72d3bf'], [model.goal, 'G', '#e9bd76']] as const) {
    const p = hexToPixel(h, view), radius = Math.max(4, Math.min(12, view.size.x * .53));
    polygon(h); ctx.fillStyle = label === 'S' ? '#254b45' : '#51442e'; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    if (radius >= 6) { ctx.fillStyle = '#172422'; ctx.font = `700 ${Math.max(8, radius * 1.1)}px "Segoe UI", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, p.x, p.y + .5); }
  }
  if (hover) {
    const editingEndpoint = model.tool === 'start' || model.tool === 'goal';
    for (const h of model.footprint(hover)) {
      if (!editingEndpoint && (equals(h, model.start) || equals(h, model.goal))) continue;
      polygon(h, .96); ctx.fillStyle = model.tool === 'block' ? '#eab5ae2b' : '#dcf5bf23'; ctx.fill();
      ctx.strokeStyle = model.tool === 'block' ? '#e5b3aa' : '#d4eeb3'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-shape]').forEach(button => button.addEventListener('click', () => {
  selectedShape = button.dataset.shape as Shape;
  document.querySelectorAll<HTMLButtonElement>('[data-shape]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  element('#dimension-controls').hidden = selectedShape === 'round'; element('#radius-controls').hidden = selectedShape !== 'round';
}));
for (const [input, output] of [[widthInput, '#width-value'], [heightInput, '#height-value'], [radiusInput, '#radius-value']] as const) {
  input.addEventListener('input', () => { element(output).textContent = input.value; });
}
element('#generate').addEventListener('click', () => {
  endPointer(); model.generate({ shape: selectedShape, width: Number(widthInput.value), height: Number(heightInput.value), radius: Number(radiusInput.value) });
  setHover(null); fit(); updateStats();
});
document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(button => button.addEventListener('click', () => setTool(button.dataset.tool as Tool)));
document.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach(button => button.addEventListener('click', () => {
  model.brush = button.dataset.brush as Brush;
  document.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  updateBrush(); schedule();
}));
brushRadius.addEventListener('input', () => { model.brushRadius = Number(brushRadius.value); updateBrush(); schedule(); });
element<HTMLSelectElement>('#algorithm').addEventListener('change', event => {
  model.algorithm = (event.target as HTMLSelectElement).value as Algorithm; schedule(true);
});
showSearch.addEventListener('change', () => schedule()); showCoordinates.addEventListener('change', () => schedule());
undoButton.addEventListener('click', () => { model.undo(); updateStats(); schedule(); });
element('#clear').addEventListener('click', () => { model.clear(); updateStats(); schedule(); });
element('#load-example').addEventListener('click', () => { model.loadObstacles(); updateStats(); schedule(); });
element('#fit').addEventListener('click', fit);
element('#zoom-in').addEventListener('click', () => zoomAt(1.2));
element('#zoom-out').addEventListener('click', () => zoomAt(1 / 1.2));

canvas.addEventListener('pointerdown', event => {
  if (pointer !== null || pan !== null) return;
  if (event.button === 1) {
    event.preventDefault(); pan = { id: event.pointerId, previous: localPoint(event) }; canvas.setPointerCapture(event.pointerId); canvas.style.cursor = 'grabbing'; return;
  }
  if (event.button !== 0) return;
  const h = hit(localPoint(event)); if (!model.domain.has(h)) return;
  event.preventDefault(); canvas.focus({ preventScroll: true }); pointer = event.pointerId; canvas.setPointerCapture(event.pointerId);
  model.beginStroke(); model.paint(h); setHover(h); schedule(true);
});
canvas.addEventListener('pointermove', event => {
  const position = localPoint(event);
  if (pan?.id === event.pointerId) {
    view = layout('pointy', view.size, { x: view.origin.x + position.x - pan.previous.x, y: view.origin.y + position.y - pan.previous.y });
    pan.previous = position; schedule(); return;
  }
  const h = hit(position); setHover(h);
  if (pointer === event.pointerId) model.paint(h);
  schedule(pointer === event.pointerId);
});
function endPointer(): void {
  if (pointer !== null) {
    const id = pointer; pointer = null; model.endStroke();
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    schedule(true);
  }
  if (pan) { const id = pan.id; pan = null; if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id); }
  canvas.style.cursor = 'crosshair';
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer); canvas.addEventListener('lostpointercapture', endPointer);
canvas.addEventListener('pointerleave', () => { if (pointer === null && pan === null) { setHover(null); schedule(); } });
canvas.addEventListener('wheel', event => { event.preventDefault(); zoomAt(Math.exp(-event.deltaY * .0015), localPoint(event)); setHover(hit(localPoint(event))); }, { passive: false });
canvas.addEventListener('keydown', event => {
  const indices: Record<string, number> = { ArrowRight: 0, ArrowLeft: 3, ArrowUp: 2, ArrowDown: 5 };
  const index = indices[event.key];
  if (index !== undefined) { event.preventDefault(); const next = neighbor(hover ?? model.start, index); if (model.domain.has(next)) setHover(next); schedule(); }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault(); model.beginStroke(); model.paint(hover ?? model.start); model.endStroke(); schedule(true);
  }
});
document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLElement && (['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName) || event.target.isContentEditable)) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); model.undo(); updateStats(); schedule(); return; }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const tool = ({ b: 'block', w: 'walk', s: 'start', g: 'goal' } as const)[event.key.toLowerCase() as 'b' | 'w' | 's' | 'g'];
  if (tool) setTool(tool);
  if (event.key.toLowerCase() === 'f') fit();
});
new ResizeObserver(() => {
  const bounds = stage.getBoundingClientRect(); sceneWidth = bounds.width - 2; sceneHeight = bounds.height - 2;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(sceneWidth * ratio); canvas.height = Math.round(sceneHeight * ratio);
  fit();
}).observe(stage);
updateBrush(); updateStats();
