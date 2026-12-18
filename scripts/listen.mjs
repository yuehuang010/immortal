// Plays the game and checks what comes out of the speakers: node scripts/listen.mjs. Needs the dev server; BASE=file://… tests the built page.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/', dev = !process.env.BASE;
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let failed = 0;
const check = (name, ok, note = '') => { if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, note); };
// Stand between the game and the speakers.
await p.addInitScript(() => {
  const real = AudioNode.prototype.connect;
  window.__ear = { ctx: null, contexts: 0, tap: null, started: 0 };
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to === this.context.destination && !(this.context instanceof OfflineAudioContext)) { __ear.ctx = this.context; __ear.contexts++; __ear.tap = this.context.createAnalyser(); __ear.tap.fftSize = 32768; real.call(this, __ear.tap); }
    return real.call(this, to, ...rest);
  };
  const start = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { __ear.started++; return start.apply(this, a); };
  window.__long = []; new PerformanceObserver((l) => __long.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ type: 'longtask' });
});
/** Loudness over the last 0.7 s, in dB, and the loudest over some seconds. */
const now = () => p.evaluate(() => { if (!__ear.tap) return -120; const d = new Float32Array(32768); __ear.tap.getFloatTimeDomainData(d); return 10 * Math.log10(d.reduce((s, v) => s + v * v, 0) / d.length + 1e-12); });
const over = async (s) => { let sum = 0, n = 0, top = -120; for (let t = 0; t < s; t += 0.7, n++) { await p.waitForTimeout(700); const v = await now(); sum += 10 ** (v / 10); top = Math.max(top, v); } return { mean: Math.round(10 * Math.log10(sum / n) * 10) / 10, top: Math.round(top * 10) / 10 }; };
const click = (q) => p.evaluate((q) => document.querySelector(q).dispatchEvent(new MouseEvent('click', { bubbles: true })), q);

await p.goto(base); await p.waitForTimeout(800);
check('nothing starts before the player does something', await p.evaluate(() => __ear.contexts) === 0);
const slow = await p.context().newCDPSession(p);
await slow.send('Emulation.setCPUThrottlingRate', { rate: 6 });
await p.evaluate(() => { __long.length = 0; });
await p.click('[data-act="settings"]'); await p.waitForTimeout(9000);
console.log('     making the instruments on a computer 6 times slower: long tasks', JSON.stringify(await p.evaluate(() => __long)));
await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 });
const title = await over(8);
check('the title screen has music', title.mean > -50, JSON.stringify(title));
check('there are three dials', await p.locator('volume-dials input').count() === 3);
await p.screenshot({ path: 'shots/sound-settings.png' });
const music = p.locator('volume-dials input[name=music]');
await music.focus(); for (let i = 0; i < 20; i++) await p.keyboard.press('ArrowLeft');
await p.waitForTimeout(900);
check('music turned all the way down is silent', (await over(2)).top < -80, `${await now()}`);
check('the dial says 0', await p.locator('volume-dials output').first().textContent() === '0');
await p.reload(); await p.click('[data-act="settings"]');
check('the choice is remembered', await music.inputValue() === '0');
await music.focus(); for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowRight');
await click('button[type=submit]'); await p.waitForFunction(() => document.querySelector('.topbar, [data-zone=top]')?.textContent.trim(), null, { timeout: 60000 }); await p.waitForTimeout(6000);
const calm = await over(8);
check('the field has music', calm.mean > -50 && calm.top < -6, JSON.stringify(calm));
if (dev) {
  await p.evaluate(() => {
    window.__heard = {};
    const g = __game, w = g.world;
    const play = __sound.play.bind(__sound);
    __sound.play = (n, o) => { if (!o || (o.gain ?? 1) >= 0.02) __heard[n] = (__heard[n] ?? 0) + 1; play(n, o); };
  });
  // Two armies meet in front of the player.
  await p.evaluate(() => {
    const g = __game, w = g.world, mine = w.companies.find((c) => c.owner === 0 && c.kind === 'army'), foe = w.companies.find((c) => c.owner === 1 && c.kind === 'army');
    const copy = (c, dx, dy, types) => { const n = structuredClone(c); n.id = w.nextId++; n.x = mine.x + dx; n.y = mine.y + dy; n.state = 'idle'; n.order = { type: 'hold' }; n.soldiers.forEach((s, i) => { s.id = w.nextId++; s.x = s.px = n.x + (i % 3) * 0.4; s.y = s.py = n.y + Math.floor(i / 3) * 0.4; if (types && i) s.type = types[i % types.length]; s.hp = s.maxHp = 400; }); w.companies.push(n); return n; };
    copy(mine, 1, 3, ['lancer', 'mage', 'archer', 'priest']); copy(foe, 4, 1, ['footman', 'shieldbearer', 'archer']); copy(foe, 4, 3, ['ogre', 'spearman']);
    g.centerOn(mine.x + 2, mine.y + 2); g.selectCompanies([mine.id]); g.orderAt(mine.x + 4, mine.y + 1, null);
  });
  await p.waitForTimeout(3500);
  const hot = await over(12), heard = await p.evaluate(() => __heard);
  console.log('     heard', JSON.stringify(heard));
  for (const n of ['select', 'march', 'clash', 'thud', 'bow', 'arrow', 'ember', 'burn', 'step']) check(`a fight has: ${n}`, heard[n] > 0 || (n === 'march' && heard.charge > 0));
  check('a fight is louder than peace', hot.mean > calm.mean + 4, JSON.stringify(hot));
  check('and does not overload', hot.top < -5);
  await p.evaluate(() => __game.setSpeed(0)); await p.waitForTimeout(2500);
  const still = await over(4);
  check('a pause is quiet', still.mean < hot.mean - 6, JSON.stringify(still));
  check('few sounds pile up', await p.evaluate(() => __ear.started) < 6000, `${await p.evaluate(() => __ear.started)} started`);
  await p.evaluate(() => { __game.setSpeed(1); __game.world.winner = 0; }); await p.waitForTimeout(3000);
  check('victory has its own music', (await over(4)).mean > -50);
}
check('one set of speakers in use', await p.evaluate(() => __ear.contexts) === 1);
check('no errors', !errors.length, errors.join(' | ').slice(0, 300));
await b.close(); process.exit(failed ? 1 : 0);
