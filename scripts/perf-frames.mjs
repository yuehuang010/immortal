// Frame times, memory and loading in Chrome. Needs the dev server: node scripts/perf-frames.mjs [CPU slowdown, 6 is a modest laptop] [profile]
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
import { writeFileSync } from 'node:fs';
const slow = Number(process.argv[2] ?? 6), profile = process.argv[3] === 'profile';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
await p.addInitScript(() => {
  const m = window.__perf = { work: [], gap: [], draws: 0, on: false, textures: 0, contexts: 0, long: [] };
  const raf = window.requestAnimationFrame.bind(window);
  let was = 0;
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); if (m.on) { m.work.push(performance.now() - a); if (was) m.gap.push(t - was); } was = t; });
  const G = WebGL2RenderingContext.prototype;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const f = G[k]; G[k] = function (...a) { if (m.on) m.draws++; return f.apply(this, a); }; }
  const made = G.createTexture, gone = G.deleteTexture;
  G.createTexture = function () { m.textures++; return made.call(this); };
  G.deleteTexture = function (t) { if (t) m.textures--; return gone.call(this, t); };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });
});
const cdp = await p.context().newCDPSession(p);
const pace = (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
const ready = () => p.waitForFunction(() => window.__game && document.querySelector('.clock')?.textContent, null, { timeout: 60000 });
const stats = (l) => { const s = [...l].sort((x, y) => x - y), at = (q) => s[Math.floor((s.length - 1) * q)] ?? 0; return { mean: s.reduce((n, v) => n + v, 0) / s.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) }; };
const f = (n) => n.toFixed(1).padStart(6);

