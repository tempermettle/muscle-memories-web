import { describe, expect, it } from 'vitest';
import { DATA } from '../cards/library';
import { arenaArt, cardArt, heroArt } from './art';

describe('pictures', () => {
  it('every card, arena and hero has one', () => {
    expect(DATA.cards.filter((c) => !cardArt(c.id)).map((c) => c.id)).toEqual([]);
    expect(DATA.heroes.filter((h) => !heroArt(h.id)).map((h) => h.id)).toEqual([]);
    expect(DATA.heroes.flatMap((h) => h.arenas).filter((a) => !arenaArt(a.id)).map((a) => a.id)).toEqual([]);
  });
});
