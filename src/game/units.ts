// The Immortal wiki: an article for every soldier, with its numbers, gifts and weaknesses, and the soldier itself resting, walking, fighting
// and falling under the real rules; and pages on combat, formations and terrain. The words come from src/wiki/articles.ts, which reads
// only the facts drawn from the game (src/wiki/facts.json); this file is the page and the live stage, which runs the real simulation.
// Articles are addressed by hash: units.html#knight.
// &owner=1 in the query shows Crimson; &manual stops the clock, for scripts, which call window.__units.advance(seconds).
import '../render/theme.css';
import './units.css';
import { createRenderer } from '../render/renderer';
import { icon } from '../render/icons';
import type { ViewState } from '../render/contract';
import { createWorld, refreshVision, spawnCompany } from '../sim/world';
import { step } from '../sim/step';
import { UNITS, strikeReach } from '../sim/data';
import type { Company, PlayerId, SoldierType } from '../sim/types';
import { ALL, GROUPS } from '../wiki/groups';
import { COLS, PAGES, combatPage, formationsPage, label, soldierArticle, soldiersPage, terrainPage, type Page } from '../wiki/articles';

const q = new URLSearchParams(location.search);
let type: SoldierType = 'footman';
let owner: PlayerId = q.get('owner') === '1' ? 1 : 0;
let speed = 1;

const renderer = createRenderer();
const w = createWorld(7);
w.companies = []; w.settlements = []; w.sites = [];
w.map.terrain.fill(0);
w.map.blocked.fill(0);
const view: ViewState = {
  viewer: 0, camera: { x: 48, y: 31.6, zoom: 64 }, width: 800, height: 600, selectedCompanies: new Set(), selectedSettlement: null, hoverCompany: null, hoverSettlement: null,
  dragBox: null, placement: null, aim: null, pointOut: null, showSupply: false, revealAll: true, plain: true,
};

// ---------- The stage: resting, walking and falling along the top, and fighting every way below, in two rows of four.
// The top row stands out of reach of the sparring partners below, or they would come for it.

const STATIONS = [
  { name: 'Resting', x: 43, y: 24 },
  { name: 'Walking', x: 48, y: 24 },
  { name: 'Falling', x: 53, y: 24 },
] as const;
const WAYS = Array.from({ length: 8 }, (_, i) => ({ x: 48 + ((i % 4) - 1.5) * 3.6, y: i < 4 ? 31.5 : 38, a: (i * Math.PI) / 4 }));
/** Where each fighter and sparring partner stands. They are put back there every tick, so the rows keep their shape. */
const posts = new Map<Company, { x: number; y: number }>();

/** One soldier alone in a company of its own, who cannot die unless told to. */
function solo(t: SoldierType, side: PlayerId, x: number, y: number, facing = side ? Math.PI : 0): Company {
  const c = spawnCompany(w, { owner: side, kind: 'army', x, y, facing, design: { name: t, front: 'footman', support: ['archer', 'archer'] } });
  c.soldiers.splice(1);
  c.rosterSize = 1;
  Object.assign(c.soldiers[0], { type: t, x, y, px: x, py: y, facing, hp: 1e6, maxHp: 1e6 });
  return c;
}
/** Stands for good at x, y. */
function posted(t: SoldierType, side: PlayerId, x: number, y: number, facing?: number): Company {
  const c = solo(t, side, x, y, facing);
  posts.set(c, { x, y });
  return c;
}
/** Something for `t` to strike at, or to mend, from `x, y` in the direction `a`: within reach, so nobody needs to step. */
function sparring(t: SoldierType, side: PlayerId, x: number, y: number, a: number): void {
  const u = UNITS[t], foe = (side ? 0 : 1) as PlayerId, big = t === 'ogre' || t === 'troll' ? 'shieldbearer' : 'footman';
  const away = u.heals ? 1.2 : Math.min(strikeReach(t, big).stand, 1.6);
  const at = (d: number) => [x + Math.cos(a) * d, y + Math.sin(a) * d] as const;
  if (u.heals) {
    posted('footman', side, ...at(away), a).soldiers[0].hp = 1e5;
    posted('footman', foe, ...at(away + strikeReach('footman', 'footman').stand), a + Math.PI);
    return;
  }
  posted(big, foe, ...at(away), a + Math.PI);
}

let walker: Company | null = null, faller: Company | null = null, fallAt = 0;
function setStage(): void {
  w.companies = [];
  posts.clear();
  w.tick = 0;
  solo(type, owner, STATIONS[0].x, STATIONS[0].y);
  walker = solo(type, owner, STATIONS[1].x - 1.5, STATIONS[1].y);
  faller = solo(type, owner, STATIONS[2].x, STATIONS[2].y);
  fallAt = 1.2;
  for (const { x, y, a } of WAYS) {
    posted(type, owner, x, y, a);
    sparring(type, owner, x, y, a);
  }
  refreshVision(w);
}

/** To and fro, for ever. */
function pace(): void {
  if (!walker || walker.path.length) return;
  const st = STATIONS[1], to = { x: walker.x < st.x ? st.x + 1.5 : st.x - 1.5, y: st.y };
  walker.path = [to];
  walker.state = 'marching';
  walker.order = { type: 'march', ...to };
}

