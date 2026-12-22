import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import { abilityDef, blood, bloodBonus, type Op, type PlayerId, type State, type Uid } from '../engine';

/** Rough value of an effect, counted in Mettle. */
const OPS: Record<Op['op'], (o: Op) => number> = {
  draw: (o) => 0.9 * (o as { n: number }).n + 0.4 * ((o as { perBomb?: number }).perBomb ?? 0),
  damage: (o) => ((o as { to: string }).to === 'opp' ? 1 : -1) * (o as { n: number }).n,
  null: () => 0.7,
  rattle: (o) => 0.9 * (o as { n: number }).n,
  topToMemory: () => 0.6,
  wallToTheirDeck: () => 1.1,
  stand: () => 3,
  next: (o) => 0.7 * ((o as { atk?: number }).atk ?? 0) + 0.6 * ((o as { less?: number }).less ?? 0)
    + ((o as { guardCrush?: number }).guardCrush ? 1.2 : 0) + ((o as { undertow?: true }).undertow ? 0.5 : 0),
  nextTurnAttack: () => 1.2,
  chainLess: () => 0.5,
  noRecoveryLess: () => 0.6,
  handToWall: () => 0.7,
  handToMemory: () => 0.5,
  lookTop: () => 0.3,
  graveToDeck: () => 0.3,
  attackBonus: (o) => (o as { atk?: number }).atk ?? 0,
  blockerBonus: (o) => (o as { def: number }).def,
  addBlade: () => 1.4,
  counter: () => 2.5,
  counterAttack: () => 5,
  tether: () => 1.3,
  swap: (o) => 0.3 * (o as { n: number }).n,
  // Half the time the condition won't hold.
  when: (o) => 0.5 * opsWorth((o as { then: Op[] }).then),
  either: (o) => Math.max(...(o as { options: { ops: Op[] }[] }).options.map((x) => opsWorth(x.ops))),
  burn: (o) => 0.8 * opsWorth((o as { then: Op[] }).then) - 0.4,
  plant: () => 2,
  passBack: () => 0,
  tickOne: () => 1,
  tickAll: () => 1.2,
  throwBombs: () => 3.5,
  lightAll: () => 4,
  lookHand: () => 0.3,
  grab: (o) => (o as { n: number }).n + 0.8 * opsWorth((o as { then?: Op[] }).then),
  nextGrab: (o) => 0.5 * ((o as { more?: number }).more ?? 0) + 0.7 * ((o as { less?: number }).less ?? 0),
  magnetize: () => 2.5,
  recall: (o) => 0.9 * (o as { n: number }).n,
  cantStand: () => 1.8,
  keepOneMemory: () => -1.5,
  memoryToDeck: () => 0,
};
export const opsWorth = (ops: readonly Op[] | undefined): number => (ops ?? []).reduce((n, o) => n + OPS[o.op](o), 0);

export const idOf = (s: State, uid: Uid): string => s.cards[uid]!.id;

/** What an attack card would swing for if you declared it now. */
export function swing(s: State, p: PlayerId, id: string): number {
  const c = cardData(id);
  const def = cardDef(id);
  const P = s.players[p];
  // Some bonuses count this attack, or your hand, so look as if it had been declared and paid for.
  const players = [...s.players] as State['players'];
  players[p] = { ...P, hand: P.hand.slice(1 + c.startup), turn: { ...P.turn, attacks: P.turn.attacks + 1 } };
  const own = def.atk?.({ s: { ...s, players }, p }) ?? 0;
  const adapt = Math.max(0, ...(def.adapt ?? []).map((o) => o.atk ?? 0));
  return (c.atk ?? 0) + own + adapt + P.turn.next.atk + (P.blade ? 1 : 0) + (c.recovery ? bloodBonus(blood(s, p)) : 0);
}

/** Card value outside any one moment: what you'd rather keep. */
export function keep(id: string): number {
  const c = cardData(id);
  const d = cardDef(id);
  if (c.kind === 'attack' || c.kind === 'bomb') return (c.atk ?? 0) + 0.6 * opsWorth(d.onHit) + (d.undertow ? 0.3 : 0) + (d.goesTo === 'wall' ? 1.2 : 0) + 0.8 * opsWorth(d.onConnect) + opsWorth(d.onPlay) - 0.6 * c.startup - 0.3 * c.recovery;
  if (c.kind === 'defenceReaction') return c.def + (d.goesTo === 'wall' ? 1 : 0) + 0.7 * opsWorth(d.resolve) + 0.4 * opsWorth(d.perfectGuard);
  if (c.kind === 'instant') return 2.6 + opsWorth(d.resolve) - 0.8 * c.startup;
  if (d.grab) return opsWorth(d.resolve) - 0.6 * c.startup - 0.3 * c.recovery + 1.5; // The magnet makes them bigger than they look.
  return c.kind === 'attackReaction' ? 3.4 : c.def; // Reactions that find no Action are blockers.
}

export const abilitySwing = (s: State, p: PlayerId, id: string, vented: number): number => {
  const a = abilityDef(id).attack!;
  const P = s.players[p];
  return a.atk + (a.perVent ?? 0) * vented + P.turn.next.atk + (P.blade ? 1 : 0) + bloodBonus(Math.max(0, blood(s, p) - 3));
};
