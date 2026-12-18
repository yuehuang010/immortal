// Cuts the single paintings in prototype/art/scenery for the game: node scripts/scenery.mjs
import sharp from 'sharp';
const cut = (name) => sharp(`prototype/art/scenery/${name}.png`).trim({ threshold: 4 });
const out = (name) => `src/render/assets/${name}.webp`;
// Bridges, laid over water by src/render/terrain.ts, which knows where on them the deck is, in the pixels of the paintings.
// Each family is cut to the same box, so that its pieces line up: the east–west ones to rows 236–824, the north–south ones to columns 252–772.
// The middle piece of each repeats along a crossing of any length: its last stretch fades into its first, so one copy runs on into the next.
const BOX = { ew: { left: 0, top: 236, width: 1536, height: 589 }, ns: { left: 252, top: 0, width: 521, height: 1536 } };
async function bridge(name, across, fade, scale = 0.5) {
  const box = BOX[across ? 'ew' : 'ns'];
  const { data, info } = await sharp(`prototype/art/scenery/${name}.png`).extract(box).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info, long = across ? W : H, w = across ? W - fade : W, h = across ? H : H - fade, o = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = across ? x : y, k = t < fade ? t / fade : 1, at = (y * W + x) * 4, from = across ? (y * W + x + long - fade) * 4 : ((y + long - fade) * W + x) * 4;
    for (let c = 0; c < 4; c++) o[(y * w + x) * 4 + c] = k < 1 ? Math.round(data[at + c] * k + data[from + c] * (1 - k)) : data[at + c];
  }
  return sharp(o, { raw: { width: w, height: h, channels: 4 } }).resize(Math.round(w * scale)).webp({ quality: 86, alphaQuality: 90 }).toFile(out(name));
}
console.log(await bridge('bridge-ew', true, 128));
console.log(await bridge('bridge-ns', false, 128));
// Their ends, where they reach land, do not repeat.
for (const name of ['bridge-ew-west', 'bridge-ew-east']) console.log(await bridge(name, true, 0));
for (const name of ['bridge-ns-north', 'bridge-ns-south']) console.log(await bridge(name, false, 0));
// Icons, square like the rest.
for (const [name, n] of [['hideout', 220], ['market', 160], ['stable', 160], ['barracks', 160], ['defeat', 300]]) console.log(name, (await cut(name).resize(n, n, { fit: 'contain', background: '#0000' }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: '#0000' }).webp({ quality: 86, alphaQuality: 90 }).toFile(out(name))).size);
// A settlement's picture, the size of a cell of town.webp, where it becomes one more cell: src/render/art.ts.
console.log(await cut('outpost').resize(400, 400, { fit: 'contain', background: '#0000' }).extend({ top: 9, bottom: 9, left: 9, right: 9, background: '#0000' }).webp({ quality: 88, alphaQuality: 90 }).toFile(out('outpost')));
