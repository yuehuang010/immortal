import { describe, expect, it } from 'vitest';
import { place } from '../src/game/designs';
import { RivalAI } from '../src/sim/ai';
import { applyCommand, whyNotFound } from '../src/sim/commands';
import { SHORTFALL_PRICE } from '../src/sim/data';
import { refreshEconomy } from '../src/sim/economy';
import { generateMap } from '../src/sim/mapgen';
import { findPath, passable } from '../src/sim/path';
import { step } from '../src/sim/step';
import { poseOf } from '../src/sim/pose';
import { Terrain, type CompanyDesign, type World } from '../src/sim/types';
import { addSettlement, createWorld, refreshSupply, refreshVision, spawnCompany } from '../src/sim/world';

const foot: CompanyDesign = { name: 'Foot', front: 'footman', support: ['archer', 'archer'] };
const run = (w: World, seconds: number, until?: () => boolean) => { for (let i = 0; i < seconds * 20 && !until?.(); i++) step(w); };
/** Flat, empty battlefield. */
const field = () => {
  const w = createWorld(1);
  w.map.terrain.fill(0);
  w.companies = []; w.settlements = []; w.sites = [];
  refreshSupply(w);
  return w;
};

describe('map', () => {
  it('is fair and fully connected for many seeds', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const m = generateMap(seed), { w, h, terrain } = m.map;
      for (let i = 0; i < w * h; i++) expect(terrain[i], `seed ${seed}`).toBe(terrain[w * h - 1 - i]);
      for (const p of [m.starts[1], ...m.villages, ...m.sites]) {
        expect(passable(m.map, p.x, p.y), `seed ${seed}`).toBe(true);
        expect(findPath(m.map, m.starts[0], p), `seed ${seed} to ${p.x},${p.y}`).not.toBeNull();
      }
    }
  });
});

