# Lessons

## Working with Astra (Codex CLI)

**Start a fresh session for every job.** We kept one session going through five jobs so it would remember the art style.
Every step sends the whole conversation again, so by the muster table each step carried about 220,000 tokens, against
74,000 in the first job. 98% of the 17.5 million tokens were history being re-read. The first day used about 72% of the
5-hour limit on this game. Give a new session a short brief, and only the art files it needs to match.

| Job, 15 Dec 2026 | 5-hour limit (about) | Tokens | Steps |
|---|---|---|---|
| World art, first version | 23% | 4.0M | 54 |
| HUD | 15% | 3.7M | 23 |
| Muster table | 17% | 5.3M | 24 |
| Supply badge | 4% | 0.9M | 11 |
| Animation, cut off | 12% | 3.6M | 58 |

**Check the limit before starting.** Other projects use the same allowance. The animation job began with 88% already used
and was cut off halfway. `internal/codex-usage.py` prints the latest percentage.

**Exit code 0 does not mean finished.** Codex exits 0 when the usage limit stops it. Read the end of the log.

**A cut-off job leaves code ahead of art.** The code named 12 poses that were not on the sheet yet, so four units vanished
mid-swing. After any cut-off, film every unit before trusting it.

**Look in `~/.codex/generated_images` before repainting.** All 12 missing poses were there, finished. Nothing was lost.

**Keep originals and the build step in the project.** Astra's cutting scripts lived in `/tmp`. They are now
`scripts/poses.mjs`, with the paintings in `prototype/art/poses`. Rebuilding gives the same first 30 poses, pixel for pixel.

**Ask for six figures on a sheet, two across and three down,** with clear gaps and a transparent background. That cuts
cleanly. Scale and foot position are then set by hand in `scripts/poses.mjs`; check with `--overlay`.

**Astra cannot open Chrome from its sandbox.** Run `scripts/astra-camera.sh` outside it. Astra touches `shots/request` and
reads the pictures when `shots/ready` changes. Limit how many rounds of pictures a brief allows.

**Agree the seam first.** `src/render/contract.ts` let both of us work at once without collisions.

**Sol or Astra?** Both did the same two jobs at medium effort on 15 Dec 2026, from the same briefs. Painted poses came out about equal, as
both use the same image tool. Drawn in code, Astra's world map was clearly richer. API prices that day, per million tokens (new input, re-read
input, output): Sol (gpt-6.2-sol) $2, $0.10, $10; Astra (gpt-6.3-astra) $8, $0.40, $40. Pictures cost extra and are not in this table.
Outputs and briefs are in `shots/sol-vs-astra`, which git ignores.

| Job | Model | Time | Tokens | API price | 5-hour limit |
|---|---|---|---|---|---|
| Four poses | Sol | 4:04 | 384,000 and 3 pictures | $0.14 | 2% |
| Four poses | Astra | 3:02 | 252,000 and 2 pictures | $0.33 | 2% |
| World map | Sol | 6:44 | 788,000 | $0.34 | 4% |
| World map | Astra | 4:21 | 626,000 | $0.86 | 5% |

**A new unit needs a walking sheet.** Six pictures: step, pass, opposite step, pass, falling, fallen. Add a line to `prototype/art/poses/walk/FIGURES.md`, run
`node scripts/walk-job.mjs <name>`, give its height under `walks` in `scripts/poses.mjs`, run that, then look: `scripts/walk-cells.mjs` compares its size with the
standing picture, and `scripts/walk-film.mjs` films it walking and dying. On 15 Dec 2026, 23 figures took eight jobs of two or three each, 13% of the 5-hour
limit in all, with seven running at once.

**Painters repeat the leading leg.** Most first tries had the same foot forward in both strides. The brief says so and allows one retry, which fixed nearly all.

**Steps follow the distance walked, not the clock,** so feet keep pace on roads, in forest and at any game speed. The packer evens out the height of the four
steps, because the user does not want a bounce. Gallops are left alone (`level: false`).

**Count pose changes, don't just look at stills.** Riders flickered because, being faster than their company, they reached their place, stopped, and
started again every few ticks. It only showed in some formations, on some ground. `tests/marching.test.ts` now counts the changes.

**Fighting turns eight ways, from five paintings.** The right-hand side view, straight down, down-right, straight up and up-right; the left is mirrored. Guard,
wind-up and strike of each, on two sheets per figure: `node scripts/ways-job.mjs <name>`, then `scripts/poses.mjs`, then film it with `scripts/ways.mjs <name>`.
A new fighter needs these as well as the walking sheet. Walking, resting and falling have the side view only. The back sheet is painted from the front one, which
keeps the costume the same. A sheet whose figure comes out too tall or short next to the side view gets a number under `ways` in `scripts/poses.mjs`.

