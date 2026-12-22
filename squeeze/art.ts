// How each painting is made small for the built page. The files in src/render/assets stay as they are, and the dev server shows those.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

type Recipe = {
  /** Share of the painting's own width that is kept. The page draws it at the old size again. */
  scale: number;
  /** AVIF quality, 1 to 100. */
  quality: number;
  /** Share of its width kept in its outline. */
  edge?: number;
  /** Keep half-clear pixels, for pictures that are laid over others. Costs more than an outline. */
  soft?: boolean;
  /** Fine brushwork laid over it again and again, from a square of this many pixels: a painting of ground can then be kept very small. */
  strokes?: number;
  /** Made only when a battle or a face needs it, so that the title screen opens at once. The page may not link to it. */
  later?: boolean;
};
/** Figures get the most: they are what the player looks at. Paintings behind text, and ground that the game paints over, get the least. */
const RECIPES: [RegExp, Recipe][] = [
  [/^poses$/, { scale: 0.6, quality: 26, edge: 0.6, later: true }],
  [/^town$/, { scale: 0.5, quality: 27, edge: 0.5 }],
  [/^host$/, { scale: 0.4, quality: 26, edge: 0.4 }],
  [/^elites$/, { scale: 0.42, quality: 27, edge: 0.5 }],
  [/^heads$/, { scale: 0.66, quality: 33, soft: true, later: true }],
  [/^land/, { scale: 0.5, quality: 22, edge: 0.5, later: true }],
  [/^grass$/, { scale: 0.15, quality: 40, strokes: 256, later: true }],
  [/^grass/, { scale: 0.18, quality: 40, strokes: 256, later: true }],
  [/^bridge/, { scale: 0.5, quality: 22, edge: 0.5, later: true }],
  [/^valley$/, { scale: 0.76, quality: 28 }],
  [/^muster-meadow$/, { scale: 0.45, quality: 26 }],
  [/^(triumph|ruin)$/, { scale: 0.5, quality: 24, edge: 0.4 }],
  [/^(brass|hide|oak|vellum)$/, { scale: 0.75, quality: 26 }],
  [/^filigree$/, { scale: 0.6, quality: 26, edge: 0.75 }],
  [/^(outpost|hideout|defeat|crown|plinth-.)$/, { scale: 0.5, quality: 26, edge: 0.6 }],
  [/^paths$/, { scale: 0.75, quality: 27, edge: 0.75 }],
  [/./, { scale: 0.6, quality: 28, edge: 0.75 }],
];
export type Small = { size: [number, number]; paint: Buffer; grey?: Buffer; strokes?: Buffer; mask?: { w: number; h: number; pixels: Uint8Array }; later?: boolean };

/** Spreads the colour at a painting's edges out under its clear part. What is hidden there costs space like the rest, and a hard step at the edge costs most. */
function spread(d: Buffer, width: number, height: number): Buffer {
  type Level = { c: Float32Array; w: number; h: number };
  const first = new Float32Array(width * height * 4);
  for (let i = 0; i < first.length; i += 4) if (d[i + 3] > 24) { for (let k = 0; k < 3; k++) first[i + k] = d[i + k]; first[i + 3] = 1; }
  const levels: Level[] = [{ c: first, w: width, h: height }];
  for (let { c, w, h } = levels[0]; w > 1 || h > 1; ) {
    const W = (w + 1) >> 1, H = (h + 1) >> 1, n = new Float32Array(W * H * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) n[((y >> 1) * W + (x >> 1)) * 4 + k] += c[(y * w + x) * 4 + k];
    for (let i = 0; i < n.length; i += 4) if (n[i + 3] > 1) { const v = n[i + 3]; for (let k = 0; k < 4; k++) n[i + k] /= v; }
    levels.push({ c: n, w: W, h: H });
    [c, w, h] = [n, W, H];
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { c, w, h } = levels[l], up = levels[l + 1];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, v = c[i + 3], j = ((y >> 1) * up.w + (x >> 1)) * 4;
      if (v < 1) for (let k = 0; k < 3; k++) c[i + k] += (1 - v) * up.c[j + k];
      c[i + 3] = 1;
    }
  }
  const out = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.max(0, Math.min(255, Math.round(first[i * 4 + k])));
  return out;
}

