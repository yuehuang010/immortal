import { BUILDINGS, COMPANY_TYPES, LEADERS } from './data';
import { type Check, Mismatch, bool, each, fail, maybe, num, one, perhaps, shape, text, whole, words } from './check';
import { ALL, checkKit, noLocks, withEngineers } from './locks';
import { BIOMES, type Biome } from './mapgen';
import { hash2 } from './rng';
import type { BuildingType, GameMap, Kit, Order, PlayerId, Settlement, SiteKind, SoldierType } from './types';

/**
 * A hand-made battlefield: ground, places, companies, and triggers that tell its story. Plain data, made in the level editor.
 * Things on it are referred to by `id`, which never changes; names can change freely. Positions are whole tiles.
 */
export interface Level {
  id: string;
  name: string;
  /** What the player reads on the world map before marching here. */
  about: string;
  /** The world map region fought over here, or null while it belongs to none. */
  region: string | null;
  w: number;
  h: number;
  /** How the ground is painted when no region of the world map decides it. Left out, a green valley. */
  biome?: Biome;
  /** TerrainId per tile, row by row. */
  terrain: Uint8Array;
  /** Varies the small details of the ground, and chance during the battle. */
  seed: number;
  /** Starting gold, Azure then Crimson. In a campaign Azure's tribute comes on top. */
  gold: [number, number];
  /** The usual rule: whoever loses the last settlement loses the battle. Without it only triggers end the battle. */
  conquest: boolean;
  /** Crimson's general builds, recruits and attacks from the start. */
  rival: boolean;
  /** What Azure and Crimson may not buy here. In a campaign, whatever the player has yet to unlock is locked as well. */
  locked: [Kit, Kit];
  towns: LevelTown[];
  sites: LevelSite[];
  companies: LevelCompany[];
  areas: Area[];
  goals: Goal[];
  triggers: Trigger[];
}
export interface LevelTown { id: string; owner: PlayerId; name: string; x: number; y: number; level: Settlement['level']; buildings: BuildingType[] }
export interface LevelSite { id: string; owner: PlayerId; kind: SiteKind; x: number; y: number }
export interface LevelCompany {
  id: string; owner: PlayerId;
  /** Empty for a name picked at random. */
  name: string;
  front: SoldierType; support: [SoldierType | null, SoldierType | null];
  /** How many, for beasts, brigands and settlers. Companies always have their usual seven. */
  size: number;
  /** Their health, as a multiple of the usual. Left out, 1. */
  tough?: number;
  x: number; y: number;
  /** Triggers speak of companies by group. Several may share one. */
  group: string;
  /** Crimson only: its general may command this company. Otherwise it stands until a trigger moves it. */
  free: boolean;
}
/** A rectangle of tiles that triggers can refer to. */
export interface Area { id: string; name: string; x: number; y: number; w: number; h: number }
export interface Goal { id: string; text: string; optional: boolean; /** Not shown until a trigger opens it. */ hidden: boolean; /** The id of the area where it is done, marked on the map while it is open. */ area?: string }

/** One condition or action: its type, and a value for each field that type has. */
export interface Rule { type: string; [field: string]: string | number | boolean }
export interface Trigger {
  id: string;
  name: string;
  /** Watching from the start. A trigger can switch others on and off. */
  on: boolean;
  /** Seconds before it may fire again, or null to fire once. */
  repeat: number | null;
  /** Any one condition is enough, rather than all. */
  any: boolean;
  when: Rule[];
  then: Rule[];
}

// ---------------------------------------------------------------- what triggers can say

export type FieldKind = 'number' | 'text' | 'long' | 'yes' | 'choice' | 'side' | 'troops' | 'support' | 'soldier' | 'building' | 'area' | 'town' | 'site' | 'goal' | 'trigger' | 'group' | 'flag' | 'counter';
export interface Field { key: string; label: string; kind: FieldKind; def: string | number | boolean; min?: number; max?: number; options?: [string, string][]; /** May be left empty. */ blank?: boolean; /** Only offered while this holds for the rest of the rule. */ when?: (r: Rule) => boolean }
/** `says` puts a rule into one sentence for lists, with {key} standing for what is filled in. */
export interface RuleType { label: string; says: string; fields: Field[]; hint?: string }

