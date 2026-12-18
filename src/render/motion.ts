import type { Pose } from '../sim/pose';
import { UNITS } from '../sim/data';
import places from './assets/poses.json';
import type { SoldierType } from '../sim/types';
import type { Cast, Draw } from './effects';

/** Everyone who is painted: each soldier, and the captain on horseback, who in the rules is a captain like any other. */
export type Figure = SoldierType | 'captainRide';
const FIGURES = [...Object.keys(UNITS), 'captainRide'] as Figure[];
/** Elites move as the soldiers they come from, and a mounted captain as a rider. */
const tradeOf = (type: Figure): SoldierType => (type === 'captainRide' ? 'lancer' : UNITS[type].eliteOf ?? type);

// Frames are named for what they show: 'footmanUp' is the wind-up, Out the blow, Back the recovery, Look a moment of idleness.
// Those listed in poses.json are painted in a wide cell, with room to reach. The others are the first paintings, from host.webp.
const names: Record<string, string[]> = {}, wide = new Set<string>();
for (const name of Object.keys(places)) {
  names[name] = [name + 0, name + 1, name + 2];
  for (const key of names[name]) wide.add(key);
}
export const isWide = (frame: string) => wide.has(frame);
// Resolve keys once, outside the render loop.
const base: Record<string, string[]> = {}, up: typeof base = {}, out: typeof base = {}, back: typeof base = {}, look: typeof base = {};
/** Four pictures of a stride, then a body falling and one lying, for those who have them painted. */
const stride: Record<string, string[][]> = {}, falling: typeof base = {}, fallen: typeof base = {};
for (const type of FIGURES) {
  names[type] = [type + 0, type + 1, type + 2];
  base[type] = names[type + 'Guard'] ?? names[type + 'Rest'] ?? names[type];
  up[type] = names[type + 'Up'];
  out[type] = names[type + 'Out'];
  back[type] = names[type + 'Back'];
  look[type] = names[type + 'Look'];
  if (names[type + 'StepA']) stride[type] = ['StepA', 'PassA', 'StepB', 'PassB'].map((step) => names[type + step]);
  falling[type] = names[type + 'Falling'];
  fallen[type] = names[type + 'Fallen'];
}
/**
 * The way a soldier faces, in eighths of a turn: 0 is right, 2 down the screen, 4 left, 6 up. Fighting is painted from five sides;
 * the three that look left are mirrored. Walking and resting have the side view only.
 */
export type Way = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
const VIEWS = ['', 'SE', 'S', 'SE', '', 'NE', 'N', 'NE'], EIGHTH = Math.PI / 4;
/** Turns only once well past the halfway line to the next eighth, so that nobody flickers between two pictures. */
export function wayOf(facing: number, before: Way | null): Way {
  const at = facing / EIGHTH;
  if (before !== null && Math.abs(at - before - 8 * Math.round((at - before) / 8)) < 0.64) return before;
  return (((Math.round(at) % 8) + 8) % 8) as Way;
}
const turned: Record<string, Record<'guard' | 'up' | 'out', string[]>> = {};
for (const type of FIGURES) for (const view of ['S', 'SE', 'N', 'NE']) if (names[type + 'Guard' + view]) {
  turned[type + view] = { guard: names[type + 'Guard' + view], up: names[type + 'Up' + view], out: names[type + 'Out' + view] };
}

// The archer's first painting is already at full draw. The lancer lifts his lance only when nobody is near.
up.archer = names.archer;
base.lancer = names.lancer;

export function ground(type: Figure) {
  return type === 'wolf' ? 0.85 : type === 'militia' || type === 'settler' ? 0.93 : 0.96;
}

export function restingFrame(type: Figure, owner: number) {
  return base[type][owner];
}

export function bodySize(type: Figure) {
  return type === 'troll' ? 2.05 : type === 'ogre' ? 1.63 : type === 'lancer' ? 1.34 : type === 'knight' || type === 'captainRide' ? 1.4 : type === 'captain' || UNITS[type].eliteOf ? 1.02 : 0.97;
}

