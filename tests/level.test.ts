import { describe, expect, it } from 'vitest';
import { levelFor, levels } from '../src/game/levels';
import { SaveError, decode, encode } from '../src/game/save';
import { RivalAI } from '../src/sim/ai';
import { checkScript, ACTIONS, CONDITIONS, type Level, LevelError, type Rule, type Trigger, newRule, packLevel, readLevel } from '../src/sim/level';
import { blankLevel, freshId, generatedLevel, namesIn, problemsIn, resize, slug } from '../src/sim/leveltools';
import { step } from '../src/sim/step';
import { type GameEvent, Terrain, type World } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { GOLD, conclude, march, newCampaign, problems, tribute } from '../src/world/campaign';
import { REALM } from '../src/world/realm';

/** An open field: a town for each side, a band of wolves and three areas. No general, so nothing moves unless told to. */
const field = (over: Partial<Level> = {}): Level => ({
  ...blankLevel('t', 'Test', 64, 40), rival: false,
  towns: [{ id: 'town1', owner: 0, name: 'West', x: 8, y: 20, level: 2, buildings: ['barracks'] }, { id: 'town2', owner: 1, name: 'East', x: 55, y: 20, level: 1, buildings: [] }],
  sites: [{ id: 'site1', owner: 2, kind: 'gold', x: 30, y: 6 }],
  companies: [
    { id: 'company1', owner: 0, name: 'Guard', front: 'footman', support: ['archer', null], size: 4, x: 14, y: 20, group: 'guard', free: true },
    { id: 'company2', owner: 1, name: 'Watch', front: 'footman', support: [null, null], size: 4, x: 48, y: 30, group: 'watch', free: false },
  ],
  areas: [{ id: 'area1', name: 'Middle', x: 28, y: 16, w: 8, h: 8 }, { id: 'area2', name: 'North', x: 28, y: 2, w: 8, h: 6 }, { id: 'area3', name: 'Far east', x: 50, y: 30, w: 8, h: 8 }],
  goals: [{ id: 'goal1', text: 'Hold the middle', optional: false, hidden: true }],
  ...over,
});
const on = (type: string, v: Partial<Rule> = {}) => ({ ...newRule(CONDITIONS, type), ...v }) as Rule;
const act = (type: string, v: Partial<Rule> = {}) => ({ ...newRule(ACTIONS, type), ...v }) as Rule;
const trigger = (id: string, when: Rule[], then: Rule[], over: Partial<Trigger> = {}): Trigger => ({ id, name: id, on: true, repeat: null, any: false, when, then, ...over });
const start = (l: Level) => createWorld(l.seed, { level: l });
/** Play on, returning everything that happened. */
const run = (w: World, seconds: number, ai?: RivalAI): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < seconds * 20 && w.winner === null; i++) { step(w); ai?.update(w); out.push(...w.events); }
  return out;
};
const fired = (w: World, id: string) => w.script!.triggers.find((t) => t.id === id)!.times;
const group = (w: World, name: string) => { const ids = w.script!.groups.find((g) => g.name === name)?.ids ?? []; return w.companies.filter((c) => ids.includes(c.id)); };

