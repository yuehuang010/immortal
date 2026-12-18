# Muster table brief (owner: Astra)

The company designer is now a drag-and-drop **muster table**: units on the left, a battle formation in the middle,
the company's record on the right. The interaction is built and tested. It needs your look. It should feel like a
commander arranging painted figures on a campaign table, and be the screen players most enjoy opening.

Open the game and press **B**. Working screenshots: `shots/muster-*.png`.

## Yours
- `src/render/muster.css` (a plain working layout; rewrite it freely), the rest of `src/render/` except `contract.ts`,
  and `src/render/assets/`.
- `src/ui/designer.ts`: **only the HTML strings in `html()`**. Add wrappers, classes and decoration as you need. Keep every
  `data-*` and aria attribute, `.muster`, `.muster-units`, `.muster-info`, `.muster-field`, `.unit-card`, `.drag-ghost`,
  the post positions' meaning, and all logic. Each `data-post` and `.unit-card` must stay a `<button>`.
- Everything else is read-only. No new packages. No git.

## What it must do visually
- **The field** is the hero. Paint a patch of this game's own ground seen from above, like a map or sand table laid into the
  table top, calm enough that the figures stand out. Enemy side at the top, home side at the bottom: show the direction without
  relying on the small "Enemy" label alone. Figures stand *on* it, with bases and shadows, not inside square boxes.
- **4 : 1 : 1 must be obvious at a glance.** The four front posts read as **one linked rank** (a shared base, banner or
  bracket). The captain stands at the centre. The two support posts read as two separate, individual places.
- **States** (classes exist): `.post.empty`, `.post.next` (a clicked support unit goes here), `.post.open` (accepts what is being
  dragged), `.post.over` (will land here; the preview figure is already drawn), `.post.shut` (does not accept it),
  `.muster-field.live` (a drag is in progress). `.drag-ghost` (`.front` has four figures, `.support` one, `.ok` = over a valid
  place) should feel lifted off the table: four lancers currently make a wide overlapping smear, so make a compact squad of four
  that does not hide the posts under it.
- **Unit cards** should look like something you want to pick up: large clear figure, name, what it beats, price in a consistent
  place. `.used` = in this company, `.locked` = its building is not built yet (still draggable, so do not make it look disabled:
  add a small lock or seal), `.lifted` = being dragged. All seven must fit without scrolling.
- **The record** on the right: text is currently dark on dark and unreadable. Put it on parchment. Ratings need room for their
  labels, with clear `.up` and `.down` while previewing. The cost is prominent. `.muster-go` is the one primary action. `.armed`
  is the delete button waiting for its second click.
- **Company tabs** (`.roster`, up to 10, names up to 18 characters) like regimental pennants. Scrolling sideways is fine;
  wrapping the header is not.
- A little life is welcome: figures settling when placed, posts glowing softly. Markup is rebuilt when state changes, so do not
  rely on long transitions on rebuilt elements, and avoid entrance animations that would replay on every rebuild. Respect
  `prefers-reduced-motion`.

## Checks
- `touch shots/request`, then wait for `shots/ready` to be newer (about a minute). It refreshes `shots/muster-*.png` (plain,
  mid-drag for front and support, empty post, delete confirmation, 1180x700 and 2560x1440) and writes results to
  `shots/log.txt`. Every line must say `PASS`. Iterate until it looks as good as the title screen.
- No scrolling in either side column at 1180x700. Body text at least 12 px, WCAG AA against the real texture, visible focus.
- `npx tsc --noEmit` and `npx vitest run` pass. Assets under 12 MB in total.
- Finish with a short report: what changed and anything you could not do.
