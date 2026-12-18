import { describe, expect, it } from 'vitest';
import { FORMATIONS, FRONT_TYPES, SUPPORT_TYPES, UNITS, eliteFor, formationFor, mounted, rideAs } from '../src/sim/data';
import { packLevel, readLevel, renamed } from '../src/sim/level';
import { applyCommand } from '../src/sim/commands';
import { refreshEconomy } from '../src/sim/economy';
import { step } from '../src/sim/step';
import type { CompanyDesign, SoldierType, World } from '../src/sim/types';
import { addSettlement, createWorld, refreshSupply, refreshVision, spawnCompany, spawnTroops, unseen } from '../src/sim/world';
import { blankLevel } from '../src/sim/leveltools';

const design = (front: SoldierType, a: SoldierType | null = null, b: SoldierType | null = null): CompanyDesign => ({ name: front, front, support: [a, b] });
const field = () => {
  const w = createWorld(1);
  w.map.terrain.fill(0); w.map.blocked.fill(0);
  w.companies = []; w.settlements = []; w.sites = [];
  refreshSupply(w);
  return w;
};
/** Two companies face to face, fought until one side has nobody standing its ground. Who won, and the soldiers it kept. */
function duel(a: CompanyDesign, b: CompanyDesign): { winner: 0 | 1 | null; seconds: number } {
  const w = field(), put = (owner: 0 | 1, d: CompanyDesign, x: number) => spawnCompany(w, { owner, kind: 'army', design: d, x, y: 30, facing: owner ? Math.PI : 0 });
  const A = put(0, a, 40), B = put(1, b, 47);
  refreshVision(w);
  for (const c of [A, B]) applyCommand(w, c.owner, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 43.5, y: 30 } });
  const up = (c: typeof A) => c.soldiers.length > 0 && c.state !== 'routing';
  let t = 0;
  for (; t < 20 * 180 && up(A) && up(B); t++) step(w);
  return { winner: up(A) === up(B) ? null : up(A) ? 0 : 1, seconds: t / 20 };
}

describe('elites', () => {
  const pairs = [...FRONT_TYPES, ...SUPPORT_TYPES].filter((t) => !UNITS[t].eliteOf).map((t) => [t, eliteFor(t)!] as const);
  it('every soldier has one, in the same slot, from the same building, for more gold and the same upkeep', () => {
    expect(pairs).toHaveLength(8);
    for (const [base, best] of pairs) {
      const u = UNITS[base], e = UNITS[best];
      expect([e.role, e.cls, e.requires, e.upkeep, e.bonus, e.stealth], best).toEqual([u.role, u.cls, u.requires, u.upkeep, u.bonus, u.stealth]);
      expect(e.cost, best).toBeGreaterThan(u.cost);
      expect(e.hp * (e.heals ?? e.atk), best).toBeGreaterThan(u.hp * (u.heals ?? u.atk));
    }
  });
  it('beats its base form company for company, but costs more than the extra is worth', () => {
    for (const [base, best] of pairs.slice(0, 4)) {
      expect(duel(design(best, 'archer', 'archer'), design(base, 'archer', 'archer')).winner, best).toBe(0);
      const worth = (t: SoldierType) => Math.sqrt(UNITS[t].hp * UNITS[t].atk) / UNITS[t].cost;
      expect(worth(best), best).toBeLessThan(worth(base));
    }
  });
});

