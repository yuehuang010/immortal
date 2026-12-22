import { describe, expect, it } from 'vitest';
import { decode, encode } from '../src/game/save';
import { RivalAI } from '../src/sim/ai';
import { applyCommand, whyNotFound, whyNotRecruit, whyNotUpgrade } from '../src/sim/commands';
import { ENGINEER_COST, LEVELS, MAX_COMPANIES, OUTPOST_COST, OUTPOST_SECONDS } from '../src/sim/data';
import { refreshEconomy } from '../src/sim/economy';
import { ALL, noLocks, purseless, withEngineers } from '../src/sim/locks';
import { step } from '../src/sim/step';
import type { CompanyDesign, World } from '../src/sim/types';
import { addSettlement, createWorld, refreshSupply, refreshVision, spawnCompany } from '../src/sim/world';

const foot: CompanyDesign = { name: 'Foot', front: 'footman', support: ['archer', 'archer'] };
const run = (w: World, seconds: number) => { const seen: World['events'] = []; for (let i = 0; i < seconds * 20; i++) { step(w); seen.push(...w.events); } return seen; };
/** Flat, empty ground with a town each, far apart. */
const field = () => {
  const w = createWorld(1);
  w.map.terrain.fill(0);
  w.companies = []; w.settlements = []; w.sites = [];
  const mine = addSettlement(w, 0, 12.5, 30.5), theirs = addSettlement(w, 1, 85.5, 30.5);
  w.players[0].gold = w.players[1].gold = 1000;
  refreshSupply(w); refreshVision(w); refreshEconomy(w);
  return { w, mine, theirs };
};
const crew = (w: World, x: number, y: number, owner: 0 | 1 = 0) => spawnCompany(w, { owner, kind: 'settler', design: { name: 'Engineers', front: 'engineer', support: [null, null] }, x, y, size: 3 });
const supplied = (w: World, x: number, y: number, side: 0 | 1 = 0) => w.players[side].supply[Math.floor(y) * w.map.w + Math.floor(x)] === 1;
const build = (w: World, x = 34.5, y = 30.5) => {
  const c = crew(w, x - 2, y);
  refreshVision(w);
  expect(applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'found', x, y } })).toBeNull();
  const seen = run(w, OUTPOST_SECONDS + 6);
  return { c, seen, post: w.settlements.find((s) => s.level === 0)! };
};

describe('supply and the size of an army', () => {
  it('a captured mine gives its goods but no supply', () => {
    const { w } = field();
    w.sites.push({ id: w.nextId++, kind: 'iron', x: 40.5, y: 30.5, owner: 0, claim: 0, claimant: null });
    refreshSupply(w); refreshEconomy(w);
    expect(supplied(w, 40.5, 30.5)).toBe(false);
    expect(w.players[0].production.iron).toBeGreaterThan(0);
  });
  it('has a ceiling, however many towns are held', () => {
    const { w, mine } = field();
    for (let i = 0; i < 6; i++) addSettlement(w, 0, 12.5 + i * 10, 10.5, 3);
    refreshEconomy(w);
    expect(w.players[0].companyCap).toBe(MAX_COMPANIES);
    for (let i = 0; i < MAX_COMPANIES; i++) spawnCompany(w, { owner: 0, kind: 'army', design: foot, x: 10 + i * 3, y: 45 });
    refreshEconomy(w);
    w.players[0].gold = 9999;
    expect(whyNotRecruit(w, mine, { ...foot, support: [null, null] })).toMatch(/limit/i);
    expect(whyNotRecruit(w, mine, 'engineers')).toMatch(/limit/i);
  });
});

