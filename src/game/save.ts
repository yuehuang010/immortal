import { listed, tr } from '../i18n';
import { DIFFICULTY, type Difficulty, RivalAI } from '../sim/ai';
import { type Check, Mismatch, bool, bytes, each, fail, maybe, num, one, perhaps, shape, text, whole } from '../sim/check';
import { QUEUE } from '../sim/commands';
import { BUILDINGS, FORMATIONS, IMPROVEMENTS_ORDER, UNITS } from '../sim/data';
import { checkScript, renamed } from '../sim/level';
import { checkKit, noLocks, withEngineers } from '../sim/locks';
import { BIOMES } from '../sim/mapgen';
import { TICKS_PER_SECOND, type World } from '../sim/types';
import { type Campaign, held, refit, region } from '../world/campaign';
import { REALM } from '../world/realm';

/**
 * A save holds a campaign, a match, or both when the match is one of the campaign's battles.
 * A match is the whole world plus the opponent's plans, so a loaded match plays on exactly as it would have.
 * Raise VERSION when World, Company, Settlement or RivalAI's memory changes shape; older saves are then refused by name rather than misread.
 */
export const VERSION = 6;
const FORMAT = 'immortal-match';

export interface Match {
  world: World;
  ai: ReturnType<RivalAI['memory']>;
  camera: { x: number; y: number; zoom: number };
}
export interface Saved {
  format: typeof FORMAT;
  version: number;
  /** Date.now() when saved. */
  savedAt: number;
  difficulty: Difficulty;
  campaign: Campaign | null;
  match: Match | null;
}
/** A save that cannot be used. The message is written for the player. */
export class SaveError extends Error {}

const toText = (a: Uint8Array) => { let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); };
const toBytes = (t: string) => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };

export function encode(s: Pick<Saved, 'difficulty' | 'campaign' | 'match'>, savedAt: number): string {
  const save: Saved = { format: FORMAT, version: VERSION, savedAt, ...s, match: s.match && { ...s.match, world: { ...s.match.world, events: [] } } };
  return JSON.stringify(save, (_, v) => (v instanceof Uint8Array ? { bytes: toText(v) } : v));
}

// A save may come from a file someone sent, so nothing in it is trusted until it has been checked.
const level = one('easy', 'normal', 'hard'), id = whole(1), owner = one(0, 1, 2), unit = one(...Object.keys(UNITS));
const rates = shape({ gold: num(), stone: num(), wood: num(), iron: num(), mana: num() });

function checkMatch(m: Match): void {
  const { map } = m.world ?? {};
  shape({ w: whole(16, 512), h: whole(16, 512) })(map, 'map');
  const n = map.w * map.h, px = num(0, map.w), py = num(0, map.h), spot = shape({ x: px, y: py });
  const design = shape({ name: text, front: unit, support: each(maybe(unit), 2, 2) });
  const order: Check = (v, at) => {
    const type = (v as { type?: unknown } | null)?.type;
    one('hold', 'march', 'withdraw', 'attackSettlement', 'found')(type, at);
    if (type === 'attackSettlement') shape({ settlementId: id })(v, at); else if (type !== 'hold') spot(v, at);
  };
  const flags = bytes(n, 1);
  shape({
    camera: shape({ x: num(), y: num(), zoom: num(14, 72) }),
    ai: shape({ rng: whole(), missions: each((v, at) => { if (!Array.isArray(v) || v.length !== 2) return fail(at); id(v[0], at); text(v[1], at); }) }),
    world: shape({
      seed: whole(), rng: whole(), tick: whole(0), nextId: id, winner: maybe(owner), script: maybe(checkScript),
      map: shape({ biome: perhaps(one(...Object.keys(BIOMES))), terrain: bytes(n, 6), variant: bytes(n, 255), blocked: flags }),
      players: each(shape({
        id: owner, name: text, gold: num(), net: rates, production: rates, upkeep: rates, companyCap: num(), companyCount: num(),
        explored: flags, visible: flags, supply: flags, supplyVersion: whole(0), locked: checkKit,
      }), 3, 3),
      settlements: each(shape({
        id, owner, name: text, x: px, y: py, level: one(0, 1, 2, 3), hp: num(), maxHp: num(1), supplyRadius: num(0, 100),
        buildings: each(shape({ type: one(...Object.keys(BUILDINGS)), progress: num(0, 1), improved: perhaps(one(...IMPROVEMENTS_ORDER)), improving: perhaps(num(0, 1)) }), 0, 20), upgrade: maybe(num(0, 1)), rally: maybe(spot),
        garrison: num(0, 100), militiaId: maybe(id), militiaTimer: num(), lastHitTick: whole(), raided: bool,
      })),
      sites: each(shape({ id, kind: one('gold', 'stone', 'wood', 'iron', 'mana'), x: px, y: py, owner, claim: num(), claimant: maybe(owner) })),
      companies: each(shape({
        id, owner, kind: one('army', 'settler', 'militia', 'monster'), name: text, design, rosterSize: whole(1, 50),
        x: px, y: py, px, py, facing: num(), formation: one(...Object.keys(FORMATIONS)), path: each(spot, 0, 5000),
        state: one('idle', 'marching', 'fighting', 'withdrawing', 'routing'), morale: num(), supplied: bool, reinforce: num(), mustering: bool,
        rally: maybe(spot), after: maybe(spot), homeId: maybe(id), homeX: px, homeY: py, lastCombatTick: whole(),
        order, next: perhaps(each(order, 0, QUEUE)),
        soldiers: each(shape({
          id, type: unit, x: px, y: py, px, py, facing: num(), hp: num(), maxHp: num(1), anim: one('idle', 'walk', 'attack'),
          attackTick: whole(), aimTick: whole(), cooldown: num(), targetId: maybe(id),
        }), 1, 50),
      })),
    }),
  })(m, 'match');
  m.world.players.forEach((p, i) => { if (p.id !== i) fail('players'); p.locked = withEngineers(p.locked); });
}