describe('level files', () => {
  it('come back exactly as they were written, with ground readable by eye', () => {
    const l = generatedLevel('mid', 'Midvale', 104, 'vale', 'medium');
    l.triggers = Object.keys(CONDITIONS).map((c, i) => trigger(`trigger${i}`, [on(c)], Object.keys(ACTIONS).map((a) => act(a))));
    expect(readLevel(packLevel(l))).toEqual({ ...l, companies: l.companies.map((c) => ({ ...c, tough: 1 })) });
    expect(JSON.parse(packLevel(l)).terrain[0]).toMatch(/^[.fh~^=:]{96}$/);
  });

  it('start a battle with everything a generated one has', () => {
    for (const r of REALM.regions) {
      const l = generatedLevel(r.id, r.name, r.seed, r.biome, r.size), w = start(l), o = createWorld(r.seed, { biome: r.biome, size: r.size });
      expect(w.map).toEqual(o.map);
      const towns = (q: World) => q.settlements.map(({ id: _, ...s }) => s);
      expect(towns(w)).toEqual(towns(o));
      expect(w.sites.map((s) => [s.kind, s.x, s.y, s.owner])).toEqual(o.sites.map((s) => [s.kind, s.x, s.y, s.owner]));
      expect(w.companies.map((c) => [c.owner, c.kind, c.name, c.soldiers.map((s) => s.type)])).toEqual(o.companies.map((c) => [c.owner, c.kind, c.name, c.soldiers.map((s) => s.type)]));
      expect(problemsIn(l), r.id).toEqual([]);
    }
  });

  it('are refused with a readable reason when damaged or tampered with', () => {
    const good = packLevel(field({ triggers: [trigger('trigger1', [on('time')], [act('say', { text: 'Hello' })])] }));
    const bend = (f: (m: any) => void) => { const m = JSON.parse(good); f(m); return JSON.stringify(m); };
    const bad: Record<string, string> = {
      'not json': 'x', null: 'null', foreign: '{}', newer: bend((m) => { m.version = 9; }), 'short ground': bend((m) => { m.terrain.pop(); }), 'odd ground': bend((m) => { m.terrain[3] = 'zzz'; }),
      'wide letters': bend((m) => { m.terrain[3] = '\u{1F600}'.repeat(32); }), huge: bend((m) => { m.w = 1e6; }), 'off the map': bend((m) => { m.towns[0].x = 900; }),
      'inherited unit': bend((m) => { m.companies[0].front = 'constructor'; }), 'unknown action': bend((m) => { m.triggers[0].then[0].type = 'toString'; }),
      'bad value': bend((m) => { m.triggers[0].when[0].seconds = 'soon'; }), 'long words': bend((m) => { m.triggers[0].then[0].text = 'a'.repeat(9999); }),
      'shared id': bend((m) => { m.towns[1].id = 'town1'; }), 'bad id': bend((m) => { m.id = '../x'; }), 'no list': bend((m) => { delete m.areas; }), 'null trigger': bend((m) => { m.triggers = [null]; }),
    };
    for (const [name, json] of Object.entries(bad)) expect(() => readLevel(json), name).toThrow(LevelError);
    // A field added to the game later takes its usual value.
    expect(readLevel(bend((m) => { delete m.triggers[0].then[0].wait; })).triggers[0].then[0].wait).toBe(true);
  });

  it('the ones built into the game have no mistakes', () => {
    const all = levels();
    expect(all.filter((e) => e.problem).map((e) => `${e.id}: ${e.problem}`)).toEqual([]);
    const regions = REALM.regions.map((r) => r.id);
    for (const e of all) expect(problemsIn(e.level!, regions).filter((p) => p.bad), e.id).toEqual([]);
    expect(problems(REALM, all.map((e) => e.level!))).toEqual([]);
    expect(levelFor('no such region')).toBe(null);
  });
});