const f = (key: string, label: string, kind: FieldKind, def: string | number | boolean = '', more: Partial<Field> = {}): Field => ({ key, label, kind, def, ...more });
const count = (def: number, label = '', min = 0, max = 999) => f('n', label, 'number', def, { min, max });
const side = (def: PlayerId, label = '') => f('side', label, 'side', def);
/** How far the health of a company can be changed. */
export const TOUGH = { min: 0.25, max: 10 };
const compare = f('cmp', '', 'choice', 'least', { options: [['least', 'at least'], ['most', 'at most']] });
const seconds = (def: number, label = 'seconds') => f('seconds', label, 'number', def, { min: 0, max: 36000 });

/** Everything a trigger can wait for. The editor, the checks and the saves all follow this table. */
export const CONDITIONS: Record<string, RuleType> = {
  time: { label: 'The battle has lasted', says: '{seconds} seconds have passed', fields: [seconds(60)] },
  after: { label: 'Time since a trigger fired', says: '{seconds} seconds have passed since {trigger} fired', fields: [f('trigger', '', 'trigger'), seconds(10)] },
  sideInArea: { label: 'A side is in an area', says: '{side} has {n} or more companies in {area}', hint: 'Counts companies by their crest. Militia do not count.', fields: [side(0), f('area', 'in', 'area'), count(1, 'companies, at least', 1)] },
  groupInArea: { label: 'A group is in an area', says: '{n} or more companies of {group} are in {area}', fields: [f('group', '', 'group'), f('area', 'in', 'area'), count(1, 'companies, at least', 1)] },
  groupLost: { label: 'A group has fallen', says: '{group} is down to {n} companies', hint: 'True once the group has been on the map and no more than this many of its companies are left.', fields: [f('group', '', 'group'), count(0, 'companies left')] },
  groupGone: { label: 'A group is driven off', says: 'no company of {group} stands in {area}', hint: 'True once the group has been on the map and each of its companies has fallen, is running, or has left the area.', fields: [f('group', '', 'group'), f('area', 'from', 'area')] },
  holdsTown: { label: 'A side holds a settlement', says: '{side} holds {town}', fields: [side(0), f('town', 'holds', 'town')] },
  townHit: { label: 'A settlement is under attack', says: '{town} is under attack', fields: [f('town', '', 'town')] },
  holdsSite: { label: 'A side holds a site', says: '{side} holds the {site}', fields: [side(0), f('site', 'holds', 'site')] },
  count: { label: 'A side has a number of', says: '{side} has {cmp} {n} {what}', fields: [side(1), compare, count(0), f('what', '', 'choice', 'companies', { options: [['companies', 'companies'], ['settlements', 'settlements'], ['sites', 'sites']] })] },
  gold: { label: 'A side has gold', says: '{side} has {cmp} {n} gold', fields: [side(0), compare, count(1000, 'gold', 0, 99999)] },
  flag: { label: 'A flag is set', says: 'flag {flag} is {is}', hint: 'Flags from the campaign story count too.', fields: [f('flag', '', 'flag'), f('is', 'is', 'choice', 'set', { options: [['set', 'set'], ['unset', 'not set']] })] },
  counter: { label: 'A counter has reached', says: 'counter {counter} is {cmp} {n}', fields: [f('counter', '', 'counter'), compare, count(1, '', -999)] },
  goal: { label: 'An objective is', says: 'objective {goal} is {state}', fields: [f('goal', '', 'goal'), f('state', '', 'choice', 'done', { options: [['open', 'open'], ['done', 'done'], ['failed', 'failed']] })] },
};

