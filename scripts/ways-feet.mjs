// Draws every blow aimed down the screen over a grid of twentieths, to read off how far a weapon hangs below the feet: node scripts/ways-feet.mjs [names]
// The numbers go under `hang` in scripts/poses.mjs. Writes shots/ways-feet.jpg.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
const places = JSON.parse(readFileSync('src/render/assets/poses.json', 'utf8')), names = Object.keys(places).filter((n) => /OutSE?$/.test(n) && (!process.argv[2] || process.argv.slice(2).some((t) => n.startsWith(t + 'Out')))), C = 9, W = 150, H = 170, tiles = [];
for (const [i, n] of names.entries()) {
  const p = places[n], k = Math.min(140 / p[2], 140 / p[3]), w = Math.round(p[2] * k), h = Math.round(p[3] * k), left = (i % C) * W + 5, top = Math.floor(i / C) * H + 4;
  tiles.push({ input: await sharp('src/render/assets/poses.webp').extract({ left: p[0], top: p[1], width: p[2], height: p[3] }).resize(w, h).png().toBuffer(), left, top });
  const lines = [0, 5, 10, 15, 20, 25, 30].map((q) => `<line x1="0" x2="140" y1="${h - h * q / 100 - .5}" y2="${h - h * q / 100 - .5}" stroke="${q % 10 ? '#fff6' : q ? '#fff' : '#f00'}" stroke-width="1"/>`).join('');
  tiles.push({ input: Buffer.from(`<svg width="145" height="166">${lines}<text x="2" y="160" font-size="12" fill="#fff">${n.replace('Out', ' ')}</text></svg>`), left, top });
}
await sharp({ create: { width: C * W, height: H * Math.ceil(names.length / C), channels: 3, background: '#6a7a4c' } }).composite(tiles).jpeg({ quality: 88 }).toFile('shots/ways-feet.jpg');
