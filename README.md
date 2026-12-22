# Muscle Memories

A two-player card game that plays like a fighting game. Every card is a move, a resource and a block.

This is the web version: learn the game, build a deck and play a full duel against a bot, all in the browser. It is a static site with no server, accounts or tracking.

![The duel table](docs/screenshot.png)

**In progress.** You can play a full duel as Arielle Salt or Drew Blood against three bots: Timmy, Johnny and Spike. Lessons, the deckbuilder and five more heroes are still to come.

## Run it

You need [Node](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app on your computer |
| `npm test` | Runs every rules test, including 1,000 random duels |
| `npm run test:table` | Plays whole duels in a real browser by mouse, touch and keyboard (needs Chrome) |
| `npm run bots:check` | Plays the bots against each other to see how strong they are |
| `npm run build` | Checks the types and builds the site into `dist/` |

## How it's put together

- `src/engine`: the rules. No interface code. Any duel can be replayed from its seed and moves.
- `src/cards`: the card data, and one entry per card for what it does.
- `src/bots`: the three bots. A bot is only ever given what a player in its seat could see, and guesses the rest.
- `src/table`: the duel screen, drag and drop, callouts and settings.
- `src/ui`: the card face, and the styles. Every animation time is in `motion.css`.
- `docs/open-rulings.md`: questions the printed rules leave open.

## Rights

All rights reserved. The game, its card text and its art may not be copied or reused without permission. The fonts have their own licences, listed in `src/fonts/LICENSES.md`.
