/** What makes a deck legal, and why a card can't go in one. */
import { cardData, DATA, heroData } from '../cards/library';
import { missingIcons, price } from '../engine/cost';
import type { CardData, Element, FormatId, HeroData, Kind } from '../engine/types';

export interface Deck {
  id: string;
  name: string;
  hero: string;
  format: FormatId;
  /** How many of each card, by card id. */
  cards: Record<string, number>;
  /** When it was last changed. */
  at: number;
}
export type DeckList = Pick<Deck, 'hero' | 'format' | 'cards'>;

export const LIMITS: Record<FormatId, { min: number; max: number; copies: number }> = {
  memento: { min: 20, max: 20, copies: 1 },
  instinct: { min: 40, max: 40, copies: 2 },
  nostalgia: { min: 60, max: 60, copies: 3 },
};

export const CLASSLESS = 'Generic';
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const article = (name: string) => `${/^[AEIOU]/.test(name) ? 'An' : 'A'} ${name}`;
const count = (d: DeckList, id: string): number => d.cards[id] ?? 0;
export const size = (d: DeckList): number => Object.values(d.cards).reduce((a, n) => a + n, 0);
/** Card ids, one for each copy: what a duel is dealt from. */
export const flat = (d: DeckList): string[] => Object.entries(d.cards).flatMap(([id, n]) => Array<string>(n).fill(id));
export const readyDeck = (hero: string, format: FormatId): DeckList => ({ hero, format, cards: Object.fromEntries(heroData(hero)[format].deck) });

/** Why this hero can never use a card, whatever else is in the deck. */
export function whyNever(hero: HeroData, card: CardData): string | null {
  if (card.needsHero && card.needsHero !== hero.id) return `${card.name} only works with ${heroData(card.needsHero).name}.`;
  if (card.cls !== CLASSLESS && card.cls !== hero.archetype) return `${card.name} is a ${card.cls} card. ${hero.name} can use ${hero.archetype} and ${CLASSLESS} cards.`;
  return null;
}

/** Why one more copy can't go in, or null if it can. */
export function whyNotAdd(d: DeckList, id: string): string | null {
  const card = cardData(id);
  const { max, copies } = LIMITS[d.format];
  const never = whyNever(heroData(d.hero), card);
  if (never) return never;
  if (count(d, id) >= copies) return `${article(DATA.formats[d.format].name)} deck holds ${plural(copies, 'copy').replace('copys', 'copies')} of a card at most.`;
  if (size(d) >= max) return `Your deck is full at ${max} cards. Take one out first.`;
  return null;
}

/** `card` is where to look. Without one, the problem is the size of the deck. */
export interface Problem { text: string; card?: string }

/** Everything wrong with a deck. An empty list means it can be played. */
export function check(d: DeckList): Problem[] {
  const { min, max, copies } = LIMITS[d.format];
  const out: Problem[] = [];
  const hero = heroData(d.hero);
  for (const [id, n] of Object.entries(d.cards)) {
    const card = cardData(id);
    const never = whyNever(hero, card);
    if (never) out.push({ text: never, card: id });
    else if (n > copies) out.push({ text: `Take out ${n - copies} ${card.name}. ${copies} is the most you can have.`, card: id });
  }
  const n = size(d);
  if (n < min) out.push({ text: `Add ${plural(min - n, 'more card')}.` });
  if (n > max) out.push({ text: `Take out ${plural(n - max, 'card')}. ${max} is the most you can have.` });
  return out;
}

/** What a card costs this hero to play: added pips for elements they don't have are included. */
export const startupFor = (hero: HeroData, card: CardData): number => price(card, hero.elements, 0).pips.length;
export const addedPips = (hero: HeroData, card: CardData): number => missingIcons(card, hero.elements);

export const KINDS: [Kind, string][] = [
  ['attack', 'Attacks'], ['action', 'Actions'], ['minion', 'Minions'], ['bomb', 'Bombs'], ['reaction', 'Reactions'],
  ['attackReaction', 'Attack Reactions'], ['defenceReaction', 'Defence Reactions'], ['instant', 'Instants'],
];

/** The tallest bar holds this Startup and anything above it. */
export const CURVE_TOP = 4;

export interface Shape {
  size: number;
  /** Cards at each Startup, for this hero. */
  curve: number[];
  kinds: [string, number][];
  def: number;
  startup: number;
  recovery: number;
  /** For each of the hero's elements: pips to pay, and cards that can be pitched for them. */
  pips: { el: Element; need: number; have: number }[];
  warnings: string[];
}

/** The chance of holding at least `want` of `have` cards in `hand` cards drawn from `all`. */
export function chance(all: number, have: number, hand: number, want: number): number {
  const choose = (n: number, k: number): number => {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
    return r;
  };
  let miss = 0;
  for (let k = 0; k < want; k++) miss += choose(have, k) * choose(all - have, hand - k);
  return 1 - miss / choose(all, hand);
}

/** Warn when fewer than one card in this many is a Reaction. */
const REACTION_EVERY = 20;
/** Warn when you could pay for a typical card of an element less often than this. */
const PAY_CHANCE = 0.5;

export function shape(d: DeckList): Shape {
  const hero = heroData(d.hero);
  const all = Object.entries(d.cards).filter(([, n]) => n > 0).map(([id, n]) => ({ c: cardData(id), n }));
  const n = size(d);
  const sum = (f: (c: CardData) => number) => all.reduce((a, x) => a + f(x.c) * x.n, 0);
  const curve = Array.from({ length: CURVE_TOP + 1 }, (_, i) => sum((c) => Number(Math.min(CURVE_TOP, startupFor(hero, c)) === i)));
  const letter = (e: Element) => DATA.elements[e].letter;
  const pips = hero.elements.map((el) => ({ el, need: sum((c) => c.startupPips.filter((p) => p === letter(el)).length), have: sum((c) => Number(c.icons.includes(el))) }));
  const warnings: string[] = [];
  // Only once there is enough of a deck to judge.
  if (n >= LIMITS[d.format].min / 2) {
    if (sum((c) => Number(c.kind === 'reaction')) < n / REACTION_EVERY) warnings.push('Few Reactions. A Grab can only be stopped by a Reaction.');
    for (const { el, need, have } of pips) {
      if (!need) continue;
      const users = all.filter((x) => x.c.startupPips.includes(letter(el)));
      const most = Math.round(need / users.reduce((a, x) => a + x.n, 0));
      if (chance(n - 1, Math.max(0, have - 1), Math.min(hero[d.format].grasp - 1, n - 1), Math.max(1, most)) < PAY_CHANCE) warnings.push(`Few ${el} cards to pitch. Your ${el} cards will often be stuck in your hand.`);
    }
  }
  return {
    size: n, curve, kinds: KINDS.map(([k, name]) => [name, sum((c) => Number(c.kind === k))] as [string, number]).filter(([, x]) => x),
    def: n ? sum((c) => c.def) / n : 0, startup: sum((c) => startupFor(hero, c)), recovery: sum((c) => c.recovery), pips, warnings,
  };
}