describe('simulation', () => {
  it('is deterministic', () => {
    const play = () => {
      const w = createWorld(5), ais = [new RivalAI(0, 'normal', 5), new RivalAI(1, 'normal', 5)];
      for (let i = 0; i < 4000; i++) { step(w); for (const a of ais) a.update(w); }
      return JSON.stringify([w.rng, w.companies, w.settlements, w.sites]);
    };
    expect(play()).toBe(play());
  });

  it('plays on at another difficulty once it is changed', () => {
    const play = (from: 'easy' | 'hard', to: 'easy' | 'hard') => {
      const w = createWorld(5), ai = new RivalAI(1, from, 5);
      ai.setDifficulty(to);
      for (let i = 0; i < 3000; i++) { step(w); ai.update(w); }
      return JSON.stringify([w.players[1].gold, w.companies, w.settlements]);
    };
    expect(play('easy', 'hard')).toBe(play('hard', 'hard'));
    expect(play('easy', 'hard')).not.toBe(play('easy', 'easy'));
  });

  it('spares the soldiers of a player the developer page protects', () => {
    const w = field(), mine = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 20, y: 20 }), theirs = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 22, y: 20 });
    w.spared = 0;
    refreshSupply(w); refreshVision(w);
    run(w, 20);
    expect(mine.soldiers.every((s) => s.hp === s.maxHp)).toBe(true);
    expect(theirs.soldiers.length).toBeLessThan(theirs.rosterSize);
  });

  it('marches a company to its destination', () => {
    const w = field(), c = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 10, y: 10 });
    expect(applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 30, y: 20 } })).toBeNull();
    run(w, 30);
    expect(Math.hypot(c.x - 30, c.y - 20)).toBeLessThan(0.5);
    expect(c.state).toBe('idle');
  });

  it('heals and replaces losses only in supply', () => {
    const w = field();
    addSettlement(w, 0, 20, 20);
    const hurt = (x: number) => {
      const c = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x, y: 20 });
      c.soldiers.splice(4); c.soldiers[0].hp = 20;
      return c;
    };
    const near = hurt(24), away = hurt(50);
    refreshSupply(w);
    run(w, 60);
    expect(near.soldiers.length).toBe(7);
    expect(near.soldiers.map((s) => s.type).sort()).toEqual(['archer', 'archer', 'captain', 'footman', 'footman', 'footman', 'footman']);
    expect(away.soldiers.length).toBe(4);
    expect(away.soldiers[0].hp).toBe(20);
  });

  it('routs a broken company, which then ignores orders and later rallies', () => {
    const w = field();
    addSettlement(w, 0, 12, 20);
    const weak = spawnCompany(w, { owner: 0, kind: 'army', design: { name: 'Levy', front: 'footman', support: [null, null] }, x: 34, y: 20 });
    weak.morale = 12;
    spawnCompany(w, { owner: 1, kind: 'army', design: { name: 'Iron', front: 'shieldbearer', support: ['archer', 'archer'] }, x: 38, y: 20, facing: Math.PI });
    refreshVision(w);
    run(w, 40, () => weak.state === 'routing');
    expect(weak.state).toBe('routing');
    expect(applyCommand(w, 0, { type: 'order', companyIds: [weak.id], order: { type: 'march', x: 40, y: 20 } })).not.toBeNull();
    run(w, 90, () => weak.state !== 'routing');
    expect(weak.soldiers.length).toBeGreaterThan(0);
    expect(weak.state).not.toBe('routing');
  });

  it('withdraws from a fight when ordered', () => {
    const w = field();
    const a = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 30, y: 20 });
    spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 33, y: 20, facing: Math.PI });
    refreshVision(w);
    run(w, 2);
    expect(a.state).toBe('fighting');
    applyCommand(w, 0, { type: 'order', companyIds: [a.id], order: { type: 'withdraw', x: 12, y: 20 } });
    run(w, 25);
    expect(a.x).toBeLessThan(16);
    expect(a.soldiers.length).toBeGreaterThan(2);
  });

  it('captures a settlement and wins when it was the last one', () => {
    const w = field();
    addSettlement(w, 0, 12, 20);
    const target = addSettlement(w, 1, 40, 20, 2);
    const ids = [0, 1, 2, 3].map((i) => spawnCompany(w, { owner: 0, kind: 'army', design: { name: 'Iron', front: 'shieldbearer', support: ['archer', 'priest'] }, x: 30, y: 16 + i * 3 }).id);
    refreshVision(w);
    expect(applyCommand(w, 0, { type: 'order', companyIds: ids, order: { type: 'attackSettlement', settlementId: target.id } })).toBeNull();
    run(w, 240, () => w.winner !== null);
    expect(target.owner).toBe(0);
    expect(target.level).toBe(1);
    expect(w.winner).toBe(0);
  });

  it('buys resource shortfalls with gold', () => {
    const w = field();
    addSettlement(w, 0, 12, 20);
    refreshEconomy(w);
    const before = w.players[0].net.gold;
    spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 12, y: 22 });
    refreshEconomy(w);
    expect(w.players[0].net.gold).toBeCloseTo(before - SHORTFALL_PRICE); // 2 x 0.5 wood, and footmen are free to keep
  });

  it('founds a village, using up the settlers', () => {
    const w = field();
    addSettlement(w, 0, 12, 20);
    const c = spawnCompany(w, { owner: 0, kind: 'settler', design: { name: 'Settlers', front: 'settler', support: [null, null] }, x: 16, y: 20 });
    w.players[0].explored.fill(1);
    expect(whyNotFound(w, 0, 18, 20)).not.toBeNull();
    expect(applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'found', x: 32.5, y: 20.5 } })).toBeNull();
    run(w, 40);
    expect(w.settlements.filter((s) => s.owner === 0).length).toBe(2);
    expect(w.companies.some((q) => q.id === c.id)).toBe(false);
  });

  it('refuses illegal commands', () => {
    const w = createWorld(3), enemy = w.settlements.find((s) => s.owner === 1)!, mine = w.settlements.find((s) => s.owner === 0)!;
    const theirs = w.companies.find((c) => c.owner === 1 && c.kind === 'army')!;
    expect(applyCommand(w, 0, { type: 'build', settlementId: enemy.id, building: 'market' })).not.toBeNull();
    expect(applyCommand(w, 0, { type: 'order', companyIds: [theirs.id], order: { type: 'hold' } })).not.toBeNull();
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: mine.id, design: { name: 'x', front: 'shieldbearer', support: [null, null] } })).toMatch(/Forge/);
    w.players[0].gold = 0;
    expect(applyCommand(w, 0, { type: 'build', settlementId: mine.id, building: 'market' })).toBe('Not enough gold');
    w.players[0].gold = 1000;
    expect(applyCommand(w, 0, { type: 'build', settlementId: mine.id, building: 'market' })).toBeNull();
    expect(applyCommand(w, 0, { type: 'build', settlementId: mine.id, building: 'market' })).toBe('Already built here');
  });
});

