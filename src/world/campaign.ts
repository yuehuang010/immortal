import { tr } from '../i18n';
import type { Difficulty } from '../sim/ai';
import type { Level, Script } from '../sim/level';
import { ALL, KINDS, allBut, less, noLocks, together } from '../sim/locks';
import { BUILDINGS, UNITS } from '../sim/data';
import type { Kit, PlayerId } from '../sim/types';
import type { Setup } from '../sim/world';
import type { Beat, Realm, Region } from './types';

/** Everything remembered about a campaign. Plain data: it goes straight into saves. Functions here return a new one. */
export interface Campaign {
  realm: string;
  difficulty: Difficulty;
  /** Counts battles fought, starting at 1. */
  season: number;
  owners: Record<string, PlayerId>;
  /** The region being fought over right now. */
  battle: string | null;
  /** The last battle's result, until the story has had a chance to answer it. */
  news: { region: string; won: boolean } | null;
  flags: string[];
  /** Ids of the beats already shown. */
  seen: string[];
  /** What the triggers of battles won have unlocked. What regions unlock follows from holding them. */
  unlocked: Kit;
}

export const GOLD = 450, TRIBUTE_CAP = 300;
/** The enemy's starting gold for each strength, 1 to 5. */
export const RIVAL_GOLD = [350, 450, 550, 700, 900];

export const newCampaign = (realm: Realm, difficulty: Difficulty): Campaign => ({
  realm: realm.id, difficulty, season: 1, owners: Object.fromEntries(realm.regions.map((r) => [r.id, r.owner])),
  battle: null, news: null, flags: [], seen: [], unlocked: noLocks(),
});

export const region = (realm: Realm, id: string): Region | undefined => realm.regions.find((r) => r.id === id);
export const neighbours = (realm: Realm, id: string): string[] => realm.links.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
export const held = (realm: Realm, c: Campaign, owner: PlayerId = 0): Region[] => realm.regions.filter((r) => c.owners[r.id] === owner);
/** The campaign's first battle has yet to be won. */
export const atOpening = (realm: Realm, c: Campaign): boolean => realm.opening !== undefined && held(realm, c).length === 0;
export const finished = (realm: Realm, c: Campaign): boolean => held(realm, c, 1).length === 0;
/** Extra starting gold from the regions held. */
export const tribute = (realm: Realm, c: Campaign): number => Math.min(TRIBUTE_CAP, held(realm, c).reduce((n, r) => n + r.tribute, 0));

/** What the player may not muster or build yet. */
export const locks = (realm: Realm, c: Campaign): Kit => (realm.start ? less(allBut(realm.start), together(c.unlocked, ...held(realm, c).map((r) => r.unlocks ?? {}))) : noLocks());
/** What winning a region would add to that. */
export function spoils(realm: Realm, c: Campaign, id: string): Kit {
  const now = locks(realm, c), u = region(realm, id)?.unlocks;
  return { units: now.units.filter((t) => u?.units?.includes(t)), buildings: now.buildings.filter((t) => u?.buildings?.includes(t)) };
}
export const labels = (k: Kit): string[] => [...k.buildings.map((t) => tr(BUILDINGS[t].label)), ...k.units.map((t) => tr(UNITS[t].label))];
/** Where a locked thing can be unlocked, in a few words, giving away nothing that lies under fog. */
export function whereEarned(realm: Realm, c: Campaign, kind: keyof Kit, item: string): string {
  if (!(locks(realm, c)[kind] as string[]).includes(item)) return tr('Not available yet');
  const here = c.battle === null ? undefined : region(realm, c.battle);
  if (here?.relief && (here.unlocks?.[kind] as string[] | undefined)?.includes(item)) return tr('Complete the objective to unlock');
  const sight = inSight(realm, c), from = realm.regions.find((r) => sight.has(r.id) && (r.unlocks?.[kind] as string[] | undefined)?.includes(item));
  return from ? tr`Win ${tr(from.name)} to unlock` : tr('Unlocked later in the campaign');
}

const met = (c: Campaign, q: { needs?: string[]; after?: string[] }): boolean => !q.needs?.some((f) => !c.flags.includes(f)) && !q.after?.some((id) => c.owners[id] !== 0);

/**
 * What the player can see of the world: the regions held, and those beside them that the story has opened. The rest lies under fog,
 * and no road is drawn to it.
 */
