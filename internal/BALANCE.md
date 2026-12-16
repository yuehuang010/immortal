# Balance review, 2026-12-15

**On hold.** The user wants to balance later. Do not change stats until they ask.

Measured with `npx vite-node scripts/balance.ts 24`: open ground, random angles, no formations, terrain or tech. **Stats in the game are unchanged.**

**Names changed since, 2026-12-15:** Ironguard, Embermage and Mender below are now the Shieldbearer, Mage and Priest. The old names belong to elites.

**New since, not reviewed:** the Assassin, the troll and eight elites. An elite has 30% more health, 25% more attack and 1 more armour than its base for 75% more
gold. These are first guesses.

**Seen in `scripts/campaign.ts`:** the computer loses with Priests. At Fenwater, where Crimson has them, it lost 16 of 16. At Greenhollow, the player's side won 10 of 10
with Footmen alone, and 0 of 10 once it could also build a Shrine and a Forge. It spends on them too early.

## Now
Two archers behind each front. Row wins % (strength left over, row minus column).

| One company each | Footman | Spearman | Ironguard | Lancer |
|---|---|---|---|---|
| Footman | even | 100 (+53) | 0 (−51) | 0 (−39) |
| Spearman | 0 (−52) | even | 0 (−57) | 92 (+19) |
| Ironguard | 100 (+50) | 100 (+56) | even | 100 (+26) |
| Lancer | 100 (+40) | 4 (−21) | 0 (−27) | even |

Same winners at equal gold (4 footman, 4 spearman, 3 ironguard, 3 lancer companies).

Average wins against all 28 designs: ironguard 75%, lancer 54%, footman 37%, spearman 35%.
By supports: two embermages 69%, embermage + mender 64%, two menders 56%, archer + embermage 56%, archer + mender 48%, two archers 38%, none 21%.

## Problems
- **Ironguard is too strong.** No front unit beats it, at equal numbers or equal gold. Only embermages do. In the long AI games that were
  inspected, nearly every company on both sides was ironguard.
- **Embermages are the best support against everything,** not only plate.
- **Spearmen** beat only lancers and cost more than footmen, who beat them every time.
- **Archers** are the weakest support pair.
- Company limits favour dear units: a full army of ironguard beats a full army of anything else.
- All fronts clear every monster camp tested (5 wolves, 6 brigands, 2 ogres), and two companies take an ungarrisoned village in 24 to 28 s.
  Those need no change.

## Proposed, not applied
- Ironguard: health 105 → 100, attack 13.5 → 12, armour 7 → 5, price 28 → 32, bonus against infantry 1.25 → 1.1
- Footman: health 80 → 92, attack 11 → 11.5
- Spearman: health 78 → 84, attack 10 → 11
- Lancer: health 100 → 96, attack 15 → 14.5
- Archer: attack 11 → 13
- Embermage: attack 17 → 11, bonus against plate 2 → 2.6, against beasts 1.3 → 1.6
- Mender: heals 13 → 10

Result: footman 49%, spearman 40%, ironguard 53%, lancer 58%; two embermages 59%, two archers 49%. Lancers then beat ironguard.

```
npx vite-node scripts/balance.ts 24 '{"ironguard":{"hp":100,"atk":12,"armor":5,"cost":32,"bonus":{"infantry":1.1,"spear":1.25}},"spearman":{"atk":11,"hp":84},"archer":{"atk":13},"footman":{"hp":92,"atk":11.5},"lancer":{"hp":96,"atk":14.5},"embermage":{"atk":11,"bonus":{"heavy":2.6,"beast":1.6}},"mender":{"heals":10}}'
```
The result comes from 16 fights per pairing. Spearmen stay lowest, as specialists against lancers. Not tried in full matches.

Before applying: run `scripts/campaign.ts` too, and fix "Beware of" in `strengths()` (`src/ui/designer.ts`). It reads bonuses only, so it never
says that ironguard beats lancers and footmen on plain strength.

## 2026-12-15: changes the player asked for
- Footmen have no upkeep (was 0.25 iron each). Vanguards follow them, as an elite always has the upkeep of its base form.
- Front line soldiers can stand in the support posts. The figures above are from before both changes.
- The captain costs 50 gold (was 30). Each front line soldier costs 5 less, elites too, so a company's price is what it was. Support prices are unchanged.
  A front line soldier in a support post is therefore 5 gold cheaper than the old price.
- Crimson builds its first forge before its first market. It used to do so only because footmen left it short of iron; without it, its
  capital could fill up, muster only footmen and leave a thousand gold unspent.
- Mines no longer supply (they reached 4 tiles). Twelve companies a side at most. Engineers and outposts are new, numbers in `docs/DESIGN.md`: first guesses.