/** Everything a trigger can do, in the order listed. */
export const ACTIONS: Record<string, RuleType> = {
  say: { label: 'Say something', says: 'say {text}', fields: [f('speaker', 'Speaker', 'text', '', { blank: true }), f('text', '', 'long'), f('wait', 'The next steps wait until it has been said', 'yes', true)] },
  spawn: { label: 'Send in companies', says: 'send in {front} companies for {side}, {n} of them, at {area}', hint: 'They arrive at full strength. Give them a group to order them later. Crimson and the Wilds are enemies and fight when they meet.', fields: [
    side(1), count(1, 'companies', 1, 12), f('front', 'of', 'troops', 'footman'), f('support1', 'with', 'support', '', { blank: true, when: (r) => !isBand(r.front as SoldierType) }), f('support2', 'and', 'support', '', { blank: true, when: (r) => !isBand(r.front as SoldierType) }),
    f('size', 'with this many each', 'number', 4, { min: 1, max: 12, when: (r) => isBand(r.front as SoldierType) }), f('tough', 'Health ×', 'number', 1, TOUGH), f('area', 'at', 'area'), f('group', 'Group', 'group', '', { blank: true }), f('name', 'Name', 'text', '', { blank: true }),
    f('free', "Crimson's general commands them", 'yes', false, { when: (r) => r.side === 1 })] },
  march: { label: 'Order a group to march', says: '{group} marches to {area}', fields: [f('group', '', 'group'), f('area', 'to', 'area'), f('how', '', 'choice', 'march', { options: [['march', 'fighting on the way'], ['withdraw', 'without fighting']] })] },
  attack: { label: 'Order a group to attack', says: '{group} attacks {town}', fields: [f('group', '', 'group'), f('town', 'the settlement', 'town')] },
  hold: { label: 'Order a group to hold', says: '{group} holds where it is', fields: [f('group', '', 'group')] },
  release: { label: "Hand a group to Crimson's general", says: "{group} goes to Crimson's general", fields: [f('group', '', 'group')] },
  turncoat: { label: 'A group changes sides', says: '{group} joins {side}', hint: 'Those who join Crimson or the Wilds hold where they are until a trigger orders them.', fields: [f('group', '', 'group'), side(0, 'joins')] },
  remove: { label: 'Take a group off the map', says: '{group} leaves the map', fields: [f('group', '', 'group')] },
  giveTown: { label: 'Give a settlement to a side', says: '{town} goes to {side}', fields: [f('town', '', 'town'), side(0, 'to'), f('quiet', 'Without telling the player', 'yes', false)] },
  gold: { label: 'Give gold', says: 'give {side} {n} gold', hint: 'A negative amount takes gold away.', fields: [side(0, 'to'), count(200, 'gold', -99999, 99999)] },
  goal: { label: 'Change an objective', says: 'objective {goal} is now {state}', fields: [f('goal', '', 'goal'), f('state', 'is now', 'choice', 'done', { options: [['open', 'open'], ['done', 'done'], ['failed', 'failed'], ['hidden', 'hidden']] })] },
  unlockUnit: { label: 'Unlock or lock a soldier', says: '{unit} is {is} for {side}', hint: 'Buildings are separate: the soldier still needs the building that allows it. If the battle is won, what Azure unlocked stays unlocked for the campaign.', fields: [side(0, 'for'), f('unit', '', 'soldier', 'spearman'), f('is', 'is now', 'choice', 'unlocked', { options: [['unlocked', 'unlocked'], ['locked', 'locked']] })] },
  unlockBuilding: { label: 'Unlock or lock a building', says: '{building} is {is} for {side}', hint: 'Soldiers are separate: this alone unlocks none. If the battle is won, what Azure unlocked stays unlocked for the campaign.', fields: [side(0, 'for'), f('building', '', 'building', 'barracks'), f('is', 'is now', 'choice', 'unlocked', { options: [['unlocked', 'unlocked'], ['locked', 'locked']] })] },
  reveal: { label: 'Reveal an area', says: 'reveal {area}', hint: '0 seconds shows it for the rest of the battle.', fields: [f('area', '', 'area'), seconds(20, 'for seconds')] },
  look: { label: 'Move the view to an area', says: 'move the view to {area}', fields: [f('area', '', 'area')] },
  flag: { label: 'Set a flag', says: 'flag {flag} is now {is}', hint: 'If the battle is won, the flags set in it stay with the campaign, for regions and story to use.', fields: [f('flag', '', 'flag'), f('is', 'to', 'choice', 'set', { options: [['set', 'set'], ['unset', 'not set']] })] },
  counter: { label: 'Add to a counter', says: 'add {n} to counter {counter}', fields: [f('counter', '', 'counter'), count(1, 'add', -999)] },
  trigger: { label: 'Switch a trigger', says: 'switch trigger {trigger} {is}', hint: 'Switching one on also lets it fire again.', fields: [f('trigger', '', 'trigger'), f('is', '', 'choice', 'on', { options: [['on', 'on'], ['off', 'off']] })] },
  rival: { label: "Switch Crimson's general", says: "switch Crimson's general {is}", fields: [f('is', '', 'choice', 'on', { options: [['on', 'on'], ['off', 'off']] })] },
  wait: { label: 'Wait', says: 'wait {seconds} seconds', hint: 'The actions below it follow after this long. The battle goes on meanwhile.', fields: [seconds(5)] },
  win: { label: 'Azure wins the battle', says: 'Azure wins', fields: [] },
  lose: { label: 'Azure loses the battle', says: 'Azure loses', fields: [] },
};
export const BEASTS: SoldierType[] = ['wolf', 'brigand', 'ogre', 'troll'];
/** What a company placed in the editor or sent in by a trigger can be. */
export const TROOPS: SoldierType[] = [...LEADERS, 'settler', 'engineer', ...BEASTS];
/** Those who build and never fight. */
export const isWorker = (t: SoldierType) => t === 'settler' || t === 'engineer';
export const isBand = (t: SoldierType) => isWorker(t) || BEASTS.includes(t);

