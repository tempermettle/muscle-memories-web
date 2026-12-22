import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cardDef } from '../cards/effects';
import { cardData, DATA, heroData } from '../cards/library';
import { randomDuel } from '../engine/randomkit';
import { makeRng } from '../engine/rng';
import type { FormatId } from '../engine/types';
import { NAME_MAX, readDeck, short, toCode, toRoute, toText } from './code';
import { addedPips, chance, check, flat, LIMITS, readyDeck, shape, size, startupFor, whyNever, whyNotAdd, type DeckList } from './rules';
import { addDeck, deleteDeck, findDeck, saveDeck, savedDecks } from './store';

const FORMATS: FormatId[] = ['memento', 'instinct', 'nostalgia'];
const ready = DATA.heroes.flatMap((h) => FORMATS.map((f) => readyDeck(h.id, f)));
const usable = (hero: string) => DATA.cards.filter((c) => !whyNever(heroData(hero), c)).map((c) => c.id);

/** Any legal deck, off-element cards and all. */
function anyDeck(hero: string, format: FormatId, seed: number): DeckList {
  const rng = makeRng(seed);
  const d: DeckList = { hero, format, cards: {} };
  while (size(d) < LIMITS[format].min) {
    const id = rng.pick(usable(hero));
    if (!whyNotAdd(d, id)) d.cards[id] = (d.cards[id] ?? 0) + 1;
  }
  return d;
}

describe('what a deck may hold', () => {
  it('every ready-made deck is legal, with nothing to warn about', () => {
    for (const d of ready) expect([d.hero, d.format, check(d), shape(d).warnings]).toEqual([d.hero, d.format, [], []]);
  });
  it('a ready-made Instinct deck is two of every Memento card', () => {
    for (const h of DATA.heroes) {
      const d = readyDeck(h.id, 'instinct');
      expect(d.cards).toEqual(Object.fromEntries(Object.keys(readyDeck(h.id, 'memento').cards).map((id) => [id, 2])));
      expect(size(d)).toBe(40);
      expect(h.instinct.mettle).toBeLessThan(h.nostalgia.mettle);
    }
  });
  it('says how many cards are missing or extra', () => {
    const d = readyDeck('drew-blood', 'memento');
    delete d.cards['hunger'];
    expect(check(d)).toEqual([{ text: 'Add 1 more card.' }]);
    expect(check({ ...d, cards: {} })[0]!.text).toBe('Add 20 more cards.');
    d.cards['hunger'] = 2;
    expect(check(d)).toEqual([{ text: 'Take out 1 Hunger. 1 is the most you can have.', card: 'hunger' }, { text: 'Take out 1 card. 20 is the most you can have.' }]);
    expect(check({ hero: 'drew-blood', format: 'nostalgia', cards: {} })[0]!.text).toBe('Add 60 more cards.');
  });
  it('keeps to your class, and keeps hero cards with their hero', () => {
    const d: DeckList = { hero: 'arielle-salt', format: 'nostalgia', cards: {} };
    expect(whyNotAdd(d, 'charged-orb')).toBe('Charged Orb is a Zoner card. Arielle Salt can use Rushdown and Generic cards.');
    expect(whyNotAdd({ ...d, hero: 'drew-blood' }, 'tether-hook')).toBe('Tether Hook only works with Anne Kerr.');
    expect(whyNotAdd({ ...d, hero: 'anne-kerr' }, 'tether-hook')).toBeNull();
    expect(check({ ...d, cards: { 'charged-orb': 1 } })[0]).toMatchObject({ card: 'charged-orb' });
  });
  it('stops at the copy limit and at a full deck', () => {
    expect(whyNotAdd({ hero: 'drew-blood', format: 'nostalgia', cards: { hunger: 2 } }, 'hunger')).toBeNull();
    expect(whyNotAdd({ hero: 'drew-blood', format: 'nostalgia', cards: { hunger: 3 } }, 'hunger')).toBe('A Nostalgia deck holds 3 copies of a card at most.');
    expect(whyNotAdd({ hero: 'drew-blood', format: 'memento', cards: { hunger: 1 } }, 'hunger')).toBe('A Memento deck holds 1 copy of a card at most.');
    expect(whyNotAdd({ hero: 'drew-blood', format: 'instinct', cards: { hunger: 1 } }, 'hunger')).toBeNull();
    expect(whyNotAdd({ hero: 'drew-blood', format: 'instinct', cards: { hunger: 2 } }, 'hunger')).toBe('An Instinct deck holds 2 copies of a card at most.');
    expect(whyNotAdd(readyDeck('drew-blood', 'memento'), 'ripple-strike')).toBe('Your deck is full at 20 cards. Take one out first.');
  });
  it('any element is allowed, for a pip more', () => {
    const [drew, wave] = [heroData('drew-blood'), cardData('ripple-strike')];
    expect(whyNever(drew, wave)).toBeNull();
    expect([addedPips(drew, wave), startupFor(drew, wave)]).toEqual([1, wave.startup + 1]);
    expect(startupFor(heroData('paul-ariety'), wave)).toBe(wave.startup);
  });
});

