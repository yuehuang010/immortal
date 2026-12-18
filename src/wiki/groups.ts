// How the wiki's contents gathers the soldiers. tests/wiki.test.ts checks that every soldier in the game is here, once.
import type { SoldierType } from '../sim/types';

export const GROUPS: [string, SoldierType[]][] = [
  ['Leads', ['captain']],
  ['Front line', ['footman', 'spearman', 'shieldbearer', 'lancer']],
  ['Support', ['archer', 'mage', 'priest', 'assassin']],
  ['Elite front line', ['vanguard', 'halberdier', 'ironguard', 'knight']],
  ['Elite support', ['sentinel', 'embermage', 'archbishop', 'nightblade']],
  ['Townsfolk and workers', ['militia', 'settler', 'engineer']],
  ['The wilds', ['wolf', 'brigand', 'ogre', 'troll']],
];
export const ALL = GROUPS.flatMap(([, t]) => t);
