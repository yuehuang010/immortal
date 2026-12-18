// What the level editor needs to know about levels, without any of its screens.
import { LEVELS, TOWN_HALF, UNITS } from './data';
import { ACTIONS, CONDITIONS, type Field, type Level, type Rule, type RuleType, isBand, isWorker } from './level';
import { noLocks } from './locks';
import type { Biome, MapSize } from './mapgen';
import { findPath, passable } from './path';
import { NEUTRAL, Terrain, type PlayerId } from './types';
import { createWorld } from './world';

export const SIDES: Record<PlayerId, string> = { 0: 'Azure', 1: 'Crimson', 2: 'Wilds' };
export type Listed = 'towns' | 'sites' | 'companies' | 'areas' | 'goals' | 'triggers';
const PREFIX: Record<Listed, string> = { towns: 'town', sites: 'site', companies: 'company', areas: 'area', goals: 'goal', triggers: 'trigger' };

/** An id nothing in the level has. */
export function freshId(l: Level, list: Listed): string {
  const used = new Set(l[list].map((q) => q.id));
  for (let n = l[list].length + 1; ; n++) if (!used.has(`${PREFIX[list]}${n}`)) return `${PREFIX[list]}${n}`;
}
export const slug = (name: string) => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'level';

export function blankLevel(id: string, name: string, w: number, h: number): Level {
  return {
    id, name, about: '', region: null, w, h, terrain: new Uint8Array(w * h), seed: 1, gold: [450, 450], conquest: true, rival: true, locked: [noLocks(), noLocks()],
    towns: [], sites: [], companies: [], areas: [], goals: [], triggers: [],
  };
}

/** A generated battlefield, taken apart so that it can be edited. Everything starts on the tile it would have started on. */
export function generatedLevel(id: string, name: string, seed: number, biome: Biome, size: MapSize, gold: [number, number] = [450, 450]): Level {
  const w = createWorld(seed, { biome, size }), l = blankLevel(id, name, w.map.w, w.map.h), tile = Math.floor;
  l.terrain = w.map.terrain.slice();
  l.biome = biome;
  l.seed = seed; l.gold = gold;
  w.settlements.forEach((s, i) => l.towns.push({ id: `town${i + 1}`, owner: s.owner, name: s.name, x: tile(s.x), y: tile(s.y), level: s.level, buildings: s.buildings.map((b) => b.type) }));
  w.sites.forEach((s, i) => l.sites.push({ id: `site${i + 1}`, owner: s.owner, kind: s.kind, x: tile(s.x), y: tile(s.y) }));
  w.companies.forEach((c, i) => l.companies.push({
    id: `company${i + 1}`, owner: c.owner, name: c.kind === 'monster' ? '' : c.name, front: c.design.front, support: c.design.support, size: isBand(c.design.front) ? c.rosterSize : 4,
    x: tile(c.x), y: tile(c.y), group: '', free: true,
  }));
  return l;
}

/** The same level on a larger or smaller field, growing or shrinking on the right and at the bottom. What no longer fits is moved inside. */
export function resize(l: Level, w: number, h: number): Level {
  const terrain = new Uint8Array(w * h);
  for (let y = 0; y < Math.min(h, l.h); y++) for (let x = 0; x < Math.min(w, l.w); x++) terrain[y * w + x] = l.terrain[y * l.w + x];
  const move = <T extends { x: number; y: number }>(edge: number) => (q: T): T => ({ ...q, x: Math.max(edge, Math.min(w - 1 - edge, q.x)), y: Math.max(edge, Math.min(h - 1 - edge, q.y)) });
  return {
    ...l, w, h, terrain, towns: l.towns.map(move(2)), sites: l.sites.map(move(0)), companies: l.companies.map(move(0)),
    areas: l.areas.map((a) => { const x = Math.min(a.x, w - 1), y = Math.min(a.y, h - 1); return { ...a, x, y, w: Math.min(a.w, w - x), h: Math.min(a.h, h - y) }; }),
  };
}

