import { DATA } from '../cards/library';
import { cardData } from '../cards/library';
import { bombsOf, minionsInGrave, minionsOf, statics, type PlayerId, type State, wallRoom } from '../engine';
import { idOf, keep, minionWorth, sprungWorth } from './worth';

const WIN = 1000;

/** What a player thinks matters when a turn ends, in Mettle. */
export interface Eyes {
  hand: number;
  wall: number;
  memory: number;
  /** How much it fears being nearly out. */
  fear: number;
  /** How much more hurting them counts than being hurt. */
  bite: number;
}
export const LEVEL: Eyes = { hand: 1.15, wall: 0.9, memory: 0.5, fear: 0.7, bite: 1 };

/** How good one side looks when a turn has just ended, in Mettle. */
function side(s: State, p: PlayerId, e: Eyes): number {
  const P = s.players[p];
  const m = Math.max(0, P.mettle);
  const n = P.memory.length;
  let v = m - e.fear * Math.max(0, 8 - m);
  // Between turns, cards in hand are both your blocks and your next attacks.
  for (const u of P.hand) v += e.hand + 0.1 * keep(idOf(s, u));
  // Wall cards are extra cards. They can't block, but nothing makes you discard them.
  for (const w of P.wall) v += e.wall + 0.08 * keep(idOf(s, w.uid));
  v += e.memory * Math.min(n, 6) + 0.15 * Math.max(0, n - 6);
  if (P.hero === 'arielle-salt' && !s.gearOff[p]) v += (P.blade ? 1.4 : 0) + 0.5 * P.wall.length;
  if (P.hero === 'drew-blood' && !s.gearOff[p]) v += n === 2 ? 0.4 : n === 3 ? 1.2 : n >= 4 ? 0.2 - 0.5 * (n - 4) : 0;
  // Hers pays for Chain Links at a discount, so each one goes further.
  if (P.hero === 'anne-kerr' && !s.gearOff[p]) v += 0.45 * Math.min(n, 5);
  if (P.hero === 'art-tillery') {
    // A burning bomb is an attack on the way, and one in your own wall is on its way to you.
    const worth = (id: string) => 0.45 * keep(id);
    for (const b of bombsOf(s, p)) v += (b.wall === p ? -1 : 1) * worth(idOf(s, b.uid));
    // An armed one is a free attack next time yours connects.
    if (!s.gearOff[p]) v += Math.min(2, P.wall.filter((w) => cardData(idOf(s, w.uid)).kind === 'bomb').length);
  }
  // An orb already waiting is next turn's first attack, and every Static makes it better.
  if (P.hero === 'cass-cade') {
    for (const w of P.wall) v += 0.35 * sprungWorth(idOf(s, w.uid));
    v += 0.9 * Math.min(4, statics(s, p).length) * (P.wall.length ? 1 : 0.6);
  }
  for (const x of minionsOf(s, p)) v += minionWorth(s, x.uid);
  // Something to Rise next turn, and a slot to put it in.
  if (P.hero === 'brie-auche' && !s.gearOff[p]) v += Math.min(2.4, 1.6 * minionsInGrave(s, p).length) * (wallRoom(s, p) ? 1 : 0.4);
  if (P.tether) v += 0.3;
  // The next Grab will hit much harder, unless they shake it off first.
  if (P.magnet) v += 2.4;
  // Tatami cards can still block.
  v += 0.5 * P.wall.filter((w) => w.guard).length;
  return v + 0.6 * P.nextTurnAtk;
}

export function score(s: State, me: PlayerId, e: Eyes = LEVEL): number {
  const foe: PlayerId = me === 0 ? 1 : 0;
  if (s.result) return s.result.winner === me ? WIN : s.result.winner === null ? 0 : -WIN;
  return side(s, me, e) - side(s, foe, e) - (e.bite - 1) * Math.max(0, s.players[foe].mettle);
}
export const isWin = (x: number): boolean => x >= WIN;
export const chainPrice = (s: State): number => DATA.formats[s.format].chainLink;
