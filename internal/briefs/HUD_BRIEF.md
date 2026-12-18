# HUD restyle brief (owner: Astra)

The painted world and the title screen are excellent. Keep them. The in-game HUD lets them down:
flat slate rectangles with hairline gold borders, a system sans-serif and bright blue "active" states
read as a web dashboard laid over a fantasy painting. **Make the HUD feel like it was crafted inside
this world**, by the same artist who painted the title screen.

## Direction
- **Materials, not rectangles.** Paint real textures and frame pieces with your image tool: carved dark oak,
  aged parchment, hammered bronze, worn leather, stitched cloth, wax seals. Build panels from them with
  `border-image` / nine-slice pieces, so corners have ornament and edges do not stretch or blur.
- Give each area its own object, in one shared family. Suggestions, use your judgement:
  top bar = a carved beam or standard with resources as inlaid tokens; settlement panel = a town ledger on
  parchment with a heraldic header; selection = company cards like painted regimental plaques with a faction
  ribbon; commands = embossed bronze or leather buttons that visibly press; minimap = a framed cartographer's
  map; alerts = small scrolls or ribbons; designer = a muster roll on a war table; victory and defeat =
  a grand banner, and a torn one.
- **Type:** a characterful display face for titles and names, and a readable old-style serif for body. Use fonts
  already on Windows/macOS with fallbacks, or a font whose licence permits bundling (put the licence file next
  to it). Numbers must stay tabular and clear.
- **Colour:** warm bronze, oak, parchment and candlelight, with azure only as the player's heraldry. Replace the
  flat blue active state with something physical: gilded, lit or pressed in.
- **Icons:** one family. Currently painted tokens and flat line icons are mixed, and unit/building icons show a
  boxy backdrop. Command, formation and speed icons should look engraved or embossed. `hold` is a new icon name.
- Ornament belongs on frames. Where text sits, keep the surface calm. Restraint beats clutter: the battlefield
  is the star, and the HUD should cover no more of it than it does today.

## Files for this task
- Yours: everything in `src/render/` except `contract.ts`, `src/render/assets/`, `visual.html`, **and now also
  `src/ui/hud.ts`, for markup only**. You may restructure its HTML strings and add wrappers, classes and
  decorative elements. Keep every `data-act`, `data-live`, `data-field`, `data-tip`, `data-zone`, `data-kind`,
  aria attribute, and all logic and wording. Nobody else will edit it while you work.
- `src/main.ts` markup is read-only; style its start screen through CSS so it matches the new family.
- Everything else is read-only. No new packages. No git.

## Fix these too (seen in real play)
1. **Supply border looks like a river** (`shots/play-midgame.png`, `shots/scene-settlements.png`): a wide, soft, watery
   blue band. Make it unmistakably a border: thin, crisp, e.g. a stitched or dashed heraldic line with a faint inner
   glow, smooth rather than wobbly, and different per faction. Still subtle until `showSupply`.
2. **Lancers have a pale rectangle behind them** (`shots/scene-battle.png`, and the Outriders/Lancer icon): bad cutout.
   Check every sprite and icon for leftover backdrops.
3. Company names are cut short in the selection cards ("Hollow Foot..."). Let them fit or wrap.
4. In combat, a town's label, its militia banner and the event labels ("Lost", "Routing") pile up. Offset or fade them.
5. The march path is a hard thin line. Make it feel drawn on a campaign map, without hiding units.
6. The settlement panel's last button overlapped the list when it scrolled. The panel now has `.tabs` > `.tab`
   (`.active`) for Build and Muster: style them, and keep the panel within 1180x700.

## Checks
- **You cannot open Chrome, but a helper outside your sandbox can.** Run `touch shots/request`, then wait until
  `shots/ready` is newer than your request (about a minute). It refreshes every `shots/*.png` from the real game and
  writes results to `shots/log.txt`, including functional checks, fps and console errors. Use it after each major
  change, look at the images, and keep improving until the HUD would sit comfortably beside the title painting.
- Every `PASS` in `shots/log.txt` must still pass. Fps near 60. Assets under 12 MB in total.
- Body text at least 12 px, WCAG AA contrast against the real texture behind it, visible focus, disabled states
  obvious, `prefers-reduced-motion` respected. Works from 1180x700 to 2560x1440.
- `npx tsc --noEmit` and `npx vitest run` pass.
- End with a short report: what changed, what you could not do, any font or asset licences.
