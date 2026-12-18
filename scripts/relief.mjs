// Frees the hunters in Greenhollow on the real screen, and tries pausing, formations and orders in combat. Needs the dev server.
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : note); if (!v) process.exitCode = 1; };
const act = async (a) => { await p.locator(`[data-act="${a}"]`).first().click(); await p.waitForTimeout(200); };
const shot = (n) => p.screenshot({ path: `shots/relief-${n}.png` });
const G = (fn, arg) => p.evaluate(`(${fn})(window.__game, ${JSON.stringify(arg ?? null)})`);
const shown = (s) => p.locator(s).first().isVisible();
await p.goto('http://localhost:5180/');
await holding(p, 'home');
for (let i = 0; i < 12 && await shown('[data-act="page"]'); i++) await act('page');
await act('region:green'); await act('march'); await p.waitForFunction(() => window.__game?.world.tick > 60, null, { timeout: 30000 });
await p.waitForSelector('.talk:not([hidden])'); await p.waitForTimeout(700);
ok('the story says what stands in the way', (await p.textContent('.talk p')).includes('riders'));
ok('and gives an objective', (await p.textContent('.goals')).includes('Free the hunters'));
await shot('1-opening');

// Paused.
ok('nothing covers a running battle', !(await shown('.paused')));
await p.keyboard.press('Space'); await p.waitForTimeout(250); await shot('2-paused');
ok('pausing shows a pop-up', await shown('.paused'));
const t = await G((g) => g.world.tick); await act('resume'); await p.waitForTimeout(400);
ok('its button goes on', !(await shown('.paused')) && (await G((g) => g.world.tick)) > t);
await act('speed:0'); await act('gamemenu'); ok('the menu takes its place', !(await shown('.paused'))); await act('close'); ok('and gives it back', await shown('.paused'));
await p.keyboard.press('Space'); await p.waitForTimeout(200); ok('space goes on too', !(await shown('.paused')));

// The objective leads to the camp.
await p.locator('.goal-go').click(); await p.waitForTimeout(400);
const camp = await G((g) => { const a = g.world.script.areas[0]; return { x: a.x + a.w / 2, y: a.y + a.h / 2 }; });
ok('the objective shows the place', await G((g, c) => Math.hypot(g.view.camera.x - c.x, g.view.camera.y - c.y) < 12, camp));
await shot('3-camp');
await p.keyboard.press('KeyH'); await p.waitForTimeout(300);
ok('the barracks says how to unlock it', (await p.textContent('[data-act="build:barracks"]')).includes('Complete the objective'));

// Formations.
await p.keyboard.press('Escape'); await p.keyboard.press('KeyG'); await p.waitForTimeout(300);
const ranks = p.locator('.cmd.ranks');
ok('formations are dots without words', (await ranks.count()) === 4 && (await ranks.allTextContents()).join('') === '1234' && (await ranks.locator('.face circle').count()) === 24);
await ranks.nth(2).hover(); await p.waitForTimeout(150);
ok('name and description on hover', (await p.textContent('.tooltip')) === 'Wedge: +20% damage, less armour.', await p.textContent('.tooltip'));
await shot('4-formations');
await ranks.nth(2).click(); ok('and they still work', await G((g) => g.selection()[0].formation === 'wedge'));

// In combat: the company is put beside the patrol.
await G((g, c) => { const q = g.selection()[0]; q.x = q.homeX = c.x - 5; q.y = q.homeY = c.y; for (const s of q.soldiers) { s.x = s.px = q.x; s.y = s.py = q.y; } g.centerOn(c.x, c.y); }, camp);
await p.waitForFunction(() => window.__game.selection()[0]?.state === 'fighting', null, { timeout: 15000 }); await p.waitForTimeout(250);
const off = async (a) => p.locator(`.commands [data-act="${a}"]`).isDisabled();
ok('in combat only withdraw and rout are left', await off('mode:march') && await off('hold') && await off('formation:line') && !(await off('mode:withdraw')) && !(await off('rout')));
await shot('5-combat');
const before = await G((g) => JSON.stringify(g.selection()[0].order));
await p.mouse.click(400, 700, { button: 'right' }); await p.waitForTimeout(200);
ok('a right-click is refused, with the reason', (await G((g) => g.selection()[0].state)) === 'fighting' && before === await G((g) => JSON.stringify(g.selection()[0].order)) && (await p.textContent('.alerts')).includes('In combat'));
await p.keyboard.press('KeyT'); await p.waitForTimeout(200);
ok('rout breaks them at once', (await G((g) => g.selection()[0].state)) === 'routing');

// Freed. Harl's words about the camp are left to be said first.
await p.waitForTimeout(3500);
await G((g) => { const w = g.world, ids = w.script.groups.find((q) => q.name === 'captors').ids; w.companies = w.companies.filter((c) => !ids.includes(c.id)); });
await p.waitForFunction(() => window.__game.world.script.goals[0].state === 'done'); await p.waitForTimeout(900);
await G((g, c) => g.centerOn(c.x, c.y), camp); await p.waitForTimeout(500); await shot('6-freed');
ok('the hunters join', await G((g) => g.world.companies.some((c) => c.owner === 0 && c.design.front === 'spearman')));
ok('the next objective opens', (await p.textContent('.goals')).includes('Lead the spears'));
await p.waitForTimeout(3000); ok('they say what to do', ['Hunter', 'Maud'].includes(await p.textContent('.talk h3')));
await G((g) => { g.world.players[0].gold = 999; }); await p.keyboard.press('KeyH'); await p.waitForTimeout(300);
ok('the barracks can be built now', !(await p.locator('[data-act="build:barracks"]').isDisabled()));
await act('build:barracks'); await G((g) => { g.world.settlements[0].buildings.forEach((q) => { q.progress = 1; }); }); await act('tab:muster'); await p.waitForTimeout(300);
ok('and spears mustered', (await p.textContent('.settlement-panel')).includes('Spearmen') || (await p.textContent('.settlement-panel')).includes('Spearman'));
await shot('7-muster');

// Title.
await act('gamemenu'); await act('menu'); await p.waitForTimeout(400); await shot('8-title');
ok('Continue has nothing else on it', (await p.textContent('[data-act="load:auto"]')) === 'Continue');
await act('settings'); await shot('9-settings');
ok('the rest is in Settings', await shown('[data-act="saves"]') && await shown('[data-act="editor"]') && await shown('[name=seed]') && await shown('[data-act="language:en"]'));
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
