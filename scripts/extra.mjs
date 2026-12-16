// Large screen, defeat banner, small-screen muster tab, and a 280-soldier performance check.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const open = async (width, height) => {
  const p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack).slice(0, 400)));
  await p.goto(`${base}?seed=7`);
  await p.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  return p;
};
let p = await open(2560, 1440);
await p.keyboard.press('h'); await p.waitForTimeout(400);
await p.screenshot({ path: 'shots/extra-2560.png' });
await p.close();
p = await open(1180, 700);
await p.keyboard.press('h'); await p.waitForTimeout(400);
await p.click('[data-act="tab:muster"]'); await p.waitForTimeout(300);
await p.screenshot({ path: 'shots/extra-small-muster.png' });
await p.keyboard.press('b'); await p.waitForTimeout(400);
await p.screenshot({ path: 'shots/extra-small-designer.png' });
const box = await p.locator('.muster').boundingBox();
console.log('designer fits 1180x700:', box.y >= 0 && box.y + box.height <= 700, JSON.stringify(box));
await p.keyboard.press('Escape');
await p.evaluate(() => { window.__game.world.winner = 1; }); await p.waitForTimeout(600);
await p.screenshot({ path: 'shots/extra-defeat.png' });
await p.close();
p = await open(1440, 900);
const perf = await p.evaluate(async () => {
  const { spawnCompany } = await import('/src/sim/world.ts');
  const g = window.__game, w = g.world; w.map.terrain.fill(0);
  const D = [['footman', 'archer', 'archer'], ['shieldbearer', 'mage', 'priest'], ['lancer', 'archer', 'priest'], ['spearman', 'archer', 'mage']];
  for (let i = 0; i < 40; i++) {
    const side = i % 2, row = Math.floor(i / 2), d = D[row % 4];
    spawnCompany(w, { owner: side, kind: 'army', design: { name: 'Test', front: d[0], support: [d[1], d[2]] }, x: 44 + side * 6 + (row >= 10 ? (side ? 3 : -3) : 0), y: 22 + (row % 10) * 2.6, facing: side ? Math.PI : 0 });
  }
  g.centerOn(48, 34);
  await new Promise((r) => setTimeout(r, 1500));
  const soldiers = w.companies.reduce((a, c) => a + c.soldiers.length, 0), gaps = [];
  let last = performance.now(); const t0 = last;
  await new Promise((r) => { const f = (t) => { gaps.push(t - last); last = t; t - t0 < 5000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
  gaps.sort((a, b) => a - b);
  return { soldiers, fps: Math.round(gaps.length / 5), p99ms: +gaps[Math.floor(gaps.length * 0.99)].toFixed(1), worstMs: +gaps.at(-1).toFixed(1) };
});
console.log('big battle', perf);
await p.screenshot({ path: 'shots/extra-bigbattle.png' });
await b.close();