describe('the shape of a deck', () => {
  it('adds up', () => {
    for (const d of ready) {
      const s = shape(d);
      expect(s.curve.reduce((a, n) => a + n, 0)).toBe(size(d));
      expect(s.kinds.reduce((a, [, n]) => a + n, 0)).toBe(size(d));
    }
  });
  it('works out the odds of a hand', () => {
    expect(chance(20, 10, 5, 0)).toBe(1);
    expect(chance(20, 0, 5, 1)).toBe(0);
    expect(chance(20, 10, 1, 1)).toBeCloseTo(0.5);
    expect(chance(5, 2, 2, 1)).toBeCloseTo(0.7);
  });
  it('warns about Grabs, and about an element you can rarely pay for', () => {
    const none = { ...readyDeck('drew-blood', 'nostalgia') };
    none.cards = Object.fromEntries(Object.entries(none.cards).filter(([id]) => cardData(id).kind !== 'reaction'));
    expect(shape(none).warnings.join()).toContain('Grab');
    const air = DATA.cards.filter((c) => !whyNever(heroData('arielle-salt'), c) && !c.icons.includes('Earth')).map((c) => c.id);
    const thin: DeckList = { hero: 'arielle-salt', format: 'nostalgia', cards: { ...Object.fromEntries(air.map((id) => [id, 3])), plunge: 1 } };
    expect(shape(thin).warnings.join()).toContain('Earth');
  });
});

describe('sharing', () => {
  it('no two cards or heroes share a code', () => {
    const all = [...DATA.cards, ...DATA.heroes].map((x) => short(x.id));
    expect(new Set(all).size).toBe(all.length);
  });
  it('codes never change, or shared links would break', () => {
    expect(toCode({ hero: 'drew-blood', format: 'nostalgia', cards: { hunger: 3, 'fade-strike': 1 } })).toMatchInlineSnapshot(`"MM1Nwwk.dF5..FIa"`);
  });
  it('a code, a link and a list all come back as the same deck', () => {
    for (const d of [...ready, ...DATA.heroes.map((h, i) => anyDeck(h.id, 'nostalgia', i + 1)), ...DATA.heroes.map((h, i) => anyDeck(h.id, 'instinct', i + 1)), { hero: 'cass-cade', format: 'nostalgia' as const, cards: { hunger: 2 } }]) {
      const name = 'Ed’s 100% / "big" deck';
      expect(readDeck(toCode(d))).toEqual({ ...d, name: '', missed: [] });
      expect(readDeck(`Look: https://example.test/mm/#/${toRoute(d, name)} nice`)).toEqual({ ...d, name, missed: [] });
      expect(readDeck(toText(d, name))).toEqual({ ...d, name, missed: [] });
    }
    expect(readDeck(toCode({ hero: 'drew-blood', format: 'memento', cards: {} }))).toMatchObject({ hero: 'drew-blood', cards: {} });
  });
  it('reads lists people type, and says what it missed', () => {
    const f = readDeck('hero: DREW BLOOD\n3x hunger\nFade-Strike x2\n\nspark strike\n2 Moon Cannon\n0 Hunger')!;
    expect(f).toMatchObject({ hero: 'drew-blood', format: 'nostalgia', cards: { hunger: 3, 'fade-strike': 2, 'spark-strike': 1 }, missed: ['2 Moon Cannon', '0 Hunger'] });
    expect(readDeck('Hero: Drew Blood\n2 Hunger\n2 Fade Strike')!.format).toBe('instinct');
    expect(readDeck('Hunger')!.format).toBe('memento');
    expect(readDeck('Tether Hook')!.hero).toBe('anne-kerr');
    expect(readDeck('Hunger')!.hero).toBeNull();
    expect(readDeck('999 Hunger')!.cards.hunger).toBeLessThan(10);
  });
  it('says what it missed in a code, and shrugs off nonsense', () => {
    const code = toCode({ hero: 'drew-blood', format: 'memento', cards: { hunger: 1 } });
    expect(readDeck(`${code}zzz`)).toMatchObject({ cards: { hunger: 1 }, missed: ['Card code zzz'] });
    expect(readDeck(`https://x.test/#/decks/in/${code}/%E0%A4`)).toMatchObject({ name: '', cards: { hunger: 1 } });
    for (const x of ['', '   ', 'hello there', 'MM1', '{}']) expect(readDeck(x)).toBeNull();
  });
});

