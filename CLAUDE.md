# Immortal

A browser RTS in TypeScript, Vite and PixiJS. It must build to a single page that runs offline, with save and load.

- `src/sim`: the rules, deterministic and free of the DOM. `src/render`: PixiJS drawing. `src/ui`, `src/game`: page and input.
- `squeeze/`: makes the built page small. The dev server shows the full paintings, so judge art quality in `dist/immortal.html`.
- `docs/DESIGN.md` says what the game does; keep it current with the rules. `internal/` holds how it is built: lessons, placeholders, art jobs, briefs, sound,
  and the state of ongoing work, such as [balance](internal/BALANCE.md). Read what is there before changing that part; keep plans and states out of this file.
- The wiki (`units.html`) reads only `src/wiki/facts.json`, which `npm test` regenerates from the game. Never type a rule's number into it.

## Checks

- `npx tsc --noEmit` and `npm test`. Test what the change touches; browser scripts in `scripts/*.mjs` need the dev server on :5180.

## Who does what

- Codex paints figures (Sol) and draws art and makes sound in code (Astra). Jobs go in `internal/ASTRA_NEXT.md`.
- `prototype/` is local only and git-ignored. `prototype/art/` holds the full-size painted originals (about 200 MB);
  only the small copies in `src/render/assets/` are committed. Keep it backed up apart from the repository.
- Other sessions work in this folder at the same time. Leave their files and hunks alone, and the story thread's:
  `docs/STORY.md`, `src/world/story.ts`, `src/world/realm.ts`, `src/world/levels/`.

## Git

- One linear history on `main`: every commit has a single parent. No branches, no merge commits; rebase instead.
- Commit only when asked, and only your own changes: stage hunks, not whole files, when another session has edited the same file.
