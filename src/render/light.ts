// One sun for the whole battlefield: high on the left, a little in front of everything. All shading and every shadow follows from it.
// So left sides are bright, right sides dark, and shadows fall to the right and slightly away from the viewer.

/** Where the shadow of a point one unit tall lands, right and up the screen. */
export const SHADOW = { x: 0.92, y: 0.25 };
/** How dark the ground is in shadow. Shadows that overlap are no darker than one. */
export const SHADE = 0.5;
export const INK = '#0d1410';

type Rect = readonly [x: number, y: number, w: number, h: number];
type Picture = HTMLCanvasElement | HTMLImageElement;

function blank(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true })!;
}

/** Averages over `r` either side, along a row (`step` 1) or a column (`step` = width). */
function smear(from: Float32Array, to: Float32Array, lines: number, length: number, next: number, step: number, r: number) {
  for (let l = 0; l < lines; l++) {
    const start = l * next;
    let sum = 0;
    for (let i = 0; i < r; i++) sum += from[start + Math.min(i, length - 1) * step] * (i < length ? 1 : 0);
    for (let i = 0; i < length; i++) {
      if (i + r < length) sum += from[start + (i + r) * step];
      if (i - r - 1 >= 0) sum -= from[start + (i - r - 1) * step];
      to[start + i * step] = sum / (2 * r + 1);
    }
  }
}

/**
 * How the sun falls on each painting in a sheet, as grey: lighter than middle grey where it faces the sun, darker where it turns away.
 * The outline stands in for the body's roundness. `side` is where the sun is in the painting: -1 left, or 1 right for paintings that
 * are drawn mirrored; ask for both at once and most of the work is done only once. `pause` is awaited between paintings. `rim` is how much the very edge catches it: none on a town, whose edge is flat ground. Those were painted lit from the left too, so they need more to turn the light round.
 */
export async function sunlight(img: Picture, rects: Rect[], sides: readonly (-1 | 1)[], strength = 1, rim = 1, pause: () => Promise<void> = async () => {}) {
  const K = 2, outs = sides.map(() => blank(img.width, img.height)), small = blank(Math.ceil(img.width / K), Math.ceil(img.height / K));
  small.drawImage(img, 0, 0, small.canvas.width, small.canvas.height);
  for (const [X, Y, W, H] of rects) {
    await pause();
    const x0 = Math.floor(X / K), y0 = Math.floor(Y / K), w = Math.ceil(W / K), h = Math.ceil(H / K);
    const image = small.getImageData(x0, y0, w, h), d = image.data;
    // Room all round, so that the edge of the painting counts as an edge.
    const pad = Math.ceil(Math.min(w, h) * 0.3), pw = w + 2 * pad, ph = h + 2 * pad;
    const solid = new Float32Array(pw * ph), broad = new Float32Array(pw * ph), fine = new Float32Array(pw * ph), spare = new Float32Array(pw * ph);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) solid[(y + pad) * pw + x + pad] = d[(y * w + x) * 4 + 3] / 255;
    const blur = (to: Float32Array, r: number) => {
      to.set(solid);
      for (let n = 0; n < 2; n++) { smear(to, spare, ph, pw, pw, 1, r); smear(spare, to, pw, ph, 1, pw, r); }
    };
    const wide = Math.max(2, Math.round(Math.min(w, h) * 0.14)), near = Math.max(1, Math.round(Math.min(w, h) * 0.025));
    blur(broad, wide);
    blur(fine, near);
    for (const [s, side] of sides.entries()) {
      const power = (side > 0 ? 1.35 : 1) * strength;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y + pad) * pw + x + pad, k = (y * w + x) * 4;
        const slope = (f: Float32Array, r: number) => ((f[i + 1] - f[i - 1]) * -side * 0.88 + (f[i + pw] - f[i - pw]) * -0.48) * -r;
        // Turned from the light, a body falls off faster than it brightens. The lower part also gets less sky.
        const face = -slope(broad, wide) * 1.15 - slope(fine, near) * 0.5 * rim, low = Math.max(0, y / h - 0.55) * 0.2;
        const v = Math.max(-0.42, Math.min(0.26, (face * (face < 0 ? 0.5 : 0.34) - low) * power));
        d[k] = 128 + v * 127 + Math.max(0, v) * 14;
        d[k + 1] = 128 + v * 127;
        d[k + 2] = 128 + v * 127 - v * 22;
        d[k + 3] = 255;
      }
      small.putImageData(image, x0, y0);
      outs[s].drawImage(small.canvas, x0, y0, w, h, X, Y, W, H);
    }
  }
  return outs.map((o) => o.canvas);
}

/** The sheet with that light painted in. `scale` makes a smaller copy. */
export function lit(img: Picture, light: HTMLCanvasElement, scale = 1) {
  const c = blank(Math.round(img.width * scale), Math.round(img.height * scale)), { width, height } = c.canvas;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, width, height);
  c.globalCompositeOperation = 'hard-light';
  c.drawImage(light, 0, 0, width, height);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(img, 0, 0, width, height);
  return c.canvas;
}

/** Soft outlines of a sheet of n across and `rows` down, each with `pad` of empty ground round it, in cells of `size` + 2 `pad`. For paintings that fill their cell. */
export function softOutlines(img: Picture, n: number, rows: number, size: number, pad: number) {
  const full = size + 2 * pad, out = blank(full * n, full * rows), hard = outlines(img, (size * n) / img.width);
  // Many faint copies, shifted a little, make a soft edge in every browser.
  const copies: [number, number][] = [];
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y < 6) copies.push([x, y]);
  for (let i = 0; i < n * rows; i++) {
    const cell = blank(full, full);
    cell.globalCompositeOperation = 'lighter';
    cell.globalAlpha = 1 / copies.length;
    for (const [x, y] of copies) cell.drawImage(hard, (i % n) * size, Math.floor(i / n) * size, size, size, pad + x * (pad / 3), pad + y * (pad / 3), size, size);
    out.drawImage(cell.canvas, (i % n) * full, Math.floor(i / n) * full);
  }
  return out.canvas;
}

/** The outlines of a sheet, filled in. Laid flat on the ground they are its shadows. */
export function outlines(img: Picture, scale: number) {
  const c = blank(Math.round(img.width * scale), Math.round(img.height * scale)), { width, height } = c.canvas;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, width, height);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = INK;
  c.fillRect(0, 0, width, height);
  return c.canvas;
}
