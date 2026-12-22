import { describe, expect, it } from 'vitest';
import { decode, encode } from '../src/game/save';
import { RivalAI } from '../src/sim/ai';
import { applyCommand, whyNotBuild, whyNotRecruit } from '../src/sim/commands';
import { FRONT_TYPES, UNITS } from '../src/sim/data';
import { refreshEconomy } from '../src/sim/economy';
import { ACTIONS, CONDITIONS, type Level, type Rule, newRule, packLevel, readLevel } from '../src/sim/level';
import { blankLevel } from '../src/sim/leveltools';
import { ALL, allBut, noLocks } from '../src/sim/locks';
import { step } from '../src/sim/step';
import type { CompanyDesign, GameEvent, Kit, SoldierType } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { conclude, locks, march, newCampaign, problems, refit, spoils, whereEarned } from '../src/world/campaign';
import { REALM } from '../src/world/realm';
import type { Realm } from '../src/world/types';

const spears: CompanyDesign = { name: 'S', front: 'spearman', support: [null, null] }, bows: CompanyDesign = { name: 'B', front: 'footman', support: ['archer', null] };
const lock = (k: Partial<Kit>): Kit => ({ ...noLocks(), ...k });
/** A field with a town each, both with a Barracks. */
const field = (over: Partial<Level> = {}): Level => ({
  ...blankLevel('t', 'Test', 64, 40), rival: false, gold: [5000, 5000],
  towns: [{ id: 'town1', owner: 0, name: 'West', x: 8, y: 20, level: 3, buildings: ['barracks'] }, { id: 'town2', owner: 1, name: 'East', x: 55, y: 20, level: 3, buildings: ['barracks'] }], ...over,
});
const fight = (l: Level) => { const w = createWorld(1, { level: l }); refreshEconomy(w); return w; };

describe('soldiers and buildings are locked separately', () => {
  it('a locked soldier cannot be mustered even where its building stands, and the building can still be built', () => {
    const w = fight(field({ locked: [lock({ units: ['spearman'] }), noLocks()] })), [mine, theirs] = w.settlements;
    expect(whyNotRecruit(w, mine, spears)).toBe('Spearman is not unlocked yet');
    expect(whyNotRecruit(w, mine, bows), 'another soldier of the same building').toBeNull();
    expect(whyNotRecruit(w, theirs, spears), 'the other side').toBeNull();
    mine.buildings = [];
    expect(whyNotBuild(w, mine, 'barracks')).toBeNull();
  });
  it('a locked building cannot be built, but one that stands already serves its soldiers', () => {
    const w = fight(field({ locked: [lock({ buildings: ['barracks'] }), noLocks()] })), [mine] = w.settlements;
    expect(whyNotRecruit(w, mine, spears)).toBeNull();
    mine.buildings = [];
    expect(applyCommand(w, 0, { type: 'build', settlementId: mine.id, building: 'barracks' })).toBe('Not unlocked yet');
    expect(whyNotRecruit(w, mine, spears), 'unlocked, but with nowhere to train').toContain('Needs a Barracks');
  });
  it('every soldier and building can be locked, settlers and engineers too, and nothing else is affected', () => {
    for (const t of ALL.units) {
      const w = fight(field({ locked: [lock({ units: [t] }), noLocks()] })), [s] = w.settlements;
      s.buildings = ALL.buildings.map((type) => ({ type, progress: 1, improved: 'elite' as const }));
      const can = ALL.units.filter((u) => whyNotRecruit(w, s, u === 'settler' ? 'settlers' : u === 'engineer' ? 'engineers' : { name: '', front: FRONT_TYPES.includes(u) ? u : t === 'footman' ? 'lancer' : 'footman', support: [FRONT_TYPES.includes(u) ? null : u, null] }) === null);
      expect(can).toEqual(ALL.units.filter((u) => u !== t));
    }
    for (const b of ALL.buildings) {
      const w = fight(field({ locked: [lock({ buildings: [b] }), noLocks()] })), [s] = w.settlements;
      s.buildings = [];
      expect(ALL.buildings.filter((x) => whyNotBuild(w, s, x) === null)).toEqual(ALL.buildings.filter((x) => x !== b));
    }
  });
  it('leaves companies already there alone: they are refilled as before', () => {
    const w = fight(field({ locked: [lock({ units: ['archer'] }), noLocks()], companies: [{ id: 'company1', owner: 0, name: 'Lent', front: 'footman', support: ['archer', 'archer'], size: 4, x: 11, y: 20, group: '', free: true }] }));
    const c = w.companies[0];
    c.soldiers = c.soldiers.filter((s) => s.type !== 'archer');
    for (let i = 0; i < 20 * 120; i++) step(w);
    expect(c.soldiers.filter((s) => s.type === 'archer')).toHaveLength(2);
  });
  it('binds the rival too, which makes do with what it has', () => {
    const locked: [Kit, Kit] = [noLocks(), allBut({ units: ['footman'], buildings: ['market', 'quarry'] })];
    const w = createWorld(3, { locked }), ai = new RivalAI(1, 'hard', 3), home = w.settlements.find((s) => s.owner === 0)!.id;
    for (let i = 0; i < 20 * 60 * 6; i++) { step(w); ai.update(w); }
    const armies = w.companies.filter((c) => c.owner === 1 && c.kind === 'army');
    expect(armies.length).toBeGreaterThan(1);
    expect(new Set(armies.flatMap((c) => c.soldiers.map((s) => s.type)))).toEqual(new Set(['captain', 'footman']));
    // Not the player's own town, which may have fallen by now, with a barracks in it.
    const built = new Set(w.settlements.filter((s) => s.owner === 1 && s.id !== home).flatMap((s) => s.buildings.map((b) => b.type)));
    expect(built.size).toBeGreaterThan(0);
    for (const b of built) expect(['market', 'quarry']).toContain(b);
  });
});

