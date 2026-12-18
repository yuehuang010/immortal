# UX review: itr-2  (2026-12-16)

Immortal, a fantasy real-time strategy game. 44 screenshots, second round. Shots are matched to the first round by file name, not by number.
Viewing copies and crops are in `shots/ux-review/itr-2-work/`; paths such as `crops/...` and `view/...` below start there. Sizes are in logical px (file pixels ÷ 2).
Every shot was scored on its own before the first report was opened. The old report was then used only for *Prev* and *Fixed since*.

Not counted: black unexplored land and dimmed land out of sight (fog of war); fights staged beside the town at 0:05; victory and defeat forced at once, so the clock is early and goals may be unticked; made-up portraits and place names; tooltips shown without the pointer (#15, #17); everything the owner has already decided (dots-only formation buttons, bare title screen, hidden lands on the map, hidden locked units in the map's designer, two orders only in combat, a notice that offers to resume, no warning for leaving supply, the small talking head, the floating map panel and corner menu bar, the shield on the exact middle of the company).

Coverage, not shown by any image:
- Tooltips of a formation button, of a good that is being bought with gold (stone at -2), of a locked unit, of greyed *Rout* and greyed *Delete*; hover, pressed and keyboard-focus states.
- The second click asked before *Disband*, *Delete* and *Abandon outpost*.
- The title screen with a save to continue; *Load a save* with many full rows; a failed save or load.
- A company that is out of supply, below strength, routing or at low morale; six or more companies selected; one company fighting and one at rest in the same selection.
- A lost campaign battle.
- A village and a City panel; a full building queue; an enemy town selected; settlers placing a village; an outpost in a forbidden place.
- The lower half of the help page. Chinese at 1024x640; a story page and the end banners in Chinese.

Out of reach of any image: screen-reader names, sound, speed of response, whether a ring pulses, whether settings survive a restart.
Claimed but not visible: none (no change list was given).

Unsure, please check:
- #31 and #42: *Play* is lit behind the help page. If the battle does wait while help is open, the fault is only that the bar says otherwise.
- #16, #17, #30, #41: the finding rests on the Build tab's words "Allows Mages and Priests" for the Shrine. If a Forge alone is enough, that line is the one to correct.
- The pose of *fight* and *paused* changed: both companies now fight. The old finding about orders that only part of a selection can obey can not be checked on this set.

No finding is a Blocker. The score line uses H hierarchy, L layout, C consistency, T typography and copy, Col colour and contrast, I interaction, E efficiency, A accessibility; "-" means not applicable. A shot with a Major finding scores 8 at most.

| Shot | Shows | Score | Prev | Findings |
|---|---|---|---|---|
| #01 title | title screen, first visit | 9.9 | 9.7 | 1 Polish |
| #02 title_help | *How to play* from the title screen | 9.4 | 8.0 | 1 Minor, 4 Polish |
| #03 settings | Settings from the title screen | 9.7 | 9.6 | 4 Polish |
| #04 load_empty | *Load a save* with no saves | 9.8 | 9.6 | 3 Polish |
| #05 first_battle_talk | the first campaign battle with a speaker | 9.7 | 9.5 | 1 Minor, 2 Polish |
| #06 first_battle | the first battle after the talk, nothing selected | 9.9 | 9.5 | 2 Polish |
| #07 victory_campaign | a campaign battle is won | 10 | new | none |
| #08 story_page | a story page over the world map | 9.8 | new | 2 Polish |
| #09 map_open_realm | world map, a realm that can be marched on | 9.7 | 9.8 | 1 Minor, 3 Polish |
| #10 map_own_realm | world map, a realm already won | 9.7 | 9.4 | 1 Minor, 3 Polish |
| #11 map_menu | game menu over the world map | 9.5 | 8.0 | 1 Minor, 4 Polish |
| #12 map_designer | Design companies from the world map | 9.6 | 9.4 | 1 Minor, 4 Polish |
| #13 battle_start | a single match in its first second | 9.7 | 9.6 | 1 Minor, 3 Polish |
| #14 town_panel | the home town, Build tab | 9.7 | 8.9 | 1 Minor, 2 Polish |
| #15 town_tip | the tooltip of *Grow to City* | 9.6 | new | 2 Minor, 2 Polish |
| #16 town_muster | the home town, Muster tab | 8.0 | 9.3 | 1 Major, 1 Minor, 3 Polish |
| #17 goods_tip | the tooltip of iron in the top bar | 8.0 | new | 1 Major, 2 Minor, 4 Polish |
| #18 company_idle | one company at rest | 9.7 | 8.0 | 1 Minor, 3 Polish |
| #19 march_aim | March pressed, waiting for a place | 9.7 | 8.0 | 1 Minor, 3 Polish |
| #20 fight | two companies in a fight | 9.7 | 8.0 | 2 Minor, 1 Polish |
| #21 paused | the same fight, paused | 9.7 | 8.0 | 2 Minor, 1 Polish |
| #22 battle_menu | game menu in battle | 9.6 | 8.0 | 1 Minor, 3 Polish |
| #23 help | help in battle (the battle was already paused) | 9.9 | 8.0 | 2 Polish |
| #24 designer | Design companies in battle | 9.7 | 9.2 | 1 Minor, 3 Polish |
| #25 victory | a single match is won | 10 | 8.0 | none |
| #26 defeat | a single match is lost | 9.9 | 8.0 | 1 Minor |
| #27 outpost_place | engineers choosing where an outpost will stand, paused | 9.5 | 8.0 | 2 Minor, 4 Polish |
| #28 outpost_panel | a finished outpost | 9.7 | 9.4 | 2 Minor, 1 Polish |
| #29 fight_1024x640 | two companies in a fight, 1024x640 | 9.7 | 8.0 | 2 Minor, 1 Polish |
| #30 town_muster_1024x640 | Muster tab, 1024x640 | 8.0 | 8.0 | 1 Major, 2 Minor, 3 Polish |
| #31 help_1024x640 | help in battle, 1024x640 | 8.0 | new | 1 Major, 1 Minor, 1 Polish |
| #32 menu_1024x640 | game menu in battle, 1024x640 | 9.6 | new | 1 Minor, 4 Polish |
| #33 designer_1024x640 | Design companies in battle, 1024x640 | 9.6 | 9.2 | 3 Minor, 2 Polish |
| #34 map_1024x640 | world map with an open realm, 1024x640 | 9.7 | 9.8 | 1 Minor, 3 Polish |
| #35 fight_1920x1080 | two companies in a fight, 1920x1080 | 9.7 | 8.0 | 2 Minor, 1 Polish |
| #36 map_1920x1080 | world map further into the campaign, 1920x1080 | 9.7 | 9.6 | 1 Minor, 3 Polish |
| #37 title_zh | title screen in Chinese | 9.9 | 9.8 | 1 Polish |
| #38 settings_zh | Settings in Chinese | 9.8 | new | 4 Polish |
| #39 map_zh | world map in Chinese | 9.8 | 9.8 | 1 Minor, 1 Polish |
| #40 fight_zh | two companies in a fight, in Chinese | 9.7 | 8.0 | 2 Minor, 1 Polish |
| #41 town_muster_zh | Muster tab in Chinese | 8.0 | 9.6 | 1 Major, 2 Minor, 3 Polish |
| #42 help_zh | help in battle, in Chinese | 8.0 | new | 1 Major, 2 Polish |
| #43 designer_zh | Design companies in battle, in Chinese | 9.8 | new | 1 Minor, 2 Polish |
| #44 menu_zh | game menu in battle, in Chinese | 9.7 | new | 1 Minor, 3 Polish |

## #01 title - 9.9 (prev 9.7)
Shows: title screen, first visit, 1400x840, English. Posed for: the first screen a new player sees.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I - · E - · A -

Works: one gold button, a strong picture, and the way in is found in a second.
Fixed since: the setting is now called *Difficulty* and has box buttons; the motto breaks between its sentences.

- **[Polish · Typography & copy] "Crimson" is not explained.** The line under *Difficulty* says "Crimson earns as much as you do". A first-time player has not met Crimson yet and may read it as a colour. (`crops/c_01.png`)
  → Write "The enemy earns as much as you do and marches on your towns after 7 minutes." here. The name can stay in the game menu, where the player knows it. +0.5 · S

## #02 title_help - 9.4 (prev 8.0)
Shows: *How to play* from the title screen, 1400x840, English. Posed for: reading the rules before playing.

H 10 · L 9.5 · C 9.0 · T 9.0 · Col 9.5 · I - · E - · A -

Works: four groups with headings, bold first words, a scroll bar and a faded last line.
Fixed since: the page no longer runs out of the window; it opens as its own page with *Back*, so nothing jumps.

- **[Minor · Typography & copy] The help gives one way to win, and the first battle has another.** It says "Win by taking every Crimson settlement". The first campaign battle (#06) asks the player to follow a road to a town. A new player who reads this first starts with the wrong aim. (`crops/a02_seam.png`)
  → Write "Win by completing the objectives at the top right. In a single match, take every Crimson settlement." +1 · S
- **[Polish · Layout] The section headings sit 2 px to the right of the title.** *How to play* and *Orders* should share one left edge, but the scrolling part starts a little further in. (`crops/a02_seam.png`)
  → Start the headings on the same x as the title. +0.5 · S
- **[Polish · Consistency] The title pages do not share one header.** *Settings* (#03) has a thin line under its title. This page has none, so pages that open one after the other look built apart. (`crops/a02_seam.png`)
  → Use the same title, line and gap on all three title pages. +0.5 · S
- **[Polish · Colour & contrast] The wood shows two straight joins.** The plank picture is laid side by side, and a hard vertical edge is seen near the left and the right third of the board, also at normal size. (`crops/a02_seam.png`)
  → Use one picture as wide as the panel, or one whose sides meet without a step. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** *Cancel Esc*, *Resume Space*, *Next Enter* and the help page's *Back to the field Esc* print their key on the button. This way out does not. (`view/02_title_help.png`)
  → Print *Esc* in small letters on this button too, if the key works here. +0.5 · S

## #03 settings - 9.7 (prev 9.6)
Shows: Settings from the title screen, 1400x840, English. Posed for: the sound dials.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E - · A -

Works: every row has a label in one column, and the chosen option is plain to see.
Fixed since: both dials have the same length and lie on the wood; the number arrows are gone.

- **[Polish · Layout] The labels sit a little above their controls.** *Music* and *Scrolling* are about 2 px higher than the middle of the dial or button beside them, so each row looks slightly bent. (`crops/a03_set.png`)
  → Centre each label on its control. +0.5 · S
- **[Polish · Typography & copy] Some numbers read like letters.** Old-style figures are used here, so "60" looks like "6o" and "0:00" like "o:oo". The top bar and all prices use full-height figures. (`crops/a03_set.png`)
  → Use the full-height figures for every number in the interface; keep the old style for story text only. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/a03_set.png`)
  → Same change as #02. +0.5 · S
- **[Polish · Colour & contrast] The wood shows two straight joins.** Same as #02. (`crops/a03_set.png`)
  → Same change as #02. +0.5 · S

## #04 load_empty - 9.8 (prev 9.6)
Shows: *Load a save* with no saves, 1400x840, English. Posed for: the empty state.

H 10 · L 10 · C 9.0 · T 10 · Col 9.5 · I - · E 10 · A 10

Works: it says plainly that nothing is saved, and where; the other way in is right below.
Fixed since: the file button has its own sign; *Back* is the same as in Settings; all parts start at the left edge.

- **[Polish · Consistency] The title pages do not share one header.** Same as #02. (`crops/c_seam.png`)
  → Same change as #02. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/c_seam.png`)
  → Same change as #02. +0.5 · S
- **[Polish · Colour & contrast] The wood shows two straight joins.** Same as #02. (`crops/c_seam.png`)
  → Same change as #02. +0.5 · S

## #05 first_battle_talk - 9.7 (prev 9.5)
Shows: the first campaign battle with a speaker, 1400x840, English. Posed for: the speaker in the corner.

H 9.0 · L 10 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A 9.5

Works: a lovely portrait, a short line and a clear *Next Enter*.
Fixed since: the talk button is larger and says *Next*; the order also names the two-finger click; the lone line in the top bar is gone.

- **[Minor · Hierarchy] Two voices speak at once in the first second.** Maud gives the story at the lower left, while the *Objectives* panel already gives orders at the upper right and the company is ringed. A new player does not know which to read first. (`crops/c_05.png`)
  → Hold back *Objectives* and the ring until the talk is over, then let them come in. +1 · S
- **[Polish · Interaction] The "click me" ring looks like the "selected" ring.** Nothing is selected, yet one gold ring stands round the whole company. A selected town has the same gold ring (#14), so the company seems to be chosen already. (If the ring pulses, a still cannot show it, and this matters less.) (`crops/a06_comp.png`)
  → Make the hint ring broken or give it a small pointing arrow above, and keep the solid ring for things that are selected. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** The only visible sign is a dash about 11 x 2 px, with no edge to show where to click. (The area that takes the click may be larger; a still cannot show it.) (`crops/a06_obj.png`)
  → Draw it as a 24 px button with a thin gilt edge, like the other small buttons. +0.5 · S

## #06 first_battle - 9.9 (prev 9.5)
Shows: the first battle after the talk, nothing selected, 1400x840, English. Posed for: what a new player does first.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A 9.5

Works: two steps in plain words, and the company to click is marked on the field.
Fixed since: the company is ringed; the order names the two-finger click; the lone line in the top bar is gone.

- **[Polish · Interaction] The "click me" ring looks like the "selected" ring.** Same as #05. (`crops/a06_comp.png`)
  → Same change as #05. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #07 victory_campaign - 10 (new)
Shows: a campaign battle is won, 1400x840, English. Posed for: what the player has gained.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A -

Works: the banner, one sentence, the six new things with pictures, and one gold button. Nothing to change.

## #08 story_page - 9.8 (new)
Shows: a story page over the world map, 1400x840, English. Posed for: telling the next part of the story.

H 10 · L 10 · C 9.5 · T 9.5 · Col 10 · I - · E 10 · A -

Works: short text in calm book type, with the two realms it names in sight behind it.

- **[Polish · Consistency] *Continue* does not show its key.** The speaker's button in #05 says *Next Enter*. This button does the same job and is gold, but has no key on it. (`crops/a08_page.png`)
  → Write *Continue* with a small *Enter* beside it, if the key works here. +0.5 · S
- **[Polish · Typography & copy] The apostrophe is a straight typewriter mark.** "king's" (or "Crimson's") has a straight mark in the middle of well-set book type. (`crops/a08_page.png`)
  → Use the curved apostrophe in all story and interface text. +0.5 · S

## #09 map_open_realm - 9.7 (prev 9.8)
Shows: world map, a realm that can be marched on, 1400x840, English. Posed for: deciding where to go next.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.0 · I 10 · E 10 · A -

Works: the chosen realm glows, the panel says why to go and what is won, and *March* is the one gold button.
Fixed since: the *Ground* sentence has its own line; the village has no blue pennant; *Save* is now on Cmd+S.

- **[Minor · Colour & contrast] Only colour tells your land from contested land.** Both fly a flag of the same shape with the same four-pointed star, which is also the player's own badge. The blue and the brown name plates have nearly the same brightness (1.17:1), so in grey they are equal. The star on a contested realm also says "yours". (`crops/c_flags.png`)
  → Give contested realms a flag of another shape with another sign, such as two crossed swords. Keep the star for realms that are yours. +1 · M
- **[Polish · Consistency] Two headings in one panel have two sizes.** *Ground* is smaller than *Unlocks*, although they are the same kind of heading. (`crops/a09_panel.png`)
  → Set both in the size of *Unlocks*, with the same gap below. +0.5 · S
- **[Polish · Layout] *Design companies* nearly touches its button's edge.** There are about 4 px at each side of the words, while *Save* and *Menu* have 25 px or more. (`crops/a09_bar.png`)
  → Give the first button 12 px of side room and take it from the other two. +0.5 · S
- **[Polish · Typography & copy] The apostrophe is a straight typewriter mark.** Same as #08. (`crops/a09_panel.png`)
  → Same change as #08. +0.5 · S

## #10 map_own_realm - 9.7 (prev 9.4)
Shows: world map, a realm already won, 1400x840, English. Posed for: the panel of an owned realm.

H 10 · L 9.5 · C 10 · T 9.5 · Col 9.0 · I 10 · E 9.5 · A -

Works: *Yours* in blue matches the plate, and the six gains are a neat grid.
Fixed since: *Reward* is now *Unlocked*; the market has its own picture; no blue pennant on free villages; *Save* is on Cmd+S.

- **[Minor · Colour & contrast] Only colour tells your land from contested land.** Same as #09. (`crops/c_sel10.png`)
  → Same change as #09. +1 · M
- **[Polish · Layout] *Design companies* nearly touches its button's edge.** Same as #09. (`crops/a09_bar.png`)
  → Same change as #09. +0.5 · S
- **[Polish · Typography & copy] The apostrophe is a straight typewriter mark.** Same as #08. (`crops/a08_page.png`)
  → Same change as #08. +0.5 · S
- **[Polish · Efficiency] The panel of a won realm does not point onward.** The player has just won here, and the text ends with "part went north, part went south". There is no link to the two realms that can be marched on. (`view/10_map_own_realm.png`)
  → Add one quiet line with two links: "March on next: Greenhollow, Fenwater". A click chooses that realm. +0.5 · S

## #11 map_menu - 9.5 (prev 8.0)
Shows: game menu over the world map, 1400x840, English. Posed for: saving, loading and the sound dials.

H 9.0 · L 9.5 · C 9.0 · T 9.5 · Col 10 · I 10 · E 10 · A -

Works: the save rows are full of useful facts, and the gold button is the safe way back.
Fixed since: empty rows are at full strength; the file buttons have their own pair of signs; the way out says it saves; the settings rows line up.

- **[Minor · Hierarchy] *Delete* looks the same as *Load* and stands beside it.** It has the same dark fill, size and weight, about 6 px away. A quick click on *Load* can land on the one button that destroys a save. (A note in the first report says other such buttons need a second click; this shot does not show one.) (`crops/a11_rows.png`)
  → Make *Delete* a quiet button with no fill, or a small bin, and leave 16 px before it. +1 · S
- **[Polish · Consistency] "Regions" here, "realms" elsewhere.** The save rows say "1 of 14 regions, normal". The designer says "as you win realms" (#12). "Season 1" is also a word no other shot explains. (`crops/a11_rows.png`)
  → Write "1 of 14 realms" and drop the season unless it means something to the player. +0.5 · S
- **[Polish · Typography & copy] Some numbers read like letters.** Same as #03. (`crops/a11_low.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Layout] The labels sit a little above their controls.** Same as #03. (`crops/a11_low.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/a11_low.png`)
  → Same change as #02. +0.5 · S

## #12 map_designer - 9.6 (prev 9.4)
Shows: Design companies from the world map, 1400x840, English. Posed for: the designer early on, with one unit known.

H 10 · L 9.5 · C 10 · T 9.0 · Col 10 · I 8.5 · E 10 · A 10

Works: the field with the enemy at the top explains itself, and "More units join as you win realms" explains the empty board.
Fixed since: the screen has one name everywhere; "fills all four front places" is clear; the empty board is explained; the hint box is clear of the plates.

- **[Minor · Interaction] The field asks for a unit that the player does not have.** *Support 1* glows gold with a plus and the hint says "Drag a unit onto the field", but the only unit in the list is for the front line. Nothing can be placed there. (`crops/a12_sup.png`)
  → While no support unit is known, draw both places dim with no plus and write "No support units yet" on the plates. +1 · S
- **[Polish · Typography & copy] An unlocked unit is missing without a word.** The realm panel lists *Engineer* as unlocked (#10), but he is not in this list. The player may look for him here. (`crops/a12_left.png`)
  → Add to the line at the foot: "Engineers and settlers are mustered in a town." +0.5 · S
- **[Polish · Typography & copy] Small slips in the summary.** "None" is set smaller than *Upkeep* and sits a little higher. "spears" has a small letter and "Shieldbearers" a capital. (`crops/a12_right.png`)
  → Set *Upkeep* and its value on one line in one size, and use the same capitals in both lists. +0.5 · S
- **[Polish · Layout] The counter lists do not line up.** "Strong against" starts after a diamond, but its answer starts further left, under the diamond. (`crops/a12_right.png`)
  → Start the answer under the first letter of its heading. +0.5 · S
- **[Polish · Interaction] *Delete* is greyed and nothing says why.** It is probably because this is the only company, but the player must guess. A tooltip may say so; no shot shows it. (`crops/a12_right.png`)
  → Say it in the tooltip: "You need at least one company." +0.5 · S

## #13 battle_start - 9.7 (prev 9.6)
Shows: a single match in its first second, 1400x840, English. Posed for: the opening view.

H 9.5 · L 10 · C 10 · T 9.0 · Col 10 · I 9.5 · E 10 · A 9.5

Works: the town, the company and the goal are all in sight at once.
Fixed since: the goal is now shown; the sawmill is clear of the top bar. The "+0" of iron and mana is now a plain 0.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** "0 -2" with a small coin, and "0 0", give no hint of their sense. The coin seems to mean that the missing stone is bought with gold (#28 says so), but the bar shows a red debt. A zero beside a zero says nothing. (`crops/a13_bar.png`)
  → When a good is at 0 and its upkeep is bought, show the gold it costs (coin and amount) in amber instead of the red minus. When a good is neither made nor used, dim the cell and show a single 0. +1 · M
- **[Polish · Hierarchy] The sign on free places is hard to read.** A tan tag with two small peaks hangs on the sawmill and on neutral towns. It looks like a mountain, not like "nobody owns this". (`crops/c_site.png`)
  → Use an empty shield outline, so that "no owner" sits beside the blue and red shields. +0.5 · S
- **[Polish · Interaction] The "click me" ring looks like the "selected" ring.** Same as #05. (`crops/a06_comp.png`)
  → Same change as #05. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #14 town_panel - 9.7 (prev 8.9)
Shows: the home town, Build tab, 1400x840, English. Posed for: choosing what to build.

H 10 · L 10 · C 9.5 · T 8.5 · Col 10 · I 10 · E 10 · A -

Works: each row has a picture, what it gives per minute and its price on one steady grid.
Fixed since: the chosen tab is now parchment, not gold; every rate has its time; the market has its own picture; "1 of 4 built" explains the places.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Typography & copy] A state and an instruction share one line.** "Town. 6 militia inside. Right-click the map to set a rally point." The last part is help, and it is shown every time a town is chosen. (`crops/a14_head.png`)
  → Keep "Town. 6 militia inside." and put the rally point on a small flag button with a tooltip. +0.5 · S
- **[Polish · Consistency] *Grow to City* and *Build* share one sign.** The same double chevron stands on the gold button and on the tab right below it, so one sign has two meanings. (`crops/a14_head.png`)
  → Keep the chevrons for growing and give *Build* a hammer. +0.5 · S

## #15 town_tip - 9.6 (new)
Shows: the tooltip of *Grow to City*, 1400x840, English. Posed for: what growing the town brings.

H 10 · L 10 · C 9.5 · T 7.5 · Col 10 · I 10 · E 10 · A -

Works: the tooltip stands beside the panel, covers no control, and answers what 450 gold buys.

- **[Minor · Typography & copy] The tooltip is one run-on sentence.** Six facts are joined by commas, and the line breaks between "gold" and "+40". The cost that stays (4 stone a minute) hides in the last line, although stone is already at 0. (`crops/a15_tip.png`)
  → Set it as short lines: "Building slots 4 → 6", "Companies +2", "Gold +40 per minute", "Wider supply", then a thin line and "Upkeep: 4 stone per minute", "Takes 55s". +1 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Typography & copy] A state and an instruction share one line.** Same as #14. (`crops/a14_head.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Consistency] *Grow to City* and *Build* share one sign.** Same as #14. (`crops/a14_head.png`)
  → Same change as #14. +0.5 · S

## #16 town_muster - 8.0 (prev 9.3)
Shows: the home town, Muster tab, 1400x840, English. Posed for: buying a company.

H 9.5 · L 10 · C 9.5 · T 8.5 · Col 10 · I 10 · E 8.0 · A -

Works: what can be bought and what cannot is clear at a glance; locked text still reads at 6:1.
Fixed since: the soldiers read "4 Footmen, 2 Archers"; locked companies keep their list; the tab no longer looks like the gold button.

- **[Major · Efficiency] A locked company names only one of the buildings it needs.** *Ironclad* has a Priest and *Emberguard* a Mage and a Priest, and both say only "Needs a Forge". The Build tab says the Shrine allows Mages and Priests (#14). A player pays 110 for a Forge and finds the company still locked. (`crops/a16_list.png`)
  → Name every missing building: "Needs a Forge and a Shrine". +2 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Hierarchy] Different companies wear the same face.** *Levy* and *Bowguard* have the same footman, and *Ironclad* and *Emberguard* the same shield. The picture, the fastest thing to see, does not tell them apart. (`crops/a16_list.png`)
  → Add the support unit as a small second figure behind the first. +0.5 · M
- **[Polish · Typography & copy] A state and an instruction share one line.** Same as #14. (`crops/a14_head.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Consistency] *Grow to City* and *Build* share one sign.** Same as #14. (`crops/a14_head.png`)
  → Same change as #14. +0.5 · S

## #17 goods_tip - 8.0 (new)
Shows: the tooltip of iron in the top bar, 1400x840, English. Posed for: explaining one good.

H 9.5 · L 10 · C 9.5 · T 7.0 · Col 10 · I 10 · E 8.0 · A -

Works: it opens right under the sign it explains.

- **[Major · Efficiency] A locked company names only one of the buildings it needs.** Same as #16. (`crops/m17_needs.png`)
  → Name every missing building: "Needs a Forge and a Shrine". +2 · S
- **[Minor · Typography & copy] The tooltip says what is wrong but not what to do.** "No site or building gives any yet." The player still has to find out that a Forge makes iron. (`crops/a17_tip.png`)
  → End with the way to get it: "Build a Forge to make iron." Drop "0 produced and 0 used". +1 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a17_tip.png`)
  → Same change as #13. +1 · M
- **[Polish · Typography & copy] Some numbers read like letters.** Same as #03. Here "0 produced and 0 used" reads as "o produced and o used". (`crops/a17_tip.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Typography & copy] A state and an instruction share one line.** Same as #14. (`crops/a14_head.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Hierarchy] Different companies wear the same face.** Same as #16. (`crops/m17_needs.png`)
  → Same change as #16. +0.5 · M
- **[Polish · Consistency] *Grow to City* and *Build* share one sign.** Same as #14. (`crops/a14_head.png`)
  → Same change as #14. +0.5 · S

## #18 company_idle - 9.7 (prev 8.0)
Shows: one company at rest, 1400x840, English. Posed for: the card and the orders.

H 9.5 · L 10 · C 10 · T 9.0 · Col 10 · I 9.5 · E 10 · A 9.5

Works: orders have a sign, a word and a key; every selected soldier has a ring.
Fixed since: *Disband* left the orders and *Rout* keeps its place; the two bars have a heart and a flag.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Hierarchy] The only button on the card is the one that ends the company.** *Disband* has the same strength as *March* and *Hold*, and an empty space above it draws the eye there. (`crops/a18_card.png`)
  → Make it a small quiet button with no fill, in the upper corner of the card. +0.5 · S
- **[Polish · Interaction] *Rout* is grey with no reason in sight.** A new player cannot tell whether it must be earned, bought or waited for. A tooltip may say so; no shot shows it. (`crops/a18_cmd.png`)
  → Say it in the tooltip: "Only in combat." +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #19 march_aim - 9.7 (prev 8.0)
Shows: March pressed, waiting for a place, 1400x840, English. Posed for: the aiming state.

H 9.5 · L 10 · C 10 · T 9.0 · Col 10 · I 9.5 · E 10 · A 9.5

Works: the strip, the dashed line and the flag say what is awaited and how to stop.
Fixed since: the strip and the line on the field are new; *Disband* left the orders; the bars have signs.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Hierarchy] The only button on the card is the one that ends the company.** Same as #18. (`crops/a18_card.png`)
  → Same change as #18. +0.5 · S
- **[Polish · Interaction] *Rout* is grey with no reason in sight.** Same as #18. (`crops/a18_cmd.png`)
  → Same change as #18. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #20 fight - 9.7 (prev 8.0)
Shows: two companies in a fight, 1400x840, English. Posed for: reading a fight.

H 10 · L 10 · C 10 · T 9.0 · Col 9.0 · I 10 · E 10 · A 9.5

Works: the two sides differ in colour and shield shape, and the only two possible orders stand out.
Fixed since: each card has its own unit; the bars have signs; the pale rings under enemies are gone; orders that cannot be given are grey.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a20_bar.png`)
  → Same change as #13. +1 · M
- **[Minor · Colour & contrast] The formation in use is the hardest one to see.** In a fight the four buttons go dark. The dots of the chosen one are dark brown on dark brown (1.12:1), with only thin bright edges, while the three that cannot be used are grey and clearer. The gold frame helps, but the shape is what the player reads. (`crops/a20_cmd.png`)
  → Draw the chosen formation's dots in gold or cream inside the gold frame; keep the other three grey. +1 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #21 paused - 9.7 (prev 8.0)
Shows: the same fight, paused, 1400x840, English. Posed for: the pause notice.

H 10 · L 10 · C 10 · T 9.0 · Col 9.0 · I 10 · E 10 · A 9.5

Works: a slim strip with one gold button and its key; the field stays free.
Fixed since: the large box that hid the field is gone; each card has its own unit; the bars have signs.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a20_bar.png`)
  → Same change as #13. +1 · M
