import { units, towns, townIcons } from './art';
import { asset } from './assets';

/** Cells of elites.webp, made by scripts/poses.mjs in the same order. */
export const elites = 'vanguard halberdier ironguard knight sentinel embermage archbishop assassin nightblade troll engineer captainRide'.split(' ');
const tiles: Record<string, string> = {
  village: 'village',
  town: 'town',
  city: 'city',
  quarry: 'stone',
  sawmill: 'wood',
  forge: 'iron',
  shrine: 'mana',
  barracks: 'barracks',
  walls: 'walls',
};
const glyphs: Record<string, string> = {
  hold: 'M2 2H6V6H10V2H14V6H18V2H22V10L20 12V19L22 20V22H2V20L4 19V12L2 10ZM10 20H14V15Q12 11 10 15Z',
  march: 'M22 2 16 15 14 10 7 17 3 18 6 15 13 8 9 6ZM3 14 9 8 5 9 1 13ZM10 16 16 12 14 17 8 22 5 22Z',
  withdraw: 'M2 10 11 2V7Q23 7 22 22Q18 12 11 14V19Z',
  rout: 'M3 3 10 5 8 8 12 11 8 14 11 18 4 20 7 14 3 11 6 7ZM14 4 22 2 20 10 18 8 14 12 12 10 16 6ZM14 14 18 18 20 16 22 22 14 21 16 19 12 16Z',
  found: 'M3 22V2H5V3Q10 0 14 3T22 3V14Q18 17 13 14T5 14V22Z',
  hammer: 'M4 2H15L21 7V10H16V8H13V22H8V8H4Z',
  upgrade: 'M2 11 12 2 22 11V16L12 8 2 16ZM4 18 12 11 20 18V23L12 17 4 23Z',
  morale: 'M12 22 3 13C-4 5 7-2 12 6C17-2 28 5 21 13Z',
  supply: 'M2 8H22V22H2ZM4 2H20L22 6H2ZM10 9V14H14V9Z',
  shield: 'M12 1 22 5Q22 18 12 23Q2 18 2 5ZM12 5V19Q18 15 18 7Z',
  pause: 'M5 4H10V20H5ZM14 4H19V20H14Z',
  play: 'M6 3 21 12 6 21Z',
  fast: 'M1 4 12 12 1 20ZM12 4 23 12 12 20Z',
  fastest: 'M0 5 8 12 0 19ZM8 5 16 12 8 19ZM16 5 24 12 16 19Z',
  menu: 'M2 4H22V7H2ZM2 11H22V14H2ZM2 18H22V21H2Z',
  close: 'M3 5 5 3 12 10 19 3 21 5 14 12 21 19 19 21 12 14 5 21 3 19 10 12Z',
  save: 'M3 2H18L22 6V22H3ZM7 2V9H16V2ZM6 13V22H19V13Z',
  tofile: 'M10 2H14V9H19L12 16 5 9H10ZM2 14H5V19H19V14H22V22H2Z',
  fromfile: 'M12 2 19 9H14V16H10V9H5ZM2 14H5V19H19V14H22V22H2Z',
  next: 'M4 3 13 12 4 21ZM16 3H20V21H16Z',
  help: 'M5 8C5-1 20-1 19 8Q19 11 14 14V16H10V13C10 10 15 10 15 7C15 4 9 4 9 8ZM10 18H14V22H10Z',
};
/** Formations seen from above, marching up the page: a dot for each soldier. */
const ranks: Record<string, number[][]> = {
  'formation:line': [
    [3, 9],
    [9, 9],
    [15, 9],
    [21, 9],
    [9, 16],
    [15, 16],
  ],
  'formation:column': [
    [9, 5],
    [15, 5],
    [9, 12],
    [15, 12],
    [9, 19],
    [15, 19],
  ],
  // Closed up into a ring.
  'formation:shield': [
    [3.5, 12],
    [8, 6],
    [16, 6],
    [20.5, 12],
    [8, 18],
    [16, 18],
  ],
  'formation:wedge': [
    [12, 4],
    [8, 10],
    [16, 10],
    [4, 16],
    [12, 16],
    [20, 16],
  ],
};
/** A town flying the colours of whoever holds it. Call `paintTownIcons` first; until it is done, every town flies the painter's blue. */
export const townPicture = (name: string, owner: number): string => (townIcons[owner] ? icon(name).replace(asset('town'), townIcons[owner]) : icon(name));

/** Squares of paths.webp, four to a row: the three ways to improve a building, then what each building gets for better soldiers. */
export const paths = 'path:trade path:yield path:elite elite:market elite:quarry elite:sawmill elite:forge elite:shrine elite:barracks elite:stable elite:hideout elite:walls'.split(' ');

export function icon(name: string): string {
  const p = paths.indexOf(name);
  if (p >= 0) return `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" class="painting"><image href="${asset('paths')}" x="${-24 * (p % 4)}" y="${-24 * Math.floor(p / 4)}" width="96" height="72"/></svg>`;
  const i = units.indexOf(name),
    j = towns.indexOf(Object.hasOwn(tiles, name) ? tiles[name] : ''),
    e = elites.indexOf(name);
  const token = name === 'company' ? 'crest' : name;
  const svg = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"';
  if (['gold', 'wood', 'stone', 'iron', 'mana', 'crest', 'seal', 'crown', 'compass', 'hideout', 'outpost', 'market', 'stable', 'barracks', 'defeat'].includes(token))
    return svg + ' class="painting"><image width="24" height="24" href="' + asset(token) + '"/></svg>';
  let body = '';
  if (i >= 0 || j >= 0 || e >= 0) {
    const n = j >= 0 ? 3 : 4,
      k = Math.max(i, j, e),
      url = asset(e >= 0 ? 'elites' : i >= 0 ? 'host' : 'town');
    body =
      '<image href="' +
      url +
      '" x="' +
      -24 * (k % n) +
      '" y="' +
      -24 * Math.floor(k / n) +
      '" width="' +
      24 * n +
      '" height="' +
      24 * n +
      '"/>';
    return svg + ' class="painting">' + body + '</svg>';
  } else if (Object.hasOwn(ranks, name)) {
    body = ranks[name]
      .map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="2.5"/>')
      .join('');
  } else
    body =
      '<path fill-rule="evenodd" d="' +
      (Object.hasOwn(glyphs, name) ? glyphs[name] : 'M12 4 20 12 12 20 4 12Z') +
      '"/>';
  return (
    svg +
    ' class="relief"><g transform="translate(0 1.4)" stroke="#231100" stroke-width="1" fill="#65320f">' +
    body +
    '</g><g fill="#fff1b7" stroke="#612e08" stroke-width=".75">' +
    body +
    '</g><g class="face" fill="currentColor" transform="translate(0 .65)">' +
    body +
    '</g></svg>'
  );
}
