# Stand-ins and gaps

## Visual, for Astra
- **Walking, resting and falling** are painted from the side only. Fighting is painted from all sides.

- **Level editor** is plain: `src/editor/editor.css` for the screen, and flat colours with shrunken game art for its map in `src/editor/board.ts`.
- **Objectives and the trigger list** in battle use plain layout in `src/ui/level.css`. King Rodric has a face but no lines and no voice yet. Scouts, sergeants and captains share one.
- **The level editor's map** shows the valley's trees and rocks on every kind of land. The battle itself shows the right ones.

## Not visual
- **Levels.** Only the opening battle is made by hand. Every later region is a generated battlefield, to be replaced by the levels in `docs/STORY.md`.
- **Building upgrades** cannot be set on a town in the level editor, and do not show on the map.
- **Not built:** heroes and the Undead.
- Every battle has the same names for its settlements, whatever the region.
- The help text and menus are English only.
- Saved company designs stay in the browser; a save file does not carry them.

## Not tested
- Browsers other than Chrome, phones, and a real touchpad.
