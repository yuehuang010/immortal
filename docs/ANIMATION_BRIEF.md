# Attack and idle animation (owner: Astra)

The player likes the look and asked for better animation: **attack and idle need work**. Today every unit is one still picture.
An attack is the same 0.4 s wiggle for a wolf, an archer and an ogre, the weapon never moves, and idle is a faint stretch.
See it: `shots/motion-attack-1-before.png`, `-2-before.png`, `shots/motion-idle-*-before.png` (time runs left to right).

## Goal
In a still strip of frames, anyone can tell which frame is the wind-up, the blow and the recovery, and which unit it is.
At rest, a company looks alive and relaxed; in a fight, it looks tense between blows.

## Timing (already done, use it)
`poseOf(world, company, soldier, alpha)` in `src/sim/pose.ts` returns `rest`, `guard`, `walk`, `windup {t}` or `strike {t}`.
`windup.t` reaches 1 exactly when the blow lands or the shot leaves; `strike.t` starts there. Durations already vary by unit.
A first blow may have no wind-up (the soldier has just arrived), so `strike` must also look right straight from `guard` or `walk`.
Events `hit`, `settlementHit` and `death` now carry `delay` in ticks (20 per second): the flight time of the arrow or ember that
caused them. Show the effect only after the delay. The sim removes a dead soldier at once, so for a delayed `death` draw the
victim standing until the missile arrives, then let it fall.

## Art
Paint real poses with the imagegen skill, using each unit's cell in `src/render/assets/host.webp` as the reference: same character,
costume, proportions, palette, light, right-facing view and clean transparency. Needed per combat unit: **wind-up** and **strike**
(contact or release). Add a **recover** or a second **idle** pose where it earns its place. The present picture stays as guard/rest.
- captain: sword overhead, sweeping cut. footman: short sword drawn back behind the shield, then a thrust or chop.
- spearman, militia: shaft pulled back, then a full-reach thrust. ironguard: braced, then a shield bash or heavy blow.
- lancer: horse gathers, lance lowered, then drives. wolf: crouch, then a leaping bite. brigand: axe raised, then chopped down.
- archer: the current picture is full draw, so it is the wind-up; needs a bow-lowered rest pose and a released pose.
- embermage: staff raised with the flame swelling, then thrust forward. mender: staff lifted, then light given; gentle, no violence.
- ogre: club far overhead, then slammed to the ground. The heaviest motion in the game.
- settler: never attacks; idle only.
The blue cloth must survive the recolouring in `heraldry()` for all three owners. Feet share one ground line and the body keeps
one scale across poses, so nothing hops or grows when the picture changes. Check this by overlaying poses.

## Motion
Combine the pictures with movement so it never reads as a slide show: ease into the wind-up, snap into the strike, settle slowly.
Lean, step and squash must pivot at the feet. Short weapon trail on melee blows, a string snap for archers, a flare for mages, dust
for the ogre. The struck soldier (`hit.soldierId`) flinches away briefly. Keep hit sparks smaller than now; the blow should sell it.
Idle at rest: slow breathing pivoted at the feet, with an occasional small gesture (look round, shift weight, ear or tail for the
wolf), timed per soldier id so a company never moves in unison. Guard: a lower, quicker, tenser sway. Cross-fades must not ghost.
Small improvement to walk is welcome if it comes cheaply, as it must blend with the new idle. It is not the focus.
Under reduced motion: show the poses, skip sway, lunges, trails and shakes.

## Limits
- Yours: `src/render/*` except `contract.ts`, and `src/render/assets`. Read-only: `src/sim`, `src/game`, `src/ui`, `scripts`.
  The designer and HUD use `host.webp` by cell position, so leave that file's layout alone and put new poses in new files.
- Judge everything at zoom 34, the normal view, as well as 56. Muddled detail at 34 is a failure.
- 355 soldiers must stay at 60 fps: keep sprites batched, no per-frame allocation or filters per soldier. New art under 3 MB total.
- No new packages, no git.

## Checks
`touch shots/request`, wait until `shots/ready` is newer, read `shots/log.txt`, then look at:
`shots/motion-attack-1.png`, `-2`, `motion-idle-1`, `-2`, `motion-walk-1`, `-2` (0.1 s per column, idle 0.5 s), the same attack
strips at normal zoom as `motion-attack-1-z34.png`, `-2-z34`, and `scene-battle.png`, plus frame rates for a big battle in the log.
Iterate until every unit meets the goal. Then `npx tsc --noEmit` must pass. Finish with a short report, including anything weak.

## Where this stands
All 42 poses are on the sheet and in use. The paintings are in `prototype/art/poses`; `scripts/poses.mjs` builds the sheet.
What is still borrowed or missing is listed in `internal/PLACEHOLDERS.md`. Film it before changing anything.
