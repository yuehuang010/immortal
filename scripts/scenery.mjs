// Cuts the single paintings in prototype/art/scenery for the game: node scripts/scenery.mjs
import sharp from 'sharp';
const cut = (name) => sharp(`prototype/art/scenery/${name}.png`).trim({ threshold: 4 });
const out = (name) => `src/render/assets/${name}.webp`;
// Laid over water by src/render/terrain.ts, which knows where on it the deck is.
console.log(await cut('bridge').resize({ width: 900 }).webp({ quality: 86, alphaQuality: 90 }).toFile(out('bridge')));
// Icons, square like the rest.
for (const [name, n] of [['hideout', 220], ['market', 160], ['stable', 160], ['barracks', 160], ['defeat', 300]]) console.log(name, (await cut(name).resize(n, n, { fit: 'contain', background: '#0000' }).extend({ top: 4, bottom: 4, left: 4, right: 4, background: '#0000' }).webp({ quality: 86, alphaQuality: 90 }).toFile(out(name))).size);
// A settlement's picture, the size of a cell of town.webp, where it becomes one more cell: src/render/art.ts.
console.log(await cut('outpost').resize(400, 400, { fit: 'contain', background: '#0000' }).extend({ top: 9, bottom: 9, left: 9, right: 9, background: '#0000' }).webp({ quality: 88, alphaQuality: 90 }).toFile(out('outpost')));
