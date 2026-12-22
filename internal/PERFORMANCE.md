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
- Moving canvas reads about can change blending by one step in 255. `pixels.mjs` then reports a difference nobody can see; compare the pixels before worrying.

## Not covered
Safari, Firefox, phones, a real slow computer, a weak graphics chip.

The battlefield is drawn at the screen's own sharpness, up to two canvas pixels per CSS pixel (`sharpness` in `src/render/renderer.ts`). On 2026-12-21, on the development Mac with the frame limit off, a battle of 330 soldiers took 1.4 ms a frame at 2880x1800 (0.8 ms at half that sharpness) and 3.4 ms at 5120x2880 (1.1 ms). If a weak graphics chip struggles, lower that cap first.

## Measuring again
- `npx vite-node scripts/perf-sim.ts`: simulation times, and a fingerprint of each battle. A change made only for speed must keep the fingerprints.
- `node scripts/perf-frames.mjs 6`: frames, memory and loading. Add `profile` to see the costliest functions. Needs the dev server.
- `node scripts/pixels.mjs`: fingerprints of the painted ground, art and world map. Needs the dev server.
- `node scripts/closing.mjs`: leaving while a battle loads. Needs the dev server.
