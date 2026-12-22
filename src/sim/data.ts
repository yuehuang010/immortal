import { Terrain, type BuildingType, type Improvement, type CompanyDesign, type Formation, type Rates, type SoldierType, type TerrainId } from './types';

export type UnitClass = 'infantry' | 'spear' | 'heavy' | 'cavalry' | 'ranged' | 'caster' | 'beast';

export interface UnitDef {
  label: string;
  blurb: string;
  cls: UnitClass;
  role: 'captain' | 'front' | 'support' | 'other';
  hp: number;
  atk: number;
  armor: number;
  /** Tiles. Under 1.5 is melee. */
  range: number;
  /** Seconds between attacks. */
  cooldown: number;
  /** Tiles per second on open ground. */
  speed: number;
  bonus: Partial<Record<UnitClass, number>>;
  ignoresArmor?: boolean;
  /** Heals this much per action instead of attacking. */
  heals?: number;
  /** Gold per soldier. */
  cost: number;
  /** Resource upkeep per minute, per soldier. */
  upkeep: Partial<Rates>;
  requires?: BuildingType;
  /** Slips through enemy lines unseen and goes for the weakest, until it strikes. See `unseen` in step.ts. */
  stealth?: boolean;
  /** A support soldier that can also fill the front line. */
  leads?: boolean;
  /** The everyday soldier this is the better form of. */
  eliteOf?: SoldierType;
  /** The building that has to be improved for elites before this one can be mustered. */
  master?: BuildingType;
  /** Rides at its own pace in any formation, and loses nothing to it in a fight: see `formationFor`. */
  steady?: boolean;
  /** Its company sees into, through and from inside forests: see refreshVision. */
  treeSight?: boolean;
  /** An elite's health against its everyday form's. */
  toughness?: number;
}

/** How a blow is worked out: see `fight` and `hurt` in step.ts. */
export const BLOW = {
  /** Morale scales a blow from this, when the company is broken, up to 1 when it is steady. */
  broken: 0.65,
  /** Luck: a blow lands at anything from 1 - luck to 1 + luck times. */
  luck: 0.15,
  /** Striking down from hills at someone who is not on them. */
  downhill: 1.15,
  /** The share of a blow that always gets through armour. */
  throughArmour: 0.25,
  /** Against a company that is withdrawing. */
  withdrawing: 1.2,
  /** From behind: this far off the way the company faces, in radians, a blow lands harder and shakes it more. */
  flankAngle: 1.9,
  flank: 1.2,
  flankMorale: 1.6,
} as const;
/** A soldier whose range is beyond this shoots; anyone closer fights hand to hand. */
export const SHOOTS_FROM = 2;

