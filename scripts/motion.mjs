// Films the motion study. Strips: one row per unit, time runs left to right. Also writes a half-speed video when ffmpeg exists.
// node scripts/motion.mjs [attack idle walk]   SET=new films the elites, assassins and the troll
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
const base = process.env.BASE ?? 'http://localhost:5180/', tag = process.env.TAG ?? '', zoom = Number(process.env.ZOOM ?? 56);
const scenes = process.argv.slice(2).length ? process.argv.slice(2) : ['attack', 'idle', 'walk'];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const scene of scenes) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', (e) => { console.log('FAIL', scene, 'PAGEERROR', String(e.stack).slice(0, 600)); process.exitCode = 1; });
  await p.goto(`${base}motion.html?scene=${scene}${process.env.SET ? `&set=${process.env.SET}` : ""}&zoom=${zoom}&manual`);
  await p.waitForFunction(() => window.__motion, null, { timeout: 20000 });
  await p.evaluate((s) => { for (let i = 0; i < (s === 'attack' ? 90 : 6); i++) window.__motion.advance(1 / 30); }, scene);
  const fps = scene === 'idle' ? 10 : 30, frames = scene === 'idle' ? 60 : 66, shots = [];
  const dir = `/tmp/motion-${scene}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  for (let i = 0; i < frames; i++) {
    const cells = await p.evaluate((dt) => { const m = window.__motion; m.advance(dt); const v = m.view; return m.lanes.map((l) => { const s = l.c.soldiers[0]; return [(s.x - v.camera.x) * v.camera.zoom + v.width / 2, (s.y - v.camera.y) * v.camera.zoom + v.height / 2, l.type]; }); }, 1 / fps);
    const png = await p.screenshot(); writeFileSync(`${dir}/${String(i).padStart(3, '0')}.png`, png);
    shots.push({ png: png.toString('base64'), cells });
  }
  // Every third frame for attack and walk (0.1 s apart), every fifth for idle (0.5 s apart).
  const picked = shots.filter((_, i) => i % (scene === 'idle' ? 5 : 3) === 0).slice(0, 12 + (scene === 'idle' ? 0 : 4));
  for (const part of [0, 1]) {
    const sheet = await p.evaluate(async ([picked, part, k]) => {
      const W = 118, H = 130, c = document.createElement('canvas'); c.width = 84 + picked.length * W; c.height = 6 * H; const g = c.getContext('2d'); g.fillStyle = '#222'; g.fillRect(0, 0, c.width, c.height); g.font = '14px sans-serif';
      for (const [i, f] of picked.entries()) { const img = new Image(); img.src = 'data:image/png;base64,' + f.png; await img.decode();
        f.cells.slice(part * 6, part * 6 + 6).forEach(([x, y, t], r) => { g.drawImage(img, x - 50 * k, y - 88 * k, W * k, H * k, 84 + i * W, r * H, W - 2, H - 2); if (!i) { g.fillStyle = '#fff'; g.fillText(t, 4, r * H + 66); } }); }
      return c.toDataURL('image/png').split(',')[1];
    }, [picked, part, zoom / 56]);
    writeFileSync(`shots/motion-${scene}-${part + 1}${tag}.png`, Buffer.from(sheet, 'base64'));
  }
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(scene === 'idle' ? 10 : 15), '-i', `${dir}/%03d.png`, '-pix_fmt', 'yuv420p', `shots/motion-${scene}${tag}.mp4`]); } catch { console.log('no video: ffmpeg missing'); }
  console.log('PASS filmed', scene);
  await p.close();
}
await b.close();
