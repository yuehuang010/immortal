// Plays every region of the world map AI against AI, to see how hard each is: npx vite-node scripts/campaign.ts [games per region] [regions to play first, like fen,green]
import { RivalAI } from '../src/sim/ai';
import { step } from '../src/sim/step';
import { createWorld } from '../src/sim/world';
import { GOLD, march, newCampaign, tribute, whyNotAttack } from '../src/world/campaign';
import { REALM } from '../src/world/realm';

const games = Number(process.argv[2] ?? 20), first = (process.argv[3] ?? '').split(','), rank = (id: string) => (first.includes(id) ? first.indexOf(id) : 99);
let c = newCampaign(REALM, 'normal');
// The opening battle is a hand-made level without a rival; tests/lastwatch.test.ts plays it.
if (REALM.opening) c = { ...c, owners: { ...c.owners, [REALM.opening]: 0 } };
// Weakest first, as most players would go.
for (;;) {
  const next = REALM.regions.filter((r) => whyNotAttack(REALM, c, r.id) === null).sort((a, b) => rank(a.id) - rank(b.id) || a.strength - b.strength)[0];
  if (!next) break;
  const { seed, setup } = march(REALM, c, next.id), won = [0, 0, 0], minutes: number[] = [];
  for (let g = 1; g <= games; g++) {
    const w = createWorld(seed, setup), ais = [new RivalAI(0, 'normal', g), new RivalAI(1, 'normal', g + 500)];
    while (w.winner === null && w.tick < 20 * 60 * 45) { step(w); for (const a of ais) a.update(w); }
    won[w.winner ?? 2]++;
    minutes.push(w.tick / 1200);
  }
  minutes.sort((a, b) => a - b);
  console.log(`${next.name.padEnd(14)} strength ${next.strength}  gold ${GOLD + tribute(REALM, c)} v ${setup.gold![1]}  azure ${won[0]}, crimson ${won[1]}, undecided ${won[2]}  median ${minutes[games >> 1].toFixed(0)} min, longest ${minutes[games - 1].toFixed(0)}`);
  c = { ...c, owners: { ...c.owners, [next.id]: 0 } };
}