- **[Minor · Colour & contrast] The formation in use is the hardest one to see.** Same as #20. (`crops/c_21.png`)
  → Same change as #20. +1 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #22 battle_menu - 9.6 (prev 8.0)
Shows: game menu in battle, 1400x840, English. Posed for: the sound dials in battle.

H 9.0 · L 9.5 · C 9.5 · T 9.5 · Col 10 · I 10 · E 10 · A -

Works: saves and settings in one place, in the same order as on the map.
Fixed since: empty rows are at full strength; the file signs, the name *Difficulty* and "Save and leave" are all right now; the scrolling choice moved here from the help.

- **[Minor · Hierarchy] *Delete* looks the same as *Load* and stands beside it.** Same as #11. (`crops/c_22.png`)
  → Same change as #11. +1 · S
- **[Polish · Typography & copy] Some numbers read like letters.** Same as #03. (`crops/c_22.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Layout] The labels sit a little above their controls.** Same as #03. (`crops/c_22bot.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/c_22bot.png`)
  → Same change as #02. +0.5 · S

## #23 help - 9.9 (prev 8.0)
Shows: help in battle, 1400x840, English (the battle was already paused). Posed for: finding an answer in a fight.

H 10 · L 9.5 · C 10 · T 10 · Col 10 · I 10 · E 9.5 · A -

