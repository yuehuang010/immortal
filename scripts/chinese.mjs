// Plays through every screen in Simplified Chinese and reports any English left on it. Needs the dev server, or BASE for a built page.
import { chromium } from 'playwright';
import { holding } from './holding.mjs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const p = await ctx.newPage(), errors = [];
p.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
const ok = (name, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', name, v ? '' : note); if (!v) process.exitCode = 1; };
const act = async (a) => { await p.locator(`[data-act="${a}"]`).first().click(); await p.waitForTimeout(120); };
/** Latin letters that belong there: keys, names of languages, and file or browser terms. */
const FINE = /\b(Esc|Shift|Tab|Ctrl|Enter|WASD|WebGL|English|N|[A-Z])\b|⌘S/g;
async function look(name) {
  await p.waitForTimeout(150);
  await p.screenshot({ path: `shots/zh-${name}.png` });
  const left = await p.evaluate(() => {
    const out = new Set(), shown = (el) => el.checkVisibility?.({ visibilityProperty: true }) ?? true;
    const walk = document.createTreeWalker(document.querySelector('#hud'), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const n = walk.currentNode; if (n.data.trim() && !n.parentElement.closest('style, script') && shown(n.parentElement)) out.add(n.data.trim()); }
    for (const el of document.querySelectorAll('#hud *')) for (const k of ['data-tip', 'aria-label', 'title', 'placeholder']) { const v = el.getAttribute(k); if (v) out.add(v); }
    for (const el of document.querySelectorAll('#hud input[type=text], #hud input:not([type])')) out.add(el.value);
    return [...out];
  });
  // Words cut off or pushed out of their button.
  const cut = await p.evaluate(() => [...document.querySelectorAll('#hud :is(button, .tag, .panel-title, .unit-name, .unit-note, h2, h3)')].filter((el) => el.checkVisibility?.() && el.scrollWidth > el.clientWidth + 3 && getComputedStyle(el).overflow !== 'visible').map((el) => `${el.className}: ${el.textContent.trim().slice(0, 30)}`));
  const english = left.filter((s) => /[A-Za-z]{2,}|\b[a-z]\b/.test(s.replace(FINE, '')));
  ok(`${name}: no English left`, !english.length, JSON.stringify(english));
  if (cut.length) console.log('     cut off:', JSON.stringify([...new Set(cut)]));
}
await p.goto(process.env.BASE ?? 'http://localhost:5180/');
ok('a Chinese browser starts in Chinese', (await p.textContent('h1')) === '不朽' && (await p.title()) === '不朽' && (await p.getAttribute('html', 'lang')) === 'zh-Hans');
await look('title'); await act('help'); await look('title-help'); await act('title');
await act('difficulty:hard'); await act('settings'); await look('settings'); await p.fill('input[name=seed]', '7');
await act('language:en');
const seed = await p.inputValue('input[name=seed]'), head = await p.textContent('h2'); await act('title');
ok('English is one click away, and keeps what was filled in', head === 'Settings' && seed === '7' && (await p.textContent('h1')) === 'Immortal' && (await p.getAttribute('[data-act="difficulty:hard"]', 'aria-pressed')) === 'true');
await p.reload(); ok('the choice is remembered', (await p.textContent('h1')) === 'Immortal');
await act('settings'); await act('language:zh-Hans'); await act('saves'); await look('saves'); await act('settings'); await act('title');

// The opening battle, with people speaking.
await act('campaign'); await p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });
await p.waitForSelector('.talk:not([hidden])', { timeout: 20000 }); await p.waitForTimeout(500);
await look('opening');
ok('the right face still speaks', (await p.textContent('.talk h3')) === '莫德' && (await p.textContent('.talk p')).includes('殿下'));
ok('the objectives wait until she has spoken', !(await p.isVisible('.goals')));
for (let i = 0; i < 12 && !(await p.isVisible('.goals')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
await p.keyboard.press('m'); await look('battle-menu');
await act('language:en'); ok('the language can change in a battle', (await p.textContent('.goals h2')).startsWith('Objectives') && (await p.textContent('.game-menu .panel-title')) === 'Game menu');
await act('language:zh-Hans'); ok('and back', (await p.textContent('.goals h2')).startsWith('目标'));
await act('close'); await p.keyboard.press('Shift+Slash'); await look('help'); await act('close');

// The world map.
await p.evaluate(() => localStorage.clear()); await p.evaluate(() => localStorage.setItem('immortal.language', 'zh-Hans')); await p.goto('about:blank'); await p.goto(process.env.BASE ?? 'http://localhost:5180/');
await holding(p, 'home', 'green', 'fen');
for (const id of ['home', 'green', 'fen', 'mid', 'brow', 'reeds']) { await act(`region:${id}`); await look(`map-${id}`); }
await act('quicksave'); await look('saved'); await act('gamemenu'); await look('map-menu'); await act('close');
await act('design'); await look('designer');
// Typing Chinese: the field must not be drawn again before the word is chosen.
const cdp = await ctx.newCDPSession(p);
await act('muster:new'); await p.focus('[data-field="name"]'); await p.keyboard.press('Meta+a');
await cdp.send('Input.imeSetComposition', { text: 'long', selectionStart: 4, selectionEnd: 4 }); await p.waitForTimeout(400);
await cdp.send('Input.imeSetComposition', { text: '龙骑', selectionStart: 2, selectionEnd: 2 }); await p.waitForTimeout(200);
await cdp.send('Input.insertText', { text: '龙骑' }); await p.waitForTimeout(300);
ok('a Chinese name can be typed', (await p.inputValue('[data-field="name"]')) === '龙骑' && (await p.evaluate(() => JSON.parse(localStorage.getItem('immortal.designs.v2')).at(-1).name)) === '龙骑', await p.inputValue('[data-field="name"]'));
await act('close');

// An ordinary battle: town, orders, news and the end.
await act('region:mid'); await act('march'); await p.waitForFunction(() => document.querySelector('.clock')?.textContent, null, { timeout: 30000 });
await p.keyboard.press('h'); await p.waitForTimeout(300); await look('build'); await act('tab:muster'); await look('muster');
await act('recruit:0'); await look('mustering');
await p.keyboard.press('b'); await look('battle-designer');
// While typing in a battle the screen is drawn eight times a second.
await p.focus('[data-field="name"]'); await p.keyboard.press('Meta+a');
await cdp.send('Input.imeSetComposition', { text: 'tie', selectionStart: 3, selectionEnd: 3 }); await p.waitForTimeout(700);
await cdp.send('Input.insertText', { text: '铁壁' }); await p.waitForTimeout(400);
ok('and during a battle', (await p.inputValue('[data-field="name"]')) === '铁壁', await p.inputValue('[data-field="name"]'));
await act('close'); await p.keyboard.press('Escape'); await p.keyboard.press('g'); await p.waitForTimeout(300); await look('orders');
if (!process.env.BASE) {
  await p.evaluate(() => { const w = window.__game.world; for (const t of w.settlements) if (t.owner === 1) t.owner = 0; window.__game.setSpeed(1); });
  await p.waitForSelector('.banner-end', { timeout: 15000 }); await look('won');
  await act('leave'); await p.waitForSelector('.wm-story'); await look('story-first'); await act('page'); await act('page'); await look('story');
}
ok('no errors', errors.length === 0, errors.join('\n'));
await b.close();
