// Builds src/render/assets/poses.webp, poses.json and elites.webp from the painted sheets in prototype/art/poses.
// Every painting is cut out and scaled, then packed tightly. poses.json says where each one lies on the sheet, and where it
// belongs in the square cell the game draws (a long reach may pass its edge): 220 across, with a soldier's own height at 88 and the ground at 176.
// That is a little over the size they are drawn at when zoomed in all the way. The paintings are far larger, so a sharper sheet only needs new numbers here and in art.ts.
// node scripts/poses.mjs [--overlay]   (--overlay also writes shots/poses-overlay.png: every pose in its cell, over the original figure)
import sharp from 'sharp';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';

// prototype/art/poses/sheet0-6.png: six figures each, two across and three down.
// One row per pose: name, height against the original figure's cell, where the feet sit across the width, optional width stretch.
const sheets = {
  0: [['captainUp', 1.10, .61], ['captainOut', .88, .37], ['footmanUp', .95, .56], ['footmanOut', .79, .34], ['shieldbearerUp', .85, .47], ['shieldbearerOut', .80, .31]],
  1: [['spearmanUp', .77, .43], ['spearmanOut', .68, .29], ['militiaUp', .84, .40], ['militiaOut', .75, .27], ['lancerUp', 1.16, .39], ['lancerOut', .92, .41]],
  2: [['archerRest', .79, .44], ['archerOut', .91, .5], ['mageUp', 1.22, .46], ['mageOut', .79, .30], ['priestUp', 1.15, .52], ['priestOut', .80, .29]],
  3: [['wolfUp', .38, .50, .89], ['wolfOut', .45, .5], ['brigandUp', 1.08, .55], ['brigandOut', .75, .32], ['ogreUp', 1.41, .52, 1.22], ['ogreOut', .66, .34]],
  4: [['captainBack', .90, .52], ['wolfLook', .82, .5], ['brigandBack', .83, .54], ['settlerLook', .85, .51], ['ogreBack', .91, .34], ['lancerRest', 1.11, .45]],
  5: [['captainLook', .97, .60], ['footmanLook', .86, .52], ['shieldbearerLook', .89, .46], ['spearmanLook', .85, .37], ['militiaLook', .85, .64], ['archerLook', .90, .38]],
  6: [['ogreLift', .93, .60], ['ogreDown', 1.11, .34], ['lancerBack', .88, .45], ['shieldbearerBrace', .75, .43], ['wolfSpring', .62, .47], ['wolfBack', .56, .52]],
};
// Cell in host.webp of the original figure for each pose above, used by the overlay.
const host = [0, 0, 1, 1, 3, 3, 2, 2, 8, 8, 4, 4, 5, 5, 6, 6, 7, 7, 10, 10, 11, 11, 12, 12, 0, 10, 11, 9, 12, 4, 0, 1, 3, 2, 8, 5, 12, 12, 4, 3, 10, 10];
// Sheets of four, two across and two down: the pose each painting becomes, its height, and where the feet sit if not midway between them.
const looks = { 'looks-sol': [['mageLook', 1.16], null, null, ['ogreLook', .88]], 'looks-astra': [null, ['priestLook', 1.08], ['brigandLook', .83], null] };
// One sheet per soldier, prototype/art/poses/units/<name>.png: guard, wind-up, strike, at rest, all painted to one body scale.
// So one number sizes all four: the height of the first. The feet of each follow, where midway between them looks wrong.
const units = {
  vanguard: [.98], halberdier: [1.0, [, , , .4]], ironguard: [1.0], knight: [1.06, [, , , .5]],
  sentinel: [1.08], embermage: [1.14, [.42, , , .42]], archbishop: [1.04, [.45, , .52, .5]],
  assassin: [.78], nightblade: [.94, [, , , .42]], troll: [.98, [, , .3, ]], engineer: [.88], captainRide: [1.1],
};
/** In the order of the pictures in elites.webp, which icons show. Keep it the same as `elites` in src/render/icons.ts. */
const PORTRAITS = ['vanguard', 'halberdier', 'ironguard', 'knight', 'sentinel', 'embermage', 'archbishop', 'assassin', 'nightblade', 'troll', 'engineer', 'captainRide'];
const CELL = 220, UNIT = 88, GROUND = 176, WIDTH = 2048, GAP = 4;
// One sheet per figure, prototype/art/poses/walk/<name>.png, two across and three down: four pictures of a stride, then falling, then lying dead.
// The number is the height of the second, a step with the body upright, against the original figure's cell.
const walks = {
  footman: { tall: .86 }, lancer: { tall: .97, level: false }, wolf: { tall: .56, level: false },
  captain: { tall: .96 }, spearman: { tall: .85 }, shieldbearer: { tall: .88 }, archer: { tall: .89 }, mage: { tall: .96 }, priest: { tall: .93 },
  militia: { tall: .84 }, settler: { tall: .88 }, engineer: { tall: .86 }, brigand: { tall: .85 },
  sentinel: { tall: .93 }, embermage: { tall: 1.13 }, archbishop: { tall: 1.04 }, assassin: { tall: .8 }, nightblade: { tall: .95 },
  vanguard: { tall: .99 }, halberdier: { tall: 1.0 }, ironguard: { tall: 1.0 },
  ogre: { tall: .97 }, troll: { tall: .98 }, knight: { tall: 1.07, level: false }, captainRide: { tall: 1.11, level: false },
};

