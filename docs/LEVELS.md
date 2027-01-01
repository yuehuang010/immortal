# Making levels

Open the **Level editor** from **Settings** on the title screen. It works in the offline page too. `River Watch` and `The Road from Lastwatch` are finished examples: open one, read
its triggers, press Test, copy it.

A level is the ground, what stands on it, and **triggers** that run the battle. Give it a region under Level → In the campaign and
it takes the place of that region's generated battlefield.

## Making one
1. Start from an empty field, a generated battlefield, or a region's own battlefield.
2. Paint the ground. Place settlements, sites and companies. Draw **areas**: rectangles that triggers refer to and players never see.
3. Give companies a **group** name if a trigger should order them.
4. Add objectives and triggers. Look at Check.
5. Press Test. The panel at the bottom left shows which triggers fired, can fire any of them at once, and can lift the fog.
   Testing never touches your saves.

## Where levels are kept
- Every change is kept in the browser by itself. Clearing the browser's data deletes them, so use **Save to a file** for anything you care about.
- **Add to the game** (only with `npm run dev`) writes `src/world/levels/<id>.json`. Run `npm run build` and it is in the offline page for everyone.
- Your browser's version wins over the built-in one. "Undo my changes" in the list goes back to the built-in one.
- If you put a file in `src/world/levels` by hand, restart the dev server.

## Triggers
A trigger waits until its conditions hold (all, or any), then carries out its actions in order. It fires once unless set to repeat.
With no conditions it fires as the battle starts. Conditions are looked at four times a second.

| Conditions | |
|---|---|
| Time | The battle has lasted; time since another trigger fired |
| Places | A side or a group is in an area; a group is driven off from an area (fallen, running or gone); a side holds a settlement or a site; a settlement is under attack |
| Numbers | A group has fallen; how many companies, settlements or sites a side has; its gold |
| Memory | A flag, a counter, the state of an objective |

| Actions | |
|---|---|
| Troops | Send in companies; order a group to march, attack or hold; change its side; take it off the map; hand it to Crimson's general |
| Telling | Say something (the rest of the trigger can wait for it); change an objective; reveal an area; move the view |
| World | Give gold or a settlement; switch Crimson's general; unlock or lock a soldier; unlock or lock a building |
| Memory | Set a flag; add to a counter; switch another trigger on or off |
| Flow | Wait; win; lose |

## Good to know
- **Broken companies run away and rally,** so waiting for a group to fall can stall a level. Wait for it to be driven off.
- **A revealed area shows as a round patch** that takes in the area's corners, so it reaches a little past its sides.
- An objective with an `area` is marked on the map while it is open. The editor keeps it but cannot set it yet.
- Ids are shared by everything in a level, so an area and a company cannot both be called `gate`.
- **Crimson and the Wilds are enemies.** Sent down the same road, they fight each other. Check warns about the plain cases.
- Companies sent by a trigger cost no upkeep and Crimson's general leaves them alone, unless you tick that it commands them.
- An order is taken up again after a company breaks and rallies.
- **The battle goes on while someone speaks.** The speaker appears in the corner above the minimap, each line for as long as it takes to read. The player
  can move on with Enter or a click, or keep a line by pointing at it. Place a warning early: the player needs the time to react.
- **News cuts off older talk.** When a trigger speaks, whatever an earlier trigger still had to say is dropped; its other actions still happen. Triggers set
  off within three seconds of each other take turns instead.
- **Faces** go by the speaker's name: Harl, Maud, You or Prince, and Townsfolk have their own. Anyone else is a soldier. No name, no face.
- **Health ×** on a company or on "Send in companies" makes it tougher or weaker. The Ogre of Westhold has six times the usual.
- A road painted across water, from west to east, becomes a stone bridge.
- Lock every soldier and building for Azure and the battle has no purse: gold, building and mustering are hidden, and lairs pay nothing.
- Beasts marching or attacking on a trigger's order go for towns too. Left alone, they guard their lair.
- For a battle run by triggers alone, turn off Crimson's general and the usual ending, and add a win and a lose trigger.
- Level → What each side may use locks soldiers and buildings, each on its own, for either side. In the campaign, whatever the player has
  yet to unlock is locked as well. A test from the editor uses only the level's own locks. See [WORLD.md](WORLD.md).
- Flags set in a battle that is won stay with the campaign. Regions (`needs`) and story beats can wait for them: see [WORLD.md](WORLD.md).
- Never change a level's `id` by hand once it is in use.

## For programmers
`src/sim/level.ts` holds the tables `CONDITIONS` and `ACTIONS`. The editor's forms, the checks and the save files all follow them. To add
a kind: add it to the table, then give it a `case` in `src/sim/script.ts`. Triggers run inside the simulation, so they are saved with a battle.
Faces: names in `src/ui/talk.ts`, painting with `scripts/head-job.mjs`, packing with `scripts/heads.mjs`.
`node scripts/editor.mjs` builds and plays a level through the real screen; `tests/level.test.ts` covers the rules.
Text in a built-in level needs a line in each other language too: see [LANGUAGES.md](LANGUAGES.md). `npm test` lists what is missing.
