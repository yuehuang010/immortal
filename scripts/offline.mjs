// Opens the built one-page game from disk with the network off, plays it, and saves and loads like a player.
// npm run build && node scripts/offline.mjs
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
import sharp from 'sharp';
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
// Copied elsewhere, into a folder with a space, so it cannot lean on anything in the project.
const dir = mkdtempSync(join(tmpdir(), 'immortal offline ')), file = join(dir, 'immortal.html');
copyFileSync('dist/immortal.html', file);
const url = pathToFileURL(file).href;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, offline: true, acceptDownloads: true });
const p = await ctx.newPage(), errors = [], asked = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 500)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
p.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && r.url().split('?')[0] !== url) asked.push(r.url().slice(0, 120)); });
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, note); if (!v) process.exitCode = 1; };
const act = (a) => p.click(`[data-act="${a}"]`);
const twice = async (a) => { await act(a); await p.waitForTimeout(150); await act(a); };
const stored = (slot) => p.evaluate((s) => JSON.parse(localStorage.getItem(`immortal.match.v1.${s}`)), slot);
const clock = async () => { const [m, s] = (await p.textContent('.clock')).split(':').map(Number); return m * 60 + s; };
const playing = () => p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });
const alerts = () => p.textContent('.alerts');

await p.goto(url);
await p.waitForSelector('[data-act="campaign"]'); // It unpacks itself first.
ok('title screen, nothing to continue', await p.isVisible('[data-act="campaign"]') && !(await p.isVisible('.continue')));
ok('settings are kept off the title screen', !(await p.isVisible('[data-act="saves"], [data-act="editor"], [name=seed], [data-act^="language"]')));
await act('settings');
await p.fill('input[name=seed]', '7');
await p.click('button[type=submit]');
await playing();
await p.waitForTimeout(1500);
await p.screenshot({ path: 'shots/offline-play.png' });
const colours = await p.evaluate(async () => { // Art really is painted: count colours on screen.
  const img = document.querySelector('.res image'); return { icon: img?.getAttribute('href')?.slice(0, 5), fonts: document.fonts.size };
});
// The page makes its own paintings from small ones. Each should be the size and, seen from afar, the look of the original.
const art = 'src/render/assets/', afar = (x) => sharp(x).ensureAlpha().flatten({ background: '#4a6b3a' }).resize(24, 24, { fit: 'fill' }).removeAlpha().raw().toBuffer(), wrong = [];
for (const file of readdirSync(art).filter((f) => f.endsWith('.webp'))) {
  const made = Buffer.from((await p.evaluate(async (n) => (await window.painted(n)).toDataURL(), file.slice(0, -5))).split(',')[1], 'base64');
  const [a, b, m, o] = await Promise.all([afar(made), afar(art + file), sharp(made).metadata(), sharp(art + file).metadata()]);
  const off = a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  if (m.width !== o.width || m.height !== o.height || off > 12) wrong.push(`${file} ${off.toFixed(1)}`);
}
ok('every painting unpacks as it was painted', !wrong.length, wrong.join(', '));
ok('icons use short links', colours.icon === 'blob:');
await act('speed:4');
await p.waitForTimeout(6000);
const before = await clock();
ok('match runs', before > 15, `${before}s`);

await p.keyboard.press('Control+s');
await p.waitForTimeout(200);
ok('quick save', (await alerts()).includes('Saved: quick save') && (await stored('quick'))?.match?.world.tick >= before * 20);
await act('gamemenu');
await p.waitForTimeout(300);
const held = await clock(); await p.waitForTimeout(700);
ok('menu holds the match', (await clock()) === held);
await act('save:1');
await p.waitForTimeout(200);
await p.screenshot({ path: 'shots/offline-menu.png' });
ok('save to slot 1', (await stored('1'))?.match?.world.seed === 7 && await p.isVisible('[data-act="load:1"]'));
await act('save:1'); await p.waitForTimeout(150);
ok('replacing asks first', (await alerts()).includes('Click again to replace slot 1'));
const [got] = await Promise.all([p.waitForEvent('download'), act('export')]);
const saved = join(dir, got.suggestedFilename()); await got.saveAs(saved);
ok('save to a file', JSON.parse(readFileSync(saved, 'utf8')).match.world.tick === (await stored('1')).match.world.tick, got.suggestedFilename());
await act('close');
await p.waitForTimeout(1500);
ok('closing the menu resumes', (await clock()) > held);

