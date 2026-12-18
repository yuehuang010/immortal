import { Sprite, Container } from 'pixi.js';
import { breathe, surface, type Art } from './art';
import { SHADE, SHADOW } from './light';
import type { GameMap } from '../sim/types';
import type { Biome } from '../sim/mapgen';

const density = 40,
  span = 16,
  band = 64;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

type Colour = readonly [r: number, g: number, b: number];
/** What the code paints between the painted pieces: the bank, the water by it and how much darker it is further out, and the light on a hill. */
const LOOKS: Record<Biome, { shore: Colour; water: Colour; deep: Colour; hill: string; wood: string }> = {
  vale: { shore: [177, 161, 113], water: [105, 179, 166], deep: [72, 71, 39], hill: '#eac3624a', wood: '#16312570' },
  forest: { shore: [138, 128, 88], water: [92, 160, 140], deep: [66, 70, 44], hill: '#c9c4703a', wood: '#12291f7c' },
  highland: { shore: [168, 162, 146], water: [112, 172, 178], deep: [74, 70, 44], hill: '#e2c48a42', wood: '#1d2f2a66' },
  marsh: { shore: [112, 99, 68], water: [104, 142, 110], deep: [58, 60, 34], hill: '#d2c07a36', wood: '#1c2a1c70' },
};

/** Sun, grain, roads, shores and water for a band of rows starting at `top`. Returns the random seed to go on with. */
function tint(b: Uint8ClampedArray, m: Uint8ClampedArray, waves: number[], W: number, top: number, seed: number, { shore: bank, water, deep: gloom }: (typeof LOOKS)[Biome]) {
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
        r += (bank[0] + noise * 70 - r) * shore;
        g += (bank[1] + noise * 53 - g) * shore;
        l += (bank[2] + noise * 45 - l) * shore;
        r += (water[0] - deep * gloom[0] + noise * 36 + foam - r) * river;
        g += (water[1] - deep * gloom[1] + noise * 43 + foam - g) * river;
        l += (water[2] - deep * gloom[2] + noise * 48 + foam - l) * river;
      }
      b[i] = r + grain;
      b[i + 1] = g + grain;
      b[i + 2] = l + grain;
    }
  return seed;
}

