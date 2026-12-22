/** Finding cards: search, filters and sorting. */
import { cardData, DATA, heroData } from '../cards/library';
import type { CardData, Element, Kind } from '../engine/types';
import { startupFor, whyNever, type DeckList } from './rules';

export type Sort = 'cost' | 'element' | 'name';
export interface Filters { find: string; elements: Element[]; kind: Kind | ''; startup: string; keyword: string; mine: boolean; all: boolean; sort: Sort }
export const NO_FILTERS: Filters = { find: '', elements: [], kind: '', startup: '', keyword: '', mine: false, all: false, sort: 'cost' };

const words = (c: CardData) => [...c.text, c.memoryAbility ?? ''].join(' ');
const has = (c: CardData, k: string) => new RegExp(`\\b${k}\\b`).test(words(c));
/** Only keywords some card really has. */
export const KEYWORDS = Object.keys(DATA.keywords).filter((k) => DATA.cards.some((c) => has(c, k))).sort();
const ELEMENTS = Object.keys(DATA.elements);

/** Card ids to show, in order. Cards this hero can't use stay out unless you ask for them, or they are in the deck. */
export function browse(d: DeckList, f: Filters): string[] {
  const hero = heroData(d.hero);
  const q = f.find.trim().toLowerCase();
  const cost = (c: CardData) => startupFor(hero, c) * 10 + c.recovery;
  const by: Record<Sort, (a: CardData, b: CardData) => number> = {
    cost: (a, b) => cost(a) - cost(b),
    element: (a, b) => ELEMENTS.indexOf(a.element) - ELEMENTS.indexOf(b.element) || cost(a) - cost(b),
    name: () => 0,
  };
  return DATA.cards.filter((c) =>
    (f.all || d.cards[c.id] || !whyNever(hero, c))
    && (!f.mine || Boolean(d.cards[c.id]))
    && (!q || c.name.toLowerCase().includes(q) || words(c).toLowerCase().includes(q))
    && (!f.elements.length || c.icons.some((e) => f.elements.includes(e)))
    && (!f.kind || c.kind === f.kind)
    && (!f.startup || (f.startup.endsWith('+') ? startupFor(hero, c) >= parseInt(f.startup, 10) : startupFor(hero, c) === Number(f.startup)))
    && (!f.keyword || has(c, f.keyword)))
    .sort((a, b) => by[f.sort](a, b) || a.name.localeCompare(b.name)).map((c) => c.id);
}

/** The deck by type, cheapest first. */
export const inOrder = (d: DeckList, kind: Kind): string[] =>
  Object.keys(d.cards).filter((id) => d.cards[id]! > 0 && cardData(id).kind === kind)
    .sort((a, b) => startupFor(heroData(d.hero), cardData(a)) - startupFor(heroData(d.hero), cardData(b)) || cardData(a).name.localeCompare(cardData(b).name));