const one = await stored('1');
await act('gamemenu');
await twice('load:1');
await p.waitForTimeout(200); await playing(); await p.waitForTimeout(800);
ok('loading goes back, paused', (await clock()) === Math.floor(one.match.world.tick / 20) && (await alerts()).includes('Match loaded'));
ok('camera comes back', Math.abs((await stored('auto')).match.camera.x - one.match.camera.x) < 1e-9);
ok('the match left behind is kept', (await stored('last')).match.world.tick > one.match.world.tick);
await p.keyboard.press('Space'); await p.waitForTimeout(1200);
ok('space continues', (await clock()) > Math.floor(one.match.world.tick / 20));

// Leave abruptly: the autosave should have the last moment.
const left = await clock();
await p.reload();
await p.waitForSelector('.continue');
await p.screenshot({ path: 'shots/offline-title.png' });
ok('continue offered after closing the page, with nothing else on it', (await p.textContent('.continue')) === 'Continue');
await p.click('.continue');
await playing(); await p.waitForTimeout(500);
ok('continue picks up where it was', Math.abs((await clock()) - left) <= 1, `${left}s to ${await clock()}s`);

await act('gamemenu'); await act('menu');
await act('settings'); await act('saves');
await p.waitForTimeout(200);
await p.screenshot({ path: 'shots/offline-load.png' });
ok('title lists saves', await p.isVisible('[data-act="load:quick"]'));
const choose = async (path) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), act('import')]); await c.setFiles(path); await p.waitForTimeout(400); };
const junk = join(dir, 'junk.json'); writeFileSync(junk, '{"hello":1}');
await choose(junk);
ok('a wrong file is refused politely', (await p.textContent('.load-error')) === 'This is not an Immortal save.');
await choose(saved);
await playing(); await p.waitForTimeout(500);
ok('load from a file', (await clock()) === Math.floor(one.match.world.tick / 20));
await act('gamemenu'); await act('menu'); await act('settings'); await act('saves');
await twice('erase:1'); await p.waitForTimeout(200);
ok('delete', (await stored('1')) === null);
await p.evaluate(() => { const k = 'immortal.match.v1.quick'; localStorage.setItem(k, localStorage.getItem(k).slice(0, 5000)); });
await act('settings'); await act('saves');
ok('a damaged save is labelled, not fatal', (await p.textContent('.save-list')).includes('Cannot be loaded'));

// A campaign, through one battle won and one given up.
await act('settings'); await act('title'); await holding(p, 'home'); await p.waitForTimeout(400);
await p.screenshot({ path: 'shots/offline-map.png' });
const town = (id) => p.getAttribute(`[data-act="region:${id}"]`, 'aria-label');
ok('world map opens, far regions under fog', (await p.locator('.wm-town').count()) === 3 && (await stored('auto')).campaign.season === 1);
await act('region:home');
ok('a region you hold cannot be attacked', !(await p.isVisible('[data-act="march"]')) && (await p.textContent('.wm-holder')) === 'Yours');
const sheet = await p.locator('.wm-sheet').boundingBox();
await p.mouse.click(sheet.x + sheet.width * 0.05, sheet.y + sheet.height * 0.9);
ok('clicking the fog tells nothing', (await p.textContent('.wm-head h2')) === 'Westhold');
const fen = await p.locator('.wm-town[data-act="region:fen"]').boundingBox();
await p.mouse.click(fen.x + fen.width / 2, fen.y + fen.height + 45);
ok('the map fills the window, with the panel on top', sheet.x === 0 && sheet.width === p.viewportSize().width && sheet.height === p.viewportSize().height);
ok('clicking inside a border selects the region', (await p.textContent('.wm-head h2')) === 'Fenwater');
await act('gamemenu'); await act('difficulty:hard'); await p.waitForTimeout(150); await p.screenshot({ path: 'shots/offline-mapmenu.png' });
ok('difficulty can be changed on the map, and is kept', (await stored('auto')).campaign.difficulty === 'hard');
await act('close'); await act('quicksave');
ok('the save button saves at once', (await stored('quick')).campaign.difficulty === 'hard' && (await p.textContent('.wm-toast')).includes('Saved'));
await act('march'); await playing(); await p.waitForTimeout(600);
await act('gamemenu'); await act('difficulty:easy'); await p.screenshot({ path: 'shots/offline-battlemenu.png' }); await act('close');
await p.reload(); await p.click('.continue'); await playing(); await p.waitForTimeout(300);
{ const s = await stored('auto'); ok('and in battle, for the battle and the campaign', s.difficulty === 'easy' && s.campaign.difficulty === 'easy'); }
await p.screenshot({ path: 'shots/offline-battle.png' });
let auto = await stored('auto');
ok('battle uses the region', auto.campaign.battle === 'fen' && auto.match.world.map.w === 84 && auto.match.world.seed === 103);
await p.reload(); await p.waitForSelector('.continue');
await act('settings'); await act('saves'); ok('the save names the battle', (await p.textContent('.save-list')).includes('Fenwater')); await act('settings'); await act('title');
await p.click('.continue'); await playing(); await p.waitForTimeout(400);
// Hand the player every Crimson town in the save, then load it: the next tick is a victory.
const winning = async () => { await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('immortal.match.v1.auto')); for (const t of s.match.world.settlements) if (t.owner === 1) t.owner = 0; localStorage.setItem('immortal.match.v1.2', JSON.stringify(s)); });
  await act('gamemenu'); await twice('load:2'); await p.waitForTimeout(200); await playing(); await p.waitForTimeout(400); await p.keyboard.press('Space'); await p.waitForSelector('[data-act="leave"]'); };
