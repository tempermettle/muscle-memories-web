// The seven starting decks: two of each card in a hero's kit.
import { HEROES } from './cards.js';
export const starter = (h) => ({ name: HEROES[h].n, hero: h, cards: HEROES[h].deck.flatMap((c) => [c, c]) });
export const DECKS = Object.keys(HEROES).map(starter);
