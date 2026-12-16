import type { Biome, MapSize } from '../sim/mapgen';
import type { Relief } from '../sim/relief';
import type { Kit, PlayerId } from '../sim/types';

/** One place on the world map. It is also one battlefield, the same each time it is fought over. */
export interface Region {
  /** Never change an id once players have saves; names can change freely. */
  id: string;
  name: string;
  /** Where its town stands: x 0..100 from west to east, y 0..62 from north to south. Its borders grow from this. */
  x: number;
  y: number;
  /** Who holds it when a campaign begins: 0 the player, 1 Crimson, 2 nobody. */
  owner: PlayerId;
  biome: Biome;
  size: MapSize;
  /** 1 easy to 5 hard: how well supplied the enemy is. */
  strength: 1 | 2 | 3 | 4 | 5;
  /** Extra gold the player starts every battle with while holding it. */
  tribute: number;
  /** Which battlefield. Any whole number. */
  seed: number;
  /** The story of the place in a sentence or two, shown when it is selected: why to go there, and once it is won, what was found. A level made for the region has its own `about`. Neighbours show early, so give away nothing that comes later. */
  about?: string;
  won?: string;
  /** Story flags that must all be set, and regions that must all be held, before it can be attacked. `closed` is what to say until then. */
  needs?: string[];
  after?: string[];
  closed?: string;
  /** Soldiers and buildings the player may use from the day this region is won. The two lists are separate: a building brings no soldiers by itself. */
  unlocks?: Partial<Kit>;
  /** All that Crimson can muster and build in this battle. A list left out means everything. A level made for the region has its own lists instead. */
  enemy?: Partial<Kit>;
  /** Who can be freed partway through the battle and brings `unlocks` there and then. Not used if a level was made for the region. */
  relief?: Relief;
}

/** When a story beat is shown. */
export type Moment =
  | { at: 'begin' }
  | { at: 'before' | 'won' | 'lost'; region?: string }
  | { at: 'finished' };

/** A piece of story: pages shown once, at a moment. */
export interface Beat {
  /** Never change an id once players have saves. */
  id: string;
  when: Moment;
  /** Only if all these flags are set, and all these regions are held. */
  needs?: string[];
  after?: string[];
  pages: { title?: string; speaker?: string; text: string }[];
  /** Flags to set once shown. */
  sets?: string[];
}

export interface Realm {
  id: string;
  name: string;
  /** What the player can use when a campaign begins; regions and levels unlock the rest. Left out, everything is open from the start. */
  start?: Kit;
  /** The first battle, for a campaign that begins with no region held. Until it is won nothing else can be attacked or seen. */
  opening?: string;
  regions: Region[];
  /** Which regions touch. Each pair once. Armies move along these. */
  links: [string, string][];
  beats: Beat[];
}
