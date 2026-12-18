import { Texture, Rectangle } from 'pixi.js';

import { asset } from './assets';
import { lit, outlines, softOutlines, sunlight } from './light';
import { RAIDED, REPAIRED_TO } from './badges';
import places from './assets/poses.json';
import type { Biome } from '../sim/mapgen';

export const colors = [0x3f8fe0, 0xd8433b, 0xb39a5b];
export const ink = ['#3f8fe0', '#d8433b', '#b39a5b'];
export const units =
  // Cells of host.webp: the first soldiers painted.
  'captain footman spearman shieldbearer lancer archer mage priest militia settler wolf brigand ogre gold wood mana'.split(
    ' ',
  );
export const towns = 'village town city gold stone wood iron mana walls outpost'.split(' ');
/** A settlement's picture by its level, and how many tiles wide it is drawn. */
export const TOWN_ART = ['outpost', 'village', 'town', 'city'];
export const townSize = (level: number) => (level ? 1.95 + 0.72 * level : 2.3);
/** What the painters' sheets are read from. */
export type Sheet = HTMLImageElement | HTMLCanvasElement;

export function surface(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}

export async function load(file: string) {
  const img = new Image();
  img.src = asset(file);
  await img.decode();
  return img;
}

/** The sheet of towns, with the outpost, painted later, in a fourth row. Its cells keep their size. */
export async function loadTowns(): Promise<HTMLCanvasElement> {
  const [sheet, post] = await Promise.all(['town', 'outpost'].map(load)), cell = sheet.width / 3, g = surface(sheet.width, cell * 4);
  g.drawImage(sheet, 0, 0);
  g.drawImage(post, 0, cell * 3, cell, cell);
  return g.canvas;
}

// Isolate the blue fabric by chroma and preserve the painter's highlights.
export async function heraldry(img: Sheet, owner: number) {
  const ctx = surface(img.width, img.height), { width } = img;
  ctx.drawImage(img, 0, 0);
  // A strip at a time, since the soldiers' sheet alone is millions of pixels.
  for (let y = 0; y < img.height; y += 256) {
    const pixels = ctx.getImageData(0, y, width, Math.min(256, img.height - y)), d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 35) { d[i + 3] = 0; continue; }
      const r = d[i], g = d[i + 1], b = d[i + 2], sat = Math.min(b - r, b - g);
      if (sat < 14) continue;
      const k = Math.min(1, (sat - 14) / 32);
      d[i] += ((owner === 0 ? r : owner === 1 ? b * 1.16 : b) - r) * k;
      d[i + 1] += ((owner === 0 ? g * 1.26 : owner === 1 ? r * 0.93 : b * 0.75) - g) * k;
      d[i + 2] += ((owner === 0 ? b * 1.1 : owner === 1 ? g * 0.53 : r) - b) * k;
    }
    ctx.putImageData(pixels, 0, y);
    await breathe();
  }
  return ctx.canvas;
}

/** What a crest bears instead of its side's sign: a hammer for engineers, a house for settlers. The side still shows in its colour and shape. */
export type CrestSign = '' | 'engineer' | 'settler';
export const CREST_SIGNS: CrestSign[] = ['', 'engineer', 'settler'];

export function flag(id: number, sign: CrestSign = '') {
  const ctx = surface(96, 112);
  ctx.scale(4, 4);
  const grad = ctx.createLinearGradient(0, 0, 18, 23);
  grad.addColorStop(0, id === 3 ? 'white' : ink[id]);
  grad.addColorStop(0.45, id === 3 ? '#fff' : ink[id]);
  grad.addColorStop(1, ['#103677', '#741019', '#59421e', '#c4c8cb'][id]);
  const p = new Path2D(
    [
      'M2 3H22V17L12 25 2 17Z',
      'M2 3H22V24L12 19 2 24Z',
      'M12 2 21 5Q21 18 12 24Q3 18 3 5Z', // nobody's: a plain shield without a sign
      'M2 23V3Q7 1 12 4T22 4V17Q17 19 12 17T4 17V23Z',
    ][id],
  );
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#201a18';
  ctx.lineWidth = 3;
  ctx.stroke(p);
  ctx.fill(p);
  ctx.strokeStyle = '#ffdb87';
  ctx.lineWidth = 0.95;
  ctx.stroke(p);
  ctx.fillStyle = '#fffce0';
  // Both sides' shields are widest around y 11, so the sign sits there.
  if (sign === 'engineer') {
    ctx.save();
    ctx.translate(12, 11.5);
    ctx.rotate(-Math.PI / 4);
    ctx.fillRect(-1.1, -3, 2.2, 10.5);
    ctx.fill(new Path2D('M-5.5 -6.5H4.5Q6.5 -5.5 6.5 -4.5V-3H-5.5Z'));
    ctx.restore();
  } else if (sign === 'settler') {
    ctx.fill(new Path2D('M12 4.5L19.5 11H17.5V18H6.5V11H4.5Z'));
    ctx.fillStyle = id === 1 ? '#741019' : '#103677';
    ctx.fillRect(10.6, 13.5, 2.8, 4.5);
  } else if (id < 2)
    ctx.fill(
      new Path2D(
        [
          'M12 5L14 10 19 12 14 14 12 20 10 14 5 12 10 10Z',
          'M6 6L12 11 18 6 16 14 12 17 8 14Z',
          'M5 16L10 8 13 13 16 9 20 16Z',
        ][id],
      ),
    );
  return ctx.canvas;
}

