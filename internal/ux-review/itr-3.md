# UX review: itr-3  (2026-12-16)

> **Checked against the game afterwards, by the implementor.** The scores are the reviewer's and were not changed.
> - Fixed after this report: the dials on parchment, the town's name under the engineers, the outpost's price in the strip, the menu's lower edge, and
>   the *Nightblade* card. New photographs are in `shots/ux-review/itr-4`; nobody has scored them.
> - Left for the owner: marking which soldiers belong to which company, and *Load a save* after a defeat.

Immortal, a fantasy real-time strategy game. 44 screenshots, third round, same file names and numbers as the second round.
Viewing copies and crops are in `shots/ux-review/itr-3-work/`; paths such as `crops/...` and `view/...` below start there. Sizes are in logical px (file pixels ÷ 2).
Every shot was scored on its own before the second report was opened. That report was then used only for *Prev*, *Fixed since* and the notes on what is still open; no score was changed after that.

Not counted: black unexplored land and dimmed land out of sight (fog of war); fights staged beside the town; victory and defeat forced at once, so the clock is early and goals may be unticked; made-up portraits and place names; tooltips shown without the pointer (#15, #17); everything the owner has already decided (dots-only formation buttons, bare title screen, hidden lands on the map, hidden locked units in the map's designer, two orders only in combat, a notice that offers to resume, no warning for leaving supply, the small talking head, the floating map panel and corner menu bar, the shield on the exact middle of the company, which stays put in a fight).

Coverage, not shown by any image:
- Tooltips of the flag button, a formation button, gold, a good that is bought with gold, a locked unit, greyed *Rout* and greyed *Delete*; hover, pressed and keyboard-focus states.
- What follows a click on *Replace*, *Delete*, *Disband* and *Abandon outpost* (is there a second question?).
- The title screen with a save to continue; *Load a save* with full rows; a failed save or load.
- A company out of supply, below strength, routing or at low morale; six or more companies selected.
- A lost campaign battle; a village and a City panel; an enemy town selected; settlers placing a village; an outpost in a forbidden place.
- The lower half of the help page; Chinese at 1024x640; a story page, a speaker and the end banners in Chinese.

Out of reach of any image: screen-reader labels, tab order, sound, movement, and whether settings are kept after a restart.
Claimed but not visible: none (no list of changes came with the images).

Unsure, please check:
- #05: *Play* is lit and the clock shows 0:01 during the talk. If the battle already waits, only the sign in the bar is wrong.
- #14 and others: it could not be seen if +48 is the income after the -16 of stone and wood. #14 to #28 suggest it is: when stone went from -16 to -32, gold went from +48 to +32.
- #29, #35, #40: the ring of one rider lies to the right of his horse. It may be one frame of a charge, so it was not counted.
- #20 and others: the card of *Ashen Levy* shows a spearman, while the design *Levy* is made of Footmen (#24). It may come from the staging, so it was not counted.
- #18: *Withdraw* can be pressed while the company is at rest beside its town. It is not clear what it would do there.

No finding is a Blocker or a Major. No shot scores under 9.5. Two choices of grade are worth knowing: the label under the engineers (#27) and the long line on *Nightblade* (#33) are both small overlaps. They are Minor, not Major, because all that the player needs can still be read.

The score line uses H hierarchy, L layout, C consistency, T typography and copy, Col colour and contrast, I interaction, E efficiency, A accessibility; "-" means not applicable.

| Shot | Shows | Score | Prev | Findings |
|---|---|---|---|---|
| #01 title | title screen, first visit | 10 | 9.9 | none |
| #02 title_help | *How to play* from the title screen | 9.9 | 9.4 | 1 Polish |
| #03 settings | Settings from the title screen | 9.9 | 9.7 | 1 Polish |
| #04 load_empty | *Load a save* with no saves | 9.9 | 9.8 | 1 Polish |
| #05 first_battle_talk | the first campaign battle with a speaker | 9.9 | 9.7 | 1 Polish |
| #06 first_battle | the first battle after the talk, nothing selected | 9.9 | 9.9 | 1 Polish |
| #07 victory_campaign | a campaign battle is won | 9.9 | 10 | 1 Polish |
| #08 story_page | a story page over the world map | 9.9 | 9.8 | 1 Polish |
| #09 map_open_realm | world map, a realm that can be marched on | 9.9 | 9.7 | 1 Polish |
| #10 map_own_realm | world map, a realm already won | 9.9 | 9.7 | 2 Polish |
| #11 map_menu | game menu over the world map | 9.7 | 9.5 | 1 Minor, 3 Polish |
| #12 map_designer | Design companies from the world map | 9.9 | 9.6 | 2 Polish |
| #13 battle_start | a single match in its first second | 9.9 | 9.7 | 2 Polish |
| #14 town_panel | the home town, Build tab | 9.8 | 9.7 | 3 Polish |
| #15 town_tip | the tooltip of *Grow to City* | 9.7 | 9.6 | 4 Polish |
| #16 town_muster | the home town, Muster tab | 9.8 | 8.0 | 3 Polish |
| #17 goods_tip | the tooltip of iron in the top bar | 9.7 | 8.0 | 4 Polish |
| #18 company_idle | one company at rest | 9.9 | 9.7 | 2 Polish |
| #19 march_aim | March pressed, waiting for a place | 9.8 | 9.7 | 3 Polish |
| #20 fight | two companies in a fight | 9.7 | 9.7 | 1 Minor, 2 Polish |
| #21 paused | the same fight, paused | 9.7 | 9.7 | 1 Minor, 2 Polish |
| #22 battle_menu | game menu in battle | 9.7 | 9.6 | 1 Minor, 3 Polish |
| #23 help | help in battle | 9.9 | 9.9 | 1 Polish |
| #24 designer | Design companies in battle | 9.9 | 9.7 | 2 Polish |
| #25 victory | a single match is won | 9.9 | 10 | 1 Polish |
| #26 defeat | a single match is lost | 9.8 | 9.9 | 1 Minor, 1 Polish |
| #27 outpost_place | engineers choosing where an outpost will stand, paused | 9.6 | 9.5 | 2 Minor, 3 Polish |
| #28 outpost_panel | a finished outpost | 9.9 | 9.7 | 2 Polish |
| #29 fight_1024x640 | two companies in a fight, small window | 9.7 | 9.7 | 1 Minor, 2 Polish |
| #30 town_muster_1024x640 | Muster tab, small window | 9.8 | 8.0 | 4 Polish |
| #31 help_1024x640 | help in battle, small window | 9.9 | 8.0 | 1 Polish |
| #32 menu_1024x640 | game menu in battle, small window | 9.6 | 9.6 | 2 Minor, 3 Polish |
| #33 designer_1024x640 | Design companies in battle, small window | 9.8 | 9.6 | 1 Minor, 2 Polish |
| #34 map_1024x640 | world map with an open realm, small window | 9.9 | 9.7 | 1 Polish |
| #35 fight_1920x1080 | two companies in a fight, large window | 9.7 | 9.7 | 1 Minor, 2 Polish |
| #36 map_1920x1080 | world map further into the campaign, large window | 9.9 | 9.7 | 2 Polish |
| #37 title_zh | title screen in Chinese | 10 | 9.9 | none |
| #38 settings_zh | Settings in Chinese | 9.9 | 9.8 | 1 Polish |
| #39 map_zh | world map in Chinese | 9.9 | 9.8 | 1 Polish |
| #40 fight_zh | two companies in a fight, in Chinese | 9.7 | 9.7 | 1 Minor, 3 Polish |
| #41 town_muster_zh | Muster tab in Chinese, during a fight | 9.8 | 8.0 | 3 Polish |
| #42 help_zh | help in battle, in Chinese | 9.8 | 8.0 | 3 Polish |
| #43 designer_zh | Design companies in battle, in Chinese | 9.9 | 9.8 | 2 Polish |
| #44 menu_zh | game menu in battle, in Chinese | 9.7 | 9.7 | 1 Minor, 3 Polish |

## #01 title - 10 (prev 9.9)
Shows: title screen, first visit, 1400x840, English. Posed for: the first screen a new player sees.

H 10 · L 10 · C 10 · T 10 · Col 10 · I - · E 10 · A -

Works: one gold button, a strong picture, and a setting that says what it does in one sentence. Nothing to change.
Fixed since: the note now says "The enemy", not "Crimson".

## #02 title_help - 9.9 (prev 9.4)
Shows: *How to play* from the title screen, 1400x840, English. Posed for: reading the rules before playing.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A -

Works: clear groups, bold first words and a way to jump to a part.
Fixed since: the help now gives both ways to win; headings share the title's left edge; the title has its line; *Back* shows Esc; the joins in the wood are gone.

- **[Polish · Interaction] The links at the top of the help do not show where you are.** *Orders*, *Combat* and the rest all look the same, like five action buttons. After a jump or some scrolling nothing marks the part in view. (`crops/02_bottom.png`, `view/23_help.png`)
  → Mark the part in view the way the town tabs do: a pale fill (a gilt frame on the wood page) on that link, and let the mark follow the scrolling. +0.5 · S

## #03 settings - 9.9 (prev 9.7)
Shows: Settings from the title screen, 1400x840, English. Posed for: the sound dials.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A 9.5

Works: every row has its label in one column and the chosen option is plain to see.
Fixed since: labels are centred on their controls; numbers are full height; *Back* shows Esc; the joins in the wood are gone.

- **[Polish · Accessibility] The round handle of the sound dials is small.** The handle is 20 px wide and the track 8 px high; the rubric asks for 24 px. (The area that takes the click may be larger; a still cannot show it.) (`crops/22_settings.png`)
  → Draw the handle 24 px wide and let a click anywhere on a 24 px high strip move it. +0.5 · S

## #04 load_empty - 9.9 (prev 9.8)
Shows: *Load a save* with no saves, 1400x840, English. Posed for: the empty state.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I - · E 10 · A 10

Works: it says plainly that nothing is saved, and where; the other way in is right below.
Fixed since: one header on all title pages; *Back* shows Esc; the joins in the wood are gone.

- **[Polish · Typography & copy] The empty state does not say how a save comes to be here.** "Nothing is saved in this browser yet." tells what is, not what happens next. A new player may worry that saving is their job. (`view/04_load_empty.png`)
  → Write "Nothing is saved in this browser yet. The game saves itself as you play.", if that is true. +0.5 · S

## #05 first_battle_talk - 9.9 (prev 9.7)
Shows: the first campaign battle with a speaker, 1400x840, English. Posed for: the speaker in the corner.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A -

Works: a lovely portrait, a short line and a clear *Next Enter*.
Fixed since: *Objectives* and the ring now wait until the talk is over.

- **[Polish · Interaction] It is not clear if the battle waits while the speaker talks.** The clock shows 0:01 and *Play* is lit during the talk. A new player cannot tell if reading costs time. (`view/05_first_battle_talk.png`)
  → If the battle waits, light *Pause* until the last speech is over. If it does not, let it wait. +0.5 · S

## #06 first_battle - 9.9 (prev 9.9)
Shows: the first battle after the talk, nothing selected, 1400x840, English. Posed for: what a new player does first.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A 9.5

Works: two steps in plain words, and a broken ring that marks the company to click.
Fixed since: the hint ring is now broken, so it no longer looks like a selection.

- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** The only visible sign is a dash about 11 x 2 px with no edge. (The area that takes the click may be larger.) (`crops/06_obj.png`)
  → Draw it as a 24 px button with a thin gilt edge, like the small buttons in the top bar. +0.5 · S

## #07 victory_campaign - 9.9 (prev 10)
Shows: a campaign battle is won, 1400x840, English. Posed for: what the player has gained.

H 10 · L 10 · C 9.5 · T 10 · Col 10 · I 10 · E 10 · A -

Works: the banner, one sentence, six new things with pictures and one gold button.

- **[Polish · Consistency] This way out does not show its key.** *Next Enter*, *Back Esc*, *Cancel Esc*, *Resume Space* and the help page's *Back to the field Esc* print their key. The single gold button here does the same job and prints none. (`view/07_victory_campaign.png`)
  → Print the key in small letters on the gold button: *Esc* on the game menu, *Enter* on the story page and the victory banner, if those keys work there. +0.5 · S

## #08 story_page - 9.9 (prev 9.8)
Shows: a story page over the world map, 1400x840, English. Posed for: telling the next part of the story.

H 10 · L 10 · C 9.5 · T 10 · Col 10 · I - · E 10 · A -

Works: short text in calm book type, with the two realms it names in sight behind it.
Fixed since: the apostrophe is curved.

- **[Polish · Consistency] This way out does not show its key.** Same as #07. (`view/08_story_page.png`)
  → Same change as #07. +0.5 · S

## #09 map_open_realm - 9.9 (prev 9.7)
Shows: world map, a realm that can be marched on, 1400x840, English. Posed for: deciding where to go next.

H 9.5 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A -

Works: the chosen realm glows, the panel says why to go and what is won, and *March* is the one gold button.
Fixed since: contested realms have a shield with crossed swords; the headings have one size; *Design companies* has room; the apostrophe is curved.

- **[Polish · Hierarchy] The borders of the realms look rough up close.** The white and brown coast lines go in small steps, like stairs, beside smooth painted land. Between Westhold and Fenwater two slivers of sea with hard white rims look like holes in the map. (`crops/09_border.png`, `crops/36_border.png`)
  → Draw the borders with smooth edges at double resolution, and fill the two slivers with land or make them one clear bay. +0.5 · M

## #10 map_own_realm - 9.9 (prev 9.7)
Shows: world map, a realm already won, 1400x840, English. Posed for: the panel of an owned realm.

H 9.5 · L 9.5 · C 10 · T 10 · Col 10 · I 10 · E 10 · A -

Works: *Yours* in blue matches the plate, and the panel now points onward.
Fixed since: contested realms have their own sign; there are links to the next realms; *Design companies* has room; the apostrophe is curved.

- **[Polish · Hierarchy] The borders of the realms look rough up close.** Same as #09. (`view/10_map_own_realm.png`)
  → Same change as #09. +0.5 · M
- **[Polish · Layout] The two links break badly.** *Fenwater* drops alone to a second line and leaves a comma behind. (`crops/10_links.png`)
  → Put "March on next" on its own line as a heading like *Unlocked*, with the two names on the line below. +0.5 · S

## #11 map_menu - 9.7 (prev 9.5)
Shows: game menu over the world map, 1400x840, English. Posed for: saving, loading and the sound dials.

H 10 · L 10 · C 9.5 · T 10 · Col 8.5 · I 10 · E 10 · A 9.5

Works: full facts in each save row, a quiet *Delete* set apart, and a gold way back.
Fixed since: *Delete* is quiet and stands apart; "realms" is used here too; numbers are full height; labels are centred.

- **[Minor · Colour & contrast] On parchment the sound dials stress the wrong half.** The filled part is gold on parchment (1.57:1) and nearly fades away, while the empty part is almost black (13.8:1). At a glance Music at 60 reads as a dark bar of 40. On the wood of the Settings page the same dial is right. (`crops/22_settings.png`)
  → On parchment, fill the dial with the dark red-brown of the chosen buttons and make the empty part pale tan with a thin brown edge. +1 · S
- **[Polish · Colour & contrast] The edges of the choices not taken are faint.** The thin edge of *Easy* and *Hard* measures 1.6:1 to 2.2:1; 3:1 is the aim for the edge of a control. The words read well, so it is only a small point. (`crops/22_settings.png`)
  → Darken the thin edge to the brown used around *Delete* (3.1:1). +0.5 · S
- **[Polish · Consistency] This way out does not show its key.** Same as #07. (`view/11_map_menu.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Accessibility] The round handle of the sound dials is small.** Same as #03. (`view/11_map_menu.png`)
  → Same change as #03. +0.5 · S

## #12 map_designer - 9.9 (prev 9.6)
Shows: Design companies from the world map, 1400x840, English. Posed for: the designer early on, with one unit known.

H 10 · L 9.5 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A 10

Works: the field with the enemy at the top explains itself, and the hint now fits what the player has.
Fixed since: the field no longer asks for a unit the player lacks; the note names engineers; the counter lists line up; *Upkeep* is one line.

- **[Polish · Layout] The note about more units is far from the list it explains.** The list ends after one row. The note sits about 450 px lower, at the foot of an empty board. (`view/12_map_designer.png`)
  → Put the note directly under the last unit. +0.5 · S
- **[Polish · Interaction] *Delete* is greyed and nothing says why.** It is probably because this is the only company, but the player must guess. A tooltip may say so; no shot shows it. (`crops/12_bottom.png`)
  → Give it the tooltip "You need at least one company." +0.5 · S

## #13 battle_start - 9.9 (prev 9.7)
Shows: a single match in its first second, 1400x840, English. Posed for: the opening view.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I - · E 10 · A 9.5

Works: the town, the company and the goal are in sight at once, and goods not in use are dim.
Fixed since: goods now show their cost in gold; unused goods are dim with one 0; free places have an empty shield; the hint ring is broken.

- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** The bar shows "+48" beside the gold and "-16" with a coin beside stone and wood. A player can not tell if the income is 48, or 48 less 32. (`crops/13_topbar.png`)
  → Begin the gold tooltip with "+48 per minute after all costs", with the costs listed below it. The bar itself can stay. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/13_battle_start.png`)
  → Same change as #06. +0.5 · S

## #14 town_panel - 9.8 (prev 9.7)
Shows: the home town, Build tab, 1400x840, English. Posed for: choosing what to build.

H 10 · L 10 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E 10 · A -

Works: each row has a picture, what it gives per minute and its price on one steady grid.
Fixed since: the rally hint is now a flag button; *Build* has a hammer; goods show their cost in gold.

- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/14_town_panel.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Consistency] The flag button has no word, and the flag has three meanings.** Here it stands alone in the corner of the town panel. On a company's card the same flag marks morale, and in the designer it stands on *New*. (`crops/14_panel.png`, `crops/18_card.png`)
  → Use a sign of its own for the rally point, such as a flag planted in a ring, as the march marker on the field has (#19). Keep the plain flag for morale and put a plus on *New*. +0.5 · S
- **[Polish · Colour & contrast] The edges of the rows that can be clicked are faint.** The thin edge of each row measures 2.1:1; 3:1 is the aim for the edge of a control. The picture and the price still make the row clear. (`crops/14_panel.png`)
  → Darken the thin edge, as for the choices in the game menu. +0.5 · S

## #15 town_tip - 9.7 (prev 9.6)
Shows: the tooltip of *Grow to City*, 1400x840, English. Posed for: what growing the town brings.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E 10 · A -

Works: short lines, gains first, then the cost that stays.
Fixed since: the run-on sentence is now a list; the rally hint left the status line; *Build* has a hammer; goods show their cost in gold.

- **[Polish · Layout] The tooltip lies over the top bar and starts above its button.** Its top edge covers about 9 px of the bar, below the clock, while the button it explains is 160 px lower. (`crops/15_tip.png`)
  → Line the tooltip up with *Grow to City*, with its left side still beside the panel, so it stays clear of the bar. +0.5 · S
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/15_town_tip.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Consistency] The flag button has no word, and the flag has three meanings.** Same as #14. (`view/15_town_tip.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Colour & contrast] The edges of the rows that can be clicked are faint.** Same as #14. (`view/15_town_tip.png`)
  → Same change as #14. +0.5 · S

## #16 town_muster - 9.8 (prev 8.0)
Shows: the home town, Muster tab, 1400x840, English. Posed for: buying a company.

H 10 · L 10 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E 10 · A -

Works: what can be bought is clear at a glance, and each locked company names all it needs (6:1 contrast).
Fixed since: the Major is gone: "Needs a Forge and a Shrine"; companies have their own pictures; *Build* has a hammer; goods show their cost in gold.

- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/16_town_muster.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Consistency] The flag button has no word, and the flag has three meanings.** Same as #14. (`view/16_town_muster.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Colour & contrast] The edges of the rows that can be clicked are faint.** Same as #14. (`view/16_town_muster.png`)
  → Same change as #14. +0.5 · S

