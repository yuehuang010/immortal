import { describe, expect, it } from 'vitest';
import { SaveError, decode, encode } from '../src/game/save';
import { RivalAI } from '../src/sim/ai';
import { step } from '../src/sim/step';
import type { World } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { march, newCampaign } from '../src/world/campaign';
import { REALM } from '../src/world/realm';

const play = (w: World, ais: RivalAI[], minutes: number) => { for (let i = 0; i < minutes * 1200 && w.winner === null; i++) { step(w); for (const a of ais) a.update(w); } };
const pack = (w: World, ai: RivalAI) => encode({ difficulty: 'normal', campaign: null, match: { world: w, ai: ai.memory(), camera: { x: 10, y: 12, zoom: 34 } } }, 1000);

describe('saving', () => {
  it('a loaded match plays on exactly as the original would have', () => {
    let fights = 0, recruits = 0, missions = 0;
    for (const [seed, minutes] of [[3, 1], [7, 4], [11, 8], [19, 10]]) {
      const w = createWorld(seed), azure = new RivalAI(0, 'normal', seed), crimson = new RivalAI(1, 'normal', seed);
      play(w, [azure, crimson], minutes);
      fights += w.companies.filter((c) => c.state === 'fighting').length;
      recruits += w.companies.filter((c) => c.mustering).length;
      const saved = decode(pack(w, crimson)).match!;
      const twins = [new RivalAI(0, 'normal', seed), new RivalAI(1, 'normal', seed)];
      twins[0].recall(decode(pack(w, azure)).match!.ai);
      twins[1].recall(saved.ai);
      missions += saved.ai.missions.length;
      play(w, [azure, crimson], 3);
      play(saved.world, twins, 3);
      expect(saved.world.tick).toBe(w.tick);
      expect(pack(saved.world, twins[1]), `seed ${seed}`).toBe(pack(w, crimson));
    }
    // Otherwise the comparison above proves little.
    expect(fights).toBeGreaterThan(0);
    expect(recruits).toBeGreaterThan(0);
    expect(missions).toBeGreaterThan(0);
  }, 60000);

  it('keeps every number: none of the state is lost to JSON', () => {
    const w = createWorld(5), ai = new RivalAI(1, 'normal', 5);
    play(w, [ai], 6);
    const walk = (v: unknown, at: string): void => {
      if (typeof v === 'number') expect(Number.isFinite(v), at).toBe(true);
      expect(v, at).not.toBe(undefined);
      if (v && typeof v === 'object' && !(v instanceof Uint8Array)) for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
    };
    walk(w, 'world');
    expect(decode(pack(w, ai)).match!.world).toEqual({ ...w, events: [] });
  });

  it('keeps the kind of land a battle is fought on, and takes older saves without one for a valley', () => {
    const w = createWorld(5, { biome: 'marsh' }), ai = new RivalAI(1, 'normal', 5);
    expect(decode(pack(w, ai)).match!.world.map.biome).toBe('marsh');
    const { biome: _, ...before } = w.map;
    expect(decode(pack({ ...w, map: before }, ai)).match!.world.map.biome).toBe(undefined);
    expect(() => decode(pack({ ...w, map: { ...w.map, biome: 'lava' as never } }, ai))).toThrow(SaveError);
  });

  it('refuses damaged, foreign and tampered files with a readable reason', () => {
    const w = createWorld(5), good = pack(w, new RivalAI(1, 'normal', 5));
    const bend = (f: (m: any) => void) => { const m = JSON.parse(good); f(m); return JSON.stringify(m); };
    const bad: Record<string, string> = {
      empty: '', 'not json': 'hello', null: 'null', foreign: '{"a":1}', 'cut short': good.slice(0, -200),
      newer: bend((m) => { m.version = 99; }), older: bend((m) => { m.version = 0.5; }),
      'no world': bend((m) => { delete m.match.world; }), 'short map': bend((m) => { m.match.world.map.terrain.bytes = 'AAAA'; }),
      'unknown unit': bend((m) => { m.match.world.companies[0].design.front = '<img src=x>'; }),
      'inherited name': bend((m) => { m.match.world.companies[0].soldiers[0].type = 'constructor'; }),
      'off the map': bend((m) => { m.match.world.companies[0].x = 1e6; }), 'lost number': bend((m) => { m.match.world.players[0].gold = null; }),
      'bad state': bend((m) => { m.match.world.companies[0].state = '" onclick="x'; }), 'empty company': bend((m) => { m.match.world.companies[0].soldiers = []; }),
      'bad base64': bend((m) => { m.match.world.players[0].explored.bytes = '***'; }),
    };
    for (const [name, json] of Object.entries(bad)) expect(() => decode(json), name).toThrow(SaveError);
    expect(() => decode(good)).not.toThrow();
  });

  it('carries a campaign, alone or with its battle', () => {
    const start = newCampaign(REALM, 'hard'), fresh = { ...start, owners: { ...start.owners, home: 0 as const } }, { campaign, seed, setup } = march(REALM, fresh, 'fen');
    expect(decode(encode({ difficulty: 'hard', campaign: fresh, match: null }, 5)).campaign).toEqual(fresh);
    const match = { world: createWorld(seed, setup), ai: new RivalAI(1, 'hard', seed).memory(), camera: { x: 1, y: 1, zoom: 34 } };
    const back = decode(encode({ difficulty: 'hard', campaign, match }, 5));
    expect(back.campaign).toEqual(campaign);
    expect(back.match!.world.map.w).toBe(match.world.map.w);
    const bad = (c: unknown, m: unknown = null) => () => decode(encode({ difficulty: 'hard', campaign: c as never, match: m as never }, 5));
    expect(bad(null)).toThrow(SaveError);
    expect(bad(campaign), 'a battle without its match').toThrow(SaveError);
    expect(bad(fresh, match), 'a match without its battle').toThrow(SaveError);
    expect(bad({ ...fresh, owners: { home: 9 } })).toThrow(SaveError);
    expect(bad({ ...fresh, realm: 'other' })).toThrow('different world map');
    expect(bad({ ...campaign, battle: 'gone' }, match)).toThrow('no longer on the world map');
  });

  it('still reads saves from before campaigns existed', () => {
    const w = createWorld(5), ai = new RivalAI(1, 'normal', 5), { match, campaign, ...rest } = JSON.parse(pack(w, ai));
    const old = decode(JSON.stringify({ ...rest, ...match, version: 1 }));
    expect([old.version, old.campaign]).toEqual([6, null]);
    expect(old.match!.world).toEqual({ ...w, events: [] });
    // Version 2 knew campaigns, but not raids or turning aside.
    const two = JSON.parse(pack(w, ai));
    two.version = 2;
    delete two.match.world.script;
    for (const t of two.match.world.settlements) delete t.raided;
    for (const c of two.match.world.companies) delete c.after;
    expect(decode(JSON.stringify(two)).match!.world).toEqual({ ...w, events: [] });
  });
});