let seconds = 0;
/** Falls, lies a while, then stands up again to fall once more. */
function fall(): void {
  if (faller && seconds >= fallAt) {
    const s = faller.soldiers[0];
    w.companies = w.companies.filter((c) => c !== faller);
    renderer.onTick({ ...w, events: [{ type: 'death', x: s.x, y: s.y, owner: faller.owner, soldier: s.type, facing: s.facing, delay: 0 }] }, view);
    faller = null;
    fallAt = seconds + 2.6;
  } else if (!faller && seconds >= fallAt) {
    faller = solo(type, owner, STATIONS[2].x, STATIONS[2].y);
    fallAt = seconds + 1.4;
  }
}

let acc = 0;
function advance(dt: number): void {
  acc += dt * 20;
  seconds += dt;
  while (acc >= 1) {
    acc--;
    for (const c of w.companies) c.morale = 100;
    pace();
    fall();
    step(w);
    for (const [c, p] of posts) for (const s of c.soldiers) { s.x = s.px = p.x; s.y = s.py = p.y; c.x = c.px = p.x; c.y = c.py = p.y; c.path = []; }
    renderer.onTick(w, view);
  }
  renderer.render(w, view, acc, dt);
}


// ---------- Articles.

// ---------- The page.

const contents = document.querySelector<HTMLElement>('#contents')!, article = document.querySelector<HTMLElement>('#article')!;
const figure = document.querySelector<HTMLElement>('#figure')!, stageEl = document.querySelector<HTMLElement>('#viewport')!;
const captions = document.querySelector<HTMLElement>('#captions')!, controls = document.querySelector<HTMLElement>('#controls')!;

contents.innerHTML = `<a class="home" href="#soldiers">Immortal wiki</a>
  <h2>Pages</h2><ul>${(Object.keys(PAGES) as Page[]).map((p) => `<li><a href="#${p}" data-page="${p}">${PAGES[p]}</a></li>`).join('')}</ul>
  ${GROUPS.map(([name, types]) => `<h2>${name}</h2><ul>${types.map((t) => `<li><a href="#${t}" data-page="${t}">${icon(t)}<span>${label(t)}</span></a></li>`).join('')}</ul>`).join('')}`;
controls.innerHTML = `
  <div role="group" aria-label="Side"><button data-owner="0">Azure</button><button data-owner="1">Crimson</button></div>
  <div role="group" aria-label="Speed"><button data-speed="1">Full speed</button><button data-speed="0.5">Half</button><button data-speed="0.2">Slow</button></div>`;

let current = '', sortBy = -1, sortDown = false;
function open(): void {
  const id = location.hash.slice(1) || 'soldiers', soldier = (ALL as string[]).includes(id);
  current = soldier || id in PAGES ? id : 'soldiers';
  figure.remove();
  if (soldier) {
    type = id as SoldierType;
    article.innerHTML = soldierArticle(type);
    article.querySelector('#slot')!.replaceWith(figure);
    setStage();
    resize();
  } else {
    article.innerHTML = { soldiers: () => soldiersPage(sortBy, sortDown), combat: combatPage, formations: formationsPage, terrain: terrainPage }[current as Page]();
  }
  document.title = `${soldier ? label(type) : PAGES[current as Page]} · Immortal wiki`;
  for (const a of contents.querySelectorAll<HTMLElement>('[data-page]')) a.toggleAttribute('aria-current', a.dataset.page === current);
  marks();
}
function marks(): void {
  for (const b of controls.querySelectorAll<HTMLButtonElement>('[data-owner]')) b.setAttribute('aria-pressed', String(Number(b.dataset.owner) === owner));
  for (const b of controls.querySelectorAll<HTMLButtonElement>('[data-speed]')) b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed));
}
addEventListener('hashchange', () => { open(); article.scrollTop = 0; });

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-owner], [data-speed], [data-sort]');
  if (!el) return;
  if (el.dataset.owner) { owner = Number(el.dataset.owner) as PlayerId; setStage(); marks(); }
  else if (el.dataset.speed) { speed = Number(el.dataset.speed); marks(); }
  else if (el.dataset.sort) { const i = Number(el.dataset.sort); sortDown = sortBy === i ? !sortDown : typeof COLS[i].value(ALL[0]) === 'number'; sortBy = i; open(); }
});

function placeCaptions(): void {
  const { camera: c, width, height } = view, at = (x: number, y: number) => [(x - c.x) * c.zoom + width / 2, (y - c.y) * c.zoom + height / 2];
  captions.innerHTML = STATIONS.map((s) => { const [x, y] = at(s.x, s.y - 1.35); return `<span style="left:${x}px;top:${y}px">${s.name}</span>`; }).join('')
    + (() => { const [x, y] = at(48, WAYS[0].y - 2.1); return `<span style="left:${x}px;top:${y}px">Fighting, every way</span>`; })();
}
function resize(): void {
  if (!figure.isConnected) return;
  view.width = stageEl.clientWidth; view.height = stageEl.clientHeight;
  // Room for every station, whatever the size of the window.
  view.camera.zoom = Math.max(20, Math.min(70, view.width / 17, view.height / 19.5));
  renderer.resize(view.width, view.height);
  placeCaptions();
}

async function run(): Promise<void> {
  await renderer.init(stageEl, w);
  addEventListener('resize', resize);
  open();
  advance(0.05);
  Object.assign(window, { __units: { world: w, view, advance, open } });
  if (q.has('manual')) return;
  let last = performance.now();
  const frame = (now: number) => {
    // Nothing to draw while the article on screen has no animations.
    if (figure.isConnected) advance(Math.min(0.1, (now - last) / 1000) * speed);
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
void run();