const COMMON: Record<Exclude<SoldierType, Elite>, UnitDef> = {
  captain:   { label: 'Captain', blurb: 'Leads the company.', cls: 'infantry', role: 'captain', hp: 130, atk: 13, armor: 4, range: 0.9, cooldown: 1.1, speed: 2.2, bonus: {}, cost: 50, upkeep: {} },
  footman:   { label: 'Footman', blurb: 'Dependable and cheap. No weaknesses, no strengths.', cls: 'infantry', role: 'front', hp: 80, atk: 11, armor: 3, range: 0.9, cooldown: 1.0, speed: 2.0, bonus: { spear: 1.3 }, cost: 12, upkeep: {} },
  spearman:  { label: 'Spearman', blurb: 'Stops cavalry cold.', cls: 'spear', role: 'front', hp: 86, atk: 11.5, armor: 3, range: 1.25, cooldown: 1.1, speed: 1.9, bonus: { cavalry: 2.2, beast: 1.4 }, cost: 11, upkeep: { wood: 0.25 }, requires: 'barracks' },
  shieldbearer: { label: 'Shieldbearer', blurb: 'Slow plate infantry. Fire ignores their armour.', cls: 'heavy', role: 'front', hp: 108, atk: 12.5, armor: 6, range: 0.9, cooldown: 1.3, speed: 1.5, bonus: { infantry: 1.25, spear: 1.25 }, cost: 21, upkeep: { iron: 0.5 }, requires: 'forge' },
  lancer:    { label: 'Lancer', blurb: 'Fast riders that run down archers and mages.', cls: 'cavalry', role: 'front', hp: 104, atk: 16, armor: 4, range: 1.1, cooldown: 1.2, speed: 3.2, bonus: { ranged: 1.8, caster: 1.8, infantry: 1.1 }, cost: 18, upkeep: { iron: 0.25, wood: 0.25 }, requires: 'stable' },
  archer:    { label: 'Archer', blurb: 'Long range. Weak against plate.', cls: 'ranged', role: 'support', hp: 50, atk: 13, armor: 1, range: 5.0, cooldown: 1.5, speed: 2.0, bonus: { caster: 1.3, spear: 1.2 }, cost: 22, upkeep: { wood: 0.5 }, requires: 'barracks', leads: true },
  mage:      { label: 'Mage', blurb: 'Fire that ignores armour.', cls: 'caster', role: 'support', hp: 46, atk: 16, armor: 0, range: 4.2, cooldown: 2.0, speed: 1.9, bonus: { heavy: 2.1, beast: 1.4 }, ignoresArmor: true, cost: 34, upkeep: { mana: 1 }, requires: 'shrine' },
  priest:    { label: 'Priest', blurb: 'Heals the company and steadies its nerve.', cls: 'caster', role: 'support', hp: 48, atk: 0, armor: 1, range: 4.0, cooldown: 1.8, speed: 1.9, bonus: {}, heals: 13, cost: 28, upkeep: { mana: 1 }, requires: 'shrine' },
  assassin:  { label: 'Assassin', blurb: 'Slips past the front line unseen and kills the weakest. Dies quickly once it has struck.', cls: 'infantry', role: 'support', hp: 50, atk: 21, armor: 1, range: 0.9, cooldown: 1.2, speed: 2.5, bonus: { ranged: 1.3, caster: 1.3 }, stealth: true, cost: 22, upkeep: { iron: 0.5 }, requires: 'hideout' },
  militia:   { label: 'Militia', blurb: 'Townsfolk with spears.', cls: 'spear', role: 'other', hp: 62, atk: 9, armor: 2, range: 1.1, cooldown: 1.1, speed: 1.9, bonus: { cavalry: 1.5 }, cost: 0, upkeep: {} },
  settler:   { label: 'Settler', blurb: 'Founds a new village.', cls: 'infantry', role: 'other', hp: 45, atk: 4, armor: 0, range: 0.9, cooldown: 1.4, speed: 1.7, bonus: {}, cost: 30, upkeep: {} },
  engineer:  { label: 'Engineer', blurb: 'Builds outposts.', cls: 'infantry', role: 'other', hp: 60, atk: 5, armor: 1, range: 0.9, cooldown: 1.3, speed: 1.9, bonus: {}, cost: 0, upkeep: {} },
  wolf:      { label: 'Dire Wolf', blurb: 'Hunts in packs.', cls: 'beast', role: 'other', hp: 52, atk: 10, armor: 1, range: 0.9, cooldown: 0.9, speed: 3.0, bonus: { ranged: 1.4, caster: 1.4 }, cost: 0, upkeep: {} },
  brigand:   { label: 'Brigand', blurb: 'Deserters and outlaws.', cls: 'infantry', role: 'other', hp: 72, atk: 10, armor: 2, range: 0.9, cooldown: 1.0, speed: 2.0, bonus: {}, cost: 0, upkeep: {} },
  ogre:      { label: 'Ogre', blurb: 'Enormous and slow.', cls: 'beast', role: 'other', hp: 230, atk: 27, armor: 4, range: 1.2, cooldown: 1.9, speed: 1.6, bonus: {}, cost: 0, upkeep: {} },
  troll:     { label: 'Troll', blurb: 'Strong as a mill wheel and about as clever.', cls: 'beast', role: 'other', hp: 440, atk: 34, armor: 4, range: 1.3, cooldown: 2.4, speed: 1.35, bonus: {}, cost: 0, upkeep: {} },
};

type Elite = 'vanguard' | 'halberdier' | 'ironguard' | 'knight' | 'sentinel' | 'embermage' | 'archbishop' | 'nightblade';
/** Gold of each front line soldier's price that the captain's price carries instead. */
const LED = 5;
/** An elite costs this many times the full price of its everyday form, and has this much of its health unless it has a gift of toughness. */
export const ELITE_PRICE = 1.7, ELITE_TOUGHNESS = 1.3;
/**
 * Each everyday soldier has an elite form: the same strengths and weaknesses, the same building and the same upkeep, but better at its job. That building must be improved for elites; Vanguards need the Barracks.
 * It costs more than its extra strength is worth, so it pays off once every company slot is in use.
 * Some have a gift of their own besides: `more` sets it, and `toughness` is its health against the everyday soldier's.
 */