describe('engineers and outposts', () => {
  it('are bought in a town, and build without being used up', () => {
    const { w, mine } = field(), gold = w.players[0].gold;
    expect(applyCommand(w, 0, { type: 'engineers', settlementId: mine.id })).toBeNull();
    expect(gold - w.players[0].gold).toBe(ENGINEER_COST);
    expect(w.companies.filter((c) => c.design.front === 'engineer').map((c) => c.soldiers.length)).toEqual([3]);
    const before = w.players[0].net.stone;
    const { c, seen, post } = build(w);
    expect(seen.some((e) => e.type === 'outpostBuilt' && e.settlementId === post.id)).toBe(true);
    expect([post.owner, post.upgrade, post.raided, w.companies.includes(c)]).toEqual([0, null, false, true]);
    expect(supplied(w, 34.5 + LEVELS[0].supply - 1, 30.5)).toBe(true);
    run(w, 2);
    expect(w.players[0].net.stone).toBeCloseTo(before - 2);
  });
  it('take gold when the work begins, and give nothing until it is done', () => {
    const { w } = field(), c = crew(w, 33, 30.5);
    refreshVision(w);
    w.players[0].gold = OUTPOST_COST - 50;
    expect(applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'found', x: 34.5, y: 30.5 } })).toBe('Not enough gold');
    w.players[0].gold = 500;
    applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'found', x: 34.5, y: 30.5 } });
    run(w, 8);
    const post = w.settlements.find((s) => s.level === 0)!;
    expect(w.players[0].gold).toBeLessThan(500 - OUTPOST_COST + 60);
    expect([post.upgrade! > 0, post.garrison, supplied(w, 34.5, 30.5)]).toEqual([true, 0, false]);
    // Nobody there, nothing built.
    applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 20, y: 40 } });
    run(w, 4);
    const at = post.upgrade;
    run(w, OUTPOST_SECONDS);
    expect(post.upgrade).toBe(at);
    expect(whyNotUpgrade(w, post)).toBe('An outpost cannot grow');
  });
  it('may stand nearer a town than a village may, but not on top of it', () => {
    const { w, mine } = field();
    expect(whyNotFound(w, 0, mine.x + 10, mine.y)).not.toBeNull();
    expect(whyNotFound(w, 0, mine.x + 10, mine.y, true)).toBeNull();
    expect(whyNotFound(w, 0, mine.x + 6, mine.y, true)).not.toBeNull();
  });
  it('send out militia, and are destroyed, not taken', () => {
    const { w } = field(), { post, c } = build(w);
    w.companies = w.companies.filter((q) => q !== c);
    for (const y of [28, 30.5, 33]) spawnCompany(w, { owner: 1, kind: 'army', design: { ...foot, front: 'lancer', support: ['mage', 'mage'] }, x: 40, y });
    applyCommand(w, 1, { type: 'order', companyIds: w.companies.filter((q) => q.owner === 1).map((q) => q.id), order: { type: 'attackSettlement', settlementId: post.id } });
    const gone: World['events'] = [];
    let out = 0;
    for (let i = 0; i < 20 * 150 && w.settlements.includes(post); i++) { step(w); gone.push(...w.events.filter((e) => e.type === 'outpostGone')); out = Math.max(out, w.companies.find((q) => q.kind === 'militia' && q.homeId === post.id)?.soldiers.length ?? 0); }
    expect(out).toBe(LEVELS[0].militia);
    expect(gone).toMatchObject([{ owner: 0, by: 1, name: post.name }]);
    expect(w.settlements.map((s) => s.level)).toEqual([1, 1]);
    expect([supplied(w, 34.5, 30.5, 0), supplied(w, 34.5, 30.5, 1)]).toEqual([false, false]);
  });
  it('do not keep a company that turned aside for one from going on with its march', () => {
    const { w } = field(), post = addSettlement(w, 0, 40.5, 30.5, 0);
    Object.assign(post, { hp: 20, garrison: 0, militiaTimer: 999 });
    const foe = spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 50, y: 32 });
    applyCommand(w, 1, { type: 'order', companyIds: [foe.id], order: { type: 'march', x: 30, y: 34 } });
    run(w, 40);
    expect(w.settlements.includes(post)).toBe(false);
    expect(Math.hypot(foe.x - 30, foe.y - 34)).toBeLessThan(2);
  });
  it('do not keep a side in the war, and can be given up', () => {
    const { w, mine } = field(), { post } = build(w);
    expect(applyCommand(w, 0, { type: 'abandon', settlementId: mine.id })).not.toBeNull();
    const twin = structuredClone(w);
    expect(applyCommand(twin, 0, { type: 'abandon', settlementId: post.id })).toBeNull();
    expect(twin.settlements.some((s) => s.level === 0)).toBe(false);
    expect(supplied(twin, 34.5, 30.5)).toBe(false);
    run(twin, 2);
    mine.owner = 1;
    run(w, 2);
    expect(w.winner).toBe(1);
  });
  it('are kept in a save', () => {
    const { w } = field();
    const { c } = build(w);
    applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'found', x: 36.5, y: 38.5 } });
    run(w, 10);
    const ai = new RivalAI(1, 'normal', 1);
    expect(w.settlements.filter((s) => s.level === 0).map((s) => s.upgrade !== null)).toEqual([false, true]);
    const twin = decode(encode({ difficulty: 'normal', campaign: null, match: { world: w, ai: ai.memory(), camera: { x: 10, y: 12, zoom: 34 } } }, 1000)).match!.world;
    run(w, 20); run(twin, 20);
    expect(JSON.stringify(twin.settlements)).toBe(JSON.stringify(w.settlements));
  });
  it('are shut in older levels and saves where nothing could be bought', () => {
    const old = { ...noLocks(), units: ALL.units.filter((t) => t !== 'engineer'), buildings: [...ALL.buildings] };
    expect(purseless(withEngineers(old))).toBe(true);
    expect(withEngineers({ ...old, units: ['settler'] }).units).toEqual(['settler']);
  });
  it('are built by Crimson beside mines out of its supply', () => {
    const { w } = field(), ai = new RivalAI(1, 'normal', 1);
    w.sites.push({ id: w.nextId++, kind: 'stone', x: 62.5, y: 30.5, owner: 1, claim: 0, claimant: null });
    for (let i = 0; i < 4; i++) spawnCompany(w, { owner: 1, kind: 'army', design: foot, x: 80, y: 20 + i * 4 });
    w.settlements[1].level = 3;
    for (let i = 0; i < 20 * 150 && !w.settlements.some((s) => s.level === 0 && s.upgrade === null); i++) { w.players[1].gold = 900; ai.update(w); step(w); }
    expect(w.settlements.filter((s) => s.level === 0).map((s) => s.owner)).toEqual([1]);
    expect(supplied(w, 62.5, 30.5, 1)).toBe(true);
  });
});