const act = (type: string, v: object) => ({ ...newRule(ACTIONS, type), ...v }) as Rule;
const opening = (then: Rule[]): Level['triggers'] => [{ id: 'trigger1', name: 'Gift', on: true, repeat: null, any: false, when: [newRule(CONDITIONS, 'time')].map((r) => ({ ...r, seconds: 1 })), then }];

describe('triggers', () => {
  it('unlock and lock one thing at a time', () => {
    const l = field({ locked: [lock({ units: ['spearman', 'archer'], buildings: ['barracks'] }), noLocks()], triggers: opening([act('unlockUnit', { unit: 'spearman' }), act('unlockBuilding', { side: 1, building: 'walls', is: 'locked' }), act('unlockUnit', { unit: 'lancer' })]) });
    const w = fight(readLevel(packLevel(l))), seen: GameEvent[] = [];
    for (let i = 0; i < 40; i++) { step(w); seen.push(...w.events); }
    expect(w.players[0].locked).toEqual({ units: ['archer'], buildings: ['barracks'] });
    expect(w.players[1].locked).toEqual({ units: [], buildings: ['walls'] });
    // The Lancer was open already: nothing to announce, but still something to take along.
    expect(seen.filter((e) => e.type === 'unlock')).toHaveLength(2);
    expect(w.script!.earned).toEqual({ units: ['spearman', 'lancer'], buildings: [] });
  });
  it('levels from before there were locks have everything open', () => {
    const old = JSON.parse(packLevel(field()));
    delete old.locked;
    expect(readLevel(JSON.stringify(old)).locked).toEqual([noLocks(), noLocks()]);
    old.locked = [{ units: ['dragon'], buildings: [] }, noLocks()];
    expect(() => readLevel(JSON.stringify(old))).toThrow('damaged');
  });
});