## #17 goods_tip - 9.7 (prev 8.0)
Shows: the tooltip of iron in the top bar, 1400x840, English. Posed for: explaining one good.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E 10 · A -

Works: it opens right under its sign and says how to get iron.
Fixed since: the Major is gone: all missing buildings are named; the tooltip says what to build; the zeros read as numbers; companies have their own pictures.

- **[Polish · Layout] The tooltip breaks in a poor place.** "A" ends the first line and "Forge makes it." stands alone on the second, with half the box empty. (`crops/17_tip.png`)
  → Put the second sentence on its own line: "Iron: none made and none needed yet." / "A Forge makes it." +0.5 · S
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/17_goods_tip.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Consistency] The flag button has no word, and the flag has three meanings.** Same as #14. (`view/17_goods_tip.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Colour & contrast] The edges of the rows that can be clicked are faint.** Same as #14. (`view/17_goods_tip.png`)
  → Same change as #14. +0.5 · S

## #18 company_idle - 9.9 (prev 9.7)
Shows: one company at rest, 1400x840, English. Posed for: the card and the orders.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I 10 · E 10 · A 9.5

Works: orders have a sign, a word and a key, and every selected soldier has a ring.
Fixed since: *Disband* is now quiet; goods show their cost in gold. *Rout* is still grey; its reason can only be in a tooltip, so it is under Coverage.

- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/18_company_idle.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/18_company_idle.png`)
  → Same change as #06. +0.5 · S

## #19 march_aim - 9.8 (prev 9.7)
Shows: March pressed, waiting for a place, 1400x840, English. Posed for: the aiming state.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I 9.5 · E 10 · A 9.5

Works: the strip, the dashed line and the flag say what is awaited and how to stop.
Fixed since: *Disband* is now quiet; goods show their cost in gold.

- **[Polish · Interaction] Two gold buttons have two meanings.** *March* is gold because it waits for a click; formation 1 is gold because it is in use. They are one above the other and look the same. (`crops/19_orders.png`)
  → Show the formation in use with gold dots and a gold frame on dark, as it already looks in a fight (#20). Keep the full gold fill for the order that waits. +0.5 · S
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/19_march_aim.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/19_march_aim.png`)
  → Same change as #06. +0.5 · S

## #20 fight - 9.7 (prev 9.7)
Shows: two companies in a fight, 1400x840, English. Posed for: reading a fight.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I 9.0 · E 10 · A 9.5

Works: the two sides differ in colour and shield shape, and the only two possible orders stand out.
Fixed since: the dots of the formation in use are gold; goods show their cost in gold.

- **[Minor · Interaction] With two companies selected, nothing shows which soldiers belong to which.** Every ring is the same pale gold. The shields stay where the companies stood, 100 px or more from most of their soldiers, so they do not help. A player who wants to pull out only the weaker company can not see who would leave. (`crops/20_melee.png`)
  → When the pointer is on a card or a shield, brighten the rings of that company and draw a thin line from its shield to its captain. The shield itself stays where it is. +1 · M · depends on a decision: whether to show it on hover only or always
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/20_fight.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/20_fight.png`)
  → Same change as #06. +0.5 · S

## #21 paused - 9.7 (prev 9.7)
Shows: the same fight, paused, 1400x840, English. Posed for: the pause notice.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I 9.0 · E 10 · A 9.5

Works: a slim strip with one gold button and its key; the field stays free.
Fixed since: the dots of the formation in use are gold; goods show their cost in gold.

- **[Minor · Interaction] With two companies selected, nothing shows which soldiers belong to which.** Same as #20. (`view/21_paused.png`)
  → Same change as #20. +1 · M
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/21_paused.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/21_paused.png`)
  → Same change as #06. +0.5 · S