Works: red lead words, four groups and a fixed gold way back with its key.
Fixed since: nothing is cut off; the text is in groups; the scrolling choice moved to the menu; the page starts below the top bar.

- **[Polish · Efficiency] A player in a fight has to scroll for the answer.** The page always opens at *Orders*, and about half of the text is below the fold. (`view/23_help.png`)
  → Put the headings in a row at the top as links (Orders, Combat, Towns and supply, ...), so one click reaches a part. +0.5 · M
- **[Polish · Layout] The section headings sit 2 px to the right of the title.** Same as #02. (`crops/c_23.png`)
  → Same change as #02. +0.5 · S

## #24 designer - 9.7 (prev 9.2)
Shows: Design companies in battle, 1400x840, English. Posed for: building a company from all units.

H 10 · L 9.5 · C 10 · T 8.0 · Col 10 · I 10 · E 10 · A -

Works: list, field and summary read left to right, and *Muster at Aldermoor* saves a trip.
Fixed since: the screen has one name; the place hints are clear; no company and unit share a name; locked units are grey and all say what they need.

- **[Minor · Typography & copy] The *Elite* column does not say what an elite is.** An elite card has only a name and a price; its neighbour says what it beats. A locked elite has no price either. The player cannot judge whether 80 instead of 36 is worth it. (`crops/a24_list.png`)
  → Add the line the left cards have, such as "Beats spears, tougher", and show the grey price on locked elites too. If there is no room, put both in a tooltip. +1 · M