describe('company designer placement', () => {
  const d: CompanyDesign = { name: 'Test', front: 'footman', support: ['archer', null] };
  it('keeps every company at four front, one support, one support', () => {
    expect(place(d, 'lancer', { kind: 'front' })).toEqual({ ...d, front: 'lancer' });
    expect(place(d, 'priest', { kind: 'support', slot: 1 })?.support).toEqual(['archer', 'priest']);
    expect(place(d, 'priest', { kind: 'front' })).toBeNull();
    expect(place(d, 'lancer', { kind: 'support', slot: 0 })?.support).toEqual(['lancer', null]);
  });
  it('swaps, moves and dismisses support units', () => {
    expect(place({ ...d, support: ['archer', 'priest'] }, 'archer', { kind: 'support', slot: 1 }, 0)?.support).toEqual(['priest', 'archer']);
    expect(place(d, 'archer', { kind: 'support', slot: 1 }, 0)?.support).toEqual([null, 'archer']);
    expect(place(d, 'archer', { kind: 'out' }, 0)?.support).toEqual([null, null]);
    expect(d.support).toEqual(['archer', null]);
  });
});

describe('joining mid-tick', () => {
  it('survives a soldier who arrives and is attacked in the same tick', () => {
    const w = field();
    addSettlement(w, 0, 14.5, 20, 2); // in supply, but too far off for recruits to walk from the gate
    const a = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 24, y: 20 });
    spawnCompany(w, { owner: 1, kind: 'army', design: { name: 'Iron', front: 'shieldbearer', support: ['archer', 'archer'] }, x: 27, y: 20, facing: Math.PI });
    refreshSupply(w); refreshVision(w);
    // The only survivor is far off, so the replacement who appears at the anchor is the nearest target.
    const foe = w.companies.find((c) => c.owner === 1)!;
    a.soldiers.splice(1);
    Object.assign(a.soldiers[0], { x: 20.5, y: 20 });
    foe.x = 24.8;
    Object.assign(foe.soldiers[0], { x: 24.5, y: 20, cooldown: 0 });
    a.reinforce = 1;
    step(w);
    expect(a.soldiers.length).toBe(2);
    expect(a.soldiers[1].hp).toBeLessThan(a.soldiers[1].maxHp);
  });
});

describe('attack timing for the renderer', () => {
  it('winds up smoothly into every repeat blow and reaches 1 as it lands', () => {
    const w = field();
    addSettlement(w, 0, 20, 20);
    const a = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 24, y: 20 });
    const b = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 26, y: 20, facing: Math.PI });
    refreshSupply(w); refreshVision(w);
    for (const s of [...a.soldiers, ...b.soldiers]) s.hp = s.maxHp = 1e6;
    const s = a.soldiers[1];
    let blows = 0, before = poseOf(w, a, s, 1);
    for (let i = 0; i < 400; i++) {
      a.morale = b.morale = 100;
      step(w);
      const start = poseOf(w, a, s, 0);
      if (s.attackTick === w.tick && i > 100) { blows++; expect(before).toEqual({ kind: 'windup', t: 1 }); expect(start).toEqual({ kind: 'strike', t: 0 }); }
      before = poseOf(w, a, s, 1);
    }
    expect(blows).toBeGreaterThan(8);
  });
});

describe('mustering', () => {
  const buy = () => {
    const w = field();
    const s = addSettlement(w, 0, 20, 20, 2);
    s.buildings.push({ type: 'barracks', progress: 1 });
    w.players[0].gold = 1000;
    refreshSupply(w); refreshVision(w); refreshEconomy(w);
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: s.id, design: foot })).toBeNull();
    return { w, s, c: w.companies.find((q) => q.mustering)! };
  };
  it('puts the captain on the map at once and fills the ranks in supply', () => {
    const { w, c } = buy();
    expect(c.soldiers.map((s) => s.type)).toEqual(['captain']);
    expect(w.players[0].gold).toBeLessThan(1000);
    for (let i = 0; i < 20 * 30; i++) step(w);
    expect(c.soldiers.length).toBe(c.rosterSize);
    expect(c.mustering).toBe(false);
  });
  it('sends nobody while the captain is out of supply, then resumes', () => {
    const { w, s, c } = buy();
    const far = () => { c.x = c.homeX = s.x + 25; c.soldiers.forEach((q) => { q.x = c.x; }); };
    far();
    for (let i = 0; i < 20 * 30; i++) step(w);
    expect(c.soldiers.length).toBe(1);
    c.x = c.homeX = s.x + 4; c.soldiers[0].x = c.x;
    for (let i = 0; i < 20 * 30; i++) step(w);
    expect(c.soldiers.length).toBe(c.rosterSize);
  });
  it('waits for full strength before marching to the rally point', () => {
    const w = field();
    const s = addSettlement(w, 0, 20, 20, 2);
    s.buildings.push({ type: 'barracks', progress: 1 });
    w.players[0].gold = 1000; s.rally = { x: 38, y: 20 };
    refreshSupply(w); refreshVision(w); refreshEconomy(w);
    applyCommand(w, 0, { type: 'recruit', settlementId: s.id, design: foot });
    const c = w.companies.find((q) => q.mustering)!;
    for (let i = 0; i < 100; i++) step(w);
    expect(c.state).toBe('idle');
    for (let i = 0; i < 20 * 45; i++) step(w);
    expect(c.soldiers.length).toBe(c.rosterSize);
    expect(Math.abs(c.x - 38)).toBeLessThan(1.5);
  });
});

