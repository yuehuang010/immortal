# Stand-ins and gaps

## Visual, for Astra
- **Battlefields** share one set of art, whatever the region's biome.
- **Walking, resting and falling** are painted from the side only. Fighting is painted from all sides.
- **Mounted captains** (all-rider companies) are drawn as one of their riders, in `src/render/renderer.ts`. Sol to paint.
- **Raided settlements** show a drawn badge and a tick at 80% on the strength bar, in `src/render/renderer.ts`.
- **Save list and game menu** use plain layout in `src/ui/saves.css` on top of the theme.

- **Level editor** is plain: `src/editor/editor.css` for the screen, and flat colours with shrunken game art for its map in `src/editor/board.ts`.
- **Objectives and the trigger list** in battle use plain layout in `src/ui/level.css`. King Rodric has no portrait yet. Scouts, sergeants and captains share one.
- **Locked buildings** are greyed with a line of text in a town's Build list. No lock picture. Style: `.build.unearned` in `src/render/muster.css`. Locked soldiers, and designs that use them, are left out altogether.

## Not visual
- **Levels.** Only the opening battle is made by hand. Every later region is a generated battlefield, to be replaced by the levels in `docs/STORY.md`.
- **Not built:** heroes and the Undead.
- Every battle has the same names for its settlements, whatever the region.
- No sound or music.
- The help text and menus are English only.
- Saved company designs stay in the browser; a save file does not carry them.

## Not tested
- Browsers other than Chrome, phones, and a real touchpad.
