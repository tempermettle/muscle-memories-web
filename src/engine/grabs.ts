import { cardDef } from '../cards/effects';
import { abilityDef } from './heroes';
import type { PlayerId, StackItem, State } from './types';

/** How much harder a Grab lands on a magnetized fighter. */
export const MAGNET = 6;

/** Is this thing on the stack a Grab? Grabs are Actions, never attacks. */
export const isGrab = (i: StackItem): boolean =>
  i.kind === 'action' && (i.uid ? Boolean(cardDef(i.src).grab) : Boolean(abilityDef(i.src).grab));

/** What `p`'s Grab would deal, with everything that adds to it named. */
export function grabParts(s: State, p: PlayerId, n: number, more: number): { src: string; n: number }[] {
  return [{ src: 'Grab', n }, ...(s.players[p].magnet ? [{ src: 'Magnet', n: MAGNET }] : []), ...(more ? [{ src: 'Charge', n: more }] : [])];
}

/** The size printed on a Grab, before any bonus. 0 if it isn't one. */
export function grabSize(src: string, card: boolean): number {
  const ops = card ? cardDef(src).resolve : abilityDef(src).ops;
  const g = Array.isArray(ops) ? ops.find((o) => o.op === 'grab') : undefined;
  return g?.op === 'grab' ? g.n : 0;
}

/** Damage a Grab on the stack will deal if nothing stops it. */
export const grabDamage = (s: State, i: StackItem): number =>
  (isGrab(i) ? grabParts(s, i.p, grabSize(i.src, i.uid !== null), i.more ?? 0).reduce((n, x) => n + x.n, 0) : 0);

/** What a counter could stop. Arc reaches Reactions too, but never your own cards. */
export const counterTargets = (s: State, p: PlayerId, what: 'action' | 'arc'): StackItem[] =>
  s.stack.filter((i) => (what === 'action' ? i.kind === 'action' : i.p !== p && (i.kind === 'action' || i.kind === 'reaction')));