describe('militia', () => {
  it('do not stand by while an enemy waits across the town from their gate, even among trees', () => {
    for (const wood of [false, true]) {
      const w = field(), s = addSettlement(w, 0, 40.5, 30.5, 2);
      if (wood) w.map.terrain.fill(Terrain.Forest);
      const foe = spawnCompany(w, { owner: 1, kind: 'army', design: { ...foot, support: [null, null] }, x: 40.5, y: 25.4 });
      foe.homeY = 20; // Too far from its post to start anything itself.
      refreshVision(w);
      run(w, 3, () => w.companies.some((c) => c.kind === 'militia' && c.state === 'fighting'));
      expect(w.companies.find((c) => c.kind === 'militia' && c.homeId === s.id)?.state, `wood ${wood}`).toBe('fighting');
    }
  });
  it.each([[0, -1], [0, 1], [1, 0], [-1, 0]])('go for whoever attacks the town, from any side (%i, %i)', (dx, dy) => {
    for (const level of [0, 1, 2, 3] as const) for (const support of [[null, null], ['archer', 'archer']] as const) {
      const w = field(), s = addSettlement(w, 0, 40.5, 30.5, level);
      const foe = spawnCompany(w, { owner: 1, kind: 'army', design: { ...foot, support: [...support] }, x: 40.5 + dx * 9, y: 30.5 + dy * 9 });
      refreshVision(w);
      applyCommand(w, 1, { type: 'order', companyIds: [foe.id], order: { type: 'attackSettlement', settlementId: s.id } });
      const militia = () => w.companies.find((c) => c.kind === 'militia');
      run(w, 15, () => !!militia());
      const out = militia()!;
      expect(out, `level ${level}`).toBeDefined();
      run(w, 2, () => out.state === 'fighting');
      expect(out.state, `level ${level} ${support[0]}`).toBe('fighting');
    }
  });
  it('stay hidden until an enemy is close, fight, and go back in', () => {
    const w = field();
    const s = addSettlement(w, 0, 20, 20, 2);
    refreshSupply(w); refreshVision(w);
    const raid = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 27.5, y: 20, facing: Math.PI });
    for (let i = 0; i < 40; i++) step(w);
    expect(w.companies.some((c) => c.kind === 'militia')).toBe(false);
    raid.x = raid.homeX = 24; raid.soldiers.forEach((q) => { q.x -= 3.5; q.hp = 10; });
    for (let i = 0; i < 5; i++) step(w);
    expect(w.companies.find((c) => c.kind === 'militia')?.soldiers.length).toBe(6);
    expect(s.garrison).toBe(0);
    for (let i = 0; i < 20 * 60; i++) step(w);
    expect(w.companies.some((c) => c.kind === 'militia')).toBe(false);
    expect(s.garrison).toBeGreaterThan(3);
  });
});

describe('starting supply', () => {
  it('never has a camp or a neutral village inside it', () => {
    for (let seed = 0; seed < 300; seed++) {
      const w = createWorld(seed);
      for (const c of w.companies) if (c.owner === 2) for (const q of c.soldiers) for (const p of [0, 1])
        expect(w.players[p].supply[Math.floor(q.y) * w.map.w + Math.floor(q.x)], `seed ${seed}, ${c.name}`).toBe(0);
      for (const s of w.settlements) if (s.owner === 2) for (const p of [0, 1])
        expect(w.players[p].supply[Math.floor(s.y) * w.map.w + Math.floor(s.x)], `seed ${seed}, ${s.name}`).toBe(0);
    }
  });
});

