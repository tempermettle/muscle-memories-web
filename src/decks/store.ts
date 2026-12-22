/** Your saved decks. They live in this browser. */
import { DATA } from '../cards/library';
import { readStore, writeStore } from '../table/settings';
import { cleanName } from './code';
import type { Deck, DeckList } from './rules';

const KEY = 'mm.decks';
const known = new Set(DATA.cards.map((c) => c.id));
const heroes = new Set(DATA.heroes.map((h) => h.id));

/** Newest change first. Anything this version doesn't know is left out, not crashed on. */
export function savedDecks(): Deck[] {
  const raw = readStore<Deck[]>(KEY);
  return (Array.isArray(raw) ? raw : [])
    .filter((d) => d && typeof d.id === 'string' && heroes.has(d.hero) && d.format in DATA.formats && d.cards && typeof d.cards === 'object')
    .map((d) => ({ ...d, name: String(d.name), cards: Object.fromEntries(Object.entries(d.cards).filter(([id, n]) => known.has(id) && Number.isInteger(n) && n > 0)) }))
    .sort((a, b) => b.at - a.at);
}
export const findDeck = (id: string): Deck | undefined => savedDecks().find((d) => d.id === id);

/** Read again before every write, so two open tabs don't lose each other's decks. False if the browser refused. */
export function saveDeck(d: Deck): boolean {
  writeStore(KEY, [d, ...savedDecks().filter((x) => x.id !== d.id)]);
  return findDeck(d.id)?.at === d.at;
}
export const deleteDeck = (id: string): void => writeStore(KEY, savedDecks().filter((d) => d.id !== id));

/** A name nothing else has: "Strings", then "Strings 2". */
export function freeName(name: string): string {
  const base = cleanName(name) || 'New deck';
  const taken = new Set(savedDecks().map((d) => d.name));
  if (!taken.has(base)) return base;
  const stem = base.replace(/ \d+$/, '');
  for (let n = 2; ; n++) if (!taken.has(`${stem} ${n}`)) return `${stem} ${n}`;
}

export function addDeck(list: DeckList, name: string): Deck {
  const d: Deck = { hero: list.hero, format: list.format, cards: { ...list.cards }, name: freeName(name), id: Math.random().toString(36).slice(2, 10), at: Date.now() };
  saveDeck(d);
  return d;
}
