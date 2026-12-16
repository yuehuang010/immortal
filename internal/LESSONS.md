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
`scripts/poses.mjs`, with the paintings in `art/poses`. Rebuilding gives the same first 30 poses, pixel for pixel.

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

**A new unit needs a walking sheet.** Six pictures: step, pass, opposite step, pass, falling, fallen. Add a line to `art/poses/walk/FIGURES.md`, run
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

## The one-page offline build

**Test the built file from disk with the network off.** The dev server hides this whole class of bug. The first one-page
build showed the title screen but no match could start. `scripts/offline.mjs` covers it.

**Fold the page together last.** Vite fills in placeholders in the script late in the build, so our plugin runs after that.

**Never put a long `data:` address into markup.** Each HUD icon links to the whole character sheet. `src/render/assets.ts`
unpacks the art once and hands out short `blob:` addresses.

**Art lives in `src/render/assets`, not `public`.** Vite only embeds files it can see being imported.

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
