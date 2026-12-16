import { fbm } from '../sim/mapgen';
import type { Realm } from './types';

/** The world is 100 wide and 62 high, whatever size it is drawn. */
export const WIDE = 100, HIGH = 62;
export interface Geography {
  w: number;
  h: number;
  /** Index into realm.regions for each cell, or -1 for sea. Row by row. */
  cell: Int8Array;
  /** Cell under a world position, as region index or -1. */
  at(x: number, y: number): number;
}

const toSegment = (x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }) => {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a.x - t * dx, y - a.y - t * dy);
};

/** Grows land, coast and borders from the towns and links alone, so a new region needs no drawing. */
export function geography(realm: Realm, w = 500, h = 310): Geography {
  const cell = new Int8Array(w * h).fill(-1), { regions } = realm;
  const roads = realm.links.map(([a, b]) => [regions.find((r) => r.id === a)!, regions.find((r) => r.id === b)!] as const);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = ((i + 0.5) / w) * WIDE, y = ((j + 0.5) / h) * HIGH;
    // Bend space a little, so borders wander instead of running straight.
    const bx = x + (fbm(x / 7, y / 7, 31) - 0.5) * 11, by = y + (fbm(x / 7, y / 7, 67) - 0.5) * 11;
    let best = -1, near = Infinity;
    regions.forEach((r, k) => { const d = Math.hypot(r.x - bx, r.y - by); if (d < near) { near = d; best = k; } });
    const shore = (fbm(x / 9, y / 9, 5) - 0.5) * 9, edge = Math.min(x, y, WIDE - x, HIGH - y);
    const land = near < 10.5 + shore || roads.some(([a, b]) => toSegment(x, y, a, b) < 3.2 + shore * 0.2);
    if (land && edge > 1.5 + shore * 0.25) cell[j * w + i] = best;
  }
  return { w, h, cell, at: (x, y) => (x < 0 || y < 0 || x >= WIDE || y >= HIGH ? -1 : cell[Math.floor((y / HIGH) * h) * w + Math.floor((x / WIDE) * w)]) };
}
