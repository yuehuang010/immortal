import type { Script } from './level';
import type { Biome } from './mapgen';

// Shared data model. Positions are in tile units (floats); tile (3,4) has its centre at (3.5,4.5).

export const TICKS_PER_SECOND = 20;

/** 0 = human, 1 = rival, 2 = neutral warbands. */
export type PlayerId = 0 | 1 | 2;
export const NEUTRAL: PlayerId = 2;

export const Terrain = { Grass: 0, Forest: 1, Hills: 2, Water: 3, Mountain: 4, Road: 5, Ford: 6 } as const;
export type TerrainId = (typeof Terrain)[keyof typeof Terrain];

export type ResourceKind = 'stone' | 'wood' | 'iron' | 'mana';
export type SiteKind = 'gold' | ResourceKind;
export type Rates = Record<SiteKind, number>;

export type SoldierType =
  | 'captain' | 'footman' | 'spearman' | 'shieldbearer' | 'lancer'
  | 'archer' | 'mage' | 'priest' | 'assassin'
  | 'vanguard' | 'halberdier' | 'ironguard' | 'knight'
  | 'sentinel' | 'embermage' | 'archbishop' | 'nightblade'
  | 'militia' | 'settler' | 'engineer'
  | 'wolf' | 'brigand' | 'ogre' | 'troll';

export type BuildingType =
  | 'market' | 'quarry' | 'sawmill' | 'forge' | 'shrine' | 'barracks' | 'stable' | 'hideout' | 'walls';

/** What a finished building can become, one of the three for good: it sells what is spare, makes more, or makes better soldiers. */
export type Improvement = 'trade' | 'yield' | 'elite';

export type Formation = 'column' | 'line' | 'wedge' | 'shield';
/** 'settler' is any party that builds and never fights: settlers, and engineers. */
export type CompanyKind = 'army' | 'settler' | 'militia' | 'monster';

export interface GameMap {
  w: number;
  h: number;
  /** TerrainId per tile, row-major: terrain[y * w + x]. */
  terrain: Uint8Array;
  /** What kind of land it is. It only decides how the ground is painted; left out, a green valley. */
  biome?: Biome;
  /** Stable 0..255 noise per tile for choosing art variants. */
  variant: Uint8Array;
  /** 1 where a building stands: nobody walks there. See refreshFootprints. */
  blocked: Uint8Array;
}

/** Some soldiers and some buildings. */
export interface Kit { units: SoldierType[]; buildings: BuildingType[] }

export interface Player {
  id: PlayerId;
  name: string;
  gold: number;
  /** Per minute. Gold is already net of everything, including bought shortfalls. */
  net: Rates;
  production: Rates;
  upkeep: Rates;
  companyCap: number;
  companyCount: number;
  /** Per tile, 1 = seen at least once. */
  explored: Uint8Array;
  /** Per tile, 1 = visible right now. */
  visible: Uint8Array;
  /** Per tile, 1 = inside this player's supply. */
  supply: Uint8Array;
  /** Bumped each time `supply` changes. */
  supplyVersion: number;
  /** What may not be bought in this battle. Soldiers and buildings are locked separately: see locks.ts. */
  locked: Kit;
}

export interface BuildingSlot {
  type: BuildingType;
  /** 0..1; 1 = complete. */
  progress: number;
  /** The path chosen for it, if any. */
  improved?: Improvement;
  /** 0..1 while that is being built; gone once it is done. */
  improving?: number;
}

export interface CompanyDesign {
  name: string;
  front: SoldierType;
  support: [SoldierType | null, SoldierType | null];
}

export interface Settlement {
  id: number;
  owner: PlayerId;
  name: string;
  x: number;
  y: number;
  /** 0 outpost, 1 village, 2 town, 3 city. */
  level: 0 | 1 | 2 | 3;
  hp: number;
  maxHp: number;
  supplyRadius: number;
  buildings: BuildingSlot[];
  /** 0..1 while upgrading, or while an outpost is being built; else null. */
  upgrade: number | null;
  rally: { x: number; y: number } | null;
  /** Militia inside the walls, counted in healthy men. Nobody sees them until the town is threatened. */
  garrison: number;
  /** The militia company while it is out fighting, else null. */
  militiaId: number | null;
  /** Seconds before a wiped-out garrison starts to re-form. */
  militiaTimer: number;
  /** Tick it was last damaged. */
  lastHitTick: number;
  /** Struck or captured, and not yet repaired: it supplies nobody until this clears. */
  raided: boolean;
}

export interface Site {
  id: number;
  kind: SiteKind;
  x: number;
  y: number;
  owner: PlayerId;
  /** 0..1 progress of `claimant`. */
  claim: number;
  claimant: PlayerId | null;
}

export interface Soldier {
  id: number;
  type: SoldierType;
  x: number;
  y: number;
  /** Position last tick, for interpolation. */
  px: number;
  py: number;
  /** Radians; 0 = east, PI/2 = south (screen down). */
  facing: number;
  hp: number;
  maxHp: number;
  anim: 'idle' | 'walk' | 'attack';
  /** Tick the last blow landed, or the last shot was loosed. */
  attackTick: number;
  /** Last tick spent in reach of a target, waiting to strike. */
  aimTick: number;
  /** Ticks until it may attack again. */
  cooldown: number;
  targetId: number | null;
}

