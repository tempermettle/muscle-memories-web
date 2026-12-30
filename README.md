# Muscle Memories

A two-player card game that plays like a fighting game. Every card is a move, a resource and a block.

This is the web version: learn the game, build a deck and play a full duel against a bot, all in the browser. It is a static site with no accounts or tracking.

![The duel table](docs/screenshot.png)

**In progress.** Hands-on lessons take you from your first hit to beating a bot, and you can play full duels as Arielle Salt, Drew Blood, Anne Kerr, Art Tillery, Paul Ariety, Brie Auche or Cass Cade against three bots: Timmy, Johnny and Spike. Duels come in three formats, quick (Memento), middle (Instinct) and full length (Nostalgia), with ready-made decks or your own from the deckbuilder. You can also sit back and watch two bots play each other, with both hands face up.

## Two versions

- `game/` is the current game, at the main address. It is plain files with no build step, and plays the Instinct format. Two people can duel by sharing a code: PeerJS's free public server introduces the two browsers, and the moves then go between them.
- `src/` is the older app, at `classic/`. It is still where you play Memento and Nostalgia, watch two bots, or open a deck somebody shared from it. The rest of this page is about this app.

`npm run build` puts both in `dist/`.

## Run it

You need [Node](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the older app on your computer |
| `npm test` | Runs every rules test, including 1,000 random duels |
| `npm run test:table` | Plays every lesson and whole duels in a real browser by mouse, touch and keyboard (needs Chrome) |
| `npm run test:site` | Builds the site and tests it in a subfolder, offline and embedded |
| `npm run bots:check` | Plays the bots against each other to see how strong they are |
| `npm run build` | Checks the types and builds the whole site into `dist/` |

## Put it online

Every push to `main` is checked, built and published to GitHub Pages. [docs/deploy.md](docs/deploy.md) has the steps for setting that up, using your own domain, uploading it to other hosting, or embedding it in a page.

## How it's put together

- `src/engine`: the rules. No interface code. Any duel can be replayed from its seed and moves.
- `src/cards`: the card data, and one entry per card for what it does.
- `src/bots`: the three bots. A bot is only ever given what a player in its seat could see, and guesses the rest.
- `src/table`: the duel screen, drag and drop, callouts and settings.
- `src/decks`: the deckbuilder. What makes a deck legal, share codes, and decks saved in your browser.
- `src/learn`: the lessons, coaching, glossary and duel review. A lesson is a rigged position played on the real table by the real rules, and its numbers are read from the card data.
- `src/offline`: keeps a copy of the site for playing without a connection.
- `src/ui`: the card face, and the styles. Every animation time is in `motion.css`.
- `docs/open-rulings.md`: questions the printed rules leave open.

## Rights

All rights reserved. The game, its card text and its art may not be copied or reused without permission. The new game includes [PeerJS](https://github.com/peers/peerjs), which is under the MIT licence. The fonts have their own licences, listed in `src/fonts/LICENSES.md`.