export const newRule = (table: Record<string, RuleType>, type: string): Rule =>
  ({ type, ...Object.fromEntries(table[type].fields.map((x) => [x.key, x.def])) });

const value = (x: Field): Check => {
  switch (x.kind) {
    case 'number': return num(x.min, x.max);
    case 'yes': return bool;
    case 'long': return words(600);
    case 'side': return one(0, 1, 2);
    case 'troops': return one(...TROOPS);
    case 'support': return one('', ...COMPANY_TYPES);
    case 'soldier': return one(...ALL.units);
    case 'building': return one(...ALL.buildings);
    case 'choice': return one(...x.options!.map((o) => o[0]));
    default: return text;
  }
};
/** A field added to the game later takes its usual value in older levels. */
const fill = (list: unknown, table: Record<string, RuleType>) => {
  if (Array.isArray(list)) for (const r of list) if (r && typeof r === 'object' && Object.hasOwn(table, r.type)) for (const x of table[r.type].fields) r[x.key] ??= x.def;
};
const rule = (table: Record<string, RuleType>): Check => (v, at) => {
  const type = (v as Rule | null)?.type;
  if (typeof type !== 'string' || !Object.hasOwn(table, type)) return fail(at);
  for (const x of table[type].fields) value(x)((v as Rule)[x.key], `${at} ${x.key}`);
};
export const checkTrigger: Check = shape({
  id: text, name: text, on: bool, repeat: maybe(num(0, 36000)), any: bool, when: each(rule(CONDITIONS), 0, 50), then: each(rule(ACTIONS), 0, 200),
});
export const checkArea: Check = shape({ id: text, name: text, x: whole(0, 512), y: whole(0, 512), w: whole(1, 512), h: whole(1, 512) });

// ---------------------------------------------------------------- files

export const LEVEL_SIZE = { minW: 32, maxW: 128, minH: 24, maxH: 96 };
const FORMAT = 'immortal-level';
/** Raise it when Level changes shape, and bring older levels up to date in readLevel. */
const VERSION = 2;
/** One character per tile, in TerrainId order, so that a level file can be read and compared by eye. */
const GROUND = '.fh~^=:';
/** A level that cannot be used. The message is written for the player. */
export class LevelError extends Error {}

