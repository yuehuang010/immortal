# Performance review, 2026-12-15

Measured on an Apple M5 Pro in Chrome at 1440 x 900. "Slowed" means Chrome's 6 times CPU slowdown, standing in for a modest laptop. It does not slow the graphics chip.

## Results
| What | Before | After |
|---|---|---|
| Longest freeze when a battle starts, slowed | 2,209 ms | about 200 ms |
| Battle start in total, slowed: first / later ones | 2.4 s / not measured | 2.2 s / 1.2 s |
| Choosing a region on the world map, slowed | freezes about 0.2 s | no freeze |
| First opening of the world map, slowed | freezes about 0.5 s | the same, once per visit |
| Simulation, AI against AI | about 0.1 ms of a 50 ms tick | unchanged |
| Simulation, 80 companies in one fight | 0.28 ms per tick | unchanged |
| Frames, 30 companies against 30, slowed | 120 a second, 1 in 100 over 9 ms | the same |
| Memory over 40 battles | not measured | level |
| A save | 117 KB, 0.4 ms | unchanged |

The largest AI match had 34 companies in all, so 60 to 80 is well past normal play.

With eight-way attacks and sound, the same day: frames are unchanged at 120 a second. The first battle, opened at once, takes 1.2 s, or 6 s slowed. After a few
seconds on the title screen it takes 0.4 s, or 1.6 s slowed, because the soldiers are recoloured and lit there.

## What was changed
- The ground and the side colours are painted in short slices (`breathe` in `src/render/art.ts`). Recoloured sheets are kept between battles, which holds about 90 MB that used to be freed on the title screen and world map.
- The world map keeps its fog and land, and repaints only the chosen region.
- Nothing autosaves while a battle is being prepared. Leaving at that moment used to store the campaign without its battle.

## Lessons
- Measure first. The simulation looked like the place to start, and needed nothing.
- Work split into slices lets events in between. Look for anything that assumed it ran in one go: autosave did.
- Playwright's own clicks keep the clicked elements alive, which looks like a leak. Click from inside the page when counting.
- The number of soldiers hardly mattered; passes over the whole screen did. Switch parts off one at a time to find them, since a profile of the script cannot see the graphics chip.
- Moving canvas reads about can change blending by one step in 255. `pixels.mjs` then reports a difference nobody can see; compare the pixels before worrying.

## Not covered
Safari, Firefox, phones, a real slow computer, a weak graphics chip.

The battlefield is drawn at the screen's own sharpness, up to two canvas pixels per CSS pixel (`sharpness` in `src/render/renderer.ts`). If a weak graphics chip struggles, lower that cap first.

## Drawing and energy, 2026-12-21
The aim: able to draw 1,000 frames a second on the development Mac (Apple M5 Pro), but never more than 120 in play, and light on the battery.

Frames a second with no limit, 1728 x 1117 Retina, the whole screen:

| Scene | Before | After |
|---|---|---|
| Opening | 537 | 1,117 |
| Whole map | 608 | 1,107 |
| 10 companies against 10 | 518 | 1,076 |
| 30 against 30, 455 soldiers | 522 | 1,050 |

In play, 30 against 30, the same window:

| Pace | Graphics chip busy | Processor, all of Chrome |
|---|---|---|
| 120 a second, before | 40 to 50% | 28 to 53% of one core |
| 120 a second, after | 25 to 26% | 40% |
| 60 a second, after | 14% | 23% |
| 30 a second, after | 8% | 17% |

Processor shares at a held pace swing up to threefold between runs of the same code, because macOS moves light work between fast and slow cores. Compare them only in
pairs run one after the other; there old and new are about level. The graphics share is steady.

- On a Retina screen the canvas is no longer antialiased (`antialias` in `renderer.ts`). That alone was about 40% of a frame. Ordinary screens keep it. It is chosen when a battle starts, so one begun on a Retina screen and moved to an ordinary one has rougher edges until the next.
- Shadows no longer use a filter (`GROUND` in `renderer.ts`). The filter split the frame in two, and on Retina it also lost shadows.
- Company bars, supply signs and selection rings are ready-made pieces, not shapes worked out anew each frame. Ground under solid fog is not drawn.
- `src/game/pace.ts` holds the game to 120 a second. It drops to 30 after a second without mouse or keys on the title screen, when paused, after the end, and while another window is in front.

## Measuring again
- `npx vite-node scripts/perf-sim.ts`: simulation times, and a fingerprint of each battle. A change made only for speed must keep the fingerprints.
- `node scripts/perf-frames.mjs 6`: frames, memory and loading. Add `profile` to see the costliest functions. Needs the dev server.
- `node scripts/perf-fps.mjs`: frames a second with no limit. `energy 120 60 thirty` gives processor and graphics use at those paces, in a real window. Needs the dev server.
- `node scripts/pixels.mjs`: fingerprints of the painted ground, art and world map. Needs the dev server.
- `node scripts/closing.mjs`: leaving while a battle loads. Needs the dev server.
