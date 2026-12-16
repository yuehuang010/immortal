// Closing or hiding the page while a battle is still being prepared must not lose that battle. Needs the dev server.
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : note); if (!v) process.exitCode = 1; };
const auto = () => p.evaluate(() => { const k = Object.keys(localStorage).find((k) => /auto/.test(k)), s = k && JSON.parse(localStorage[k]); return s && { tick: s.match?.world.tick ?? null, battle: s.campaign?.battle ?? null }; });
const started = () => p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });
await p.goto('http://localhost:5180/');
await holding(p, 'home'); await p.click('[data-act="region:green"]'); await p.click('[data-act="march"]'); await started();
await p.waitForTimeout(2000); await p.evaluate(() => dispatchEvent(new Event('pagehide')));
let before = await auto();
ok('a battle in progress is saved', before?.tick > 20 && before.battle === 'green', JSON.stringify(before));
await p.goto('http://localhost:5180/');
before = await auto(); // The battle ran on until the page really closed, and was saved again then.
// Leave at every stage of the preparation.
await p.evaluate(() => { window.__left = 0; document.querySelector('.continue').click(); const t = setInterval(() => { if (document.querySelector('.clock')?.textContent) clearInterval(t); else { __left++; dispatchEvent(new Event('pagehide')); } }, 5); });
await p.waitForFunction(() => __left > 3);
const during = await auto();
ok('leaving while it is prepared keeps the battle', during?.tick === before.tick, JSON.stringify(during));
await started();
ok('and it starts as usual', (await auto())?.tick === before.tick);
ok('no errors', !errors.length, errors.join('\n'));
await b.close();