/** The largest painted shapes on a sheet, in reading order. */
async function figures(file, count, strays = false) {
  const { data, info: { width: w, height: h } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Walking sheets may have a pale glow painted round the figures, up to about three quarters solid. Only what is firmer stays.
  if (strays) for (let k = 3; k < data.length; k += 4) data[k] = Math.max(0, Math.min(255, Math.round((data[k] - 190) * 255 / 55)));
  const mark = new Int32Array(w * h), groups = [], solid = (k) => data[k * 4 + 3] >= 60;
  for (let k = 0; k < w * h; k++) {
    if (mark[k] || !solid(k)) continue;
    const id = groups.length + 1, queue = [k];
    let l = w, r = 0, t = h, b = 0;
    mark[k] = id;
    for (let a = 0; a < queue.length; a++) {
      const p = queue[a], x = p % w, y = (p / w) | 0;
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
      for (const m of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (m >= 0 && m < w * h && !mark[m] && solid(m)) { mark[m] = id; queue.push(m); }
      }
    }
    groups.push({ id, l, t, r, b, n: queue.length });
  }
  const big = groups.sort((a, b) => b.n - a.n).slice(0, count).sort((a, b) => a.t + a.b - b.t - b.b);
  for (let j = 0; j < count; j += 2) if (big[j].l > big[j + 1].l) [big[j], big[j + 1]] = [big[j + 1], big[j]];
  // A dropped weapon belongs to the figure it lies nearest.
  if (strays) for (const g of groups) if (!big.includes(g) && g.n > 150) {
    const away = (f) => Math.hypot(Math.max(0, f.l - g.r, g.l - f.r), Math.max(0, f.t - g.b, g.t - f.b));
    const near = big.reduce((a, f) => (away(f) < away(a) ? f : a));
    if (away(near) > w * 0.06) continue;
    for (let k = g.t * w + g.l; k <= g.b * w + g.r; k++) if (mark[k] === g.id) mark[k] = near.id;
    Object.assign(near, { l: Math.min(near.l, g.l), r: Math.max(near.r, g.r), t: Math.min(near.t, g.t), b: Math.max(near.b, g.b) });
  }
  return Promise.all(big.map(async ({ id, l, t, r, b }) => {
    const width = r - l + 1, height = b - t + 1, out = Buffer.alloc(width * height * 4);
    // Soles on the ground: where their middle lies across the width.
    let first = width, last = 0, sum = 0, mass = 0;
    for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) {
      const p = y * w + x;
      // Faint haze round the painting is left behind.
      if (mark[p] === id || (!mark[p] && data[p * 4 + 3] >= 35)) out.writeUInt32LE(data.readUInt32LE(4 * p), 4 * ((y - t) * width + x - l));
      if (mark[p] === id && y > b - height * 0.07) { first = Math.min(first, x - l); last = Math.max(last, x - l); }
      if (mark[p] === id && y < t + height * 0.5) { sum += x - l; mass++; }
    }
    return { data: await sharp(out, { raw: { width, height, channels: 4 } }).png().toBuffer(), width, height, feet: (first + last) / 2 / width, trunk: sum / mass / width };
  }));
}

