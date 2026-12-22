import { type Check, each, one, shape } from './check';
import { BUILDINGS, FRONT_TYPES, SUPPORT_TYPES, UNITS, elitesOf, rosterOf } from './data';
import type { BuildingType, CompanyDesign, Improvement, Kit, SoldierType } from './types';

/*
 * Soldiers and buildings are locked separately, and neither lock says anything about the other. A soldier still needs the building
 * that allows it, as always: a captured Barracks musters no Archers while Archers are locked, and unlocked Archers still need a Barracks.
 * Locks only stop new purchases. Companies already on the map fight on and are refilled.
 */

/** Everything that can be locked. */
export const ALL: Kit = { units: [...FRONT_TYPES, ...SUPPORT_TYPES, 'engineer', 'settler'], buildings: Object.keys(BUILDINGS) as BuildingType[] };
export const KINDS = ['units', 'buildings'] as const;

export const noLocks = (): Kit => ({ units: [], buildings: [] });
/** Everything except what is in `open`. A list left out means all of that kind is open. */
export const allBut = (open: Partial<Kit> = {}): Kit => ({
  units: ALL.units.filter((t) => open.units && !open.units.includes(t)), buildings: ALL.buildings.filter((t) => open.buildings && !open.buildings.includes(t)),
});
export const together = (...kits: Partial<Kit>[]): Kit => ({
  units: ALL.units.filter((t) => kits.some((k) => k.units?.includes(t))), buildings: ALL.buildings.filter((t) => kits.some((k) => k.buildings?.includes(t))),
});
export const less = (a: Kit, b: Partial<Kit>): Kit => ({ units: a.units.filter((t) => !b.units?.includes(t)), buildings: a.buildings.filter((t) => !b.buildings?.includes(t)) });
/** The same kit with one thing put in or taken out. */
export function withItem(k: Kit, kind: keyof Kit, item: string, has: boolean): Kit {
  const rest = (k[kind] as string[]).filter((t) => t !== item);
  return { ...k, [kind]: has ? [...rest, item] : rest };
}
/** Levels and saves from before there were engineers: where nothing else could be bought, neither can they. */
export const withEngineers = (locked: Kit): Kit =>
  (locked.units.length === ALL.units.length - 1 && !locked.units.includes('engineer') ? { ...locked, units: ALL.units.filter(() => true) } : locked);
/** Nothing at all may be bought: a battle without a purse. Gold is neither shown nor earned in it. */
export const purseless = (locked: Kit): boolean => KINDS.every((k) => locked[k].length >= ALL[k].length);
/** The first soldier of a design that may not be mustered. */
export const lockedIn = (locked: Kit, d: CompanyDesign): SoldierType | undefined => rosterOf(d).find((t) => locked.units.includes(t));

/** The elites that open a building's path to better soldiers: its own, or any at all where it trains none. */
export const openedBy = (b: BuildingType): SoldierType[] => { const own = elitesOf(b); return own.length ? own : ALL.units.filter((t) => UNITS[t].eliteOf); };
/** Improving for better soldiers comes with the elites, late in the campaign. The other two paths come with the building. */
export const improvementLocked = (locked: Kit, b: BuildingType, i: Improvement): boolean => i === 'elite' && openedBy(b).every((t) => locked.units.includes(t));

export const checkKit: Check = shape({ units: each(one(...ALL.units), 0, 100), buildings: each(one(...ALL.buildings), 0, 100) });
