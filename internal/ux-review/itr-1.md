# UX review: itr-1  (2026-12-15)

> **Checked against the game afterwards, by the implementor.** The scores below are the reviewer's and were not changed.
> - **Not a fault: two companies sharing one footman picture** (#17, #18, #26, #30, #34). The fights were staged by copying a company without changing its
>   design. In play each card shows its own front line. The unnamed bars on the cards are still a fair point. `scripts/review-shots.mjs` is corrected.
> - **Less severe: Disband where Rout appears** (#15, #16). Disband already needs a second click within two seconds. The shared place is real.
> - **Less severe: aiming a march** (#16). The pointer turns into a crosshair, which a still does not show. There is still no hint on screen.
> - **A wording fault: the end banners** (#22, #23). *New map* does go to the title screen. Its name does not say so.
> - Demolish, Abandon outpost and giving up a battle also need a second click.
> - On the world map, S saves at once and WASD does not move the map, so the slip the reviewer feared can happen.

Immortal, a fantasy real-time strategy game. 34 screenshots, first round, so there are no earlier scores.
Viewing copies and crops are in `shots/ux-review/itr-1-work/`; paths such as `crops/...` and `view/...` below start there. Sizes are in logical px (file pixels ÷ 2).

Not counted: black unexplored land and dimmed land out of sight (fog of war); fights staged beside the town at 0:05, with names that may repeat; made-up portraits and place names; everything the owner has already decided (dots-only formation buttons, bare title screen, hidden lands on the map, hidden locked units in the map's designer, two orders only in combat, a pause pop-up, no warning for leaving supply, the small talking head, the floating map panel and corner menu bar). Shot 14 is missing on purpose.

Coverage, not shown by any image:
- A story page over the world map (the pose did not take).
- Pointer, hover, tooltip, pressed and keyboard-focus states: a hover on a formation button, on a goods icon, and Tab focus on the title screen and in the game menu.
- The question, if any, after *Disband*, *Delete*, *Abandon outpost* and *Leave to the title screen*.
- The title screen with a save to continue; *Load a save* and the game menu with many full slots; a failed save or load.
- A company that is out of supply, below strength, routing, or at low morale; many companies selected (6 or more).
- The end of a campaign battle (won and lost); the single-match end screens are covered.
- A village and a City panel; a full building queue; an enemy town selected; the settlers' placing state; an outpost in a forbidden place.
- Chinese at 1024x640; Chinese help, designer, game menu and settings.
- Help and game menu at 1024x640.

Out of reach of any image: screen-reader names, sound, speed of response, how the map moves, whether settings survive a restart.
Claimed but not visible: none (no change list was given).

No finding is a Blocker. The score line uses H hierarchy, L layout, C consistency, T typography and copy, Col colour and contrast, I interaction, E efficiency, A accessibility; "-" means not applicable. A shot with a Major finding scores 8 at most.

| Shot | Shows | Score | Prev | Findings |
|---|---|---|---|---|
| #01 title | title, first visit | 9.7 | - | 1 Minor, 1 Polish |
| #02 title_help | title, How to play open | 8.0 | - | 1 Major, 2 Minor, 1 Polish |
| #03 settings | settings | 9.6 | - | 2 Minor, 1 Polish |
| #04 load_empty | load a save, empty | 9.6 | - | 2 Minor, 1 Polish |
| #05 first_battle_talk | first battle, speaker | 9.5 | - | 3 Minor, 2 Polish |
| #06 first_battle | first battle, idle | 9.5 | - | 2 Minor, 2 Polish |
| #07 map_open_realm | map, open realm | 9.8 | - | 3 Polish |
| #08 map_own_realm | map, own realm | 9.4 | - | 2 Minor, 2 Polish |
| #09 map_menu | map, game menu | 8.0 | - | 1 Major, 3 Minor, 1 Polish |
| #10 map_designer | designer from the map | 9.4 | - | 3 Minor, 2 Polish |
| #11 battle_start | match, first moments | 9.6 | - | 2 Minor, 2 Polish |
| #12 town_panel | town, Build tab | 8.9 | - | 5 Minor, 2 Polish |
| #13 town_muster | town, Muster tab | 9.3 | - | 3 Minor, 3 Polish |
| #15 company_idle | one company, at rest | 8.0 | - | 1 Major, 2 Minor, 2 Polish |
| #16 march_aim | March pressed | 8.0 | - | 2 Major, 2 Minor, 2 Polish |
| #17 fight | fight, two companies | 8.0 | - | 1 Major, 4 Minor, 1 Polish |
| #18 paused | fight, paused | 8.0 | - | 2 Major, 4 Minor, 1 Polish |
| #19 battle_menu | battle, game menu | 8.0 | - | 1 Major, 3 Minor, 2 Polish |
| #20 help | help in battle | 8.0 | - | 1 Major, 3 Minor, 1 Polish |
| #21 designer | designer in battle | 9.2 | - | 5 Minor, 1 Polish |
| #22 victory | victory | 8.0 | - | 1 Major, 1 Minor |
| #23 defeat | defeat | 8.0 | - | 1 Major, 2 Minor |
| #24 outpost_place | placing an outpost | 8.0 | - | 1 Major, 5 Minor |
| #25 outpost_panel | outpost selected | 9.4 | - | 3 Minor, 1 Polish |
| #26 fight_1024x640 | fight, small window | 8.0 | - | 1 Major, 4 Minor |
| #27 town_muster_1024x640 | mustering, small window | 8.0 | - | 1 Major, 3 Minor, 1 Polish |
| #28 designer_1024x640 | designer, small window | 9.2 | - | 6 Minor, 1 Polish |
| #29 map_1024x640 | map, small window | 9.8 | - | 3 Polish |
| #30 fight_1920x1080 | fight, large window | 8.0 | - | 1 Major, 4 Minor |
| #31 map_1920x1080 | map, large window | 9.6 | - | 2 Minor, 2 Polish |
| #32 title_zh | title, Chinese | 9.8 | - | 1 Minor |
| #33 map_zh | map, Chinese | 9.8 | - | 3 Polish |
| #34 fight_zh | fight, Chinese | 8.0 | - | 1 Major, 5 Minor |
| #35 town_muster_zh | mustering, Chinese | 9.6 | - | 2 Minor, 3 Polish |

## #01 title - 9.7
Shows: title screen, first visit, 1400x840, English. Posed for: the first screen a new player sees.

H 10 · L 10 · C 9.0 · T 9.5 · Col 10 · I - · E - · A -

Works: one gold button, a strong picture, clear text; the way in takes a second to find.

- **[Minor · Consistency] The same setting has two names and two looks.** Here it is *Opponent* with round radio buttons. In the game menu (#09, #19) it is *Difficulty* with three box buttons. A player who wants to change it later looks for a word that is not there. (`crops/01_panel.png`)
  → Call it *Difficulty* in both places and use the three box buttons of the game menu here too. +1 · S
- **[Polish · Typography & copy] The motto breaks in the wrong place.** It reads "Command companies. Hold / the land that feeds them." The second sentence is cut after one word. (`crops/01_panel.png`)
  → Break the line after "companies." so each sentence has its own line. +0.5 · S

## #02 title_help - 8.0
Shows: the title screen with *How to play* opened, 1400x840, English. Posed for: reading the help before playing.

H 10 · L 8.0 · C 9.0 · T 9.5 · Col 10 · I 9.0 · E - · A -

Works: the bold first words make the list easy to scan.

- **[Major · Layout] The panel grows past the window and the help is cut off.** The last line seen is "Grow". The bottom of the frame is gone and there is no scroll bar or arrow, so nothing shows that more follows. (`crops/02_bottom.png`)
  → Keep the panel inside the window, let only the help text scroll inside it, and fade the last line to show there is more. +2 · M
- **[Minor · Interaction] Opening the help moves everything.** *New campaign* jumps up by 129 px compared with #01, and the *How to play* toggle moves away from the pointer. (`crops/02_bottom.png`)
  → Open the help as its own page in the panel with a *Back* button, as Settings does. +1 · M
- **[Minor · Consistency] The same setting has two names and two looks.** Same as #01. (`crops/01_panel.png`)
  → Same change as #01. +1 · S
- **[Polish · Typography & copy] The motto breaks in the wrong place.** Same as #01. (`crops/01_panel.png`)
  → Same change as #01. +0.5 · S

## #03 settings - 9.6
Shows: Settings from the title screen, 1400x840, English. Posed for: the new sound dials.

H 10 · L 9.0 · C 9.0 · T 10 · Col 10 · I - · E - · A 9.5

Works: short groups with clear headings; the chosen language is plain to see.

- **[Minor · Layout] The two sound dials have different lengths.** "Sound effects" wraps to two lines and pushes its dial 18 px to the right, so 60 and 80 cannot be compared by eye. Both rows also stop at x 405, while the rows below run to 495. (`crops/03_sound.png`)
  → Give both labels one fixed column wide enough for "Sound effects" on one line, start both dials at the same x, and end the numbers at the panel's right edge. +1 · S
- **[Minor · Consistency] Two controls look borrowed.** The dials lie in pale grey-brown boxes found nowhere else on dark wood, and the map number has the browser's own white up/down arrows. (`crops/03_sound.png`)
  → Let the dial lie straight on the wood with no box; hide the browser arrows or draw gilt ones. +1 · S
- **[Polish · Accessibility] The number arrows are tiny.** The white pair is about 11 x 18 px, under the 24 px floor. (`crops/03_sound.png`)
  → Remove them (typing works) or make two 24 px buttons. +0.5 · S

## #04 load_empty - 9.6
Shows: *Load a save* with no saves, 1400x840, English. Posed for: the empty state.

H 10 · L 9.5 · C 8.0 · T 10 · Col 10 · I - · E 10 · A 10

Works: it says plainly that nothing is saved and offers the other way in.

- **[Minor · Consistency] *Load from a file* uses the March arrow.** The same flying arrow means *March* on the world map and in the orders panel. *Save to a file* beside it has a chest, so the pair does not read as a pair. (`crops/04_panel.png`)
  → Give it an open chest (or the chest with an arrow out of it) and keep the arrow for March only. +1 · S
- **[Minor · Consistency] *Back* changes its look between two screens in a row.** In Settings (#03) it is as wide as the panel and centred; here it is a small button at the left. The panel also goes from 430 to 640 px wide, so the button is not where it was. (`crops/04_panel.png`)
  → Use one *Back* button, same size and place, on every title page; keep the panel 430 px wide while the list is empty. +1 · S
- **[Polish · Layout] Three alignments in one small panel.** The title and *Back* are at the left, the message and the file button are centred, and the space below them is blank. (`crops/04_panel.png`)
  → Start all four on the left edge. +0.5 · S

## #05 first_battle_talk - 9.5
Shows: the first campaign battle with a speaker in the corner, 1400x840, English. Posed for: the speaker.

H 9.5 · L 9.5 · C 9.0 · T 9.0 · Col 10 · I 10 · E 10 · A 9.0

Works: the portrait is lovely, the line is short, and the panel leaves the road ahead free.

- **[Minor · Accessibility] The button that moves the talk on is small.** It is about 65 x 20 px, under the 24 px floor, and it is used at every line. (`crops/05_enter.png`)
  → Make it at least 32 px high, and let a click anywhere on the speaker panel do the same. +1 · S
- **[Minor · Consistency] The talk button borrows the game-speed sign.** The double arrow means 2x and 4x speed in the bar above. "Enter" names a key, not what happens. (`crops/05_enter.png`)
  → Write *Next* with the key *Enter* beside it in small letters, like *Resume Space*; no double arrow. +1 · S
- **[Minor · Typography & copy] The first order is written for a mouse only.** It says "right-click the road ahead". A touchpad player may not know how; the help page does say "two-finger click". (`crops/05_objectives.png`)
  → Write "right-click (two-finger click) the road ahead", or show only the wording that fits the last device used. +1 · S
- **[Polish · Layout] A lone divider stands at the left end of the top bar.** With no goods to show, the line that should part them from the clock is left over, with blank wood on its left. (`crops/05_bar.png`)
  → Hide the line when there is nothing before it, and centre the clock and buttons. +0.5 · S
- **[Polish · Hierarchy] The company's shield covers its own captain.** The shield and the green plus are drawn over the middle of the company, on top of the captain and one footman. (`crops/06_units.png`)
  → Raise the shield and bars above the soldiers' heads, as the town's shield is. +0.5 · S

## #06 first_battle - 9.5
Shows: the first battle after the talk, nothing selected, 1400x840, English. Posed for: what a new player does first.

H 9.5 · L 9.5 · C 10 · T 9.0 · Col 10 · I - · E 9.0 · A -

Works: very little on screen, and the two steps are in plain words.

- **[Minor · Efficiency] Nothing on the field points at "your company".** The order says to click it, but the company is a small group near the town with no mark. A new player must guess that the shield is the thing to click. (`crops/06_units.png`)
  → Until the first step is done, let a gold ring pulse around the company; then let one pulse on the road. +1 · S
- **[Minor · Typography & copy] The first order is written for a mouse only.** Same as #05. (`crops/05_objectives.png`)
  → Same change as #05. +1 · S
- **[Polish · Layout] A lone divider stands at the left end of the top bar.** Same as #05. (`crops/05_bar.png`)
  → Same change as #05. +0.5 · S
- **[Polish · Hierarchy] The company's shield covers its own captain.** Same as #05. (`crops/06_units.png`)
  → Same change as #05. +0.5 · S

## #07 map_open_realm - 9.8
Shows: world map with a realm that can be marched on, 1400x840, English. Posed for: deciding where to go next.

H 10 · L 10 · C 9.5 · T 9.5 · Col 10 · I - · E 9.5 · A -

Works: the chosen realm glows, the panel says why to go and what is won, and *March* is the one gold button.

- **[Polish · Typography & copy] One word is left alone on a second line.** The *Ground* label takes a column of its own, so the sentence beside it wraps for its last word. (`crops/07_panel.png`)
  → Put the sentence under the label at full width, or shorten it. +0.5 · S
- **[Polish · Consistency] Free villages fly a small blue flag.** Blue means "yours" everywhere else on the map, but the picture of an unclaimed village has a blue pennant on its roof, beside its brown banner. (`crops/07_pennant.png`)
  → Paint the pennant out of the picture, or tint it to match the owner. +0.5 · S
- **[Polish · Efficiency] *S* saves here, but in battle *S* moves the map.** The help page teaches WASD for moving. A player who tries it on the world map would save instead of moving south. Bottom right bar, *Save*. (`crops/07_panel.png`)
  → Use Ctrl+S / Cmd+S here as in battle, and show that on the button. +0.5 · S

## #08 map_own_realm - 9.4
Shows: world map with a realm already won, 1400x840, English. Posed for: the panel of an owned realm.

H 10 · L 10 · C 7.5 · T 10 · Col 10 · I - · E 9.5 · A -

Works: *Yours* in blue matches the banner and border, and no button is offered where there is nothing to do.

- **[Minor · Consistency] *Unlocks* becomes *Reward* after the win.** The same cards sit under *Unlocks* in #07 and under *Reward* here. *Reward* also reads as if something is still to be collected. (`crops/08_panel.png`)
  → Use *Unlocked* here, to pair with *Unlocks*. +1 · S
- **[Minor · Consistency] The *Market* picture is the picture of a whole town.** It looks the same as Westhold on this map and Aldermoor in battle (#12). The quarry, sawmill and walls have pictures of their own. (`crops/08_panel.png`)
  → Paint a market: stalls, awnings, a well. +1 · M
- **[Polish · Consistency] Free villages fly a small blue flag.** Same as #07. (`crops/08_flags.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Efficiency] *S* saves here, but in battle *S* moves the map.** Same as #07. Bottom right bar, *Save*. (`crops/08_panel.png`)
  → Same change as #07. +0.5 · S

## #09 map_menu - 8.0
Shows: the game menu over the world map, 1400x840, English. Posed for: saving, loading and the sound dials.

H 10 · L 9.5 · C 8.0 · T 10 · Col 8.0 · I 9.0 · E 10 · A -

Works: the autosave row is rich and useful, and the gold button is the safe way back.

- **[Major · Colour & contrast] Empty save slots are so faded that they look switched off.** "Empty" is 2.8:1 and the slot name 3.6:1 against its row, both under the 4.5:1 needed. The *Save* buttons are washed out too, yet saving into an empty slot is the main thing to do here. (`crops/09_slots.png`)
  → Draw empty rows at full strength: dark brown text, the normal dark *Save* button. Let only the word "Empty" be in italics. +2 · S
- **[Minor · Consistency] *Load from a file* uses the March arrow.** Same as #04. (`crops/09_slots.png`)
  → Same change as #04. +1 · S
- **[Minor · Consistency] The same setting has two names and two looks.** *Difficulty* with box buttons here, *Opponent* with radio buttons on the title screen (#01). (`crops/09_lower.png`)
  → One name, *Difficulty*, and one look, the box buttons. +1 · S
- **[Minor · Interaction] *Leave to the title screen* does not say if the game is kept.** It stands beside the main button with the same size, and the player cannot tell whether leaving loses progress. (`crops/09_lower.png`)
  → Name it "Save and leave" if that is what it does; otherwise ask first and say what is lost. +1 · S
- **[Polish · Layout] The settings rows do not line up with each other.** The difficulty buttons are taller than the language buttons and their words nearly touch the sides; the numbers 60 and 80 touch their boxes; the language row has no label. (`crops/09_lower.png`)
  → Use one button size, leave 8 px before each number, and give every row a label in the same left column. +0.5 · S

## #10 map_designer - 9.4
Shows: the company designer opened from the world map, 1400x840, English. Posed for: the designer early in the campaign, with one unit known.

H 10 · L 9.5 · C 9.0 · T 9.0 · Col 10 · I 9.5 · E - · A 9.0

Works: the field with the enemy at the top explains the formation without words, and "Saved" answers the main worry.

- **[Minor · Consistency] One screen has four names.** The button says *Companies*, the town panel says *Design companies*, the title says *Muster table*, the help page says *designer*. *Muster* is also the name of the town tab that buys companies. (`crops/21_header.png`)
  → Use *Design companies* for the buttons, the title and the help page. +1 · S
- **[Minor · Typography & copy] "four alike, or one in support" is hard to follow.** It tries to say where a unit may stand, but reads like a riddle. "one per post" is not much clearer. (`crops/21_units.png`)
  → Write "fills all four front places" and "fills one support place". +1 · S
- **[Minor · Accessibility] The unit list is one card and a tall blank board.** There is no sign that more units will come, so the screen looks broken or unfinished. (`view/10_map_designer.png`)
  → Under the last card, add one quiet line: "More units join as you win realms." +1 · S
- **[Polish · Layout] The hint box runs into the two labels above it.** There is about 1 px between the box and the *Support* plates, and the edges do not match. (`crops/10_support.png`)
  → Put the hint 12 px lower, or show it in the empty middle of the field. +0.5 · S
- **[Polish · Interaction] *Delete* is greyed with no reason shown.** It is probably because this is the only company, but the player has to guess. (`crops/10_right.png`)
  → Add a tooltip: "You need at least one company." +0.5 · S

## #11 battle_start - 9.6
Shows: a single match in its first second, nothing selected, 1400x840, English. Posed for: the opening view.

H 9.5 · L 9.5 · C 10 · T 10 · Col 10 · I 9.0 · E 9.0 · A -

Works: the town and company stand out, the bar is compact, and the land fills the view.

- **[Minor · Efficiency] Nothing says what to do or how to win.** The campaign battle has an Objectives panel; a single match has none. The goal ("taking every Crimson settlement") is only near the end of the help page. (`crops/11_bar.png`)
  → Show the same Objectives panel with one line, "Take every Crimson settlement", and let it be closed. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** A new player sees a debt from the first second and cannot tell if it matters. The green "+0" of iron and mana also looks like a gain. (`crops/11_bar.png`)
  → Show a small warning mark on a good that is at 0 and falling, with a tooltip that says what is lost; draw "+0" in plain cream. +1 · S
- **[Polish · Layout] A site is cut in half by the top bar at the opening view.** The sawmill at the top edge sits under the bar, so the nearest useful place is easy to miss. (`crops/11_site.png`)
  → Start the view about 60 px further north so the whole site is clear of the bar. +0.5 · S
- **[Polish · Hierarchy] The company's shield covers its own captain.** Same as #05. (`crops/16_field.png`)
  → Same change as #05. +0.5 · S

## #12 town_panel - 8.9
Shows: the home town selected, Build tab, 1400x840, English. Posed for: choosing what to build.

H 9.0 · L 9.5 · C 9.0 · T 9.0 · Col 10 · I 7.5 · E - · A -

Works: every building shows a picture, what it gives and its price on one steady grid.

- **[Minor · Hierarchy] A costly action and the chosen tab look the same.** *Grow to City* and the chosen tab have the same gold fill (fill against fill 1.03:1) and the same height, one above the other. The eye reads two main buttons, or two chosen tabs. (`crops/12_panel.png`)
  → Keep gold for *Grow to City*; show the chosen tab as parchment that joins the list below it, with a gold top edge. +1 · M
- **[Minor · Typography & copy] Only gold has a unit of time.** "+35 gold per minute" but "+4 stone", "+4 wood". The player cannot tell whether 4 is paid once or keeps coming. (`crops/12_panel.png`)
  → Write "+4 stone per minute" (or the right period) on every line. +1 · S
- **[Minor · Interaction] *Grow to City* does not say what it brings.** It costs 450 of the 451 gold in hand and is the loudest button, but shows only the price. (`crops/12_panel.png`)
  → Add a tooltip with the gains: more plots, more companies, wider supply, whichever are true. +1 · S
- **[Minor · Consistency] The *Market* picture is the town itself.** The same town picture stands on the map to the left. (`crops/12_panel.png`)
  → Paint a market of its own. +1 · M
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Interaction] The building plots do not explain themselves.** The dashed squares with a plus look like buttons, but the list below also builds. The filled one has a picture and no name. (`crops/12_panel.png`)
  → Show the building's name in a tooltip, and let a plus square open the Build tab and flash the list; otherwise drop the plus and write "1 of 4 built". +0.5 · S
- **[Polish · Layout] A site is cut in half by the top bar at the opening view.** Same as #11. (`crops/11_site.png`)
  → Same change as #11. +0.5 · S

## #13 town_muster - 9.3
Shows: the home town, Muster tab, 1400x840, English. Posed for: buying a company.

H 9.0 · L 9.5 · C 10 · T 9.0 · Col 10 · I 8.5 · E 9.5 · A -

Works: locked companies are grey, italic and say what they need; the text still measures 6:1.

- **[Minor · Hierarchy] A costly action and the chosen tab look the same.** Same as #12. Here the chosen tab is *Muster*. (`crops/12_panel.png`)
  → Same change as #12. +1 · M
- **[Minor · Typography & copy] The soldiers are listed like code.** "4 Footman + Archer, Archer" has a wrong plural and repeats a word. (`crops/13_rows.png`)
  → Write "4 Footmen, 2 Archers". +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Efficiency] Locked companies no longer say who is in them.** The line that lists the soldiers is replaced by "Needs a Forge". *Ironclad* and *Emberguard* then have the same picture and the same line, and the player cannot tell which to aim for. (`crops/13_rows.png`)
  → Keep the soldiers on the line and put the need at the right, under the price. +0.5 · S
- **[Polish · Interaction] The building plots do not explain themselves.** Same as #12. (`crops/12_panel.png`)
  → Same change as #12. +0.5 · S
- **[Polish · Layout] A site is cut in half by the top bar at the opening view.** Same as #11. (`crops/11_site.png`)
  → Same change as #11. +0.5 · S

## #15 company_idle - 8.0
Shows: one company selected at rest, 1400x840, English. Posed for: the card and the orders panel.

H 9.5 · L 9.5 · C 10 · T 10 · Col 9.0 · I 7.0 · E 10 · A -

Works: orders have icon, word and key; rings show exactly who is selected.

- **[Major · Interaction] *Disband* sits in the place *Rout* takes in battle, and looks like any other order.** At rest the fourth button is *Disband* (#15); in a fight the same spot is *Rout* (#17). A click aimed at *Rout* as a fight ends can land on *Disband* and lose the company. No image shows if it asks first. (`crops/16_orders.png`)
  → Keep the fourth place for *Rout* only, greyed at rest. Move *Disband* out of the orders to a small button on the company's card, and ask before it acts. +2 · M
- **[Minor · Colour & contrast] Two bars have no name.** The green and blue bars (health and, it seems, morale) differ only in colour and order. Nothing on the card says which one makes a company run. (`crops/15_cards.png`)
  → Put a small heart before the green bar and a small flag before the blue one, on the card only. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Layout] A site is cut in half by the top bar at the opening view.** Same as #11. (`crops/11_site.png`)
  → Same change as #11. +0.5 · S
- **[Polish · Hierarchy] The company's shield covers its own captain.** Same as #05. (`crops/16_field.png`)
  → Same change as #05. +0.5 · S

## #16 march_aim - 8.0
Shows: March pressed, waiting for a place to be clicked, 1400x840, English. Posed for: the aiming state.

H 9.5 · L 9.5 · C 10 · T 10 · Col 9.0 · I 5.0 · E 10 · A -

Works: the pressed button is clear once you look at it.

- **[Major · Interaction] Almost nothing says the game is waiting for a click.** Compared with #15, the only change is that one button in the far corner is gold, and the chosen formation right under it is gold too. There is no hint, no mark on the field, and no word on how to stop. (The pointer is not in the capture; if it changes shape, this is less severe.) (`crops/16_orders.png`)
  → Show a slim strip under the top bar, "Choose where to march" with *Esc* to cancel, and draw a dashed line from the company to the pointer with a flag at its end. #24 already does this well for outposts. +2 · M
- **[Major · Interaction] *Disband* sits in the place *Rout* takes in battle, and looks like any other order.** Same as #15. (`crops/16_orders.png`)
  → Keep the fourth place for *Rout* only, greyed at rest. Move *Disband* out of the orders to a small button on the company's card, and ask before it acts. +2 · M
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/15_cards.png`)
  → Same change as #15. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Layout] A site is cut in half by the top bar at the opening view.** Same as #11. (`crops/11_site.png`)
  → Same change as #11. +0.5 · S
- **[Polish · Hierarchy] The company's shield covers its own captain.** Same as #05. (`crops/16_field.png`)
  → Same change as #05. +0.5 · S

## #17 fight - 8.0
Shows: two companies selected, one of them fighting, 1400x840, English. Posed for: reading a fight.

H 9.0 · L 10 · C 8.0 · T 10 · Col 8.5 · I 8.0 · E 10 · A -

Works: the two sides are easy to tell by colour and by shield shape; the fighting card glows.

- **[Major · Consistency] Both cards show the same footman, though one company rides horses.** *Ashen Levy* and *Silver Lances* have the same picture, yet riders wear the selection rings on the field. In a fight the picture is the fastest way to tell two companies apart, and here it says they are equal. *Engineers* (#24) do get their own picture. If the staged setup caused this, please pose it again. (`crops/17_cards.png`)
  → Show the unit that fills the front line: a lancer for *Silver Lances*. +2 · S
- **[Minor · Hierarchy] Company shields stay behind while the soldiers fight further on.** The blue shields stand on open grass or at the rear, while their riders are 60 to 200 px away in the melee. The red shields sit on top of the thickest part of the fight or on the rocks. It is hard to see whose men are winning. (`crops/17_fight.png`)
  → Keep each shield above the middle of its living front line, raised clear of the heads, and let it slide there as the line moves. +1 · M
- **[Minor · Interaction] Orders look fully live when only one of the two companies can obey.** *Silver Lances* is fighting and can only withdraw or rout, but *March*, *Hold* and the formations look the same as at rest. The player may think both will march. (`crops/17_orders.png`)
  → When only part of the selection can obey, show a small count such as "1 of 2" in the corner of those buttons. +1 · M
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/17_cards.png`)
  → Same change as #15. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Colour & contrast] Rings under enemies are nearly the same colour as rings under your own men.** Yours are pale yellow (#FCEA97), theirs off-white (#E4D5C8). In the melee they run together, and nothing says what the white ones mean. (`crops/17_fight.png`)
  → Make the ring under an enemy being attacked red and broken, so shape differs as well as colour. +0.5 · S

## #18 paused - 8.0
Shows: the same fight, paused, 1400x840, English. Posed for: the pause box.

H 9.0 · L 8.0 · C 8.0 · T 10 · Col 8.5 · I 8.0 · E 10 · A -

Works: the pause is clear in two places and *Space* is shown on the button.

- **[Major · Layout] The pause box covers the field it invites you to command.** It is 335 x 147 px in the upper middle of the map. Here it hides the road by the town and two of your soldiers who were in sight in #17. (`crops/18_pause.png`)
  → Keep the pop-up, but make it a slim strip fixed under the top bar: "Paused" and a gold *Resume* button with *Space*. Drop the sentence. It would be about 44 px high. +2 · S
- **[Major · Consistency] Both cards show the same footman, though one company rides horses.** Same as #17. (`crops/17_cards.png`)
  → Show the unit that fills the front line: a lancer for *Silver Lances*. +2 · S
- **[Minor · Hierarchy] Company shields stay behind while the soldiers fight further on.** Same as #17. (`crops/17_fight.png`)
  → Same change as #17. +1 · M
- **[Minor · Interaction] Orders look fully live when only one of the two companies can obey.** Same as #17. (`crops/18_orders.png`)
  → Same change as #17. +1 · M
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/17_cards.png`)
  → Same change as #15. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Colour & contrast] Rings under enemies are nearly the same colour as rings under your own men.** Same as #17. (`crops/17_fight.png`)
  → Same change as #17. +0.5 · S

## #19 battle_menu - 8.0
Shows: the game menu in battle, 1400x840, English. Posed for: the new sound dials in battle.

H 10 · L 9.5 · C 8.0 · T 9.5 · Col 8.0 · I 9.0 · E 10 · A -

Works: same menu as on the map, and the gold button says *Back to the field*.

- **[Major · Colour & contrast] Empty save slots are so faded that they look switched off.** Same as #09. Measured here too: 2.8:1. (`crops/19_rows.png`)
  → Draw empty rows at full strength: dark brown text, the normal dark *Save* button. Let only the word "Empty" be in italics. +2 · S
- **[Minor · Consistency] *Load from a file* uses the March arrow.** Same as #04. (`crops/09_slots.png`)
  → Same change as #04. +1 · S
- **[Minor · Consistency] The same setting has two names and two looks.** *Difficulty* here, *Opponent* on the title screen (#01). (`crops/09_lower.png`)
  → One name and one look. +1 · S
- **[Minor · Interaction] *Leave to the title screen* does not say if the game is kept.** Same as #09. (`crops/09_lower.png`)
  → Same change as #09. +1 · S
- **[Polish · Layout] The settings rows do not line up with each other.** Same as #09. (`crops/09_lower.png`)
  → Same change as #09. +0.5 · S
- **[Polish · Typography & copy] The time in the autosave row reads like letters.** The old-style zeros in "0:00" look like the letter o. The clock in the top bar uses full-height numbers. (`crops/19_rows.png`)
  → Use the top bar's number style for times and counts. +0.5 · S

## #20 help - 8.0
Shows: *How to play* opened in battle, 1400x840, English. Posed for: finding an answer mid-fight.

H 9.0 · L 7.5 · C 10 · T 9.0 · Col 10 · I 10 · E 9.0 · A -

Works: red lead words, good line length, strong contrast.

- **[Major · Layout] The page is cut off through its own buttons.** Three buttons under "Two-finger or wheel scrolling" show only their top edge. No scroll bar is seen, and no button to close the page is in view (*Esc* may work, but nothing says so). (`crops/20_bottom.png`)
  → Keep the title and a *Back to the field* button fixed, scroll only the text between them, and fade its lower edge. +2 · M
- **[Minor · Hierarchy] Sixteen points of equal weight.** Moving, fighting, supply, saving and keys are one long list. A player in a fight cannot find one answer fast. (`view/20_help.png`)
  → Split it into four short groups with headings: Orders, Fighting, Towns and supply, Keys. +1 · M
- **[Minor · Typography & copy] The keys are one long sentence.** Fourteen keys run together with commas; finding one means reading them all. (`crops/20_bottom.png`)
  → Set them as a two-column table, key on the left and action on the right. +1 · S
- **[Minor · Efficiency] A setting is hidden at the end of the help.** The choice of what scrolling does is a setting, but the game menu (#19) does not have it. (`crops/20_bottom.png`)
  → Move it to the game menu and to Settings. +1 · S
- **[Polish · Layout] The page cuts across the top bar.** Its upper edge runs through the middle of the goods and speed buttons. (`crops/20_top.png`)
  → Start it below the bar, as the game menu does. +0.5 · S

## #21 designer - 9.2
Shows: the company designer opened in battle, 1400x840, English. Posed for: building a company from all units.

H 9.0 · L 9.5 · C 9.0 · T 8.0 · Col 10 · I 9.0 · E 10 · A -

Works: cards, field and summary read left to right, and *Muster at Aldermoor* saves a trip back to the town.

- **[Minor · Hierarchy] The second column of units is not explained.** *Vanguard*, *Halberdier*, *Sentinel* and the rest show only a name and a price. Nothing says they are stronger forms of the unit on the left, or what the extra gold buys. (`crops/21_units.png`)
  → Put a small arrow between the two cards of a row, and head the column *Veterans* (or the right word). +1 · M
- **[Minor · Consistency] One screen has four names.** Same as #10. (`crops/21_header.png`)
  → Same change as #10. +1 · S
- **[Minor · Typography & copy] "four alike, or one in support" is hard to follow.** Same as #10. (`crops/21_units.png`)
  → Same change as #10. +1 · S
- **[Minor · Typography & copy] *Vanguard* is both a company and a unit.** The tab at the top and the unit card beside *Footman* share the name. "Muster a Vanguard" can mean either. (`crops/21_units.png`)
  → Rename one of them. +1 · S · depends on a decision: which of the two keeps the name
- **[Minor · Interaction] Units you cannot use yet look as bright as those you can.** Only a small red seal and a line in italics tell them apart, and the right column has the seal alone, with no reason. (`crops/21_units.png`)
  → Grey the picture and the price of a locked unit, as the Muster tab already does (#13), and give the right column the same "Needs a Forge" line. +1 · S
- **[Polish · Layout] The hint box runs into the two labels above it.** Same as #10. (`crops/10_support.png`)
  → Same change as #10. +0.5 · S

## #22 victory - 8.0
Shows: a single match won, 1400x840, English. Posed for: the end of a match.

H 10 · L 10 · C 10 · T 9.0 · Col 10 · I - · E 8.0 · A -

Works: a proud banner, one clear sentence, the field still visible behind.

- **[Major · Efficiency] There is no way out except another match.** The only buttons are *Play again* and *New map*. A player who wants the campaign, a save or a rest has no visible path to the title screen; the menu button is dimmed behind. (`crops/22_banner.png`)
  → Add a third, quiet button, *Title screen*. +2 · S
- **[Minor · Typography & copy] *Play again* and *New map* do not say how they differ.** Does *Play again* use the same map? Both start a new match. (`crops/22_banner.png`)
  → Write *Same map again* and *New map*. +1 · S

## #23 defeat - 8.0
Shows: a single match lost, 1400x840, English. Posed for: the end of a match.

H 10 · L 10 · C 9.0 · T 9.0 · Col 10 · I - · E 8.0 · A -

Works: the torn red banner tells the result before the word does.

- **[Major · Efficiency] There is no way out except another match.** Same as #22. (`crops/23_emblem.png`)
  → Add a third, quiet button, *Title screen*. +2 · S
- **[Minor · Typography & copy] *Play again* and *New map* do not say how they differ.** Same as #22. (`crops/23_emblem.png`)
  → Same change as #22. +1 · S
- **[Minor · Consistency] The shield on the banner is a flat icon.** The victory banner (#22) has a painted crown and wreath. This one has a plain two-tone sign with smooth edges on top of painted cloth, so it looks unfinished. (`crops/23_emblem.png`)
  → Paint a cracked shield or a broken crown in the style of the victory crest. +1 · M

## #24 outpost_place - 8.0
Shows: engineers choosing where an outpost will stand, paused, 1400x840, English. Posed for: the placing state.

H 9.0 · L 8.0 · C 10 · T 10 · Col 9.0 · I 7.0 · E 10 · A -

Works: the ghost building and the wide ring show where it goes and how far it supplies. This is the best aiming state in the set.

- **[Major · Layout] The pause box covers the field it invites you to command.** Same as #18. Here it hides part of the supply ring and the land where the outpost could go. (`crops/24_place.png`)
  → Keep the pop-up, but make it a slim strip fixed under the top bar: "Paused" and a gold *Resume* button with *Space*. Drop the sentence. It would be about 44 px high. +2 · S
- **[Minor · Hierarchy] The town's name covers the engineers.** The *Aldermoor* plate lies over the third engineer and right under the engineers' shield, so it reads as the name of the company. (`crops/24_label.png`)
  → Put the name below the town, or let it step aside (or fade) when a company stands there. +1 · S
- **[Minor · Interaction] The price is not shown at the moment of choice.** Nothing near the ghost or on the *Outpost* button says what it costs. The help page says an outpost costs stone as upkeep, and stone is at 0 and falling. (`crops/24_orders.png`)
  → Write the price and the stone upkeep beside the ghost, red when it cannot be paid. +1 · S
- **[Minor · Interaction] *Disband* has moved and still looks harmless.** For engineers it is in the second row; for other companies it is in the first (#15). (`crops/24_orders.png`)
  → Move it off the orders panel for every company, as in #15. +1 · S
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/24_orders.png`)
  → Same change as #15. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S

## #25 outpost_panel - 9.4
Shows: a finished outpost selected, 1400x840, English. Posed for: the outpost panel.

H 7.5 · L 10 · C 10 · T 10 · Col 10 · I 9.0 · E 10 · A -

Works: a short panel with just the facts; the supply border grows in one smooth line.

- **[Minor · Hierarchy] News and names look the same.** *Outpost begun*, *Outpost built* and *Kestrel Post* are three equal plates in a stack. They read as three places, and "begun" is still there after "built". (`crops/25_labels.png`)
  → Show news as plain floating text with no plate, and let a new line replace the old one. +1 · S
- **[Minor · Hierarchy] The only button is the one that destroys.** *Abandon outpost* runs the full width in the normal button style, and nothing says whether it asks first. (`crops/25_panel.png`)
  → Make it a small quiet button at the lower right, and ask before it acts. +1 · S
- **[Minor · Interaction] The panel gives no sign that the stone has run out.** It says "Upkeep: 2 stone." in calm black, while the bar shows stone at 0 and -4. There is also no unit of time. (`crops/25_panel.png`)
  → Write "Upkeep: 2 stone per minute" (or the right period), and when stone is at 0 turn it red and say what happens. +1 · S
- **[Polish · Hierarchy] The company's shield covers its own captain.** Same as #05. (`crops/25_labels.png`)
  → Same change as #05. +0.5 · S

## #26 fight_1024x640 - 8.0
Shows: two companies in a fight, 1024x640, English. Posed for: the battle screen in a small window.

H 9.0 · L 10 · C 8.0 · T 10 · Col 8.0 · I 9.0 · E - · A 10

Works: everything fits with no clipping, and the orders a fighting company cannot take are clearly grey.

- **[Major · Consistency] Both cards show the same footman, though one company rides horses.** Same as #17. (`crops/26_hud.png`)
  → Show the unit that fills the front line: a lancer for *Silver Lances*. +2 · S
- **[Minor · Hierarchy] Company shields stay behind while the soldiers fight further on.** Same as #17. (`crops/26_fight.png`)
  → Same change as #17. +1 · M
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/26_hud.png`)
  → Same change as #15. +1 · S
- **[Minor · Colour & contrast] The formation in use all but vanishes when the buttons are greyed.** Its dots stay dark brown on the grey plate: 1.0:1 for the fill, only a thin outline is left. The other three are light grey at 6.2:1. The one the company is in is the hardest to see. (`crops/26_hud.png`)
  → Grey all four the same way and mark the one in use with a gold edge. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S

## #27 town_muster_1024x640 - 8.0
Shows: the Muster tab, 1024x640, English. Posed for: the long town panel in a small window.

H 9.0 · L 10 · C 10 · T 9.0 · Col 10 · I 8.5 · E - · A 8.0

Works: the panel keeps its size and legible text, and *Grow to City* greys out when gold is short.

- **[Major · Accessibility] The list is cut and its last button is gone.** *Settlers* is sliced through and *Design companies* is out of sight. There is no scroll bar, so a player may never learn that it exists. (`crops/27_bottom.png`)
  → Fix *Design companies* to the foot of the panel, scroll only the list, and fade its lower edge. Dropping the empty space beside the plots would also win one row. +2 · M
- **[Minor · Hierarchy] The panel hides the fight that is going on.** The three companies are cut at its edge and the enemy is fully covered. (`view/27_town_muster_1024x640.png`)
  → When a town is chosen in a narrow window, slide the view so the town sits in the middle of the free part, further left. +1 · M
- **[Minor · Typography & copy] The soldiers are listed like code.** Same as #13. (`crops/13_rows.png`)
  → Same change as #13. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Interaction] The building plots do not explain themselves.** Same as #12. (`crops/12_panel.png`)
  → Same change as #12. +0.5 · S

## #28 designer_1024x640 - 9.2
Shows: the company designer, 1024x640, English. Posed for: the fullest screen in a small window.

H 9.0 · L 9.5 · C 9.0 · T 8.0 · Col 10 · I 9.0 · E 10 · A 9.0

Works: all sixteen units, the field and the summary fit with no scrolling. Very good work.

- **[Minor · Accessibility] Three names run into the edge of their cards.** *Embermage*, *Archbishop* and *Nightblade* cross the inner line of the card. A longer name would be cut. (`crops/28_names.png`)
  → Take 12 px from the field and give it to this column, or set the names one size smaller at this width. +1 · S
- **[Minor · Hierarchy] The second column of units is not explained.** Same as #21. (`crops/21_units.png`)
  → Same change as #21. +1 · M
- **[Minor · Consistency] One screen has four names.** Same as #10. (`crops/21_header.png`)
  → Same change as #10. +1 · S
- **[Minor · Typography & copy] "four alike, or one in support" is hard to follow.** Same as #10. (`crops/21_units.png`)
  → Same change as #10. +1 · S
- **[Minor · Typography & copy] *Vanguard* is both a company and a unit.** Same as #21. (`crops/21_units.png`)
  → Same change as #21. +1 · S · depends on a decision: which of the two keeps the name
- **[Minor · Interaction] Units you cannot use yet look as bright as those you can.** Same as #21. (`crops/21_units.png`)
  → Same change as #21. +1 · S
- **[Polish · Layout] The hint box runs into the two labels above it.** Same as #10. (`crops/10_support.png`)
  → Same change as #10. +0.5 · S

## #29 map_1024x640 - 9.8
Shows: world map with an open realm, 1024x640, English. Posed for: the map in a small window.

H 10 · L 10 · C 9.5 · T 9.5 · Col 10 · I - · E 9.5 · A 10

Works: the whole map, the panel and the bar fit without touching.

- **[Polish · Typography & copy] One word is left alone on a second line.** Same as #07. (`crops/29_panel.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Consistency] Free villages fly a small blue flag.** Same as #07. (`crops/29_pennant.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Efficiency] *S* saves here, but in battle *S* moves the map.** Same as #07. Bottom right bar, *Save*. (`crops/29_panel.png`)
  → Same change as #07. +0.5 · S

## #30 fight_1920x1080 - 8.0
Shows: two companies in a fight, 1920x1080, English. Posed for: the battle screen in a large window.

H 9.0 · L 10 · C 8.0 · T 10 · Col 8.0 · I 9.0 · E - · A 10

Works: panels keep their size in the corners and the extra room goes to the field.

- **[Major · Consistency] Both cards show the same footman, though one company rides horses.** Same as #17. (`crops/30_hud.png`)
  → Show the unit that fills the front line: a lancer for *Silver Lances*. +2 · S
- **[Minor · Hierarchy] Company shields stay behind while the soldiers fight further on.** Same as #17. (`crops/26_fight.png`)
  → Same change as #17. +1 · M
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/30_hud.png`)
  → Same change as #15. +1 · S
- **[Minor · Colour & contrast] The formation in use all but vanishes when the buttons are greyed.** Same as #26. (`crops/30_hud.png`)
  → Same change as #26. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S

## #31 map_1920x1080 - 9.6
Shows: world map further into the campaign, 1920x1080, English. Posed for: the map with more realms.

H 10 · L 10 · C 8.5 · T 9.0 · Col 10 · I - · E 9.5 · A 10

Works: won and free land separate at a glance by border, banner and name plate; roads are easy to follow.

- **[Minor · Consistency] The *Stable* picture is the picture of a village.** The same houses and well stand at Greenhollow and Stonebrow on this very map. (`crops/31_panel.png`)
  → Paint a stable: a long barn, a fence, horses. +1 · M
- **[Minor · Typography & copy] *Unclaimed* sits above a text that says the enemy holds it.** "Crimson's riders are here in force", yet the label says nobody owns Midvale. (`crops/31_panel.png`)
  → Use a second label, such as *Contested*, where Crimson has troops. +1 · S · depends on a decision: whether the map should show enemy strength
- **[Polish · Consistency] Free villages fly a small blue flag.** Same as #07. (`crops/31_pennants.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Efficiency] *S* saves here, but in battle *S* moves the map.** Same as #07. Bottom right bar, *Save*. (`crops/31_panel.png`)
  → Same change as #07. +0.5 · S

## #32 title_zh - 9.8
Shows: title screen in Chinese, 1400x840. Posed for: the title screen in the second language.

H 10 · L 10 · C 9.0 · T 10 · Col 10 · I - · E - · A 10

Works: nothing is left in English, the motto fits one line, and the letters are crisp.

- **[Minor · Consistency] The same setting has two names and two looks.** Same as #01. The Chinese title has the same 对手 with radio buttons. (`crops/32_panel.png`)
  → Same change as #01. +1 · S

## #33 map_zh - 9.8
Shows: world map in Chinese, 1400x840. Posed for: the map in the second language.

H 10 · L 10 · C 9.5 · T 9.5 · Col 10 · I - · E 9.5 · A 10

Works: names, text and buttons are all in Chinese and well fitted.

- **[Polish · Typography & copy] One word is left alone on a second line.** Same as #07. In Chinese it even splits the word 良好. (`crops/33_panel.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Consistency] Free villages fly a small blue flag.** Same as #07. (`crops/33_pennant.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Efficiency] *S* saves here, but in battle *S* moves the map.** Same as #07. Bottom right bar, 保存. (`crops/33_panel.png`)
  → Same change as #07. +0.5 · S

## #34 fight_zh - 8.0
Shows: two companies in a fight, in Chinese, 1400x840. Posed for: the battle screen in the second language.

H 9.0 · L 10 · C 8.0 · T 9.0 · Col 8.0 · I 9.0 · E - · A 10

Works: orders and states are short and clear in Chinese.

- **[Major · Consistency] Both cards show the same footman, though one company rides horses.** Same as #17. (`crops/34_hud.png`)
  → Show the unit that fills the front line: a lancer for *Silver Lances*. +2 · S
- **[Minor · Typography & copy] One company keeps an English name.** *Silver Lances* stands beside 灰烬征召队. It may come from the staged setup; if so, please pose it again. (`crops/34_hud.png`)
  → Make every ready-made company name come in the player's language. +1 · S
- **[Minor · Hierarchy] Company shields stay behind while the soldiers fight further on.** Same as #17. (`crops/26_fight.png`)
  → Same change as #17. +1 · M
- **[Minor · Colour & contrast] Two bars have no name.** Same as #15. (`crops/34_hud.png`)
  → Same change as #15. +1 · S
- **[Minor · Colour & contrast] The formation in use all but vanishes when the buttons are greyed.** Same as #26. (`crops/34_hud.png`)
  → Same change as #26. +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S

## #35 town_muster_zh - 9.6
Shows: the Muster tab in Chinese, 1400x840. Posed for: the town panel in the second language.

H 10 · L 9.5 · C 10 · T 9.0 · Col 10 · I 8.5 · E 9.5 · A 10

Works: every line fits, "步兵×4" is neater than the English form, and the fight stays in sight beside the panel.

- **[Minor · Typography & copy] The same word is written twice.** "步兵×4 + 弓箭手、弓箭手" counts the footmen but not the archers. (`crops/35_rows.png`)
  → Write "步兵×4、弓箭手×2". +1 · S
- **[Minor · Interaction] Stone and wood show a red minus beside 0, with no word on what that does.** Same as #11. (`crops/11_bar.png`)
  → Same change as #11. +1 · S
- **[Polish · Efficiency] Locked companies no longer say who is in them.** Same as #13. (`crops/35_rows.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Interaction] The building plots do not explain themselves.** Same as #12. (`crops/35_rows.png`)
  → Same change as #12. +0.5 · S
- **[Polish · Layout] A site is cut in half by the top bar at the opening view.** Same as #11. (`crops/11_site.png`)
  → Same change as #11. +0.5 · S

## Top changes
1. **Give each company card its own face and name its bars.** Show the unit that fills the front line, and put a heart and a flag before the two bars. Lifts #15, #16, #17, #18, #24, #26, #30, #34 (the picture: #17, #18, #26, #30, #34) · S
2. **One slim strip under the top bar for every state the field is in.** "Paused · Resume (Space)" in place of the large box, and "Choose where to march · Esc" while aiming. Lifts #16, #18, #24 · M
3. **Move *Disband* off the orders panel.** Keep the fourth place for *Rout* only, and ask before disbanding. Lifts #15, #16, #24 · M
4. **Long panels: fixed title and foot, scrolling middle, faded edge.** Lifts #02, #20, #27 · M
5. **Draw empty save slots at full strength.** Lifts #09, #19 · S

Next in line, also small: a *Title screen* button on the end banners (#22, #23).
