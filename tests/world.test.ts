import { describe, expect, it } from 'vitest';
import { BIOMES, SIZES, generateMap } from '../src/sim/mapgen';
import { findPath } from '../src/sim/path';
import { createWorld } from '../src/sim/world';
import { GOLD, RIVAL_GOLD, beatBefore, conclude, finished, held, inSight, locks, march, newCampaign, nextBeat, problems, refit, whyNotAttack, type Campaign } from '../src/world/campaign';
import { geography } from '../src/world/geography';
import { REALM } from '../src/world/realm';
import type { Realm } from '../src/world/types';

const win = (r: Realm, c: Campaign, id: string) => conclude(march(r, c, id).campaign, true);
const small = (over: Partial<Realm> = {}): Realm => ({
  id: 't', name: 'Test', beats: [],
  regions: (['a', 'b', 'c'] as const).map((id, i) => ({ id, name: id, x: 20 + i * 20, y: 30, owner: ([0, 2, 1] as const)[i], biome: 'vale', size: 'small', strength: 1, tribute: 30, seed: i })),
  links: [['a', 'b'], ['b', 'c']], ...over,
});

describe('the realm', () => {
  it('has no mistakes', () => expect(problems(REALM)).toEqual([]));

  it('shows only what is held and what lies beside it', () => {
    const r = small(), c = newCampaign(r, 'normal');
    expect([...inSight(r, c)].sort()).toEqual(['a', 'b']);
    expect([...inSight(r, win(r, c, 'b'))].sort()).toEqual(['a', 'b', 'c']);
    // Nothing that can be attacked is ever hidden.
    const real = newCampaign(REALM, 'normal');
    for (const q of REALM.regions) if (whyNotAttack(REALM, real, q.id) === null) expect(inSight(REALM, real).has(q.id)).toBe(true);
  });

  it('draws every region around its own town, and linked regions side by side', () => {
    const g = geography(REALM), touching = new Set<string>();
    for (let y = 0; y < g.h - 1; y++) for (let x = 0; x < g.w - 1; x++) {
      const a = g.cell[y * g.w + x];
      for (const b of [g.cell[y * g.w + x + 1], g.cell[(y + 1) * g.w + x]]) if (a >= 0 && b >= 0 && a !== b) touching.add(`${Math.min(a, b)}-${Math.max(a, b)}`);
    }
    REALM.regions.forEach((r, i) => expect(g.at(r.x, r.y), r.id).toBe(i));
    const at = (id: string) => REALM.regions.findIndex((r) => r.id === id);
    for (const [a, b] of REALM.links) expect(touching.has(`${Math.min(at(a), at(b))}-${Math.max(at(a), at(b))}`), `${a} to ${b}`).toBe(true);
  });

  it('names mistakes in plain words', () => {
    const r = small();
    expect(problems(r)).toEqual([]);
    expect(problems({ ...r, links: [['a', 'b']] })).toContain('Region "c" cannot be reached from the player\'s start');
    expect(problems({ ...r, links: [...r.links, ['a', 'zz']] })[0]).toContain('unknown region "zz"');
    expect(problems({ ...r, beats: [{ id: 'x', when: { at: 'won', region: 'q' }, pages: [], needs: ['f'] }] })).toHaveLength(3);
  });
});

describe('battlefields', () => {
  it('are fair, peaceful at the start and connected for every terrain and size', () => {
    for (const b of Object.keys(BIOMES) as (keyof typeof BIOMES)[]) for (const z of Object.keys(SIZES) as (keyof typeof SIZES)[]) for (let seed = 1; seed <= 12; seed++) {
      const m = generateMap(seed, b, z), { w, h, terrain } = m.map, at = `${b} ${z} ${seed}`;
      expect([w, h], at).toEqual([SIZES[z].w, SIZES[z].h]);
      for (let i = 0; i < w * h; i++) if (terrain[i] !== terrain[w * h - 1 - i]) expect.fail(`${at} is not symmetrical`);
      for (const p of [m.starts[1], ...m.villages, ...m.sites]) expect(findPath(m.map, m.starts[0], p), at).not.toBeNull();
      for (const p of [...m.villages, ...m.sites.filter((s) => s.guard)]) expect(Math.min(...m.starts.map((s) => Math.hypot(s.x - p.x, s.y - p.y))), at).toBeGreaterThanOrEqual(14);
    }
  });
  it('begin with the gold the region sets', () => {
    const { seed, setup } = march(REALM, win(REALM, newCampaign(REALM, 'normal'), 'home'), 'green'), w = createWorld(seed, setup);
    expect([w.players[0].gold, w.players[1].gold]).toEqual([GOLD, RIVAL_GOLD[0]]);
  });
});

