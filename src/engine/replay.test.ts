import { describe, expect, it } from 'vitest';
import { CARDS } from '../cards/effects';
import { cardData, deckList } from '../cards/library';
import { apply, newDuel, replay } from './engine';
import { check, legalMoves } from './legal';
import { matchups, randomDuel } from './randomkit';
import { makeRng } from './rng';
import type { DuelConfig, PlayerId, State } from './types';
import { isHidden, viewEvents, viewFor } from './view';

const A = 'arielle-salt';
const D = 'drew-blood';

describe('random duels, other decks', () => {
  it('plays Instinct decks too', () => {
    for (let i = 0; i < 60; i++) randomDuel({ seed: i + 1, format: 'instinct', heroes: matchups[i % matchups.length]! });
  });
  it('plays Nostalgia decks too', () => {
    for (let i = 0; i < 60; i++) randomDuel({ seed: i + 1, format: 'nostalgia', heroes: matchups[i % matchups.length]! });
  });

  it('plays off-identity decks', () => {
    // Generic cards from both heroes, so half of each deck pays the penalty.
    const generic = Object.keys(CARDS).filter((id) => cardData(id).cls === 'Generic');
    const deck = (hero: string) => [...new Set([...generic, ...deckList(hero, 'memento')])].slice(0, 20);
    for (let i = 0; i < 100; i++) randomDuel({ seed: i + 1, format: 'memento', heroes: [A, D], decks: [deck(A), deck(D)] });
  });

  it('rebuilds a duel exactly from its seed and moves, and survives being saved', () => {
    for (const [i, heroes] of matchups.entries()) {
      const cfg: DuelConfig = { seed: 100 + i, format: 'memento', heroes };
      const { s, moves } = randomDuel(cfg);
      expect(replay(cfg, moves)).toEqual(s);
      const half = replay(cfg, moves.slice(0, moves.length >> 1));
      const loaded = JSON.parse(JSON.stringify(half)) as State;
      expect(moves.slice(moves.length >> 1).reduce((x, m) => apply(x, m).state, loaded)).toEqual(s);
    }
  });

  it('never changes the state it is given', () => {
    let s = newDuel({ seed: 9, format: 'memento', heroes: [A, D] }).state;
    const rng = makeRng(4);
    for (let i = 0; i < 200 && !s.result; i++) {
      const before = JSON.stringify(s);
      const next = apply(s, rng.pick(legalMoves(s, s.decision!.p))).state;
      expect(JSON.stringify(s)).toBe(before);
      s = next;
    }
  });
});

describe('hidden information', () => {
  it('a view holds no hidden card, no seed and no deck list of theirs, and still knows your moves', () => {
    for (let i = 0; i < 12; i++) {
      const cfg: DuelConfig = { seed: 300 + i, format: 'memento', heroes: matchups[i % matchups.length]! };
      const { moves } = randomDuel(cfg);
      let s = newDuel(cfg).state;
      for (const m of moves) {
        for (const me of [0, 1] as PlayerId[]) {
          const foe = me === 0 ? 1 : 0;
          const v = viewFor(s, me);
          const allowed = s.decision?.kind === 'choose' && s.decision.p === me ? s.decision.options : [];
          const secret = [
            ...s.players[foe].hand, ...s.players[foe].deck, ...s.players[me].deck,
            ...s.players[foe].wall.filter((w) => !w.faceUp).map((w) => w.uid),
          ].filter((u) => !allowed.includes(u));
          const text = JSON.stringify(v);
          for (const u of secret) if (text.includes(`"${u}"`)) throw new Error(`${u} leaked to player ${me}`);
          if (v.rng !== 0 || v.players[foe].list.length) throw new Error('The seed or their deck list leaked');
          if (v.players[foe].hand.some((u) => !isHidden(u))) throw new Error('Their hand leaked');
          if (s.decision?.p === me) expect(legalMoves(v, me)).toEqual(legalMoves(s, me));
        }
        s = apply(s, m).state;
      }
    }
  });

  it('events hide what a player could not have seen', () => {
    const { events } = randomDuel({ seed: 42, format: 'memento', heroes: [A, D] });
    const draws = viewEvents(events, 0).filter((e) => e.e === 'move' && e.from === 'deck' && e.to === 'hand');
    expect(draws.length).toBeGreaterThan(10);
    for (const e of draws) if (e.e === 'move') expect(e.uid === null).toBe(e.owner === 1);
  });

  it('refuses a move that is not on offer', () => {
    const s = newDuel({ seed: 2, format: 'memento', heroes: [A, D] }).state;
    expect(check(s, { t: 'endTurn' })?.code).toBe('timing');
    expect(() => apply(s, { t: 'chainLink', memory: [] })).toThrow();
  });
});