const RENAMED: Record<string, SoldierType> = { ironguard: 'shieldbearer', embermage: 'mage', mender: 'priest' };
const SOLDIER_KEYS = ['type', 'front', 'support', 'support1', 'support2', 'unit', 'units'];
/** Data from before the Ironguard, Embermage and Mender took the names Shieldbearer, Mage and Priest. Changes it in place. The first two names now belong to elites. */
export function renamed(v: unknown): void {
  if (!v || typeof v !== 'object' || v instanceof Uint8Array) return;
  const o = v as Record<string, unknown>, now = (x: unknown) => (typeof x === 'string' && Object.hasOwn(RENAMED, x) ? RENAMED[x] : x);
  for (const [k, x] of Object.entries(o)) {
    if (SOLDIER_KEYS.includes(k)) { if (Array.isArray(x)) o[k] = x.map(now); else o[k] = now(x); }
    renamed(o[k]);
  }
}

export function packLevel(l: Level): string {
  const rows = Array.from({ length: l.h }, (_, y) => Array.from(l.terrain.subarray(y * l.w, (y + 1) * l.w), (t) => GROUND[t]).join(''));
  return JSON.stringify({ format: FORMAT, version: VERSION, ...l, terrain: rows }, null, 1);
}

export function readLevel(json: string): Level {
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(json); } catch { throw new LevelError('This is not an Immortal level, or it is damaged.'); }
  if (raw?.format !== FORMAT) throw new LevelError('This is not an Immortal level.');
  // Version 1 knew three soldiers by other names.
  if (raw.version === 1) { renamed(raw); raw.version = 2; }
  if (raw.version !== VERSION) throw new LevelError('This level was made by a newer version of the game.');
  const { format: _, version: __, terrain: rows, ...rest } = raw;
  const l = rest as unknown as Level;
  try {
    shape({ w: whole(LEVEL_SIZE.minW, LEVEL_SIZE.maxW), h: whole(LEVEL_SIZE.minH, LEVEL_SIZE.maxH) })(l, 'size');
    each(words(l.w), l.h, l.h)(rows, 'ground');
    l.terrain = Uint8Array.from((rows as string[]).map((r) => r.padEnd(l.w, '.')).join(''), (c) => GROUND.indexOf(c));
    if (l.terrain.length !== l.w * l.h || l.terrain.some((t) => t > 6)) fail('ground');
    if (Array.isArray(l.triggers)) for (const t of l.triggers) { fill(t?.when, CONDITIONS); fill(t?.then, ACTIONS); }
    // Levels made before there were locks have everything open.
    l.locked ??= [noLocks(), noLocks()];
    if (Array.isArray(l.companies)) for (const c of l.companies) if (c && typeof c === 'object') c.tough ??= 1;
    const owner = one(0, 1, 2), x = whole(0, l.w - 1), y = whole(0, l.h - 1);
    shape({
      id: (v, at) => { if (typeof v !== 'string' || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(v)) fail(at); },
      name: text, about: words(600), region: maybe(text), biome: perhaps(one(...Object.keys(BIOMES))), seed: whole(0, 1e9), gold: each(num(0, 99999), 2, 2), conquest: bool, rival: bool, locked: each(checkKit, 2, 2),
      towns: each(shape({ id: text, owner, name: text, x, y, level: one(0, 1, 2, 3), buildings: each(one(...Object.keys(BUILDINGS)), 0, 6) }), 0, 40),
      sites: each(shape({ id: text, owner, kind: one('gold', 'stone', 'wood', 'iron', 'mana'), x, y }), 0, 60),
      companies: each(shape({
        id: text, owner, name: text, front: one(...TROOPS), support: each(one(null, ...COMPANY_TYPES), 2, 2), size: whole(1, 12), tough: num(TOUGH.min, TOUGH.max), x, y, group: text, free: bool,
      }), 0, 120),
      areas: each(checkArea, 0, 200),
      goals: each(shape({ id: text, text, optional: bool, hidden: bool, area: perhaps(text) }), 0, 30),
      triggers: each(checkTrigger, 0, 300),
    })(l, 'level');
    const ids = [l.towns, l.sites, l.companies, l.areas, l.goals, l.triggers].flat().map((q) => q.id);
    if (new Set(ids).size !== ids.length) fail('two things share one id');
    l.locked = [withEngineers(l.locked[0]), withEngineers(l.locked[1])];
  } catch (e) {
    if (e instanceof Mismatch) throw new LevelError(`This level is damaged (${e.at}).`);
    throw e;
  }
  return l;
}

