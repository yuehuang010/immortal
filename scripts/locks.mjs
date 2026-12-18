// Plays a campaign with made-up rewards, to prove soldiers and buildings unlock separately. Needs the dev server.
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : note); if (!v) process.exitCode = 1; };
const act = (a) => p.click(`[data-act="${a}"]`), shot = (n) => p.screenshot({ path: `shots/locks-${n}.png` }), text = (s) => p.textContent(s);
await p.route('**/src/world/realm.ts*', async (r) => {
  const res = await r.fetch();
  await r.fulfill({ response: res, body: `${await res.text()}
    REALM.beats = []; for (const r of REALM.regions) { delete r.unlocks; delete r.enemy; delete r.after; }
    REALM.start = { units: ['footman', 'settler'], buildings: ['market', 'quarry', 'sawmill', 'walls'] };
    Object.assign(REALM.regions.find((r) => r.id === 'green'), { unlocks: { units: ['spearman', 'archer'] } });
    Object.assign(REALM.regions.find((r) => r.id === 'fen'), { unlocks: { buildings: ['barracks'] } });` });
});
await p.goto('http://localhost:5180/');
// A level for Greenhollow that gives a soldier by trigger and is won at once.
await p.evaluate(async () => {
  const { blankLevel } = await import('/src/sim/leveltools.ts'), { keepLevel } = await import('/src/game/levels.ts');
  const town = (id, owner, x) => ({ id, owner, name: id, x, y: 20, level: 3, buildings: ['barracks'] });
  const l = { ...blankLevel('t', 'Test of locks', 64, 40), region: 'green', rival: false, gold: [5000, 5000], towns: [town('west', 0, 12), town('east', 1, 55)] };
  const time = (seconds) => [{ type: 'time', seconds }];
  l.triggers = [
    { id: 't1', name: 'Gift', on: true, repeat: null, any: false, when: time(4), then: [{ type: 'unlockUnit', side: 0, unit: 'lancer', is: 'unlocked' }] },
    { id: 't2', name: 'End', on: true, repeat: null, any: false, when: time(12), then: [{ type: 'win' }] }];
  const no = keepLevel(l); if (no) throw new Error(no);
});
await holding(p, 'home'); await act('region:green');
ok('the map says what a region unlocks', (await p.locator('.wm-gain li').allTextContents()).join() === 'Spearman,Archer' && await p.locator('.wm-gain svg.painting').count() === 2, await text('.wm-region'));
await act('design');
const cards = () => p.locator('.unit-card .unit-name').allTextContents().then((l) => l.join()), kept = () => p.locator('.roster:not(.new)').allTextContents().then((l) => l.join());
ok('the designer shows only soldiers unlocked', await cards() === 'Footman', await cards());
ok('and only the designs they allow', await kept() === 'Levy', await kept());
await shot('map-designer'); await p.keyboard.press('Escape');
await act('march'); await p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });
await act('speed:0');
await p.keyboard.press('h'); await p.waitForTimeout(300);
if (!(await p.isVisible('.settlement-panel'))) { const box = await p.locator('#viewport').boundingBox(); await p.mouse.click(box.width / 2, box.height / 2); await p.waitForTimeout(300); }
await act('tab:build');
const button = (a) => p.locator(`[data-act="${a}"]`);
ok('a locked building says so', (await button('build:stable').textContent()).includes('Unlocked later') && await button('build:stable').isDisabled());
ok('an open one can be built', await button('build:market').isEnabled());
await shot('build');
await act('tab:muster');
ok('the Barracks stands, yet designs with locked soldiers are left out', await button('recruit:2').count() === 0 && await button('recruit:4').count() === 0);
ok('footmen can be mustered', await button('recruit:0').isEnabled());
await shot('muster');
await act('speed:1'); await p.waitForTimeout(5000);
ok('a trigger unlocks a soldier', (await text('.alerts')).includes('Lancer unlocked'), await text('.alerts'));
ok('and only its building is missing now', (await button('recruit:4').textContent()).includes('Needs a Stable'), await button('recruit:4').textContent());
await p.waitForSelector('.banner-end', { timeout: 20000 });
ok('victory names the rewards', (await text('.banner-end')).replace(/\s+/g, '').includes('SpearmanArcher'), await text('.banner-end'));
await shot('won');
await act('leave'); await act('design');
ok('they stay unlocked on the map, the trigger\'s too', await cards() === 'Footman,Spearman,Lancer,Archer', await cards());
ok('and their designs are back', await kept() === 'Levy,Bowguard,Spearwall,Outriders', await kept());
await shot('map-designer-later');
await p.keyboard.press('Escape'); await act('region:fen');
ok('a region can give a building alone', (await p.locator('.wm-gain li').allTextContents()).join() === 'Barracks');
await p.reload(); await p.click('.continue'); await act('design');
ok('and after loading', await cards() === 'Footman,Spearman,Lancer,Archer', await cards());
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
