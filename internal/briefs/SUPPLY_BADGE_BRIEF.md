# Supply badge (owner: Astra)

The player asked for this: the amber warning triangle beside a company's banner when it is **out** of supply is the wrong way
round. Being outside is normal while attacking. Reward being **inside** instead.

In `src/render/renderer.ts` (and other `src/render/` files as needed, except `contract.ts`):
1. Remove the out-of-supply warning triangle completely. Out of supply shows nothing.
2. Show a small green **+** badge beside the banner when `c.supplied`, only for companies owned by `view.viewer`.
   - Steady state: modest and quiet, like a small enamelled green medallion with a pale cross-shaped plus.
   - `isRecovering(world, c)` from `src/sim/economy.ts` is true: brighter, with a soft slow pulse (no pulse under reduced
     motion), so it is clear the company is being healed or reinforced right now.
   - Not while routing. For `kind === 'militia'`, show it only while recovering, because militia nearly always stand in supply.
3. Readable at zoom 14, 34 and 72, over grass and snow, without covering the strength and morale bars or the town label. It must
   read as "plus, reinforcement", not as a medical red cross or a button.
4. `src/ui/hud.ts` is read-only. Its green tags now read "+ In supply" and "+ Reinforcing"; make `.tag.good` match the badge.
5. Update `src/render/visual.ts` so the battle scene shows all three: out of supply, in supply, recovering.

Checks: `touch shots/request`, wait for `shots/ready` to be newer, then look at `shots/supply-*.png` and `shots/scene-battle.png`.
`npx tsc --noEmit` passes. No new packages, no git. Finish with a two-line report.
