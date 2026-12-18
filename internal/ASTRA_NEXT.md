# Art and sound still to make

The user gave the go-ahead on 2026-12-15, for a mix: **Sol** (`gpt-6.2-sol`) paints figures and scenery, **Astra** (`gpt-6.3-astra`) makes art that is drawn in code,
such as the world map. Both at medium effort, one fresh session per job. Check the result and run `python3 internal/codex-usage.py` after each.
A job cut off by the limit still exits with code 0, so read the end of its log. Read `LESSONS.md` first.

**Light:** paint everything lit from the upper left, with no shadow on the ground. The game adds the rest (`src/render/light.ts`).

1. **Raided settlements.** Replace the drawn badge by the strength bar (search `s.raided` in `src/render/renderer.ts`). It means: supply is cut until 80% repaired.
   It is the opposite of the green plus on supplied companies. Keep the tick at 80%.
2. **A talking portrait of King Rodric**, once he has lines (`prototype/art/heads/`, `scripts/head-job.mjs`), and a picture for locked soldiers and buildings.
3. The save list and game menu (`src/ui/saves.css`), and battlefield art that differs by biome.
4. **A mounted captain** (Sol). A company whose soldiers all ride (Lancers or Knights) has a captain on horseback too: see `rideAs` in
   `src/sim/data.ts`. Paint him like the captain, on a horse the size of the Lancer's, with the same poses as the riders in
   `prototype/art/poses/units/knight.png`. Until then the renderer draws him as one of his riders (search `rideAs` in `src/render/renderer.ts`).

Delete each job here, and its line in `PLACEHOLDERS.md`, when it is done.