describe('buildings are solid', () => {
  const inside = (w: World) => w.companies.flatMap((c) => c.soldiers).filter((q) => w.map.blocked[Math.floor(q.y) * w.map.w + Math.floor(q.x)]);
  it('companies go round a town and arrive on the far side', () => {
    for (const formation of ['line', 'column', 'wedge', 'shield'] as const) {
      const w = field();
      addSettlement(w, 0, 30.5, 20.5, 2);
      const c = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 22, y: 20.5 });
      c.formation = formation;
      refreshSupply(w); refreshVision(w);
      applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 39, y: 20.5 } });
      for (let i = 0; i < 20 * 40; i++) { step(w); expect(inside(w).length, `${formation} tick ${i}`).toBe(0); }
      expect(Math.hypot(c.x - 39, c.y - 20.5)).toBeLessThan(1);
      for (const q of c.soldiers) expect(Math.hypot(q.x - c.x, q.y - c.y)).toBeLessThan(3);
    }
  });
  it('a town can still be stormed and captured on foot', () => {
    for (const level of [1, 2, 3] as const) {
      const w = field();
      const s = addSettlement(w, 1, 30.5, 20.5, level);
      s.garrison = 0; s.militiaTimer = 999;
      addSettlement(w, 1, 90, 60, 1);
      const ids = (level === 3 ? [0, 1, 2] : [0, 1]).map((i) => spawnCompany(w, { owner: 0, kind: 'army', design: { name: 'Guard', front: 'shieldbearer', support: [null, null] }, x: 20, y: 16 + i * 4 }).id);
      refreshSupply(w); refreshVision(w);
      applyCommand(w, 0, { type: 'order', companyIds: ids, order: { type: 'attackSettlement', settlementId: s.id } });
      for (let i = 0; i < 20 * 150 && s.owner === 1; i++) { step(w); expect(inside(w).length).toBe(0); }
      expect(s.owner, `level ${level}`).toBe(0);
    }
  });
});

describe('fighting on sight', () => {
  const setup = (x: number, y = 20.5, owner: 0 | 1 | 2 = 1) => {
    const w = field();
    addSettlement(w, 1, 90, 60, 1); addSettlement(w, 0, 8, 60, 1);
    const s = addSettlement(w, owner, 30.5, 20.5, 1);
    s.garrison = 0; s.militiaTimer = 999;
    const c = spawnCompany(w, { owner: 0, kind: 'army', design: { name: 'Guard', front: 'shieldbearer', support: [null, null] }, x, y });
    refreshSupply(w); refreshVision(w);
    return { w, s, c };
  };
  const go = (w: World, c: { id: number }, x: number, y: number, type: 'march' | 'withdraw' = 'march') => applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type, x, y } });
  const ticks = (w: World, n: number) => { for (let i = 0; i < n; i++) step(w); };

  it('a company marching past a hostile or free town takes it, then goes on', () => {
    for (const owner of [1, 2] as const) {
      const { w, s, c } = setup(18, 24, owner);
      s.hp = 60;
      go(w, c, 46, 24);
      for (let i = 0; i < 20 * 60 && s.owner !== 0; i++) step(w);
      expect(s.owner).toBe(0);
      ticks(w, 20 * 40);
      expect(Math.hypot(c.x - 46, c.y - 24)).toBeLessThan(1.5);
      expect(c.after).toBeNull();
    }
  });
  it('a company holding nearby attacks, then returns to its post', () => {
    const { w, s, c } = setup(25.7);
    s.hp = 60;
    for (let i = 0; i < 20 * 60 && s.owner !== 0; i++) step(w);
    expect(s.owner).toBe(0);
    ticks(w, 20 * 10);
    expect(c.state).toBe('idle');
    expect(Math.hypot(c.x - 25.7, c.y - 20.5)).toBeLessThan(1.5);
  });
  it('can be called off by withdrawing', () => {
    {
      const { w, s, c } = setup(25.7);
      ticks(w, 20 * 6);
      expect(s.hp).toBeLessThan(s.maxHp);
      expect(go(w, c, 12, 20.5)).toMatch(/In combat/);
      go(w, c, 12, 20.5, 'withdraw');
      ticks(w, 20 * 25);
      expect(Math.hypot(c.x - 12, c.y - 20.5)).toBeLessThan(1.5);
      expect(s.owner).toBe(1);
    }
  });
  it('leaves a town across a river alone', () => {
    const { w, s, c } = setup(25.7);
    for (let y = 0; y < w.map.h; y++) w.map.terrain[y * w.map.w + 27] = Terrain.Water;
    ticks(w, 20 * 10);
    expect([c.state, s.hp]).toEqual(['idle', s.maxHp]);
  });
  it('guards come round to the far side of their town to defend it', () => {
    const { w, s } = setup(27.5);
    const guard = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 35.5, y: 20.5 });
    ticks(w, 20 * 8);
    expect(guard.state).toBe('fighting');
    expect(w.tick - guard.lastCombatTick).toBeLessThan(60);
    expect(s.owner).toBe(1);
  });
});

