import { describe, expect, it } from 'vitest';
import { CARDS } from '../cards/effects';
import { cardData } from '../cards/library';
import { matchups, randomDuel } from './randomkit';

describe('random duels', () => {
  it('plays 1,000 duels with no illegal state, and uses every card', () => {
    const played = new Set<string>();
    const reasons: Record<string, number> = {};
    const supers = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      // A few cards are only in the Nostalgia decks.
      const format = i % 5 === 4 ? 'nostalgia' : 'memento';
      const heroes = matchups[i % matchups.length]!;
      const { s, events } = randomDuel({ seed: i + 1, format, heroes, arena: i % 3 === 0 });
      reasons[s.result!.reason] = (reasons[s.result!.reason] ?? 0) + 1;
      for (const e of events) {
        if (e.e === 'declare' || e.e === 'respond' || e.e === 'instant') played.add(`${e.item.as === 'memory' ? '◆' : ''}${e.item.src}`);
        if (e.e === 'super' || e.e === 'ability') supers.add(e.id);
      }
    }
    console.log('endings', reasons);
    const all = Object.keys(CARDS).flatMap((id) => (cardData(id).memoryAbility && CARDS[id]!.memory!.timing !== 'static' ? [id, `◆${id}`] : [id]));
    expect(all.filter((x) => !played.has(x))).toEqual([]);
    expect([...supers].sort()).toEqual([
      'anchor', 'case-swap', 'cyclone-cut', 'eye-of-the-storm', 'firestorm', 'fresh-batch', 'gale-force', 'hand-cannon', 'hook-throw', 'magnetize', 'peace-offering', 'refuel', 'remnant-edge', 'rewrite', 'rise', 'sanzu-crossing', 'shadowstep', 'short-fuse', 'swap-blades', 'test-case', 'tidal-breaker',
    ]);
  });
});
