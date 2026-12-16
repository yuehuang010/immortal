# Languages

English is written where it is used: in the code, the levels and the story. Every other language is one file in `src/i18n` that
pairs each English text with its translation. A text with no translation yet shows in English.

The game starts in the browser's language if it has it. The player can change it under Settings on the title screen and in the game menu, also in the
middle of a battle, and the choice is remembered in that browser.

## When you change or add text
1. Write the English as usual. In a level or the story there is nothing more to do; in the code, hand it to `tr`:

```ts
tr('Not enough gold')
tr(UNITS[t].label)                      // names and descriptions from a table
tr`Win ${tr(region.name)} to unlock`    // with values; the key is 'Win {0} to unlock'
listed([a, b])                          // "a, b", with the language's own comma
companyName(c.name)                     // "Ashen Levy" is put together from two words
```

2. Run `npm test`. It names every text that is missing from a language, and every translation whose English no longer exists.
3. Add or change those lines in `src/i18n/zh-Hans.ts`.

Write whole sentences. Never glue words together in code, since other languages put them in another order. Keep English in saves and in the
world: names are translated only when they are shown, so a save works in any language.

## Adding a language
1. Copy `zh-Hans.ts` to the new language's code, such as `fr.ts`, and translate the right-hand side.
2. Add it to `LANGUAGES` in `src/i18n/index.ts`, with its name in its own language. The buttons and the tests follow from that list. Finding it
   from the browser's language works by the first two letters, except for Chinese, which has its own rule in `first()`.
3. If it needs other fonts, add a `:root:lang(...)` rule beside the Chinese one in `src/render/theme.css`, and to `LABEL_FONT` in
   `src/render/renderer.ts`, which draws town names on the field.

## Not translated
- The level editor, and the list of triggers shown while a level is tried out from it.
- What players write themselves: company names, and levels made in the editor.

## Simplified Chinese
The words to keep the same everywhere are listed at the top of `zh-Hans.ts`. Nothing is downloaded for it: it uses the Chinese fonts the
computer has. `node scripts/chinese.mjs` walks through every screen in Chinese and reports any English left on it (needs the dev server).