describe('a campaign', () => {
  it('spreads from region to region until Crimson has none', () => {
    const r = small();
    let c = newCampaign(r, 'normal');
    expect(whyNotAttack(r, c, 'a')).toBe('You hold this region');
    expect(whyNotAttack(r, c, 'c')).toBe('Take a neighbouring region first');
    expect(() => march(r, c, 'c')).toThrow();
    c = conclude(march(r, c, 'b').campaign, false);
    expect([c.season, c.owners.b, c.battle]).toEqual([2, 2, null]);
    c = win(r, c, 'b');
    expect(march(r, c, 'c').setup.gold![0]).toBe(GOLD + 60);
    expect(finished(r, c)).toBe(false);
    c = win(r, c, 'c');
    expect(finished(r, c)).toBe(true);
    expect(conclude(c, true)).toBe(c);
  });

  it('can be finished on the real map', () => {
    let c = newCampaign(REALM, 'normal'), n = 0;
    while (!finished(REALM, c) && n++ < 50) c = win(REALM, c, REALM.regions.find((r) => whyNotAttack(REALM, c, r.id) === null)!.id);
    expect(finished(REALM, c)).toBe(true);
  });

  it('can open with a battle for the first region', () => {
    const r = small({ opening: 'b' }), c = newCampaign(r, 'normal');
    expect(problems(r)).toEqual(['A campaign with an opening battle must start with no region held']);
    r.regions[0].owner = 2;
    expect(problems(r)).toEqual([]);
    const d = newCampaign(r, 'normal');
    expect([...inSight(r, d)]).toEqual(['b']);
    expect(r.regions.map((q) => whyNotAttack(r, d, q.id) === null)).toEqual([false, true, false]);
    // Losing changes nothing; winning opens the rest. A save from before there was an opening carries on.
    expect(whyNotAttack(r, conclude(march(r, d, 'b').campaign, false), 'b')).toBeNull();
    expect(whyNotAttack(r, win(r, d, 'b'), 'c')).toBeNull();
    expect(whyNotAttack(r, c, 'b')).toBeNull();
  });

  it('follows the story as far as Midvale', () => {
    let c = newCampaign(REALM, 'normal');
    const open = () => REALM.regions.filter((r) => whyNotAttack(REALM, c, r.id) === null).map((r) => r.id);
    const told = () => { const out: string[] = []; for (;;) { const n = nextBeat(REALM, c); c = n.campaign; if (!n.beat) return out; out.push(n.beat.id); } };
    expect([told(), open(), locks(REALM, c).units.includes('footman')]).toEqual([[], ['home'], true]);
    c = win(REALM, c, 'home');
    expect([told(), open(), locks(REALM, c).units.includes('footman')]).toEqual([['two-roads'], ['green', 'fen'], false]);
    c = win(REALM, c, 'fen');
    expect([told(), open(), whyNotAttack(REALM, c, 'mid')]).toEqual([['fenwater-won'], ['green'], 'Harl will not march east with both flanks open']);
    c = win(REALM, c, 'green');
    expect([told(), open()]).toEqual([['greenhollow-won', 'facing-east'], ['mid', 'brow', 'reeds']]);
  });

  it('tells each beat once, in order, and flags open regions', () => {
    const page = [{ text: 'x' }];
    const r = small({ beats: [
      { id: 'end', when: { at: 'finished' }, pages: page }, { id: 'anyloss', when: { at: 'lost' }, pages: page },
      { id: 'second', when: { at: 'begin' }, needs: ['one'], pages: page }, { id: 'first', when: { at: 'begin' }, pages: page, sets: ['one'] },
      { id: 'omen', when: { at: 'before', region: 'b' }, pages: page }, { id: 'key', when: { at: 'won', region: 'b' }, pages: page, sets: ['key'] },
    ] });
    r.regions[2].needs = ['key'];
    r.regions[2].closed = 'The pass is snowed in';
    expect(problems(r)).toEqual([]);
    const tell = (c: Campaign) => { const told: string[] = []; for (;;) { const n = nextBeat(r, c); c = n.campaign; if (!n.beat) return { c, told }; told.push(n.beat.id); } };
    let { c, told } = tell(newCampaign(r, 'easy'));
    expect(told).toEqual(['first', 'second']);
    expect(beatBefore(r, c, 'b').beat?.id).toBe('omen');
    c = beatBefore(r, c, 'b').campaign;
    expect(beatBefore(r, c, 'b').beat).toBeNull();
    ({ c, told } = tell(conclude(march(r, c, 'b').campaign, false)));
    expect(told).toEqual(['anyloss']);
    const won = win(r, c, 'b');
    expect(whyNotAttack(r, won, 'c')).toBe('The pass is snowed in');
    ({ c, told } = tell(won));
    expect(told).toEqual(['key']);
    expect(whyNotAttack(r, c, 'c')).toBeNull();
    expect(tell(win(r, c, 'c')).told).toEqual(['end']);
  });

  it('fits old saves to a changed map', () => {
    const r = small(), c = win(r, newCampaign(r, 'normal'), 'b');
    r.regions[0].id = 'renamed';
    expect(refit(r, c).owners).toEqual({ renamed: 0, b: 0, c: 1 });
    expect(held(r, refit(r, c))).toHaveLength(2);
  });
});

it('keeps the order of the story: the Crossing comes before Saltmarsh and Eastmarch, and both before the Crimson Seat', () => {
  const c = newCampaign(REALM, 'normal'), hold = (...ids: string[]) => ids.forEach((id) => (c.owners[id] = 0));
  hold('home', 'green', 'fen', 'mid', 'brow', 'reeds', 'old');
  expect(whyNotAttack(REALM, c, 'cross')).toBeNull();
  for (const id of ['salt', 'east']) expect(whyNotAttack(REALM, c, id)).not.toBeNull();
  hold('cross');
  for (const id of ['salt', 'east']) expect(whyNotAttack(REALM, c, id)).toBeNull();
  hold('east');
  expect(whyNotAttack(REALM, c, 'seat')).toBe('Win Saltmarsh and Eastmarch first');
  hold('salt');
  expect(whyNotAttack(REALM, c, 'seat')).toBeNull();
});