/** The brushwork alone of a painted ground: how much lighter or darker each point is than the ground about it, half grey for neither. Its edges meet. */
async function brushwork(source: Buffer, side: number, about: number) {
  const seam = 40, n = side + seam, cut = () => sharp(source).removeAlpha().greyscale();
  const at = { left: 300, top: 300, width: n, height: n };
  const [fine, broad] = await Promise.all([cut(), sharp(await cut().png().toBuffer()).blur(about)].map(async (s) => sharp(await s.png().toBuffer()).extract(at).extractChannel(0).raw().toBuffer()));
  const v = (x: number, y: number) => Math.min(255, (127.5 * (fine[y * n + x] + 8)) / (broad[y * n + x] + 8)), data = Buffer.alloc(side * side * 3);
  // The strip past each far edge fades into the near one.
  const across = (x: number, y: number) => (x < seam ? (v(x, y) * x + v(x + side, y) * (seam - x)) / seam : v(x, y));
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) data.fill(Math.round(y < seam ? (across(x, y) * y + across(x, y + side) * (seam - y)) / seam : across(x, y)), (y * side + x) * 3, (y * side + x) * 3 + 3);
  return { data, width: side, height: side };
}

const KEPT = 'node_modules/.cache/immortal-art';
export async function shrink(name: string, source: Buffer): Promise<Small> {
  const recipe = RECIPES.find(([r]) => r.test(name))![1], { scale, quality, edge, soft, strokes, later } = recipe;
  const meta = await sharp(source).metadata(), W = meta.width!, H = meta.height!;
  const sized = async (k: number) => sharp(source).resize(Math.round(W * k), Math.round(H * k), { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  /** Painting is slow and always comes out the same, so what was made before is kept. */
  const avif = async (what: string, make: () => Promise<{ data: Buffer; width: number; height: number }>, q: number) => {
    const key = createHash('sha1').update(source).update(JSON.stringify([what, scale, q, strokes, sharp.versions, 5])).digest('hex'), path = `${KEPT}/${key}.avif`;
    if (existsSync(path)) return readFileSync(path);
    const { data, width, height } = await make();
    const made = await sharp(data, { raw: { width, height, channels: 3 } }).avif({ quality: q, effort: 9, bitdepth: 10, chromaSubsampling: '4:2:0' }).toBuffer();
    mkdirSync(KEPT, { recursive: true });
    writeFileSync(path, made);
    return made;
  };
  const out: Small = { later, size: [W, H], paint: await avif('paint', async () => { const { data, info } = await sized(scale); return { data: spread(data, info.width, info.height), width: info.width, height: info.height }; }, quality) };
  if (strokes) out.strokes = await avif('strokes', () => brushwork(source, strokes, 1 / scale), 40);
  if (!meta.hasAlpha) return out;
  if (soft) out.grey = await avif('grey', async () => {
    // Soft edges need no detail.
    const { data, info } = await sized(scale / 2), grey = Buffer.alloc(info.width * info.height * 3);
    for (let i = 0; i < grey.length; i++) grey[i] = data[((i / 3) | 0) * 4 + 3];
    return { data: grey, width: info.width, height: info.height };
  }, quality);
  else {
    // Smoothed a little first: the specks along a painted edge cost a great deal and nobody sees them.
    const w = Math.round(W * (edge ?? scale)), h = Math.round(H * (edge ?? scale)), solid = await sharp(await sharp(source).extractChannel(3).png().toBuffer()).blur(1).png().toBuffer();
    const { data, info } = await sharp(solid).resize(w, h, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
    out.mask = { w, h, pixels: Uint8Array.from({ length: w * h }, (_, i) => (data[i * info.channels] > 127 ? 1 : 0)) };
  }
  return out;
}