export const inSight = (realm: Realm, c: Campaign): Set<string> => new Set(atOpening(realm, c) ? [realm.opening!]
  : held(realm, c).flatMap((r) => [r.id, ...neighbours(realm, r.id).filter((id) => c.owners[id] === 0 || met(c, region(realm, id)!))]));

/** Why a region cannot be attacked, or null if it can. */
export function whyNotAttack(realm: Realm, c: Campaign, id: string): string | null {
  const r = region(realm, id);
  if (!r) return tr('No such region');
  if (c.owners[id] === 0) return tr('You hold this region');
  if (atOpening(realm, c)) return id === realm.opening ? null : tr('Take a neighbouring region first');
  if (!met(c, r)) return tr(r.closed ?? 'The way is closed for now');
  if (!neighbours(realm, id).some((n) => c.owners[n] === 0)) return tr('Take a neighbouring region first');
  return null;
}

/** Start a battle. Returns the campaign and what the battlefield starts from: the region's own, or `level` if one was made for it. */
export function march(realm: Realm, c: Campaign, id: string, level: Level | null = null): { campaign: Campaign; seed: number; setup: Setup } {
  const no = whyNotAttack(realm, c, id);
  if (no) throw new Error(no);
  const r = region(realm, id)!;
  if (level) return { campaign: { ...c, battle: id }, seed: level.seed, setup: {
    level, flags: c.flags, gold: [level.gold[0] + tribute(realm, c), level.gold[1]], locked: [together(locks(realm, c), level.locked[0]), level.locked[1]],
  } };
  return {
    campaign: { ...c, battle: id },
    seed: r.seed,
    setup: { biome: r.biome, size: r.size, gold: [GOLD + tribute(realm, c), RIVAL_GOLD[r.strength - 1]], locked: [locks(realm, c), allBut(r.enemy)], flags: c.flags, ...(r.relief ? { relief: { ...r.relief, title: r.name, brings: r.unlocks ?? {} } } : {}) },
  };
}

/** Finish the battle under way. `left` is the script of the level fought, if it was one. Winning takes the region, and keeps the flags and unlocks its triggers left; losing or retreating leaves everything as it was. */
export function conclude(c: Campaign, won: boolean, left: Pick<Script, 'flags' | 'earned'> | null = null): Campaign {
  if (c.battle === null) return c;
  return { ...c, ...(won && left ? { flags: [...left.flags], unlocked: together(c.unlocked, left.earned) } : {}), owners: won ? { ...c.owners, [c.battle]: 0 } : c.owners, season: c.season + 1, battle: null, news: { region: c.battle, won } };
}

const ready = (c: Campaign, b: Beat) => !c.seen.includes(b.id) && met(c, b);
const tell = (c: Campaign, b: Beat): Campaign => ({ ...c, seen: [...c.seen, b.id], flags: [...new Set([...c.flags, ...(b.sets ?? [])])] });

/**
 * The next story beat to show on the world map, and the campaign once it has been shown. Call until `beat` is null:
 * a beat may set a flag that another one waits for.
 */
export function nextBeat(realm: Realm, c: Campaign): { beat: Beat | null; campaign: Campaign } {
  const due = (b: Beat) => {
    if (b.when.at === 'begin') return true;
    if (b.when.at === 'finished') return finished(realm, c);
    if (b.when.at === 'before' || !c.news) return false;
    return (b.when.at === 'won') === c.news.won && (b.when.region ?? c.news.region) === c.news.region;
  };
  // What just happened is answered before the ending.
  const order = ['begin', 'won', 'lost', 'finished'];
  const beat = realm.beats.filter((b) => ready(c, b) && due(b)).sort((a, b) => order.indexOf(a.when.at) - order.indexOf(b.when.at))[0] ?? null;
  return beat ? { beat, campaign: tell(c, beat) } : { beat, campaign: c.news ? { ...c, news: null } : c };
}

/** As nextBeat, for the moment before marching on a region. */
export function beatBefore(realm: Realm, c: Campaign, id: string): { beat: Beat | null; campaign: Campaign } {
  const beat = realm.beats.find((b) => b.when.at === 'before' && (b.when.region ?? id) === id && ready(c, b)) ?? null;
  return beat ? { beat, campaign: tell(c, beat) } : { beat, campaign: c };
}