/** Where a road crosses water: rectangles of road with water north and south of them. Only roads that run east and west. */
type Span = { x: number; y: number; w: number; h: number };
export function bridges({ w, h, terrain: t }: GameMap): Span[] {
  const out: Span[] = [];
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
    look = LOOKS[map.biome ?? 'vale'],
    W = w * d,
    H = h * d;
  // A road may turn and run north or south over the water, from one crossing to another. Such a run has a painting of its own, seen from above,
  // and the crossings it meets go on unbroken over the joint.
  const upright = (b: Span) => b.h > 2 && b.h > b.w;
  const ups = spans.filter(upright), flats = spans.filter((b) => !upright(b)).map((b) => ({ ...b, shut: [false, false] }));
  // A road that steps a row up or down partway over is one crossing, a row thicker where it steps.
  for (let k = 0; k < flats.length; k++) {
    const b = flats[k], o = flats.find((o) => o !== b && o.x === b.x + b.w && o.y < b.y + b.h && b.y < o.y + o.h);
    if (!o) continue;
    const y = Math.min(b.y, o.y);
    Object.assign(b, { y, w: b.w + o.w, h: Math.max(b.y + b.h, o.y + o.h) - y });
    flats.splice(flats.indexOf(o), 1);
    k--;
  }
  const joined = ups.map((u) => [u.y, u.y + u.h - 1].map((row) => {
    const west = flats.find((b) => b.h === 1 && b.y === row && b.x + b.w === u.x), east = flats.find((b) => b.h === 1 && b.y === row && b.x === u.x + u.w);
    if (west && east) { west.w += u.w + east.w; west.shut[1] = east.shut[1]; flats.splice(flats.indexOf(east), 1); }
    else if (west) { west.w += u.w; west.shut[1] = true; }
    else if (east) { east.x = u.x; east.w += u.w; east.shut[0] = true; }
    return { west: !!west, east: !!east };
  }));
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
  // Where a crossing reaches land the road widens into a bed of packed earth as wide as the deck, for its cobbles and wing walls to stand on.
  mask.fillStyle = '#0f0';
  for (const b of flats) for (const k of [0, 1]) {
    if (b.shut[k]) continue;
    mask.beginPath();
    mask.ellipse((k ? b.x + b.w + 0.7 : b.x - 0.7) * 10, (b.y + b.h / 2 + 0.15) * 10, 13, (b.h / 2 + 0.55) * 10, 0, 0, Math.PI * 2);
    mask.fill();
  }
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
    seed = tint(pixels.data, guide.getImageData(0, y, W, rows).data, waves, W, y, seed, look);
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
    if (k === 1 || k === 4) shade(x, y, 0.95, k === 1 ? look.wood : '#41332980');
    if (k === 2) shade(x, y, 1.5, look.hill);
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
  const { across, upright: along, west, east, north, south } = art.bridge;
  // Where things are on the paintings, in their own pixels: scripts/scenery.mjs cuts every east–west piece to rows 236–824 of a 1536-wide painting,
  // every north–south one to columns 252–772 of a 1536-tall one. A tile is the width of the road between the parapets: 252 pixels across, 398 along.
  const EW = { tile: 252, deck: [303 - 236, 555 - 236], clear: 350 - 236, foot: 774 - 236, west: 462, east: 1045, arch: 405, height: 589 };
  const NS = { tile: 398, road: [315 - 252, 713 - 252], north: 449, south: 1271, width: 521 };
  const from = EW.deck[0] / EW.height, to = EW.deck[1] / EW.height, side = NS.road[0] / NS.width, inner = NS.road[1] / NS.width;
  /** Draws a picture with one edge fading out over the given share of it. */
  function faded(on: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, sx: number, sy: number, sw: number, sh: number,
    dx: number, dy: number, dw: number, dh: number, edge: 'left' | 'right' | 'top' | 'bottom', share: number) {
    const tmp = surface(Math.max(1, Math.round(dw * d)), Math.max(1, Math.round(dh * d))), { width, height } = tmp.canvas;
    tmp.imageSmoothingQuality = 'high';
    tmp.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
    const flat = edge === 'left' || edge === 'right', g = flat ? tmp.createLinearGradient(0, 0, width, 0) : tmp.createLinearGradient(0, 0, 0, height);
    const out = edge === 'left' || edge === 'top';
    g.addColorStop(0, out ? '#0000' : '#000');
    g.addColorStop(out ? share : 1 - share, '#000');
    g.addColorStop(1, out ? '#000' : '#0000');
    tmp.globalCompositeOperation = 'destination-in';
    tmp.fillStyle = g;
    tmp.fillRect(0, 0, width, height);
    on.drawImage(tmp.canvas, dx, dy, dw, dh);
  }
  for (const b of flats) {
    // The cobbles fill the road's row; the far parapet stands above it and the arches hang below over the water.
    // A crossing more than a row thick, where a road crosses at a slant, repeats the cobbles row by row rather than growing every stone.
    const unit = 1 / (to - from), back = from * unit, face = (1 - to) * unit, tall = back + b.h + face;
    // An end on land has its own painting: an end post, a wing wall into the bank and the cobbles breaking up on the road.
    // One that turns a corner onto an upright run stops square instead.
    const land = [(EW.west - 0) / EW.tile, (1536 - EW.east) / EW.tile], [l, r] = b.shut.map((shut, k) => (shut ? 0 : land[k]));
    const wide = b.w + l + r, top = b.y - back, step = (unit * across.width) / across.height;
    const worn = surface(Math.round(wide * d), Math.round(tall * d)), H = across.height;
    worn.imageSmoothingQuality = 'high';
    /** Part of an east–west piece, its rows laid out for this crossing's thickness, onto a canvas in tiles. */
    const rows = (on: CanvasRenderingContext2D, img: CanvasImageSource, sx: number, sw: number, x: number, w: number) => {
      const k = H / EW.height;
      on.drawImage(img, sx, 0, sw, EW.deck[0] * k, x * d, 0, w * d + 0.5, back * d + 0.5);
      // Rows after the first leave out the far parapet's shadow along its top.
      for (let row = 0; row < b.h; row++) {
        const sy = row ? EW.clear : EW.deck[0];
        on.drawImage(img, sx, sy * k, sw, (EW.deck[1] - sy) * k, x * d, (back + row) * d, w * d + 0.5, d + 0.5);
      }
      on.drawImage(img, sx, EW.deck[1] * k, sw, (EW.height - EW.deck[1]) * k, x * d, (back + b.h) * d, w * d + 0.5, face * d + 0.5);
    };
    // An arch stands under the middle of every crossing, so that a short one has one between its ends.
    let start = l + b.w / 2 - EW.arch / EW.tile;
    while (start > l) start -= step;
    for (let x = start; x < l + b.w; x += step) {
      const cut = Math.max(0, l - x) / step, stop = Math.min(1, (l + b.w - x) / step);
      if (stop > cut) rows(worn, across, cut * across.width, (stop - cut) * across.width, x + cut * step, (stop - cut) * step);
    }
    // The ends reach this far past their posts over the water, and fade into the middle over their last stretch.
    const reach = Math.max(0.5, Math.min(1.3, b.w / 2 - 0.5)), px = west.width / 1536;
    for (const [k, img] of [[0, west], [1, east]] as const) {
      if (b.shut[k]) continue;
      const wideEnd = land[k] + reach, sx = k ? (EW.east - reach * EW.tile) * px : 0, end = surface(Math.round(wideEnd * d), Math.round(tall * d));
      end.imageSmoothingQuality = 'high';
      rows(end, img, sx, wideEnd * EW.tile * px, 0, wideEnd);
      // On land the road lies on the ground, so there is no face below it: the wall stops at the post and goes down into the water there.
      const post = k ? reach : land[0], edge = 30 / EW.tile;
      end.clearRect(k ? (post + edge) * d : 0, (back + b.h - 0.04) * d, k ? end.canvas.width : (post - edge) * d, end.canvas.height);
      // And its cobbles have no straight edge there: they give way to the earth along both sides, more so further from the water.
      const rub = surface(end.canvas.width, end.canvas.height), sides = rub.createLinearGradient(0, back * d, 0, (back + b.h) * d);
      for (const [at, a] of [[0, 1], [0.22, 0.6], [0.45, 0], [0.55, 0], [0.8, 0.6], [1, 1]] as const) sides.addColorStop(at, `rgba(0,0,0,${a})`);
      rub.fillStyle = sides;
      rub.fillRect(0, back * d - 2, rub.canvas.width, b.h * d + 4);
      const along = rub.createLinearGradient((post + (k ? 1 : -1) * edge) * d, 0, (post + (k ? 1 : -1) * (edge + 0.9)) * d, 0);
      along.addColorStop(0, '#0000');
      along.addColorStop(1, '#000');
      rub.globalCompositeOperation = 'destination-in';
      rub.fillStyle = along;
      rub.fillRect(0, 0, rub.canvas.width, rub.canvas.height);
      end.globalCompositeOperation = 'destination-out';
      end.drawImage(rub.canvas, 0, 0);
      end.globalCompositeOperation = 'source-over';
      faded(worn, end.canvas, 0, 0, end.canvas.width, end.canvas.height, (k ? l + b.w - reach : 0) * d, 0, wideEnd * d, tall * d, k ? 'left' : 'right', 0.18 / wideEnd);
    }
    // Cobbles off the bridge lie only on land: where a road steps beside the water, they stop at the shore.
    const wet = surface(worn.canvas.width, worn.canvas.height);
    wet.fillStyle = '#000';
    for (let y = b.y; y < b.y + b.h; y++) for (let x = Math.floor(b.x - l); x < b.x + b.w + r; x++) {
      if ((x >= b.x && x < b.x + b.w) || x < 0 || x >= w || map.terrain[y * w + x] !== 3) continue;
      wet.fillRect((x - b.x + l - 0.05) * d, (back + y - b.y - 0.05) * d, 1.1 * d, 1.1 * d);
    }
    const dry = surface(worn.canvas.width, worn.canvas.height);
    dry.filter = `blur(${0.05 * d}px)`;
    dry.drawImage(wet.canvas, 0, 0);
    worn.globalCompositeOperation = 'destination-out';
    worn.drawImage(dry.canvas, 0, 0);
    worn.globalCompositeOperation = 'source-over';
    const { width, height } = worn.canvas, lift = (EW.foot - EW.deck[1]) / EW.tile, waterline = back + b.h + lift;
    // Under the deck the water is in shade, seen through the arches.
    const under = c.createLinearGradient(0, b.y + b.h - 0.1, 0, top + waterline + 0.15);
    under.addColorStop(0, '#0d1410b0');
    under.addColorStop(0.75, '#0d141060');
    under.addColorStop(1, '#0d141000');
    c.fillStyle = under;
    c.fillRect(b.x, b.y + b.h - 0.1, b.w, top + waterline + 0.15 - (b.y + b.h - 0.1));
    // A close, soft shadow all round it, darkest where piers meet the water and walls meet the earth.
    const shade = surface(width, height);
    shade.filter = `blur(${0.07 * d}px)`;
    shade.drawImage(worn.canvas, 0, 0);
    shade.filter = 'none';
    shade.globalCompositeOperation = 'source-in';
    shade.fillStyle = '#0d1410';
    shade.fillRect(0, 0, width, height);
    c.globalAlpha = 0.55;
    c.drawImage(shade.canvas, b.x - l + 0.05, top + 0.09, wide, tall);
    c.globalAlpha = 1;
    c.drawImage(worn.canvas, b.x - l, top, wide, tall);
  }
  /** Part of the upright painting, between these shares of its width, repeated down the map to fill the given box. */
  function lay(left: number, right: number, x: number, y: number, wide: number, long: number) {
    const sx = left * along.width, sw = (right - left) * along.width, k = sw / wide, piece = along.height / k;
    for (let done = 0; done < long - 1e-6; done += piece) {
      const n = Math.min(piece, long - done);
      c.drawImage(along, sx, 0, sw, n * k, x, y + done, wide, n);
    }
  }
  ups.forEach((u, i) => {
    const [above, below] = joined[i], end = u.y + u.h, overAll = u.w / (inner - side), x0 = u.x - side * overAll, wall = side * overAll;
    const crossed = above.west || above.east, under = below.west || below.east;
    // The run itself, walls and all, from below the deck it leaves to the far parapet of the deck it reaches.
    const y0 = crossed ? u.y + 1.05 : u.y, y1 = under ? end - 1.15 : end;
    // A soft shadow on the water along its east side, where the sun from the west throws it.
    const from0 = crossed ? u.y + 1.6 : y0, long = Math.max(0.1, end - from0), lee = surface(Math.round(0.45 * d), Math.round(long * d));
    const across_ = lee.createLinearGradient(0, 0, lee.canvas.width, 0), down = lee.createLinearGradient(0, 0, 0, lee.canvas.height);
    across_.addColorStop(0, '#0d141080');
    across_.addColorStop(1, '#0d141000');
    lee.fillStyle = across_;
    lee.fillRect(0, 0, lee.canvas.width, lee.canvas.height);
    down.addColorStop(0, '#000');
    down.addColorStop(Math.max(0, 1 - 0.6 / long), '#000');
    down.addColorStop(1, '#0000');
    lee.globalCompositeOperation = 'destination-in';
    lee.fillStyle = down;
    lee.fillRect(0, 0, lee.canvas.width, lee.canvas.height);
    c.drawImage(lee.canvas, x0 + overAll - 0.05, from0, 0.45, long);
    lay(0, 1, x0, y0, overAll, y1 - y0);
    // Its road opens into the decks it meets, through their parapets.
    const k = ((inner - side) * along.width) / u.w;
    if (crossed) faded(c, along, side * along.width, 0, (inner - side) * along.width, 0.8 * k, u.x, u.y + 0.5, u.w, 0.8, 'top', 0.45);
    if (under) faded(c, along, side * along.width, 0, (inner - side) * along.width, 0.8 * k, u.x, end - 1.35, u.w, 0.8, 'bottom', 0.45);
    // Where it turns a corner, its wall closes the end of the deck it turns onto.
    if (crossed && !above.west) lay(0, side, x0, u.y - 0.22, wall, y0 - u.y + 0.22);
    if (crossed && !above.east) lay(inner, 1, u.x + u.w, u.y - 0.22, wall, y0 - u.y + 0.22);
    if (under && !below.west) lay(0, side, x0, y1, wall, end + 0.2 - y1);
    if (under && !below.east) lay(inner, 1, u.x + u.w, y1, wall, end + 0.2 - y1);
    // An end on land, as for the crossings, its posts at the water's edge.
    const scale = overAll / NS.width, py = north.height / 1536, reach = Math.min(1.3, u.h / 2);
    if (!crossed) {
      const sy1 = NS.north + reach * NS.tile;
      faded(c, north, 0, 0, north.width, sy1 * py, x0, u.y - 0.15 - NS.north * scale, overAll, sy1 * scale, 'bottom', 0.35 / (sy1 * scale));
    }
    if (!under) {
      const sy0 = NS.south - reach * NS.tile;
      faded(c, south, 0, sy0 * py, south.width, (1536 - sy0) * py, x0, end + 0.15 - reach * NS.tile * scale, overAll, (1536 - sy0) * scale, 'top', 0.35 / ((1536 - sy0) * scale));
    }
  });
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