- **[Polish · Typography & copy] The "Beats" lines use words that are not on any card.** "plate", "cavalry" and "infantry" are never shown as a kind of unit. The player must guess that plate means Shieldbearers. (`crops/a24_list2.png`)
  → Use the names on the cards, or put the kind beside each unit name. +0.5 · S
- **[Polish · Typography & copy] Small slips in the summary.** Same as #12. (`crops/c_24.png`)
  → Same change as #12. +0.5 · S
- **[Polish · Layout] The counter lists do not line up.** Same as #12. (`crops/c_24.png`)
  → Same change as #12. +0.5 · S

## #25 victory - 10 (prev 8.0)
Shows: a single match is won, 1400x840, English. Posed for: the end of a match.

H 10 · L 10 · C 10 · T 10 · Col 10 · I - · E 10 · A -

Works: a proud banner, one sentence, the goal ticked behind it, and three buttons that say what they do. Nothing to change.
Fixed since: there is a way to the title screen; *Same map again* and *New map* are clear.

## #26 defeat - 9.9 (prev 8.0)
Shows: a single match is lost, 1400x840, English. Posed for: the end of a match.

H 10 · L 10 · C 10 · T 10 · Col 10 · I - · E 9.0 · A -

Works: the torn banner and the painted broken shield tell the result before the word does.
Fixed since: there is a way to the title screen; the button names are clear; the shield is painted.

