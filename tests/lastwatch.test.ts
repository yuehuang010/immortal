import { describe, expect, it } from 'vitest';
import { levelFor } from '../src/game/levels';
import { applyCommand } from '../src/sim/commands';
import { step } from '../src/sim/step';
import type { Formation, World } from '../src/sim/types';
import { createWorld } from '../src/sim/world';
import { march, newCampaign } from '../src/world/campaign';
import { REALM } from '../src/world/realm';

const level = levelFor('home')!;
const prince = (w: World) => w.companies.find((c) => c.owner === 0 && c.kind === 'army');
/** Plays the level by marching on whenever the company stands still. With `rest`, it goes home to heal once the troll is down. */
function play(seed: number, formation: Formation, { stay = false, rest = false } = {}) {
  const { setup } = march(REALM, newCampaign(REALM, 'normal'), 'home', level), w = createWorld(seed, setup), said: string[] = [];
  applyCommand(w, 0, { type: 'formation', companyIds: [prince(w)!.id], formation });
  let resting = rest;
  while (w.winner === null && w.tick < 20 * 60 * 10) {
    step(w);
    for (const q of w.script!.saying.splice(0)) said.push(`${q.speaker}: ${q.text}`);
    const c = prince(w);
    if (stay || !c || w.tick % 20) continue;
    const march = (x: number, y: number) => applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x, y } });
    const healing = resting && !w.companies.some((q) => q.design.front === 'troll');
    if (healing && c.soldiers.length === c.rosterSize && c.soldiers.every((q) => q.hp === q.maxHp)) resting = false;
    else if (healing && Math.hypot(c.x - 14, c.y - 40) > 2) march(14, 40);
    else if (!healing && c.state === 'idle') march(109, 36.5);
  }
  return { w, said };
}

describe('The Road from Lastwatch', () => {
  it('is lost to the troll by marching on in Line', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { w } = play(seed, 'line');
      expect([w.winner, w.companies.some((c) => c.design.front === 'troll')], `seed ${seed}`).toEqual([1, true]);
    }
  }, 60000);
  it('can be won in Wedge, healing after the troll, and tells its story in order', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { w, said } = play(seed, 'wedge', { rest: true });
      expect(w.winner, `seed ${seed}`).toBe(0);
      expect(said.map((s) => s.split(':')[0]), `seed ${seed}`).toEqual(['Maud', 'Harl', 'Maud', 'Harl', 'Harl', 'Maud', 'Harl', 'Harl', 'Townsfolk', 'Maud', 'Harl']);
      expect(w.script!.goals.filter((g) => !g.optional).every((g) => g.state === 'done')).toBe(true);
      expect(w.settlements.map((s) => s.owner)).toEqual([0, 0]);
    }
  }, 60000);
  it('is lost by fighting in Column, which is for marching', () => {
    for (let seed = 1; seed <= 6; seed++) expect(play(seed, 'column').w.winner, `seed ${seed}`).toBe(1);
  }, 60000);
  it('neither starts a fight nor ends while the company stays home, and has no purse', () => {
    const { w } = play(1, 'line', { stay: true }), c = prince(w)!;
    expect([w.winner, c.soldiers.length]).toEqual([null, 7]);
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: w.settlements[0].id, design: { name: 'x', front: 'footman', support: [null, null] } })).toBeTruthy();
    expect(applyCommand(w, 0, { type: 'build', settlementId: w.settlements[0].id, building: 'market' })).toBeTruthy();
  }, 60000);
});
