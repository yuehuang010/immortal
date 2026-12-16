// Screenshots of the running dev server: node scripts/shot.mjs [names...]
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/';
const want = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const run = async (name, url, act, size = { width: 1440, height: 900 }) => {
  if (want.length && !want.includes(name)) return;
  const p = await b.newPage({ viewport: size });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(name, m.type(), m.text().slice(0, 300)));
  p.on('pageerror', (e) => console.log(name, 'PAGEERROR', String(e.stack).slice(0, 600)));
  await p.goto(base + url);
  await p.waitForTimeout(3500);
  await act?.(p);
  await p.screenshot({ path: `shots/${name}.png` });
  await p.close();
  console.log('ok', name);
};
for (const s of ['battle', 'settlements', 'terrain', 'hud']) await run(`scene-${s}`, `visual.html?scene=${s}`);
await run('menu', '');
await run('start', '?seed=7');
await run('town', '?seed=7', async (p) => { await p.keyboard.press('h'); await p.waitForTimeout(500); });
await run('designer', '?seed=7', async (p) => { await p.keyboard.press('b'); await p.waitForTimeout(400); });
await run('small', '?seed=7', async (p) => { await p.keyboard.press('h'); await p.waitForTimeout(500); }, { width: 1180, height: 700 });
await b.close();
