// Packs the talking portraits of prototype/art/heads/<name>.png into src/render/assets/heads.{webp,json}.
// Each sheet has six frames: rest, "eh", "ah" / "oh", blink, brows raised. Only the mouth and the eyes are kept from frames 2 to 6, cut with soft edges and
// lined up with the first, so the rest of the face cannot move. shots/heads.png shows every face put together as in the game.
import sharp from 'sharp';
import { existsSync, writeFileSync } from 'node:fs';
const OUT = 288;
// In pixels of one 512 frame: the square to keep [left, top, size], then the middle and half size of the mouth and of the eyes [x, y, rx, ry].
const heads = {
  harl: { crop: [60, 0, 440], mouth: [325, 275, 80, 66], eyes: [325, 180, 92, 48] },
  maud: { crop: [50, 0, 440], mouth: [322, 278, 72, 60], eyes: [320, 178, 88, 50] },
  prince: { crop: [60, 0, 440], mouth: [325, 275, 80, 66], eyes: [325, 180, 92, 48] },
  townsfolk: { crop: [40, 0, 440], mouth: [318, 285, 84, 68], eyes: [315, 172, 94, 48] },
  rodric: { crop: [50, 0, 440], mouth: [336, 264, 80, 72], eyes: [326, 163, 92, 48] },
  soldier: { crop: [64, 0, 440], mouth: [332, 262, 74, 58], eyes: [328, 178, 78, 36] },
};
const FRAMES = ['base', 'eh', 'ah', 'oh', 'blink', 'brows'];
const placed = [], json = {};
for (const [name, h] of Object.entries(heads)) {
  const file = `prototype/art/heads/${name}.png`;
  if (!existsSync(file)) { console.log('missing', name); continue; }
  const sheet = await sharp(file).resize(1536, 1024, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  const cell = (i) => { const out = Buffer.alloc(512 * 512 * 4); for (let y = 0; y < 512; y++) sheet.copy(out, y * 2048, ((Math.floor(i / 3) * 512 + y) * 1536 + (i % 3) * 512) * 4, ((Math.floor(i / 3) * 512 + y) * 1536 + (i % 3) * 512 + 512) * 4); return out; };
  const base = cell(0), inside = (x, y, [cx, cy, rx, ry], more = 1) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < more;
  json[name] = {};
  const [left, top, size] = h.crop, k = OUT / size;
  for (const [i, pose] of FRAMES.entries()) {
    const px = cell(i), part = i === 0 ? null : i < 4 ? h.mouth : h.eyes, other = i < 4 ? h.mouth : h.eyes;
    let best = { d: Infinity, dx: 0, dy: 0 };
    if (part) {
      // Line up by the face and what surrounds it, leaving out the part that moves.
      for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) {
        let d = 0, n = 0;
        for (let y = 60; y < 400; y += 5) for (let x = 130; x < 450; x += 5) {
          if (inside(x, y, other, 1.3) || Math.hypot(x - part[0], y - part[1]) > 170) continue;
          const a = (y * 512 + x) * 4, b = ((y + dy) * 512 + x + dx) * 4;
          if (base[a + 3] < 200) continue;
          for (let c = 0; c < 3; c++) d += Math.abs(base[a + c] - px[b + c]);
          n++;
        }
        if (d / n < best.d) best = { d: d / n, dx, dy };
      }
    }
    const box = part ? [part[0] - part[2], part[1] - part[3], part[2] * 2, part[3] * 2] : [left, top, size, size];
    const data = Buffer.alloc(box[2] * box[3] * 4);
    for (let y = 0; y < box[3]; y++) for (let x = 0; x < box[2]; x++) {
      const u = box[0] + x, v = box[1] + y, to = (y * box[2] + x) * 4, from = ((v + best.dy) * 512 + u + best.dx) * 4;
      if (u + best.dx >= 512 || v + best.dy >= 512) continue;
      px.copy(data, to, from, from + 4);
      if (part) { const r = Math.hypot((u - part[0]) / part[2], (v - part[1]) / part[3]); data[to + 3] *= Math.max(0, Math.min(1, (1 - r) / 0.22)); }
      else if (data[to + 3] < 60) data[to + 3] = 0;
    }
    const w = Math.round(box[2] * k), hh = Math.round(box[3] * k);
    placed.push({ name, pose, w, h: hh, left: Math.round((box[0] - left) * k), top: Math.round((box[1] - top) * k), input: await sharp(data, { raw: { width: box[2], height: box[3], channels: 4 } }).resize(w, hh).png().toBuffer() });
    if (part) console.log(name, pose, 'moved', best.dx, best.dy, 'difference', best.d.toFixed(1));
  }
}
// Faces in one row, their parts in rows below.
const WIDTH = 1440; let x = 0, y = 0, row = 0;
for (const p of [...placed].sort((a, b) => b.h - a.h)) { if (x + p.w > WIDTH) { x = 0; y += row + 2; row = 0; } p.x = x; p.y = y; x += p.w + 2; row = Math.max(row, p.h); }
const canvas = (width, height, background) => sharp({ create: { width, height, channels: 4, background } });
for (const p of placed) json[p.name][p.pose] = [p.x, p.y, p.w, p.h, p.left, p.top];
const info = await canvas(WIDTH, y + row, '#0000').composite(placed.map((p) => ({ input: p.input, left: p.x, top: p.y }))).webp({ quality: 90, effort: 5 }).toFile('src/render/assets/heads.webp');
writeFileSync('src/render/assets/heads.json', `{\n${Object.entries(json).map(([n, v]) => ` "${n}": { ${Object.entries(v).map(([q, r]) => `"${q}": [${r}]`).join(', ')} }`).join(',\n')}\n}\n`);
console.log(`${Object.keys(json).length} faces, ${WIDTH}x${y + row}, ${Math.round(info.size / 1024)} KB`);
const marks = [];
Object.keys(json).forEach((name, j) => [[], ['eh'], ['ah'], ['oh'], ['blink'], ['ah', 'brows']].forEach((on, i) => {
  for (const pose of ['base', ...on]) { const p = placed.find((q) => q.name === name && q.pose === pose); marks.push({ input: p.input, left: i * 300 + (pose === 'base' ? 0 : p.left), top: j * 300 + (pose === 'base' ? 0 : p.top) }); }
}));
await canvas(1800, Object.keys(json).length * 300, '#35506e').composite(marks).png().toFile('shots/heads.png');
