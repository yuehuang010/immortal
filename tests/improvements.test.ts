import { describe, expect, it } from 'vitest';
import { applyCommand, whyNotImprove, whyNotRecruit } from '../src/sim/commands';
import { BOONS, BUILDINGS, IMPROVEMENTS, IMPROVEMENTS_ORDER, IMPROVING, SALE_PRICE, SHORTFALL_PRICE, UNITS, elitesOf, improvementCost } from '../src/sim/data';
import { refreshEconomy } from '../src/sim/economy';
import { ALL, improvementLocked } from '../src/sim/locks';
import { step } from '../src/sim/step';
import { TICKS_PER_SECOND, type BuildingType, type Improvement, type SoldierType } from '../src/sim/types';
import { createWorld, spawnCompany } from '../src/sim/world';

const TYPES = Object.keys(BUILDINGS) as BuildingType[];
function town(...buildings: BuildingType[]) {
  const w = createWorld(7), s = w.settlements.find((q) => q.owner === 0)!;
  w.companies = []; w.sites = [];
  w.players[0].gold = 5000; s.level = 3;
  s.buildings = buildings.map((type) => ({ type, progress: 1 }));
  refreshEconomy(w);
  const improve = (i: number, to: Improvement) => applyCommand(w, 0, { type: 'improve', settlementId: s.id, index: i, to });
  const wait = (seconds: number) => { for (let i = 0; i < seconds * TICKS_PER_SECOND + 2; i++) step(w); };
  return { w, s, p: w.players[0], improve, wait };
}
const guard = (front: SoldierType) => ({ name: 'Guard', front, support: [null, null] as [null, null] });

describe('improving a building', () => {
  it('takes one of three paths, costs its price, takes its time, and cannot be changed', () => {
    const { p, s, improve, wait } = town('quarry'), before = p.gold;
    expect(improve(0, 'yield')).toBeNull();
    expect(before - p.gold).toBe(improvementCost('quarry', 'yield'));
    expect(p.production.stone).toBe(4);
    expect(improve(0, 'trade')).toBe('Already upgraded another way');
    wait(IMPROVING.yield.seconds);
    expect(s.buildings[0]).toEqual({ type: 'quarry', progress: 1, improved: 'yield' });
    expect(p.production.stone).toBe(8);
  });

  it('sells only what is spare, up to its limit, for less than buying costs', () => {
    const { w, s, p } = town('quarry');
    s.level = 1; s.buildings[0].improved = 'trade';
    refreshEconomy(w);
    expect([p.net.stone, p.production.gold]).toEqual([0, 50 + 4 * SALE_PRICE]);
    s.level = 3; // its upkeep now takes all the stone
    refreshEconomy(w);
    expect([p.net.stone, p.production.gold]).toEqual([0, 120]);
    s.buildings.push({ type: 'sawmill', progress: 1, improved: 'yield' });
    refreshEconomy(w);
    expect(p.net.wood, 'a stone merchant sells no wood').toBe(8);
    expect(SALE_PRICE).toBeLessThan(SHORTFALL_PRICE);
  });

  it('elites need their building improved, in the same town', () => {
    for (const b of TYPES) for (const e of elitesOf(b)) {
      if (UNITS[e].role !== 'front') continue;
      const { w, s } = town(b), design = guard(e);
      expect(whyNotRecruit(w, s, guard(UNITS[e].eliteOf!)), e).toBeNull();
      expect(whyNotRecruit(w, s, design), e).toBe(`Upgrade the ${BUILDINGS[b].label} to ${IMPROVEMENTS[b].elite.label} first`);
      s.buildings[0].improved = 'elite'; s.buildings[0].improving = 0.5;
      expect(whyNotRecruit(w, s, design), 'not before it is done').not.toBeNull();
      delete s.buildings[0].improving;
      expect(whyNotRecruit(w, s, design), e).toBeNull();
    }
    expect(TYPES.flatMap(elitesOf).sort()).toEqual(ALL.units.filter((t) => UNITS[t].eliteOf).sort());
  });

  it('the third path is locked until an elite of that building is unlocked; the others never are', () => {
    const elites = ALL.units.filter((t) => UNITS[t].eliteOf), locked = { units: elites, buildings: [] };
    for (const b of TYPES) expect(IMPROVEMENTS_ORDER.filter((i) => improvementLocked(locked, b, i)), b).toEqual(['elite']);
    const crossing = { units: elites.filter((t) => t !== 'vanguard' && t !== 'sentinel'), buildings: [] };
    expect(TYPES.filter((b) => !improvementLocked(crossing, b, 'elite')).sort()).toEqual(['barracks', 'market', 'quarry', 'sawmill', 'walls']);
    const { w, s, p } = town('forge');
    p.locked = crossing;
    expect(whyNotImprove(w, s, 0, 'elite')).toBe('Not unlocked yet');
  });

  it('demolishing pays back part of the improvement too, most of it while under way', () => {
    const { p, improve, w, s } = town('market');
    improve(0, 'elite');
    const before = p.gold;
    applyCommand(w, 0, { type: 'demolish', settlementId: s.id, index: 0 });
    expect(p.gold - before).toBe(Math.round(BUILDINGS.market.cost * 0.3 + improvementCost('market', 'elite') * 0.8));
  });

  it('a Provisioner heals companies faster', () => {
    const healed = (improved?: Improvement) => {
      const { w, s, wait } = town('market');
      if (improved) s.buildings[0].improved = improved;
      const c = spawnCompany(w, { owner: 0, kind: 'army', design: guard('footman'), x: s.x, y: s.y + 3 });
      wait(1);
      for (const q of c.soldiers) q.hp = 10;
      wait(3);
      return c.soldiers[1].hp - 10;
    };
    expect(healed('elite') / healed()).toBeCloseTo(BOONS.provisioner, 1);
  });

  it('the words say what the numbers do', () => {
    for (const b of TYPES) {
      const { trade, yield: more, elite } = IMPROVEMENTS[b];
      for (const n of Object.values(trade.sells!)) expect(trade.blurb).toContain(`${n} `);
      expect(trade.blurb).toContain(`for ${SALE_PRICE} gold apiece`);
      for (const [k, n] of Object.entries(more.produces!)) expect(more.blurb).toBe(`+${n} ${k} per minute.`);
      expect(elite.blurb === 'Elite soldiers can be mustered here.', b).toBe(elitesOf(b).length > 0);
    }
    const percent = (n: number) => `${Math.round((n - 1) * 100)}%`;
    expect(IMPROVEMENTS.market.elite.blurb).toContain(percent(BOONS.provisioner));
    expect(IMPROVEMENTS.quarry.elite.blurb).toContain(percent(BOONS.whetstones));
    expect(IMPROVEMENTS.sawmill.elite.blurb).toContain(percent(BOONS.fletcher));
    expect(IMPROVEMENTS.walls.elite.blurb).toContain(percent(BOONS.watchBlow));
    expect(IMPROVEMENTS.walls.elite.blurb).toContain(`${BOONS.watchArmour} more`);
  });
});
