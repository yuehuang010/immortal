import { type Sheet, TOWN_ART, heraldry, ink, load, loadTowns, townSize, towns as townArt, units as unitArt } from '../render/art';
import { elites } from '../render/icons';
import { WheelReader, loadScrollMode } from '../game/wheel';
import { LEVELS, UNITS } from '../sim/data';
import type { Area, Level } from '../sim/level';
import { hash2 } from '../sim/rng';
import { Terrain, type PlayerId } from '../sim/types';

export type Placed = 'towns' | 'sites' | 'companies' | 'areas';
export interface Pick { list: Placed; id: string }
export interface BoardHooks {
  level(): Level;
  selected(): Pick | null;
  /** Things to light up: what the open trigger speaks of, and what is wrong. */
  marks(): { lit: Set<string>; bad: Set<string> };
  /** What a press on the map does. `pick` takes and drags things; the others are told each tile the pointer crosses. */
  mode(): 'pick' | 'paint' | 'area' | 'place';
  /** Radius of the brush in tiles, for its outline. */
  brush(): number;
  choose(p: Pick | null): void;
  paint(x: number, y: number, first: boolean): void;
  place(x: number, y: number, keep: boolean): void;
  addArea(a: { x: number; y: number; w: number; h: number }, keep: boolean): void;
  move(p: Pick, to: { x: number; y: number }): void;
  stretch(id: string, a: { x: number; y: number; w: number; h: number }): void;
  pointer(x: number, y: number): void;
}

/** Flat colours for the ground, in TerrainId order: grass, forest, hills, water, mountain, road, ford. */
export const GROUND_COLOURS = ['#84945c', '#5f7a48', '#a99a68', '#3f7890', '#8a8474', '#ccad73', '#8fb4ab'];
/** Pixels per tile in the stored picture of the ground. */
const GRAIN = 20;
const HANDLE = 9;

interface Art { land: HTMLImageElement; host: HTMLCanvasElement[]; town: HTMLCanvasElement[]; elites: HTMLCanvasElement[] }
let art: Art | null = null, waiting: Promise<void> | null = null;
const loadArt = () => (waiting ??= Promise.all([loadTowns(), ...['land', 'host', 'elites'].map(load)] as const).then(async ([town, land, host, elites]) => {
  const sides = (img: Sheet) => Promise.all([0, 1, 2].map((i) => heraldry(img, i)));
  art = { land, host: await sides(host), town: await sides(town), elites: await sides(elites) };
}));

/** The map in the middle of the level editor: draws the level and turns presses into edits. Plain drawing, meant for work rather than beauty. */
/** One picture of a sheet, shrunk by halves to about the size wanted. Shrinking many times over in one go leaves nothing but specks. */
const shrunk = new Map<string, HTMLCanvasElement>();
function small(name: string, img: CanvasImageSource & { width: number }, across: number, n: number, size: number): HTMLCanvasElement {
  const c = img.width / across;
  let px = c - 4, want = px;
  while (want / 2 >= size) want /= 2;
  const key = `${name}/${want}`, had = shrunk.get(key);
  if (had) return had;
  let from: CanvasImageSource = img, x = (n % across) * c + 2, y = Math.floor(n / across) * c + 2, out!: HTMLCanvasElement;
  do {
    const next = Math.max(want, px / 2);
    out = document.createElement('canvas');
    out.width = out.height = Math.round(next);
    const g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(from, x, y, px, px, 0, 0, out.width, out.height);
    from = out; px = out.width; x = y = 0;
    if (next === want) break;
  } while (true);
  shrunk.set(key, out);
  return out;
}

export class Board {
  view = { x: 0, y: 0, zoom: 14 };
  private g: CanvasRenderingContext2D;
  private ground = document.createElement('canvas');
  private queued = false;
  private hover: { x: number; y: number } | null = null;
  private drag: { kind: 'pan'; x: number; y: number; moved: boolean } | { kind: 'paint'; x: number; y: number } | { kind: 'area'; x: number; y: number; tx: number; ty: number }
    | { kind: 'move'; pick: Pick; dx: number; dy: number; from: { x: number; y: number }; moved: boolean } | { kind: 'stretch'; id: string; fx: number; fy: number } | null = null;
  private wheel = new WheelReader();
  private space = false;
  private size = { w: 0, h: 0 };

