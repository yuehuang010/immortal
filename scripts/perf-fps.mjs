// How fast the game can draw with no limit, and what it costs at the pace people play at. Needs the dev server:
// node scripts/perf-fps.mjs [profile] [scene ...]          frames a second with no limit, out of sight; `profile` lists the costliest functions
// node scripts/perf-fps.mjs energy [rate ...] [scene ...]  processor and graphics time at 120, 60 ... frames a second. Opens a real window,
//   which alone gets the screen's own pace. The graphics share is read from macOS.
// Scenes: opening, paused, map, ten, thirty. Retina, 1440 x 900 unless SIZE=1728x1117.
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const args = process.argv.slice(2), profile = args.includes('profile'), energy = args.includes('energy'), rates = args.map(Number).filter(Boolean);
const [width, height] = (process.env.SIZE ?? '1440x900').split('x').map(Number), base = process.env.BASE ?? 'http://localhost:5180/';
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], FREE = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];
const SCENES = { opening: null, paused: { paused: true }, map: { zoom: 14 }, ten: { each: 10, zoom: 34 }, thirty: { each: 30, zoom: 22 } };
const only = args.filter((a) => a in SCENES);

/** Nanoseconds of graphics time each process has used, as macOS counts them. */
function graphics() {
  const used = {};
  if (process.platform !== 'darwin') return used;
  for (const part of execFileSync('ioreg', ['-r', '-l', '-w0', '-c', 'AGXDeviceUserClient'], { maxBuffer: 1 << 28 }).toString().split('+-o ')) {
    const pid = part.match(/"IOUserClientCreator" = "pid (\d+)/)?.[1];
    if (pid) for (const [, t] of part.matchAll(/"accumulatedGPUTime"=(\d+)/g)) used[pid] = (used[pid] ?? 0) + Number(t);
  }
  return used;
}

/** `rate` is the most frames a second the game may draw, or Infinity for all it can. */
async function run(name, rate) {
  const free = rate === Infinity;
  const b = await chromium.launch({ channel: 'chrome', headless: free, args: free ? [...GPU, ...FREE] : ['--window-position=0,0', '--disable-backgrounding-occluded-windows'] }), system = await b.newBrowserCDPSession();
  const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })).newPage();
  p.on('pageerror', (e) => { console.log('ERROR', String(e.stack).slice(0, 300)); process.exitCode = 1; });
  await p.goto(`${base}?seed=7`); await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
  await p.evaluate(async ({ each, zoom, paused, rate }) => {
    const g = window.__game, w = g.world;
    if (window.__pace) window.__pace.full = rate;
    if (each) {
      const { spawnTroops } = await import('/src/sim/world.ts'), { nearestPassable } = await import('/src/sim/path.ts');
      const home = w.settlements.find((s) => s.owner === 0), at = nearestPassable(w.map, home.x + 12, home.y);
      const fronts = ['footman', 'spearman', 'shieldbearer', 'lancer'], backs = ['archer', 'mage', 'priest'];
      for (let i = 0; i < each * 2; i++) {
        const side = i % 2, k = i >> 1, spot = nearestPassable(w.map, at.x + (side ? 1 : -1) * (3 + Math.floor(k / 5) * 3), Math.max(3, at.y - 8 + (k % 5) * 4));
        const c = spawnTroops(w, { owner: side, front: fronts[k % 4], support: [backs[k % 3], backs[(k + 1) % 3]], size: 4, name: `${side}-${k}`, x: spot.x, y: spot.y, facing: side ? Math.PI : 0 });
        for (const s of c.soldiers) s.hp = s.maxHp = 4000; // so that the fight outlasts the measurement
      }
      setInterval(() => { for (const c of w.companies) c.morale = 100; }, 100);
      g.view.camera.zoom = zoom; g.centerOn(at.x, at.y);
    } else if (zoom) { g.view.revealAll = true; g.view.camera.zoom = zoom; g.centerOn(48, 32); }
    if (paused) g.setSpeed(0);
  }, { ...SCENES[name], rate });
  await p.waitForTimeout(2000);
  const cpu = async () => (await system.send('SystemInfo.getProcessInfo')).processInfo.reduce((n, q) => ({ ...n, [q.type]: (n[q.type] ?? 0) + q.cpuTime }), {});
  const cdp = profile ? await p.context().newCDPSession(p) : null;
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
  const drawn = graphics(), before = await cpu(), t0 = Date.now();
  const r = await p.evaluate(async () => {
    const g = window.__game, frame = g.frame, gaps = [], work = [];
    let last = 0;
    g.frame = (dt) => { const a = performance.now(); if (last) gaps.push(a - last); last = a; frame.call(g, dt); work.push(performance.now() - a); };
    await new Promise((done) => setTimeout(done, 4000));
    g.frame = frame;
    const at = (l, q) => l.sort((x, y) => x - y)[Math.floor((l.length - 1) * q)] ?? 0;
    return { frames: gaps.length, mean: gaps.reduce((n, x) => n + x, 0) / gaps.length, p99: at(gaps, 0.99), work: work.reduce((n, x) => n + x, 0) / work.length, soldiers: g.world.companies.reduce((n, c) => n + c.soldiers.length, 0) };
  });
  const after = await cpu(), wall = (Date.now() - t0) / 1000, use = (k) => ((after[k] ?? 0) - (before[k] ?? 0)) / wall * 100;
  const now = graphics(), pid = (await system.send('SystemInfo.getProcessInfo')).processInfo.find((q) => q.type === 'GPU')?.id;
  const chip = pid in now ? ((now[pid] - (drawn[pid] ?? 0)) / 1e7 / wall) : null;
  let top = '';
  if (cdp) {
    const { profile: q } = await cdp.send('Profiler.stop'), self = new Map(), by = new Map(q.nodes.map((n) => [n.id, n]));
    q.samples.forEach((id, i) => { const n = by.get(id).callFrame, k = `${n.functionName || '(anon)'} ${n.url.split('/').pop().split('?')[0]}:${n.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + q.timeDeltas[i]); });
    top = '\n' + [...self].sort((x, y) => y[1] - x[1]).slice(0, 32).map(([k, v]) => `  ${((v / (q.endTime - q.startTime)) * 100).toFixed(1).padStart(5)}%  ${k}`).join('\n');
  }
  console.log(`${name.padEnd(8)} ${free ? 'no limit' : `at ${String(rate).padStart(3)}  `} ${(1000 / r.mean).toFixed(0).padStart(5)} fps, 1 in 100 over ${r.p99.toFixed(1)} ms, script ${r.work.toFixed(2)} ms | processor: page ${use('renderer').toFixed(0)}%, drawing ${use('GPU').toFixed(0)}%, all ${Object.keys(after).reduce((n, k) => n + use(k), 0).toFixed(0)}% of one core | graphics chip ${chip === null ? '?' : chip.toFixed(1) + '%'} | ${r.soldiers} soldiers${top}`);
  await b.close();
}
// Paused, the game slows itself down, limit or no limit.
for (const name of only.length ? only : Object.keys(SCENES).filter((k) => energy || k !== 'paused')) for (const rate of energy ? (rates.length ? rates : [120]) : [Infinity]) await run(name, rate);
