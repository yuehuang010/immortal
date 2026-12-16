// Cuts the single paintings in art/scenery for the game: node scripts/scenery.mjs
import sharp from 'sharp';
const cut = (name) => sharp(`art/scenery/${name}.png`).trim({ threshold: 4 });
const out = (name) => `src/render/assets/${name}.webp`;
// Laid over water by src/render/terrain.ts, which knows where on it the deck is.
console.log(await cut('bridge').resize({ width: 900 }).webp({ quality: 86, alphaQuality: 90 }).toFile(out('bridge')));
// An icon, square like the rest.
console.log(await cut('hideout').resize(220, 220, { fit: 'contain', background: '#0000' }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: '#0000' }).webp({ quality: 86, alphaQuality: 90 }).toFile(out('hideout')));
// A settlement's picture, the size of a cell of town.webp, where it becomes one more cell: src/render/art.ts.
console.log(await cut('outpost').resize(400, 400, { fit: 'contain', background: '#0000' }).extend({ top: 9, bottom: 9, left: 9, right: 9, background: '#0000' }).webp({ quality: 88, alphaQuality: 90 }).toFile(out('outpost')));
