// Builds a small scripted level in the level editor the way a person would, tries it out, and fights for it in the campaign.
// Needs the dev server. BASE=file:///…/dist/immortal.html runs it on the built page instead.
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
import { readFileSync } from 'node:fs';
const base = process.env.BASE ?? 'http://localhost:5180/';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : note); if (!v) process.exitCode = 1; };
const act = (a) => p.click(`[data-act="${a}"]`), shot = (n) => p.screenshot({ path: `shots/editor-${n}.png` });
const stored = (id) => p.evaluate((k) => JSON.parse(localStorage.getItem(`immortal.level.v1.${k}`)), id);
const set = async (path, v) => { const el = p.locator(`[data-set="${path}"]`).first(); if (await el.evaluate((e) => e.tagName === 'SELECT')) await el.selectOption(String(v)); else { await el.fill(String(v)); await el.blur(); } };
const add = (list, type) => p.selectOption(`[data-add="${list}"]`, type);
/** Where a tile is on the page. The board shows the whole level, centred, until it is moved. */
let size = { w: 84, h: 56 };
const tile = async (x, y) => {
  const r = await p.locator('.ed-board').boundingBox(), z = Math.max(4, Math.min(48, Math.min(r.width / (size.w + 2), r.height / (size.h + 2))));
  return [r.x + r.width / 2 + (x + 0.5 - size.w / 2) * z, r.y + r.height / 2 + (y + 0.5 - size.h / 2) * z];
};
const press = async (x, y) => p.mouse.click(...await tile(x, y));
const drag = async (x0, y0, x1, y1) => { await p.mouse.move(...await tile(x0, y0)); await p.mouse.down(); await p.mouse.move(...await tile((x0 + x1) / 2, (y0 + y1) / 2), { steps: 4 }); await p.mouse.move(...await tile(x1, y1), { steps: 4 }); await p.mouse.up(); };
const saved = async (id) => { await p.waitForFunction(() => document.querySelector('.ed-kept')?.textContent === 'Kept in this browser'); return stored(id); };
const playing = () => p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });

await p.goto(base);
await act('settings'); await act('editor');
await shot('library');
await p.fill('[name=name]', 'Hold the Ford');
await p.selectOption('[name=from]', 'blank'); await p.selectOption('[name=size]', 'small');
await p.click('form button');
await p.waitForSelector('.ed-board');
await p.waitForTimeout(800);

// Ground: a river with a ford, painted once and undone once.
await act('ground:3'); await act('brush:1');
await drag(42, 0, 42, 55);
await act('ground:6'); await act('brush:2');
await press(42, 28);
let l = await saved('hold-the-ford');
ok('painting a river with a ford', l.terrain[5][42] === '~' && l.terrain[28][42] === ':' && l.terrain.every((r) => r.slice(0, 35) === '.'.repeat(35)), l.terrain[28]);
await p.keyboard.press('Control+z'); l = await saved('hold-the-ford');
ok('undo takes back one stroke', l.terrain[28][42] === '~' && l.terrain[5][42] === '~');
await p.keyboard.press('Control+Shift+z'); l = await saved('hold-the-ford');
ok('redo brings it back', l.terrain[28][42] === ':');

// Places and companies.
await act('side:0'); await act('tool:town'); await press(12, 28);
ok('a new settlement is selected at once', await p.inputValue('[data-set="towns.town1.name"]') === 'Aldermoor');
await set('towns.town1.name', 'Fordwatch');
await act('building:market');
await act('side:1'); await act('tool:town'); await press(72, 28);
await act('side:2'); await act('site:gold'); await press(30, 10);
await act('side:0'); await act('company:footman'); await press(20, 28);
await set('companies.company1.support.0', 'archer'); await set('companies.company1.group', 'guard');
await act('tool:area'); await drag(76, 4, 81, 12);
await set('areas.area1.name', 'North road');
await act('tool:area'); await drag(24, 22, 34, 34);
l = await saved('hold-the-ford');
ok('what was placed is what is kept', JSON.stringify([l.towns.map((t) => [t.name, t.owner, t.x, t.y, t.buildings]), l.sites.map((s) => [s.kind, s.owner]), l.companies.map((c) => [c.front, c.support, c.group])])
  === JSON.stringify([[['Fordwatch', 0, 12, 28, ['barracks', 'market']], ['Aldermoor', 1, 72, 28, ['barracks']]], [['gold', 2]], [['footman', ['archer', null], 'guard']]]), JSON.stringify(l.towns));
ok('areas follow the drag', JSON.stringify(l.areas[0]) === JSON.stringify({ id: 'area1', name: 'North road', x: 76, y: 4, w: 6, h: 9 }), JSON.stringify(l.areas));
await drag(20, 28, 22, 30); l = await saved('hold-the-ford');
ok('dragging moves a company', l.companies[0].x === 22 && l.companies[0].y === 30, JSON.stringify(l.companies[0]));
await shot('places');

