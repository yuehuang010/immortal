import { hash2, nextRandom } from './rng';
import { LEVELS } from './data';
import { Terrain, type GameMap, type SiteKind } from './types';

export interface MapLayout {
  map: GameMap;
  starts: [{ x: number; y: number }, { x: number; y: number }];
  /** Free village locations held by neutral militia. */
  villages: { x: number; y: number }[];
  sites: { x: number; y: number; kind: SiteKind; guard: 'wolf' | 'brigand' | 'ogre' | null }[];
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - xi), fy = s(y - yi);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
export const fbm = (x: number, y: number, seed: number) =>
  valueNoise(x, y, seed) * 0.6 + valueNoise(x * 2, y * 2, seed + 11) * 0.28 + valueNoise(x * 4, y * 4, seed + 23) * 0.12;

/** What kind of ground a battle is fought on. */
export type Biome = 'vale' | 'forest' | 'highland' | 'marsh';
export type MapSize = 'small' | 'medium' | 'large';
export const SIZES: Record<MapSize, { w: number; h: number }> = { small: { w: 84, h: 56 }, medium: { w: 96, h: 64 }, large: { w: 112, h: 76 } };
/** Noise levels where each terrain starts. Lower mountain, hills and forest mean more of it; higher water means more of it. */
export const BIOMES: Record<Biome, { mountain: number; hills: number; forest: number; water: number }> = {
  vale: { mountain: 0.69, hills: 0.59, forest: 0.57, water: 0.24 },
  forest: { mountain: 0.74, hills: 0.63, forest: 0.46, water: 0.24 },
  highland: { mountain: 0.63, hills: 0.48, forest: 0.6, water: 0.2 },
  marsh: { mountain: 0.8, hills: 0.7, forest: 0.56, water: 0.36 },
};

/**
 * A fair map: the right half is the left half rotated 180 degrees.
 * A river splits the map, crossed by fords; roads join the starts to the fords.
 */