## #22 battle_menu - 9.7 (prev 9.6)
Shows: game menu in battle, 1400x840, English. Posed for: the sound dials in battle.

H 10 · L 10 · C 9.5 · T 10 · Col 8.5 · I 10 · E 10 · A 9.5

Works: saves and settings in one place, in the same order as on the map.
Fixed since: *Delete* is quiet and stands apart; numbers are full height; labels are centred.

- **[Minor · Colour & contrast] On parchment the sound dials stress the wrong half.** Same as #11. (`view/22_battle_menu.png`)
  → Same change as #11. +1 · S
- **[Polish · Colour & contrast] The edges of the choices not taken are faint.** Same as #11. (`view/22_battle_menu.png`)
  → Same change as #11. +0.5 · S
- **[Polish · Consistency] This way out does not show its key.** Same as #07. (`view/22_battle_menu.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Accessibility] The round handle of the sound dials is small.** Same as #03. (`view/22_battle_menu.png`)
  → Same change as #03. +0.5 · S

## #23 help - 9.9 (prev 9.9)
Shows: help in battle, 1400x840, English. Posed for: finding an answer in a fight.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A -

Works: red lead words, jump links at the top, and a fixed gold way back with its key.
Fixed since: a click now jumps to a part; headings share the title's left edge.

