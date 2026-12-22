import { heroData } from './library';
import { ANNE } from './effects/anne';
import { ARIELLE } from './effects/arielle';
import { ART } from './effects/art';
import { BRIE } from './effects/brie';
import { CASS } from './effects/cass';
import { PAUL } from './effects/paul';
import { DREW } from './effects/drew';
import type { CardDef } from './define';

/** Every card the engine can play, by id. */
export const CARDS: Record<string, CardDef> = { ...ANNE, ...ARIELLE, ...ART, ...BRIE, ...CASS, ...PAUL, ...DREW };

export function cardDef(id: string): CardDef {
  const c = CARDS[id];
  if (!c) throw new Error(`Card ${id} has no effects yet`);
  return c;
}

/** A hero can be picked once every card in their deck is built. */
export const isReady = (hero: string): boolean => heroData(hero).memento.deck.every(([c]) => CARDS[c]);
