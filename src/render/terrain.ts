import { Sprite, Container } from 'pixi.js';
import { breathe, surface, type Art } from './art';
import { SHADE, SHADOW } from './light';
import type { GameMap } from '../sim/types';

const density = 40,
  span = 16,
  band = 64;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

/** Sun, grain, roads, shores and water for a band of rows starting at `top`. Returns the random seed to go on with. */
function tint(b: Uint8ClampedArray, m: Uint8ClampedArray, waves: number[], W: number, top: number, seed: number) {
  for (let y = top, i = 0; i < b.length; y++)
    for (let x = 0; x < W; x++, i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = (seed / 4294967296 - 0.5) * 10;
      const noise = (b[i] - 148) * 0.005 + waves[x + y] + waves[y] + grain * 0.01;
      const sun = waves[(x >> 2) + (y >> 3)] * 140;
      let r = b[i] * 0.79 + sun,
        g = b[i + 1] * 0.78 + 23 + sun * 0.56,
        l = b[i + 2] * 0.55 + 54;
      if (m[i + 1] > 5) {
        const s = clamp(m[i + 1] * 0.006 + noise - 0.19);
        r += (195 + noise * 55 - r) * s;
        g += (159 + noise * 51 - g) * s;
        l += (105 + noise * 42 - l) * s;
      }
      if (m[i] > 8) {
        const f = m[i] / 255 + noise * 0.32,
          ford = m[i + 2] / 255;
        const shore = clamp((f - 0.12) * 4),
          river = clamp((f - 0.45) * 21),
          deep = clamp((f - 0.48) * 2.2) * (1 - ford * 0.88);
        const foam = clamp(1 - Math.abs(f - 0.54) * 28) * 90;
        r += (177 + noise * 70 - r) * shore;
        g += (161 + noise * 53 - g) * shore;
        l += (113 + noise * 45 - l) * shore;
        r += (105 - deep * 72 + noise * 36 + foam - r) * river;
        g += (179 - deep * 71 + noise * 43 + foam - g) * river;
        l += (166 - deep * 39 + noise * 48 + foam - l) * river;
      }
      b[i] = r + grain;
      b[i + 1] = g + grain;
      b[i + 2] = l + grain;
    }
  return seed;
}

/** Where a road crosses water: rectangles of road with water north and south of them. Only roads that run east and west. */
export function bridges({ w, h, terrain: t }: GameMap): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let x = 0; x < w; x++)
    for (let y = 1; y < h; y++) {
      if (t[y * w + x] !== 5 || t[(y - 1) * w + x] !== 3) continue;
      let n = 1;
      while (y + n < h && t[(y + n) * w + x] === 5) n++;
      if (y + n < h && n <= 6 && t[(y + n) * w + x] === 3) {
        const last = out.find((b) => b.x + b.w === x && b.y === y && b.h === n);
        if (last) last.w++;
        else out.push({ x, y, w: 1, h: n });
      }
      y += n - 1;
    }
  return out;
}