describe('raids cut supply', () => {
  it('from the first blow until the town is 80% repaired', () => {
    const w = field();
    addSettlement(w, 1, 90, 60, 1);
    const s = addSettlement(w, 0, 30.5, 20.5, 1), here = Math.floor(s.y) * w.map.w + Math.floor(s.x) + 4;
    s.garrison = 0; s.militiaTimer = 999;
    const raid = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 27.5, y: 20.5 });
    refreshSupply(w); refreshVision(w);
    expect(w.players[0].supply[here]).toBe(1);
    for (let i = 0; i < 400 && !s.raided; i++) step(w);
    expect(s.hp).toBeGreaterThan(s.maxHp * 0.9);
    expect(w.players[0].supply[here]).toBe(0);
    s.hp = s.maxHp * 0.5;
    w.companies = w.companies.filter((c) => c !== raid);
    let back = 0;
    for (let i = 0; i < 20 * 90 && !back; i++) { step(w); if (w.events.some((e) => e.type === 'supplyRestored')) back = s.hp / s.maxHp; else expect(w.players[0].supply[here]).toBe(0); }
    expect(back).toBeGreaterThanOrEqual(0.8);
    expect(back).toBeLessThan(0.81);
    expect(w.players[0].supply[here]).toBe(1);
  });
  it('a captured town must be repaired before it supplies its new owner', () => {
    const w = field();
    addSettlement(w, 1, 90, 60, 1);
    const s = addSettlement(w, 1, 30.5, 20.5, 1), here = Math.floor(s.y) * w.map.w + Math.floor(s.x) + 4;
    s.garrison = 0; s.militiaTimer = 999; s.hp = 30;
    spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 27.5, y: 20.5 });
    refreshSupply(w); refreshVision(w);
    for (let i = 0; i < 400 && s.owner !== 0; i++) step(w);
    expect([s.owner, w.players[0].supply[here]]).toEqual([0, 0]);
    for (let i = 0; i < 20 * 70; i++) step(w);
    expect(w.players[0].supply[here]).toBe(1);
  });
});

describe('fighters hold their ground', () => {
  const design = (front: CompanyDesign['front'], a: CompanyDesign['support'][0] = null): CompanyDesign => ({ name: front, front, support: [a, a] });
  const duel = (seed: number, foe: 'ogre' | 'wolf' | 'shieldbearer', size = 2) => {
    const w = field();
    w.rng = seed;
    const us = spawnCompany(w, { owner: 0, kind: 'army', design: design('footman', 'archer'), x: 38.5, y: 30 });
    const them = spawnCompany(w, { owner: foe === 'shieldbearer' ? 1 : 2, kind: foe === 'shieldbearer' ? 'army' : 'monster', design: design(foe), size, x: 42, y: 30, facing: Math.PI });
    refreshSupply(w); refreshVision(w);
    return { w, us, them };
  };
  it('nobody striking is shoved about, even by an ogre', () => {
    for (const foe of ['ogre', 'wolf', 'shieldbearer'] as const) {
      const { w } = duel(5, foe);
      let slid = 0, stood = 0;
      for (let i = 0; i < 20 * 30; i++) {
        step(w);
        for (const c of w.companies) if (c.state === 'fighting') for (const s of c.soldiers) if (s.anim !== 'walk') { stood++; slid += Math.hypot(s.x - s.px, s.y - s.py) * 20; }
      }
      expect(stood, foe).toBeGreaterThan(100);
      expect(slid / stood, `${foe}: tiles per second`).toBeLessThan(0.02);
    }
  });
  it('footmen can reach an ogre and wear it down', () => {
    const { w, us, them } = duel(5, 'ogre', 1);
    run(w, 60, () => !them.soldiers.length);
    expect(them.soldiers.length).toBe(0);
    expect(us.soldiers.length).toBeGreaterThan(3);
  });
  it('a crowd spreads round a town instead of queueing behind the first row', () => {
    for (const front of ['footman', 'shieldbearer', 'lancer'] as const) for (let x = 20; x < 24; x++) for (const y of [14, 18, 22]) {
      const w = field();
      const s = addSettlement(w, 1, 30.5, 20.5, 2);
      s.garrison = 0; s.militiaTimer = 999;
      const ids = [0, 1].map((i) => spawnCompany(w, { owner: 0, kind: 'army', design: design(front), x, y: y + i * 4 }).id);
      refreshSupply(w); refreshVision(w);
      applyCommand(w, 0, { type: 'order', companyIds: ids, order: { type: 'attackSettlement', settlementId: s.id } });
      run(w, 18);
      const men = w.companies.flatMap((c) => c.soldiers);
      expect(men.filter((q) => w.tick - Math.max(q.aimTick, q.attackTick) <= 1).length, `${front} from ${x},${y}`).toBe(men.length);
    }
  });
});