function checkCampaign(c: Campaign): void {
  shape({
    realm: text, difficulty: level, season: whole(1), battle: maybe(text), flags: each(text), seen: each(text), unlocked: checkKit,
    news: maybe(shape({ region: text, won: bool })),
    owners: (v, at) => { if (!v || typeof v !== 'object') return fail(at); for (const o of Object.values(v)) owner(o, at); },
  })(c, 'campaign');
  if (c.realm !== REALM.id) throw new SaveError(tr('This save belongs to a different world map.'));
  if (c.battle !== null && !region(REALM, c.battle)) throw new SaveError(tr('This battle was for a region that is no longer on the world map.'));
}

/** Bring a save from an older version up to date, one version at a time. */
function upgrade(s: Saved): Saved {
  // Version 1 knew only single matches.
  if (s.version === 1) {
    const { world, ai, camera, ...rest } = s as unknown as Omit<Saved, 'match' | 'campaign'> & Match;
    s = { ...rest, version: 2, campaign: null, match: { world, ai, camera } };
  }
  // Version 2 had no raids and no turning aside.
  if (s.version === 2) {
    for (const t of s.match?.world?.settlements ?? []) t.raided = false;
    for (const c of s.match?.world?.companies ?? []) c.after = null;
    s = { ...s, version: 3 };
  }
  // Version 3 had no hand-made levels.
  if (s.version === 3) {
    if (s.match?.world) s.match.world.script = null;
    s = { ...s, version: 4 };
  }
  // Version 4 had everything open to everyone.
  if (s.version === 4) {
    for (const p of s.match?.world?.players ?? []) p.locked = noLocks();
    if (s.match?.world?.script) s.match.world.script.earned = noLocks();
    if (s.campaign) s.campaign.unlocked = noLocks();
    s = { ...s, version: 5 };
  }
  // Version 5 knew three soldiers by other names.
  if (s.version === 5) {
    renamed(s.match);
    renamed(s.campaign);
    s = { ...s, version: 6 };
  }
  return s;
}

/** Reads a save, or throws a SaveError that says what is wrong. */
export function decode(json: string): Saved {
  let m: Saved;
  try {
    m = JSON.parse(json, (_, v) => (v && typeof v === 'object' && typeof v.bytes === 'string' ? toBytes(v.bytes) : v));
  } catch { throw new SaveError(tr('This is not an Immortal save, or it is damaged.')); }
  if (m?.format !== FORMAT) throw new SaveError(tr('This is not an Immortal save.'));
  try { return checked(upgrade(m)); } catch (e) {
    if (e instanceof Mismatch) throw new SaveError(tr`This save is damaged (${e.at}).`);
    throw e;
  }
}

function checked(m: Saved): Saved {
  if (m.version !== VERSION) throw new SaveError(tr(m.version > VERSION ? 'This save was made by a newer version of the game.' : 'This save was made by an older version of the game and can no longer be read.'));
  shape({ savedAt: num(0), difficulty: level })(m, 'save');
  if (!m.match && !m.campaign) fail('nothing in it');
  if (m.match) { checkMatch(m.match); m.match.world.events = []; }
  if (m.campaign) {
    checkCampaign(m.campaign);
    if ((m.campaign.battle === null) !== (m.match === null)) fail('battle');
    m.campaign = refit(REALM, m.campaign);
  }
  return m;
}