const elite = (base: keyof typeof COMMON, label: string, blurb: string, toughness = ELITE_TOUGHNESS, more: Partial<UnitDef> = {}): UnitDef => {
  const u = COMMON[base], led = u.role === 'front' ? LED : 0;
  return { ...u, label, blurb, hp: Math.round(u.hp * toughness), atk: Math.round(u.atk * 2.5) / 2, armor: u.armor + 1, ...(u.heals ? { heals: Math.round(u.heals * 1.3) } : {}), cost: Math.round((u.cost + led) * ELITE_PRICE) - led, eliteOf: base, master: u.requires ?? 'barracks', toughness, ...more };
};
export const UNITS: Record<SoldierType, UnitDef> = {
  ...COMMON,
  vanguard:   elite('footman', 'Vanguard', 'Sworn swords of the old army, far harder to kill. Still without a weakness.', 1.8),
  // Reach to strike over a comrade's shoulder from the second rank, still short of the archers' 2 and over, so it fights hand to hand.
  halberdier: elite('spearman', 'Halberdier', 'Long blades that reach over the front rank. No horse will charge them.', 1.6, { range: 2 }),
  ironguard:  elite('shieldbearer', 'Ironguard', 'Full plate from head to heel, and hard to bring down. Fire still ignores it.', 1.5),
  knight:     elite('lancer', 'Knight', 'Armoured riders that break through to archers and mages. No formation slows them or blunts their charge.', 1.55, { steady: true }),
  sentinel:   elite('archer', 'Sentinel', 'Watches from afar and seldom misses. Sees through forests. Weak against plate.', 1.3, { treeSight: true }),
  embermage:  elite('mage', 'Embermage', 'Hotter fire, and armour is no help against it.', 1.5),
  archbishop: elite('priest', 'Archbishop', 'Heals the company faster and steadies its nerve.', 1.3, { heals: 15 }),
  nightblade: elite('assassin', 'Nightblade', 'Nobody sees the Nightblade pass the front line. The weakest soldier dies first.', 1.5),
};
/** The elite form of an everyday soldier. */
export const eliteFor = (t: SoldierType): SoldierType | undefined => (Object.keys(UNITS) as SoldierType[]).find((e) => UNITS[e].eliteOf === t);


const girth = (t: SoldierType) => (t === 'ogre' || t === 'troll' ? 1.25 : UNITS[t].cls === 'cavalry' ? 1.05 : 0.9);
/** How close two soldiers can stand, middle to middle. */
export const bodyGap = (a: SoldierType, b: SoldierType): number =>
  Math.max(girth(a), girth(b));
/** How far a soldier can strike another, and how close it walks to do so. Never nearer than their bodies allow, or they would shove each other. */
export const strikeReach = (a: SoldierType, b: SoldierType) => {
  const gap = bodyGap(a, b), { range } = UNITS[a];
  return { strike: Math.max(range, gap + 0.15), stand: Math.max(range * 0.9, gap + 0.03) };
};

export const FRONT_TYPES: SoldierType[] = ['footman', 'spearman', 'shieldbearer', 'lancer', 'vanguard', 'halberdier', 'ironguard', 'knight'];
export const SUPPORT_TYPES: SoldierType[] = ['archer', 'mage', 'priest', 'assassin', 'sentinel', 'embermage', 'archbishop', 'nightblade'];
/** Everyone who can stand in a support post: the front line's soldiers too, one to a post. */
export const COMPANY_TYPES: SoldierType[] = [...SUPPORT_TYPES, ...FRONT_TYPES];
/** Can fill a company's front line: the front line's soldiers, and archers. */
export const canLead = (t: SoldierType): boolean => UNITS[t].role === 'front' || !!UNITS[t].leads;
export const LEADERS: SoldierType[] = COMPANY_TYPES.filter(canLead);
export const FRONT_COUNT = 4;

