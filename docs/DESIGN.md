# Immortal (working title): RTS core design

A company-scale fantasy RTS for the browser. Inspired by the feel of company-based
RTS games of the early 2000s; all names, art and setting are original.

**Scope of this phase:** the RTS loop, the world environment and the world map (see `WORLD.md`). Heroes, levelling,
gear and the story itself are deliberately out. The hook for them is the captain slot that
every company already has (`SoldierType 'captain'`).

## Pillars
1. **Companies, not units.** The player commands whole companies: 1 captain, a front
   line of 4 identical soldiers, and 2 support slots. A front line soldier can also take a support slot, alone, and archers can also make the front line. Soldiers fight on their own.
2. **Territory is logistics.** Settlements and outposts project supply; mines and other sites do not. A company
   out of combat inside friendly supply heals and replaces the fallen. Outside, it does not. Engineers and settlers
   do too; settlers leave once they found their village.
   A settlement that is struck supplies nobody until 5 seconds pass without a blow and it is repaired to 80%.
   A captured settlement starts at 40%, so it too must be repaired first.
3. **Morale decides battles.** Losses, flanking and being outnumbered drain morale. At zero
   a company routs toward home and cannot be controlled until it rallies.
4. **Upkeep economy.** Only gold is stockpiled. Stone, wood, iron and mana are rates:
   production minus upkeep. A shortfall is bought automatically with gold each minute.
5. **Few slots, real choices.** Settlements have 2 / 4 / 6 building slots, so each specialises. A settlement holds one of each building, a Market included.
6. **Each building takes one path.** Once built, it can be improved once, for good (demolish it to choose again):
   - **Trade** sells what is spare, 4 gold for each (buying what is short costs 8). Only the surplus after upkeep is sold, up to the building's limit.
   - **Yield** makes more: a producer doubles its goods, a Market adds 20 gold, the rest add a little wood, stone or gold.
   - **Better soldiers.** Barracks, Forge, Shrine, Stable and Hideout allow their elites in that settlement, and only there; Vanguards come from the
     Barracks. A Quarry adds 10% to hand-to-hand damage and a Sawmill 10% to archers', a Market heals and refills 40% faster (none of these add up
     over several towns), and Walls make that town's militia hit 50% harder with 3 more armour.

   In the campaign the third path opens with the first elite a building trains (The Crossing for the Barracks), or with any elite where it trains none.
   This follows from the soldiers unlocked (`improvementLocked` in `locks.ts`), so levels need set nothing. A captured town keeps finished improvements.
   Numbers are in `IMPROVEMENTS` and `BOONS` in `data.ts`.

## Soldiers
- **Front:** Footman, Spearman, Shieldbearer, Lancer. **Support:** Archer, Mage, Priest, Assassin. The Assassin needs a Hideout.
- **Elites** are stronger, dearer forms of each: Vanguard, Halberdier, Ironguard, Knight, Sentinel, Embermage, Archbishop, Nightblade.
  They need their building improved for elites. They cost 1.7 times as much and have 30 to 80% more health than their everyday form, so
  slot for slot they win and gold for gold they come out about even. Some have a gift besides:
  - **Vanguard:** 80% more health than the Footman, the toughest of them.
  - **Halberdier:** reach of 2 tiles, so it strikes over the shoulders of the front rank.
  - **Knight:** no formation slows it or costs it attack or armour; it keeps a formation's gains in a fight,
    but each Knight rides at its own pace (a column does not speed it up). Formation speed is per soldier,
    and a company marches as fast as its slowest soldier. When every soldier in a company rides, its
    captain rides too, at the pace of its front line: so a company of Knights alone ignores formation speed.
  - **Sentinel:** sees into, through and from inside forests.
- **Stealth.** An enemy cannot see an assassin until it strikes. You see your own, faintly.
- **Beasts:** wolves, brigands, ogres and the bridge troll.

## Rules of play
- **On sight.** A company marching or holding within 5 tiles of a hostile or free settlement attacks it, then returns
  to its march or post. Withdrawing calls it off. Companies holding by their own settlement defend it.
- **The crest** marks the company's centre, and supply is decided by the ground under it. Out of combat the soldiers stand evenly round it.
  Once combat starts it stays put, as the point the company controls, and the soldiers form up on it again afterwards.
