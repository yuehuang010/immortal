import { TICKS_PER_SECOND, type GameEvent } from '../sim/types';
import type { OrderMarkerKind } from './contract';
import type { Graphics } from 'pixi.js';
import { bodySize, deadFrame, ground, isWide, restingFrame } from './motion';
import { colors } from './art';

type Event = Extract<GameEvent, { x: number }> | { type: OrderMarkerKind; x: number; y: number };
export type Draw = (
  frame: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opacity?: number,
  rotation?: number,
  tint?: number,
  ground?: number,
) => void;
/** Lays the shadow of a picture on the ground at (x, y). */
export type Cast = (
  frame: string,
  x: number,
  y: number,
  width: number,
  height: number,
  ground: number,
  lean?: number,
  lift?: number,
  opacity?: number,
) => void;
export const notices: Record<string, string> = {
  rout: 'Routing',
  rally: 'Rallied',
  settlementCaptured: 'Captured',
  settlementFounded: 'Founded',
  settlementUpgraded: 'Upgraded',
  outpostBegun: 'Outpost begun',
  outpostBuilt: 'Outpost built',
  buildingDone: 'Built',
  companyReady: 'Ready',
  siteClaimed: 'Claimed',
  companyLost: 'Lost',
  bounty: 'Bounty',
};