export interface BuildingDef { label: string; blurb: string; cost: number; seconds: number; produces: Partial<Rates>; upkeep: Partial<Rates> }
export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  market:   { label: 'Market', blurb: '+35 gold per minute.', cost: 110, seconds: 20, produces: { gold: 35 }, upkeep: {} },
  quarry:   { label: 'Quarry', blurb: '+4 stone per minute.', cost: 80, seconds: 16, produces: { stone: 4 }, upkeep: {} },
  sawmill:  { label: 'Sawmill', blurb: '+4 wood per minute.', cost: 80, seconds: 16, produces: { wood: 4 }, upkeep: {} },
  forge:    { label: 'Forge', blurb: '+4 iron per minute. Allows Shieldbearers.', cost: 110, seconds: 22, produces: { iron: 4 }, upkeep: {} },
  shrine:   { label: 'Shrine', blurb: '+4 mana per minute. Allows Mages and Priests.', cost: 130, seconds: 24, produces: { mana: 4 }, upkeep: { stone: 1 } },
  barracks: { label: 'Barracks', blurb: 'Allows Spearmen and Archers. +1 company.', cost: 100, seconds: 20, produces: {}, upkeep: { wood: 1 } },
  stable:   { label: 'Stable', blurb: 'Allows Lancers.', cost: 120, seconds: 22, produces: {}, upkeep: { wood: 1 } },
  hideout:  { label: 'Hideout', blurb: 'Allows Assassins.', cost: 120, seconds: 22, produces: {}, upkeep: { wood: 1 } },
  walls:    { label: 'Walls', blurb: '+60% settlement strength, two more militia.', cost: 120, seconds: 26, produces: {}, upkeep: { stone: 2 } },
};

/** Gold for each spare resource sold. Buying one costs SHORTFALL_PRICE, twice as much, so nobody gains by going round in circles. */
export const SALE_PRICE = 4;
/** What improving a building costs, as a share of its own price, and how long it takes. */
export const IMPROVING: Record<Improvement, { price: number; seconds: number }> = { trade: { price: 0.8, seconds: 18 }, yield: { price: 1, seconds: 18 }, elite: { price: 1.5, seconds: 30 } };
export const IMPROVEMENTS_ORDER: Improvement[] = ['trade', 'yield', 'elite'];
/** `sells`: the most it sells a minute, and only what is spare. `produces`: on top of what the building makes. */
export interface ImprovementDef { label: string; blurb: string; sells?: Partial<Rates>; produces?: Partial<Rates> }
const ELITES_HERE = 'Elite soldiers can be mustered here.';
export const IMPROVEMENTS: Record<BuildingType, Record<Improvement, ImprovementDef>> = {
  market: {
    trade: { label: 'Caravans', blurb: 'Sells up to 4 of each spare resource per minute, for 4 gold apiece.', sells: { stone: 4, wood: 4, iron: 4, mana: 4 } },
    yield: { label: 'Covered stalls', blurb: '+20 gold per minute.', produces: { gold: 20 } },
    elite: { label: 'Provisioner', blurb: 'All your companies heal and refill their ranks 40% faster.' } },
  quarry: {
    trade: { label: 'Stone merchant', blurb: 'Sells up to 10 spare stone per minute, for 4 gold apiece.', sells: { stone: 10 } },
    yield: { label: 'Deeper cuts', blurb: '+4 stone per minute.', produces: { stone: 4 } },
    elite: { label: 'Whetstones', blurb: 'All your soldiers who fight hand to hand deal 10% more damage.' } },
  sawmill: {
    trade: { label: 'Timber merchant', blurb: 'Sells up to 10 spare wood per minute, for 4 gold apiece.', sells: { wood: 10 } },
    yield: { label: 'Second saw', blurb: '+4 wood per minute.', produces: { wood: 4 } },
    elite: { label: 'Fletcher', blurb: 'All your Archers and Sentinels deal 10% more damage.' } },
  forge: {
    trade: { label: 'Iron merchant', blurb: 'Sells up to 10 spare iron per minute, for 4 gold apiece.', sells: { iron: 10 } },
    yield: { label: 'Great bellows', blurb: '+4 iron per minute.', produces: { iron: 4 } },
    elite: { label: 'Master blacksmith', blurb: ELITES_HERE } },
  shrine: {
    trade: { label: 'Crystal trade', blurb: 'Sells up to 10 spare mana per minute, for 4 gold apiece.', sells: { mana: 10 } },
    yield: { label: 'Wellspring', blurb: '+4 mana per minute.', produces: { mana: 4 } },
    elite: { label: 'Inner circle', blurb: ELITES_HERE } },
  barracks: {
    trade: { label: 'Quartermaster', blurb: 'Sells up to 6 spare wood per minute, for 4 gold apiece.', sells: { wood: 6 } },
    yield: { label: 'Work parties', blurb: '+3 wood per minute.', produces: { wood: 3 } },
    elite: { label: 'Veterans hall', blurb: ELITES_HERE } },
  stable: {
    trade: { label: 'Carters', blurb: 'Sells up to 3 spare wood and 3 spare stone per minute, for 4 gold apiece.', sells: { wood: 3, stone: 3 } },
    yield: { label: 'Horse breeding', blurb: '+18 gold per minute.', produces: { gold: 18 } },
    elite: { label: 'Tiltyard', blurb: ELITES_HERE } },
  hideout: {
    trade: { label: 'Smugglers', blurb: 'Sells up to 4 spare iron and 4 spare mana per minute, for 4 gold apiece.', sells: { iron: 4, mana: 4 } },
    yield: { label: 'Back road tolls', blurb: '+18 gold per minute.', produces: { gold: 18 } },
    elite: { label: 'Shadow school', blurb: ELITES_HERE } },
  walls: {
    trade: { label: 'Gate market', blurb: 'Sells up to 6 spare stone per minute, for 4 gold apiece.', sells: { stone: 6 } },
    yield: { label: 'Masons yard', blurb: '+3 stone per minute.', produces: { stone: 3 } },
    elite: { label: 'Veteran watch', blurb: 'Militia here hit 50% harder and have 3 more armour.' } },
};
/** What the improvements for better soldiers do where they allow no elites. Keep the words above in step. */
export const BOONS = { provisioner: 1.4, whetstones: 1.1, fletcher: 1.1, watchBlow: 1.5, watchArmour: 3 };
export const improvementCost = (b: BuildingType, i: Improvement): number => Math.round((BUILDINGS[b].cost * IMPROVING[i].price) / 5) * 5;
/** The elites a building allows once improved for them. None for one that trains nobody. */
export const elitesOf = (b: BuildingType): SoldierType[] => (Object.keys(UNITS) as SoldierType[]).filter((t) => UNITS[t].master === b);

