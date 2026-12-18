# Art and sound still to make

The user gave the go-ahead on 2026-12-15, for a mix: **Sol** (`gpt-6.2-sol`) paints figures and scenery, **Astra** (`gpt-6.3-astra`) makes art that is drawn in code,
such as the world map. Both at medium effort, one fresh session per job. Check the result and run `python3 internal/codex-usage.py` after each.
A job cut off by the limit still exits with code 0, so read the end of its log. Read `LESSONS.md` first.

**Light:** paint everything lit from the upper left, with no shadow on the ground. The game adds the rest (`src/render/light.ts`).

1. **A voice for King Rodric** (Astra), before he is given lines: until then he moves his mouth in silence. Add him to `src/sound/speakers.ts` beside the
   others, on the same mouth (`mouth.ts`), with a joke for clicking on him (`POKED` in `src/ui/talk.ts`). His face is done: any line whose speaker is
   "King Rodric" shows it. He is the prince's father and a king of the dead: low, slow and tired, not a monster.

2. **The Undead and the heroes** (Sol). The sixteen soldiers of the table in `docs/STORY.md`, the captain who leads them (`graveCaptain`), and three heroes:
   the prince, Harl and King Rodric. All twenty main sheets were painted on 17 Dec 2026 and lie in `prototype/art/poses/units/`. They are not packed into the
   game, which has no rules for them yet. **On hold: the user will review them after a playtest. Paint nothing more until then.** Waiting for that review:
   - **Repaint four** that show too little of their side's colour at game size: `zombie` (only his breeches, and his skin came out tan, not dead grey),
     `gravewarden` (nearly all dark iron), `harbinger` (mostly pale grey), `rodric` (cloak too faded).
     `node scripts/unit-job.mjs <name> --again "what was wrong"` overwrites the old sheet, so copy it first.
   - Smaller flaws, to keep unless the user minds: the `abomination` swaps the hand that holds his chain, and the `necromancer` his staff hand at rest.
   - **Then** walking and falling (`walk-job.mjs`) and the other sides (`ways-job.mjs`): about 60 pictures, two full 5-hour limits and some 30% of a week,
     at about 3% of the 5-hour limit for each picture. `boneArcher` and `blightbow` have the drawn bow first on their sheet, like the sentinel, so
     `walk-job.mjs` must take their second picture as it does for him.

Delete each job here, and its line in `PLACEHOLDERS.md`, when it is done.
