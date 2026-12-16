// Mustering and militia in the real game: instant captain, recruits in supply, hidden garrison, clickable units.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 500)));
const ok = (n, v, x = '') => { console.log(v ? 'PASS' : 'FAIL', n, v ? '' : x); if (!v) process.exitCode = 1; };
const G = (f, a) => p.evaluate(`(${f})(window.__game, ${JSON.stringify(a ?? null)})`);
const run = (seconds) => p.evaluate(async (n) => { const g = window.__game, { step } = await import('/src/sim/step.ts'); for (let i = 0; i < n * 20; i++) { step(g.world); g.renderer.onTick(g.world, g.view); } }, seconds);
await p.goto(`${base}?seed=7`);
await p.waitForFunction(() => window.__game, null, { timeout: 20000 });
await p.waitForTimeout(600);
await G((g) => { g.setSpeed(0); });
ok('no militia on the map at the start', await G((g) => !g.world.companies.some((c) => c.kind === 'militia')));
await p.keyboard.press('h'); await p.waitForTimeout(200);
ok('town panel counts the garrison', /6 militia inside/.test(await p.locator('.settlement-panel').innerText()));
await p.click('[data-act="tab:muster"]'); await p.waitForTimeout(200);
const gold = await G((g) => g.world.players[0].gold);
await p.click('[data-act="recruit:1"]'); await p.waitForTimeout(250);
const fresh = await G((g) => { const c = g.world.companies.find((q) => q.mustering); return c && { id: c.id, n: c.soldiers.map((s) => s.type).join(), gold: g.world.players[0].gold }; });
ok('captain appears the moment gold is spent, even paused', fresh?.n === 'captain' && fresh.gold < gold, JSON.stringify(fresh));
await p.screenshot({ path: 'shots/muster-captain.png' });
await G((g, id) => { g.selectCompanies([id]); }, fresh.id); await p.waitForTimeout(250);
ok('card says mustering', /1\/7[\s\S]*\+ Mustering/.test(await p.locator('.selection').innerText()), await p.locator('.selection').innerText());
await run(9); await p.waitForTimeout(250);
const mid = await G((g, id) => g.company(id).soldiers.length, fresh.id);
ok('soldiers join one by one', mid > 1 && mid < 7, mid);
await p.screenshot({ path: 'shots/muster-joining.png' });
await run(16);
ok('company fills up', await G((g, id) => g.company(id).soldiers.length === 7 && !g.company(id).mustering, fresh.id));
await G((g) => { g.world.players[0].gold = 900; const s = g.world.settlements.find((q) => q.owner === 0); g.selectSettlement(s.id); }); await p.waitForTimeout(250);
await p.click('[data-act="tab:muster"]'); await p.waitForTimeout(150); await p.click('[data-act="settlers"]');
ok('settlers appear at once', await G((g) => g.world.companies.filter((c) => c.kind === 'settler' && c.soldiers.length === 4).length === 1));

// An enemy company comes into bowshot.
await p.evaluate(async () => { const { spawnCompany } = await import('/src/sim/world.ts'); const g = window.__game, t = g.world.settlements.find((s) => s.owner === 0);
  g.world.companies = g.world.companies.filter((c) => c.owner !== 0 || c.kind === 'settler'); for (const c of g.world.companies) if (c.kind === 'settler') { const shift = t.y - 6 - c.y; for (const q of [c, ...c.soldiers]) { q.y += shift; } c.homeY = c.y; }
  const e = spawnCompany(g.world, { owner: 1, kind: 'army', design: { name: 'Raiders', front: 'footman', support: [null, null] }, x: t.x, y: t.y + 7.5, facing: -1.57 }); e.order = { type: 'attackSettlement', settlementId: t.id }; e.path = [{ x: t.x, y: t.y + 2 }]; e.state = 'marching';
  for (const s of e.soldiers) s.hp = 12; g.selectSettlement(null); g.view.camera.zoom = 34; g.centerOn(t.x, t.y); });
