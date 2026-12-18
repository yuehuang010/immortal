// Poses every kind of screen and photographs it for a design review: node scripts/review-shots.mjs <folder>. Needs the dev server.
// Double resolution, 1400x840 unless the name says otherwise. summary.tsv in the folder says what each shows.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
const out = process.argv[2] ?? 'shots/ux-review', base = 'http://localhost:5180/', rows = [];
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], ignoreDefaultArgs: ['--hide-scrollbars'] });
let p;
/** A fresh browser, as a new player has. */
async function fresh(width = 1400, height = 840, lang = 'en') {
  await p?.context().close();
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, locale: lang === 'en' ? 'en-US' : 'zh-CN' });
  p = await ctx.newPage(); p.setDefaultTimeout(15000); await p.goto(base); await p.waitForSelector('[data-act="campaign"]');
}
let n = 0;
async function shot(name, shows) { const v = p.viewportSize(); await p.waitForTimeout(450); const file = `${String(++n).padStart(2, '0')}_${name}.png`; await p.screenshot({ path: `${out}/${file}` }); rows.push([file, `${v.width}x${v.height}`, shows]); console.log(file); }
const act = async (a) => { await p.locator(`[data-act="${a}"]`).first().click(); await p.waitForTimeout(150); };
const G = (f, a) => p.evaluate(`(${f})(window.__game, ${JSON.stringify(a ?? null)})`);
const run = (s) => p.evaluate(async (n) => { const g = window.__game, { step } = await import('/src/sim/step.ts'); for (let i = 0; i < n * 20; i++) { step(g.world); g.renderer.onTick(g.world, g.view); } }, s);
const battle = async (seed = 7) => { await p.goto(`${base}?seed=${seed}`); await p.waitForFunction(() => window.__game); await p.waitForTimeout(900); };
/** Two companies of the player's meet two of Crimson's, in the open. */
const meet = () => G((g) => {
  const w = g.world, mine = w.companies.find((c) => c.owner === 0 && c.kind === 'army'), foe = w.companies.find((c) => c.owner === 1 && c.kind === 'army');
  const copy = (c, name, dx, dy, types) => { const n = structuredClone(c); Object.assign(n, { id: w.nextId++, name, x: mine.x + dx, y: mine.y + dy, state: 'idle', order: { type: 'hold' } }); n.design = { ...n.design, name, front: types[1], support: [types[5], types[6]] };
    n.soldiers = Array.from({ length: 7 }, (_, i) => { const s = structuredClone(c.soldiers[0]); s.id = w.nextId++; s.type = types[i]; s.x = s.px = n.x + (i % 4) * 0.5; s.y = s.py = n.y + Math.floor(i / 4) * 0.5; s.hp = s.maxHp = 200; return s; }); w.companies.push(n); return n; };
  const a = copy(mine, 'Ashen Levy', 0, 3, ['captain', 'spearman', 'spearman', 'spearman', 'spearman', 'archer', 'archer']), l = copy(mine, 'Gilded Outriders', 0, 5, ['captain', 'lancer', 'lancer', 'lancer', 'lancer', 'mage', 'priest']);
  copy(foe, 'Ashen Spearwall', 5, 3, ['captain', 'footman', 'footman', 'footman', 'footman', 'archer', 'archer']); copy(foe, 'Ashen Ironclad', 5, 5, ['captain', 'shieldbearer', 'shieldbearer', 'shieldbearer', 'shieldbearer', 'mage', 'archer']);
  w.players[0].gold = 420; g.centerOn(mine.x + 2.5, mine.y + 3.5); g.selectCompanies([a.id, l.id]);
});