- **[Polish · Interaction] The links at the top of the help do not show where you are.** Same as #02. (`view/23_help.png`)
  → Same change as #02. +0.5 · S

## #24 designer - 9.9 (prev 9.7)
Shows: Design companies in battle, 1400x840, English. Posed for: building a company from all units.

H 10 · L 9.5 · C 9.5 · T 10 · Col 10 · I 10 · E 10 · A 10

Works: list, field and summary read left to right, and *Muster at Aldermoor* saves a trip.
Fixed since: "Beats ..." uses names that are on the cards; *Elite* says "stronger, costs more"; the counter lists line up; *Upkeep* is one line.

- **[Polish · Consistency] A locked elite has no price.** *Vanguard* and *Halberdier* show theirs, and every locked unit in the left column shows a grey price. *Ironguard*, *Knight* and the others say only what they need. (`crops/24_left.png`)
  → Show the grey price on locked elites too, in the same corner as on the left cards. +0.5 · S
- **[Polish · Layout] The headings and the full cards are not set evenly.** The note of *Front line* is beside its heading, the note of *Elite* is under it. On the locked cards three lines nearly touch the top and bottom edges, while the cards above have room. (`crops/24_left.png`)
  → Put both notes under their headings, and set the name a little higher and the lines closer so each card keeps 6 px of room. +0.5 · S

## #25 victory - 9.9 (prev 10)
Shows: a single match is won, 1400x840, English. Posed for: the end of a match.

H 10 · L 10 · C 9.5 · T 10 · Col 10 · I 10 · E 10 · A -

Works: a proud banner, one sentence, the goal ticked behind it, and three clear buttons.

- **[Polish · Consistency] One action has two names.** The button reads *Same map again* after a victory and *Try this map again* after a defeat. (`view/25_victory.png`, `crops/26_banner.png`)
  → Use *Play this map again* on both. +0.5 · S

## #26 defeat - 9.8 (prev 9.9)
Shows: a single match is lost, 1400x840, English. Posed for: the end of a match.

H 10 · L 10 · C 9.5 · T 10 · Col 10 · I 10 · E 9.0 · A -

Works: the torn banner tells the result before the word does, and another try is the gold button.
Fixed since: the gold button now plays the lost map again. The other half of the old advice, loading a save, is still open.

- **[Minor · Efficiency] A lost match offers no way back to a save.** The game keeps an autosave, a quick save and four slots, but the three buttons only start over or leave. To load, the player must go to the title screen, then Settings, then *Load a save*. (`crops/26_banner.png`)
  → Add a quiet *Load a save* button after *Try this map again*, shown only when a save of this match exists. +1 · M · depends on a decision: whether a lost match may be taken back
- **[Polish · Consistency] One action has two names.** Same as #25. (`view/26_defeat.png`)
  → Same change as #25. +0.5 · S

## #27 outpost_place - 9.6 (prev 9.5)
Shows: engineers choosing where an outpost will stand, paused, 1400x840, English. Posed for: the placing state.

