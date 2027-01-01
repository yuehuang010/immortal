// Starts a new campaign and plays its first battle, The Road from Lastwatch, as a player would. Needs the dev server.
// BASE=file:///…/dist/immortal.html runs it on the built page instead. Pictures go to shots/lastwatch-*.png.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/', dev = !process.env.BASE;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : note); if (!v) process.exitCode = 1; };
const shot = (n) => p.screenshot({ path: `shots/lastwatch-${n}.png` });
const heard = async () => { const who = await p.textContent('.talk h3'), text = await p.textContent('.talk p'); await p.keyboard.press('Enter'); await p.waitForTimeout(650); return `${who}: ${text}`; };
const words = (ms = 60000) => p.waitForSelector('.talk', { timeout: ms });

await p.goto(base);
await p.click('[data-act="campaign"]');
await words();
await shot('1-opening');
const opening = []; while (await p.isVisible('.talk')) { opening.push(await heard()); await p.waitForTimeout(50); }
ok('a new campaign opens on the road, with its four lines', opening.length === 4 && opening[0].startsWith('Maud: A rider from Westhold'), opening.join(' | '));
ok('no gold, no companies limit', !(await p.isVisible('.res')) && !(await p.isVisible('.companies-count')));
ok('the first objective says how to march', (await p.textContent('.goals')).includes('right-click the road'));
await p.waitForTimeout(400);
await shot('2-lastwatch');
if (dev) {
  // Select by clicking a soldier, march by clicking the ground: only the long walk is ordered from here.
  const at = (x, y) => p.evaluate(([x, y]) => { const v = window.__game.view; return [(x - v.camera.x) * v.camera.zoom + v.width / 2, (y - v.camera.y) * v.camera.zoom + v.height / 2]; }, [x, y]);
  const me = () => p.evaluate(() => { const c = window.__game.world.companies.find((q) => q.owner === 0 && q.kind === 'army'); return c && { id: c.id, x: c.soldiers[0].x, y: c.soldiers[0].y, n: c.soldiers.length, state: c.state }; });
  const q = await me(); await p.mouse.click(...await at(q.x, q.y - 0.3));
  ok('the company is selected', await p.waitForSelector('.company-card.selected', { timeout: 2000 }).then(() => true, () => false));
  await p.mouse.click(...await at(24, 33), { button: 'right' });
  await words(); ok('the troll is announced', (await heard()).includes('troll'));
  ok('marching is ticked off', (await p.textContent('.goals li.done')).includes('Click your company'));
  const go = (x, y) => p.evaluate(([x, y]) => { const g = window.__game; g.command({ type: 'order', companyIds: [g.world.companies.find((c) => c.owner === 0 && c.kind === 'army').id], order: { type: 'march', x, y } }); }, [x, y]);
  const look = (x, y) => p.evaluate(([x, y]) => window.__game.centerOn(x, y), [x, y]);
  await p.evaluate(() => { const g = window.__game; g.command({ type: 'formation', companyIds: [g.world.companies.find((c) => c.owner === 0 && c.kind === 'army').id], formation: 'wedge' }); });
  await go(50, 26); await look(38, 24);
  await p.waitForFunction(() => window.__game.world.companies.some((c) => c.owner === 0 && c.state === 'fighting')); await p.waitForTimeout(4000); await shot('3-troll');
  await words(); ok('the bridge is clear', (await heard()).includes('carried our grain'));
  await p.waitForTimeout(1500); await shot('4-bridge');
  // Heal at Lastwatch before the wolves.
  await go(14, 40);
  await p.waitForFunction(() => { const c = window.__game.world.companies.find((q) => q.owner === 0 && q.kind === 'army'); return c.soldiers.length === c.rosterSize && c.soldiers.every((s) => s.hp === s.maxHp); }, null, { timeout: 180000 });
  await go(72, 33); await words(); ok('the den is announced', (await heard()).includes('den'));
  await look(68, 35); await p.waitForTimeout(4500); await shot('5-wolves');
  await p.waitForFunction(() => !window.__game.world.companies.some((c) => c.design.front === 'wolf'), null, { timeout: 60000 });
  await p.waitForFunction(() => window.__game.world.companies.find((c) => c.owner === 0 && c.kind === 'army').state !== 'fighting');
  await go(107, 36); await words(); await look(102, 32); await shot('6-westhold'); ok('Westhold is in sight', (await heard()).includes('An ogre'));
  await p.waitForFunction(() => { const w = window.__game.world, o = w.companies.find((c) => c.design.front === 'ogre'), c = w.companies.find((q) => q.owner === 0 && q.kind === 'army'); return !o || (c.state === 'fighting' && c.soldiers.some((s) => Math.hypot(o.soldiers[0].x - s.x, o.soldiers[0].y - s.y) < 1.6)); }, null, { timeout: 60000 });
  await p.waitForTimeout(900); await shot('7-ogre');
  await words(120000); const end = []; while (await p.isVisible('.talk')) { end.push(await heard()); await p.waitForTimeout(50); }
  ok('the town thanks its prince', end.length === 3 && end[0].startsWith('Townsfolk: That’s the king’s banner'), end.join(' | '));
  await p.waitForSelector('.banner-end.win'); await shot('8-won');
  ok('the first unlocks are named', (await p.textContent('.banner-end')).includes('Footman'), await p.textContent('.banner-end'));
  await p.click('[data-act="leave"]');
  await p.waitForSelector('.wm-story'); const map = []; while (await p.isVisible('.wm-story')) { map.push(await p.textContent('.wm-story')); if (map.length === 2) { await p.waitForTimeout(500); await shot('11-story'); } await p.click('[data-act="page"]'); }
  ok('two roads open', map.length === 3 && map[1].includes('Two roads, one army'));
  await p.waitForTimeout(500); await shot('9-map');
  ok('Greenhollow or Fenwater next, Midvale closed', (await p.locator('.wm-town.open').count()) === 2, String(await p.locator('.wm-town.open').count()));
} else {
  await p.click('[data-act="gamemenu"]'); await p.click('[data-act="retreat"]'); await p.waitForTimeout(150); await p.click('[data-act="retreat"]');
}
// Giving up, or losing, leads back to Westhold and to another try.
await p.goto(base); await p.click('[data-act="campaign"]'); await words(); while (await p.isVisible('.talk')) { await heard(); await p.waitForTimeout(50); }
await p.click('[data-act="gamemenu"]'); await p.click('[data-act="retreat"]'); await p.waitForTimeout(150); await p.click('[data-act="retreat"]');
await p.waitForSelector('.wm-town'); await p.waitForTimeout(500); await shot('10-lost');
ok('after losing, only Westhold is on the map', (await p.locator('.wm-town').count()) === 1);
await p.click('[data-act="march"]'); await words(); ok('and it can be tried again', true);
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