await fresh();
await shot('title', 'title screen on first visit');
await act('help'); await shot('title_help', 'How to play, from the title screen'); await act('title');
await act('settings'); await shot('settings', 'settings from the title screen, with the new sound dials');
await act('saves'); await shot('load_empty', 'Load a save, with no saves yet');
await fresh();
await act('campaign'); await p.waitForSelector('.talk:not([hidden])'); await p.waitForTimeout(1200); await shot('first_battle_talk', 'a new campaign opens: the first battle, with a speaker in the corner');
for (let i = 0; i < 6 && await p.isVisible('.talk'); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(700); }
await shot('first_battle', 'the first battle once the speakers are done; nothing selected');
await G((g) => { g.world.winner = 0; }); await p.waitForTimeout(900); await shot('victory_campaign', 'a battle of the campaign is won'); await act('leave'); await p.waitForTimeout(900); if (await p.isVisible('[data-act="page"]')) await shot('story_page', 'a story page over the world map');
await fresh(); await holding(p, 'home');
for (let i = 0; i < 8 && await p.isVisible('[data-act="page"]'); i++) { await act('page'); }
await p.waitForTimeout(700); await act('region:green'); await shot('map_open_realm', 'world map, a realm that can be marched on is chosen');
await act('region:home'); await shot('map_own_realm', 'world map, a realm already won is chosen');
await act('gamemenu'); await act('save:1'); await act('save:2'); await act('close'); await p.waitForTimeout(4500);
await act('gamemenu'); await shot('map_menu', 'game menu on the world map'); await act('close');
await act('design'); await shot('map_designer', 'Design Company opened from the world map');
await fresh(); await battle();
await shot('battle_start', 'single match, first moments, nothing selected');
await p.keyboard.press('h'); await shot('town_panel', 'the home town is selected'); await p.hover('[data-act="upgrade"]'); await shot('town_tip', 'the pointer rests on the button that grows the town'); await act('tab:muster'); await shot('town_muster', 'the home town, Muster tab'); await p.hover('.res[data-kind="iron"]'); await shot('goods_tip', 'the pointer rests on iron in the top bar');
await G((g) => { g.selectSettlement(null); g.selectCompanies([g.world.companies.find((c) => c.owner === 0 && c.kind === 'army').id]); }); await p.mouse.move(500, 500); await p.waitForTimeout(200); await shot('company_idle', 'one company selected, at rest');
await p.keyboard.press('e'); await p.mouse.move(820, 420); await shot('march_aim', 'March pressed, waiting for a place to be clicked'); await p.keyboard.press('Escape');
await meet(); await p.waitForTimeout(4500); await shot('fight', 'two companies selected, in the middle of a fight');
await p.keyboard.press('Space'); await shot('paused', 'the same fight, paused');
await p.keyboard.press('m'); await shot('battle_menu', 'game menu in battle, with the new sound dials'); await act('close');
await p.keyboard.press('Shift+Slash'); await shot('help', 'help in battle'); await p.keyboard.press('Escape');
await p.keyboard.press('b'); await shot('designer', 'Design Company opened in battle'); await p.keyboard.press('Escape');
await G((g) => { g.setSpeed(1); g.world.winner = 0; }); await p.waitForTimeout(900); await shot('victory', 'a single match is won');
await fresh(); await battle(); await G((g) => { g.world.winner = 1; }); await p.waitForTimeout(900); await shot('defeat', 'a single match is lost');
await battle(); await G((g) => { g.setSpeed(0); g.world.players[0].gold = 900; g.world.players[0].explored.fill(1); g.world.companies = g.world.companies.filter((c) => c.owner === 0); });
await p.keyboard.press('h'); await act('tab:muster'); await act('engineers'); await run(2);
const spot = await p.evaluate(async () => { const g = window.__game, { whyNotFound } = await import('/src/sim/commands.ts'), c = g.world.companies.find((q) => q.design.front === 'engineer'); let best = null;
  for (let y = 2.5; y < g.world.map.h - 2; y++) for (let x = 2.5; x < g.world.map.w - 2; x++) if (whyNotFound(g.world, 0, x, y, true) === null) { const d = Math.hypot(x - c.x, y - c.y); if (!best || d < best.d) best = { x, y, d }; }
  g.selectSettlement(null); g.selectCompanies([c.id]); g.view.camera.zoom = 34; g.centerOn(best.x, best.y); return best; });
await p.keyboard.press('f'); const at = await G((g, s) => [g.view.width / 2 + (s.x - g.view.camera.x) * g.view.camera.zoom, g.view.height / 2 + (s.y - g.view.camera.y) * g.view.camera.zoom], spot);
await p.mouse.move(...at); await shot('outpost_place', 'engineers choosing where an outpost will stand (paused)');
await p.mouse.click(...at); await run(Math.ceil(spot.d / 1.4) + 45); await G((g) => { g.setSpeed(1); const s = g.world.settlements.find((q) => q.level === 0); if (s) { g.centerOn(s.x, s.y); g.selectSettlement(s.id); } }); await p.waitForTimeout(700); await shot('outpost_panel', 'a finished outpost is selected');
await fresh(1024, 640); await battle(); await meet(); await p.waitForTimeout(4000); await shot('fight_1024x640', 'a fight in a small window');
await p.keyboard.press('h'); await act('tab:muster'); await shot('town_muster_1024x640', 'mustering in a small window'); await p.keyboard.press('Escape');
await p.keyboard.press('Shift+Slash'); await shot('help_1024x640', 'help in a small window'); await p.keyboard.press('Escape'); await p.keyboard.press('m'); await shot('menu_1024x640', 'game menu in a small window'); await act('close');
await p.keyboard.press('b'); await shot('designer_1024x640', 'Design Company in a small window');
await fresh(1024, 640); await holding(p, 'home'); for (let i = 0; i < 8 && await p.isVisible('[data-act="page"]'); i++) await act('page'); await act('region:green'); await shot('map_1024x640', 'world map in a small window');
await fresh(1920, 1080); await battle(); await meet(); await p.waitForTimeout(4000); await shot('fight_1920x1080', 'a fight in a large window');
await fresh(1920, 1080); await holding(p, 'home', 'green', 'fen'); for (let i = 0; i < 8 && await p.isVisible('[data-act="page"]'); i++) await act('page'); await act('region:mid').catch(() => {}); await shot('map_1920x1080', 'world map in a large window, further into the campaign');
await fresh(1400, 840, 'zh'); await shot('title_zh', 'title screen in Chinese'); await act('settings'); await shot('settings_zh', 'settings in Chinese'); await act('title');
await holding(p, 'home'); for (let i = 0; i < 8 && await p.isVisible('[data-act="page"]'); i++) await act('page'); await act('region:green'); await shot('map_zh', 'world map in Chinese');
await battle(); await meet(); await p.waitForTimeout(4000); await shot('fight_zh', 'a fight in Chinese'); await p.keyboard.press('h'); await act('tab:muster'); await shot('town_muster_zh', 'mustering in Chinese');
await p.keyboard.press('Escape'); await p.keyboard.press('Shift+Slash'); await shot('help_zh', 'help in Chinese'); await p.keyboard.press('Escape'); await p.keyboard.press('b'); await shot('designer_zh', 'Design companies in Chinese'); await p.keyboard.press('Escape'); await p.keyboard.press('m'); await shot('menu_zh', 'game menu in Chinese');
writeFileSync(`${out}/summary.tsv`, ['file\twindow\tshows', ...rows.map((r) => r.join('\t'))].join('\n') + '\n');
await b.close();