describe('the crest', () => {
  const middle = (c: { soldiers: { x: number; y: number }[] }) => ({ x: c.soldiers.reduce((n, s) => n + s.x, 0) / c.soldiers.length, y: c.soldiers.reduce((n, s) => n + s.y, 0) / c.soldiers.length });
  it('is the true centre of a company at rest and on the march', () => {
    for (const formation of ['line', 'column', 'wedge', 'shield'] as const) {
      const w = field();
      const c = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 15, y: 30 });
      c.formation = formation;
      if (formation === 'line') c.soldiers.splice(3, 3); // and after losses
      run(w, 4);
      for (const marching of [false, true]) {
        if (marching) { applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 50, y: 34 } }); run(w, 5); }
        const m = middle(c);
        expect(Math.hypot(m.x - c.x, m.y - c.y), `${formation}, marching ${marching}`).toBeLessThan(0.35);
      }
    }
  });
  it('stays put once combat starts, and the company forms up on it afterwards', () => {
    const w = field();
    const a = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 38, y: 30 });
    const b = spawnCompany(w, { owner: 1, kind: 'army', design: { name: 'x', front: 'footman', support: [null, null] }, x: 42.5, y: 30, facing: Math.PI });
    refreshSupply(w); refreshVision(w);
    step(w);
    expect(a.state).toBe('fighting');
    const { x, y } = a;
    run(w, 60, () => { if (a.state === 'fighting') expect([a.x, a.y]).toEqual([x, y]); b.morale = 100; return !b.soldiers.length; });
    expect(b.soldiers.length).toBe(0);
    run(w, 6);
    expect([a.x, a.y]).toEqual([x, y]);
    for (const s of a.soldiers) expect(Math.hypot(s.x - x, s.y - y)).toBeLessThan(2.2);
  });
  it('a company answers soldiers who come close, however far away their crest is', () => {
    const w = field();
    const a = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 30, y: 30 });
    const b = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 39, y: 30, facing: Math.PI });
    refreshSupply(w); refreshVision(w);
    b.state = 'fighting'; b.soldiers[1].x = 33; b.soldiers[1].y = 30;
    run(w, 0.5);
    expect([a.state, b.state]).toEqual(['fighting', 'fighting']);
  });
});

describe('orders in combat', () => {
  const set = (order: Parameters<typeof applyCommand>[2] & { companyIds: number[] }, w: World) => applyCommand(w, 0, order);
  const fight = () => {
    const w = field();
    const c = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 30, y: 20 }), spare = spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 14, y: 20 });
    spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 33, y: 20 });
    refreshVision(w);
    for (let i = 0; i < 40; i++) step(w);
    expect([c.state, spare.state]).toEqual(['fighting', 'idle']);
    return { w, c, spare };
  };
  it('hears nothing but withdraw and rout', () => {
    const { w, c } = fight(), ids = [c.id], before = structuredClone(c.order);
    for (const order of [{ type: 'march', x: 12, y: 20 }, { type: 'hold' }] as const) expect(set({ type: 'order', companyIds: ids, order }, w)).toMatch(/In combat/);
    expect(set({ type: 'formation', companyIds: ids, formation: 'shield' }, w)).toMatch(/In combat/);
    expect(applyCommand(w, 0, { type: 'disband', companyId: c.id })).toMatch(/In combat/);
    expect([c.state, c.order, c.formation]).toEqual(['fighting', before, 'line']);
    expect(set({ type: 'order', companyIds: ids, order: { type: 'withdraw', x: 12, y: 20 } }, w)).toBeNull();
    expect(c.state).toBe('withdrawing');
  });
  it('companies beside it still obey an order given to both', () => {
    const { w, c, spare } = fight();
    expect(set({ type: 'order', companyIds: [c.id, spare.id], order: { type: 'march', x: 12, y: 12 } }, w)).toBeNull();
    expect([c.state, spare.state]).toEqual(['fighting', 'marching']);
  });
  it('rout breaks ranks at once, and they listen again only after they rally', () => {
    const { w, c, spare } = fight();
    addSettlement(w, 0, 10.5, 30.5); addSettlement(w, 1, 85.5, 50.5); refreshSupply(w);
    expect(set({ type: 'rout', companyIds: [spare.id] }, w)).toMatch(/Only companies in combat/);
    expect(set({ type: 'rout', companyIds: [c.id, spare.id] }, w)).toBeNull();
    expect([c.state, c.morale, spare.state]).toEqual(['routing', 0, 'idle']);
    expect(set({ type: 'order', companyIds: [c.id], order: { type: 'march', x: 12, y: 20 } }, w)).not.toBeNull();
    for (let i = 0; i < 20 * 60 && (c.state as string) === 'routing'; i++) step(w);
    expect(c.state).toBe('idle');
    expect(set({ type: 'order', companyIds: [c.id], order: { type: 'march', x: 12, y: 20 } }, w)).toBeNull();
  });
});