/** Every group, flag or counter named anywhere in the level. */
export function namesIn(l: Level, kind: 'group' | 'flag' | 'counter'): string[] {
  const out = new Set<string>(kind === 'group' ? l.companies.map((c) => c.group) : []);
  for (const { rule, field } of rulesOf(l)) if (field.kind === kind) out.add(String(rule[field.key]));
  out.delete('');
  return [...out].sort();
}
function* rulesOf(l: Level): Generator<{ trigger: Level['triggers'][number]; rule: Rule; type: RuleType; field: Field; acts: boolean }> {
  for (const trigger of l.triggers) for (const [list, table, acts] of [[trigger.when, CONDITIONS, false], [trigger.then, ACTIONS, true]] as const)
    for (const rule of list) for (const field of table[rule.type].fields) yield { trigger, rule, type: table[rule.type], field, acts };
}

export interface Problem { text: string; /** Stops the level from playing as meant, rather than being worth a look. */ bad: boolean; at?: { list: Listed; id: string } }

/** Mistakes in a level, in plain words, the worst first. `regions` are the ids on the world map. */
export function problemsIn(l: Level, regions?: string[]): Problem[] {
  const out: Problem[] = [];
  const say = (bad: boolean, text: string, list?: Listed, id?: string) => { if (!out.some((p) => p.text === text)) out.push({ text, bad, ...(list && id ? { at: { list, id } } : {}) }); };
  const acts = (type: string) => l.triggers.some((t) => t.then.some((a) => a.type === type));
  const title = (t: { name: string }) => `"${t.name || 'Unnamed'}"`;

  // Places and companies.
  const own = (p: PlayerId) => l.towns.filter((t) => t.owner === p);
  if (!own(0).length && !l.companies.some((c) => c.owner === 0)) say(true, 'Azure has no settlement and no company, so the player has nothing to command');
  if (l.conquest) {
    if (!own(0).length) say(true, 'Azure has no settlement, so the usual victory rule ends the battle at once. Add one, or turn that rule off');
    if (!own(1).length) say(true, 'Crimson has no settlement, so the usual victory rule ends the battle at once. Add one, or turn that rule off');
  } else {
    if (!acts('win')) say(true, 'The usual victory rule is off and no trigger wins the battle, so it can never be won');
    if (!acts('lose')) say(false, 'The usual victory rule is off and no trigger loses the battle, so the player can only give up');
  }
  if (l.rival && !own(1).length && !l.companies.some((c) => c.owner === 1)) say(false, "Crimson's general is on but has nothing to command");
  for (const t of l.towns) {
    if (t.x < 2 || t.y < 2 || t.x > l.w - 3 || t.y > l.h - 3) say(true, `${title(t)} is too close to the edge of the map`, 'towns', t.id);
    if (t.buildings.length > LEVELS[t.level].slots) say(false, `${title(t)} has more buildings than a ${LEVELS[t.level].label.toLowerCase()} has room for. The last ones are left out`, 'towns', t.id);
    let wet = false;
    for (let y = -TOWN_HALF + 0.5; y <= TOWN_HALF; y++) for (let x = -TOWN_HALF + 0.5; x <= TOWN_HALF; x++) { const g = l.terrain[(t.y + y) * l.w + t.x + x]; if (g === Terrain.Water || g === Terrain.Mountain) wet = true; }
    if (wet) say(false, `${title(t)} stands partly on water or mountain`, 'towns', t.id);
    for (const o of l.towns) if (o.id > t.id && Math.max(Math.abs(o.x - t.x), Math.abs(o.y - t.y)) < 6) say(true, `${title(t)} and ${title(o)} stand too close together`, 'towns', t.id);
    for (const o of l.sites) if (Math.max(Math.abs(o.x - t.x), Math.abs(o.y - t.y)) < 3) say(true, `A ${o.kind} site is inside ${title(t)}`, 'sites', o.id);
  }
  l.sites.forEach((s, i) => { if (l.sites.some((o, j) => j > i && Math.hypot(o.x - s.x, o.y - s.y) < 3)) say(false, `Two sites stand almost on top of each other at ${s.x}, ${s.y}`, 'sites', s.id); });
  const w = createWorld(l.seed, { level: l }), mid = (q: { x: number; y: number }) => ({ x: q.x + 0.5, y: q.y + 0.5 });
  for (const c of l.companies) {
    const who = `${SIDES[c.owner]}'s ${c.name || UNITS[c.front].label} company`;
    if (!passable(w.map, c.x + 0.5, c.y + 0.5)) say(false, `${who} stands where nobody can. It will be moved to the nearest open ground`, 'companies', c.id);
    if (c.owner === NEUTRAL && isWorker(c.front)) say(false, `${who} has nobody to lead it and will stand still`, 'companies', c.id);
  }
  const base = own(0)[0] ?? l.companies.find((c) => c.owner === 0);
  if (base) {
    for (const t of l.towns) if (t !== base && !findPath(w.map, mid(base), mid(t))) say(t.owner === 1 && l.conquest, `${title(t)} cannot be reached from Azure's start`, 'towns', t.id);
    for (const s of l.sites) if (!findPath(w.map, mid(base), mid(s))) say(false, `The ${s.kind} site at ${s.x}, ${s.y} cannot be reached from Azure's start`, 'sites', s.id);
  }
  if (l.region !== null && regions && !regions.includes(l.region)) say(true, `The world map has no region "${l.region}"`);

  // Triggers.
  const has: Partial<Record<Field['kind'], string[]>> = {
    area: l.areas.map((q) => q.id), town: l.towns.map((q) => q.id), site: l.sites.map((q) => q.id), goal: l.goals.map((q) => q.id), trigger: l.triggers.map((q) => q.id),
    // Only companies on the map and those sent in make up a group.
    group: [...l.companies.map((c) => c.group), ...l.triggers.flatMap((t) => t.then.filter((a) => a.type === 'spawn').map((a) => String(a.group)))].filter(Boolean),
    flag: l.triggers.flatMap((t) => t.then.filter((a) => a.type === 'flag').map((a) => String(a.flag))), counter: l.triggers.flatMap((t) => t.then.filter((a) => a.type === 'counter').map((a) => String(a.counter))),
  };
  const noun: Partial<Record<Field['kind'], string>> = { area: 'an area', town: 'a settlement', site: 'a site', goal: 'an objective', trigger: 'a trigger', group: 'a group', flag: 'a flag', counter: 'a counter' };
  for (const { trigger: t, rule, type, field, acts } of rulesOf(l)) {
    const v = rule[field.key], known = has[field.kind];
    if (known && v === '') { if (!field.blank) say(true, `${title(t)}: "${type.label}" needs ${noun[field.kind]}`, 'triggers', t.id); }
    else if (known && !known.includes(String(v))) {
      if (acts && (field.kind === 'flag' || field.kind === 'counter' || rule.type === 'spawn')) continue;
      if (field.kind === 'flag') say(false, `${title(t)} looks for the flag "${v}", which no trigger here sets. That is fine if the story sets it`, 'triggers', t.id);
      else if (field.kind === 'counter') say(false, `${title(t)} reads the counter "${v}", which nothing adds to`, 'triggers', t.id);
      else if (field.kind === 'group') say(true, `${title(t)} speaks of the group "${v}", which has no companies`, 'triggers', t.id);
      else say(true, `${title(t)}: "${type.label}" refers to ${noun[field.kind]} that is gone`, 'triggers', t.id);
    }
    if (field.kind === 'long' && !String(v).trim()) say(true, `${title(t)}: "${type.label}" has no words`, 'triggers', t.id);
  }
  for (const t of l.triggers) {
    if (!t.then.length) say(false, `${title(t)} does nothing yet`, 'triggers', t.id);
    if (!t.on && !l.triggers.some((o) => o.then.some((a) => a.type === 'trigger' && a.trigger === t.id && a.is === 'on'))) say(false, `${title(t)} starts switched off and nothing switches it on`, 'triggers', t.id);
    if (t.repeat !== null && t.repeat < 1 && t.then.some((a) => a.type === 'spawn' || a.type === 'say')) say(false, `${title(t)} repeats many times a second`, 'triggers', t.id);
    const sent = t.then.filter((a) => a.type === 'spawn');
    if (sent.some((a) => a.side !== sent[0].side && a.area === sent[0].area)) say(false, `${title(t)} sends different sides to the same place, where they will fight each other`, 'triggers', t.id);
    if (t.then.at(-1)?.type === 'wait') say(false, `${title(t)} ends with a wait that nothing follows`, 'triggers', t.id);
  }
  for (const g of l.goals) if (!g.text.trim()) say(false, 'An objective has no words', 'goals', g.id);
  return out.sort((a, b) => Number(b.bad) - Number(a.bad));
}