/** Fit a saved campaign to the world as it is now: new regions start as designed, removed ones are forgotten. */
export function refit(realm: Realm, c: Campaign): Campaign {
  return { ...c, owners: Object.fromEntries(realm.regions.map((r) => [r.id, c.owners[r.id] ?? r.owner])) };
}

/** Mistakes in a realm, in plain words. Run by the tests, so a typo in a region or beat is caught before anyone plays. */
export function problems(realm: Realm, levels: Level[] = []): string[] {
  const out: string[] = [], ids = realm.regions.map((r) => r.id), known = (id: string) => ids.includes(id);
  const twice = (list: string[], what: string) => { for (const x of new Set(list.filter((v, i) => list.indexOf(v) !== i))) out.push(`${what} "${x}" appears twice`); };
  twice(ids, 'Region');
  twice(realm.beats.map((b) => b.id), 'Beat');
  twice(realm.links.map((l) => [...l].sort().join(' to ')), 'Link');
  for (const r of realm.regions) {
    if (r.x < 4 || r.x > 96 || r.y < 4 || r.y > 58) out.push(`Region "${r.id}" is off the map or too near its edge`);
    if (!Number.isInteger(r.seed)) out.push(`Region "${r.id}" needs a whole number as its seed`);
  }
  for (const l of realm.links) for (const id of l) if (!known(id)) out.push(`Link ${l.join(' to ')} names an unknown region "${id}"`);
  for (const l of realm.links) if (l[0] === l[1]) out.push(`Region "${l[0]}" is linked to itself`);
  if (realm.opening !== undefined) {
    if (!known(realm.opening)) out.push(`The opening names an unknown region "${realm.opening}"`);
    if (realm.regions.some((r) => r.owner === 0)) out.push('A campaign with an opening battle must start with no region held');
  } else if (!realm.regions.some((r) => r.owner === 0)) out.push('The player starts with no region');
  if (!realm.regions.some((r) => r.owner === 1)) out.push('Crimson starts with no region, so the campaign is already won');
  for (const b of realm.beats) {
    if (!b.pages.length) out.push(`Beat "${b.id}" has no pages`);
    if ('region' in b.when && b.when.region && !known(b.when.region)) out.push(`Beat "${b.id}" names an unknown region "${b.when.region}"`);
  }
  const set = new Set([...realm.beats.flatMap((b) => b.sets ?? []), ...levels.flatMap((l) => l.triggers.flatMap((t) => t.then.filter((a) => a.type === 'flag' && a.is === 'set').map((a) => String(a.flag))))]);
  twice(levels.flatMap((l) => l.region ?? []), 'A level for region');
  for (const l of levels) if (l.region !== null && !known(l.region)) out.push(`Level "${l.id}" is for an unknown region "${l.region}"`);
  for (const x of [...realm.regions, ...realm.beats]) for (const f of x.needs ?? []) if (!set.has(f)) out.push(`"${x.id}" needs the flag "${f}", but no beat or level sets it`);
  for (const x of [...realm.regions, ...realm.beats]) for (const id of x.after ?? []) if (!known(id)) out.push(`"${x.id}" waits for an unknown region "${id}"`);
  if (realm.start) {
    const open = together(realm.start, ...realm.regions.map((r) => r.unlocks ?? {}), ...levels.flatMap((l) => l.triggers.flatMap((t) => t.then.filter((a) => a.side === 0 && a.is === 'unlocked').map((a) => (a.type === 'unlockUnit' ? { units: [a.unit] } : { buildings: [a.building] }) as Partial<Kit>))));
    for (const kind of KINDS) for (const t of ALL[kind]) if (!(open[kind] as string[]).includes(t)) out.push(`Nothing unlocks the ${labels({ ...noLocks(), [kind]: [t] })[0]}`);
  } else if (realm.regions.some((r) => r.unlocks)) out.push('Regions unlock things, but the realm has no "start" list, so everything is open from the beginning');
  const reached = new Set(realm.regions.filter((r) => r.owner === 0 || r.id === realm.opening).map((r) => r.id));
  for (const id of reached) for (const n of neighbours(realm, id)) reached.add(n);
  for (const id of ids) if (!reached.has(id)) out.push(`Region "${id}" cannot be reached from the player's start`);
  return out;
}