export const LEVELS = {
  0: { label: 'Outpost', slots: 0, hp: 350, supply: 7, sight: 9, gold: 0, cap: 0, militia: 3, upkeep: { stone: 2 } as Partial<Rates>, upgradeCost: 0, upgradeSeconds: 0 },
  1: { label: 'Village', slots: 2, hp: 500, supply: 8, sight: 10, gold: 50, cap: 2, militia: 4, upkeep: {} as Partial<Rates>, upgradeCost: 220, upgradeSeconds: 35 },
  2: { label: 'Town', slots: 4, hp: 850, supply: 11, sight: 12, gold: 80, cap: 3, militia: 6, upkeep: { stone: 2 } as Partial<Rates>, upgradeCost: 450, upgradeSeconds: 55 },
  3: { label: 'City', slots: 6, hp: 1300, supply: 14, sight: 14, gold: 120, cap: 5, militia: 8, upkeep: { stone: 4 } as Partial<Rates>, upgradeCost: 0, upgradeSeconds: 0 },
} as const;

export const SITE_YIELD: Rates = { gold: 40, stone: 6, wood: 6, iron: 6, mana: 6 };
/** A raided settlement supplies nobody until it is repaired to this share of its strength... */
export const SUPPLY_BACK_AT = 0.8;
/** ...and this many seconds have passed without a blow. */
export const SIEGE_OVER = 5;
/** Gold per minute paid for each missing unit of a resource. */
export const SHORTFALL_PRICE = 8;
export const SETTLER_COST = 200;
/** A party of engineers, and then each outpost they build. They stay to build more. */
export const ENGINEER_COST = 80, ENGINEERS = 3, OUTPOST_COST = 100;
/** Seconds one party takes to build an outpost. Nothing is built while nobody is there. */
export const OUTPOST_SECONDS = 25;
/** The most companies a side can have, however many towns it holds. */
export const MAX_COMPANIES = 12;
export const MIN_SETTLEMENT_DISTANCE = 13;
/** An outpost may stand nearer to a town, and a village nearer to an outpost. */
export const MIN_OUTPOST_DISTANCE = 8;
/** Half the width of a settlement's solid ground: three tiles square, whatever its level, so growing never traps anyone. */
export const TOWN_HALF = 1.5;