describe('saved decks', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  });
  it('saves, renames, copies and deletes', () => {
    const a = addDeck(readyDeck('drew-blood', 'memento'), 'Swords');
    const b = addDeck(a, 'Swords');
    expect([b.name, addDeck(b, b.name).name, addDeck(b, ' ').name]).toEqual(['Swords 2', 'Swords 3', 'New deck']);
    expect(saveDeck({ ...a, name: 'Knives', at: Date.now() + 5 })).toBe(true);
    expect(savedDecks()[0]!.name).toBe('Knives');
    deleteDeck(a.id);
    expect(findDeck(a.id)).toBeUndefined();
    expect(savedDecks()).toHaveLength(3);
    expect(addDeck(a, 'x'.repeat(99)).name).toHaveLength(NAME_MAX);
  });
  it('leaves out what it doesn’t know, and says when the browser won’t save', () => {
    localStorage.setItem('mm.decks', JSON.stringify([null, { id: 'a', name: 'A', hero: 'nobody', format: 'memento', cards: {} }, { id: 'b', name: 'B', hero: 'drew-blood', format: 'memento', cards: { hunger: 1, gone: 2, 'fade-strike': -1 }, at: 1 }]));
    expect(savedDecks()).toEqual([{ id: 'b', name: 'B', hero: 'drew-blood', format: 'memento', cards: { hunger: 1 }, at: 1 }]);
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('full'); }, removeItem: () => {} });
    expect(saveDeck({ id: 'c', name: 'C', hero: 'drew-blood', format: 'memento', cards: {}, at: 1 })).toBe(false);
  });
});

describe('duels with built decks', () => {
  it('any legal deck plays to the end, off-element cards included', () => {
    const played = new Set<string>();
    const heroes = DATA.heroes.map((h) => h.id);
    for (let i = 0; i < 210; i++) {
      const pair: [string, string] = [heroes[i % 7]!, heroes[(i * 3 + 1 + Math.floor(i / 7)) % 7]!];
      const format = FORMATS[i % 2]!;
      const decks = pair.map((h, p) => anyDeck(h, format, i * 2 + p + 1));
      decks.forEach((d) => expect(check(d)).toEqual([]));
      const { events } = randomDuel({ seed: i + 1, format, heroes: pair, decks: [flat(decks[0]!), flat(decks[1]!)], arena: i % 3 === 0 });
      for (const e of events) if (e.e === 'declare' || e.e === 'respond' || e.e === 'instant') if (e.item.uid && cardDef(e.item.src) && addedPips(heroData(pair[e.item.p]), cardData(e.item.src))) played.add(e.item.src);
    }
    expect(played.size).toBeGreaterThan(60);
  });
});