/**
 * Lets the page answer clicks and draw during long work: await it often, and it pauses only when a slice of time is used up.
 * A message rather than a timer, because timers crawl in a hidden tab.
 */
let sliceEnds = 0;
export async function breathe() {
  if (performance.now() < sliceEnds) return;
  await new Promise<void>((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(0);
  });
  sliceEnds = performance.now() + 12;
}

/** The towns at the size of an icon, in each side's colours: the painting itself flies the player's blue. Made once, in a moment. */
export const townIcons: string[] = [];
let painting: Promise<void> | null = null;
export const paintTownIcons = (): Promise<void> => (painting ??= load('town').then(async (img) => {
  const g = surface(480, 480);
  g.drawImage(img, 0, 0, 480, 480);
  for (let id = 0; id < 3; id++) townIcons[id] = (await heraldry(g.canvas, id)).toDataURL('image/webp', 0.9);
}));

/** An emblem drawn in code, as a picture of this size. */
async function emblem(svg: string, w: number, h: number) {
  const img = new Image(), g = surface(w, h);
  img.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg', `<svg width="${w}" height="${h}"`));
  await img.decode();
  g.drawImage(img, 0, 0, w, h);
  return g.canvas;
}

/** The square cell of a pose, as in scripts/poses.mjs. */
const CELL = 220;
const HOST = 0.5, PLOT = 96, EDGE = 6;

/** The cells of a sheet of n across. */
const grid = (img: Sheet, n: number, rows = n) =>
  Array.from({ length: n * rows }, (_, i) => [((i % n) * img.width) / n, (Math.floor(i / n) * img.height) / rows, img.width / n, img.height / rows] as const);

/** The trees and rocks of one kind of land, with the sunlight painted in, and its bare ground. scripts/land.mjs packs all but the valley's. */
async function scenery(biome: Biome) {
  const [land, grass] = await Promise.all((biome === 'vale' ? ['land', 'grass'] : ['land-' + biome, 'grass-' + biome]).map(load));
  const [sun] = await sunlight(land, grid(land, 3), [-1], 0.8, 0.4, breathe);
  return { land: lit(land, sun), landShade: outlines(land, 312 / land.width), grass };
}
const lands = new Map<Biome, ReturnType<typeof scenery>>();
/** Made when a battle first needs it, and kept. */
function sceneryOf(biome: Biome) {
  let made = lands.get(biome);
  if (!made) {
    lands.set(biome, (made = scenery(biome)));
    made.catch(() => lands.delete(biome));
  }
  return made;
}

/** The sheets in each side's colours, with the sunlight painted in. Kept between battles, since they are always the same. */
async function dyed() {
  const [town, ...sheets] = await Promise.all([loadTowns(), ...['host', 'poses', 'bridge-ew', 'bridge-ns', 'bridge-ew-west', 'bridge-ew-east', 'bridge-ns-north', 'bridge-ns-south'].map(load)]);
  const [host, poses, across, upright, west, east, north, south] = sheets;
  // Soldiers are painted facing right. Those who face left are the same paintings mirrored, so they get their own light.
  const rects = Object.values(places).map(([x, y, w, h]) => [x, y, w, h] as const);
  const suns: Record<string, HTMLCanvasElement> = {};
  for (const [name, img, cells, sides, strength, rim] of [
    ['poses', poses, rects, [-1, 1], 1, 1], ['host', host, grid(host, 4), [-1, 1], 1, 1], ['town', town, grid(town, 3, 4), [-1], 0.6, 0],
  ] as const) [suns[name], suns[name + 'Left']] = await sunlight(img, [...cells], sides, strength, rim, breathe);
  const sides: Record<'poses' | 'posesLeft' | 'host' | 'hostLeft' | 'town', HTMLCanvasElement>[] = [];
  let shades!: Record<'poses' | 'host' | 'town', HTMLCanvasElement>;
  for (let id = 0; id < 3; id++) {
    const sheet = { poses: await heraldry(poses, id), host: await heraldry(host, id), town: await heraldry(town, id) };
    // The first paintings are far larger than they are ever drawn, so half size is plenty.
    sides.push({
      poses: lit(sheet.poses, suns.poses), posesLeft: lit(sheet.poses, suns.posesLeft),
      host: lit(sheet.host, suns.host, HOST), hostLeft: lit(sheet.host, suns.hostLeft, HOST), town: lit(sheet.town, suns.town),
    });
    if (!id) shades = { poses: outlines(sheet.poses, 0.5), host: outlines(sheet.host, 0.25), town: softOutlines(sheet.town, 3, 4, PLOT, EDGE) };
  }
  return { sides, shades, bridge: { across, upright, west, east, north, south } };
}
let wardrobe: ReturnType<typeof dyed> | null = null;
/** Start on the sheets before they are needed. It works in short slices, so the title screen stays quick. */
export function dress(): ReturnType<typeof dyed> {
  if (!wardrobe) {
    const w = wardrobe = dyed();
    // If it failed, the next battle tries again.
    w.catch(() => (wardrobe = null));
    // Most battles of a new campaign are in the valley.
    w.then(() => sceneryOf('vale')).catch(() => {});
  }
  return wardrobe;
}

