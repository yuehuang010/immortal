// Packs the scenery of each kind of land from prototype/art/scenery/land-<kind>.png and ground-<kind>.png into src/render/assets/land-<kind>.webp and grass-<kind>.webp.
// Each tree and rock is cut out and set where the valley's (land.webp) stands in its square, at the same height, so that the game can swap one sheet for another.
// node scripts/land.mjs    Also writes shots/lands.jpg: every sheet over its own ground.
import sharp from 'sharp';
const KINDS = ['forest', 'highland', 'marsh'], CELL = 256, SIDE = CELL * 3, GROUND = 1024, A = 'src/render/assets/', P = 'prototype/art/scenery/';
/** The solid part of each of the nine squares of a sheet, with everything faint or belonging to a neighbour left out. */
async function pieces(file) {
  const { data, info: { width: w, height: h } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const solid = (k) => data[k * 4 + 3] >= 110, mark = new Int32Array(w * h), found = Array.from({ length: 9 }, () => ({ ids: new Set(), l: w, r: 0, t: h, b: 0, n: 0 }));
  let id = 0;
  for (let k = 0; k < w * h; k++) {
    if (mark[k] || !solid(k)) continue;
    const queue = [k]; mark[k] = ++id;
    let l = w, r = 0, t = h, b = 0, sx = 0, sy = 0;
    for (let a = 0; a < queue.length; a++) {
      const p = queue[a], x = p % w, y = (p / w) | 0;
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); sx += x; sy += y;
      for (const m of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (m >= 0 && m < w * h && !mark[m] && solid(m)) { mark[m] = id; queue.push(m); }
    }
    if (queue.length < w * h / 60000) continue;
    const f = found[Math.floor((3 * sy) / queue.length / h) * 3 + Math.floor((3 * sx) / queue.length / w)];
    f.ids.add(id); f.n += queue.length; f.l = Math.min(f.l, l); f.r = Math.max(f.r, r); f.t = Math.min(f.t, t); f.b = Math.max(f.b, b);
  }
  return Promise.all(found.map(async ({ ids, l, r, t, b }, i) => {
    if (!ids.size) throw new Error(`${file}: nothing in square ${i}`);
    const width = r - l + 1, height = b - t + 1, out = Buffer.alloc(width * height * 4);
    for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) {
      const p = y * w + x, near = ids.has(mark[p]) || (!mark[p] && data[p * 4 + 3] >= 24 && [p - 1, p + 1, p - w, p + w, p - 2, p + 2, p - 2 * w, p + 2 * w].some((q) => ids.has(mark[q])));
      if (near) out.writeUInt32LE(data.readUInt32LE(p * 4), ((y - t) * width + x - l) * 4);
    }
    return { input: await sharp(out, { raw: { width, height, channels: 4 } }).png().toBuffer(), width, height, l: l / w * 3 - (i % 3), r: r / w * 3 - (i % 3), t: t / h * 3 - Math.floor(i / 3), b: b / h * 3 - Math.floor(i / 3) };
  }));
}
const valley = await pieces(A + 'land.webp'), show = [];
for (const [n, kind] of KINDS.entries()) {
  const tiles = [];
  for (const [i, f] of (await pieces(`${P}land-${kind}.png`)).entries()) {
    // The same height as the valley's, but never wider than its square, and standing on the same line.
    const v = valley[i], k = Math.min(((v.b - v.t) * CELL) / f.height, (CELL - 8) / f.width), width = Math.round(f.width * k), height = Math.round(f.height * k);
    tiles.push({ input: await sharp(f.input).resize(width, height, { fit: 'fill' }).png().toBuffer(), left: (i % 3) * CELL + Math.round((CELL - width) / 2), top: Math.floor(i / 3) * CELL + Math.max(2, Math.round(v.b * CELL) - height) });
  }
  const sheet = await sharp({ create: { width: SIDE, height: SIDE, channels: 4, background: '#0000' } }).composite(tiles).png().toBuffer();
  const a = await sharp(sheet).webp({ quality: 88, effort: 6 }).toFile(`${A}land-${kind}.webp`);
  const ground = await sharp(`${P}ground-${kind}.png`).removeAlpha().resize(GROUND, GROUND, { fit: 'fill' }).png().toBuffer();
  const b = await sharp(ground).webp({ quality: 72, effort: 6 }).toFile(`${A}grass-${kind}.webp`);
  console.log(kind, `${Math.round(a.size / 1024)} KB of scenery, ${Math.round(b.size / 1024)} KB of ground`);
  show.push({ input: await sharp(ground).resize(SIDE, SIDE).composite([{ input: sheet }]).png().toBuffer(), left: n * SIDE, top: 0 });
}
await sharp({ create: { width: SIDE * KINDS.length, height: SIDE, channels: 3, background: '#000' } }).composite(show).jpeg({ quality: 84 }).toFile('shots/lands.jpg');
