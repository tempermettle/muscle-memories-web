import type { ArenaData, CardData, Element, FormatId, HeroData, Pip } from '../engine/types';
import raw from './mm.json';

interface Data {
  rulesVersion: string;
  formats: Record<FormatId, { name: string; chainLink: number; super: number; deckOut: 'reshuffle' | 'mettle' }>;
  elements: Record<Element, { letter: Pip; colour: string; icon: string }>;
  keywords: Record<string, string>;
  heroes: HeroData[];
  cards: CardData[];
}

/** Every number and word on a card comes from this file. */
export const DATA = raw as unknown as Data;

const cards = new Map(DATA.cards.map((c) => [c.id, c]));
const heroes = new Map(DATA.heroes.map((h) => [h.id, h]));
const arenas = new Map<string, ArenaData>(DATA.heroes.flatMap((h) => h.arenas.map((a) => [a.id, a] as const)));
const byLetter = new Map(Object.entries(DATA.elements).map(([name, e]) => [e.letter, name as Element]));

function need<T>(x: T | undefined, what: string): T {
  if (x === undefined) throw new Error(`Unknown ${what}`);
  return x;
}

export const cardData = (id: string): CardData => need(cards.get(id), `card ${id}`);
export const heroData = (id: string): HeroData => need(heroes.get(id), `hero ${id}`);
export const arenaData = (id: string): ArenaData => need(arenas.get(id), `arena ${id}`);
export const elementOf = (pip: Pip): Element => need(byLetter.get(pip), `pip ${pip}`);
export const deckList = (hero: string, format: FormatId): string[] =>
  heroData(hero)[format].deck.flatMap(([id, n]) => Array<string>(n).fill(id));
