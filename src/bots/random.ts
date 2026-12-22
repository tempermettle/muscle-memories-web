import { legalMoves, makeRng, type Move, type View } from '../engine';

/**
 * Plays any legal move. It sees only its own view, and the same duel always
 * gets the same choices, so undo can't reroll it.
 */
export function randomMove(v: View, seed: number): Move {
  const rng = makeRng(seed);
  const all = legalMoves(v, v.viewer).filter((m) => m.t !== 'callIt');
  const plays = all.filter((m) => m.t !== 'endTurn' && m.t !== 'pass' && !(m.t === 'block' && !m.uids.length));
  // Mostly do something, or duels would be a string of passes.
  const pool = plays.length && rng.next() < 0.7 ? plays : all;
  return rng.pick(pool);
}