/** Every pose: its painting, size in the cell, where its feet sit, and the original figure to compare it with, if any. */
const poses = [], portraits = [];
for (const [sheet, rows] of Object.entries(sheets)) {
  const found = await figures(`prototype/art/poses/sheet${sheet}.png`, 6);
  rows.forEach(([name, tall, foot, stretch = 1], i) => poses.push({ name, figure: found[i], height: tall * UNIT, stretch, foot, old: host[Number(sheet) * 6 + i] }));
}
for (const [sheet, rows] of Object.entries(looks)) {
  const found = await figures(`prototype/art/poses/${sheet}.png`, 4);
  rows.forEach((row, i) => row && poses.push({ name: row[0], figure: found[i], height: row[1] * UNIT, stretch: 1, foot: row[2] ?? found[i].feet, old: { mageLook: 6, priestLook: 7, brigandLook: 11, ogreLook: 12 }[row[0]] }));
}
for (const name of PORTRAITS) {
  const [tall, feet = []] = units[name], found = await figures(`prototype/art/poses/units/${name}.png`, 4), scale = (tall * UNIT) / found[0].height;
  // The sentinel is painted with the bow drawn first, as the archer is.
  (name === 'sentinel' ? ['Up', 'Guard', 'Out', 'Look'] : ['Guard', 'Up', 'Out', 'Look']).forEach((pose, i) => poses.push({ name: name + pose, figure: found[i], height: found[i].height * scale, stretch: 1, foot: feet[i] ?? found[i].feet }));
  portraits.push(found[0]);
}

for (const [name, { tall, level = true, feet = [] }] of Object.entries(walks)) {
  const found = await figures(`prototype/art/poses/walk/${name}.png`, 6, true), scale = (tall * UNIT) / found[1].height;
  ['StepA', 'PassA', 'StepB', 'PassB', 'Falling', 'Fallen'].forEach((pose, i) => {
    const f = found[i], a = found[0];
    // The trunk keeps its place over the ground while the legs pass under it, and heads stay level: no bounce.
    const walking = i < 4, height = walking && level ? tall * UNIT : f.height * scale;
    const foot = walking ? (f.trunk * f.width + (a.feet - a.trunk) * a.width) / f.width : 0.5;
    poses.push({ name: name + pose, figure: f, height, stretch: walking && level ? (f.height * scale) / height : 1, foot: feet[i] ?? foot });
  });
}

// Fighting seen from other sides, prototype/art/poses/ways/<name>-front.png and -back.png, two across and three down: guard, wind-up and strike, first straight
// down or up the screen, then at a slant to the right. The left is the right mirrored, as for the side view.
// Each sheet is sized by its first guard, so that a soldier stands as tall whichever way they turn. The number corrects a sheet that comes out too large or small.
// In some blows aimed down the screen the weapon hangs below the feet: how much of the painting that is, and where the feet are across it.
// scripts/ways-feet.mjs draws the grid these were read from. Without them a soldier would hop up at every blow.
const hang = {
  captainOutS: [.13, .5], captainOutSE: [.06, .41], spearmanOutS: [.04, .5], spearmanOutSE: [.06, .4], halberdierOutS: [.17, .5], halberdierOutSE: [.04, .43],
  engineerOutS: [.04, .5], engineerOutSE: [.04, .4], brigandOutS: [.04, .5], brigandOutSE: [.08, .36],
  ogreOutS: [.23, .5], ogreOutSE: [.1, .34], trollOutS: [.13, .5], trollOutSE: [.13, .36], embermageOutS: [.05, .5],
};
const ways = { wolf: { front: 1.2, back: 1.25 } };
for (const [type, { front = 1, back = 1 }] of Object.entries({ ...Object.fromEntries([...Object.keys(walks)].filter((n) => n !== 'settler').map((n) => [n, {}])), ...ways })) {
  const side = poses.find((p) => p.name === type + 'Guard') ?? poses.find((p) => p.name === type + 'Rest') ?? poses.find((p) => p.name === type + 'PassA');
  for (const [file, views, by] of [['front', ['S', 'SE'], front], ['back', ['N', 'NE'], back]]) {
    if (!existsSync(`prototype/art/poses/ways/${type}-${file}.png`)) { console.log(`No prototype/art/poses/ways/${type}-${file}.png`); continue; }
    const found = await figures(`prototype/art/poses/ways/${type}-${file}.png`, 6, true), scale = (side.height / found[0].height) * by;
    found.forEach((f, i) => {
      const name = type + ['Guard', 'Up', 'Out'][i >> 1] + views[i % 2], [below = 0, foot = f.feet] = hang[name] ?? [];
      poses.push({ name, figure: f, height: f.height * scale, stretch: 1, foot, below });
    });
  }
}