describe('in a campaign', () => {
  const realm: Realm = {
    ...REALM, opening: undefined, beats: [], start: { units: ['footman', 'settler', 'engineer'], buildings: ['market', 'sawmill', 'quarry', 'walls'] },
    regions: REALM.regions.map((r) => ({ ...r, owner: r.id === 'home' ? 0 : r.owner, after: undefined, unlocks: undefined, enemy: undefined, ...({ green: { unlocks: { units: ['spearman', 'archer'], buildings: ['barracks'] }, enemy: { units: ['footman'] } }, fen: { unlocks: { units: ['mage', 'priest'] } }, old: { unlocks: { buildings: ['shrine'] } } } as Record<string, Partial<typeof r>>)[r.id] })),
  };
  const c = newCampaign(realm, 'normal');
  const shut = (...open: SoldierType[]) => ALL.units.filter((t) => !open.includes(t));

  it('starts with what the realm allows, and winning a region unlocks its rewards for good', () => {
    const w = createWorld(102, march(realm, c, 'green').setup);
    expect(w.players[0].locked.units).toEqual(shut('footman', 'settler', 'engineer'));
    expect(w.players[1].locked).toEqual({ units: ALL.units.filter((t) => t !== 'footman'), buildings: [] });
    expect(w.settlements[0].buildings, 'no Barracks to begin with').toEqual([]);
    expect(spoils(realm, c, 'green')).toEqual({ units: ['spearman', 'archer'], buildings: ['barracks'] });
    const lost = conclude(march(realm, c, 'green').campaign, false), won = conclude(march(realm, c, 'green').campaign, true);
    expect(locks(realm, lost)).toEqual(locks(realm, c));
    expect(locks(realm, won)).toEqual({ units: shut('footman', 'settler', 'engineer', 'spearman', 'archer'), buildings: ['forge', 'shrine', 'stable', 'hideout'] });
    // Fenwater gives soldiers alone; their Shrine comes from elsewhere.
    expect(locks(realm, conclude(march(realm, won, 'fen').campaign, true))).toEqual({ units: shut('footman', 'settler', 'engineer', 'spearman', 'archer', 'mage', 'priest'), buildings: ['forge', 'shrine', 'stable', 'hideout'] });
  });
  it('keeps what a level unlocked, only when it is won, and adds its locks to those of the campaign', () => {
    const level = field({ locked: [lock({ units: ['footman'] }), lock({ units: ['lancer'] })], triggers: opening([act('unlockUnit', { unit: 'lancer' })]) });
    const b = march(realm, c, 'green', level), w = createWorld(1, b.setup);
    expect(w.players[0].locked.units).toContain('footman');
    expect(w.players[0].locked.units).toContain('archer');
    expect(w.players[1].locked).toEqual(lock({ units: ['lancer'] }));
    for (let i = 0; i < 40; i++) step(w);
    expect(conclude(b.campaign, true, w.script).unlocked).toEqual(lock({ units: ['lancer'] }));
    expect(conclude(b.campaign, false, w.script).unlocked).toEqual(noLocks());
  });
  it('says where to earn things without giving away what lies under fog', () => {
    expect(whereEarned(realm, c, 'units', 'archer')).toBe('Win Greenhollow to unlock');
    expect(whereEarned(realm, c, 'buildings', 'shrine')).toBe('Unlocked later in the campaign');
    expect(whereEarned(realm, c, 'units', 'footman')).toBe('Not available yet');
  });
  it('changes nothing until the realm says what to start with', () => {
    expect(locks({ ...realm, start: undefined }, c)).toEqual(noLocks());
    expect(problems({ ...realm, start: undefined }).join()).toContain('everything is open');
  });
  it('reports what nothing unlocks', () => {
    expect(problems(realm)).toEqual([...shut('footman', 'settler', 'engineer', 'spearman', 'archer', 'mage', 'priest').map((t) => `Nothing unlocks the ${UNITS[t].label}`), 'Nothing unlocks the Forge', 'Nothing unlocks the Stable', 'Nothing unlocks the Hideout']);
    expect(problems(realm, [field({ triggers: opening([act('unlockUnit', { unit: 'lancer' })]) })])).not.toContain('Nothing unlocks the Lancer');
  });
  it('is saved, and saves from before have everything open', () => {
    const won = { ...conclude(march(realm, c, 'green').campaign, true), unlocked: lock({ units: ['lancer'] }) }, b = march(realm, won, 'mid', field());
    const match = { world: createWorld(1, b.setup), ai: new RivalAI(1, 'normal', 1).memory(), camera: { x: 1, y: 1, zoom: 32 } };
    const json = encode({ difficulty: 'normal', campaign: b.campaign, match }, 5), back = decode(json);
    expect(back.match!.world.players[0].locked).toEqual(match.world.players[0].locked);
    expect(back.campaign).toEqual(refit(REALM, b.campaign));
    const old = JSON.parse(json);
    old.version = 4;
    delete old.campaign.unlocked; delete old.match.world.script.earned;
    for (const p of old.match.world.players) delete p.locked;
    const was = decode(JSON.stringify(old));
    expect([was.campaign!.unlocked, was.match!.world.players[0].locked, was.match!.world.script!.earned]).toEqual([noLocks(), noLocks(), noLocks()]);
    // What regions give follows from holding them, so an old campaign is owed nothing.
    expect(locks(realm, was.campaign!).units).not.toContain('archer');
  });
});
