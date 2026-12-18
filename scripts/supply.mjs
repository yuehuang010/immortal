// The + badge: one company outside supply, one idle inside, one recovering inside.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 500)));
const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) process.exitCode = 1; };
await p.goto(`${base}?seed=7`); await p.waitForFunction(() => window.__game, null, { timeout: 20000 }); await p.waitForTimeout(600);
const ids = await p.evaluate(async () => {
  const { spawnCompany } = await import('/src/sim/world.ts');
  const g = window.__game, w = g.world, t = w.settlements.find((s) => s.owner === 0), d = { name: 'Bowguard', front: 'footman', support: ['archer', 'priest'] };
  w.companies = w.companies.filter((c) => c.kind !== 'monster');
  const mk = (x, y) => spawnCompany(w, { owner: 0, kind: 'army', design: d, x, y });
  const inside = mk(t.x - 4, t.y - 5), hurt = mk(t.x + 4, t.y - 5), outside = mk(t.x + 15, t.y);
  hurt.soldiers.splice(5); for (const s of hurt.soldiers) s.hp *= 0.4;
  g.centerOn(t.x + 8, t.y);
  return [inside.id, hurt.id, outside.id];
});
await p.waitForTimeout(1500);
await p.evaluate((ids) => window.__game.selectCompanies(ids), ids); await p.waitForTimeout(300);
const cards = await p.locator('.company-card').allInnerTexts();
const card = (i) => cards.find((_, k) => k === i) ?? '';
ok('cards: in supply, reinforcing, and no warning outside', cards.filter((c) => /\+ In supply/.test(c)).length === 1 && cards.filter((c) => /\+ Reinforcing/.test(c)).length === 1 && !cards.some((c) => /No supply/.test(c)), JSON.stringify(cards));
for (const z of [34, 14, 72]) {
  await p.evaluate(([z, ids]) => { const g = window.__game, c = g.company(ids[1]), t = g.world.settlements.find((s) => s.owner === 0); g.view.camera.zoom = z; if (z === 72) g.centerOn(c.x - 2, c.y + 1); else g.centerOn(t.x + 8, t.y); }, [z, ids]);
  await p.waitForTimeout(300); await p.screenshot({ path: `shots/supply-${z}.png` });
}
ok('no errors', !errors.length, errors.join());
await b.close();