**Do not rebuild a sheet while a job reads its references from it.** One job got scrambled pictures that way. `ways-job.mjs` now reads them all at the start.

**Pictures come with a faint haze** even when asked for a clear background, and it joins figures together. The packer drops anything less than three quarters solid.

**Talking portraits: six frames on one sheet, then keep only the parts that move.** Asked for one sheet of six (rest, three mouths, blink, raised brows), Sol kept the
head in place to within a pixel, first try, for all five characters. `scripts/heads.mjs` cuts out the mouth and eyes with soft edges and lays them over the resting
face, so nothing else can jitter, and five faces take 220 KB. Use the widest mouth sparingly or everyone seems to shout.

**Voices: check the edges of phrases.** Astra's three tries at Harl's voice (17 Dec 2026, about 3 minutes and 6% of the 5-hour limit) all
passed the meter, and the user still heard static at the start and end of every phrase. The consonant noise was added after the mouth filter, so
it was brighter than the voice; mid-phrase the vowels hid it. Tracing high against low energy every 10 ms found it. Measuring at phrase edges
was what the meter lacked.

**Sound jobs: give both models the same seam and a meter.** Nobody can listen, Codex included. For the combat sounds (17 Dec 2026) each model wrote its own
`src/sound/combat-<name>.ts` exporting the recipes, and `shots/sound-job/listen.ts` checked the limits, matched loudness to the old set and wrote a WAV and
spectrogram of a melee. Both finished in about two minutes for about 1% of the 5-hour limit each, at medium effort. The user picked Astra's by ear; it was
clearly better than Sol's and than Claude's own two tries. The brief is in `shots/sound-job`, which git ignores.

**Offer the user versions to choose from.** The priest's heal (17 Dec 2026) took five tries. One at a time, each new idea missed ("sounds worse",
"a bit fake"). Three versions in one job, each a different idea at the pitch and echo already liked, found it at once: a fingertip on a crystal
rim. Each job used under 25,000 tokens. Briefs and tries are in `shots/heal-job`, which git ignores.

## The one-page offline build

**Test the built file from disk with the network off.** The dev server hides this whole class of bug. The first one-page
build showed the title screen but no match could start. `scripts/offline.mjs` covers it.

**Fold the page together last.** Vite fills in placeholders in the script late in the build, so our plugin runs after that.

**Never put a long `data:` address into markup.** Each HUD icon links to the whole character sheet. `src/render/assets.ts`
unpacks the art once and hands out short `blob:` addresses.

**Art lives in `src/render/assets`, not `public`.** Vite only embeds files it can see being imported.

**The page went from 14.2 MB to about 520 KB on 22 Dec 2026** (`squeeze/`). What saved the most:
- Paintings as AVIF, at 40 to 75% of their width, with the colour spread out under the clear parts. `load` in `src/render/assets.ts` hands them out at their old size.
- Outlines kept apart from the colour, as on or off. As ordinary AVIF transparency they cost more than the soldiers themselves.
- Ground as a tiny painting, with its brushwork laid over it from one small repeating tile.
- The page is UTF-16, which wastes almost nothing, where base64 wastes a third. Its byte order mark overrules the server's `charset=utf-8`.
- Parts of PixiJS left out (`slimPixi` in `vite.config.ts`). The dev server still has them, so test the built page after using a new part of PixiJS.
- The game's own licence as its notice and link: the full text took 5 KB.

Each painting's size and quality is a line in `squeeze/art.ts`, and the build prints what each costs.

**It must open in half a second.** The first try took 2.1 s. A stronger packer saved another 30 KB of code but took a second to unpack; the one used now is like LZMA
and takes about 65 ms, on a second thread, while the first makes the pictures. Only pictures the page links to are made before the title. Battle art and faces are marked `later` and made when first asked for.

Tried, and not worth it: Terser in place of Vite's minifier (1.5 KB), an alphabet of its own for the Chinese text (none), shaders without their spaces (none).

**Look at the pictures, not only the tests.** One change left the talking faces in pieces while every check passed. `scripts/offline.mjs` now compares each painting with its original.

## Saving

**Keep all match state in `World` and `RivalAI.memory()`.** State hidden anywhere else will not be saved. `tests/save.test.ts`
plays a loaded match beside the original and compares everything, so it catches this.

