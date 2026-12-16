import { TERRAIN } from './data';
import type { GameMap, TerrainId } from './types';

export type Point = { x: number; y: number };

export const terrainAt = (m: GameMap, x: number, y: number): TerrainId => {
  const tx = Math.min(m.w - 1, Math.max(0, Math.floor(x))), ty = Math.min(m.h - 1, Math.max(0, Math.floor(y)));
  return m.terrain[ty * m.w + tx] as TerrainId;
};
export const speedAt = (m: GameMap, x: number, y: number) =>
  x < 0 || y < 0 || x >= m.w || y >= m.h || m.blocked[Math.floor(y) * m.w + Math.floor(x)] ? 0 : TERRAIN[terrainAt(m, x, y)].speed;
export const passable = (m: GameMap, x: number, y: number) => speedAt(m, x, y) > 0;

/** Nearest passable tile centre to a point, or the point itself if it is already fine. */
export function nearestPassable(m: GameMap, x: number, y: number): Point {
  if (passable(m, x, y)) return { x, y };
  let best: Point | null = null, bestD = Infinity;
  for (let r = 1; r < 14 && !best; r++)
    for (let ty = Math.floor(y) - r; ty <= Math.floor(y) + r; ty++) for (let tx = Math.floor(x) - r; tx <= Math.floor(x) + r; tx++) {
      if (!passable(m, tx + 0.5, ty + 0.5)) continue;
      const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y);
      if (d < bestD) { bestD = d; best = { x: tx + 0.5, y: ty + 0.5 }; }
    }
  return best ?? { x: m.w / 2, y: m.h / 2 };
}

/** Where to stand when sent to `to` from `from`: the near side of any building there. */
export function approach(m: GameMap, from: Point, to: Point): Point {
  if (passable(m, to.x, to.y)) return to;
  const d = Math.hypot(from.x - to.x, from.y - to.y);
  if (m.blocked[Math.floor(to.y) * m.w + Math.floor(to.x)] && d > 0.5)
    for (let r = 0.5; r <= Math.min(d, 4); r += 0.25) {
      const p = { x: to.x + ((from.x - to.x) / d) * (r + 0.4), y: to.y + ((from.y - to.y) / d) * (r + 0.4) };
      if (passable(m, p.x, p.y)) return p;
    }
  return nearestPassable(m, to.x, to.y);
}

/** Travel time along a straight segment; Infinity if it touches something impassable. */
function lineCost(m: GameMap, a: Point, b: Point): number {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 0.25));
  // Probe a little to each side so companies do not clip corners.
  const ox = d ? (-(b.y - a.y) / d) * 0.35 : 0, oy = d ? ((b.x - a.x) / d) * 0.35 : 0;
  let cost = 0;
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
    const s = speedAt(m, x, y);
    if (!s || !passable(m, x + ox, y + oy) || !passable(m, x - ox, y - oy)) return Infinity;
    cost += d / n / s;
  }
  return cost;
}

/** A* over tiles weighted by terrain speed, then straightened where that is no slower. Null if unreachable. */
export function findPath(m: GameMap, from: Point, to: Point): Point[] | null {
  const start = nearestPassable(m, from.x, from.y), goal = nearestPassable(m, to.x, to.y);
  const { w, h } = m, n = w * h;
  const s = Math.floor(start.y) * w + Math.floor(start.x), g = Math.floor(goal.y) * w + Math.floor(goal.x);
  if (s === g) return [goal];
  const cost = new Float64Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const gx = g % w, gy = Math.floor(g / w);
  const heur = (i: number) => {
    const dx = Math.abs((i % w) - gx), dy = Math.abs(Math.floor(i / w) - gy);
    return (Math.max(dx, dy) + 0.4142 * Math.min(dx, dy)) / 1.35;
  };
  const heap: number[] = [], key: number[] = [];
  const push = (i: number, k: number) => {
    let p = heap.length;
    heap.push(i); key.push(k);
    while (p > 0) {
      const q = (p - 1) >> 1;
      if (key[q] <= k) break;
      heap[p] = heap[q]; key[p] = key[q]; p = q;
    }
    heap[p] = i; key[p] = k;
  };
  const pop = () => {
    const top = heap[0], i = heap.pop()!, k = key.pop()!;
    if (heap.length) {
      let p = 0;
      for (;;) {
        let c = p * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && key[c + 1] < key[c]) c++;
        if (key[c] >= k) break;
        heap[p] = heap[c]; key[p] = key[c]; p = c;
      }
      heap[p] = i; key[p] = k;
    }
    return top;
  };
  const speed = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h || m.blocked[y * w + x] ? 0 : TERRAIN[m.terrain[y * w + x] as TerrainId].speed);
  cost[s] = 0;
  push(s, heur(s));
  while (heap.length) {
    const i = pop();
    if (i === g) break;
    if (done[i]) continue;
    done[i] = 1;
    const x = i % w, y = Math.floor(i / w), here = speed(x, y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const there = speed(x + dx, y + dy);
      if (!there || (dx && dy && (!speed(x + dx, y) || !speed(x, y + dy)))) continue;
      const j = (y + dy) * w + x + dx;
      const c = cost[i] + ((dx && dy ? 1.4142 : 1) * (1 / here + 1 / there)) / 2;
      if (c < cost[j] - 1e-9) { cost[j] = c; came[j] = i; push(j, c + heur(j)); }
    }
  }
  if (came[g] < 0) return null;
  const tiles: Point[] = [];
  for (let i = g; i !== s; i = came[i]) tiles.push({ x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5 });
  tiles.reverse();
  tiles[tiles.length - 1] = goal;

  const out: Point[] = [];
  let cur: Point = start, i = 0;
  while (i < tiles.length) {
    let best = i;
    let walked = lineCost(m, cur, tiles[i]);
    if (!isFinite(walked)) walked = 2;
    for (let j = i + 1; j < Math.min(tiles.length, i + 24); j++) {
      walked += Math.hypot(tiles[j].x - tiles[j - 1].x, tiles[j].y - tiles[j - 1].y) / Math.max(0.1, speedAt(m, tiles[j].x, tiles[j].y));
      if (lineCost(m, cur, tiles[j]) <= walked * 1.04) best = j;
    }
    out.push(tiles[best]);
    cur = tiles[best];
    i = best + 1;
  }
  return out;
}