await winning();
await p.screenshot({ path: 'shots/offline-won.png' });
auto = await stored('auto');
ok('victory is kept before any click', auto.match === null && auto.campaign.owners.fen === 0 && auto.campaign.season === 2);
await act('leave'); await p.waitForSelector('.wm-town'); await p.waitForTimeout(300);
ok('the story answers the victory', (await p.textContent('.wm-story')).includes('Fenwater'));
while (await p.isVisible('.wm-story')) await act('page');
await act('region:fen');
ok('region is yours and pays tribute', (await town('fen')).includes('Yours') && /Unlocked[\s\S]*\+25 battle gold/.test(await p.textContent('.wm-side')), await p.textContent('.wm-side'));
ok('the next realm stays hidden until both roads are won', (await p.locator('[data-act="region:reeds"]').count()) === 0 && (await p.locator('[data-act="region:mid"]').count()) === 0);
await act('region:green'); await act('march'); await playing(); await p.waitForTimeout(400);
ok('tribute reaches the battle', (await stored('auto')).match.world.players[0].gold >= 470);
await act('gamemenu'); await twice('retreat'); await p.waitForSelector('.wm-town');
auto = await stored('auto');
ok('giving up leaves the region and passes a season', auto.campaign.owners.green === 2 && auto.campaign.season === 3);
await act('gamemenu'); await act('save:3'); await p.waitForTimeout(200);
await p.screenshot({ path: 'shots/offline-mapmenu.png' });
const [camp] = await Promise.all([p.waitForEvent('download'), act('export')]);
ok('campaign saves to a slot and a file', (await stored('3')).campaign.season === 3, camp.suggestedFilename());
await act('menu'); await p.waitForSelector('.continue');
await act('settings'); await act('saves'); ok('the save names the campaign', (await p.textContent('.save-list')).includes('Campaign. ')); await act('settings'); await act('title');
await p.click('.continue'); await p.waitForSelector('.wm-town');
ok('continue returns to the world map', (await town('fen')).includes('Yours'));
// The last region: the campaign ends.
await p.evaluate(() => { const k = 'immortal.match.v1.3', s = JSON.parse(localStorage.getItem(k)); for (const id in s.campaign.owners) s.campaign.owners[id] = id === 'seat' ? 1 : 0; localStorage.setItem(k, JSON.stringify(s)); });
await act('gamemenu'); await twice('load:3'); await p.waitForTimeout(300);
await act('region:seat'); await act('march'); await playing(); await p.waitForTimeout(400);
await winning(); await act('leave'); await p.waitForSelector('.wm-town'); await p.waitForTimeout(300);
while (await p.isVisible('.wm-story')) await act('page');
ok('the campaign can be won', (await p.textContent('.wm-side')).includes('The realm is yours'));
await act('gamemenu'); await act('menu');

// Storage full: the player is told, and the match goes on.
await act('settings'); await p.click('button[type=submit]'); await playing();
await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
await p.keyboard.press('Control+s'); await p.waitForTimeout(200);
ok('full storage is explained', (await alerts()).includes('no room left'));
ok('nothing was fetched', asked.length === 0, asked.join(' '));
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