// Where saves live: this browser's storage, or a file the player keeps.
export const SLOTS = ['auto', 'last', 'quick', '1', '2', '3', '4'] as const;
export type Slot = (typeof SLOTS)[number];
export const slotName = (s: Slot) => (s === 'auto' ? tr('Autosave') : s === 'last' ? tr('Match before') : s === 'quick' ? tr('Quick save') : tr`Slot ${s}`);
const key = (s: Slot) => `immortal.match.v1.${s}`;

/** Returns why it could not be saved, or null. */
export function write(slot: Slot, json: string): string | null {
  try { localStorage.setItem(key(slot), json); return null; } catch (e) {
    return (e as Error).name === 'QuotaExceededError' ? tr('This browser has no room left for saves. Delete one, or save to a file.') : tr('This browser will not keep saves for this page. Save to a file instead.');
  }
}
export function read(slot: Slot): Saved | null {
  let json: string | null = null;
  try { json = localStorage.getItem(key(slot)); } catch { /* storage unavailable: nothing saved */ }
  return json === null ? null : decode(json);
}
export function erase(slot: Slot): void { try { localStorage.removeItem(key(slot)); } catch { /* storage unavailable */ } }

/** A new match is about to take over the autosave, so keep the one before it. */
export function setAsideAutosave(): void {
  try { const json = localStorage.getItem(key('auto')); if (json) localStorage.setItem(key('last'), json); erase('auto'); } catch { /* no room or no storage */ }
}

/**
 * A link has started this map. The page may only have been reloaded, and then the autosave holds the link's own match:
 * that must not push out the game that was set aside when the link was first opened.
 */
export function setAsideForLink(seed: number, reloaded: boolean): void {
  if (reloaded) try { const s = read('auto'); if (s?.match && !s.campaign && s.match.world.seed === seed) return; } catch { /* damaged: set it aside like any other */ }
  setAsideAutosave();
}

export const clock = (tick: number) => { const s = Math.floor(tick / TICKS_PER_SECOND); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** What a save holds, in a few words. */
function describe(s: Saved): { title: string; detail: string } {
  const { campaign: c, match: m } = s, strength = tr(DIFFICULTY[s.difficulty].label).toLowerCase();
  if (!m) return { title: tr('World map'), detail: tr`Campaign. ${held(REALM, c!).length} of ${REALM.regions.length} realms, ${strength}` };
  const mine = <T extends { owner: number }>(list: T[]) => list.filter((q) => q.owner === 0);
  const towns = mine(m.world.settlements).filter((s) => s.level > 0).length, armies = mine(m.world.companies).filter((q) => q.kind === 'army').length;
  const detail = listed([towns === 1 ? tr('1 settlement') : tr`${towns} settlements`, armies === 1 ? tr('1 company') : tr`${armies} companies`]);
  return c ? { title: tr`${tr(region(REALM, c.battle!)!.name)}, ${clock(m.world.tick)}`, detail: tr`Campaign. ${detail}` }
    : { title: tr`${m.world.script ? tr(m.world.script.title) : tr`Map ${m.world.seed}`}, ${strength}, ${clock(m.world.tick)}`, detail };
}

export interface SlotInfo { title: string; detail: string; savedAt: number; broken: boolean; /** Saved in the middle of a battle, not on the world map. */ battle: boolean }
export type Rows = { slot: Slot; info: SlotInfo | null }[];
/** Every slot in order; null where nothing is saved. Reads and checks each save, so call it when a list opens, not every frame. */
export function slots(): Rows {
  return SLOTS.map((slot) => {
    try {
      const s = read(slot);
      return { slot, info: s && { savedAt: s.savedAt, broken: false, battle: !!s.match, ...describe(s) } };
    } catch (e) { return { slot, info: { savedAt: 0, broken: true, battle: false, title: tr('Cannot be loaded'), detail: (e as Error).message } }; }
  });
}

/** Hand the save to the player as a file. */
export function download(json: string): void {
  const { campaign: c, match: m } = JSON.parse(json) as Saved, a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = `immortal-${[c && `campaign-season${c.season}`, m && `${c ? c.battle : `map${m.world.seed}`}-${clock(m.world.tick).replace(':', 'm')}s`].filter(Boolean).join('-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
