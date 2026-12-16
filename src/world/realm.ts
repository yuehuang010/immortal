import type { SoldierType } from '../sim/types';
import { reliefs } from './reliefs';
import { beats } from './story';
import type { Realm, Region } from './types';

// The world map, following docs/STORY.md. See docs/WORLD.md for how to change this.
const LIVING: SoldierType[] = ['footman', 'spearman', 'shieldbearer', 'lancer', 'archer', 'mage', 'priest', 'assassin', 'engineer', 'settler'];
const BOTH_ROADS = ['green', 'fen'], FLANKS = 'Harl will not march east with both flanks open';
export const REALM: Realm = {
  id: 'first',
  name: 'The Realm',
  opening: 'home',
  // Nothing can be mustered or built before Westhold, the first town.
  start: { units: [], buildings: [] },
  regions: [
    { id: 'home', name: 'Westhold', x: 12, y: 33, owner: 2, biome: 'vale', size: 'medium', strength: 1, tribute: 0, seed: 101,
      unlocks: { units: ['footman', 'engineer'], buildings: ['market', 'quarry', 'sawmill', 'walls'] },
      won: "The ogre is dead, and Westhold flies the king's banner again. His army split here on its way east: part went north, part went south." },
    { id: 'green', name: 'Greenhollow', x: 25, y: 17, owner: 2, biome: 'forest', size: 'small', strength: 1, tribute: 25, seed: 102,
      unlocks: { units: ['spearman', 'archer'], buildings: ['barracks'] }, enemy: { units: ['footman', 'engineer'], buildings: ['market', 'sawmill', 'quarry', 'walls'] },
      about: "Part of the king's army took this road into the woods. Crimson soldiers have been seen among the trees, and the hunters no longer answer.",
      won: "The hunters kept the king's spears, and carry them for you now. The Crimson soldiers here were hiding, not scouting. They will not say from what." },
    { id: 'fen', name: 'Fenwater', x: 25, y: 48, owner: 2, biome: 'marsh', size: 'small', strength: 1, tribute: 25, seed: 103,
      unlocks: { units: ['shieldbearer', 'priest'], buildings: ['forge', 'shrine'] }, enemy: { units: ['footman', 'priest', 'engineer'], buildings: ['market', 'sawmill', 'quarry', 'shrine', 'walls'] },
      about: "The rest of the king's army went south into the marsh, where healers keep an old shrine. Crimson wants the town too.",
      won: "The king left his wounded at the shrine, with one order: let no one follow me." },
    { id: 'mid', name: 'Midvale', x: 37, y: 33, owner: 2, biome: 'vale', size: 'medium', strength: 2, tribute: 40, seed: 104,
      after: BOTH_ROADS, closed: FLANKS, unlocks: { units: ['lancer'], buildings: ['stable'] }, enemy: { units: ['footman', 'lancer', 'archer', 'engineer'] },
      about: "The road east runs through this vale, and Crimson's riders are here in force.",
      won: "The king's horses came home to Midvale without their riders." },
    { id: 'brow', name: 'Stonebrow', x: 41, y: 13, owner: 2, biome: 'highland', size: 'small', strength: 2, tribute: 30, seed: 105,
      after: BOTH_ROADS, closed: FLANKS, unlocks: { units: ['mage'] }, enemy: { units: ['footman', 'shieldbearer', 'archer', 'engineer'] },
      about: "Fire-keepers live in these hills. Crimson has come for them, and wants them taken alive.",
      won: "The fire-keepers are safe, and their mages march with you. Nobody knows what Crimson needed the fire for." },
    { id: 'reeds', name: 'Low Reeds', x: 43, y: 51, owner: 2, biome: 'marsh', size: 'medium', strength: 2, tribute: 30, seed: 106,
      after: BOTH_ROADS, closed: FLANKS, unlocks: { units: ['assassin'], buildings: ['hideout'] }, enemy: { units: ['footman', 'spearman', 'archer', 'priest', 'engineer'] },
      about: "Smugglers know the paths through this marsh. One of them claims to have seen the king, after his letters stopped.",
      won: "The smuggler saw the king alive, at the head of an army that made no sound. Maud calls it marsh fever." },
    { id: 'old', name: 'Elderwood', x: 54, y: 27, owner: 1, biome: 'forest', size: 'medium', strength: 3, tribute: 35, seed: 107,
      after: ['mid', 'brow', 'reeds'], closed: 'Win Midvale, Stonebrow and the Low Reeds first', unlocks: { units: ['settler'] }, enemy: { units: LIVING },
      about: "The king fought his last known battle in this wood. Those who know how it ended will not speak of it." },
    { id: 'cross', name: 'The Crossing', x: 58, y: 43, owner: 1, biome: 'vale', size: 'large', strength: 3, tribute: 50, seed: 108,
      after: ['old'], closed: 'Elderwood bars the road east', unlocks: { units: ['vanguard', 'sentinel'] }, enemy: { units: LIVING },
      about: "The king's road east crosses the river here. Whoever holds the bridge decides who passes." },
    { id: 'shelf', name: 'Grey Shelf', x: 60, y: 11, owner: 2, biome: 'highland', size: 'medium', strength: 3, tribute: 35, seed: 109,
      after: ['old'], closed: 'Elderwood bars the road east', enemy: { units: LIVING },
      about: "Bare hills above the road east. The king did not come this way, but all of Elderwood can be watched from here." },
    { id: 'salt', name: 'Saltmarsh', x: 73, y: 53, owner: 2, biome: 'marsh', size: 'medium', strength: 3, tribute: 35, seed: 110,
      after: ['cross'], closed: 'Win The Crossing first', unlocks: { units: ['halberdier', 'embermage', 'archbishop'] },
      about: "A drowned shrine stands in this marsh. Its keepers are said to know what became of the king." },
    { id: 'east', name: 'Eastmarch', x: 72, y: 31, owner: 1, biome: 'vale', size: 'medium', strength: 4, tribute: 50, seed: 111,
      after: ['cross'], closed: 'Win The Crossing first', unlocks: { units: ['knight', 'ironguard', 'nightblade'] },
      about: "The last open country before the Crimson Seat. A great host guards the road." },
    { id: 'crest', name: 'Ironcrest', x: 78, y: 13, owner: 1, biome: 'highland', size: 'medium', strength: 4, tribute: 40, seed: 112,
      about: "The mountain road to the Crimson Seat. It is steep, cold and well watched." },
    { id: 'gloam', name: 'Gloamwood', x: 87, y: 45, owner: 1, biome: 'forest', size: 'medium', strength: 4, tribute: 40, seed: 113,
      about: "A dark wood on the southern road to the Crimson Seat. Few who go in find the way out." },
    { id: 'seat', name: 'Crimson Seat', x: 90, y: 27, owner: 1, biome: 'highland', size: 'large', strength: 5, tribute: 0, seed: 114,
      after: ['salt', 'east'], closed: 'Win Saltmarsh and Eastmarch first',
      about: "Crimson's capital, where the king's trail ends. Whatever became of him, the answer is here." },
  ].map((r): Region => ({ ...(r as Region), relief: reliefs[r.id] })),
  links: [
    ['home', 'green'], ['home', 'fen'], ['home', 'mid'], ['green', 'mid'], ['green', 'brow'], ['fen', 'mid'], ['fen', 'reeds'],
    ['mid', 'brow'], ['mid', 'reeds'], ['mid', 'old'], ['brow', 'old'], ['brow', 'shelf'], ['reeds', 'cross'], ['old', 'shelf'], ['old', 'cross'],
    ['old', 'east'], ['cross', 'east'], ['cross', 'salt'], ['shelf', 'crest'], ['east', 'crest'], ['east', 'gloam'], ['east', 'seat'], ['salt', 'gloam'],
    ['crest', 'seat'], ['gloam', 'seat'],
  ],
  beats,
};
