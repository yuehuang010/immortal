// Run with node src/render/check.mjs while Vite serves visual.html on port 5199.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const base = process.env.BASE ?? 'http://localhost:5199/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  await mkdir('shots', { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.url());
  });
  async function stage(scene) {
    await page.goto(base + 'visual.html?scene=' + scene);
    await page.waitForSelector('#viewport canvas');
    await page.waitForFunction(() => document.title.endsWith('fps'));
    assert.deepEqual(errors, []);
  }
  for (const scene of ['terrain', 'settlements', 'battle', 'hud']) {
    await stage(scene);
    await page.screenshot({ path: 'shots/scene-' + scene + '.png' });
  }
  for (const [width, height] of [
    [1180, 700],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    for (const variant of ['', 'town', 'designer']) {
      await stage('hud&' + variant);
      const clipped = await page.locator('.panel').evaluateAll((panels) =>
        panels
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left < 0 ||
              r.right > innerWidth ||
              r.bottom > innerHeight ||
              r.top < 0 ||
              el.scrollWidth > el.clientWidth + 1
            );
          })
          .map((el) => el.className),
      );
      assert.deepEqual(clipped, []);
      await page.screenshot({ path: 'shots/' + (variant || 'hud') + '-' + width + '.png' });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await stage('stress');
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        function sample(time) {
          frames++;
          if (time - start < 5000) requestAnimationFrame(sample);
          else resolve(Math.round((frames * 1000) / (time - start)));
        }
        requestAnimationFrame(sample);
      }),
  );
  console.log('40 companies, 280 soldiers, 1440 × 900:', fps, 'fps');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
