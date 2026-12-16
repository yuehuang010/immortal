// Motion study: every unit fighting or resting under the real rules, advanced by hand so it can be filmed frame by frame.
// motion.html?scene=ways&types=footman,lancer shows each of them striking eight ways, right first, then round by way of down the screen.
// motion.html?scene=attack | idle | walk, and &set=new for the elites, assassins and the troll. Plays by itself; add &manual for scripts, which call window.__motion.advance(seconds).
import '../render/theme.css';
import { createRenderer } from '../render/renderer';
import { Game } from './game';
import { createWorld, refreshVision, spawnCompany } from '../sim/world';
import { step } from '../sim/step';
import { UNITS } from '../sim/data';
import type { PlayerId, SoldierType } from '../sim/types';

const q = new URLSearchParams(location.search), scene = q.get('scene') ?? 'attack';
const TYPES: SoldierType[] = ['captain', 'footman', 'spearman', 'shieldbearer', 'lancer', 'archer', 'mage', 'priest', 'militia', 'wolf', 'brigand', 'ogre',
  'vanguard', 'halberdier', 'ironguard', 'knight', 'sentinel', 'embermage', 'archbishop', 'assassin', 'nightblade', 'troll', 'settler', 'engineer'];
const renderer = createRenderer(), game = new Game(renderer, 7, 'normal'), v = game.view;
const w = Object.assign(game.world, createWorld(7));
w.companies = []; w.settlements = []; w.sites = [];
w.map.terrain.fill(0);
w.map.blocked.fill(0);
v.revealAll = true;
v.camera = { x: 48, y: 32, zoom: Number(q.get('zoom')) || 56 };
const solo = (type: SoldierType, owner: PlayerId, x: number, y: number) => {
  const c = spawnCompany(w, { owner, kind: 'army', x, y, facing: owner ? Math.PI : 0, design: { name: type, front: 'footman', support: ['archer', 'archer'] } });
  c.soldiers.splice(1);
  c.rosterSize = 1;
  Object.assign(c.soldiers[0], { type, x, y, px: x, py: y, hp: 1e6, maxHp: 1e6 });
  return c;
};
const ways = scene === 'ways' ? (q.get('types') ?? 'footman').split(',') as SoldierType[] : [];
const lanes = ways.length ? ways.flatMap((type, r) => Array.from({ length: 8 }, (_, i) => {
  const x = 48 + (i - 3.5) * 3, y = 32 + (r - (ways.length - 1) / 2) * 3.6;
  return { type, x, y, c: solo(type, 0, x, y) };
})) : (q.get('set') === 'new' ? TYPES.slice(12) : TYPES.slice(0, 12)).map((type, i) => {
  const x = 48 + ((i % 4) - 1.5) * 6, y = 32 + (Math.floor(i / 4) - 1) * 5;
  const c = solo(type, 0, x - 1, y);
  if (scene === 'walk') { c.path = [{ x: x + 2.5, y }]; c.state = 'marching'; c.order = { type: 'march', x: x + 2.5, y }; }
  return { type, x, y, c };
});
if (scene === 'attack') for (const l of lanes) {
  const ranged = UNITS[l.type].range > 2;
  if (UNITS[l.type].heals) { const hurt = solo('footman', 0, l.x + 0.6, l.y); hurt.soldiers[0].hp = 1e5; solo('footman', 1, l.x + 1.5, l.y); continue; }
  solo(l.type === 'ogre' || l.type === 'troll' ? 'shieldbearer' : 'footman', 1, l.x + (ranged ? 1.6 : 0.2), l.y);
}
if (scene === 'ways') lanes.forEach((l, i) => {
  const a = (i % 8) * Math.PI / 4, away = UNITS[l.type].range > 2 ? 1.5 : 0.95, healer = UNITS[l.type].heals;
  if (healer) solo('footman', 0, l.x + Math.cos(a) * away, l.y + Math.sin(a) * away).soldiers[0].hp = 1e5;
  solo('footman', 1, l.x + Math.cos(a) * (away + (healer ? 0.8 : 0)), l.y + Math.sin(a) * (away + (healer ? 0.8 : 0)));
});
let acc = 0;
function advance(dt: number): void {
  acc += dt * 20;
  while (acc >= 1) {
    acc--;
    // Nobody routs or drifts away in the studio.
    for (const c of w.companies) c.morale = 100;
    refreshVision(w);
    step(w);
    renderer.onTick(w, v);
  }
  renderer.render(w, v, acc, dt);
}
async function run() {
  await renderer.init(document.querySelector('#viewport')!, w);
  const resize = () => { v.width = innerWidth; v.height = innerHeight; renderer.resize(v.width, v.height); };
  resize(); addEventListener('resize', resize);
  advance(0.05);
  /** Takes a soldier off the field and lets them fall, as in battle. */
  const kill = (l: (typeof lanes)[number]) => {
    const s = l.c.soldiers[0];
    w.companies = w.companies.filter((c) => c !== l.c);
    renderer.onTick({ ...w, events: [{ type: 'death', x: s.x, y: s.y, owner: 0, soldier: s.type, facing: s.facing, delay: 0 }] }, v);
  };
  Object.assign(window, { __motion: { advance, kill, lanes, world: w, view: v } });
  if (q.has('manual')) return;
  const speed = Number(q.get('speed')) || 1;
  let last = performance.now();
  const frame = (now: number) => { advance(Math.min(0.1, (now - last) / 1000) * speed); last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
void run();