export async function artwork(biome: Biome = 'vale') {
  const [{ sides, shades, bridge }, { land, landShade, grass }] = await Promise.all([dress(), sceneryOf(biome)]);
  const frames: Record<string, Texture> = {};
  /** The same names again: soldiers lit for facing left, and the outline of everything that throws a shadow. */
  const left: typeof frames = {}, shadows: typeof frames = {};
  const roots: Texture[] = [];
  function texture(canvas: HTMLCanvasElement) {
    const t = Texture.from(canvas, true);
    t.source.autoGenerateMipmaps = true;
    roots.push(t);
    return t;
  }
  for (let id = 0; id < 4; id++) {
    frames['flag' + id] = texture(flag(id));
    if (id === 3) continue;
    for (const sign of CREST_SIGNS) if (sign && id < 2) frames['flag' + id + sign] = texture(flag(id, sign));
    const { poses, posesLeft, host, hostLeft, town } = sides[id];
    // Packed tightly on the sheet, but drawn as if each filled the same square cell. scripts/poses.mjs makes both files.
    for (const [into, sheet, k] of [[frames, poses, 1], [left, posesLeft, 1], [shadows, id ? null : shades.poses, 0.5]] as const) {
      if (!sheet) continue;
      const painted = texture(sheet);
      for (const [name, [x, y, w, h, l, top]] of Object.entries(places)) {
        into[name + id] = new Texture({
          source: painted.source,
          frame: new Rectangle(x * k, y * k, w * k, h * k),
          orig: new Rectangle(0, 0, CELL * k, CELL * k),
          trim: new Rectangle(l * k, top * k, w * k, h * k),
        });
      }
    }
    for (const [into, img, names, n] of [
      [frames, host, units, 4],
      [left, hostLeft, units, 4],
      [frames, town, towns, 3],
      [shadows, id ? null : shades.host, units, 4],
    ] as const) {
      if (!img) continue;
      const sheet = texture(img);
      const step = img.width / n;
      names.slice(0, n === 4 ? 13 : names.length).forEach((name, i) => {
        const x = Math.floor((i % n) * step),
          y = Math.floor(Math.floor(i / n) * step);
        into[name + id] = new Texture({
          source: sheet.source,
          frame: new Rectangle(x + 2, y + 1, Math.floor(step) - 4, Math.floor(step) - 3),
        });
      });
    }
  }
  frames.raided = texture(await emblem(RAIDED, 96, 96));
  frames.repairedTo = texture(await emblem(REPAIRED_TO, 32, 80));
  // Bake the transient accents once so they share the soldier sprite batch.
  const glow = surface(96);
  const light = glow.createRadialGradient(48, 48, 0, 48, 48, 48);
  light.addColorStop(0, '#fff');
  light.addColorStop(0.38, '#ffffff99');
  light.addColorStop(1, '#ffffff00');
  glow.fillStyle = light;
  glow.fillRect(0, 0, 96, 96);
  frames.glow = texture(glow.canvas);
  const sweep = surface(96);
  const edge = sweep.createLinearGradient(0, 0, 0, 96);
  edge.addColorStop(0, '#fff6cd00');
  edge.addColorStop(0.78, '#ffedbcba');
  edge.addColorStop(1, '#fff');
  sweep.fillStyle = edge;
  sweep.fill(new Path2D('M2 1 Q104 29 87 95 Q86 39 2 1'));
  frames.sweep = texture(sweep.canvas);
  const streak = surface(96, 16);
  streak.fillStyle = '#fff7cc';
  streak.fill(new Path2D('M1 8 L75 2 L95 8 L75 14Z'));
  frames.streak = texture(streak.canvas);
  const plots = texture(shades.town), plot = PLOT + 2 * EDGE;
  towns.forEach((name, i) => {
    shadows[name + 0] = new Texture({
      source: plots.source,
      frame: new Rectangle((i % 3) * plot, Math.floor(i / 3) * plot, plot, plot),
      orig: new Rectangle(0, 0, PLOT, PLOT),
      trim: new Rectangle(-EDGE, -EDGE, plot, plot),
    });
  });
  // An outline is the same on every side.
  for (const name of Object.keys(shadows)) for (const id of [1, 2]) shadows[name.slice(0, -1) + id] = shadows[name];
  return { frames, left, shadows, land, landShade, grass, bridge, texture, dispose: () => roots.forEach((t) => t.destroy(true)) };
}
export type Art = Awaited<ReturnType<typeof artwork>>;