// Paint in world space first so brushwork and relief can cross chunk boundaries.
export async function landscape(map: GameMap, art: Art, stage: Container) {
  const { w, h, variant: v } = map,
    spans = bridges(map),
    d = density,
    W = w * d,
    H = h * d;
  const c = surface(W, H);
  // Under a bridge there is water.
  const t = map.terrain.slice();
  for (const b of spans) for (let y = b.y; y < b.y + b.h; y++) t.fill(3, y * w + b.x, y * w + b.x + b.w);
  let seed = 107;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const water: number[] = [];
  // Red encodes shoreline distance, green the road bed and blue shallow crossings.
  const mask = surface(w * 10, h * 10);
  mask.fillStyle = 'black';
  mask.fillRect(0, 0, w * 10, h * 10);
  mask.globalCompositeOperation = 'lighter';
  function dot(x: number, y: number, r: number) {
    mask.beginPath();
    mask.arc(x, y, r, 0, Math.PI * 2);
    mask.fill();
  }
  t.forEach((k, i) => {
    const x = (i % w) * 10 + 5,
      y = Math.floor(i / w) * 10 + 5;
    if (k === 3 || k === 6) {
      mask.fillStyle = k === 6 ? '#f0f' : 'red';
      dot(x, y, 6.7);
      if (map.terrain[i] === 3) water.push(i);
    }
    if (k !== 5) return;
    mask.fillStyle = mask.strokeStyle = '#0f0';
    mask.lineWidth = 6;
    dot(x, y, 3);
    for (const a of [1, w, w - 1, w + 1]) {
      if (t[i + a] !== 5 || Math.abs(((i + a) % w) - (i % w)) > 1) continue;
      mask.beginPath();
      mask.moveTo(x, y);
      mask.lineTo(((i + a) % w) * 10 + 5, Math.floor((i + a) / w) * 10 + 5);
      mask.stroke();
    }
  });
  const soft = surface(w * 10, h * 10);
  soft.filter = 'blur(2px)';
  soft.drawImage(mask.canvas, 0, 0);
  c.drawImage(soft.canvas, 0, 0, W, H);
  // The grass goes on top, so keep the mask aside to read from.
  const guide = surface(W, H);
  guide.drawImage(c.canvas, 0, 0);
  // Feather overlapping, offset swatches. A hard repeat or a mirror axis is
  // particularly conspicuous in wide clearings.
  const a = art.grass.width,
    overlap = 180;
  const swatch = surface(a);
  swatch.drawImage(art.grass, 0, 0);
  swatch.globalCompositeOperation = 'destination-in';
  for (const [u, v] of [
    [overlap, 0],
    [0, overlap],
  ]) {
    const fade = swatch.createLinearGradient(0, 0, u, v);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(1, 'black');
    swatch.fillStyle = fade;
    swatch.fillRect(0, 0, a, a);
  }
  for (let y = -overlap, row = 0; y < H; y += a - overlap, row++) {
    for (let x = -overlap - ((row * 347) % (a - overlap)); x < W; x += a - overlap) c.drawImage(swatch.canvas, x, y);
  }
  const waves = Array.from({ length: W + H }, (_, x) => Math.sin(x * 0.12) * 0.03 + Math.cos(x * 0.035) * 0.06);
  for (let y = 0; y < H; y += band) {
    await breathe();
    const rows = Math.min(band, H - y),
      pixels = c.getImageData(0, y, W, rows);
    seed = tint(pixels.data, guide.getImageData(0, y, W, rows).data, waves, W, y, seed);
    c.putImageData(pixels, 0, y);
  }
  guide.canvas.width = 0;
  c.scale(d, d);
  function shade(x: number, y: number, size: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  for (let i = 0; i < t.length; i++) {
    if (i % w === 0) await breathe();
    const k = t[i],
      x = (i % w) + 0.5,
      y = Math.floor(i / w) + 0.5;
    if (k === 1 || k === 4) shade(x, y, 0.95, k === 1 ? '#16312570' : '#41332980');
    if (k === 2) shade(x, y, 1.5, '#eac3624a');
    if (k === 6 || k === 5) {
      for (let j = 0; j < (k === 6 ? 10 : 5); j++) {
        const u = x + rand() - 0.5,
          v = y + rand() - 0.5,
          s = k === 6 ? 0.065 + rand() * 0.11 : rand() * 0.07;
        c.fillStyle = k === 6 ? '#365449ae' : '#40311f70';
        c.beginPath();
        c.ellipse(u, v, s * 1.35, s * 0.79, 0, 0, 7);
        c.fill();
        c.fillStyle = k === 6 ? (rand() < 0.6 ? '#d1c59e' : '#a6ae96') : '#fff8c64d';
        c.beginPath();
        c.ellipse(u - 0.014, v - 0.023, s, s * 0.52, 0, 0, 7);
        c.fill();
      }
    }
  }
  const cell = art.land.width / 3;
  // Trees and rocks are placed first, then all their shadows fall on the ground, then they are painted on top.
  // Shadows gather on a sheet of their own, so that overlapping ones are no darker.
  const placed: (() => void)[] = [], shadowed = 16, shadows = surface(w * shadowed, h * shadowed), dark = art.landShade.width / 3;
  /** How far down each painting the ground lies under its middle. */
  const foot = [0.95, 0.95, 0.95, 0.84, 0.84, 0.84, 0.78, 0.82, 0.84];
  function stamp(n: number, x: number, y: number, size: number, aspect = 1) {
    const width = size * aspect, alpha = c.globalAlpha;
    const tall = n === 6 ? 0.45 : 1;
    shadows.globalAlpha = alpha;
    shadows.setTransform(shadowed, 0, -SHADOW.x * tall * shadowed, SHADOW.y * tall * shadowed, x * shadowed, (y - (1 - foot[n]) * size) * shadowed);
    shadows.drawImage(art.landShade, (n % 3) * dark + 1, Math.floor(n / 3) * dark + 1, dark - 2, dark - 2, -width / 2, -foot[n] * size, width, size);
    placed.push(() => {
      c.globalAlpha = alpha;
    c.drawImage(
      art.land,
      (n % 3) * cell + 2,
      Math.floor(n / 3) * cell + 2,
      cell - 4,
      cell - 4,
      x - width / 2,
      y - size,
      width,
      size,
    );
    });
  }
  c.imageSmoothingQuality = 'high';
  for (const b of spans) {
    // The deck lies between these shares of the painting's height. A short bridge shows only the first arch.
    const from = 0.125, to = 0.625, painting = art.bridge, tall = b.h / (to - from), wide = b.w + 2;
    const part = Math.min(1, (wide / tall) * (painting.height / painting.width));
    const top = b.y - from * tall;
    c.fillStyle = '#10201c66';
    c.fillRect(b.x, b.y + b.h, b.w, tall * (1 - to) + 0.35);
    // Its ends sink into the road.
    const worn = surface(Math.round(wide * d), Math.round(tall * d)), { width, height } = worn.canvas;
    worn.imageSmoothingQuality = 'high';
    worn.drawImage(painting, 0, 0, painting.width * part, painting.height, 0, 0, width, height);
    const ends = worn.createLinearGradient(0, 0, width, 0);
    for (const [at, color] of [[0, '#0000'], [0.9 / wide, '#000'], [1 - 0.9 / wide, '#000'], [1, '#0000']] as const) ends.addColorStop(at, color);
    worn.globalCompositeOperation = 'destination-in';
    worn.fillStyle = ends;
    worn.fillRect(0, 0, width, height);
    c.drawImage(worn.canvas, b.x - 1, top, wide, tall);
  }
  for (let i = 0; i < t.length; i++) {
    if (i % w === 0) await breathe();
    const k = t[i],
      x = (i % w) + 0.3 + rand() * 0.4,
      y = Math.floor(i / w) + 0.75 + rand() * 0.38;
    if (k === 0 && v[i] < 23) stamp(v[i] < 4 ? 7 : 8, x, y, 0.2 + rand() * 0.38);
    if (k === 2 && v[i] < 112) {
      c.globalAlpha = 0.56 + rand() * 0.34;
      if (v[i] < 23) stamp(7, x, y, 0.42 + rand() * 0.58);
      else stamp(6, x, y, 0.87 + rand() * 0.76, 1.23 + rand() * 0.35);
      c.globalAlpha = 1;
    }
    if (k === 4) {
      const inner = t[i - 1] === 4 && t[i + 1] === 4 && t[i - w] === 4 && t[i + w] === 4;
      if (!inner || v[i] > 93) {
        const s = inner ? 2.06 + rand() * 1.32 : 1.33 + rand() * 0.96;
        const peak = s > 2.43 && v[i] % 3 !== 0 ? 3 : 4 + (v[i] % 2);
        stamp(peak, x, y + 0.11, s, 0.76 + rand() * 0.55);
      }
    }
    if (k === 1) {
      stamp(v[i] < 24 ? 2 : v[i] % 2, x, y, 1 + rand() * 0.63);
      if (v[i] % 3) stamp(rand() < 0.5 ? 0 : 1, x + 0.42, y + 0.18, 0.57 + rand() * 0.65);
    }
  }
  c.globalAlpha = SHADE;
  c.drawImage(shadows.canvas, 0, 0, w, h);
  for (let i = 0; i < placed.length; i++) {
    if (i % 64 === 0) await breathe();
    placed[i]();
  }
  c.globalAlpha = 1;
  const chunks: Sprite[] = [];
  for (let y = 0; y < h; y += span)
    for (let x = 0; x < w; x += span) {
      await breathe();
      const tile = surface(Math.min(w - x, span) * d, Math.min(h - y, span) * d);
      tile.drawImage(c.canvas, -x * d, -y * d);
      const s = new Sprite(art.texture(tile.canvas));
      s.position.set(x, y);
      s.scale.set(1 / d);
      chunks.push(stage.addChild(s));
    }
  c.canvas.width = 0;
  return { chunks, water };
}