H 10 · L 9.0 · C 10 · T 8.5 · Col 10 · I 9.5 · E 10 · A 9.5

Works: the ghost building, the wide ring and the strip say what, where and for how much.
Fixed since: the upkeep now has its word and "per minute"; free places have an empty shield; *Disband* is quiet; goods show their cost in gold.

- **[Minor · Layout] The town's name and the engineers' bars lie on top of each other.** The engineers stand on the label of Aldermoor. The name fades, but their bars cut through its letters, so neither is clear. (`crops/27_place.png`)
  → Hide the name fully while a company stands on it, or move it below the town. +1 · S
- **[Minor · Typography & copy] The upkeep is in warning red, but the reason is missing.** "Upkeep: 2 stone per minute" is pale red beside a price of 100. Stone is at 0, so the true cost is 16 gold per minute, as the finished outpost says (#28). The player learns this only after paying. (`crops/27_place.png`)
  → Write "Upkeep: 2 stone per minute (no stone: 16 gold)". Use red only when stone is short, and cream when it is not. +1 · S
- **[Polish · Interaction] The two green rings are not explained.** The small ring and the wide ring have the same colour and weight. A new player can not tell which one is the supply the outpost will give. (`crops/27_place.png`)
  → Draw the wide ring in the dashed style of the supply border, and put the small word "Supply" on it. +0.5 · S
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/27_outpost_place.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/27_outpost_place.png`)
  → Same change as #06. +0.5 · S

## #28 outpost_panel - 9.9 (prev 9.7)
Shows: a finished outpost, 1400x840, English. Posed for: the outpost panel.

H 10 · L 10 · C 9.5 · T 9.5 · Col 10 · I 10 · E 10 · A -

Works: a short panel that says the true cost, and one smooth border round both places.
Fixed since: the warning now says 16 gold per minute; free places have an empty shield; goods show their cost in gold.

- **[Polish · Consistency] The pond above the outpost looks like a blue button.** It is a perfect flat disc with no bank and no ripples, unlike the rest of the painted land. (`crops/28_panel.png`)
  → Give small ponds an uneven edge, a sandy bank and the ripples of the other water. +0.5 · M
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/28_outpost_panel.png`)
  → Same change as #13. +0.5 · S

## #29 fight_1024x640 - 9.7 (prev 9.7)
Shows: two companies in a fight, small window, 1024x640, English. Posed for: the battle screen in a small window.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I 9.0 · E 10 · A 9.5

Works: every panel fits and the fight keeps the middle of the window.
Fixed since: the dots of the formation in use are gold; goods show their cost in gold.

- **[Minor · Interaction] With two companies selected, nothing shows which soldiers belong to which.** Same as #20. (`view/29_fight_1024x640.png`)
  → Same change as #20. +1 · M
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/29_fight_1024x640.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/29_fight_1024x640.png`)
  → Same change as #06. +0.5 · S

## #30 town_muster_1024x640 - 9.8 (prev 8.0)
Shows: Muster tab, small window, 1024x640, English. Posed for: the long town panel in a small window.

H 10 · L 9.5 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E 10 · A 10

Works: *Design companies* stays in view, and *Grow to City* says "31 more needed".
Fixed since: the Major is gone: all missing buildings are named; the reason *Grow to City* is off is shown; companies have their own pictures; *Build* has a hammer.

- **[Polish · Layout] The scroll bar is pressed against the frame.** It has no room on its right, and its edge runs into the dark frame, so it looks cut off. The help page's bar stands free. (`crops/30_scroll.png`)
  → Move the bar 6 px in from the frame. +0.5 · S
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/30_town_muster_1024x640.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Consistency] The flag button has no word, and the flag has three meanings.** Same as #14. (`view/30_town_muster_1024x640.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Colour & contrast] The edges of the rows that can be clicked are faint.** Same as #14. (`view/30_town_muster_1024x640.png`)
  → Same change as #14. +0.5 · S

## #31 help_1024x640 - 9.9 (prev 8.0)
Shows: help in battle, small window, 1024x640, English. Posed for: the long text in a small window.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 9.5 · E 10 · A 10

Works: the title, the links and the way back stay fixed, and the text keeps its size.
Fixed since: the Major is gone: *Pause* is lit behind the page; a click now jumps to a part; headings share the title's left edge.

- **[Polish · Interaction] The links at the top of the help do not show where you are.** Same as #02. (`view/31_help_1024x640.png`)
  → Same change as #02. +0.5 · S

## #32 menu_1024x640 - 9.6 (prev 9.6)
Shows: game menu in battle, small window, 1024x640, English. Posed for: the longest dialog in a small window.

H 10 · L 9.0 · C 9.5 · T 10 · Col 8.5 · I 10 · E 10 · A 9.5

Works: the two main buttons stay in view, and all rows keep their size.
Fixed since: *Delete* is quiet and stands apart; numbers are full height; the buttons end on the same edge as the rows. The missing fade is still open and is graded higher here.

- **[Minor · Layout] It is easy to miss that the menu goes on.** The list ends in a clean gap after *Music*. The scroll bar is a thin gold line that melts into the gold frame. Sound effects, Scrolling and Language are below and nothing points to them. (`crops/32_scroll.png`)
  → Use the help page's scroll bar, set 12 px in from the frame, and fade the lower edge of the list so a cut row shows. +1 · S
- **[Minor · Colour & contrast] On parchment the sound dials stress the wrong half.** Same as #11. (`view/32_menu_1024x640.png`)
  → Same change as #11. +1 · S
- **[Polish · Colour & contrast] The edges of the choices not taken are faint.** Same as #11. (`view/32_menu_1024x640.png`)
  → Same change as #11. +0.5 · S