describe('triggers', () => {
  it('fire once when all conditions hold, or any, and not while switched off', () => {
    const w = start(field({ triggers: [
      trigger('now', [], [act('counter', { counter: 'n', n: 1 })]),
      trigger('both', [on('time', { seconds: 1 }), on('time', { seconds: 3 })], [act('counter', { counter: 'n', n: 10 })]),
      trigger('either', [on('time', { seconds: 1 }), on('time', { seconds: 3 })], [act('counter', { counter: 'n', n: 100 })], { any: true }),
      trigger('off', [], [act('counter', { counter: 'n', n: 1000 })], { on: false }),
    ] }));
    const n = () => w.script!.counters[0].n;
    step(w); expect(n()).toBe(1);
    run(w, 2); expect(n()).toBe(101);
    run(w, 2); expect(n()).toBe(111);
    run(w, 5); expect(n()).toBe(111);
  });

  it('repeat, wait between actions, and switch one another', () => {
    const w = start(field({ triggers: [
      trigger('waves', [on('time', { seconds: 2 })], [act('counter', { counter: 'waves' })], { repeat: 3 }),
      trigger('slow', [], [act('flag', { flag: 'a' }), act('wait', { seconds: 4 }), act('flag', { flag: 'b' }), act('wait', { seconds: 2 }), act('flag', { flag: 'a', is: 'unset' })]),
      trigger('stop', [on('counter', { counter: 'waves', n: 3 })], [act('trigger', { trigger: 'waves', is: 'off' })]),
      trigger('later', [on('after', { trigger: 'stop', seconds: 2 })], [act('trigger', { trigger: 'slow', is: 'on' })]),
    ] }));
    run(w, 3); expect(w.script!.flags).toEqual(['a']);
    run(w, 2); expect(w.script!.flags).toEqual(['a', 'b']);
    run(w, 2); expect(w.script!.flags).toEqual(['b']);
    // Waves at 2, 5 and 8 seconds, then none. The stop at 8 restarts the slow one at 10.
    run(w, 2); expect(fired(w, 'slow')).toBe(1);
    run(w, 2); expect([w.script!.flags.sort(), fired(w, 'slow')]).toEqual([['a', 'b'], 2]);
    run(w, 20); expect(fired(w, 'waves')).toBe(3);
  });

  it('notice companies in areas, settlements and sites held, and a group that has fallen', () => {
    const w = start(field({ triggers: [
      trigger('in', [on('sideInArea', { area: 'area1' })], []), trigger('two', [on('sideInArea', { area: 'area1', n: 2 })], []), trigger('mine', [on('groupInArea', { group: 'guard', area: 'area1' })], []),
      trigger('theirs', [on('groupInArea', { group: 'watch', area: 'area1' })], []), trigger('held', [on('holdsTown', { town: 'town2' })], []), trigger('site', [on('holdsSite', { site: 'site1' })], []),
      trigger('fell', [on('groupLost', { group: 'watch' })], []), trigger('never', [on('groupLost', { group: 'nobody' })], []), trigger('few', [on('count', { side: 1, what: 'companies', cmp: 'most', n: 0 })], []),
      trigger('rich', [on('gold', { n: 5000 })], []), trigger('gone', [on('sideInArea', { area: 'no such area' })], []),
      trigger('send', [on('time', { seconds: 1 })], [act('march', { group: 'guard', area: 'area1' })]),
    ] }));
    step(w);
    for (const id of ['in', 'two', 'mine', 'theirs', 'held', 'site', 'fell', 'never', 'few', 'rich', 'gone']) expect(fired(w, id), id).toBe(0);
    run(w, 20);
    expect(['in', 'two', 'mine', 'theirs'].map((id) => fired(w, id))).toEqual([1, 0, 1, 0]);
    w.settlements[1].owner = 0; w.settlements[0].owner = 1; w.sites[0].owner = 0; w.players[0].gold = 6000;
    run(w, 1);
    expect(['held', 'site', 'rich', 'fell', 'few'].map((id) => fired(w, id))).toEqual([1, 1, 1, 0, 0]);
    w.companies = w.companies.filter((c) => c.owner !== 1);
    run(w, 1);
    expect(['fell', 'few', 'never', 'gone'].map((id) => fired(w, id))).toEqual([1, 1, 0, 0]);
  });

  it('send in companies of every kind on open ground, apart from one another', () => {
    const l = field({ triggers: [trigger('go', [], [
      act('spawn', { side: 1, n: 5, front: 'lancer', support1: 'archer', support2: '', area: 'area1', group: 'riders', name: 'Riders' }),
      act('spawn', { side: 2, n: 2, front: 'wolf', size: 6, area: 'area2', group: 'pack' }), act('spawn', { side: 0, n: 1, front: 'settler', area: 'area3' }),
    ])] });
    for (let x = 28; x < 32; x++) for (let y = 16; y < 24; y++) l.terrain[y * 64 + x] = Terrain.Water;
    const w = start(l);
    step(w);
    const riders = group(w, 'riders');
    expect(riders.map((c) => [c.name, c.kind, c.soldiers.length, c.owner])).toEqual(Array(5).fill(['Riders', 'army', 6, 1]));
    for (const c of riders) expect(w.map.terrain[Math.floor(c.y) * 64 + Math.floor(c.x)]).toBe(Terrain.Grass);
    expect(group(w, 'pack').map((c) => [c.kind, c.soldiers.length])).toEqual([['monster', 6], ['monster', 6]]);
    expect(w.companies.filter((c) => c.kind === 'settler').length).toBe(1);
    for (const c of riders) for (const o of riders) if (o.id > c.id) expect(Math.hypot(c.x - o.x, c.y - o.y)).toBeGreaterThan(1);
  });

  it('command companies that Crimson\'s general then leaves alone, until they are handed over', () => {
    const l = field({ rival: true, gold: [450, 0], triggers: [trigger('free', [on('time', { seconds: 60 })], [act('release', { group: 'watch' })])] });
    const w = start(l), ai = new RivalAI(1, 'hard', 3), c = group(w, 'watch')[0], { x, y } = c;
    run(w, 59, ai);
    expect([c.x, c.y, c.order.type]).toEqual([x, y, 'hold']);
    expect(w.players[1].companyCount).toBe(w.companies.filter((q) => q.owner === 1).length - 1);
    run(w, 30, ai);
    expect(Math.hypot(c.x - x, c.y - y)).toBeGreaterThan(2);
  });

  it('give orders that a company takes up again after it has broken and rallied', () => {
    const w = start(field({ triggers: [trigger('go', [], [act('attack', { group: 'watch', town: 'town1' })])] }));
    run(w, 2);
    const c = group(w, 'watch')[0];
    expect(c.order).toEqual({ type: 'attackSettlement', settlementId: w.settlements[0].id });
    c.morale = 1; c.state = 'routing'; c.order = { type: 'hold' }; c.path = [];
    const seen = run(w, 30);
    expect(seen.some((e) => e.type === 'rally')).toBe(true);
    expect(c.order.type).toBe('attackSettlement');
  });

  it('can make beasts raid a settlement, which answers them, while those at a lair are still left alone', () => {
    const pack = { owner: 2 as const, name: '', front: 'wolf' as const, support: [null, null] as [null, null], size: 8, free: true };
    const l = field({ companies: [{ ...pack, id: 'company1', x: 30, y: 20, group: 'pack' }], triggers: [trigger('go', [], [act('attack', { group: 'pack', town: 'town1' })]), trigger('hit', [on('townHit', { town: 'town1' })], [])] });
    const w = start(l), seen = run(w, 90);
    expect(seen.some((e) => e.type === 'projectile'), 'the watchtower shoots').toBe(true);
    expect(fired(w, 'hit')).toBe(1);
    const lair = start(field({ companies: [{ ...pack, id: 'company1', x: 14, y: 20, group: '' }] }));
    expect(run(lair, 20).some((e) => e.type === 'projectile' || e.type === 'settlementHit')).toBe(false);
  });

  it('let the battle go on while someone speaks, and hold the rest of the trigger until it has been said', () => {
    const w = start(field({ triggers: [trigger('talk', [], [act('say', { speaker: 'Harl', text: 'One', wait: true }), act('say', { speaker: 'Maud', text: 'Two', wait: true }), act('flag', { flag: 'said' })]), trigger('other', [on('time', { seconds: 2 })], [act('flag', { flag: 'other' })])], conquest: false }));
    run(w, 3);
    expect(w.script!.saying.map((s) => s.text)).toEqual(['One']);
    expect(w.script!.flags).toEqual(['other']);
    checkScript(JSON.parse(JSON.stringify(w.script)), 'script');
    w.script!.saying.shift(); run(w, 1);
    expect(w.script!.saying.map((s) => s.text)).toEqual(['Two']);
    w.script!.saying.shift(); run(w, 1);
    expect(w.script!.flags).toContain('said');
  });

  it('let news cut off older talk, without losing what else that trigger does', () => {
    const talk = (id: string, seconds: number, ...lines: string[]) => trigger(id, [on('time', { seconds })], [...lines.map((text) => act('say', { speaker: 'Harl', text, wait: true })), act('flag', { flag: id })]);
    const w = start(field({ triggers: [talk('chat', 0, 'One', 'Two', 'Three'), talk('news', 5, 'Troll')], conquest: false }));
    run(w, 4); expect(w.script!.saying.map((s) => s.text)).toEqual(['One']);
    run(w, 3); expect(w.script!.saying.map((s) => s.text)).toEqual(['Troll']);
    expect(w.script!.flags).toEqual(['chat']);
    const both = start(field({ triggers: [talk('a', 0, 'One'), talk('b', 1, 'Two')], conquest: false }));
    run(both, 5); expect(both.script!.saying.map((s) => s.text)).toEqual(['One', 'Two']);
  });

  it('speak, reveal, look, change objectives, gold, sides and settlements', () => {
    const w = start(field({ triggers: [trigger('all', [on('time', { seconds: 1 })], [
      act('say', { speaker: 'Scout', text: 'Riders!', wait: false }), act('look', { area: 'area2' }), act('reveal', { area: 'area3', seconds: 5 }),
      act('goal', { goal: 'goal1', state: 'open' }), act('gold', { side: 0, n: 500 }), act('gold', { side: 1, n: -99999 }), act('turncoat', { group: 'watch', side: 0 }), act('giveTown', { town: 'town2', side: 2 }),
    ])], conquest: false }));
    expect(w.script!.goals[0].state).toBe('hidden');
    const far = 33 * 64 + 53;
    const seen = run(w, 2), kinds = seen.map((e) => e.type);
    expect(kinds).toEqual(expect.arrayContaining(['look', 'goal', 'settlementCaptured']));
    expect(w.script!.saying).toEqual([{ speaker: 'Scout', text: 'Riders!', from: 'all' }]);
    expect(w.players[0].visible[far]).toBe(1);
    expect(w.players[0].gold).toBeGreaterThan(940);
    expect(w.players[1].gold).toBeLessThan(5);
    expect(group(w, 'watch')[0].owner).toBe(0);
    expect([w.settlements[1].owner, w.settlements[1].hp]).toEqual([2, w.settlements[1].maxHp]);
    group(w, 'watch')[0].x = 20;
    run(w, 8);
    expect([w.players[0].visible[far], w.players[0].explored[far]]).toEqual([0, 1]);
  });

  it('reveal a round patch that takes in the corners of its area', () => {
    const level = field({ triggers: [trigger('show', [on('time', { seconds: 1 })], [act('reveal', { area: 'area3', seconds: 0 })])], conquest: false });
    const w = start(level), a = level.areas.find((q) => q.id === 'area3')!;
    run(w, 2);
    const shown = (x: number, y: number) => w.players[0].explored[Math.floor(y) * w.map.w + Math.floor(x)] === 1;
    expect([shown(a.x, a.y), shown(a.x + a.w - 1, a.y + a.h - 1)]).toEqual([true, true]);
    // Past the middle of a side it bulges beyond the area; past a corner it does not.
    expect([shown(a.x - 1, a.y + a.h / 2), shown(a.x - 2, a.y - 2)]).toEqual([true, false]);
  });

  it('end the battle, with the usual rule on or off', () => {
    const w = start(field({ triggers: [trigger('end', [on('time', { seconds: 2 })], [act('win'), act('lose')])] }));
    expect(run(w, 10).at(-1)).toEqual({ type: 'victory', winner: 0 });
    const bare = field({ towns: [], companies: field().companies });
    expect(run(start({ ...bare, conquest: false }), 5).some((e) => e.type === 'victory')).toBe(false);
    const gone = start(field()); gone.settlements[1].owner = 0;
    run(gone, 2);
    expect(gone.winner).toBe(0);
  });

  it('survive references to things that are gone', () => {
    const w = start(field({ triggers: [trigger('odd', Object.keys(CONDITIONS).map((c) => on(c)), Object.keys(ACTIONS).filter((a) => a !== 'win' && a !== 'lose').map((a) => act(a)), { any: true, repeat: 0 })] }));
    run(w, 5);
    expect(fired(w, 'odd')).toBeGreaterThan(5);
    expect(w.script!.queue.length).toBeLessThanOrEqual(500);
  });
});