describe('elite gifts', () => {
  it('Vanguards have twice the health of Footmen, Ironguard 60% more than Shieldbearers, the rest 30% more', () => {
    expect(UNITS.vanguard.hp).toBe(UNITS.footman.hp * 2);
    expect(UNITS.ironguard.hp).toBe(Math.round(UNITS.shieldbearer.hp * 1.6));
    for (const t of ['halberdier', 'knight', 'sentinel', 'embermage', 'archbishop', 'nightblade'] as const) expect(UNITS[t].hp, t).toBe(Math.round(UNITS[UNITS[t].eliteOf!].hp * 1.3));
  });

  it('Halberdiers strike over the shoulders of the front rank', () => {
    const w = field();
    const A = spawnCompany(w, { owner: 0, kind: 'army', design: design('halberdier'), x: 40, y: 30, facing: 0 });
    const B = spawnCompany(w, { owner: 1, kind: 'army', design: design('footman'), x: 47, y: 30, facing: Math.PI });
    refreshVision(w);
    for (const c of [A, B]) applyCommand(w, c.owner, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 43.5, y: 30 } });
    let far = 0;
    for (let t = 0; t < 20 * 40 && A.soldiers.length && B.soldiers.length; t++) {
      step(w);
      for (const s of A.soldiers) {
        const foe = B.soldiers.find((q) => q.id === s.targetId);
        if (s.type === 'halberdier' && s.attackTick === w.tick && foe && Math.hypot(foe.x - s.x, foe.y - s.y) > 1.5) far++;
      }
    }
    expect(far).toBeGreaterThan(0);
    expect(UNITS.halberdier.range).toBeLessThanOrEqual(2); // still hand to hand: no arrows
  });

  it('Knights lose nothing to a formation, keep what it gives in a fight, and ride at their own pace', () => {
    for (const f of Object.keys(FORMATIONS) as (keyof typeof FORMATIONS)[]) {
      const k = formationFor(f, 'knight'), d = FORMATIONS[f];
      expect([k.speed, k.atk, k.armor], f).toEqual([1, Math.max(1, d.atk), Math.max(0, d.armor)]);
      expect(formationFor(f, 'lancer'), f).toEqual(d);
      expect(formationFor(f, 'captain'), f).toEqual(d);
    }
    // Each soldier keeps its own pace, and a company marches as fast as its slowest.
    const ride = (d: CompanyDesign, formation: keyof typeof FORMATIONS) => {
      const w = field(), c = spawnCompany(w, { owner: 0, kind: 'army', design: d, x: 10.5, y: 30.5 });
      c.formation = formation;
      applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 60.5, y: 30.5 } });
      for (let t = 0; t < 20 * 5; t++) step(w);
      return c.x - 10.5;
    };
    // All riders: the captain rides too, as a Knight, so no formation changes their pace.
    expect(mounted(design('knight'))).toBe(true);
    expect(ride(design('knight'), 'shield')).toBeCloseTo(ride(design('knight'), 'line'), 5);
    expect(ride(design('knight'), 'column')).toBeCloseTo(ride(design('knight'), 'line'), 5);
    // With archers on foot, the captain walks, and the formation slows the archers and him.
    expect(mounted(design('knight', 'archer'))).toBe(false);
    expect(ride(design('knight', 'archer'), 'shield') / ride(design('knight', 'archer'), 'line')).toBeCloseTo(FORMATIONS.shield.speed, 1);
    // Lancers have a riding captain too, but feel the formation as Lancers do.
    expect(rideAs({ kind: 'army', design: design('lancer', 'knight') }, 'captain')).toBe('lancer');
    expect(ride(design('lancer'), 'line')).toBeGreaterThan(ride(design('footman'), 'line'));
  });
});

