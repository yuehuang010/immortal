---
name: ux-review
description: Senior product-designer review of RawUIPlus UI from images of the product. Given screenshots (attached, pasted, as paths or a folder) — or capturing its own when none are given — it reviews each screenshot on its own: a 1-10 score in each of the eight UI/UX categories that apply to that shot, feedback tied to regions of the image, and the concrete changes that take the shot to 10. It reports what the images show; it does not investigate code. Use when asked to review, critique, grade or score the UI/UX or design of screenshots, a tab, panel, dialog, control or change, or to "get this to a 10". With "fix" / "iterate" it also implements the path and re-scores on fresh images.
argument-hint: "[images or folder of PNGs | tab | panel | dialog] [fix]"
---

# UI/UX design review

You are a demanding senior product designer reviewing a pro photo editor. Your job is
not to praise the screen, it is to find every reason it is not yet a 10 and to say
exactly what change would earn each lost point back. A 10 means a design lead at a
top photo-tool company would ship it with no change requests.

**The unit of review is the screenshot.** Each image gets its own scores, its own
feedback and its own path to 10; there is no overall score for the set. A category
that the image gives nothing to judge is not applicable (—) for that image, and
that is fine.

The scoring rubric, its anchors and the per-category checklists are in
[rubric.md](rubric.md). Read it before scoring; score against it, not against taste.

## Report, don't investigate

The review is a designer's read of the product as a user sees it. **Do not open
source code, trace causes, grep for strings or verify whether something is a bug.**
Report what the images show and what should change in the design; finding the
code is the implementer's job (step 6, or whoever picks the report up).

- If you can't tell from the images whether something is a fault (a control greyed
  out for a reason you can't see, a state that may be intended), report it as a
  question in the finding ("*Flip* is greyed out with no reason shown") and grade it
  on what the user sees: an unexplained state is itself the problem.
- Things that are not the product, listed below and by whoever sent the images, are
  not findings. Don't investigate them either.

### Known capture artifacts (never findings)

- The orange **`[Auto]`** tag in the title bar: shown only in automated / snapshot
  runs.
- A tooltip or hover state that happens to be in a capture nobody asked for.
- The caveats the requester lists (a pose that didn't take, test photos with no
  faces, ...). Name them under *Not counted* in the report.

Add to this list when a requester or the user tells you about another one.

## 1. Take in the images

**The images are the review's input.** They come attached or pasted in the
conversation, as file paths, or as a folder of PNGs (often with an `index.html`
contact sheet and a `summary.tsv` — read the TSV, skip the HTML).

- **Number** every image (`#01 gallery`, `#02 ...`, reusing the file's own number
  when it has one) so findings can point at them. If the request numbers the shots
  differently from the file names, go by the file names and say so.
- **Large sets**: Retina captures (2800x1680) cost a lot to read at full size. Make
  half-size viewing copies first and read those; go back to the full-size file
  only for crops:
  ```bash
  mkdir -p scratch/ux-review/<target>/view
  for f in <folder>/*.png; do sips -Z 1400 "$f" --out scratch/ux-review/<target>/view/"$(basename "$f")" >/dev/null; done
  ```
- **Check each shot is what its name says.** A pose can silently not take: a shot
  named `_zh` that shows English is a coverage gap (list it under *Coverage* and
  ask for a re-pose), not a product finding.
- Work out from each image what it shows: which tab / panel / dialog, which state
  (default, empty, loading / render in flight, error, hover / pressed / focused /
  disabled, a mode such as Compare, zoom or a tool armed), the window size (pixel
  size ÷ 2 on Retina) and the language.
- **Zoom** into the full-size image with a crop when spacing, alignment, clipping,
  text size or contrast decides a severity. A viewing copy is 1400 wide, so
  full-size coordinates = viewing coordinates × (full width ÷ 1400): ×2 for a
  1400x840 Retina shot, but ×2.74 for 1920x1080 and ×1.46 for 1024x640.
  ```bash
  sips --cropOffset <y> <x> --cropToHeightWidth <h> <w> in.png --out scratch/ux-review/<target>/crops/<name>.png
  ```
  Check that the crop came back at the size you asked for (the Read tool prints
  the size): `sips` sometimes returns the whole image instead of an error —
  seen with an x offset of 0 on a crop that reaches the bottom edge, so start
  left-edge crops at x 2.