export function generateMap(seed: number, biome: Biome = 'vale', size: MapSize = 'medium'): MapLayout {
  const { w, h } = SIZES[size], level = BIOMES[biome];
  /** Places are laid out for a map 96 wide and stretched to fit. */
  const wide = w / 96;
  const r = { rng: seed | 0 };
  const rand = () => nextRandom(r);
  const terrain = new Uint8Array(w * h);
  const variant = new Uint8Array(w * h);
  const at = (x: number, y: number) => y * w + x;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  /** Write a tile and its rotated twin. */
  const put = (x: number, y: number, t: number) => {
    if (!inside(x, y)) return;
    terrain[at(x, y)] = t;
    terrain[at(w - 1 - x, h - 1 - y)] = t;
  };

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) variant[at(x, y)] = Math.floor(hash2(x, y, seed + 99) * 256);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w / 2; x++) {
      const rise = fbm(x / 13, y / 13, seed);
      const wood = fbm(x / 9, y / 9, seed + 50);
      let t: number = Terrain.Grass;
      if (rise > level.mountain) t = Terrain.Mountain;
      else if (rise > level.hills) t = Terrain.Hills;
      else if (wood > level.forest) t = Terrain.Forest;
      else if (rise < level.water) t = Terrain.Water;
      put(x, y, t);
    }
  }

  // River down the middle. Odd symmetry about the centre keeps it consistent with the rotation.
  const amp = 4 + rand() * 4, phase = 0.8 + rand() * 0.7;
  const riverX = (y: number) => w / 2 - 0.5 + Math.sin(((y - (h - 1) / 2) / h) * Math.PI * 2 * phase) * amp;
  for (let y = 0; y < h; y++) {
    const cx = riverX(y);
    for (let x = Math.floor(cx - 5); x <= Math.ceil(cx + 5); x++) {
      const d = Math.abs(x - cx);
      if (!inside(x, y)) continue;
      if (d <= 1.6) terrain[at(x, y)] = Terrain.Water;
      else if (d <= 4 && terrain[at(x, y)] === Terrain.Mountain) terrain[at(x, y)] = Terrain.Hills;
    }
  }

  const clear = (cx: number, cy: number, rad: number) => {
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      if (!inside(x, y) || Math.hypot(x - cx, y - cy) > rad) continue;
      const t = terrain[at(x, y)];
      if (t !== Terrain.Road && t !== Terrain.Ford) put(x, y, Terrain.Grass);
    }
  };
  const start = { x: 11, y: Math.round(h * (0.3 + rand() * 0.4)) };
  const twin = (p: { x: number; y: number }) => ({ x: w - 1 - p.x, y: h - 1 - p.y });

  const half: { x: number; y: number }[] = [];
  const sites: MapLayout['sites'] = [];
  const far = (x: number, y: number, d: number) =>
    [start, ...half, ...sites].every((p) => Math.hypot(p.x - x, p.y - y) >= d) && Math.abs(x - riverX(y)) > 5;
  // Nothing hostile may begin inside a starting town's supply. The margin leaves room for the camp itself.
  const PEACE = LEVELS[2].supply + 3;
  const findSpot = (x0: number, x1: number, y0: number, y1: number, d: number, hostile: boolean) => {
    const peaceful = (x: number, y: number) => !hostile || Math.hypot(start.x - x, start.y - y) >= PEACE;
    for (let gap = d; gap > 3; gap--) for (let i = 0; i < 80; i++) {
      const x = Math.round(x0 + rand() * (x1 - x0)), y = Math.round(y0 + rand() * (y1 - y0));
      if (peaceful(x, y) && far(x, y, gap)) return { x, y };
    }
    // Crowded: take the roomiest peaceful tile in the area.
    let best = { x: Math.round(x1), y: Math.round(y0) }, room = -1;
    for (let y = Math.ceil(y0); y <= y1; y++) for (let x = Math.ceil(x0); x <= x1; x++) {
      if (!peaceful(x, y) || Math.abs(x - riverX(y)) <= 5) continue;
      const near = Math.min(...[start, ...half, ...sites].map((p) => Math.hypot(p.x - x, p.y - y)));
      if (near > room) { room = near; best = { x, y }; }
    }
    return best;
  };

  // Villages first (they need room), then sites of rising danger toward the river.
  half.push(findSpot(20 * wide, 34 * wide, 7, h * 0.42, 15, true));
  half.push(findSpot(20 * wide, 34 * wide, h * 0.58, h - 8, 15, true));
  const kinds: SiteKind[] = ['wood', 'iron', 'stone', 'gold', 'mana'];
  const bands: [number, number][] = [[6, 19], [8, 26], [14, 28], [26, 38], [28, 40]];
  kinds.forEach((kind, i) => {
    const p = findSpot(bands[i][0] * wide, bands[i][1] * wide, 6, h - 7, 9, i > 0);
    sites.push({ ...p, kind, guard: i === 0 ? null : i < 3 ? 'wolf' : i === 3 ? 'brigand' : 'ogre' });
  });

  // Three fords: one central, one pair.
  const fordYs = [Math.floor(h / 2), Math.round(h * 0.18)];
  const roadTo = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    let { x, y } = a;
    let guard = 0;
    while ((x !== b.x || y !== b.y) && guard++ < 400) {
      const dx = b.x - x, dy = b.y - y;
      const wobble = valueNoise(x / 5, y / 5, seed + 77) - 0.5;
      if (Math.abs(dx) * (1 + wobble) >= Math.abs(dy) * (1 - wobble) && dx !== 0) x += Math.sign(dx);
      else if (dy !== 0) y += Math.sign(dy);
      else x += Math.sign(dx);
      if (terrain[at(x, y)] !== Terrain.Ford && Math.abs(x - riverX(y)) > 1.7) put(x, y, Terrain.Road);
    }
  };
  clear(start.x, start.y, 6);
  for (const p of half) clear(p.x, p.y, 4);
  for (const s of sites) clear(s.x, s.y, 2.5);

  const clearBank = (cx: number, cy: number, rad: number) => {
    for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++)
      if (inside(x, y) && Math.hypot(x - cx, y - cy) <= rad && (terrain[at(x, y)] === Terrain.Forest || terrain[at(x, y)] === Terrain.Mountain)) put(x, y, Terrain.Grass);
  };
  const fordEnds: { x: number; y: number }[] = [];
  for (const fy of fordYs) {
    const cx = riverX(fy);
    for (let y = fy - 1; y <= fy + 1; y++) for (let x = Math.floor(cx - 4); x <= Math.ceil(cx + 4); x++) {
      if (inside(x, y) && terrain[at(x, y)] === Terrain.Water) put(x, y, Terrain.Ford);
      else if (inside(x, y) && terrain[at(x, y)] === Terrain.Mountain) put(x, y, Terrain.Hills);
    }
    fordEnds.push({ x: Math.floor(cx - 2.6), y: fy });
  }
  // The paired ford's twin is reached from this side too.
  const lowY = h - 1 - fordYs[1];
  fordEnds.push({ x: Math.floor(riverX(lowY) - 2.6), y: lowY });
  // Open ground on the banks, so a crossing can be seen and fought over.
  for (const p of fordEnds) clearBank(p.x - 1, p.y, 3);

  roadTo(start, half[0]);
  roadTo(start, half[1]);
  roadTo(start, fordEnds[0]);
  roadTo(half[0], fordEnds[1]);
  roadTo(half[1], fordEnds[2]);

  // Nothing may be walled in: cut a pass to any village, site or ford the start cannot reach.
  const reachable = () => {
    const seen = new Uint8Array(w * h), stack = [at(start.x, start.y)];
    seen[stack[0]] = 1;
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = Math.floor(i / w);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!inside(x + dx, y + dy)) continue;
        const j = at(x + dx, y + dy), t = terrain[j];
        if (seen[j] || t === Terrain.Water || t === Terrain.Mountain) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
    return seen;
  };
  for (const p of [...half, ...sites, ...fordEnds]) {
    const seen = reachable();
    let { x, y } = p;
    while (inside(x, y) && !seen[at(x, y)] && (x !== start.x || y !== start.y)) {
      for (let oy = 0; oy <= 1; oy++) for (let ox = 0; ox <= 1; ox++) {
        if (!inside(x + ox, y + oy)) continue;
        const t = terrain[at(x + ox, y + oy)];
        if (t === Terrain.Mountain) put(x + ox, y + oy, Terrain.Hills);
        else if (t === Terrain.Water) put(x + ox, y + oy, Terrain.Ford);
      }
      if (Math.abs(start.x - x) >= Math.abs(start.y - y)) x += Math.sign(start.x - x); else y += Math.sign(start.y - y);
    }
  }

  const c = (p: { x: number; y: number }) => ({ x: p.x + 0.5, y: p.y + 0.5 });
  return {
    map: { w, h, biome, terrain, variant, blocked: new Uint8Array(w * h) },
    starts: [c(start), c(twin(start))],
    villages: half.flatMap((p) => [c(p), c(twin(p))]),
    sites: sites.flatMap((s) => [{ ...s, ...c(s) }, { ...s, ...c(twin(s)) }]),
  };
}