await run(3); await p.waitForTimeout(300);
const out = await G((g) => g.world.companies.find((c) => c.owner === 0 && c.kind === 'militia')?.soldiers.length);
ok('militia come out when attacked', out === 6, out);
await p.screenshot({ path: 'shots/militia-out.png' });
for (const zoom of [34, 20, 56]) {
  for (const kind of ['settler', 'militia']) {
    await G((g, [z, k]) => { const c = g.world.companies.find((v) => v.owner === 0 && v.kind === k); g.view.camera.zoom = z; g.centerOn(c.x, c.y); }, [zoom, kind]); await p.waitForTimeout(150);
    const pts = await G((g, k) => { const v = g.view, c = g.world.companies.find((q) => q.owner === 0 && q.kind === k); return c.soldiers.map((s) => ({ x: (s.x - v.camera.x) * v.camera.zoom + v.width / 2, y: (s.y - 0.35 - v.camera.y) * v.camera.zoom + v.height / 2 })); }, kind);
    const got = [];
    for (const q of pts) { await G((g) => { g.selectCompanies([]); }); await p.waitForTimeout(200); await p.mouse.move(q.x, q.y); await p.waitForTimeout(40); await p.mouse.click(q.x, q.y); await p.waitForTimeout(360); got.push(await G((g) => g.selection()[0]?.kind ?? (g.view.selectedSettlement ? 'TOWN' : 'nothing'))); }
    ok(`zoom ${zoom} click ${kind}`, got.every((v) => v === kind || (kind === 'militia' && v === 'TOWN')), got.join());
  }
}
await G((g) => { g.view.camera.zoom = 34; g.selectCompanies([g.world.companies.find((c) => c.owner === 0 && c.kind === 'militia').id]); }); await p.waitForTimeout(250);
ok('militia card explains itself', /Guards Aldermoor/.test(await p.locator('.selection').innerText()));
await p.mouse.click(900, 600, { button: 'right' }); await p.waitForTimeout(150);
ok('ordering militia says why not', /take no orders/.test(await p.locator('.alerts').innerText()));
await run(30); await p.waitForTimeout(300);
const after = await G((g) => ({ enemy: g.world.companies.some((c) => c.name.includes('Raiders')), out: g.world.companies.some((c) => c.owner === 0 && c.kind === 'militia'), garrison: g.world.settlements[0].garrison }));
ok('militia go back inside after the fight', !after.enemy && !after.out && after.garrison > 3, JSON.stringify(after));
await p.screenshot({ path: 'shots/militia-home.png' });
// A company sent straight through the town walks round it.
const walk = await p.evaluate(async () => { const { spawnCompany } = await import('/src/sim/world.ts'); const { step } = await import('/src/sim/step.ts'); const { applyCommand } = await import('/src/sim/commands.ts');
  const g = window.__game, w = g.world, t = w.settlements.find((s) => s.owner === 0); w.companies = w.companies.filter((c) => c.owner === 1);
  const c = spawnCompany(w, { owner: 0, kind: 'army', design: { name: 'Walkers', front: 'footman', support: ['archer', 'priest'] }, x: t.x - 6, y: t.y });
  applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: t.x + 6, y: t.y } });
  let inside = 0; const run = (n) => { for (let i = 0; i < n; i++) { step(w); g.renderer.onTick(w, g.view); inside += c.soldiers.filter((q) => w.map.blocked[Math.floor(q.y) * w.map.w + Math.floor(q.x)]).length; } };
  window.__walk = run; run(64); return { id: c.id, inside }; });
await p.waitForTimeout(300); await p.screenshot({ path: 'shots/round-town.png' });
const there = await p.evaluate((id) => { window.__walk(400); const g = window.__game, c = g.company(id), t = g.world.settlements.find((s) => s.owner === 0); return Math.hypot(c.x - t.x - 6, c.y - t.y); }, walk.id);
ok('companies walk round the town', walk.inside === 0 && there < 1.5, JSON.stringify([walk, there]));
ok('no errors', !errors.length, errors.join());
await b.close();
