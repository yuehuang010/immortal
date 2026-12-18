// Selection stickiness and touchpad/mouse camera control in a real browser.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 500)));
const ok = (name, v, extra = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : extra); if (!v) process.exitCode = 1; };
const at = (x, y) => p.evaluate(([x, y]) => { const v = window.__game.view; return [(x - v.camera.x) * v.camera.zoom + v.width / 2, (y - v.camera.y) * v.camera.zoom + v.height / 2]; }, [x, y]);
const sel = () => p.evaluate(() => [...window.__game.selected].join());
const cam = () => p.evaluate(() => ({ ...window.__game.view.camera }));
const pause = (ms) => p.waitForTimeout(ms);
const wheel = (init) => p.evaluate((i) => { const el = document.querySelector('#viewport canvas') ?? document.querySelector('#viewport'); const e = new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 720, clientY: 450, ...i }); el.dispatchEvent(e); return e.defaultPrevented; }, init);
await p.goto(`${base}?seed=7`);
await p.waitForFunction(() => window.__game, null, { timeout: 20000 });
await pause(700);
await p.evaluate(() => window.__game.setSpeed(0));
const c = await p.evaluate(() => { const q = window.__game.world.companies.find((v) => v.owner === 0 && v.kind === 'army'); return { id: q.id, x: q.x, y: q.y }; });
const town = await p.evaluate(() => { const s = window.__game.world.settlements.find((v) => v.owner === 0); return { id: s.id, x: s.x, y: s.y }; });
const ground = await at(c.x + 1, c.y + 6), id = String(c.id);

let [x, y] = await at(c.x, c.y);
await p.mouse.click(x, y); ok('click selects', (await sel()) === id);
await p.mouse.click(...ground); ok('click on open ground keeps selection', (await sel()) === id);
await pause(400);
await p.mouse.move(ground[0], ground[1]); await p.mouse.down(); await p.mouse.move(ground[0] + 60, ground[1] + 40, { steps: 4 }); await p.mouse.up();
ok('empty drag box keeps selection', (await sel()) === id);
await pause(400);
await p.mouse.dblclick(...ground); ok('double-click on ground deselects', (await sel()) === '');
await pause(400);

// Just outside the soldiers, where the old target missed.
const edge = await p.evaluate((id) => { const g = window.__game, q = g.company(id); return Math.max(...q.soldiers.map((s) => s.x)); }, c.id);
[x, y] = await at(edge, c.y); await p.mouse.move(x + 30, y); await pause(80); await p.mouse.click(x + 30, y);
ok('near miss still selects', (await sel()) === id, await sel());
await p.keyboard.press('Escape'); ok('escape deselects', (await sel()) === '');

// A touchpad click that slides a little.
[x, y] = await at(c.x, c.y); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 8, y + 3); await p.mouse.up();
ok('sliding click still selects', (await sel()) === id);
await pause(400);
[x, y] = await at(town.x - 0.6, town.y - 0.4); await p.mouse.click(x, y);
ok('settlement opens', (await p.evaluate(() => window.__game.view.selectedSettlement)) === town.id);
await p.keyboard.press('Escape'); ok('closing it brings units back', (await sel()) === id, await sel());
await p.mouse.click(x, y); await pause(400); await p.mouse.click(...ground);
ok('clicking away from it brings units back', (await sel()) === id && (await p.evaluate(() => window.__game.view.selectedSettlement)) === null, await sel());
await p.keyboard.press('Escape');

// Box touching a single soldier.
const one = await p.evaluate((id) => { const q = window.__game.company(id), s = q.soldiers.reduce((a, v) => (v.x > a.x ? v : a)); return { x: s.x, y: s.y - 0.35 }; }, c.id);
[x, y] = await at(one.x, one.y); await p.mouse.move(x + 70, y - 12); await p.mouse.down(); await p.mouse.move(x - 4, y + 12, { steps: 5 }); await p.mouse.up();
ok('box touching one soldier selects the company', (await sel()) === id, await sel());
await p.evaluate(() => { window.__game.view.camera.zoom = 14; window.__game.clampCamera(); }); await p.keyboard.press('Escape');
[x, y] = await at(edge, c.y); await p.mouse.move(x + 22, y); await pause(60); await p.mouse.click(x + 22, y);
ok('easy to select when zoomed right out', (await sel()) === id, await sel());

await p.evaluate(() => { const g = window.__game; g.view.camera.zoom = 34; g.centerOn(48, 32); });
let a = await cam(); const prevented = await wheel({ deltaX: 68, deltaY: 34, wheelDeltaX: -204, wheelDeltaY: -102 }); let z = await cam();
ok('two-finger swipe pans', Math.abs(z.x - a.x - 2) < 0.01 && Math.abs(z.y - a.y - 1) < 0.01 && z.zoom === a.zoom, JSON.stringify([a, z]));
ok('page itself never scrolls or goes back', prevented);
await pause(300); a = await cam(); await wheel({ deltaY: -8, ctrlKey: true }); z = await cam(); ok('pinch zooms', z.zoom > a.zoom && z.zoom < a.zoom * 1.2);
await pause(300); a = await cam(); await wheel({ deltaY: 100, wheelDeltaY: -120 }); z = await cam(); ok('mouse wheel still zooms', z.zoom < a.zoom, JSON.stringify([a, z]));
ok('panning and zooming keep selection', (await sel()) === id);
await p.keyboard.press('m'); await pause(250); await p.click('[data-act="scroll:pan"]'); await p.keyboard.press('Escape'); await pause(200); await p.keyboard.press('Slash'); await pause(250);
await p.screenshot({ path: 'shots/controls-help.png' });
await p.setViewportSize({ width: 1180, height: 700 }); await pause(250);
const box = await p.locator('.designer').boundingBox(); ok('help fits 1180x700', box.y >= 0 && box.y + box.height <= 700, JSON.stringify(box));
await p.screenshot({ path: 'shots/controls-help-small.png' });
await p.keyboard.press('Escape'); await pause(300);
a = await cam(); await wheel({ deltaY: 100, wheelDeltaY: -120 }); z = await cam(); ok('"always pan" setting is respected', z.zoom === a.zoom && z.y > a.y);
console.log('control errors', errors);
if (errors.length) process.exitCode = 1;
await b.close();
