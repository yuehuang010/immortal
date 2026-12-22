import { describe, expect, it } from 'vitest';
import { findPath, speedAt } from '../src/sim/path';
import { step } from '../src/sim/step';
import { Terrain, type CompanyDesign, type World } from '../src/sim/types';
import { FOREST_SIGHT, createWorld, isVisible, refreshSupply, refreshVision, spawnCompany } from '../src/sim/world';

const bows: CompanyDesign = { name: 'Bows', front: 'footman', support: ['archer', 'archer'] };
const rangers: CompanyDesign = { name: 'Rangers', front: 'footman', support: ['sentinel', 'archer'] };
/** Flat, empty battlefield with a block of forest from x 30 to 40. */
const woods = () => {
  const w = createWorld(1);
  w.map.terrain.fill(Terrain.Grass);
  w.companies = []; w.settlements = []; w.sites = [];
  for (let y = 10; y < 40; y++) for (let x = 30; x < 40; x++) w.map.terrain[y * w.map.w + x] = Terrain.Forest;
  refreshSupply(w);
  return w;
};
const seen = (w: World, x: number, y: number) => isVisible(w, 0, x, y);

describe('forest sight', () => {
  it('hides the forest from outside, all but its edge', () => {
    const w = woods();
    spawnCompany(w, { owner: 0, kind: 'army', design: bows, x: 27.5, y: 20.5 });
    refreshVision(w);
    expect(seen(w, 24.5, 20.5)).toBe(true); // open ground behind
    expect(seen(w, 28.5, 20.5)).toBe(true);
    expect(seen(w, 30.5, 20.5)).toBe(false); // first row of trees is two tiles off
    expect(seen(w, 33.5, 20.5)).toBe(false);
    // The near face of the trees is known: out of the black, under the grey. What lies behind it is not.
    expect(w.players[0].explored[20 * w.map.w + 30]).toBe(1);
    expect(w.players[0].explored[20 * w.map.w + 31]).toBe(1);
    expect(w.players[0].explored[20 * w.map.w + 32]).toBe(0);
  });

  it('hides what lies behind a forest', () => {
    const w = woods();
    // A strip of trees two tiles deep, with open ground beyond.
    w.map.terrain.fill(Terrain.Grass);
    for (let y = 15; y < 26; y++) for (let x = 30; x < 32; x++) w.map.terrain[y * w.map.w + x] = Terrain.Forest;
    const c = spawnCompany(w, { owner: 0, kind: 'army', design: bows, x: 27.5, y: 20.5 });
    refreshVision(w);
    expect(seen(w, 33.5, 20.5)).toBe(false); // behind the trees
    expect(w.players[0].explored[20 * w.map.w + 33]).toBe(0);
    expect(seen(w, 30.5, 13.5)).toBe(true); // past the end of the strip, in the open
    // A Sentinel sees through.
    c.soldiers.find((s) => s.type === 'archer')!.type = 'sentinel';
    refreshVision(w);
    expect(seen(w, 33.5, 20.5)).toBe(true);
  });

  it('shows the edge to anyone standing beside it', () => {
    const w = woods();
    spawnCompany(w, { owner: 0, kind: 'army', design: bows, x: 29.5, y: 20.5 });
    refreshVision(w);
    expect(seen(w, 30.5, 20.5)).toBe(true);
    expect(seen(w, 32.5, 20.5)).toBe(false);
  });

  it('lets those inside see only a little way', () => {
    const w = woods();
    spawnCompany(w, { owner: 0, kind: 'army', design: bows, x: 34.5, y: 20.5 });
    refreshVision(w);
    expect(seen(w, 34.5 + FOREST_SIGHT - 1, 20.5)).toBe(true);
    expect(seen(w, 34.5, 20.5 + FOREST_SIGHT + 1)).toBe(false);
    expect(seen(w, 42.5, 20.5)).toBe(false); // open ground beyond is out of sight too
  });

  it('lets a company with a Sentinel see into and through the trees', () => {
    const w = woods();
    spawnCompany(w, { owner: 0, kind: 'army', design: rangers, x: 27.5, y: 20.5 });
    refreshVision(w);
    expect(seen(w, 33.5, 20.5)).toBe(true);
    const inside = woods();
    spawnCompany(inside, { owner: 0, kind: 'army', design: rangers, x: 34.5, y: 20.5 });
    refreshVision(inside);
    expect(seen(inside, 34.5, 27.5)).toBe(true);
    expect(seen(inside, 41.5, 20.5)).toBe(true);
  });

  it('keeps an enemy in the trees out of a fight it cannot see, until it strikes', () => {
    const w = woods();
    // Within the three tiles they can see from among the trees.
    const mine = spawnCompany(w, { owner: 0, kind: 'army', design: bows, x: 28.5, y: 20.5 });
    const theirs = spawnCompany(w, { owner: 1, kind: 'army', design: bows, x: 31.5, y: 20.5 });
    refreshVision(w);
    expect(theirs.soldiers.some((s) => seen(w, s.x, s.y))).toBe(false);
    expect(isVisible(w, 1, mine.x, mine.y)).toBe(true);
    // Their archers shoot from the trees, and give themselves away.
    for (let i = 0; i < 20 * 8 && mine.state !== 'fighting'; i++) step(w);
    expect(theirs.state).toBe('fighting');
    expect(mine.state).toBe('fighting');
  });

  it('lets a company among the trees see whoever strikes it from the open', () => {
    const w = woods();
    const mine = spawnCompany(w, { owner: 0, kind: 'army', design: { name: 'Foot', front: 'footman', support: [null, null] }, x: 32.5, y: 20.5 });
    // A Sentinel shows them the way in, from further off than the trees let anyone see out.
    const theirs = spawnCompany(w, { owner: 1, kind: 'army', design: rangers, x: 28, y: 20.5 });
    refreshVision(w);
    expect(seen(w, theirs.x, theirs.y)).toBe(false);
    for (let i = 0; i < 20 * 6 && mine.state !== 'fighting'; i++) step(w);
    expect(mine.state).toBe('fighting');
  });

  it('lets soldiers who have gone in among the trees see the enemy in front of them', () => {
    const w = woods();
    const mine = spawnCompany(w, { owner: 0, kind: 'army', design: bows, x: 28.5, y: 20.5 });
    const theirs = spawnCompany(w, { owner: 1, kind: 'army', design: bows, x: 33.5, y: 20.5 });
    // The company's own place stays outside. Its front rank has followed the enemy in, and nobody has struck lately.
    mine.state = 'fighting';
    mine.soldiers.forEach((s, i) => { if (s.type === 'footman') { s.x = 31.5; s.y = 19 + i * 0.6; } });
    refreshVision(w);
    expect(theirs.soldiers.some((s) => seen(w, s.x, s.y))).toBe(true);
    // Two rows further in than the front rank can see is still hidden.
    expect(seen(w, 37.5, 20.5)).toBe(false);
  });
});