- **[Polish · Consistency] This way out does not show its key.** Same as #07. (`view/32_menu_1024x640.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Accessibility] The round handle of the sound dials is small.** Same as #03. (`view/32_menu_1024x640.png`)
  → Same change as #03. +0.5 · S

## #33 designer_1024x640 - 9.8 (prev 9.6)
Shows: Design companies in battle, small window, 1024x640, English. Posed for: the fullest screen in a small window.

H 10 · L 9.0 · C 9.5 · T 10 · Col 10 · I 10 · E 9.5 · A 10

Works: sixteen units, the field and the summary, all without scrolling.
Fixed since: *Archer* has room beside its price; *Elite* has its note; the counter lists line up.

- **[Minor · Layout] One line is too long for its card.** "Needs a Hideout" on *Nightblade* runs over the card's inner line and touches the outer edge. All letters can still be read. (`crops/33_left.png`)
  → Make the elite column 12 px wider and take it from the field, or make the picture a little smaller. +1 · S
- **[Polish · Efficiency] Locked units lose the line that says what they are for.** At 1400 wide *Shieldbearer* says what it beats and what it needs. Here only the need is left, so the player can not judge which building is worth it. (`crops/33_left.png`)
  → Show "Beats ..." in the tooltip of every locked card, or keep it and show the need as a small picture of the building. +0.5 · M
- **[Polish · Consistency] A locked elite has no price.** Same as #24. (`view/33_designer_1024x640.png`)
  → Same change as #24. +0.5 · S

## #34 map_1024x640 - 9.9 (prev 9.7)
Shows: world map with an open realm, small window, 1024x640, English. Posed for: the map in a small window.

H 9.5 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A 10

Works: the map, the panel and the bar fit without touching.
Fixed since: contested realms have their own sign; the headings have one size; *Design companies* has room; the apostrophe is curved.

- **[Polish · Hierarchy] The borders of the realms look rough up close.** Same as #09. (`view/34_map_1024x640.png`)
  → Same change as #09. +0.5 · M

## #35 fight_1920x1080 - 9.7 (prev 9.7)
Shows: two companies in a fight, large window, 1920x1080, English. Posed for: the battle screen in a large window.

H 10 · L 10 · C 10 · T 9.5 · Col 10 · I 9.0 · E 10 · A 9.5

Works: panels keep to the corners and the extra room goes to the field.
Fixed since: the dots of the formation in use are gold; goods show their cost in gold.