- **[Minor · Efficiency] After a defeat the gold button leads away from the lost map.** Most players want another try. *Same map again* is the quiet button in the middle, and there is no way back to the autosave, which the game menu offers. (`crops/c_26.png`)
  → Make *Same map again* the gold button here and put it first; add *Load a save*. +1 · S · depends on a decision: which button should lead after a defeat

## #27 outpost_place - 9.5 (prev 8.0)
Shows: engineers choosing where an outpost will stand, paused, 1400x840, English. Posed for: the placing state.

H 9.0 · L 9.5 · C 10 · T 8.0 · Col 10 · I 10 · E 10 · A 9.5

Works: the ghost building, the wide ring and the strip say what, where and how far.
Fixed since: the pause box is a slim strip; the price is shown; the town's name fades; *Disband* is off the orders; the bars have signs.

- **[Minor · Typography & copy] The upkeep beside the price can be read as a gain.** "2 a minute" beside the stone picture has no minus and no word. The rest of the game writes "per minute" and "Upkeep". Stone is at 0, and nothing warns that gold will be spent on it. (`crops/a27_ban.png`)
  → Write "Upkeep 2 stone per minute", in red with a small coin when stone is short. +1 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Layout] The town's name runs through the engineers' bars.** The name fades, but the engineers' morale bar and ring still lie across its letters, so neither is clear. (`crops/a27_label.png`)
  → Hide the name fully while a company stands on it, or move it below the town. +0.5 · S
