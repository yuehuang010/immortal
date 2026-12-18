# Art and sound still to make

The user gave the go-ahead on 2026-12-15, for a mix: **Sol** (`gpt-6.2-sol`) paints figures and scenery, **Astra** (`gpt-6.3-astra`) makes art that is drawn in code,
such as the world map. Both at medium effort, one fresh session per job. Check the result and run `python3 internal/codex-usage.py` after each.
A job cut off by the limit still exits with code 0, so read the end of its log. Read `LESSONS.md` first.

**Light:** paint everything lit from the upper left, with no shadow on the ground. The game adds the rest (`src/render/light.ts`).

1. **A voice for King Rodric** (Astra), before he is given lines: until then he moves his mouth in silence. Add him to `src/sound/speakers.ts` beside the
   others, on the same mouth (`mouth.ts`), with a joke for clicking on him (`POKED` in `src/ui/talk.ts`). His face is done: any line whose speaker is
   "King Rodric" shows it. He is the prince's father and a king of the dead: low, slow and tired, not a monster.

Delete each job here, and its line in `PLACEHOLDERS.md`, when it is done.
