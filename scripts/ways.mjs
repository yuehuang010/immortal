// Films fighting in all eight directions: node scripts/ways.mjs footman lancer ... (up to four at a time). Writes shots/ways-film-<first name>.jpg:
// for each, a row of eight at the guard, the wind-up and the strike, starting to the right and going round by way of down the screen.
import { chromium } from 'playwright';
import sharp from 'sharp';
const base = process.env.BASE ?? 'http://localhost:5180/', types = process.argv.slice(2), zoom = 84;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 2160, height: 320 + 300 * types.length } });
p.on('pageerror', (e) => { console.log('FAIL', String(e.stack).slice(0, 600)); process.exitCode = 1; });
await p.goto(`${base}motion.html?scene=ways&types=${types.join()}&zoom=${zoom}&manual`);
await p.waitForFunction(() => window.__motion, null, { timeout: 20000 });
const W = 190, H = 220, tiles = [], got = new Map();
await p.evaluate(() => { for (let i = 0; i < 90; i++) window.__motion.advance(1 / 30); });
for (let f = 0; f < 240 && got.size < types.length * 24; f++) {
  const cells = await p.evaluate(async () => { const m = window.__motion, { poseOf } = await import('/src/sim/pose.ts'); m.advance(1 / 30); const v = m.view;
    return m.lanes.map((l) => { const s = l.c.soldiers[0], q = poseOf(m.world, l.c, s, 0); return { x: (s.x - v.camera.x) * v.camera.zoom + v.width / 2, y: (s.y - v.camera.y) * v.camera.zoom + v.height / 2, kind: q.kind, t: q.t ?? 0 }; }); });
  const want = cells.flatMap((c, i) => { const k = c.kind === 'guard' ? 0 : c.kind === 'windup' && c.t > 0.5 ? 1 : c.kind === 'strike' && c.t > 0.12 && c.t < 0.4 ? 2 : -1; return k < 0 || got.has(`${i}/${k}`) ? [] : [{ i, k, ...c }]; });
  if (!want.length) continue;
  const png = await p.screenshot();
  for (const { i, k, x, y } of want) { const left = Math.round(Math.max(0, Math.min(2160 - W, x - W / 2))), top = Math.round(Math.max(0, Math.min(320 + 300 * types.length - H, y - H * 0.7))); got.set(`${i}/${k}`, await sharp(png).extract({ left, top, width: W, height: H }).toBuffer()); }
}
for (const [key, input] of got) { const [i, k] = key.split('/').map(Number); tiles.push({ input, left: (i % 8) * W, top: ((i >> 3) * 3 + k) * H }); }
await sharp({ create: { width: W * 8, height: H * 3 * types.length, channels: 3, background: '#222' } }).composite(tiles).jpeg({ quality: 84 }).toFile(`shots/ways-film-${types[0]}.jpg`);
console.log(types.join(' '), `${got.size} of ${types.length * 24} moments caught`);
await b.close();