- **[Polish · Hierarchy] The sign on free places is hard to read.** Same as #13. (`crops/c_free.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Hierarchy] The only button on the card is the one that ends the company.** Same as #18. Same for the engineers' card. (`crops/a18_card.png`)
  → Same change as #18. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/m27_obj.png`)
  → Same change as #05. +0.5 · S

## #28 outpost_panel - 9.7 (prev 9.4)
Shows: a finished outpost, 1400x840, English. Posed for: the outpost panel.

H 9.5 · L 10 · C 10 · T 8.0 · Col 10 · I 10 · E 10 · A -

Works: a short panel with only the facts, and one smooth border round both places.
Fixed since: news is now plain floating text; *Abandon outpost* is small and at the side; the lack of stone is said in red with its time.

- **[Minor · Typography & copy] The warning does not say how much gold is lost.** "You are short of stone, so it is bought with gold." The player needs the amount to decide whether to keep the outpost. (`crops/a28_panel.png`)
  → Write "Upkeep: 2 stone per minute. No stone left: costs N gold per minute." with the true number. +1 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a13_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Hierarchy] The sign on free places is hard to read.** Same as #13. (`crops/c_free.png`)
  → Same change as #13. +0.5 · S

## #29 fight_1024x640 - 9.7 (prev 8.0)
Shows: two companies in a fight, 1024x640, English. Posed for: the battle screen in a small window.

H 10 · L 10 · C 10 · T 9.0 · Col 9.0 · I 10 · E 10 · A 9.5

Works: every panel fits and the fight keeps the middle of the window.
Fixed since: each card has its own unit; the bars have signs. The formation in use now has a gold frame, but its dots are still dark.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a20_bar.png`)
  → Same change as #13. +1 · M
- **[Minor · Colour & contrast] The formation in use is the hardest one to see.** Same as #20. (`crops/c_29.png`)
  → Same change as #20. +1 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #30 town_muster_1024x640 - 8.0 (prev 8.0)
Shows: Muster tab, 1024x640, English. Posed for: the long town panel in a small window.

H 9.5 · L 9.5 · C 9.5 · T 9.0 · Col 10 · I 9.0 · E 8.0 · A 10

Works: the list scrolls under a fixed foot, and the town has moved to the middle of the free part.
Fixed since: *Design companies* is always in view and there is a scroll bar; the view moves aside for the panel; the soldiers are listed well.

- **[Major · Efficiency] A locked company names only one of the buildings it needs.** Same as #16. (`crops/m30_needs.png`)
  → Name every missing building: "Needs a Forge and a Shrine". +2 · S
- **[Minor · Interaction] *Grow to City* is off and the reason is not shown.** The player has 419 and needs 450. The button is grey but its price is still bright gold, as if the price were fine. (`crops/m30_head.png`)
  → Draw the price in red when gold is short, and say in the tooltip how much is missing. +1 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a20_bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Layout] One word is left alone on a second line.** "point." wraps and costs a line in a list that already scrolls. (`crops/m30_head.png`)
  → Same cure as the status line: take the rally hint out of it. +0.5 · S
- **[Polish · Hierarchy] Different companies wear the same face.** Same as #16. (`crops/m30_needs.png`)
  → Same change as #16. +0.5 · M
- **[Polish · Consistency] *Grow to City* and *Build* share one sign.** Same as #14. (`crops/m30_head.png`)
  → Same change as #14. +0.5 · S

## #31 help_1024x640 - 8.0 (new)
Shows: help in battle, 1024x640, English. Posed for: the long text in a small window.

H 10 · L 9.5 · C 10 · T 10 · Col 10 · I 8.0 · E 9.0 · A 10

Works: the title and the way back stay fixed, and the text keeps its size.

- **[Major · Interaction] The help page opens over a fight and the bar still says the battle runs.** *Play* is lit behind the page. When the menu or the designer is open at the same time of battle, *Pause* is lit instead (#32, #43, #44). Help is the longest text in the game, and the player cannot tell if the soldiers are dying while it is read. (`crops/a31_top.png`)
  → Pause the battle while help is open, as the menu and the designer do, and light *Pause*. If it already waits, show that. +2 · S
- **[Minor · Efficiency] A player in a fight has to scroll for the answer.** Same as #23. In this window only about a third of the text is in view. (`view/31_help_1024x640.png`)
  → Same change as #23. +1 · M
- **[Polish · Layout] The section headings sit 2 px to the right of the title.** Same as #02. (`crops/a02_seam.png`)
  → Same change as #02. +0.5 · S

## #32 menu_1024x640 - 9.6 (new)
Shows: game menu in battle, 1024x640, English. Posed for: the longest dialog in a small window.

H 9.0 · L 9.0 · C 9.5 · T 9.5 · Col 10 · I 10 · E 10 · A 10

Works: the two main buttons stay in view, and all rows keep their size.

- **[Minor · Hierarchy] *Delete* looks the same as *Load* and stands beside it.** Same as #11. (`crops/a11_rows.png`)
  → Same change as #11. +1 · S
- **[Polish · Typography & copy] Some numbers read like letters.** Same as #03. (`crops/a32_low.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Layout] The labels sit a little above their controls.** Same as #03. (`crops/a32_low.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/a32_low.png`)
  → Same change as #02. +0.5 · S