describe('a level being fought', () => {
  const busy = () => field({ rival: true, triggers: [
    trigger('waves', [on('time', { seconds: 5 })], [act('spawn', { n: 2, area: 'area3', group: 'wave', support1: 'archer' }), act('wait', { seconds: 3 }), act('attack', { group: 'wave', town: 'town1' }), act('counter', { counter: 'c' })], { repeat: 20 }),
    trigger('reveal', [], [act('reveal', { area: 'area1', seconds: 0 }), act('flag', { flag: 'seen' }), act('say', { text: 'Hold fast' })]),
  ] });
  const pack = (w: World, ai: RivalAI) => encode({ difficulty: 'normal', campaign: null, match: { world: w, ai: ai.memory(), camera: { x: 10, y: 12, zoom: 34 } } }, 1000);

  it('is saved in the middle of its script and plays on exactly', () => {
    const w = start(busy()), ai = new RivalAI(1, 'normal', 1);
    run(w, 26, ai); // between the second wave and its order
    expect(w.script!.queue.length).toBe(1);
    const back = decode(pack(w, ai)).match!, twin = new RivalAI(1, 'normal', 1);
    twin.recall(back.ai);
    expect(back.world).toEqual({ ...w, events: [] });
    run(w, 90, ai); run(back.world, 90, twin);
    expect(fired(w, 'waves')).toBeGreaterThan(3);
    expect(pack(back.world, twin)).toBe(pack(w, ai));
    const bad = JSON.parse(pack(w, ai));
    bad.match.world.script.triggers[0].then[0].type = 'constructor';
    expect(() => decode(JSON.stringify(bad))).toThrow(SaveError);
  });

  it('takes the place of a region\'s battlefield, and keeps its flags with the campaign when won', () => {
    const c0 = newCampaign(REALM, 'normal'), c = { ...c0, owners: { ...c0.owners, home: 0 as const, green: 0 as const, fen: 0 as const }, flags: ['met'] }, level = field({ region: 'mid', gold: [300, 700], triggers: [trigger('f', [on('flag', { flag: 'met' })], [act('flag', { flag: 'bridge' }), act('flag', { flag: 'met', is: 'unset' })])] });
    const b = march(REALM, c, 'mid', level), w = createWorld(b.seed, b.setup);
    expect([w.map.w, w.players[0].gold, w.players[1].gold]).toEqual([64, 300 + tribute(REALM, c), 700]);
    run(w, 1);
    expect(conclude(b.campaign, true, w.script).flags).toEqual(['bridge']);
    expect(conclude(b.campaign, false, w.script).flags).toEqual(['met']);
    expect(march(REALM, c, 'mid').setup.gold![0]).toBe(GOLD + tribute(REALM, c));
  });
});