// An objective and two triggers.
await act('tab:goals'); await act('addgoal');
await set('goals.goal1.text', 'Drive off the raiders');
await act('tab:triggers'); await act('addtrigger');
await set('triggers.trigger1.name', 'Raiders');
await add('when', 'time'); await set('triggers.trigger1.when.0.seconds', 2);
await add('then', 'say'); await set('triggers.trigger1.then.0.speaker', 'Scout'); await set('triggers.trigger1.then.0.text', 'Riders on the <b>north</b> road!');
await add('then', 'spawn'); await set('triggers.trigger1.then.1.n', 2); await set('triggers.trigger1.then.1.front', 'lancer'); await set('triggers.trigger1.then.1.area', 'area1'); await set('triggers.trigger1.then.1.group', 'raiders');
await add('then', 'attack'); await set('triggers.trigger1.then.2.group', 'raiders'); await set('triggers.trigger1.then.2.town', 'town1');
await p.locator('.ed-body').evaluate((e) => { e.scrollTop = 0; });
await shot('trigger');
await act('trigger:'); await act('addtrigger');
await set('triggers.trigger2.name', 'Saved');
await add('when', 'groupLost');
await act('tab:check'); await p.waitForTimeout(400);
ok('the check finds an unfinished condition', (await p.textContent('.ed-problems')).includes('needs a group'));
await shot('check');
await p.click('.ed-problems .ed-link');
// Typing, then straight to a button: the click must not be lost.
await p.fill('[data-set="triggers.trigger2.when.0.group"]', 'raiders');
await act('tab:check'); await p.waitForTimeout(500);
ok('and is content once it is finished', !(await p.textContent('.ed-body')).includes('needs a group'), await p.textContent('.ed-body'));
await act('tab:triggers');
await add('then', 'goal'); await set('triggers.trigger2.then.0.goal', 'goal1');
await add('then', 'flag'); await set('triggers.trigger2.then.1.flag', 'ford-held');
await add('then', 'win');
await act('trigger:'); await shot('triggers');
l = await saved('hold-the-ford');
ok('both triggers are kept', l.triggers.map((t) => [t.when.length, t.then.length]).join() === '1,3,1,3', JSON.stringify(l.triggers));
await act('tab:check'); await p.waitForTimeout(400);
ok('no mistakes left', (await p.textContent('.ed-body')).includes('No mistakes'), await p.textContent('.ed-body'));
await act('tab:level');
await act('lock:0:units:archer'); await act('lock:1:buildings:walls'); await act('lock:0:units:lancer'); await act('lock:0:units:lancer');
await p.locator('.ed-locks').first().scrollIntoViewIfNeeded(); await shot('locks');
l = await saved('hold-the-ford');
ok('soldiers and buildings are locked one by one, for each side', JSON.stringify(l.locked) === JSON.stringify([{ units: ['archer'], buildings: [] }, { units: [], buildings: ['walls'] }]), JSON.stringify(l.locked));
await set('level.region', 'mid'); await set('level.about', 'Raiders gather beyond the river.'); await shot('level');
await saved('hold-the-ford');

// Try it out.
await act('test'); await playing();
await p.waitForSelector('.talk', { timeout: 15000 });
ok('someone speaks in the corner, shown as typed', (await p.textContent('.talk')).includes('<b>north</b>'));
const at = await p.textContent('.clock'); await shot('words'); await p.waitForTimeout(1100);
ok('the battle goes on meanwhile', (await p.textContent('.clock')) !== at);
ok('the next steps wait', (await p.textContent('.script-watch li.fired')).includes('Waiting'));
await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
ok('then follow', !(await p.isVisible('.talk')) && !(await p.textContent('.script-watch li.fired')).includes('Waiting'));
ok('the trigger list shows what fired', (await p.textContent('.script-watch li.fired')).includes('Raiders'));
await act('fog'); await p.waitForTimeout(300); await shot('testing');
await act('fire:1'); await p.waitForTimeout(400);
ok('a trigger set off by hand ends the battle', (await p.textContent('.banner-end')).includes('Hold the Ford is won'));
await shot('won');
ok('testing saves nothing', await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('immortal.match'))));
await p.click('.banner-end [data-act="testback"]');
await p.waitForSelector('.ed-board');
ok('the editor is as it was', (await p.inputValue('[data-set="level.about"]')) === 'Raiders gather beyond the river.');
await p.keyboard.press('Control+z');
ok('even its history', (await p.inputValue('[data-set="level.about"]')) !== 'Raiders gather beyond the river.');
await p.keyboard.press('Control+Shift+z');

// Out to a file, and in again.
const [file] = await Promise.all([p.waitForEvent('download'), act('export')]), json = readFileSync(await file.path(), 'utf8');
ok('saves to a file', file.suggestedFilename() === 'hold-the-ford.json' && JSON.parse(json).name === 'Hold the Ford');
await act('levels');
const open = async (name, text) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), act('import')]); await c.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) }); await p.waitForTimeout(400); };
await open('bad.json', '{"format":"immortal-level"}');
ok('a bad file is refused in words', /newer version|damaged/.test(await p.textContent('.ed-note')), await p.textContent('.ed-note'));
await open('l.json', json); await act('levels');
ok('a file never replaces what is here', await p.locator('.save-row', { hasText: 'Hold the Ford' }).count() === 2);
await act('drop:hold-the-ford-2'); await act('drop:hold-the-ford-2');
ok('deleting takes two clicks', await p.locator('.save-row', { hasText: 'Hold the Ford' }).count() === 1);
await shot('library-full');

// In the campaign.
await act('leave'); await holding(p, 'home', 'green', 'fen'); await act('region:mid');
ok('the world map tells of it', /Raiders gather/.test(await p.textContent('.wm-region')));
await act('march'); await playing(); await p.waitForSelector('.talk', { timeout: 15000 });
ok('the campaign fights it, without the test tools', !(await p.isVisible('.script-watch')) && !(await p.isVisible('[data-act="fog"]')));
await p.reload(); await p.click('.continue'); await playing();
ok('a battle saved in mid-sentence comes back', (await p.textContent('.talk')).includes('Scout'));
await act('heard'); await p.waitForTimeout(300);
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