- **[Polish · Layout] The foot of the menu does not match the list above.** The last button ends about 9 px further right than the rows. The list also ends in a clean gap after *Music*, with no fade, so only the scroll bar tells that three more settings follow. (`crops/a32_low.png`)
  → End the buttons on the same right edge as the rows, and fade the lower edge as the help page does. +0.5 · S

## #33 designer_1024x640 - 9.6 (prev 9.2)
Shows: Design companies in battle, 1024x640, English. Posed for: the fullest screen in a small window.

H 10 · L 8.5 · C 10 · T 7.5 · Col 10 · I 10 · E 10 · A 10

Works: sixteen units, the field and the summary, all without scrolling.
Fixed since: *Embermage* and *Archbishop* now fit their cards; the other points are as in #24.

- **[Minor · Layout] Two cards are too full for this width.** "Needs a Hideout" on *Nightblade* touches the card's inner line, and "Beats mages, spears" ends about 5 px from the price 22 on *Archer*. (`crops/a33_list.png`)
  → Take 12 px from the field for the two unit columns, or move the price on the left cards up beside the name. +1 · S
- **[Minor · Typography & copy] Locked units lose the line that says what they are for.** At 1400 wide *Shieldbearer* says "Beats infantry, spears" and "Needs a Forge". Here only the need is left, so the player cannot choose which building is worth it. (`crops/a33_list.png`)
  → Keep "Beats ..." and show the need as the small building picture on the red seal, or put both in a tooltip. +1 · M
- **[Minor · Typography & copy] The *Elite* column does not say what an elite is.** Same as #24. (`crops/a33_list.png`)
  → Same change as #24. +1 · M
- **[Polish · Layout] The counter lists do not line up.** Same as #12. (`crops/c_33.png`)
  → Same change as #12. +0.5 · S
- **[Polish · Typography & copy] Small slips in the summary.** Same as #12. (`crops/c_33.png`)
  → Same change as #12. +0.5 · S

## #34 map_1024x640 - 9.7 (prev 9.8)
Shows: world map with an open realm, 1024x640, English. Posed for: the map in a small window.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.0 · I 10 · E 10 · A 10

Works: the map, the panel and the bar fit without touching.
Fixed since: the *Ground* sentence has its own line; no blue pennant on free villages; *Save* is on Cmd+S.

- **[Minor · Colour & contrast] Only colour tells your land from contested land.** Same as #09. (`crops/c_flags.png`)
  → Same change as #09. +1 · M
- **[Polish · Consistency] Two headings in one panel have two sizes.** Same as #09. (`crops/c_34.png`)
  → Same change as #09. +0.5 · S
- **[Polish · Layout] *Design companies* nearly touches its button's edge.** Same as #09. (`crops/a09_bar.png`)
  → Same change as #09. +0.5 · S
- **[Polish · Typography & copy] The apostrophe is a straight typewriter mark.** Same as #08. (`crops/c_34.png`)
  → Same change as #08. +0.5 · S

## #35 fight_1920x1080 - 9.7 (prev 8.0)
Shows: two companies in a fight, 1920x1080, English. Posed for: the battle screen in a large window.

H 10 · L 10 · C 10 · T 9.0 · Col 9.0 · I 10 · E 10 · A 9.5

Works: panels keep to the corners and the extra room goes to the field.
Fixed since: each card has its own unit; the bars have signs. The formation in use now has a gold frame, but its dots are still dark.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a20_bar.png`)
  → Same change as #13. +1 · M
- **[Minor · Colour & contrast] The formation in use is the hardest one to see.** Same as #20. (`crops/c_35.png`)
  → Same change as #20. +1 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #36 map_1920x1080 - 9.7 (prev 9.6)
Shows: world map further into the campaign, 1920x1080, English. Posed for: the map with more realms.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.0 · I 10 · E 10 · A 10

Works: roads, borders and names stay clear with six realms open.
Fixed since: the stable has its own picture; *Unclaimed* is now *Contested*; no blue pennant on free villages; *Save* is on Cmd+S.

- **[Minor · Colour & contrast] Only colour tells your land from contested land.** Same as #09. (`crops/c_36.png`)
  → Same change as #09. +1 · M
- **[Polish · Consistency] Two headings in one panel have two sizes.** Same as #09. (`crops/a36_panel.png`)
  → Same change as #09. +0.5 · S
- **[Polish · Layout] *Design companies* nearly touches its button's edge.** Same as #09. (`crops/a09_bar.png`)
  → Same change as #09. +0.5 · S
- **[Polish · Typography & copy] The apostrophe is a straight typewriter mark.** Same as #08. (`crops/a36_panel.png`)
  → Same change as #08. +0.5 · S

## #37 title_zh - 9.9 (prev 9.8)
Shows: title screen in Chinese, 1400x840. Posed for: the title in the second language.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I - · E - · A 10

Works: nothing is left in English and the note under the difficulty fits one line.
Fixed since: the setting now has one name, 难度, and box buttons.

- **[Polish · Typography & copy] "Crimson" is not explained.** Same as #01. (`crops/c_37.png`)
  → Same change as #01. +0.5 · S

## #38 settings_zh - 9.8 (new)
Shows: Settings in Chinese, 1400x840. Posed for: settings in the second language.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E - · A 10

Works: all rows are in Chinese and the language choice names each language in itself.

- **[Polish · Layout] The labels sit a little above their controls.** Same as #03. (`crops/c_38.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Typography & copy] Some numbers read like letters.** Same as #03. (`crops/c_38.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/c_38.png`)
  → Same change as #02. +0.5 · S