**Changing the shape of the world breaks saves.** Raise `VERSION` in `src/game/save.ts` and update its `check`.

**A save file can come from anyone,** so every field is checked before use. Names and types from it end up in the page.

**Keep an upgrade step when the save shape changes.** Version 2 added campaigns and still reads version 1. See `upgrade`.

## Fighting

**Reach must be longer than bodies are wide.** Ogres took up 1.0 tile but footmen struck from 0.9, so they walked in and were pushed out
again without end, and lost every time. Use `strikeReach` and `bodyGap` in `src/sim/data.ts` for any new unit, above all a large one.

**Give each fighter a place to stand.** Those striking are never pushed. The rest pick an open place round the target and circle one way to it.
Steering by "nearest" or "away from whoever blocks me" made soldiers step back and forth for ever.

**The crest is the company's one true point.** Supply, range and orders are measured from it. Out of combat the survivors stand so that
their middle is on it. Once a fight starts it does not move at all, so never let the fight drag it: companies therefore find each other by
their soldiers as well as their crests (`apart` in `src/sim/step.ts`).

**Near-even fights are all or nothing.** The same small edge repeats every blow, so a 5% stat change can turn 0% wins into 100%. Read the
strength left over, not only the win rate, and run `npx vite-node scripts/balance.ts` before and after any change. It can also try stats
without touching the game.

**Take turns at moving first.** The company that always acted first each tick won up to 73% of identical fights.

## The world map

**Keep the story out of the code.** Regions and beats are data, and the tests check that data in plain words.

**Do not centre buttons with `transform`.** The theme moves buttons on hover with `transform`, which threw every town out
from under the pointer. Use `translate`. Only a real mouse click in the browser found this.

**Check that fog hides everything.** The first version hid the towns but left the coast faintly visible through it.

**Measure difficulty with AI matches, not by feel.** Under the first rules, 20 games per region showed a steady climb: the player's side won
19 of 20 at the first region and 5 of 20 at the last.

## Light and shadow

**One sun, in one place.** `src/render/light.ts` holds its direction and the darkness of shadows. The paintings are lit from the upper left, so shadows fall right.

**Mirroring a figure mirrors its light.** Soldiers facing left have their own sheet, lit again from the left. Never flip the right-facing one instead.

**A shadow is the figure's own outline laid on the ground,** not an oval. Steep ones hide behind the figure, so they are long and flat. All are drawn solid on
one layer and dimmed together, or they would darken where they overlap.

**Go easy on baked light.** The first try turned beards black and washed faces out. `node scripts/light.mjs` pictures every soldier facing both ways.

## Testing

**Make sure a new test can fail.** One regression test passed with and without the fix. Break the code on purpose, see it
fail, then put the code back.

**Film motion, do not judge it from code.** `scripts/motion.mjs` films every unit, one row each.

**Reason from the rules before blaming the code.** A city siege "failed" because two companies lose to tower fire. That was
the balance working, and the test was wrong.

**Check that a level can be lost as well as won.** The first River Watch was won at the same second whether anyone played or not: the
waves were too weak, and Crimson's and the Wilds' troops killed each other on the way. Play each level once with nobody at the controls.

**Do not let Vite reload while tests run.** Edits during a browser test look like random failures.

## Design calls the player made

- Units are bought instantly: the captain appears and the rest join while in supply.
- Militia stay hidden until their town is attacked.
- A green + means in supply. There is no warning for leaving it.
- Selection is sticky, and panning must work on a touchpad.
- Companies keep the 4 front, 2 support, 1 captain shape.
- Finish the RTS and the world before starting heroes and the RPG side.
- In combat a company hears only Withdraw and Rout. A right-click does not pull it out.
- What a region unlocks must be usable in its own battle, as the story's way to win, not only afterwards.
- Formation buttons show dots only; the name is in the tip. The title screen holds only what starts a game, the rest is in Settings.
- The map of the realm never shows a road or a town the story has not opened.
- Mines give goods, not supply. Supply in the field comes from outposts, which cost stone.
- Twelve companies a side at most, whatever is held. Ten was tried: two such armies by their own cities never beat each other. Settlers are a later reward, engineers come first.
- Crimson with a full army and gold to spare gathers at one town and storms another together. An assault under way does not turn back to defend.

## Sound

**It was mixed by measurement, not by ear.** Claude cannot hear. Each instrument was rendered alone and its loudness compared section by section, which showed
the lute lost under the strings and the drums nearly absent. Trust the player's ears over these numbers.

