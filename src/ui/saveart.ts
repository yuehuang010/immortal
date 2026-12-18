/** What a save holds: the world map between battles, a battle under way, nothing, or a file that cannot be read. */
export type SaveKind = 'map' | 'battle' | 'empty' | 'broken';

const sword = `<path fill="#a4bbca" d="M3 3l9 3 23 25-4 4L6 12Z"/>
  <path stroke="none" fill="#fffbed" d="M5 5l7 3 21 23-1 1Z"/>
  <path fill="#984322" d="M31 34l3-3 9 9-3 3Z"/>
  <path fill="#efad40" d="M26 37q3-8 11-11l2 3q-6 2-10 10Zm11 4 4-4 4 3-1 4-4 1Z"/>
  <path stroke="#fff3a2" stroke-width="1.5" d="M28 36l3-5 6-4m2 14 2-2"/>`;

const pictures: Record<SaveKind, string> = {
  battle: `<path fill="#d99838" d="M24 2Q17 7 6 7q0 27 18 39Q42 34 42 7 31 7 24 2Z"/>
    <path fill="#193868" d="M24 7q-6 4-14 4 1 20 14 30 13-10 14-30-8 0-14-4Z"/>
    <path fill="#3568a3" stroke="none" d="M24 8q-6 4-13 4 1 18 13 27Z"/>
    <path fill="none" stroke="#ffed91" d="M9 21 8 9q9 0 16-5l6 3"/>
    ${sword}<g transform="translate(48 0) scale(-1 1)">${sword}</g>`,
  map: `<path fill="#ce9447" d="M4 10 17 4l14 5 12-5 3 33-14 6-15-5-15 5Z"/>
    <path fill="#ffedb4" stroke="none" d="M6 11 17 6v29L4 40Zm25 0 10-4 3 28-12 5Z"/>
    <path fill="#eed08a" stroke="none" d="M19 7l11 4v28l-11-4Z"/>
    <path stroke="#fffbd5" d="M6 22l1-10 9-4m16 4 8-4"/>
    <path fill="#527664" stroke-width="1" d="M5 22l6-10 3 6 3-3 4 7Zm20 11 5-9 3 5 3-3 5 7Z"/>
    <path fill="none" stroke="#972712" stroke-width="3" stroke-dasharray="4 2" d="M10 31Q22 31 22 21T35 16"/>
    <circle fill="#cf381b" cx="10" cy="31" r="3"/>
    <path stroke="#a5200d" stroke-width="3" d="M32 12l8 9m-1-10-7 10"/>`,
  empty: `<path fill="#e0be82" d="M12 8h18l7 7v24H12Z"/>
    <path fill="#ffedbc" stroke="none" d="M14 10h15v7h6v19H14Z"/>
    <path fill="#f6db9c" d="M29 8v9h8Z"/>`,
  broken: `<path fill="#d19950" d="M6 4h28l5 8-9 2-5 8-6-4-3 9-5-4-5 5Zm4 28 5-3 4 4 4-9 6 5 6-9 8-3-4 28-30-4Z"/>
    <path stroke="none" fill="#ffe3a0" d="M8 6h24l4 5-7 1-5 7-6-4-3 9-4-4-3 4Zm4 27 3-2 5 5 4-9 6 5 6-11 5-2-4 22-26-3Z"/>
    <path stroke="#894823" d="M11 10h14m-14 4h6m7 21 11 1"/>
    <path fill="none" stroke="#a32612" stroke-width="3" d="M6 28l5-5 5 4 3-9 6 4 5-8 9-2M10 32l5-3 4 4 4-9 6 5 6-9 8-3"/>`,
};

/** Decorative: the words beside the picture say the same. */
export const saveArt = (kind: SaveKind): string =>
  `<svg class="save-art" viewBox="0 0 48 48" aria-hidden="true" data-kind="${kind}" stroke="#41200f" stroke-width="2" stroke-linejoin="round">${pictures[kind]}</svg>`;
