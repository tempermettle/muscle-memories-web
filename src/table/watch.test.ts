import { describe, expect, it } from 'vitest';
import { think } from '../bots/brain';
import { DATA } from '../cards/library';
import { apply, isHidden, newDuel, viewEvents, viewFor, type GameEvent } from '../engine';
import { momentOf, Teller } from './describe';
import { tell } from './Stream';

/** Two quick bots with every hero, and a mirror, told to someone who is only watching. */
function duel(heroes: [string, string], seed: number) {
  const first = newDuel({ seed, format: 'memento', heroes, arena: true });
  let s = first.state;
  const history: GameEvent[][] = [first.events];
  for (let k = 0; !s.result && k < 2000; k++) {
    const r = apply(s, think(viewFor(s, s.decision!.p), k % 2 ? 'timmy' : 'johnny', seed + k).move);
    s = r.state;
    history.push(r.events);
  }
  return { s, history };
}

describe('watching two bots', () => {
  const ids = DATA.heroes.map((h) => h.id);
  it.each(ids.map((h, i) => [h, ids[(i + 1) % ids.length]!] as [string, string]).concat([[ids[0]!, ids[0]!]]))('%s against %s never says "you"', (a, b) => {
    for (const seed of [3, 4]) {
      const { s, history } = duel([a, b], seed);
      expect(s.result).toBeTruthy();
      const t = new Teller(viewFor(s, 0, true), null, 'Timmy', 'Spike');
      const seen = history.map((e) => viewEvents(e, 0, true));
      const words = [...tell(seen, t).flatMap((g) => g.lines.map((l) => l.text)), ...seen.flat().flatMap((e) => { const m = momentOf(e, t, null); return m ? [m.text, m.kind === 'callout' ? m.sub : ''] : []; })];
      expect(words.length).toBeGreaterThan(20);
      expect(words.filter((w) => /\b(you|your)\b/i.test(w))).toEqual([]);
    }
  });

  it('shows both hands to a watcher, and neither deck', () => {
    const { state } = newDuel({ seed: 5, format: 'memento', heroes: ['arielle-salt', 'cass-cade'] });
    const v = viewFor(state, 0, true);
    expect([...v.players[0].hand, ...v.players[1].hand].some(isHidden)).toBe(false);
    expect([...v.players[0].deck, ...v.players[1].deck].every(isHidden)).toBe(true);
    expect(viewFor(state, 0).players[1].hand.every(isHidden)).toBe(true);
  });
});
