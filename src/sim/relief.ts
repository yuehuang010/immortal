import { LEVELS } from './data';
import type { Rule, Script, Trigger } from './level';
import { noLocks } from './locks';
import { findPath, nearestPassable, passable } from './path';
import { hash2 } from './rng';
import type { CompanyDesign, Kit, SoldierType, World } from './types';
import { spawnTroops } from './world';

/*
 * A battle on a generated map with a turn in the middle: people worth helping are held somewhere on the player's half of the field. Free them
 * and they join with soldiers the player has not had before, which can be mustered from then on, and which beat the guards of Crimson's town.
 * It is built from the same areas, objectives and triggers as a hand-made level, so it plays, saves and reads like one.
 */
export interface Band { name?: string; front: SoldierType; support?: CompanyDesign['support'] }
/** Who speaks, and what they say. */
export type Line = [speaker: string, text: string];
export interface Relief {
  /** Said as the battle begins: what stands in the way, and who could help. */
  opening: Line[];
  /** The objective until they are free, and the one from then on. */
  goal: string;
  next: string;
  /** Crimson companies holding them. */
  captors: Band[];
  /** Said when the camp comes into view. */
  near?: Line[];
  /** Companies that join the player. */
  joins: Band[];
  freed: Line[];
  /** Crimson companies that guard its first town and never leave it. What joins should beat them. */
  guards: Band[];
}
/** A relief on its way to the battlefield, with what else the script needs to know. */
export interface ReliefSetup extends Relief { title: string; brings: Partial<Kit> }

const CAMP = 4, DOOR = 3, VIEW = 10;

/** Open ground on the player's half, a little off the way to Crimson and clear of towns, sites and lairs. The same each time for one map. */
export function campFor(w: World): { x: number; y: number } {
  const [home, rival] = w.settlements, { map } = w, dist = (a: { x: number; y: number }, x: number, y: number) => Math.hypot(a.x - x, a.y - y);
  const spots: { x: number; y: number; score: number }[] = [];
  for (let y = 5; y < map.h - 5; y++) for (let x = 5; x < map.w - 5; x++) {
    const near = dist(home, x, y), far = dist(rival, x, y);
    if (near >= far * 0.95 || near < LEVELS[2].supply + 4) continue;
    let open = true;
    for (let dy = -2; dy <= 2 && open; dy++) for (let dx = -2; dx <= 2 && open; dx++) open = passable(map, x + dx + 0.5, y + dy + 0.5);
    if (!open) continue;
    const room = Math.min(...w.settlements.slice(1).map((s) => dist(s, x, y) - 3), ...w.sites.map((s) => dist(s, x, y)), ...w.companies.map((c) => dist(c, x, y)));
    // Room to fight matters most, up to a point. Then about two fifths of the way across.
    spots.push({ x: x + 0.5, y: y + 0.5, score: Math.min(room, 9) * 2 - Math.abs(near / (near + far) - 0.4) * 30 + hash2(x, y, w.seed) });
  }
  spots.sort((a, b) => b.score - a.score);
  return spots.slice(0, 60).find((p) => findPath(map, home, p)) ?? nearestPassable(map, home.x + LEVELS[2].supply + 4, home.y);
}

export function addRelief(w: World, r: ReliefSetup, flags: string[]): void {
  const camp = campFor(w), [home, rival] = w.settlements, toward = (from: { x: number; y: number }, to: { x: number; y: number }) => Math.atan2(to.y - from.y, to.x - from.x);
  const square = (id: string, name: string, half: number) => {
    const x = Math.max(0, Math.floor(camp.x) - half), y = Math.max(0, Math.floor(camp.y) - half);
    return { id, name, x, y, w: Math.min(w.map.w - x, half * 2 + 1), h: Math.min(w.map.h - y, half * 2 + 1) };
  };
  const groups: Script['groups'] = [], held: Script['held'] = [];
  const post = (name: string, bands: Band[], at: { x: number; y: number }, facing: number, gap: number) => {
    const ids = bands.map((b, i) => {
      const side = (i - (bands.length - 1) / 2) * gap, p = nearestPassable(w.map, at.x - Math.sin(facing) * side, at.y + Math.cos(facing) * side);
      const c = spawnTroops(w, { owner: 1, front: b.front, support: b.support ?? [null, null], size: 4, name: b.name ?? '', ...p, facing });
      held.push({ id: c.id, order: { type: 'hold' } });
      return c.id;
    });
    groups.push({ name, ids });
  };
  post('captors', r.captors, camp, toward(camp, home), 4);
  const out = toward(rival, home);
  post('guards', r.guards, { x: rival.x + Math.cos(out) * 5.5, y: rival.y + Math.sin(out) * 5.5 }, out, 4.6);

  const say = (lines: Line[]): Rule[] => lines.map(([speaker, text]) => ({ type: 'say', speaker, text, wait: true }));
  const trigger = (id: string, name: string, when: Rule[], then: Rule[], any = false): Trigger => ({ id, name, on: true, repeat: null, any, when, then });
  const triggers = [
    trigger('opening', 'What stands in the way', [{ type: 'time', seconds: 2 }], [{ type: 'goal', goal: 'free', state: 'open' }, { type: 'reveal', area: 'camp', seconds: 0 }, ...say(r.opening)]),
    ...(r.near ? [trigger('near', 'The camp in view', [{ type: 'sideInArea', side: 0, area: 'view', n: 1 }], say(r.near))] : []),
    trigger('freed', 'They are free', [{ type: 'groupLost', group: 'captors', n: 0 }, { type: 'sideInArea', side: 0, area: 'door', n: 1 }], [
      ...(r.near ? [{ type: 'trigger', trigger: 'near', is: 'off' }] : []),
      { type: 'goal', goal: 'free', state: 'done' },
      ...r.joins.map((b) => ({ type: 'spawn', side: 0, n: 1, front: b.front, support1: b.support?.[0] ?? '', support2: b.support?.[1] ?? '', size: 4, tough: 1, area: 'camp', group: 'joined', name: b.name ?? '', free: false })),
      ...(r.brings.buildings ?? []).map((building) => ({ type: 'unlockBuilding', side: 0, building, is: 'unlocked' })),
      ...(r.brings.units ?? []).map((unit) => ({ type: 'unlockUnit', side: 0, unit, is: 'unlocked' })),
      { type: 'reveal', area: 'camp', seconds: 20 },
      { type: 'goal', goal: 'next', state: 'open' },
      ...say(r.freed),
    ], true),
  ];
  w.script = {
    title: r.title, conquest: true, rival: true, places: [], groups, held, flags: [...new Set(flags)], earned: noLocks(), counters: [], queue: [], saying: [], reveals: [],
    areas: [square('camp', 'The camp', CAMP), square('door', 'Inside the camp', DOOR), square('view', 'In sight of the camp', VIEW)],
    triggers: triggers.map((t) => ({ ...t, ready: true, times: 0, last: 0 })),
    goals: [{ id: 'free', text: r.goal, optional: false, state: 'hidden', area: 'camp' }, { id: 'next', text: r.next, optional: false, state: 'hidden' }],
  };
}