describe('the assassin', () => {
  const meet = () => {
    const w = field(), mine = spawnCompany(w, { owner: 0, kind: 'army', design: design('footman', 'assassin'), x: 40, y: 30 });
    const theirs = spawnCompany(w, { owner: 1, kind: 'army', design: design('shieldbearer', 'mage', 'archer'), x: 44.5, y: 30, facing: Math.PI });
    refreshVision(w);
    return { w, mine, theirs, killer: mine.soldiers.find((s) => s.type === 'assassin')! };
  };
  it('passes the front line and strikes the weakest first, seen by nobody until then', () => {
    const { w, mine, theirs, killer } = meet(), weakest = theirs.soldiers.find((s) => s.type === 'mage')!;
    let struck = -1;
    for (let i = 0; i < 400 && struck < 0; i++) {
      expect(unseen(w, mine, killer)).toBe(true);
      // Arrows and blades go to others.
      step(w);
      expect(theirs.soldiers.some((s) => s.targetId === killer.id) && killer.attackTick !== w.tick).toBe(false);
      if (killer.attackTick === w.tick) struck = killer.targetId!;
    }
    expect(struck).toBe(weakest.id);
    expect(killer.hp).toBe(killer.maxHp);
    expect(unseen(w, mine, killer)).toBe(false);
  });
  it('is attacked once it has struck, and can hide again if it stops', () => {
    const { w, mine, theirs, killer } = meet();
    let chased = false;
    for (let i = 0; i < 1200 && killer.hp > 0 && theirs.soldiers.length; i++) { step(w); chased ||= killer.hp < killer.maxHp; }
    expect(chased).toBe(true);
    killer.attackTick = w.tick - 100;
    if (mine.soldiers.some((s) => s.type !== 'assassin') && mine.state !== 'routing') expect(unseen(w, mine, killer)).toBe(true);
  });
  it('cannot hide without its company, so two of them always settle it', () => {
    const w = field(), put = (owner: 0 | 1, x: number) => {
      const c = spawnCompany(w, { owner, kind: 'army', design: design('footman', 'assassin'), x, y: 30 });
      c.soldiers = c.soldiers.filter((s) => s.type === 'assassin');
      return c;
    };
    const a = put(0, 40), b = put(1, 43);
    refreshVision(w);
    expect(unseen(w, a, a.soldiers[0])).toBe(false);
    for (let i = 0; i < 1200 && a.soldiers.length && b.soldiers.length && a.state !== 'routing' && b.state !== 'routing'; i++) step(w);
    expect([a, b].some((c) => !c.soldiers.length || c.state === 'routing')).toBe(true);
  });
  it('needs a Hideout', () => {
    const w = field(), s = addSettlement(w, 0, 40.5, 30.5, 3), d = design('footman', 'assassin');
    w.players[0].gold = 9999; refreshSupply(w); refreshEconomy(w);
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: s.id, design: d })).toMatch(/Needs a Hideout/);
    s.buildings.push({ type: 'hideout', progress: 1 });
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: s.id, design: d })).toBeNull();
  });
});

it('a troll is one enemy that a fresh company wears down', () => {
  const w: World = field(), c = spawnCompany(w, { owner: 0, kind: 'army', design: design('footman', 'archer', 'archer'), x: 40, y: 30 });
  const troll = spawnTroops(w, { owner: 2, front: 'troll', support: [null, null], size: 1, name: '', x: 44, y: 30 });
  refreshVision(w);
  expect([troll.kind, troll.name, troll.soldiers.length]).toEqual(['monster', 'Troll', 1]);
  for (let i = 0; i < 20 * 90 && troll.soldiers.length; i++) step(w);
  expect(troll.soldiers).toHaveLength(0);
  expect(c.soldiers.length).toBeGreaterThan(2);
});

it('things from before three soldiers changed their names are brought up to date', () => {
  const old = { companies: [{ design: { name: 'ironguard', front: 'ironguard', support: ['mender', null] }, soldiers: [{ type: 'embermage' }] }], locked: { units: ['mender', 'footman'] }, text: 'ironguard' };
  renamed(old);
  expect(old).toEqual({ companies: [{ design: { name: 'ironguard', front: 'shieldbearer', support: ['priest', null] }, soldiers: [{ type: 'mage' }] }], locked: { units: ['priest', 'footman'] }, text: 'ironguard' });
  const l = { ...blankLevel('t', 'Test', 64, 40), locked: [{ units: ['embermage'], buildings: [] }, { units: [], buildings: [] }] };
  const first = JSON.parse(packLevel(l as never)); first.version = 1;
  expect(readLevel(JSON.stringify(first)).locked[0].units).toEqual(['mage']);
  // Written today, the same word means the elite.
  expect(readLevel(packLevel(l as never)).locked[0].units).toEqual(['embermage']);
});