/** Tiles covered in one full stride, left foot and right, so that the feet keep pace with the ground. */
function strideLength(type: Figure) {
  return type === 'wolf' ? 1.9 : tradeOf(type) === 'lancer' ? 2.4 : bodySize(type) * 1.15;
}
/** The step a soldier is on after walking this far. Nobody marches in lockstep. */
function stepOf(s: { id: number; type: Figure }, walked: number) {
  const steps = stride[s.type];
  return steps && steps[Math.floor((walked / strideLength(s.type) + s.id * 0.382) * steps.length) % steps.length];
}
/** The picture of someone killed this many seconds ago, or null where only a standing one is painted. */
export function deadFrame(type: Figure, owner: number, since: number, reduced: boolean) {
  if (!fallen[type]) return null;
  return (since < 0.2 && !reduced ? falling[type] : fallen[type])[owner];
}

const smooth = (x: number) => x * x * (3 - 2 * x);

export function paintSoldier(draw: Draw, cast: Cast, s: { id: number; type: Figure }, owner: number, kind: Pose['kind'], t: number,
  x: number, y: number,
  z: number, clock: number, reduced: boolean, recoil: number, opacity = 1, walked = 0, dir: 1 | -1 = 1, way: Way = 0) {
  const type = s.type, trade = tradeOf(type), size = bodySize(type) * z;
  const wolf = type === 'wolf', horse = trade === 'lancer', ogre = type === 'ogre', giant = ogre || type === 'troll';
  const healer = trade === 'priest', caster = healer || trade === 'mage', bow = trade === 'archer', knives = trade === 'assassin';
  const heavy = giant || trade === 'shieldbearer';
  const phase = s.id * 2.39996;
  // In a fight they turn the way they strike. (ux, uy) is that way across the screen; the field is seen at a slant, so up and down are shorter.
  const view = kind === 'guard' || kind === 'windup' || kind === 'strike' ? turned[type + VIEWS[way]] : undefined;
  const ux = view ? Math.cos(way * EIGHTH) : dir, uy = view ? Math.sin(way * EIGHTH) * 0.75 : 0;
  if (view) dir = ux < -0.1 ? -1 : 1;
  let frame = view ? view.guard[owner] : restingFrame(type, owner);
  let step = 0, lift = 0, lean = 0, stretch = 1, flash = 0, charge = 0;
  if (kind === 'windup' && type !== 'settler') {
    const pull = smooth(t);
    if (t > 0.1) {
      let raised = up[type];
      if (ogre && t < 0.43) raised = names.ogreLift;
      if (ogre && t > 0.91) raised = names.ogreDown;
      if (wolf && t < 0.52) raised = names.wolfSpring;
      if (type === 'shieldbearer' && t > 0.44) raised = names.shieldbearerBrace;
      frame = (view?.up ?? raised)[owner];
    }
    if (!reduced) {
      step = -pull * (horse || wolf ? 0.1 : 0.073);
      lean = -pull * (bow ? 0.04 : wolf ? -0.04 : 0.12) + Math.max(0, t - 0.82) * 0.52;
      stretch += pull * (wolf ? -0.07 : caster ? 0.04 : -0.04);
      if (caster) charge = pull;
    }
  } else if (kind === 'strike' && type !== 'settler') {
    const recover = view ? undefined : back[type];
    if (t < (recover ? 0.46 : bow || caster ? 0.68 : 0.52)) {
      frame = (view?.out ?? out[type])[owner];
    } else if (recover && t < 0.81) {
      frame = recover[owner];
    }
    if (!reduced) {
      const drive = 1 - smooth(t), snap = Math.max(0, 1 - t * 6);
      const thrust = drive - 0.32 * snap * snap;
      step = thrust * (wolf ? 0.23 : knives ? 0.16 : horse ? 0.055 : caster || bow ? 0.03 : heavy ? 0.07 : 0.085);
      lean = thrust * (bow ? -0.075 : healer || horse || giant ? 0.04 : 0.085) - snap * (giant ? 0.18 : 0.085);
      stretch -= Math.sin(Math.min(1, t * 2.2) * Math.PI) * (heavy ? 0.09 : 0.045);
      if (wolf || horse) lift = (wolf ? 0.21 : 0.04) * Math.sin(Math.min(1, 0.28 + t * 1.42) * Math.PI);
      flash = Math.max(0, 1 - t * (giant ? 3.4 : 3));
    }
  } else if (kind === 'walk' && !reduced) {
    // Movement comes from the painted steps alone: no bounce, sway or stretch. Until a unit has them it glides.
    const step = stepOf(s, walked);
    if (step) frame = step[owner];
    else lean = 0.055;
  } else if (kind === 'guard' && !reduced) {
    lean = 0.058;
    stretch = 0.96;
  } else if (kind === 'rest') {
    if (type === 'lancer') frame = names.lancerRest[owner];
    if (!reduced) {
      const glance = Math.max(0, Math.sin(clock * 0.84 + phase * 1.3) * 3 - 2);
      if (glance > 0.35 && look[type]) {
        frame = look[type][owner];
        }
    }
  }

  const footX = x + ux * size * (step - recoil * 0.047), footY = y + size * (0.09 - lift + uy * (step - recoil * 0.047));
  const large = isWide(frame), span = size * (large ? 2.5 : 1);
  cast(frame, footX, footY + size * lift, dir * span, span * stretch, large ? 0.8 : ground(type), ux * lean, size * lift, opacity);
  draw(frame, footX, footY, dir * span, span * (stretch - recoil * 0.044), opacity,
    ux * (lean - recoil * 0.145), 0xffffff, large ? 0.8 : ground(type));

  if (charge > 0 || (caster && flash > 0)) {
    const r = size * (charge ? 0.31 + charge * 0.34 : 0.82 - flash * 0.32);
    const ahead = size * (charge ? 0.18 : healer ? 0.67 : 0.87);
    draw('glow', footX + ux * ahead, footY + uy * ahead - size * (charge ? 1.07 : healer ? 0.62 : 0.5),
      r, r, charge || flash, 0, healer ? 0xaaff64 : 0xffb32a);
  } else if (flash > 0 && !wolf) {
    const cut = giant || knives || type === 'captain' || type === 'captainRide' || type === 'brigand';
    const reach = horse ? 0.78 : trade === 'shieldbearer' ? 0.58 : 0.73;
    // Both are painted pointing right: turn them the way of the blow, from the mirrored picture for those who look left.
    const tilt = Math.atan2(uy * dir, ux * dir);
    if (bow) {
      if (Math.abs(ux) > 0.1) draw('streak', footX + ux * size * (0.29 + Math.sin(flash * 12) * 0.045), footY - size * 0.53,
        size * 0.68, size * 0.035, flash, Math.PI / 2);
    } else if (cut) {
      const ahead = size * (giant ? 0.53 : 0.48);
      draw('sweep', footX + ux * ahead, footY + uy * ahead - size * 0.54, dir * size * 0.72, size * 0.98, Math.sqrt(flash), tilt);
      if (giant) for (let i = -1; i <= 1; i++) {
        const r = size * (0.52 - flash * 0.29);
        draw('glow', footX + ux * size * 0.62 + dir * size * i * (1 - flash) * 0.45,
          footY + uy * size * 0.62 - size * (1 - flash) * (i ? 0.14 : 0.31), r, r * 0.66, flash, 0, 0xe9c68b);
      }
    } else {
      draw('streak', footX + ux * size * reach, footY + uy * size * reach - size * (horse ? 0.60 : 0.43),
        dir * size * 0.63, size * 0.065, flash * 0.94, tilt);
    }
  }
}