export type Order =
  | { type: 'hold' }
  | { type: 'march'; x: number; y: number }
  | { type: 'withdraw'; x: number; y: number }
  | { type: 'attackSettlement'; settlementId: number }
  | { type: 'found'; x: number; y: number };

export type CompanyState = 'idle' | 'marching' | 'fighting' | 'withdrawing' | 'routing';

export interface Company {
  id: number;
  owner: PlayerId;
  kind: CompanyKind;
  name: string;
  design: CompanyDesign;
  /** Living soldiers only. */
  soldiers: Soldier[];
  /** Full-strength roster size. */
  rosterSize: number;
  /** Anchor (company centre); px/py = last tick. */
  x: number;
  y: number;
  px: number;
  py: number;
  facing: number;
  formation: Formation;
  order: Order;
  /** Remaining waypoints. */
  path: { x: number; y: number }[];
  state: CompanyState;
  /** 0..100. */
  morale: number;
  supplied: boolean;
  /** 0..1 progress to the next replacement soldier. */
  reinforce: number;
  /** Bought but not yet at full strength for the first time. Soldiers join while it is in supply. */
  mustering: boolean;
  /** Where to march once the ranks are full, unless given another order first. */
  rally: { x: number; y: number } | null;
  /** Where it was going before it turned aside to attack a settlement on its own. */
  after: { x: number; y: number } | null;
  /** Orders given with Shift, carried out in turn once this one is done. A company that stops on a site stays until it is claimed. */
  next?: Order[];
  homeId: number | null;
  homeX: number;
  homeY: number;
  lastCombatTick: number;
}

/** One-tick events for effects, sound and notifications. */
export type GameEvent =
  | { type: 'projectile'; kind: 'arrow' | 'ember'; x: number; y: number; tx: number; ty: number; ticks: number }
  | { type: 'hit'; x: number; y: number; soldierId: number; heavy: boolean; /** Ticks until the arrow or ember that caused it arrives; 0 in melee. */ delay: number }
  | { type: 'heal'; x: number; y: number }
  | { type: 'death'; x: number; y: number; soldier: SoldierType; /** A captain who had a horse under him. */ mounted?: boolean; owner: PlayerId; facing: number; /** As for hit: until then the victim should still be seen standing. */ delay: number }
  | { type: 'rout'; companyId: number; owner: PlayerId; x: number; y: number }
  | { type: 'rally'; companyId: number; owner: PlayerId; x: number; y: number }
  | { type: 'companyLost'; companyId: number; owner: PlayerId; name: string; x: number; y: number }
  | { type: 'settlementHit'; settlementId: number; x: number; y: number; delay: number }
  | { type: 'settlementCaptured'; settlementId: number; from: PlayerId; to: PlayerId; x: number; y: number }
  | { type: 'supplyRestored'; settlementId: number; owner: PlayerId; x: number; y: number }
  | { type: 'settlementFounded'; settlementId: number; owner: PlayerId; x: number; y: number }
  | { type: 'outpostBegun' | 'outpostBuilt'; settlementId: number; owner: PlayerId; x: number; y: number }
  /** Pulled down by its owner, or lost before it was finished. */
  | { type: 'outpostGone'; name: string; owner: PlayerId; /** Who destroyed it, or null when its owner pulled it down. */ by: PlayerId | null; x: number; y: number }
  | { type: 'settlementUpgraded'; settlementId: number; owner: PlayerId; x: number; y: number }
  | { type: 'buildingDone'; settlementId: number; owner: PlayerId; building: BuildingType; /** It was there already, and has been improved. */ improved?: Improvement; x: number; y: number }
  | { type: 'companyMustered'; companyId: number; owner: PlayerId; x: number; y: number }
  | { type: 'companyReady'; companyId: number; owner: PlayerId; x: number; y: number }
  | { type: 'siteClaimed'; siteId: number; owner: PlayerId; x: number; y: number }
  | { type: 'bounty'; owner: PlayerId; gold: number; x: number; y: number }
  /** Words from a level's script that do not stop the battle. */
  /** A level's script changed what a side may buy. */
  | { type: 'unlock'; side: PlayerId; kind: keyof Kit; item: string; open: boolean }
  | { type: 'goal'; text: string; state: 'open' | 'done' | 'failed' }
  /** A level's script asks for the view to move here. */
  | { type: 'look'; at: { x: number; y: number } }
  | { type: 'victory'; winner: PlayerId };

export interface World {
  seed: number;
  rng: number;
  tick: number;
  nextId: number;
  map: GameMap;
  players: [Player, Player, Player];
  settlements: Settlement[];
  sites: Site[];
  companies: Company[];
  /** Events produced by the most recent tick only. */
  events: GameEvent[];
  winner: PlayerId | null;
  /** Set when this battlefield is a hand-made level: its triggers, and how far they have come. */
  script: Script | null;
  /** Set from the hidden developer page: this player's soldiers take no harm. */
  spared?: PlayerId;
}
