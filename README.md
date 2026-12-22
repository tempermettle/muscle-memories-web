# Muscle Memories

A two-player card game that plays like a fighting game. Every card is a move, a resource and a block.

This is the web version: learn the game, build a deck and play a full duel against a bot, all in the browser. It is a static site with no server, accounts or tracking.

**In progress.** The rules engine is built for two of the seven heroes, Arielle Salt and Drew Blood. The table comes next.

## Run it

You need [Node](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app on your computer |
| `npm test` | Runs every test, including 1,000 random duels |
| `npm run build` | Checks the types and builds the site into `dist/` |

## How it's put together

- `src/engine`: the rules. No interface code. Any duel can be replayed from its seed and moves.
- `src/cards`: the card data, and one entry per card for what it does.
- `docs/open-rulings.md`: questions the printed rules leave open.

## Rights

All rights reserved. The game, its card text and its art may not be copied or reused without permission.
