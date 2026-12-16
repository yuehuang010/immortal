import { expect, it } from 'vitest';
import { createWorld, spawnTroops } from '../src/sim/world';
import { step } from '../src/sim/step';

// Riders are faster than the rest of their company. They used to stop and start every few ticks, which made their picture flicker.
it.each(['line', 'column', 'wedge', 'shield'] as const)('soldiers keep walking steadily on a march in %s', (formation) => {
  for (const front of ['footman', 'shieldbearer', 'lancer', 'knight'] as const) for (const ground of [0, 1, 2]) for (const angle of [0, Math.PI / 2, Math.PI]) {
    const w = createWorld(7);
    w.companies = []; w.settlements = []; w.sites = []; w.map.terrain.fill(ground); w.map.blocked.fill(0);
    const to = { x: 48 + Math.cos(angle) * 25, y: 32 + Math.sin(angle) * 25 };
    const c = spawnTroops(w, { owner: 0, front, support: ['archer', 'priest'], size: 4, name: 'x', x: 48, y: 32, facing: 0 });
    c.formation = formation; c.path = [to]; c.order = { type: 'march', ...to }; c.state = 'marching';
    let changes = 0, was: string[] = [];
    for (let t = 0; t < 120; t++) {
      step(w);
      if (t < 40) continue;
      const now = c.soldiers.map((s) => s.anim);
      changes += now.filter((a, i) => was.length && a !== was[i]).length;
      was = now;
    }
    expect(c.state).toBe('marching');
    expect(changes, `${front} on ground ${ground}`).toBeLessThan(4);
  }
});