async function start(seed = 7) {
  await p.goto(`http://localhost:5180/?seed=${seed}`); await ready();
}
/** Fill the field: `each` companies a side, around the middle of the map. */
async function fill(each, zoom, select = false) {
  await p.evaluate(async ({ each, zoom, select }) => {
    const { spawnTroops } = await import('/src/sim/world.ts'), { nearestPassable } = await import('/src/sim/path.ts');
    const g = __game, w = g.world, home = w.settlements.find((s) => s.owner === 0), at = nearestPassable(w.map, home.x + 12, home.y);
    const fronts = ['footman', 'spearman', 'shieldbearer', 'lancer'], backs = ['archer', 'mage', 'priest'], ids = [];
    for (let i = 0; i < each * 2; i++) {
      const side = i % 2, k = i >> 1, spot = nearestPassable(w.map, at.x + (side ? 1 : -1) * (3 + Math.floor(k / 5) * 3), Math.max(3, at.y - 8 + (k % 5) * 4));
      const c = spawnTroops(w, { owner: side, front: fronts[k % 4], support: [backs[k % 3], backs[(k + 1) % 3]], size: 4, name: `${side}-${k}`, x: spot.x, y: spot.y, facing: side ? Math.PI : 0 });
      for (const s of c.soldiers) s.hp = s.maxHp = 4000; // so that the fight lasts as long as the measurement
      c.morale = 100; if (!side) ids.push(c.id);
    }
    g.view.camera.zoom = zoom; g.centerOn(at.x, at.y);
    if (select) g.selectCompanies(ids);
    window.__calm = setInterval(() => { for (const c of w.companies) c.morale = 100; }, 100);
  }, { each, zoom, select });
}
async function measure(name, seconds = 6, during = null) {
  await pace(slow); await p.waitForTimeout(1200);
  if (profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start'); }
  await p.evaluate(() => Object.assign(__perf, { work: [], gap: [], draws: 0, on: true, long: [] }));
  if (during) await during(seconds); else await p.waitForTimeout(seconds * 1000);
  const r = await p.evaluate(() => { __perf.on = false; return { ...__perf }; });
  let top = '';
  if (profile) {
    const { profile: q } = await cdp.send('Profiler.stop'), self = new Map(), by = new Map(q.nodes.map((n) => [n.id, n]));
    q.samples.forEach((id, i) => { const n = by.get(id).callFrame, k = `${n.functionName || '(anon)'} ${n.url.split('/').pop().split('?')[0]}:${n.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + q.timeDeltas[i]); });
    const all = q.endTime - q.startTime;
    top = '\n' + [...self].sort((x, y) => y[1] - x[1]).slice(0, 22).map(([k, v]) => `      ${((v / all) * 100).toFixed(1).padStart(5)}%  ${k}`).join('\n');
  }
  await pace(1);
  const w = stats(r.work), g = stats(r.gap), late = r.gap.filter((x) => x > 25).length;
  console.log(`${name.padEnd(34)} work mean ${f(w.mean)} p95 ${f(w.p95)} p99 ${f(w.p99)} max ${f(w.max)} ms | ${(1000 / g.mean).toFixed(0).padStart(3)} fps, ${((late / r.gap.length) * 100).toFixed(1).padStart(4)}% late | ${(r.draws / r.work.length).toFixed(0)} draws, long tasks ${r.long.length}${top}`);
}

console.log(`CPU slowed ${slow} times`);
const box = async () => p.locator('#viewport').boundingBox();
await start(); await measure('opening, normal view');
await p.evaluate(() => { __game.view.camera.zoom = 14; __game.view.revealAll = true; __game.centerOn(40, 30); }); await measure('whole map, zoomed out');
await start(); await fill(10, 34); await measure('10 against 10, normal view');
await start(); await fill(10, 34, true); await measure('the same, 10 selected');
await start(); await fill(30, 22); await measure('30 against 30, zoomed out');
await start(); await fill(10, 34); await p.evaluate(() => __game.setSpeed(4)); await measure('10 against 10 at 4x speed');
await start(); await p.evaluate(() => { __game.view.showSupply = true; });
await measure('zooming with supply shown', 6, async (s) => { const end = Date.now() + s * 1000; const v = await box(); await p.mouse.move(v.width / 2, v.height / 2); while (Date.now() < end) { const d = Math.sin(Date.now() / 400) > 0 ? 40 : -40; await p.evaluate((d) => { const c = __game.view.camera; c.zoom = Math.min(72, Math.max(14, c.zoom * (d > 0 ? 1.03 : 0.97))); }, d); await p.waitForTimeout(16); } });

if (!profile) {
  // Starting battles over and over should not pile anything up. Clicks go through the page: Playwright's own would keep the old buttons alive.
  const click = (q) => p.evaluate((q) => document.querySelector(q).click(), q);
  await p.goto('http://localhost:5180/');
  const rest = async () => { await p.evaluate(() => { for (let i = 0; i < 3; i++) window.gc(); }); await p.waitForTimeout(400); const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters'); return { heap: +(await p.evaluate(() => { window.gc(); return performance.memory.usedJSHeapSize / 1e6; })).toFixed(1), textures: await p.evaluate(() => __perf.textures), nodes, listeners: jsEventListeners }; };
  console.log('title screen    ', JSON.stringify(await rest()));
  const began = async () => { await p.evaluate(() => { __perf.long.length = 0; }); const t = Date.now(); await click('[data-act="settings"]'); await click('button[type=submit]'); await ready(); const ms = Date.now() - t; await p.waitForTimeout(300); return { ms, block: Math.max(0, ...await p.evaluate(() => __perf.long)) }; };
  const leave = async () => { await click('[data-act="gamemenu"]'); await click('[data-act="menu"]'); await p.waitForTimeout(100); };
  const took = [];
  for (let i = 0; i < 10; i++) {
    took.push(await began());
    await p.waitForTimeout(300);
    if (i === 0) console.log('in a battle     ', JSON.stringify(await rest()));
    await leave();
    if (i === 0 || i === 4 || i === 9) console.log(`after ${String(i + 1).padStart(2)} battles`, JSON.stringify(await rest()));
  }
  console.log('battle start, full speed, total/longest block ms:', took.map((t) => `${t.ms}/${t.block}`).join(' '));
  await p.goto('http://localhost:5180/'); await p.waitForTimeout(500); await pace(slow);
  for (const n of ['first', 'second']) { const t = await began(); console.log(`battle start, slowed, ${n}: ${t.ms} ms, longest block ${t.block} ms`); await leave(); }
  await p.waitForTimeout(300); await p.evaluate(() => { __perf.long.length = 0; });
  await holding(p, 'home'); await p.waitForTimeout(1500); const opened = await p.evaluate(() => __perf.long.splice(0));
  for (const r of ['fen', 'home', 'green']) { await click(`[data-act="region:${r}"]`); await p.waitForTimeout(400); }
  console.log(`world map, slowed: blocks on opening ${JSON.stringify(opened)}, on choosing three regions ${JSON.stringify(await p.evaluate(() => __perf.long))}`);
  // The shipped page, opened from disk.
  for (const rate of [1, slow]) {
    const q = await b.newPage({ viewport: { width: 1440, height: 900 } }), c = await q.context().newCDPSession(q);
    await c.send('Emulation.setCPUThrottlingRate', { rate });
    const t0 = Date.now(); await q.goto(`file://${process.cwd()}/dist/immortal.html`); await q.waitForSelector('[data-act="settings"]'); const title = Date.now() - t0;
    const t1 = Date.now(); await q.click('[data-act="settings"]'); await q.click('button[type=submit]'); await q.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 60000 });
    console.log(`offline page, slowed ${rate}: title after ${title} ms, battle ${Date.now() - t1} ms later`);
    await q.close();
  }
}
console.log(errors.length ? 'ERRORS ' + errors.join('\n') : 'no errors');
await b.close();
