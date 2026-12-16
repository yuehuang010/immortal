// How long the simulation takes, and a fingerprint of how every battle went: npx vite-node scripts/perf-sim.ts
// A change made only for speed must leave the fingerprints as they were.
import { createHash } from 'node:crypto';
import { encode } from '../src/game/save';
import { RivalAI } from '../src/sim/ai';
import { blankLevel } from '../src/sim/leveltools';
import { step } from '../src/sim/step';
import type { World } from '../src/sim/types';
import { createWorld, spawnTroops } from '../src/sim/world';

/** `each` side's companies face to face in the middle of open ground. */
export function melee(each: number): World {
  const w = createWorld(5, { level: { ...blankLevel('m', 'Melee', 96, 64), rival: false } });
  const fronts = ['footman', 'spearman', 'shieldbearer', 'lancer'] as const, backs = ['archer', 'mage', 'priest'] as const;
  for (let i = 0; i < each * 2; i++) {
    const side = (i % 2) as 0 | 1, k = i >> 1, rows = 10;
    spawnTroops(w, { owner: side, front: fronts[k % 4], support: [backs[k % 3], backs[(k + 1) % 3]], size: 4, name: `${side}-${k}`, x: 48 + (side ? 1 : -1) * (3 + Math.floor(k / rows) * 4), y: 12 + (k % rows) * 4.2, facing: side ? Math.PI : 0 });
  }
  return w;
}

function run(name: string, w: World, ticks: number, ais: RivalAI[]): void {
  const times: number[] = [], thinking: number[] = [], events = createHash('sha1');
  let most = 0;
  while (w.tick < ticks && w.winner === null) {
    const a = performance.now();
    step(w);
    const b = performance.now();
    for (const ai of ais) ai.update(w);
    times.push(b - a); thinking.push(performance.now() - b);
    most = Math.max(most, w.companies.length);
    if (w.events.length) events.update(JSON.stringify(w.events));
  }
  const sum = times.reduce((n, t) => n + t, 0), think = thinking.reduce((n, t) => n + t, 0);
  const both = times.map((t, i) => t + thinking[i]).sort((x, y) => x - y), at = (q: number) => both[Math.floor((both.length - 1) * q)].toFixed(2);
  const print = createHash('sha1').update(encode({ difficulty: 'normal', campaign: null, match: { world: w, ai: ais[0]?.memory() ?? { rng: 1, missions: [] }, camera: { x: 1, y: 1, zoom: 30 } } } as never, 0)).update(events.digest()).digest('hex').slice(0, 10);
  console.log(`${name.padEnd(22)} ${String(w.tick).padStart(6)} ticks ${String(most).padStart(4)} companies  step ${(sum / times.length).toFixed(3)} ms, ai ${(think / times.length).toFixed(3)} ms  median ${at(0.5)}, 99% ${at(0.99)}, 99.9% ${at(0.999)}, worst ${at(1)}  ${print}`);
}

for (let seed = 0; seed <= 8; seed++) // Match 0 only warms the engine up.
  if (seed) run(`match ${seed}`, createWorld(seed), 20 * 60 * 25, [new RivalAI(0, 'hard', seed), new RivalAI(1, 'hard', seed)]); else { const w = createWorld(9), ai = new RivalAI(1, 'hard', 9); for (let i = 0; i < 4000; i++) { step(w); ai.update(w); } }
for (const each of [5, 10, 20, 40]) run(`melee ${each} against ${each}`, melee(each), 20 * 60, []);