for (const p of poses) {
  p.h = Math.round(p.height);
  p.w = Math.round((p.h * p.figure.width * p.stretch) / p.figure.height);
  p.left = CELL / 2 - Math.round(p.w * p.foot);
  p.top = GROUND - Math.round(p.h * (1 - (p.below ?? 0)));
  p.input = await sharp(p.figure.data).resize(p.w, p.h, { fit: 'fill' }).png().toBuffer();
}
// Tallest first, row by row: simple, and leaves little empty.
let x = GAP, y = GAP, row = 0;
for (const p of [...poses].sort((a, b) => b.h - a.h || (a.name < b.name ? -1 : 1))) {
  if (x + p.w + GAP > WIDTH) { x = GAP; y += row + GAP; row = 0; }
  p.x = x; p.y = y; x += p.w + GAP; row = Math.max(row, p.h);
}
const canvas = (width, height, background) => sharp({ create: { width, height, channels: 4, background } });
const height = y + row + GAP, sheet = 'src/render/assets/poses.webp';
const info = await canvas(WIDTH, height, '#0000').composite(poses.map((p) => ({ input: p.input, left: p.x, top: p.y }))).webp({ quality: 94, effort: 5 }).toFile(sheet);
await writeFile('src/render/assets/poses.json', `{\n${poses.map((p) => ` "${p.name}": [${[p.x, p.y, p.w, p.h, p.left, p.top]}]`).join(',\n')}\n}\n`);
console.log(`${poses.length} poses, ${WIDTH}x${height}, ${Math.round(info.size / 1024)} KB`);

// Icons are square pictures of the guard pose, as large as the cell allows.
const P = 232, tiles = await Promise.all(portraits.map(async (f, i) => ({ input: await sharp(f.data).resize(P - 8, P - 8, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: (i % 4) * P + 4, top: Math.floor(i / 4) * P + 4 })));
const icons = await canvas(P * 4, P * 4, '#0000').composite(tiles).webp({ quality: 90, effort: 5 }).toFile('src/render/assets/elites.webp');
console.log(`${portraits.length} portraits, ${Math.round(icons.size / 1024)} KB`);

if (process.argv.includes('--overlay')) {
  const across = 8, marks = [];
  for (const [i, p] of poses.entries()) {
    const cx = (i % across) * CELL, cy = Math.floor(i / across) * CELL;
    if (p.old !== undefined) {
      const u = p.old, step = 313.5, ground = u === 10 ? 0.85 : u === 8 || u === 9 ? 0.93 : 0.96;
      const old = await sharp('src/render/assets/host.webp').extract({ left: Math.floor((u % 4) * step) + 2, top: Math.floor(Math.floor(u / 4) * step) + 1, width: 309, height: 310 })
        .resize(UNIT, UNIT).ensureAlpha().raw().toBuffer();
      for (let k = 3; k < old.length; k += 4) old[k] *= 0.45;
      marks.push({ input: await sharp(old, { raw: { width: UNIT, height: UNIT, channels: 4 } }).png().toBuffer(), left: cx + Math.round((CELL - UNIT) / 2), top: cy + GROUND - Math.round(UNIT * ground) });
    }
    marks.push({ input: p.input, left: cx + p.left, top: cy + p.top });
    marks.push({ input: Buffer.from(`<svg width="${CELL}" height="${CELL}"><path d="M0 ${GROUND}H${CELL}M${CELL / 2} 40V${CELL}" stroke="#000" stroke-opacity=".5"/><text x="6" y="206" font-size="15" font-family="sans-serif">${p.name}</text></svg>`), left: cx, top: cy });
  }
  await canvas(across * CELL, Math.ceil(poses.length / across) * CELL, '#88795f').composite(marks).png().toFile('shots/poses-overlay.png');
}
