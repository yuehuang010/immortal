// Plays a made-up story through the world map, to prove the story slots work whatever the real one says. Needs the dev server.
import { chromium } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5180/';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, note); if (!v) process.exitCode = 1; };
await p.route('**/src/world/story.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const beats = [
  { id: 'a', when: { at: 'begin' }, pages: [{ title: 'Test title', speaker: 'Test speaker', text: 'First page.\\nSecond line, with <b>markup</b> shown as typed.' }, { text: 'Second page.' }], sets: ['x'] },
  { id: 'b', when: { at: 'begin' }, needs: ['x'], pages: [{ text: 'Opened by a flag.' }] },
  { id: 'c', when: { at: 'before', region: 'home' }, pages: [{ text: 'Before Westhold.' }] },
  { id: 'd', when: { at: 'lost' }, pages: [{ text: 'After a loss.' }] }];` }));
const said = () => p.textContent('.wm-story'), next = () => p.click('[data-act="page"]');
await p.goto(base);
await p.click('[data-act="campaign"]');
await p.waitForSelector('.wm-story');
await p.screenshot({ path: 'shots/story.png' });
ok('opening shows, as plain text', (await said()).includes('<b>markup</b>'));
await next(); ok('second page', (await said()).includes('Second page'));
await next(); ok('a flag leads to the next beat', (await said()).includes('Opened by a flag'));
await next(); ok('then the map', !(await p.isVisible('.wm-story')));
await p.click('[data-act="region:home"]'); await p.click('[data-act="march"]');
ok('a beat before the battle', (await said()).includes('Before Westhold'));
await next(); await p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });
await p.waitForSelector('.talk');
await p.click('[data-act="gamemenu"]'); await p.click('[data-act="retreat"]'); await p.waitForTimeout(150); await p.click('[data-act="retreat"]');
await p.waitForSelector('.wm-story'); ok('a beat after losing', (await said()).includes('After a loss'));
await next();
await p.reload(); await p.click('.continue'); await p.waitForSelector('.wm-town');
ok('no beat is told twice', !(await p.isVisible('.wm-story')));
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
