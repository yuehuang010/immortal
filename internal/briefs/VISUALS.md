# Visuals brief (owner: Astra)

You own how the game looks. Claude owns the simulation, input, AI and HUD logic, and is writing
those **at the same time as you**, in this same folder.

Read first: `docs/DESIGN.md`, `src/render/contract.ts`, `src/sim/types.ts`, `src/sim/data.ts`, `src/sim/world.ts`.

## Files
- **Yours to create and edit:** everything in `src/render/` except `contract.ts`; `src/render/assets/`; `visual.html`.
- **Read-only:** everything else, including `contract.ts`, `src/sim/`, `package.json` and `index.html`.
  If the contract blocks you, work around it and say so in your final report.
- Do not install packages (`pixi.js` v8 is installed) and do not use git.

## Deliverables
1. `src/render/renderer.ts` exporting `createRenderer(): GameRenderer`, per the contract, on PixiJS v8 (WebGL).
2. `src/render/theme.css`: the HUD's whole look, for the DOM listed below.
3. Painted art in `src/render/assets/`, made with your image generation tool, and code to load it.
   Load by relative URL (`import.meta.env.BASE_URL`), since the build is served from a subpath.
4. `src/render/icons.ts` exporting `icon(name: string): string`, returning an inline `<svg>` or `<img>` HTML
   string for: gold stone wood iron mana, every `BuildingType`, every `SoldierType`, every `Formation`,
   and: march withdraw found upgrade settler company morale supply pause play fast menu close help.
   An unknown name returns a neutral placeholder, never throws.
5. `visual.html` + `src/render/visual.ts`: a standalone page that stages scenes with `createWorld` and
   `spawnCompany`, so you can check your work without the game. `?scene=battle|settlements|terrain|hud`.

## Art direction
Hand-painted fantasy seen from above at a slight 3/4 tilt, like an illustrated campaign map that came
alive. Warm late-afternoon light from the upper left. Muted natural terrain, so the armies, banners and
effects are the brightest things on screen. Readable first: at default zoom (34 px per tile) a player must
tell at a glance whose company it is, what its front line is, and whether it is winning. All original:
do not imitate any existing game's characters, logos or interface.

Faction colours: player 0 azure `#3f8fe0`, player 1 crimson `#d8433b`, neutral ochre `#b39a5b`.
Never rely on colour alone: give each faction a different banner shape or emblem as well.

## What must be drawn
- **Terrain** (7 types, 96x64 tiles): no visible grid or obvious repeats. Blend edges between types, with
  shorelines on water, animated water, individual trees in forest, relief on hills, real mountains, worn
  roads that connect smoothly, and fords that clearly look crossable. Soldiers must stay visible in forest.
- **Soldiers** (13 types): distinct silhouettes, about 0.9 tile tall (ogre 1.6, lancer 1.3), drawn upright,
  mirrored left/right by `facing`, y-sorted, with faction colour, shadow, and motion for idle, walk and
  attack (lunging and recoil on one sprite is fine for attacks; no bobbing while walking or idle). Use `attackTick` for swing timing.
- **Companies:** a banner at the anchor with faction emblem, plus small strength and morale bars. Make
  selected, hovered, routing (white flag) and unsupplied states clear. Show the march path when selected.
- **Settlements:** three levels that visibly grow, readable at 14 px per tile, owner's banners, damage and
  smoke by hp, name label, hp bar when hurt, walls when built, construction activity during upgrades.
- **Sites:** five kinds, owner flag, ring showing claim progress.
- **Supply:** a soft border in faction colour; stronger fill when `showSupply`.
- **Fog of war** for `view.viewer`: unexplored dark, explored dimmed, soft edges. Hide enemy and neutral
  companies on tiles not visible. Settlements and sites stay shown once explored.
- **Effects** from `world.events` in `onTick`: arrows, embers, hits, heals, deaths with briefly lingering
  bodies, rout, rally, capture, founding, upgrade, building done. Ignore events in tiles the viewer cannot see.
- **Minimap**, order markers, drag box, and placement ghost with its supply radius.

## HUD DOM (Claude creates it; you style it)
Full-window `#app` holds `#viewport` (the renderer's host) and `#hud` (pointer-events none, its panels auto).
- `.topbar` > `.res` (one per resource, `data-kind`; contains `.res-icon`, `.res-value`, `.res-rate` with `.neg`
  when negative) ; `.companies-count` ; `.clock` ; `.speed` > `button` (`.active`)
- `.panel` is the base for all panels; `.panel-title`, `.panel-sub`
- `.minimap` > `canvas`
- `.selection` (bottom centre): `.company-card` (`.selected`, `.routing`, `.fighting`) > `.portrait`,
  `.card-name`, `.bar.hp > i`, `.bar.morale > i` (width set inline), `.tags > .tag` (`.good`, `.bad`)
- `.commands` (bottom right) > `button.cmd` (`.active`, `:disabled`) > icon, `.cmd-label`, `.key`
- `.settlement-panel` > `.slots` > `.slot` (`.empty`, `.building` with `--p` 0..1), `.build-list` > `button.build`
  > icon, `.build-name`, `.build-blurb`, `.cost` ; `.queue` > `.job` (`--p`)
- `.designer` (centred modal in `.modal-back`): `.designer-row` > `button.pick` (`.active`, `:disabled`) ; `.summary`
- `.alerts` > `.alert` (`.good`, `.bad`) ; `.tooltip` ; `.banner-end` (`.win`, `.lose`) ; `.start-screen`
- Layout must work from 1180x700 up to 2560x1440, text at least 12 px, WCAG AA contrast, visible focus,
  and respect `prefers-reduced-motion`. Style plain `button`, `.btn`, `.btn.primary`.

## Quality bar and checks
- 60 fps at 1440x900 with 40 companies (about 280 soldiers). Bake terrain into chunks; do not redraw it per
  frame. Update fog at low resolution only when it changes. No per-frame allocation of textures.
- Total assets under 12 MB.
- `npx tsc --noEmit` has no errors in `src/render/`.
- Look at your own work: serve with `npx vite --port 5199`, take screenshots of each scene with the installed
  Playwright using `channel: 'chrome'`, view them, and improve what looks weak. Save finals in `shots/`.
  If the sandbox will not let you open a port or browser, say so plainly in your report.
- Finish with a short report: what is done, what is not, anything in the contract you had to work around.
