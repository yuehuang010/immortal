// Pictures for judging light and shadow: every soldier facing each way, then towns, mines, forest and hills. Needs the dev server.
// node scripts/light.mjs [tag]   writes shots/light-*.png
import { chromium } from 'playwright';
const tag = process.argv[2] ?? '';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', (e) => { console.log('FAIL', String(e.stack).slice(0, 500)); process.exitCode = 1; });
await p.goto('http://localhost:5180/?seed=7');
await p.waitForFunction(() => window.__game && document.querySelector('.clock')?.textContent, null, { timeout: 60000 });
await p.addStyleTag({ content: '#hud,.hud{display:none!important}' });
const shot = async (n) => { await p.waitForTimeout(500); await p.screenshot({ path: `shots/light-${n}${tag}.png` }); };
await p.evaluate(async () => {
  const { spawnTroops } = await import('/src/sim/world.ts'), { UNITS } = await import('/src/sim/data.ts'), g = __game, w = g.world;
  g.speed = 0; g.paused = true; w.map.terrain.fill(0);
  const home = w.settlements.find((s) => s.owner === 0);
  const c = spawnTroops(w, { owner: 0, front: 'footman', support: ['archer', 'mage'], size: 4, name: 'a', x: home.x, y: home.y, facing: 0 });
  const proto = c.soldiers[0], x0 = home.x - 9, y0 = home.y - 9.5;
  c.soldiers = [];
  Object.keys(UNITS).forEach((type, i) => { for (const left of [0, 1]) { const x = x0 + (i % 7) * 1.35, y = y0 + Math.floor(i / 7) * 2.6 + left * 1.3; c.soldiers.push({ ...proto, id: 9000 + i * 2 + left, type, x, y, px: x, py: y, facing: left ? Math.PI : 0, targetId: null }); } });
  g.view.camera.zoom = 72; g.view.revealAll = true; g.centerOn(home.x - 0.5, home.y - 5.5);
});
await shot('soldiers');
const at = (kind) => p.evaluate((kind) => { const g = __game, w = g.world, q = kind === 'home' ? w.settlements.find((s) => s.owner === 0) : kind === 'town' ? w.settlements.find((s) => s.owner !== 0) : w.sites[Number(kind)]; g.view.revealAll = true; g.view.camera.zoom = 46; g.centerOn(q.x, q.y); }, kind);
for (const k of ['home', 'town', '0', '3']) { await at(k); await shot(k); }
await b.close();