- **Orders.** March: engage anything met on the way. Withdraw: walk without fighting,
  taking extra damage. Once in combat or storming a settlement, a company
  obeys only two orders: **Withdraw**, and **Rout**, which empties its morale so that it runs home at once, faster, and deaf to orders until
  it rallies. Crimson plays by the same rule.
- **Formations.** Column: fast, fragile. Line: the default. Wedge: hits harder, less armour.
  Shield: slow, tough.
- **Terrain.** Roads are fast. Forest halves speed but gives cover, and blocks sight: from
  outside nobody sees into it, past its very edge, or behind it (its near side shows under
  the grey fog so the trees are known), and from inside only three tiles. A company with a
  Sentinel sees into and through the trees. Shooting or striking from the trees gives a
  soldier away for three seconds. In a fight, and for three seconds after, every soldier sees
  three tiles about them, trees or not; otherwise only the company's own place counts. Whoever
  strikes from the open is seen by any enemy company within eight tiles, even one among trees.
  Hills are slow, see further and favour whoever holds them.
  Water and mountains block; fords cross water at half speed. Paths weigh all of this.
  Valley, forest, highland and marsh regions each have trees, rocks, ground and water of their own look; the rules of the terrain are the same on all.
- **Sites.** Gold, stone, wood, iron and mana sites are guarded by neutral warbands. Clear the
  guards, then stand a company on the site to claim it; it takes five seconds with no enemy near. A claim
  left half done falls back, within a second once the owner stands on the site. A held site gives its goods, not supply: hold distant ones with an outpost.
- **Settlements.** Militia wait unseen inside and come out when an enemy is within bowshot; they re-form over time. When the defenders are down,
  attackers batter the settlement; at zero it changes hands and drops one level (an outpost is destroyed).
  Militia fight any enemy within reach of the watchtower (5.5 tiles), on every side of town, and trees that near the tower hide nobody.
- **Mustering.** Pay the full price and the captain appears at once beside the settlement. The other soldiers join one
  by one, only while the company is in supply and out of combat. It marches to the rally point once full.
- **Settlers** are a company that founds a new village at a valid distance from others. The campaign gives none until Elderwood is won.
- **Engineers** (80 gold, three of them) build **outposts** for 100 gold each and are not used up. One party takes 25 seconds, and has to stay beside it.
  Engineers never fight. Struck while not building, they drop their orders and run for a town away from the attacker.
  An outpost has 350 health, supplies 7 tiles round it, shoots, and shelters 3 militia. It costs 2 stone as upkeep, builds and musters nothing, and never grows.
  It can stand 8 tiles from a settlement, where a village needs 13. An enemy cannot take it over: at zero health it is destroyed. Its owner can abandon it.
  Outposts do not count for victory.
- **Army size.** Settlements and barracks raise the limit, up to 12 companies however much is held (`MAX_COMPANIES`). Engineers and settlers count; militia do not.
- **Fog of war.** Unexplored is black, explored is remembered, visible is live.
- **Victory:** hold every settlement the opponent owned, outposts aside.

## Architecture
- `src/sim/`: pure, deterministic simulation at 20 ticks/s. No DOM, no Math.random, no Date.
- `src/sim/ai.ts`: the opponent; issues the same commands a player can.
- `src/world/`: the world map: regions, campaign rules and story slots. Plain data and pure functions.
- `src/sim/locks.ts`: what each side may not buy. Soldiers and buildings are separate lists. See [WORLD.md](WORLD.md).
- `src/editor/`: the level editor. Levels and their triggers are in `src/sim/level.ts` and `script.ts`, so a scripted battle replays exactly. See [LEVELS.md](LEVELS.md).
- `src/game/`: camera, input, main loop.
- `src/ui/`: HUD logic and DOM structure. Its look lives in `src/render/theme.css`. In a narrow or short window, and on a phone, `src/ui/compact.css` swaps words for pictures and rearranges the panels.
- `src/render/`: everything drawn. Reads the world, never writes to it. `light.ts` is the one sun: shading and every shadow.

## Running and shipping
- `npm run dev` to work on it. `npm run build` writes `dist/immortal.html`: the whole game in one file that opens from disk, offline.
- `npx vite-node scripts/balance.ts` fights every company design against every other and prints who wins.
- `node scripts/offline.mjs` tests that file with the network off, including saving and loading.
- Saves: `src/game/save.ts`. Lessons, stand-ins and gaps: `internal/`.