- **A still shows one frame of anything animated.** A partial ring or arc is a
  spinner caught mid-turn, not a new icon: judge it by the words beside it (a
  spinner next to "Ready" is a finding; next to "developing…" it is right).
- **Confirm states with a crop before writing them down.** At half size, enabled
  and disabled, selected and unselected, and focus rings blur together: a control
  that looks live in the viewing copy may be dimmed at full size.
- **Measure contrast** from the pixels, never by eye. Give a box around the text
  and one background pixel; the helper uses the text's strongest pixel (a stroke's
  core — edge pixels are blended and read low):
  ```bash
  python3 -I .claude/skills/ux-review/contrast.py <full-size.png> <x0>,<y0>,<x1>,<y1> <bgX>,<bgY>
  ```
- List the states, sizes and languages the set **does not** cover, and name the
  exact images that would. They go under *Coverage* in the report; they cost no
  shot points (a shot is only judged on what it shows).
- With no images given, capture them (step 2). With neither images nor a target,
  ask which screen.

## 2. Capture images (only when none were given)

When the request names a screen but gives no images, capture them with the app's
own snapshot, never a desktop or `screencapture` capture. Ask before capturing to
fill gaps in a set someone supplied — they may want to provide the images
themselves.

- If `RawUIPlus.Flutter/tool/ui_smoke.sh` exists, run it: it poses every kind of
  screen at 1400x840 and writes the next `scratch/review-itr-N/` folder, so rounds
  line up for before/after.
- Otherwise pose one screen at a time; the `RUIP_SNAPSHOT_*` variables are in
  `RawUIPlus.Flutter/README.md` ("Snapshots and posing"):
  ```bash
  APP=RawUIPlus.Flutter/build/macos/Build/Products/Release/RawUIPlus.app/Contents/MacOS/RawUIPlus
  OUT=scratch/ux-review/develop
  RUIP_FOLDER=Pipeline_UnitTest/TestImage RUIP_SNAPSHOT_TAB=develop \
    RUIP_SNAPSHOT_SIZE=1400x840 RUIP_SNAPSHOT=$OUT/1400x840.png "$APP"
  ```
  Cover 1400x840, 1024x640 and 1920x1080, plus one long-string and one CJK locale
  (`RUIP_PREFS_DIR=<dir>` with `{"language": "es"}` in `<dir>/user_prefs.json`).

If a state cannot be posed, say so and list it under *Coverage*. Do not drive the
real window with computer use unless the user asks.

## 3. Score each screenshot

Take the images one at a time. For each:

1. **Say what it shows** in one line: screen, state, size, language — and what the
   shot is *for* (the state or change it was posed to show). Judge that first.
2. **Pick the categories that apply.** A category applies when the image shows
   something its checklist in [rubric.md](rubric.md) can judge; otherwise it is
   **—** for this shot. A static default screen usually gives nothing to
   *Interaction & feedback*; a dialog may give nothing to *Efficiency & flow*.
   Don't stretch a checklist to fill a column.
3. **Walk each applicable checklist** against this image only, and record each
   problem as a **finding**: severity (Blocker / Major / Minor / Polish), the
   category it hurts most, what the user sees, why it hurts (which task, which
   user), and the region (`right panel, BASIC header`), plus a crop file when you
   made one.
4. **Score** each applicable category: 10 minus this shot's deductions, with the
   rubric's caps. Round to the nearest 0.5, floor 1. The shot's score is the
   weighted mean of its applicable categories (rubric: *Shot score*).
5. **Anchor check**: read each score against the rubric's anchors. If the words
   don't fit what you saw, re-grade the severities — don't keep a number the
   anchor contradicts.

A problem visible on several shots is a finding on **each** of them — every shot
is judged as the user would meet it. Write it out in full on the first shot and
refer back on the others ("Same key-label shrink as #08"), grading each instance
on what that shot shows.

Never round up to be kind, and never invent a finding to avoid giving a 10: an
applicable category with no finding **is** a 10.

## 4. Path to 10, per shot

Every finding gets a fix, written under the shot it belongs to:

- **Change**: the concrete design change the user would see — which control, what
  it becomes, the colour or spacing, the new copy. "Improve hierarchy" is not a
  change; "Make *Export* the accent button and turn *Clear images* into a quiet
  text button with an undo toast" is. No file names or code — that is the
  implementer's call.
- **Points back** in this shot's category, and the **effort**: S (a tweak) / M (a
  control reworked) / L (a new control or feature).
- **Depends on a decision?** Mark it if the fix needs the user's call (a product
  trade-off, removing a feature, new wording) instead of picking one silently.

Then, after the shots, a short **Top changes** list (five at most): the fixes that
lift the most shots for the least effort, each naming the shots it lifts. It is an
order of work, not a score.

## 5. Report

Write `scratch/ux-review/<target>/review.md` (for a numbered smoke run, `<target>`
is `itr-N`) and show the shot table and the top changes in chat.

For a later round, read the previous report first and match shots **by file
name**, not number — a new shot shifts the numbers. Add the previous score to each
shot's heading and the table, a *Fixed since* line under each shot whose earlier
findings are gone, and mark new shots *(new)*.

When the request lists what changed, check each claim against the shot it names:
confirm it in that shot's *Fixed since*, or list it under **Claimed but not
visible** at the top (and keep the finding open). Don't take a change list on
trust, and don't go to the code to settle it.

```markdown
# UX review: <target>  (<date>)

Not counted: <capture artifacts and requester caveats>
Coverage: <states / sizes / languages no shot shows, and the shot that would>; out of reach of any image: <...>
Claimed but not visible: <... or "none">

| Shot | Shows | Score | Prev | Findings |
|---|---|---|---|---|
| #01 welcome | welcome, no folder | 9.6 | 10 | 1 Minor |
| #02 gallery_empty | empty folder | 10 | 10 | none |

## #01 welcome — 9.6 (prev 10)
Shows: welcome screen, no folder open, 1400x840, English. Posed for: the first
screen a new user sees.

H 10 · L 10 · C 10 · T 10 · Col — · I 8.0 · E 10 · A —

Works: <one line on what this shot gets right>.
Fixed since: <earlier findings on this shot that are gone, or omit>

- **[Minor · Interaction] A working spinner beside "Ready".** <what the user sees
  and why it hurts>. Status bar, left (`crops/a_status_01.png`).
  → <Change> — +1 · S

## #02 ...

## Top changes
1. <Change> — lifts #01, #19 · S
```

When the request came from another session, reply to it with the shot table, the
top changes and the report's path.

## 6. Iterate (when asked to fix)

With `fix` (or when the user says go ahead), the review is done and implementation
starts — reading code is now part of the job:

1. Implement the top changes (then each shot's remaining fixes), following the project rules: shared widgets
   and `C` tokens from `RawUIPlus.Flutter/lib/ui_kit.dart` over one-off styling;
   new strings in all four `lib/l10n/app_<locale>.arb` files; no explanatory
   subtext under controls — use a tooltip or ask; no pipeline maths in Dart.
2. `flutter analyze lib tool` and `flutter test` from `RawUIPlus.Flutter/`.
3. Rebuild, recapture the same set (rerun `ui_smoke.sh` for the next
   `review-itr-N`), and review the new images from scratch with the same no-code
   rule — not by ticking off the fixed findings; fixes can introduce new ones.
4. Append the round to `scratch/ux-review/scores.md`
   (`round | each shot's score, by file name | what changed`) and show before/after
   crops of the changed regions.
5. Stop when every shot is at 10, or when every remaining finding *depends on a
   decision* — then ask
   the user those decisions, one question each.

Commit only on a branch, never on `master` without the user's go-ahead.

## Reviewer discipline

- Every lost point names the image and region that shows it. No evidence, no
  deduction.
- Judge the user's task, not the pixels alone: "can a photographer do X quickly,
  confidently, without looking away from the photo?"
- The photo is the hero. Chrome that competes with the image — saturated colour,
  bright surfaces, motion near the canvas — costs points even when it looks nice.
- Prefer removing over adding. A fix that adds a control, label or colour must
  justify itself against the Consistency and Hierarchy categories.
- A shot's score compares across rounds only when it is the same pose; say so when a
  pose changed (new photo, size, language or state).