describe('level tools', () => {
  it('find mistakes and say where they are', () => {
    expect(problemsIn(field())).toEqual([]);
    const says = (over: Partial<Level>, regions?: string[]) => problemsIn(field(over), regions).map((p) => p.text).join('\n');
    expect(says({ towns: [] })).toMatch(/Azure has no settlement/);
    expect(says({ conquest: false })).toMatch(/never be won/);
    expect(says({ region: 'x' }, ['mid'])).toMatch(/no region "x"/);
    expect(says({ triggers: [trigger('a', [on('sideInArea')], [act('say')])] })).toMatch(/needs an area[\s\S]*has no words/);
    expect(says({ triggers: [trigger('a', [on('groupLost', { group: 'ghosts' })], [act('march', { group: 'guard', area: 'area9' })])] })).toMatch(/group "ghosts", which has no companies[\s\S]*an area that is gone/);
    expect(says({ triggers: [trigger('a', [on('flag', { flag: 'x' })], [], { on: false })] })).toMatch(/flag "x"[\s\S]*does nothing yet[\s\S]*nothing switches it on/);
    const split = field();
    for (let y = 0; y < 40; y++) split.terrain[y * 64 + 40] = Terrain.Water;
    expect(problemsIn(split)[0]).toEqual({ text: '"East" cannot be reached from Azure\'s start', bad: true, at: { list: 'towns', id: 'town2' } });
  });

  it('resize without losing anything, name things, and list names in use', () => {
    const l = field({ triggers: [trigger('a', [on('flag', { flag: 'x' })], [act('spawn', { group: 'wave', area: 'area1' })])] }), s = resize(l, 40, 30);
    expect([s.towns.length, s.companies.length, s.areas.length, s.terrain.length]).toEqual([2, 2, 3, 1200]);
    expect(() => readLevel(packLevel(s))).not.toThrow();
    expect(resize(resize(l, 80, 50), 64, 40)).toEqual(l);
    expect([namesIn(l, 'group'), namesIn(l, 'flag'), freshId(l, 'areas')]).toEqual([['guard', 'watch', 'wave'], ['x'], 'area4']);
    expect([slug('Hold the Ford!'), slug('   '), slug('Élan Vital')]).toEqual(['hold-the-ford', 'level', 'elan-vital']);
  });
});

describe('River Watch, the example level', () => {
  const play = (hand: RivalAI | null) => {
    const w = start(levels().find((e) => e.id === 'river-watch')!.level!);
    while (w.winner === null && w.tick < 20 * 900) { step(w); hand?.update(w); }
    return w;
  };
  it('is won by a player who builds and fights', () => { for (const seed of [1, 2, 3]) expect(play(new RivalAI(0, 'normal', seed)).winner).toBe(0); });
  it('is lost by one who does nothing', () => { expect(play(null).winner).toBe(1); });
});

it('warns when one trigger sends enemies to the same place', () => {
  const l = field({ triggers: [trigger('trigger1', [on('time')], [act('spawn', { side: 1, area: 'area1' }), act('spawn', { side: 2, front: 'ogre', area: 'area1' })])] });
  expect(problemsIn(l).map((p) => p.text).join()).toContain('fight each other');
});
