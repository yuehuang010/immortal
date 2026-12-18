# UX review rubric

Sections: Scoring (caps, Shot score, Anchors); Categories and weights; 1 Visual hierarchy & content focus;
2 Layout & spacing; 3 Consistency with the design system; 4 Typography & copy;
5 Colour & contrast; 6 Interaction & feedback; 7 Efficiency & flow;
8 Accessibility & resilience.

## Scoring

Scores are per screenshot. In each shot, each **applicable** category starts at 10
and loses points per finding in that shot. A category is applicable when the shot
shows something its checklist below can judge; otherwise it is **—** (not
applicable) for that shot and neither earns nor loses anything. Within an
applicable category, a checklist item the shot doesn't show is simply skipped.

| Severity | Deduction | Meaning |
|---|---|---|
| **Blocker** | −3 | A user cannot finish the task, loses work, or is misled about the photo (wrong colour shown, edit silently not applied). |
| **Major** | −2 | The task is finished, but slowly, with an error, a wrong guess, or a visible break (clipped text, overlap, misaligned column). |
| **Minor** | −1 | Noticeable friction or inconsistency a careful user sees every session. |
| **Polish** | −0.5 | Only a designer would notice — off-grid by a few px, a hover state missing on a rarely used control. |

Minor and Polish deductions together take at most **−4** from a category, so a
category with only small problems never drops below 6 (the anchor for "works, but
sent back with a list"). Blocker and Major deductions are not capped: a busy
screen should not sink through volume alone, but a real break always counts.

Caps (apply the lowest that holds):

- Any **Blocker** in the category: score at most **4**.
- Two or more **Major**: at most **6**.

Round to the nearest 0.5, floor 1. One problem is one finding, in the category it
hurts most — do not deduct for it twice within a shot. A problem visible on
several shots is a finding on each of them, graded on what each shows.

States, sizes or languages that no shot shows don't cost any shot points: the
report lists them under *Coverage* with the shot that would show them. Checks no
screenshot can ever show (screen-reader labels, state surviving a relaunch) are
*out of reach of any image*; states the requester can't capture for a reason
outside the product (e.g. no test photos with people, for privacy) go under *Not
counted*.

Grade severity by what the user sees, not by what it might cost to fix. Capture
artifacts and caveats the requester listed are not findings (see SKILL.md).

### Shot score

A shot's score is the weighted mean of its applicable categories, with the
weights below renormalised over them, to one decimal:

    shot = Σ(score × weight) / Σ(weight)   over applicable categories only

A shot is 10 only when every applicable category is 10; a mean that rounds to 10.0
with any finding left is written 9.9. There is no score for the whole set.

The severity caps carry up to the shot: with a **Blocker** the shot is at most
**4**, with a **Major** at most **8**. A mean over several untouched categories
otherwise hides a real break (a misleading canvas once averaged to 9.6, which
reads as "ship it").

In the per-shot score line, categories are abbreviated **H** hierarchy, **L**
layout, **C** consistency, **T** typography & copy, **Col** colour & contrast,
**I** interaction & feedback, **E** efficiency & flow, **A** accessibility &
resilience.

### Anchors

| Score | Reads as |
|---|---|
| 10 | Ship it. No change request from a demanding design lead on what this shot shows. |
| 8–9 | Solid, professional; a few minor or polish items. |
| 6–7 | Works, but a reviewer would send it back with a list. |
| 4–5 | Real usability problems; a user stumbles or is slowed every time. |
| 1–3 | Broken or misleading for the task it exists for. |

## Categories and weights

| # | Category | Weight |
|---|---|---|
| 1 | Visual hierarchy & content focus | 15 |
| 2 | Layout & spacing | 10 |
| 3 | Consistency with the design system | 15 |
| 4 | Typography & copy | 10 |
| 5 | Colour & contrast | 10 |
| 6 | Interaction & feedback | 15 |
| 7 | Efficiency & flow | 10 |
| 8 | Accessibility & resilience | 15 |

The weights apply within a shot (see *Shot score*). Each category below says when
it typically applies.

## 1. Visual hierarchy & content focus

*Applies to* any full screen or dialog.

The photo is the hero; the eye lands on what matters next.

- [ ] The photo (or gallery grid) is the largest, highest-contrast element; chrome
      recedes into the neutral greys of `C`.
- [ ] One primary action per surface, visibly primary (accent fill); secondary
      actions are quieter, destructive ones are not next to the primary.
- [ ] Grouping reads at a glance: related controls sit together under one header,
      unrelated ones are separated by space or a divider, not both.
- [ ] Progressive disclosure: advanced or rarely used controls are collapsed
      (`FluentExpander`) rather than always on screen.
- [ ] Nothing near the canvas animates or flashes unless it reports state the user
      needs right now.

**10 looks like**: a first-time user can say in three seconds what the screen is
for and where to start, and the photo still dominates.

## 2. Layout & spacing

*Applies to* every shot.

- [ ] Paddings and gaps come from a small consistent set (the kit's values), not
      one-off numbers; edges align on shared columns.
- [ ] Labels, sliders and value fields line up vertically down a panel.
- [ ] Nothing clips, overlaps or wraps badly at 1024x640, 1400x840 or 1920x1080.
- [ ] Extra space goes to the photo when the window grows; panels keep a sensible
      width (splitters respected, min / max widths).
- [ ] Scrolling regions are obvious and only one axis scrolls at a time.

**10 looks like**: overlaying a grid on each image shows every edge on it, at
every size.

## 3. Consistency with the design system

*Applies when* the shot shows controls, colours or wording that other shots in
the set (or earlier rounds) also show — compare against those.

- [ ] Surfaces, text and borders use the same few greys and the one accent seen
      across the other screens; an off-palette colour is a finding.
- [ ] A kind of control (button, dropdown, toggle, checkbox, segmented control,
      slider, text box, section header) looks and behaves the same on every
      screen; no Material default styling (ripples, purple, rounded pills)
      showing through.
- [ ] Section headers, value readouts and button casing follow one pattern
      app-wide.
- [ ] The same action looks and is named the same everywhere (Reset, Apply,
      Cancel, icons, their order in dialogs).
- [ ] Slider behaviour matches the rest of the app: double-click to reset, the value
      field, the gradient track where the property has a colour meaning.
- [ ] Icons are one family, one weight, one size per context.

**10 looks like**: someone who knows the rest of the app could not tell this
screen was built by a different person.

## 4. Typography & copy

*Applies when* the shot has text beyond the bare tab names.

- [ ] A small set of sizes and weights, used by role (header, label, value,
      caption); body text never below the kit's smallest size.
- [ ] Labels are short, specific, photographer's language ("Highlights", not
      "Upper tone zone gain"); verbs on buttons.
- [ ] No explanatory subtext under controls — that belongs in a tooltip
      (`InfoIcon`) or is a sign the control needs a better name.
- [ ] Numbers show units and sensible precision (EV to 2 decimals, K for
      temperature, % where it is a percentage); they do not jitter in width.
- [ ] Error and empty-state copy says what happened and what to do next.
- [ ] In a non-English image no string is left in English (except pipeline text:
      camera, lens, error codes).

**10 looks like**: every label could be read aloud to a photographer without
explanation, in all four languages.

## 5. Colour & contrast

*Applies when* there is text, a state colour or the accent to measure — nearly
every shot.

- [ ] Text meets WCAG AA on its surface: 4.5:1 for body, 3:1 for large text and
      for control boundaries and focus indicators. Measure with `contrast.py` on
      the full-size image.
- [ ] Disabled is distinguishable from enabled without being invisible.
- [ ] Colour is never the only signal (clipping warnings, labels, states also
      differ in shape, icon or text).
- [ ] The UI around the photo is neutral grey so it does not bias colour judgement;
      saturated colour is reserved for the accent and for meaning (danger, warning,
      clipping, colour labels).
- [ ] The accent follows the Accent colour preference everywhere it appears.

**10 looks like**: the image converted to grayscale still reads correctly, and every text pair
passes AA.

## 6. Interaction & feedback

*Applies when* the shot shows a state or a result: hover, focus, pressed,
disabled, an open menu, a tool armed, progress, a render in flight, an error.
A plain default screen is usually —.

- [ ] Every interactive element has hover, pressed, focused and disabled states,
      and the right cursor (hand, resize, crosshair for pickers).
- [ ] The result of an action is visible within 100 ms; a render in flight shows
      progress or keeps the previous frame rather than blanking.
- [ ] Long work (analysis, export, AI) shows progress and can be cancelled.
- [ ] Destructive actions confirm or can be undone, and say which.
- [ ] Errors appear where the user is looking, in words, with a way out.
- [ ] Drag targets (splitters, crop handles, curve points) are generous and show
      that they can be dragged.

**10 looks like**: the user never wonders "did that work?" or "is it still
working?".

## 7. Efficiency & flow

*Applies when* the shot shows a step of a task: a dialog, a menu, an empty or
error state (is there a next step?), a mode and its exit, shortcut hints.

- [ ] The common task takes the fewest steps; count clicks for the top one or two
      tasks of the screen and compare with how a pro editor (Lightroom, Capture
      One) does it.
- [ ] Keyboard shortcuts exist for frequent actions and are discoverable (tooltip
      or menu shows them).
- [ ] Defaults are what most users want; state the user set survives a tab switch
      where they would expect it to (relaunch is out of reach of any image).
- [ ] Undo / redo is available for the screen's edits, and the history list (when
      captured) has readable step names.
- [ ] No dead ends: every dialog and mode has an obvious exit (Esc, Cancel, ×).

**10 looks like**: a pro could do the screen's main task fast without the mouse
leaving the panel they are working in.

## 8. Accessibility & resilience

*Applies when* the shot shows focus, small targets, Spanish or CJK text, a
non-default window size or text scale, or an empty / error / loading state.

- [ ] Full keyboard reachability: Tab order follows reading order, focus is
      visible, Enter / Space / Esc do what they should.
- [ ] Icon-only controls show a tooltip in a hover image. Screen-reader labels
      are out of reach of any image: list them, don't read code for them.
- [ ] Hit targets at least 24x24 logical px (32+ for frequent ones), measured as
      the visible control in the image (pixels ÷ 2 on Retina).
- [ ] Long strings (Spanish) and CJK text fit without clipping or overflow.
- [ ] Empty, loading, error and huge-data states are designed, not accidental
      (an empty folder, a missing file, 3000 photos, a failed render).
- [ ] Works at 1024x640 and with the OS text scale raised.

**10 looks like**: the screen holds up in Spanish at 1024x640 with only the
keyboard, and its empty and error states look deliberate.
