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
/** Plays the level by marching on whenever the company stands still. */
function play(seed: number, formation: Formation, stay = false) {
  const { setup } = march(REALM, newCampaign(REALM, 'normal'), 'home', level), w = createWorld(seed, setup), said: string[] = [];
  applyCommand(w, 0, { type: 'formation', companyIds: [prince(w)!.id], formation });
  while (w.winner === null && w.tick < 20 * 60 * 10) {
    step(w);
    for (const q of w.script!.saying.splice(0)) said.push(`${q.speaker}: ${q.text}`);
    const c = prince(w);
    if (!stay && c?.state === 'idle' && w.tick % 20 === 0) applyCommand(w, 0, { type: 'order', companyIds: [c.id], order: { type: 'march', x: 109, y: 36.5 } });
  }
  return { w, said };
}

describe('The Road from Lastwatch', () => {
  it('can be won by marching on, and tells its story in order', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { w, said } = play(seed, 'line');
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
    const { w } = play(1, 'line', true), c = prince(w)!;
    expect([w.winner, c.soldiers.length]).toEqual([null, 7]);
    expect(applyCommand(w, 0, { type: 'recruit', settlementId: w.settlements[0].id, design: { name: 'x', front: 'footman', support: [null, null] } })).toBeTruthy();
    expect(applyCommand(w, 0, { type: 'build', settlementId: w.settlements[0].id, building: 'market' })).toBeTruthy();
  }, 60000);
});