- **[Polish · Colour & contrast] The wood shows two straight joins.** Same as #02. (`crops/c_38.png`)
  → Same change as #02. +0.5 · S

## #39 map_zh - 9.8 (prev 9.8)
Shows: world map in Chinese, 1400x840. Posed for: the map in the second language.

H 10 · L 10 · C 9.5 · T 10 · Col 9.0 · I 10 · E 10 · A 10

Works: names, text and buttons are all in Chinese and well fitted.
Fixed since: the 地形 sentence fits one line; no blue pennant on free villages; 保存 is on Cmd+S.

- **[Minor · Colour & contrast] Only colour tells your land from contested land.** Same as #09. (`crops/c_flags.png`)
  → Same change as #09. +1 · M
- **[Polish · Consistency] Two headings in one panel have two sizes.** Same as #09. (`crops/c_39.png`)
  → Same change as #09. +0.5 · S

## #40 fight_zh - 9.7 (prev 8.0)
Shows: two companies in a fight, in Chinese, 1400x840. Posed for: the battle screen in the second language.

H 10 · L 10 · C 10 · T 9.0 · Col 9.0 · I 10 · E 10 · A 9.5

Works: orders, states and company names are short and all in Chinese.
Fixed since: both companies have Chinese names and their own pictures; the bars have signs. The formation in use now has a gold frame, but its dots are still dark.

- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/a20_bar.png`)
  → Same change as #13. +1 · M
- **[Minor · Colour & contrast] The formation in use is the hardest one to see.** Same as #20. (`crops/c_40.png`)
  → Same change as #20. +1 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #05. (`crops/a06_obj.png`)
  → Same change as #05. +0.5 · S

## #41 town_muster_zh - 8.0 (prev 9.6)
Shows: Muster tab in Chinese, 1400x840. Posed for: the town panel in the second language.

H 9.5 · L 10 · C 9.5 · T 8.5 · Col 10 · I 9.0 · E 8.0 · A 10

Works: every line fits, and "步兵×4、弓箭手×2" is easy to read.
Fixed since: the soldiers are counted, not repeated; locked companies keep their list; "已建 1/4" explains the places.

- **[Major · Efficiency] A locked company names only one of the buildings it needs.** Same as #16. (`crops/m41_needs.png`)
  → Name every missing building: "Needs a Forge and a Shrine". +2 · S
- **[Minor · Interaction] *Grow to City* is off and the reason is not shown.** Same as #30. (`crops/c_41.png`)
  → Same change as #30. +1 · S
- **[Minor · Typography & copy] The goods in the top bar must be decoded.** Same as #13. (`crops/c_41bar.png`)
  → Same change as #13. +1 · M
- **[Polish · Hierarchy] Different companies wear the same face.** Same as #16. (`crops/c_41.png`)
  → Same change as #16. +0.5 · M
- **[Polish · Typography & copy] A state and an instruction share one line.** Same as #14. (`crops/c_41.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Consistency] *Grow to City* and *Build* share one sign.** Same as #14. (`crops/c_41.png`)
  → Same change as #14. +0.5 · S

## #42 help_zh - 8.0 (new)
Shows: help in battle, in Chinese, 1400x840. Posed for: the long text in the second language.

H 10 · L 9.5 · C 10 · T 10 · Col 10 · I 8.0 · E 9.5 · A 10

Works: clear, natural sentences and good line length.

- **[Major · Interaction] The help page opens over a fight and the bar still says the battle runs.** Same as #31. The clock says 0:07 here and also in #43 and #44, where *Pause* is lit. (`crops/a42_bar.png`)
  → Pause the battle while help is open, as the menu and the designer do, and light *Pause*. If it already waits, show that. +2 · S
- **[Polish · Efficiency] A player in a fight has to scroll for the answer.** Same as #23. (`view/42_help_zh.png`)
  → Same change as #23. +0.5 · M
- **[Polish · Layout] The section headings sit 2 px to the right of the title.** Same as #02. (`crops/c_42.png`)
  → Same change as #02. +0.5 · S

## #43 designer_zh - 9.8 (new)
Shows: Design companies in battle, in Chinese, 1400x840. Posed for: the fullest screen in the second language.

H 10 · L 9.5 · C 10 · T 8.5 · Col 10 · I 10 · E 10 · A 10

Works: every card fits with room to spare, also the names of the elites.

- **[Minor · Typography & copy] The *Elite* column does not say what an elite is.** Same as #24. (`view/43_designer_zh.png`)
  → Same change as #24. +1 · M
- **[Polish · Typography & copy] The "Beats" lines use words that are not on any card.** Same as #24. (`view/43_designer_zh.png`)
  → Same change as #24. +0.5 · S
- **[Polish · Layout] The counter lists do not line up.** Same as #12. (`crops/a43_right.png`)
  → Same change as #12. +0.5 · S

## #44 menu_zh - 9.7 (new)
Shows: game menu in battle, in Chinese, 1400x840. Posed for: the menu in the second language.

H 9.0 · L 9.5 · C 9.5 · T 9.5 · Col 10 · I 10 · E 10 · A 10

Works: all rows, times and buttons fit and nothing is left in English.

- **[Minor · Hierarchy] *Delete* looks the same as *Load* and stands beside it.** Same as #11. (`crops/c_44.png`)
  → Same change as #11. +1 · S
- **[Polish · Typography & copy] Some numbers read like letters.** Same as #03. (`crops/c_44.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Layout] The labels sit a little above their controls.** Same as #03. (`crops/c_44.png`)
  → Same change as #03. +0.5 · S
- **[Polish · Consistency] The way out does not show its key.** Same as #02. (`crops/a03_set.png`)
  → Same change as #02. +0.5 · S

## Top changes
1. **Name every building a locked company needs.** "Needs a Forge and a Shrine". This is the only finding that makes a player spend gold on a wrong guess. Lifts #16, #17, #30, #41 · S
2. **Pause the battle while help is open, as the menu and the designer do.** Lifts #31, #42 · S
3. **Make the goods bar speak plainly.** Show what a missing good costs in gold, and a single dim 0 for goods not in use. Lifts #13, #14, #15, #16, #17, #18, #19, #20, #21, #27, #28, #29, #30, #35, #40, #41 · M
4. **Draw the dots of the formation in use in gold or cream.** Lifts #20, #21, #29, #35, #40 · S
5. **Give contested realms their own flag shape and sign.** Keep the star for your own realms. Lifts #09, #10, #34, #36, #39 · M

Next in line, also small: a quiet *Delete* in the save rows (#11, #22, #32, #44) and full-height figures for all numbers (#03, #11, #17, #22, #32, #38, #44).