  constructor(readonly canvas: HTMLCanvasElement, private hooks: BoardHooks, signal: AbortSignal) {
    this.g = canvas.getContext('2d')!;
    const opt = { signal };
    canvas.addEventListener('pointerdown', (e) => this.down(e), opt);
    canvas.addEventListener('pointermove', (e) => this.moved(e), opt);
    canvas.addEventListener('pointerup', (e) => this.up(e), opt);
    canvas.addEventListener('pointercancel', () => { this.drag = null; this.redraw(); }, opt);
    canvas.addEventListener('pointerleave', () => { this.hover = null; this.redraw(); }, opt);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    canvas.addEventListener('wheel', (e) => this.scroll(e), { ...opt, passive: false });
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement).matches?.('input, textarea, select, button');
    addEventListener('keydown', (e) => { if (e.code === 'Space' && !typing(e)) { this.space = true; e.preventDefault(); } }, opt);
    addEventListener('keyup', (e) => { if (e.code === 'Space') this.space = false; }, opt);
    new ResizeObserver(() => this.redraw()).observe(canvas);
    if (!art) void loadArt().then(() => { if (!signal.aborted) this.repaint(); });
  }

  /** Show the whole level. */
  fit(): void {
    const r = this.canvas.getBoundingClientRect(), l = this.hooks.level();
    this.view = { x: l.w / 2, y: l.h / 2, zoom: Math.max(4, Math.min(48, Math.min(r.width / (l.w + 2), r.height / (l.h + 2)))) };
    this.redraw();
  }
  goTo(x: number, y: number): void { this.view.x = x; this.view.y = y; this.view.zoom = Math.max(this.view.zoom, 16); this.redraw(); }
  pan(dx: number, dy: number): void { this.view.x += dx; this.view.y += dy; this.clamp(); this.redraw(); }
  private clamp(): void { const l = this.hooks.level(); this.view.x = Math.max(0, Math.min(l.w, this.view.x)); this.view.y = Math.max(0, Math.min(l.h, this.view.y)); }

  private toScreen = (x: number, y: number) => ({ x: (x - this.view.x) * this.view.zoom + this.size.w / 2, y: (y - this.view.y) * this.view.zoom + this.size.h / 2 });
  private toMap = (sx: number, sy: number) => ({ x: (sx - this.size.w / 2) / this.view.zoom + this.view.x, y: (sy - this.size.h / 2) / this.view.zoom + this.view.y });

  // ---------------------------------------------------------------- pointer

  private at(sx: number, sy: number): Pick | null {
    const l = this.hooks.level(), p = this.toMap(sx, sy), z = this.view.zoom;
    const near = <T extends { id: string; x: number; y: number }>(list: T[], r: (q: T) => number) =>
      list.map((q) => ({ q, d: Math.hypot(q.x + 0.5 - p.x, q.y + 0.5 - p.y), r: Math.max(r(q), 10 / z) })).filter((m) => m.d <= m.r).sort((a, b) => a.d - b.d)[0]?.q;
    const c = near(l.companies, () => 0.9); if (c) return { list: 'companies', id: c.id };
    const t = near(l.towns, () => 1.7); if (t) return { list: 'towns', id: t.id };
    const s = near(l.sites, () => 1); if (s) return { list: 'sites', id: s.id };
    // An area is taken by its edge or its name, so that whatever lies inside it stays in reach.
    const edge = 7 / z;
    const a = l.areas.find((q) => {
      const inX = p.x > q.x - edge && p.x < q.x + q.w + edge, inY = p.y > q.y - edge && p.y < q.y + q.h + edge;
      const side = inX && inY && (Math.min(Math.abs(p.x - q.x), Math.abs(p.x - q.x - q.w)) < edge || Math.min(Math.abs(p.y - q.y), Math.abs(p.y - q.y - q.h)) < edge);
      const o = this.toScreen(q.x, q.y);
      return side || (sx >= o.x && sx <= o.x + this.nameWidth(q) && sy >= o.y && sy <= o.y + 20);
    });
    return a ? { list: 'areas', id: a.id } : null;
  }
  private nameWidth(a: Area): number { this.g.font = 'bold 13px Georgia, serif'; return this.g.measureText(a.name || 'Area').width + 12; }
  private corner(sx: number, sy: number): { id: string; fx: number; fy: number } | null {
    const s = this.hooks.selected(), a = s?.list === 'areas' ? this.hooks.level().areas.find((q) => q.id === s.id) : undefined;
    if (a) for (const [cx, cy, fx, fy] of [[a.x, a.y, a.x + a.w, a.y + a.h], [a.x + a.w, a.y, a.x, a.y + a.h], [a.x, a.y + a.h, a.x + a.w, a.y], [a.x + a.w, a.y + a.h, a.x, a.y]]) {
      const q = this.toScreen(cx, cy);
      if (Math.abs(q.x - sx) < HANDLE && Math.abs(q.y - sy) < HANDLE) return { id: a.id, fx, fy };
    }
    return null;
  }

  private down(e: PointerEvent): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.toMap(e.offsetX, e.offsetY), x = Math.floor(p.x), y = Math.floor(p.y), mode = this.hooks.mode();
    if (e.button !== 0 || this.space) { this.drag = { kind: 'pan', x: e.offsetX, y: e.offsetY, moved: true }; return; }
    if (mode === 'paint') { this.drag = { kind: 'paint', x, y }; this.hooks.paint(x, y, true); return; }
    if (mode === 'place') { if (this.inside(x, y)) this.hooks.place(x, y, e.shiftKey); return; }
    if (mode === 'area') { const q = this.hold(x, y); this.drag = { kind: 'area', ...q, tx: q.x, ty: q.y }; this.redraw(); return; }
    const corner = this.corner(e.offsetX, e.offsetY);
    if (corner) { this.drag = { kind: 'stretch', ...corner }; return; }
    const pick = this.at(e.offsetX, e.offsetY);
    if (!pick) { this.drag = { kind: 'pan', x: e.offsetX, y: e.offsetY, moved: false }; return; }
    this.hooks.choose(pick);
    const q = this.hooks.level()[pick.list].find((o) => o.id === pick.id)!;
    this.drag = { kind: 'move', pick, dx: x - q.x, dy: y - q.y, from: { x: e.offsetX, y: e.offsetY }, moved: false };
  }
  private inside = (x: number, y: number) => x >= 0 && y >= 0 && x < this.hooks.level().w && y < this.hooks.level().h;
  private hold = (x: number, y: number) => { const l = this.hooks.level(); return { x: Math.max(0, Math.min(l.w - 1, x)), y: Math.max(0, Math.min(l.h - 1, y)) }; };

  private moved(e: PointerEvent): void {
    const p = this.toMap(e.offsetX, e.offsetY), x = Math.floor(p.x), y = Math.floor(p.y), d = this.drag;
    this.hover = { x, y };
    this.hooks.pointer(x, y);
    this.redraw();
    if (!d) {
      const mode = this.hooks.mode();
      this.canvas.style.cursor = mode !== 'pick' ? 'crosshair' : this.corner(e.offsetX, e.offsetY) ? 'nwse-resize' : this.at(e.offsetX, e.offsetY) ? 'move' : 'grab';
      return;
    }
    if (d.kind === 'pan') {
      if (!d.moved && Math.hypot(e.offsetX - d.x, e.offsetY - d.y) < 4) return;
      d.moved = true;
      this.pan((d.x - e.offsetX) / this.view.zoom, (d.y - e.offsetY) / this.view.zoom);
      d.x = e.offsetX; d.y = e.offsetY;
    } else if (d.kind === 'paint') {
      // Every tile on the way, or a quick stroke would leave gaps.
      const n = Math.max(Math.abs(x - d.x), Math.abs(y - d.y)), fx = d.x, fy = d.y;
      for (let i = 1; i <= n; i++) this.hooks.paint(Math.round(fx + ((x - fx) * i) / n), Math.round(fy + ((y - fy) * i) / n), false);
      d.x = x; d.y = y;
    } else if (d.kind === 'area') { const q = this.hold(x, y); d.tx = q.x; d.ty = q.y; }
    else if (d.kind === 'stretch') {
      const l = this.hooks.level(), cx = Math.max(0, Math.min(l.w, Math.round(p.x))), cy = Math.max(0, Math.min(l.h, Math.round(p.y)));
      const x0 = Math.min(cx, d.fx), y0 = Math.min(cy, d.fy);
      if (cx !== d.fx && cy !== d.fy) this.hooks.stretch(d.id, { x: x0, y: y0, w: Math.abs(cx - d.fx), h: Math.abs(cy - d.fy) });
    } else {
      // A click that slips a little is still a click.
      if (!d.moved && Math.hypot(e.offsetX - d.from.x, e.offsetY - d.from.y) < 5) return;
      d.moved = true;
      const l = this.hooks.level(), a = d.pick.list === 'areas' ? l.areas.find((q) => q.id === d.pick.id) : undefined;
      this.hooks.move(d.pick, { x: Math.max(0, Math.min(l.w - (a?.w ?? 1), x - d.dx)), y: Math.max(0, Math.min(l.h - (a?.h ?? 1), y - d.dy)) });
    }
  }

  private up(e: PointerEvent): void {
    const d = this.drag;
    this.drag = null;
    if (d?.kind === 'pan' && !d.moved) this.hooks.choose(null);
    if (d?.kind === 'area') this.hooks.addArea({ x: Math.min(d.x, d.tx), y: Math.min(d.y, d.ty), w: Math.abs(d.tx - d.x) + 1, h: Math.abs(d.ty - d.y) + 1 }, e.shiftKey);
    this.redraw();
  }

  private scroll(e: WheelEvent): void {
    e.preventDefault();
    const zoom = (f: number) => {
      const before = this.toMap(e.offsetX, e.offsetY);
      this.view.zoom = Math.max(4, Math.min(64, this.view.zoom * f));
      const after = this.toMap(e.offsetX, e.offsetY);
      this.pan(before.x - after.x, before.y - after.y);
    };
    if (e.ctrlKey) { zoom(Math.exp(-Math.max(-25, Math.min(25, e.deltaY)) * 0.012)); return; }
    const source = this.wheel.read(e as WheelEvent & { wheelDeltaY?: number }, e.timeStamp), mode = loadScrollMode();
    if (!(e.shiftKey || (mode === 'auto' ? source === 'touchpad' : mode === 'pan'))) { zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); return; }
    const k = (e.deltaMode === 1 ? 32 : 1) / this.view.zoom, side = e.shiftKey && e.deltaX === 0;
    this.pan((side ? e.deltaY : e.deltaX) * k, (side ? 0 : e.deltaY) * k);
  }

  // ---------------------------------------------------------------- drawing

  /** Paint the stored picture of the ground again: all of it, or the tiles around a change. */
  repaint(x0 = 0, y0 = 0, x1 = Infinity, y1 = Infinity): void {
    const l = this.hooks.level(), { ground } = this;
    if (ground.width !== l.w * GRAIN || ground.height !== l.h * GRAIN) { ground.width = l.w * GRAIN; ground.height = l.h * GRAIN; x0 = y0 = 0; x1 = y1 = Infinity; }
    // Trees and peaks reach over their neighbours, so a change spreads two tiles.
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(l.w - 1, x1 + 2); y1 = Math.min(l.h - 1, y1 + 3);
    const g = ground.getContext('2d')!;
    g.save();
    g.beginPath(); g.rect(x0 * GRAIN, y0 * GRAIN, (x1 - x0 + 1) * GRAIN, (y1 - y0 + 1) * GRAIN); g.clip();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      g.fillStyle = GROUND_COLOURS[l.terrain[y * l.w + x]];
      g.fillRect(x * GRAIN, y * GRAIN, GRAIN, GRAIN);
      g.fillStyle = `rgba(${hash2(x, y, 7) < 0.5 ? '0, 0, 0' : '255, 255, 255'}, ${hash2(x, y, 8) * 0.05})`;
      g.fillRect(x * GRAIN, y * GRAIN, GRAIN, GRAIN);
    }
    if (art) {
      const cell = art.land.width / 3;
      for (let y = Math.max(0, y0 - 1); y <= Math.min(l.h - 1, y1 + 2); y++) for (let x = Math.max(0, x0 - 2); x <= Math.min(l.w - 1, x1 + 2); x++) {
        const t = l.terrain[y * l.w + x], r = hash2(x, y, 3), n = t === Terrain.Forest ? (r < 0.5 ? 0 : 1) : t === Terrain.Mountain ? 3 + Math.floor(r * 3) : t === Terrain.Hills && r < 0.5 ? 6 : -1;
        if (n < 0) continue;
        const size = (t === Terrain.Mountain ? 1.7 : t === Terrain.Forest ? 1.35 : 1) * GRAIN;
        g.drawImage(art.land, (n % 3) * cell + 2, Math.floor(n / 3) * cell + 2, cell - 4, cell - 4, (x + 0.5) * GRAIN - size / 2, (y + 1) * GRAIN - size, size, size);
      }
    }
    g.restore();
    this.redraw();
  }

  redraw(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => { this.queued = false; if (this.canvas.isConnected) this.draw(); });
  }

  private draw(): void {
    const { canvas, g, view: v } = this, r = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio), l = this.hooks.level(), sel = this.hooks.selected(), { lit, bad } = this.hooks.marks(), z = v.zoom;
    if (!r.width) return;
    if (canvas.width !== Math.round(r.width * k) || canvas.height !== Math.round(r.height * k)) { canvas.width = Math.round(r.width * k); canvas.height = Math.round(r.height * k); }
    this.size = { w: r.width, h: r.height };
    if (this.ground.width !== l.w * GRAIN || this.ground.height !== l.h * GRAIN) this.repaint();
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#12100d'; g.fillRect(0, 0, r.width, r.height);
    const o = this.toScreen(0, 0);
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.ground, o.x, o.y, l.w * z, l.h * z);
    if (z >= 18) {
      g.strokeStyle = '#0000001c'; g.lineWidth = 1; g.beginPath();
      for (let x = 0; x <= l.w; x++) { g.moveTo(o.x + x * z, o.y); g.lineTo(o.x + x * z, o.y + l.h * z); }
      for (let y = 0; y <= l.h; y++) { g.moveTo(o.x, o.y + y * z); g.lineTo(o.x + l.w * z, o.y + y * z); }
      g.stroke();
    }
    g.strokeStyle = '#ffd789'; g.lineWidth = 2; g.strokeRect(o.x - 1, o.y - 1, l.w * z + 2, l.h * z + 2);

    const is = (list: Placed, id: string) => sel?.list === list && sel.id === id;
    const ring = (x: number, y: number, rad: number, chosen: boolean, id: string) => {
      if (!chosen && !lit.has(id)) return;
      g.beginPath(); g.arc(x, y, rad, 0, 7); g.lineWidth = chosen ? 3 : 2; g.strokeStyle = chosen ? '#fff3b0' : '#ffb347'; g.stroke();
    };
    const warn = (x: number, y: number, id: string) => {
      if (!bad.has(id)) return;
      g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = '#b3271a'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#fff'; g.font = 'bold 12px Georgia, serif'; g.textAlign = 'center'; g.fillText('!', x, y + 4);
    };
    const tag = (text: string, x: number, y: number, colour: string, bold = true) => {
      g.font = `${bold ? 'bold ' : ''}12px Georgia, serif`; g.textAlign = 'center';
      const w = g.measureText(text).width + 10;
      g.fillStyle = colour; g.fillRect(x - w / 2, y - 9, w, 17);
      g.fillStyle = '#fff6dc'; g.fillText(text, x, y + 4);
    };
    const supply = (x: number, y: number, rad: number, owner: PlayerId) => { g.beginPath(); g.arc(x, y, rad * z, 0, 7); g.setLineDash([6, 5]); g.lineWidth = 1.5; g.strokeStyle = ink[owner]; g.stroke(); g.setLineDash([]); };

    // Areas lie under everything that stands on the ground.
    const area = (a: { x: number; y: number; w: number; h: number }, name: string, chosen: boolean, light: boolean) => {
      const p = this.toScreen(a.x, a.y), w = a.w * z, h = a.h * z;
      g.fillStyle = light ? '#ffb34738' : chosen ? '#fff3b030' : '#b58cff1f'; g.fillRect(p.x, p.y, w, h);
      g.lineWidth = chosen ? 2.5 : 1.5; g.strokeStyle = light ? '#ffb347' : chosen ? '#fff3b0' : '#d9c4ff'; g.setLineDash(chosen ? [] : [5, 4]); g.strokeRect(p.x, p.y, w, h); g.setLineDash([]);
      if (!name) return;
      g.font = 'bold 13px Georgia, serif'; g.textAlign = 'left';
      g.fillStyle = '#2c1c44d9'; g.fillRect(p.x, p.y, g.measureText(name).width + 12, 20);
      g.fillStyle = '#f0e6ff'; g.fillText(name, p.x + 6, p.y + 14);
      if (chosen) for (const [cx, cy] of [[p.x, p.y], [p.x + w, p.y], [p.x, p.y + h], [p.x + w, p.y + h]]) { g.fillStyle = '#fff3b0'; g.fillRect(cx - 5, cy - 5, 10, 10); g.strokeStyle = '#3a2410'; g.lineWidth = 1; g.strokeRect(cx - 5, cy - 5, 10, 10); }
    };
    for (const a of l.areas) { area(a, a.name || 'Area', is('areas', a.id), lit.has(a.id)); if (bad.has(a.id)) { const p = this.toScreen(a.x + a.w, a.y); warn(p.x, p.y, a.id); } }

    const picture = (sheet: 'host' | 'town' | 'elites', owner: PlayerId, n: number, x: number, y: number, size: number) => {
      if (!art) return;
      g.drawImage(small(`${sheet}${owner}/${n}`, art[sheet][owner], sheet === 'town' ? 3 : 4, n, size * (devicePixelRatio || 1)), x - size / 2, y - size / 2, size, size);
    };
    for (const s of l.sites) {
      const p = this.toScreen(s.x + 0.5, s.y + 0.5), size = Math.max(18, 1.9 * z);
      picture('town', s.owner, townArt.indexOf(s.kind), p.x, p.y, size);
      if (s.owner !== 2) { g.fillStyle = ink[s.owner]; g.fillRect(p.x + size * 0.3, p.y - size * 0.5, 6, 8); }
      ring(p.x, p.y, size * 0.55, is('sites', s.id), s.id); warn(p.x + size * 0.45, p.y + size * 0.35, s.id);
    }
    for (const t of l.towns) {
      const p = this.toScreen(t.x + 0.5, t.y + 0.5), size = Math.max(26, townSize(t.level) * z);
      if (is('towns', t.id)) {
        supply(p.x, p.y, LEVELS[t.level].supply, t.owner);
        g.fillStyle = '#00000038'; g.fillRect(p.x - 1.5 * z, p.y - 1.5 * z, 3 * z, 3 * z);
      }
      picture('town', t.owner, townArt.indexOf(TOWN_ART[t.level]), p.x, p.y - size * 0.1, size);
      ring(p.x, p.y, size * 0.55, is('towns', t.id), t.id);
      tag(t.name || 'Unnamed', p.x, p.y + size * 0.5 + 8, ['#24598f', '#98291f', '#6b5533'][t.owner]);
      warn(p.x + size * 0.45, p.y - size * 0.4, t.id);
    }
    for (const c of l.companies) {
      const p = this.toScreen(c.x + 0.5, c.y + 0.5), rad = Math.max(9, 0.75 * z);
      g.beginPath(); g.arc(p.x, p.y, rad, 0, 7); g.fillStyle = `${ink[c.owner]}cc`; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#1c0f06'; g.stroke();
      // The later soldiers are on a sheet of their own.
      const first = unitArt.indexOf(c.front);
      picture(first < 0 ? 'elites' : 'host', c.owner, first < 0 ? elites.indexOf(c.front) : first, p.x, p.y - rad * 0.2, rad * 2);
      ring(p.x, p.y, rad + 2, is('companies', c.id), c.id);
      if (c.group) { if (lit.has(`group:${c.group}`) && !is('companies', c.id)) { g.beginPath(); g.arc(p.x, p.y, rad + 3, 0, 7); g.lineWidth = 2; g.strokeStyle = '#ffb347'; g.stroke(); } if (z >= 10) tag(c.group, p.x, p.y + rad + 9, '#3a2410d9', false); }
      else if (is('companies', c.id)) tag(c.name || UNITS[c.front].label, p.x, p.y + rad + 9, '#3a2410d9', false);
      warn(p.x + rad * 0.8, p.y - rad * 0.8, c.id);
    }
    const d = this.drag;
    if (d?.kind === 'area') area({ x: Math.min(d.x, d.tx), y: Math.min(d.y, d.ty), w: Math.abs(d.tx - d.x) + 1, h: Math.abs(d.ty - d.y) + 1 }, '', true, false);
    else if (this.hover && this.hooks.mode() !== 'pick' && this.inside(this.hover.x, this.hover.y)) {
      const paint = this.hooks.mode() === 'paint', b = paint ? this.hooks.brush() : 0;
      g.strokeStyle = '#fffbe6'; g.lineWidth = 1.5; g.beginPath();
      for (let y = -Math.ceil(b); y <= b; y++) for (let x = -Math.ceil(b); x <= b; x++) if (covers(b, x, y)) {
        const p = this.toScreen(this.hover.x + x, this.hover.y + y);
        if (!covers(b, x - 1, y)) { g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + z); }
        if (!covers(b, x + 1, y)) { g.moveTo(p.x + z, p.y); g.lineTo(p.x + z, p.y + z); }
        if (!covers(b, x, y - 1)) { g.moveTo(p.x, p.y); g.lineTo(p.x + z, p.y); }
        if (!covers(b, x, y + 1)) { g.moveTo(p.x, p.y + z); g.lineTo(p.x + z, p.y + z); }
      }
      g.stroke();
    }
  }
}
/** Whether a brush of this radius covers the tile this far from its middle. */
export const covers = (radius: number, x: number, y: number) => Math.hypot(x, y) <= radius + 0.3;