export function effects() {
  const queue: { e: Event; age: number; duration: number; due: number }[] = [];
  const recoil = new Map<number, number>();
  function add(e: Event, tick = 0) {
    // Fresh news takes the place of what was still being said about the same spot.
    if (notices[e.type]) for (let i = queue.length - 1; i >= 0; i--) if (notices[queue[i].e.type] && Math.hypot(queue[i].e.x - e.x, queue[i].e.y - e.y) < 4) queue.splice(i, 1);
    const duration =
      e.type === 'projectile'
        ? e.ticks / TICKS_PER_SECOND
        : e.type === 'death'
          ? 3.2
          : notices[e.type]
            ? 1.65
            : e.type === 'hit'
              ? 0.21
              : 0.78;
    // Flight and impact share the simulation clock, even across multiple ticks per render.
    const due = e.type === 'projectile' ? tick : 'delay' in e ? tick + e.delay : -1;
    queue.push({ e, age: 0, duration, due });
  }
  function paint(
    g: Graphics,
    draw: Draw,
    cast: Cast,
    label: (text: string, x: number, y: number, a: number) => void,
    left: number,
    top: number,
    z: number,
    dt: number,
    tick: number,
    reduce: boolean,
    visible: (x: number, y: number) => boolean,
  ) {
    recoil.clear();
    for (let i = queue.length - 1; i >= 0; i--) {
      const f = queue[i],
        e = f.e,
        age = f.due < 0 ? (f.age += dt) : (tick - f.due) / TICKS_PER_SECOND,
        p = age / f.duration;
      if (p >= 1) {
        queue.splice(i, 1);
        continue;
      }
      let x = left + e.x * z,
        y = top + e.y * z;
      const a = 1 - p,
        travel = reduce ? 0 : p;
      if (e.type === 'projectile') {
        const dx = (e.tx - e.x) * z,
          dy = (e.ty - e.y) * z;
        x += dx * p;
        y += dy * p - z * (0.43 + 2 * p * a);
        if (!visible(e.x + (dx * p) / z, e.y + (dy * p) / z)) continue;
        const angle = Math.atan2(dy - z * (2 - 4 * p), dx);
        const ux = Math.cos(angle),
          uy = Math.sin(angle);
        if (e.kind === 'arrow') {
          g.moveTo(x - ux * 17, y - uy * 17)
            .lineTo(x, y)
            .stroke({ width: 3, color: 0x352112 });
          g.moveTo(x - ux * 20, y - uy * 20)
            .lineTo(x, y)
            .stroke({ width: 1.2, color: 0xffedbd });
          g.poly([x + ux * 5, y + uy * 5, x - uy * 3, y + ux * 3, x + uy * 3, y - ux * 3]).fill(0xfff7cc);
        } else {
          for (let j = reduce ? 0 : 5; j >= 0; j--)
            g.circle(x - ux * j * 4, y - uy * j * 4, 8 - j).fill({ color: 0xff5d0b, alpha: 0.48 - j * 0.07 });
          g.circle(x, y, 4).fill(0xffea69).circle(x, y, 2).fill(0xffffff);
        }
        continue;
      }
      if (!visible(e.x, e.y)) continue;
      if (e.type === 'death') {
        const who = e.mounted ? 'captainRide' : e.soldier, size = bodySize(who) * z, dir = Math.cos(e.facing) < 0 ? -1 : 1;
        const fall = age < 0 ? 0 : reduce ? 1 : Math.min(1, age / 0.26);
        const dead = age < 0 ? null : deadFrame(who, e.owner, age, reduce);
        if (dead) {
          const lies = age >= 0.2 || reduce, span = size * 2.5;
          cast(dead, x, y + size * 0.09, dir * span, span, 0.8, 0, 0, Math.min(1, a * 2));
          draw(dead, x, y + size * 0.09, dir * span, span, Math.min(1, a * 2), 0, lies ? 0xc2b3a2 : 0xffffff, 0.8);
          continue;
        }
        const body = restingFrame(who, e.owner), large = isWide(body);
        const scale = large ? 2.5 : 1;
        if (fall < 1) cast(body, x, y + size * 0.09, dir * size * scale, size * scale, large ? 0.8 : ground(who), 0, 0, 1 - fall);
        draw(body, x, y + size * 0.09,
          dir * size * scale, size * scale, Math.min(1, a * 2),
          -dir * fall * fall * 1.55, fall === 1 ? 0x927967 : 0xffffff, large ? 0.8 : ground(who));
      } else if (e.type === 'hit' || e.type === 'settlementHit') {
        if (age < 0) continue;
        if (e.type === 'hit' && !reduce) {
          const t = Math.min(1, p * 1.18);
          recoil.set(e.soldierId, Math.max(recoil.get(e.soldierId) ?? 0, Math.sin(Math.PI * Math.sqrt(t))));
        }
        const size = e.type === 'settlementHit' || e.heavy ? 1.2 : 0.84;
        y -= 0.38 * z;
        for (let j = 0; j < 5; j++) {
          const r = j * 2.69,
            dx = Math.cos(r) * size,
            dy = Math.sin(r) * size;
          g.moveTo(x + dx * 9 * travel, y + dy * 9 * travel)
            .lineTo(x + dx * (4 + 9 * travel), y + dy * (4 + 9 * travel))
            .stroke({ width: 1.5, color: j % 2 ? 0xff912e : 0xfffbc0, alpha: a });
        }
      } else if (e.type === 'heal') {
        y -= z * (0.45 + travel);
        g.rect(x - 2, y - 7, 4, 14)
          .rect(x - 7, y - 2, 14, 4)
          .fill({ color: 0x88ffae, alpha: a });
      } else {
        const color =
          e.type === 'attack' || e.type === 'rout'
            ? 0xff7660
            : e.type === 'withdraw'
              ? 0x8beaff
              : 'to' in e
                ? colors[e.to]
                : 'owner' in e
                  ? colors[e.owner]
                  : 0xffdf83;
        const r = z * (0.46 + travel * 0.84);
        g.circle(x, y, r).stroke({ width: 3, color, alpha: a });
        if (notices[e.type]) label(notices[e.type], x, y - z * 2 - 36 * travel, Math.min(1, 3 * a));
        else
          for (let j = 0; j < 4; j++) {
            const u = Math.cos((j * Math.PI) / 2),
              v = Math.sin((j * Math.PI) / 2),
              k = r * 0.72;
            g.poly([
              x + u * k,
              y + v * k,
              x + u * (k + 9) - v * 5,
              y + v * (k + 9) + u * 5,
              x + u * (k + 9) + v * 5,
              y + v * (k + 9) - u * 5,
            ]).fill({ color, alpha: a });
          }
      }
    }
  }
  return { add, paint, recoil };
}
