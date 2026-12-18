import './theme.css';
import { createRenderer } from './renderer';
import { Game } from '../game/game';
import { Hud } from '../ui/hud';
import { createWorld, spawnCompany, refreshSupply, refreshVision, addSettlement } from '../sim/world';
import type { PlayerId, SoldierType } from '../sim/types';

const params = new URLSearchParams(location.search);
const scene = params.get('scene') ?? 'battle';
const r = createRenderer(),
  game = new Game(r, 7, 'normal'),
  v = game.view;
const w = Object.assign(game.world, createWorld(Number(params.get('seed')) || 7));
const home = w.settlements[0];
v.revealAll = true;
v.camera = { x: 48, y: 32, zoom: 34 };
function army(owner: PlayerId, x: number, y: number, front: SoldierType) {
  const c = spawnCompany(w, {
    owner,
    x,
    y,
    kind: 'army',
    facing: owner ? Math.PI : 0,
    design: {
      front,
      name: front === 'lancer' ? 'Riders' : 'Guard',
      support: ['archer', owner ? 'mage' : 'priest'],
    },
  });
  c.supplied = true;
  return c;
}
if (scene === 'battle') {
  w.companies = [];
  w.settlements = [];
  w.sites = [];
  v.camera.zoom = 48;
  // Stage the engagement on the west bank, with a passable clearing for the horses.
  v.camera.x = 35;
  for (let row = 24; row <= 40; row++)
    for (let col = 24; col < 46; col++) {
      const i = row * w.map.w + col;
      if (
        Math.hypot((col - 35) * 0.72, row - 32) < 6.5 + w.map.variant[i] / 215 ||
        (col >= 25 && col <= 29 && row >= 34 && row <= 39) ||
        (col >= 39 && col <= 44 && row >= 25 && row <= 29)
      )
        w.map.terrain[i] = Math.abs(row - 32 - Math.sin(col / 3) * 1.5) < 0.58 ? 5 : 0;
    }
  for (let row = -1; row <= 1; row++) {
    const y = 32 + row * 4.7;
    const a = army(0, 33.9, y, ['spearman', 'shieldbearer', 'footman'][row + 1] as SoldierType);
    const b = army(1, 36.05, y + 0.3, 'footman');
    a.state = b.state = 'fighting';
    a.morale = 79;
    b.morale = row === 1 ? 23 : 56;
    for (const s of b.soldiers) s.hp *= 0.59;
    if (row === 0) game.selected.add(a.id);
    for (const s of [...a.soldiers, ...b.soldiers]) s.anim = 'attack';
  }
  const riders = army(0, 28.2, 31.7, 'lancer');
  for (const s of riders.soldiers) s.hp *= 0.7;
  riders.path = [
    { x: 29, y: 29 },
    { x: 31.5, y: 26 },
  ];
  game.selected.add(riders.id);
  army(1, 41, 33, 'spearman').state = 'routing';
  army(0, 27.8, 36.2, 'footman').supplied = false;
  army(1, 42, 27, 'shieldbearer');
} else if (scene === 'settlements') {
  w.companies = [];
  w.settlements = [];
  w.sites = [];
  v.camera = { x: 23, y: 32, zoom: 44 };
  for (let y = 26; y <= 37; y++)
    for (let x = 13; x < 34; x++) if (w.map.terrain[y * w.map.w + x] !== 5) w.map.terrain[y * w.map.w + x] = 0;
  for (const [i, x] of [15.5, 22.5, 30.5].entries()) {
    const s = addSettlement(w, i as PlayerId, x, 30.5, (i + 1) as 1 | 2 | 3);
    if (i === 0) s.upgrade = 0.47;
    if (i === 1) {
      s.hp *= 0.35;
      s.buildings.push({ type: 'walls', progress: 1 });
    }
  }
  w.companies = [];
  (['wood', 'gold', 'stone', 'iron', 'mana'] as const).forEach((kind, i) =>
    w.sites.push({
      x: 14.5 + i * 4.2,
      y: 35.5,
      kind,
      owner: 2,
      claim: i === 2 ? 0.65 : 0,
      claimant: 0,
      id: w.nextId++,
    }),
  );
} else if (scene === 'terrain') {
  w.companies = [];
  w.settlements = [];
  w.sites = [];
  v.camera.zoom = 26;
} else if (scene === 'stress') {
  w.companies = [];
  for (let i = 0; i < 40; i++) army((i % 2) as PlayerId, 30 + (i % 8) * 5, 22 + Math.floor(i / 8) * 5, 'spearman');
} else {
  v.camera = { x: home.x + 4, y: home.y, zoom: 42 };
  v.revealAll = false;
  home.level = 2;
  const a = army(0, home.x + 4, home.y + 4, 'lancer'),
    b = army(0, home.x + 3.5, home.y - 4, 'spearman');
  game.selectCompanies([a.id, b.id]);
  w.companies.filter((c) => c.owner === 0).forEach((c) => (c.supplied = true));
  w.players[0].companyCap = 6;
  w.players[0].companyCount = 3;
  Object.assign(w.players[0].production, { wood: 6, stone: 4, iron: 4, mana: 2 });
  Object.assign(w.players[0].net, { gold: 76, wood: 4, stone: 4, iron: 2, mana: -1 });
  if (params.has('town')) game.selectSettlement(home.id);
}
if (scene !== 'battle') refreshSupply(w);
refreshVision(w);
if (params.has('zoom')) v.camera.zoom = Number(params.get('zoom'));
async function run() {
  await r.init(document.querySelector('#viewport')!, w);
  const hud = scene === 'hud' ? new Hud(game, document.querySelector('#hud')!, { menu() {}, restart() {}, another() {}, difficulty() {}, load() {}, save: () => "", battle: null, test: null, earned: () => 'Not available yet' }) : null;
  if (params.has('designer')) hud?.toggleDesigner();
  function resize() {
    v.width = innerWidth;
    v.height = innerHeight;
    r.resize(v.width, v.height);
  }
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now(),
    elapsed = 0,
    frames = 0;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    elapsed += dt;
    frames++;
    if (elapsed >= 1) {
      document.title = scene + ' · ' + Math.round(frames / elapsed) + ' fps';
      elapsed = frames = 0;
    }
    if (scene === 'battle' && Math.floor(now / 500) !== Math.floor(w.tick / 10)) {
      w.tick = Math.floor(now / 500) * 10;
      w.events = [-1, 0, 1].flatMap((row): typeof w.events => [
        {
          type: 'projectile',
          kind: row ? 'arrow' : 'ember',
          x: 37.05,
          y: 32.8 + row * 4.7,
          tx: 34.45,
          ty: 32 + row * 4.7,
          ticks: 13,
        },
        { type: 'hit', x: 35.4, y: 32.2 + row * 4.7, soldierId: 0, heavy: true, delay: 0 },
      ]);
      for (const c of w.companies)
        for (const s of c.soldiers) if (s.anim === 'attack') s.attackTick = w.tick - (s.id % 7);
      r.onTick(w, v);
    }
    if (scene === 'battle') w.tick = Math.floor(now / 50);
    r.render(w, v, 1, dt);
    hud?.update(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
run().catch((err) => {
  document.body.textContent = String(err);
  console.error(err);
});
