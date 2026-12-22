import { ARIELLE } from './effects/arielle';
import { DREW } from './effects/drew';
import type { CardDef } from './define';

/** Every card the engine can play, by id. Heroes still to come aren't here yet. */
export const CARDS: Record<string, CardDef> = { ...ARIELLE, ...DREW };

export function cardDef(id: string): CardDef {
  const c = CARDS[id];
  if (!c) throw new Error(`Card ${id} has no effects yet`);
  return c;
}