**Never assume 44,100 samples a second.** Many computers run at 48,000, and an echo made for the wrong rate stops all music with an error.

**A control inside a screen that is redrawn from text needs to be its own element.** The volume dials are `<volume-dials>`, so a redraw does not swap the
dial out from under the player's hand.

**Do slow preparation on the title screen, in slices.** The soldiers' sheet grew to 510 pictures with eight-way attacks, and the first battle took three times
as long to open on a slow computer until this was moved.

## Reviewing the screens

**How it is done.** `node scripts/review-shots.mjs shots/ux-review/itr-N` photographs 44 screens, then a fresh agent scores them with
`internal/skill/ux-review`. Reports are in `internal/ux-review`. Round 1 had 15 screens with a Major fault, round 2 had six, and round 3 had none and
nothing under 9.6. The shots in `itr-4` are from after round 3's last notes and were not scored again.

**Look at the whole set after every fix.** A longer sentence pushed one strip under the objectives, and a scroll bar's room made the date wrap. Tests found neither.

**What the rounds taught:**
- Name every thing that is missing, not the first one. "Needs a Forge" was false when a Shrine was needed too.
- Every page that covers the field stops the match: designer, menu and help alike.
- Goods that run short show their price in gold, not a debt in stone.
- Broken ring: click me. Whole ring: selected. Red broken ring: enemy.
- Land still to be won has a shield with crossed swords, so colour is not the only sign.
- A fixed background repeats. Its edges must meet, or the joins show on a wide panel.
- Georgia's numbers hang below the line, and 0 reads as o. `theme.css` takes its digits from Times New Roman.
- Headless Chrome hides scroll bars unless `--hide-scrollbars` is taken out of its default arguments.

**Bridges: two pieces that repeat, one per direction.** One side-on painting stretched over every crossing looked wrong, worst where a road runs
north–south over the water (marsh maps, such as Low Reeds). On 17 Dec 2026 Sol painted an east–west span and a north–south deck from one brief in
`shots/bridge-job`, keeping its first tries: 4 pictures, about 390,000 tokens, under 3% of the 5-hour limit. Its edges almost met; `scripts/scenery.mjs`
cross-fades the last stretch into the first so they repeat. `src/render/terrain.ts` lays them, repeats a thick crossing's cobbles row by row instead of
growing every stone, and opens or walls the joints where a north–south run meets a crossing.
A second job (`shots/bridge-job2`, 5 pictures) gave the crossings painted ends on land (end posts, a wing wall, cobbles breaking up on the road)
and repainted the north–south deck: its cobbles had been drawn a third smaller than the crossing's. Give the stone size as a count across the road,
and name the old picture's numbers. `scripts/scenery.mjs` cuts each family to one fixed box so their pieces line up; the deck's place on them is
kept in the painting's pixels in `terrain.ts`.
On a flat map a bridge's front face stands for the drop from deck to water, so none of it may hang over land: painted wing walls stepping into
the bank floated over the grass until they were cut off at the end posts. What grounds it: shade on the water under the deck, a close soft
shadow round its outline, the road bed widening into earth under its ends, and its cobbles feathered into that earth and kept off the water.

**Give every voice the mouth that was approved.** Harl's was moved to `src/sound/mouth.ts` first, checked sample for sample, and Astra built the other voices on
it. None had the static Harl started with. Three Astra jobs ran at once (speakers; soldiers; beasts and places), each with its own file and a shared meter,
and took about five minutes together. While Codex saves files the dev server reloads the page, so wait for it to finish before any browser check. Judge a
quiet loop by switching it off in the same view, not against another place on the map, which may have water of its own.

**Each kind of land has its own two pictures.** On 17 Dec 2026 three Sol jobs ran at once, one per kind (forest, highland, marsh), each painting one sheet of nine
(three trees, three rocks, three low things) in the valley sheet's layout, and one ground tile. `scripts/land.mjs` packs them, and `LOOKS` in
`src/render/terrain.ts` holds each kind's water, shore and hill colours. The map keeps its kind, so a loaded battle looks the same; without one it is a valley.
A painter may save a better second try after the first file appears: compare the files again once its session has ended.

**A related face needs the relative's picture.** King Rodric was painted with his son's portrait beside the brief (name `<who>-ref.png` in his line of
`prototype/art/heads/CHARACTERS.md`) and came out as his father at the first try. For a dead man, list what must not be there: skull, horns, rot, wounds.