describe('forest and ford going', () => {
  it('halves speed in a forest and on a ford', () => {
    const w = woods();
    expect(speedAt(w.map, 34.5, 20.5)).toBe(0.5);
    w.map.terrain[20 * w.map.w + 20] = Terrain.Ford;
    expect(speedAt(w.map, 20.5, 20.5)).toBe(0.5);
  });

  it('goes round a forest when that is quicker', () => {
    const w = woods();
    // A short belt of trees, two tiles deep, across the way: walking round costs less than wading through.
    w.map.terrain.fill(Terrain.Grass);
    for (let y = 15; y < 26; y++) for (let x = 30; x < 32; x++) w.map.terrain[y * w.map.w + x] = Terrain.Forest;
    const path = findPath(w.map, { x: 25.5, y: 20.5 }, { x: 36.5, y: 20.5 })!;
    expect(path).not.toBeNull();
    const through = path.some((p, i) => {
      const a = i ? path[i - 1] : { x: 25.5, y: 20.5 };
      for (let k = 0; k <= 20; k++) if (w.map.terrain[Math.floor(a.y + ((p.y - a.y) * k) / 20) * w.map.w + Math.floor(a.x + ((p.x - a.x) * k) / 20)] === Terrain.Forest) return true;
      return false;
    });
    expect(through).toBe(true); // two tiles of trees still beat a long detour
    // A wide forest with a short way round: it goes round.
    for (let y = 15; y < 26; y++) for (let x = 28; x < 34; x++) w.map.terrain[y * w.map.w + x] = Terrain.Forest;
    const round = findPath(w.map, { x: 25.5, y: 24.5 }, { x: 36.5, y: 24.5 })!;
    expect(round.every((p) => w.map.terrain[Math.floor(p.y) * w.map.w + Math.floor(p.x)] !== Terrain.Forest)).toBe(true);
  });
});