describe('engineers and settlers', () => {
  it.each(['engineers', 'settlers'] as const)('%s heal in supply, and their dead are replaced', (party) => {
    const w = createWorld(7), s = w.settlements.find((q) => q.owner === 0)!;
    w.players[0].gold = 999;
    w.companies = w.companies.filter((q) => q.owner !== 0);
    step(w);
    expect(applyCommand(w, 0, { type: party, settlementId: s.id })).toBeNull();
    const c = w.companies.at(-1)!;
    c.soldiers.pop();
    for (const q of c.soldiers) q.hp = q.maxHp / 2;
    run(w, 30);
    expect(c.supplied).toBe(true);
    expect(c.soldiers.every((q) => q.hp === q.maxHp)).toBe(true);
    expect(c.soldiers.length).toBe(c.rosterSize);
  });

  it.each([[false, 'run for town when attacked'], [true, 'stand by an outpost they are building']])('engineers: building %s, they %s', (building) => {
    const w = field(), home = addSettlement(w, 0, 10, 20);
    const c = spawnCompany(w, { owner: 0, kind: 'settler', design: { name: 'Engineers', front: 'engineer', support: [null, null] }, x: 30, y: 20, size: 3 });
    if (building) Object.assign(addSettlement(w, 0, 30, 22, 0), { upgrade: 0 });
    spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 33, y: 20 });
    refreshSupply(w); refreshVision(w);
    run(w, 6);
    expect(Math.hypot(c.x - home.x, c.y - home.y) < 18).toBe(!building);
  });
});

describe('sites', () => {
  it('a claim left half done falls back once the owner stands on the site', () => {
    const w = createWorld(3), site = w.sites.find((s) => s.owner !== 0 && findPath(w.map, w.settlements[0], s))!;
    const c = w.companies.find((q) => q.owner === 0 && q.kind === 'army')!;
    w.companies = [c];
    Object.assign(site, { owner: 0, claimant: 1, claim: 0.5 });
    // Its owner's company comes, and nobody else is about.
    Object.assign(c, { x: site.x, y: site.y, homeX: site.x, homeY: site.y, path: [] });
    run(w, 1.2);
    expect([site.claim, site.claimant, site.owner]).toEqual([0, null, 0]);
  });
});

describe('orders given with Shift', () => {
  it('waits on a site until it is claimed, then goes on', () => {
    const w = createWorld(3), site = w.sites.find((s) => s.owner !== 0 && findPath(w.map, w.settlements[0], s))!;
    const c = w.companies.find((q) => q.owner === 0 && q.kind === 'army')!;
    // Nobody else on the field, so nothing contests the site.
    w.companies = [c];
    const beyond = [[4, 0], [-4, 0], [0, 4], [0, -4]].map(([x, y]) => ({ x: site.x + x, y: site.y + y })).find((p) => passable(w.map, p.x, p.y) && findPath(w.map, site, p))!;
    expect(applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: site.x, y: site.y } })).toBeNull();
    expect(applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', ...beyond }, queue: true })).toBeNull();
    expect(c.next).toHaveLength(1);
    run(w, 120, () => c.order.type === 'hold');
    expect(Math.hypot(c.x - site.x, c.y - site.y)).toBeLessThan(2.6);
    run(w, 3);
    // Still claiming, so it stays.
    expect([site.owner === 0, c.order.type]).toEqual([false, 'hold']);
    run(w, 4, () => site.owner === 0);
    expect(site.owner).toBe(0);
    run(w, 1);
    expect(c.order.type).toBe('march');
    expect(c.next).toBeUndefined();
  });
  it('a plain order clears those waiting', () => {
    const w = createWorld(3), c = w.companies.find((q) => q.owner === 0 && q.kind === 'army')!, at = { x: c.x + 3, y: c.y };
    applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', ...at } });
    applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: c.x, y: c.y + 3 }, queue: true });
    expect(c.next).toHaveLength(1);
    applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'hold' } });
    expect(c.next).toBeUndefined();
  });
});
