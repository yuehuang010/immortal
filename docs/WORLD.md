# The world map

The campaign is a map of regions. You hold some, Crimson holds some, some are unclaimed. Attack any region next to yours.
Each region is a battlefield of its own, the same every time. Win and it is yours. Lose or give up and it stays as it was;
either way a season passes. You see only the regions you hold and those beside them; fog covers the rest. Regions you hold add gold to the start of every battle. The campaign is won when Crimson has none.

A new campaign holds nothing and opens in the battle for Westhold, `The Road from Lastwatch` (`src/world/levels/lastwatch-road.json`). The order after that
follows [STORY.md](STORY.md): Greenhollow and Fenwater, then Midvale, Stonebrow and the Low Reeds, then Elderwood, then the east.

## Where things are
| To change | Edit |
|---|---|
| Regions, names, borders, roads, difficulty | `src/world/realm.ts` |
| The story | `src/world/story.ts` |
| Campaign rules and gold amounts | `src/world/campaign.ts` |
| How much forest, hill or water each terrain has | `BIOMES` in `src/sim/mapgen.ts` |
| A hand-made battlefield, with its own goals, words and surprises | The level editor: see [LEVELS.md](LEVELS.md) |
| The map picture | `src/render/realm.ts` and `src/render/atlas.ts` |

Run `npm test` after editing. It reports mistakes in plain words, such as a region nobody can reach, or a flag nothing sets.

## Adding a region
Add one line to `regions` and at least one pair to `links`. Coast and borders grow by themselves from its position.
- `x` runs 0 to 100 west to east, `y` 0 to 62 north to south. Keep towns about 14 apart.
- `biome`: `vale`, `forest`, `highland`, `marsh`. `size`: `small`, `medium`, `large`.
- A region stays under fog, with no road drawn to it, until the player holds one linked to it **and** its `needs` and `after` are met. What the
  story has not opened is never shown.
- `strength` 1 to 5 sets the enemy's starting gold. `tribute` is the gold it gives you.
- `seed` picks the battlefield. Change it if you do not like the ground.
- `about` is the story of the place in a sentence or two, shown until it is won; `won` is what was found there, shown afterwards. A neighbour
  can be seen before the story gets there, so give nothing away. A level made for the region shows its own `about` instead.
- Avoid large forests: in trials 2 in 10 matches there did not finish within 45 minutes.

## The opening battle
`opening: 'home'` on the realm names the first battle. While the player holds nothing, only that region can be seen or attacked, and a new campaign goes
straight into it. No region may have `owner: 0` then. Losing it leads to the map, to try again.

## Unlocking soldiers and buildings

```ts
// on the realm in realm.ts: all the player has when a campaign begins
start: { units: ['footman', 'engineer'], buildings: ['market', 'quarry', 'sawmill', 'walls'] },
// on a region: what winning it gives, for good
unlocks: { units: ['spearman', 'archer'], buildings: ['barracks'] },
// on a region: all that Crimson has in this battle. Leave it out for everything.
enemy: { units: ['footman'] },
```

**Soldiers and buildings are two separate locks.** Neither opens the other, so name both when both are meant.
- Barracks without Spearmen: it can be built, but trains none.
- Spearmen without Barracks: they can be mustered only where a Barracks already stands, such as in a captured town.

Soldiers: `footman spearman shieldbearer lancer archer mage priest assassin engineer settler`, and their elites
`vanguard halberdier ironguard knight sentinel embermage archbishop nightblade`.
Buildings: `market quarry sawmill forge shrine barracks stable hideout walls`.
Saves and levels from before 2026-12-15 used `ironguard`, `embermage` and `mender` for today's `shieldbearer`, `mage` and `priest`. They are converted when read.

- A building's path to better soldiers opens by itself once an elite it trains is unlocked (any elite, for a building that trains none).
- Locks stop new purchases only. Troops placed in a level or sent by a trigger are not affected, and are refilled as usual.
- A trigger in a level can unlock things too. What it gives Azure is kept if the battle is won.
- A level made for a region uses its own lists for Crimson, set in the editor, instead of `enemy`.
- `npm test` reports anything that nothing unlocks.
- A region on a generated map brings its unlocks into its own battle: see below.
- Single matches always have everything.
- Soldiers still locked, and company designs that use them, are not shown to the player at all. They appear once unlocked. Locked buildings are shown greyed, with where to win them.

## Help partway through a battle
`src/world/reliefs.ts` holds, for each region that unlocks soldiers (not Elderwood's settlers), the people the player can free partway through. The rest follows by itself:

1. Two seconds in, the `opening` lines say what guards Crimson's town and who could help. The `goal` opens, and their camp is shown on the map.
2. The camp lies on the player's half, clear of towns, sites and lairs, and `captors` hold it. `near` is said when the player comes in sight.
3. Beating the captors, or reaching the camp, frees them. `joins` march under the player from then on, the region's `unlocks` can be used at once, and
   the `next` objective opens.
4. `guards` stand at Crimson's first town from the start. Pick ones that the new soldiers are strong against, so that the help is the way to win.

What was unlocked is kept only if the battle is won. A region with a level of its own does not use this: its triggers do the same job.
`node scripts/relief.mjs` plays Greenhollow's in a browser, and `tests/relief.test.ts` checks them all.

## Telling the story
A page with a `speaker` shows their face: see [LEVELS.md](LEVELS.md) for who has one.

A beat is a few pages of text shown once, at a moment:

| `when` | Shown |
|---|---|
| `{ at: 'begin' }` | When the campaign starts |
| `{ at: 'before', region: 'mid' }` | When the player marches on that region |
| `{ at: 'won', region: 'mid' }` | Back on the map after winning it |
| `{ at: 'lost', region: 'mid' }` | Back on the map after losing or giving up |
| `{ at: 'finished' }` | When Crimson holds nothing |

Leave `region` out to mean any region. A beat can set flags with `sets`, and wait for flags with `needs`.
A region can wait for flags too, with `closed` saying why:

```ts
// in story.ts
{ id: 'guide', when: { at: 'won', region: 'brow' }, pages: [{ speaker: 'Guide', text: 'I know a way over the shelf.' }], sets: ['guide'] }
// on a region in realm.ts
needs: ['guide'], closed: 'No one here knows the pass'
```

To wait for regions rather than flags, list them under `after`, on a region or a beat. No flag is needed: holding them is enough.

```ts
after: ['green', 'fen'], closed: 'Harl will not march east with both flanks open'
```

Never change a region's or a beat's `id` once people have saves. Names and text can change freely. New regions appear in old saves.

## Not there yet
Choices with more than one answer, companies that carry over between battles, and Crimson attacking on the world map.

## Checking it
- `node scripts/lastwatch.mjs` plays the opening battle in a browser (needs the dev server).
- `node scripts/locks.mjs` plays a campaign with made-up rewards (needs the dev server).
- `node scripts/story.mjs` plays a made-up story through the map (needs the dev server).
- `node scripts/offline.mjs` plays a campaign in the built page.
- `npx vite-node scripts/campaign.ts 20` plays each region 20 times, AI against AI, to show how hard it is. Add `fen,green` to change which come first.
- New names and story text need a line in each other language too: see [LANGUAGES.md](LANGUAGES.md). `npm test` lists what is missing.
