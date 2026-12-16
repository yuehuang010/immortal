// Headless AI-vs-AI matches: npm run battle -- [games] [difficulty0] [difficulty1]
import { RivalAI, type Difficulty } from '../src/sim/ai';
import { step } from '../src/sim/step';
import { createWorld } from '../src/sim/world';

const [games = '6', d0 = 'normal', d1 = 'normal'] = process.argv.slice(2);
const wins = [0, 0, 0];
for (let g = 1; g <= Number(games); g++) {
  const w = createWorld(g), ais = [new RivalAI(0, d0 as Difficulty, g), new RivalAI(1, d1 as Difficulty, g)];
  const n: Record<string, number> = {}, fronts: Record<string, number> = {};
  const t0 = performance.now();
  let worst = 0, marks = '';
  while (w.winner === null && w.tick < 20 * 60 * 45) {
    const s = performance.now();
    step(w);
    for (const a of ais) a.update(w);
    worst = Math.max(worst, performance.now() - s);
    for (const e of w.events) {
      if (['rout', 'rally', 'companyLost', 'settlementCaptured', 'settlementFounded', 'siteClaimed', 'settlementUpgraded'].includes(e.type)) n[e.type] = (n[e.type] ?? 0) + 1;
      if (e.type === 'companyReady') { const c = w.companies.find((q) => q.id === e.companyId); if (c) fronts[c.design.front] = (fronts[c.design.front] ?? 0) + 1; }
    }
    if (w.tick % (20 * 300) === 0) marks += ` [${w.tick / 1200}m ` + [0, 1].map((p) => `${w.settlements.filter((q) => q.owner === p).length}s${w.sites.filter((q) => q.owner === p).length}r${w.companies.filter((q) => q.owner === p && q.kind === 'army').length}c${Math.round(w.players[p as 0].gold)}g`).join(' v ') + ']';
  }
  wins[w.winner ?? 2]++;
  console.log(`seed ${g}: winner ${w.winner ?? 'none'} at ${(w.tick / 1200).toFixed(1)} min; ${((performance.now() - t0) / w.tick).toFixed(2)} ms/tick, worst ${worst.toFixed(0)} ms\n  ${JSON.stringify(n)} ${JSON.stringify(fronts)}\n ${marks}`);
}
console.log(`wins: azure ${wins[0]}, crimson ${wins[1]}, undecided ${wins[2]}`);