- **[Minor · Interaction] With two companies selected, nothing shows which soldiers belong to which.** Same as #20. (`crops/35_fight.png`)
  → Same change as #20. +1 · M
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/35_fight_1920x1080.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/35_fight_1920x1080.png`)
  → Same change as #06. +0.5 · S

## #36 map_1920x1080 - 9.9 (prev 9.7)
Shows: world map further into the campaign, large window, 1920x1080, English. Posed for: the map with more realms.

H 9.5 · L 9.5 · C 10 · T 10 · Col 10 · I 10 · E 10 · A 10

Works: roads, flags and names stay clear with six realms open.
Fixed since: contested realms have their own sign; the headings have one size; *Design companies* has room; the apostrophe is curved.

- **[Polish · Hierarchy] The borders of the realms look rough up close.** Same as #09. (`view/36_map_1920x1080.png`)
  → Same change as #09. +0.5 · M
- **[Polish · Layout] The tiles and the button do not share an edge.** Two tiles start at the left and leave a gap on the right, while *March* is in the middle. (`crops/36_panel.png`)
  → Make *March* as wide as the text column in every realm panel. +0.5 · S

## #37 title_zh - 10 (prev 9.9)
Shows: title screen in Chinese, 1400x840, Chinese. Posed for: the title in the second language.

H 10 · L 10 · C 10 · T 10 · Col 10 · I - · E 10 · A 10

Works: nothing is left in English and the note fits one line. Nothing to change.
Fixed since: the note now says 敌人, not the enemy's colour name.

## #38 settings_zh - 9.9 (prev 9.8)
Shows: Settings in Chinese, 1400x840, Chinese. Posed for: settings in the second language.

H 10 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A 9.5

Works: all rows are in Chinese and each language is named in itself.
Fixed since: labels are centred; numbers are full height; 返回 shows Esc; the joins in the wood are gone.

- **[Polish · Accessibility] The round handle of the sound dials is small.** Same as #03. (`view/38_settings_zh.png`)
  → Same change as #03. +0.5 · S

## #39 map_zh - 9.9 (prev 9.8)
Shows: world map in Chinese, 1400x840, Chinese. Posed for: the map in the second language.

H 9.5 · L 10 · C 10 · T 10 · Col 10 · I 10 · E 10 · A 10

Works: names, text and buttons are all in Chinese and well fitted.
Fixed since: contested realms have their own sign; the headings have one size.

- **[Polish · Hierarchy] The borders of the realms look rough up close.** Same as #09. (`view/39_map_zh.png`)
  → Same change as #09. +0.5 · M

## #40 fight_zh - 9.7 (prev 9.7)
Shows: two companies in a fight, in Chinese, 1400x840, Chinese. Posed for: the battle screen in the second language.

H 10 · L 10 · C 10 · T 9.0 · Col 10 · I 9.0 · E 10 · A 9.5

Works: orders, states and company names are short and all in Chinese.
Fixed since: the dots of the formation in use are gold; goods show their cost in gold.

- **[Minor · Interaction] With two companies selected, nothing shows which soldiers belong to which.** Same as #20. (`view/40_fight_zh.png`)
  → Same change as #20. +1 · M
- **[Polish · Typography & copy] 绯红 alone reads as a colour, not as an enemy.** "夺取绯红的所有定居点" can be read as "all settlements of the colour crimson". (`view/40_fight_zh.png`)
  → Write 绯红军 wherever the enemy is meant: "夺取绯红军的所有定居点". +0.5 · S · depends on a decision: the Chinese name of the enemy
- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/40_fight_zh.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Accessibility] The button that folds *Objectives* is tiny.** Same as #06. (`view/40_fight_zh.png`)
  → Same change as #06. +0.5 · S

## #41 town_muster_zh - 9.8 (prev 8.0)
Shows: Muster tab in Chinese, during a fight, 1400x840, Chinese. Posed for: the town panel in the second language.

H 10 · L 10 · C 9.5 · T 9.5 · Col 9.5 · I 10 · E 10 · A 10

Works: every line fits, and "步兵×4、弓箭手×2" is easy to read.
Fixed since: the Major is gone: 需要铁匠铺和圣祠; 还差 31 explains the grey button; companies have their own pictures; the rally hint left the status line; *Build* has a hammer.

- **[Polish · Typography & copy] It is not clear if the big gold rate already counts the small ones.** Same as #13. (`view/41_town_muster_zh.png`)
  → Same change as #13. +0.5 · S
- **[Polish · Consistency] The flag button has no word, and the flag has three meanings.** Same as #14. (`view/41_town_muster_zh.png`)
  → Same change as #14. +0.5 · S
- **[Polish · Colour & contrast] The edges of the rows that can be clicked are faint.** Same as #14. (`view/41_town_muster_zh.png`)
  → Same change as #14. +0.5 · S

## #42 help_zh - 9.8 (prev 8.0)
Shows: help in battle, in Chinese, 1400x840, Chinese. Posed for: the long text in the second language.

H 10 · L 10 · C 9.5 · T 9.5 · Col 10 · I 9.5 · E 10 · A 10

Works: clear, natural sentences and good line length.
Fixed since: the Major is gone: *Pause* is lit behind the page; a click now jumps to a part; headings share the title's left edge.

- **[Polish · Consistency] A single match has two names.** Settings calls it 单局对战 (#38); the help says 单场对战. (`crops/42_bottom.png`)
  → Use 单局对战 in both. +0.5 · S
- **[Polish · Typography & copy] 绯红 alone reads as a colour, not as an enemy.** Same as #40. (`crops/42_bottom.png`)
  → Same change as #40. +0.5 · S
- **[Polish · Interaction] The links at the top of the help do not show where you are.** Same as #02. (`view/42_help_zh.png`)
  → Same change as #02. +0.5 · S

## #43 designer_zh - 9.9 (prev 9.8)
Shows: Design companies in battle, in Chinese, 1400x840, Chinese. Posed for: the fullest screen in the second language.

H 10 · L 9.5 · C 9.5 · T 10 · Col 10 · I 10 · E 10 · A 10

Works: every card fits with room to spare.
Fixed since: "克制" lines use names that are on the cards; 精锐 has its note; the counter lists line up.

- **[Polish · Consistency] A locked elite has no price.** Same as #24. (`view/43_designer_zh.png`)
  → Same change as #24. +0.5 · S
- **[Polish · Layout] The headings and the full cards are not set evenly.** Same as #24. (`view/43_designer_zh.png`)
  → Same change as #24. +0.5 · S

## #44 menu_zh - 9.7 (prev 9.7)
Shows: game menu in battle, in Chinese, 1400x840, Chinese. Posed for: the menu in the second language.

H 10 · L 10 · C 9.5 · T 10 · Col 8.5 · I 10 · E 10 · A 9.5

Works: all rows, times and buttons fit and nothing is left in English.
Fixed since: 删除 is quiet and stands apart; numbers are full height; labels are centred.

- **[Minor · Colour & contrast] On parchment the sound dials stress the wrong half.** Same as #11. (`view/44_menu_zh.png`)
  → Same change as #11. +1 · S
- **[Polish · Colour & contrast] The edges of the choices not taken are faint.** Same as #11. (`view/44_menu_zh.png`)
  → Same change as #11. +0.5 · S
- **[Polish · Consistency] This way out does not show its key.** Same as #07. (`view/44_menu_zh.png`)
  → Same change as #07. +0.5 · S
- **[Polish · Accessibility] The round handle of the sound dials is small.** Same as #03. (`view/44_menu_zh.png`)
  → Same change as #03. +0.5 · S

## Top changes
1. **Turn the colours of the sound dials round on parchment.** Dark fill, pale empty part, and a 24 px handle. Darken the thin edges of the choices in the same pass. Lifts #11, #22, #32, #44 · S
2. **Show which soldiers belong to which company.** On hover over a card or shield, brighten that company's rings and draw a thin line from shield to captain. Lifts #20, #21, #29, #35, #40 · M · depends on a decision: hover only or always
3. **Tell the true cost before an outpost is placed, and clear the label under the engineers.** Lifts #27 · S
4. **Make scrolling and card widths right in the small window.** The help page's scroll bar and fade for the menu and the town list; 12 px more for the elite column. Lifts #30, #32, #33 · S
5. **Say in the gold tooltip that the rate is after all costs, and give the *Objectives* dash a real 24 px button.** Both are tiny, but they are on nearly every battle shot. Lifts #13, #14, #15, #16, #17, #18, #19, #20, #21, #27, #28, #29, #30, #35, #40, #41 (gold) and #06, #13, #18, #19, #20, #21, #27, #29, #35, #40 (button) · S

Waiting for the owner: *Load a save* after a defeat (#26); how to show the link between shield and soldiers; the Chinese name of the enemy (#40, #42).
