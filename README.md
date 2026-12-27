# Immortal

**Command companies. Hold the land that feeds them.**

A fantasy real-time strategy game for the browser. You lead whole companies instead of single soldiers, and every company needs
land that can supply it.

### [▶ Play it in your browser](https://yuehuang010.github.io/immortal/)

![The title screen: a knight on horseback looks out over a river valley and a white castle](docs/images/title.jpg)

Nothing to install. The whole game is one page of about 500 KB, which unpacks itself in a moment. It is made for a computer with a mouse or touchpad,
and has only been tested in Chrome. Saves stay in your browser, and can be written to a file. English and 简体中文.

![Blue and red companies fighting on a road between mountains and a river](docs/images/battle.jpg)

## How it plays
- **Companies:** a captain, a front line of four and two in support. Design your own from footmen, spearmen, riders, archers, mages, priests and more.
- **Supply:** a company heals and refills near your settlements and outposts. Far from them, every loss stays lost.
- **Morale:** a company that loses heart runs for home. Flank it, outnumber it, and it breaks sooner.
- **Land:** take mines and towns, choose what each town builds, and keep the gold coming in.
- **Campaign:** win back a kingdom region by region, through valleys, forests, highlands and marshes.

The game explains itself under **How to play** on the title screen, or press <kbd>?</kbd> during a battle.

## Run it yourself
Needs [Node.js](https://nodejs.org) 26.

```bash
npm install
npm run dev
```

`npm run build` writes `dist/immortal.html`: the whole game in one file that opens from disk, with no network. `npm test` runs the tests.

## Find your way around
| | |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | What the game does |
| [docs/WORLD.md](docs/WORLD.md) | The world map and its regions |
| [docs/LEVELS.md](docs/LEVELS.md) | Making levels in the editor |
| [docs/STORY.md](docs/STORY.md) | The story plan. **Spoilers** |
| [internal/](internal/README.md) | How it is built |

Made with TypeScript, [PixiJS](https://pixijs.com) and Vite. Still in development: names, rules and balance will change.

## License
Copyright (c) 2026 Felix Huang. Licensed under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/): code, art, sound and story.

- **You may** read it, play it, run it, and share it unchanged and free of charge, as long as you credit it and keep the license notice.
- **You may not** use it commercially or share a changed version, without permission.
- **Contributions are welcome.** Open an issue with a bug or an idea; [CONTRIBUTING.md](CONTRIBUTING.md) gives the terms.
- **It comes as is,** without any warranty. Trademarks, including the game's name and logo, are not licensed.

The full text is in [LICENSE](LICENSE). The libraries inside the built game keep their own licenses. Their notices are at the end of the built
page's source.