export interface FormationDef { label: string; blurb: string; speed: number; atk: number; armor: number }
export const FORMATIONS: Record<Formation, FormationDef> = {
  column: { label: 'Column', blurb: 'Marches 35% faster. Fights badly.', speed: 1.35, atk: 0.75, armor: -2 },
  line:   { label: 'Line', blurb: 'Balanced.', speed: 1, atk: 1, armor: 0 },
  wedge:  { label: 'Wedge', blurb: '+20% damage, less armour.', speed: 1.05, atk: 1.2, armor: -1.5 },
  shield: { label: 'Shield', blurb: 'Tough but slow.', speed: 0.7, atk: 0.85, armor: 2.5 },
};

/** What a formation does for one soldier: Knights keep what it gives in a fight but nothing it takes away, and ride at their own pace in any of them. */
export function formationFor(f: Formation, t: SoldierType): FormationDef {
  const d = FORMATIONS[f];
  return UNITS[t].steady ? { ...d, speed: 1, atk: Math.max(1, d.atk), armor: Math.max(0, d.armor) } : d;
}

/** speed 0 = impassable; forests and fords halve it. `cover` reduces damage taken. Forests also hide what is in them: see refreshVision. */
export const TERRAIN: Record<TerrainId, { label: string; speed: number; cover: number }> = {
  [Terrain.Grass]:    { label: 'Grassland', speed: 1, cover: 0 },
  [Terrain.Forest]:   { label: 'Forest', speed: 0.5, cover: 0.25 },
  [Terrain.Hills]:    { label: 'Hills', speed: 0.7, cover: 0.15 },
  [Terrain.Water]:    { label: 'Water', speed: 0, cover: 0 },
  [Terrain.Mountain]: { label: 'Mountain', speed: 0, cover: 0 },
  [Terrain.Road]:     { label: 'Road', speed: 1.35, cover: 0 },
  [Terrain.Ford]:     { label: 'Ford', speed: 0.5, cover: -0.15 },
};

export function rosterOf(d: CompanyDesign): SoldierType[] {
  const r: SoldierType[] = ['captain'];
  for (let i = 0; i < FRONT_COUNT; i++) r.push(d.front);
  for (const s of d.support) if (s) r.push(s);
  return r;
}
/** Every soldier in the company rides, so its captain rides too. */
export const mounted = (d: CompanyDesign) => [d.front, ...d.support].every((t) => !t || UNITS[t].cls === 'cavalry');
/** Whose pace a soldier keeps: a captain of riders rides as his front line does, in speed and in what a formation does to it. */
export const rideAs = (c: { kind: string; design: CompanyDesign }, t: SoldierType): SoldierType =>
  t === 'captain' && c.kind === 'army' && mounted(c.design) ? c.design.front : t;
export const designCost = (d: CompanyDesign) => rosterOf(d).reduce((n, t) => n + UNITS[t].cost, 0);
/** Seconds in supply until a new company is at full strength. Its captain is there at once. */
export const designSeconds = (d: CompanyDesign) => Math.round(8 + designCost(d) / 12);
export function designUpkeep(d: CompanyDesign): Partial<Rates> {
  const u: Partial<Rates> = {};
  for (const t of rosterOf(d)) for (const [k, v] of Object.entries(UNITS[t].upkeep)) u[k as keyof Rates] = (u[k as keyof Rates] ?? 0) + v!;
  return u;
}
export const designRequires = (d: CompanyDesign): BuildingType[] =>
  [...new Set(rosterOf(d).map((t) => UNITS[t].requires ?? UNITS[t].master).filter((b): b is BuildingType => !!b))];
/** The buildings that must be improved for elites before this company can be mustered. */
export const designMasters = (d: CompanyDesign): BuildingType[] =>
  [...new Set(rosterOf(d).map((t) => UNITS[t].master).filter((b): b is BuildingType => !!b))];