/** The ground as the simulation wants it. */
export const groundOf = (l: Level): GameMap => ({
  w: l.w, h: l.h, ...(l.biome && { biome: l.biome }), terrain: l.terrain.slice(), blocked: new Uint8Array(l.w * l.h),
  variant: Uint8Array.from({ length: l.w * l.h }, (_, i) => Math.floor(hash2(i % l.w, Math.floor(i / l.w), l.seed + 99) * 256)),
});

// ---------------------------------------------------------------- a level while it is being fought

/** Where the script of a level stands. Part of the world, so it is saved with the battle and plays on exactly. */
export interface Script {
  title: string;
  conquest: boolean;
  rival: boolean;
  areas: Area[];
  /** `ready` is cleared when a trigger that fires once has fired. `last` is the tick it last fired. */
  triggers: (Trigger & { ready: boolean; times: number; last: number })[];
  /** `area` is where it is to be done, if it has a place: marked on the map while it is open. */
  goals: { id: string; text: string; optional: boolean; state: 'hidden' | 'open' | 'done' | 'failed'; area?: string }[];
  /** Which settlement or site each level id became. */
  places: { key: string; id: number }[];
  groups: { name: string; ids: number[] }[];
  /** Companies that obey the script, not Crimson's general, and what they were last told. They cost no upkeep. */
  held: { id: number; order: Order }[];
  flags: string[];
  /** What Azure has unlocked here, to keep if the battle is won. */
  earned: Kit;
  counters: { name: string; n: number }[];
  /** Actions still to come, after a wait, or with `said` once nothing this trigger says is left. `quiet` ones were interrupted and say no more. */
  queue: { trigger: string; next: number; at: number; said?: boolean; quiet?: boolean }[];
  /** Lines being spoken, the first one now. `from` is the trigger it belongs to. The screen takes each away when it has been said. */
  saying: { speaker: string; text: string; from?: string }[];
  reveals: { area: string; until: number }[];
}
const id = whole(1);
export const checkScript: Check = shape({
  title: text, conquest: bool, rival: bool, areas: each(checkArea),
  triggers: each((v, at) => { checkTrigger(v, at); shape({ ready: bool, times: whole(0), last: whole(0) })(v, at); }),
  goals: each(shape({ id: text, text, optional: bool, state: one('hidden', 'open', 'done', 'failed'), area: perhaps(text) })),
  places: each(shape({ key: text, id })), groups: each(shape({ name: text, ids: each(id) })),
  held: each(shape({ id, order: (v, at) => {
    const type = (v as { type?: unknown } | null)?.type;
    one('hold', 'march', 'withdraw', 'attackSettlement')(type, at);
    if (type === 'attackSettlement') shape({ settlementId: id })(v, at); else if (type !== 'hold') shape({ x: num(), y: num() })(v, at);
  } })),
  flags: each(text), earned: checkKit, counters: each(shape({ name: text, n: num() })),
  queue: each(shape({ trigger: text, next: whole(0), at: whole(0), said: perhaps(bool), quiet: perhaps(bool) })), saying: each(shape({ speaker: text, text: words(600), from: perhaps(text) })),
  reveals: each(shape({ area: text, until: whole(0) })),
});
