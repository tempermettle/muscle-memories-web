import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import { abilityDef, blood, bloodBonus, ledBy, lifeOf, minionAt, ownerOf, statics, wallStatics, type Op, type PlayerId, type State, type Uid } from '../engine';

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
  prep: () => 0.5,
  gain: (o) => (o as { n: number }).n,
  standMinions: () => 1.5,
  rise: () => 4,
  moreRise: (o) => 2.5 * (o as { n: number }).n,
  benchMinion: () => 2,
  sortTop: () => 0.9,
  salvage: () => 1.5,
  offer: () => 3,
  stale: () => 0,
  keepOneMemory: () => -1.5,
  memoryToDeck: () => 0,
  place: (o) => 0.9 * (o as { n: number }).n,
  reload: (o) => 0.4 * (o as { n: number }).n,
  topToWall: (o) => 1.3 * (o as { max: number }).max,
  rewrite: () => 3,
  drawToGrasp: () => 2,
  loop: () => 0,
};
export const opsWorth = (ops: readonly Op[] | undefined): number => (ops ?? []).reduce((n, o) => n + OPS[o.op](o), 0);

export const idOf = (s: State, uid: Uid): string => s.cards[uid]!.id;

/** What an attack card would swing for if you declared it now. */
export function swing(s: State, p: PlayerId, id: string, from: 'hand' | 'wall' = 'hand'): number {
  const c = cardData(id);
  const def = cardDef(id);
  const P = s.players[p];
  // Some bonuses count this attack, or your hand, so look as if it had been declared and paid for.
  const players = [...s.players] as State['players'];
  players[p] = { ...P, hand: P.hand.slice(from === 'wall' ? c.startup : 1 + c.startup), turn: { ...P.turn, attacks: P.turn.attacks + 1 } };
  const own = def.atk?.({ s: { ...s, players }, p }) ?? 0;
  const adapt = Math.max(0, ...(def.adapt ?? []).map((o) => o.atk ?? 0));
  const wall = from === 'wall' ? (def.sprung?.atk ?? 0) + wallStatics(s, p).reduce((n, x) => n + (x.atk ?? 0), 0) : 0;
  return (c.atk ?? 0) + own + wall + adapt + P.turn.next.atk + (P.blade ? 1 : 0) + (c.recovery ? bloodBonus(blood(s, p)) : 0);
}

/** What a card gets for coming from the wall, beyond its ATK. */
export function fromWallWorth(s: State, p: PlayerId, id: string): number {
  const d = cardDef(id);
  const each = wallStatics(s, p).reduce((n, x) => n + opsWorth(x.ops) + (x.guardCrush && cardData(id).kind === 'attack' ? 1 : 0), 0);
  return each + opsWorth(d.sprung?.ops) + (d.resolve ?? []).reduce((n, o) => n + (o.op === 'when' && o.cond === 'sprung' ? opsWorth(o.then) : 0), 0);
}

/** What a wall card gains by waiting there: it will cost less, and hit harder. */
export const sprungWorth = (id: string): number => {
  const x = cardDef(id).sprung;
  return x ? (x.less ?? 0) + 0.7 * (x.atk ?? 0) + opsWorth(x.ops) : 0;
};

/** A ◆ Static helps from Memory, unless a copy of it is already on. */
export const staticWorth = (s: State, p: PlayerId, id: string): number =>
  (cardDef(id).memory?.timing === 'static' && !statics(s, p).some((x) => x.src === id) ? (s.players[p].hero === 'cass-cade' ? 2.6 : 0.8) : 0);

/** Card value outside any one moment: what you'd rather keep. */
export function keep(id: string): number {
  const c = cardData(id);
  const d = cardDef(id);
  if (c.kind === 'attack' || c.kind === 'bomb') return (c.atk ?? 0) + 0.5 * sprungWorth(id) + 0.6 * opsWorth(d.onHit) + (d.undertow ? 0.3 : 0) + (d.goesTo === 'wall' ? 1.2 : 0) + 0.8 * opsWorth(d.onConnect) + opsWorth(d.onPlay) - 0.6 * c.startup - 0.3 * c.recovery;
  if (c.kind === 'minion') return (c.atk ?? 0) + 0.4 * c.def + opsWorth(d.onHit) + opsWorth(d.onPlay) + (d.leads ? 1.2 : 0) + (d.freeRise ? 1 : 0) - 0.4 * c.recovery - 0.3 * c.startup;
  if (c.kind === 'defenceReaction') return c.def + (d.goesTo === 'wall' ? 1 : 0) + 0.7 * opsWorth(d.resolve) + 0.4 * opsWorth(d.perfectGuard);
  if (c.kind === 'instant') return 2.6 + opsWorth(d.resolve) - 0.8 * c.startup;
  if (d.grab) return opsWorth(d.resolve) - 0.6 * c.startup - 0.3 * c.recovery + 1.5; // The magnet makes them bigger than they look.
  return c.kind === 'attackReaction' ? 3.4 : c.def; // Reactions that find no Action are blockers.
}

/** What a minion would swing for from its slot. */
export function minionSwing(s: State, p: PlayerId, uid: Uid): number {
  const c = cardData(idOf(s, uid));
  return (c.atk ?? 0) + ledBy(s, p, uid).reduce((n, x) => n + x.n, 0) + s.players[p].turn.next.atk;
}

/** What a minion in play is still worth to its owner. It loses a crumb every turn, so its life is how often it will attack. */
export function minionWorth(s: State, uid: Uid): number {
  const m = minionAt(s, uid);
  if (!m) return 0;
  const c = cardData(idOf(s, uid));
  const d = cardDef(c.id);
  const each = 0.55 * (c.atk ?? 0) + opsWorth(d.onHit) * 0.4 + opsWorth(d.onPlay) - 0.5 * c.recovery + (d.leads ? 0.8 : 0) + (d.freeRise ? 0.4 : 0);
  // A rested one takes a crumb before it can attack.
  const attacks = Math.max(0, lifeOf(s, m) - (m.stood ? 0 : 1));
  return each * Math.min(3, attacks) * 0.75;
}

/** What it's worth to hit one of their minions for this much. She can Rise it again, so it's worth less than it does in play. */
export const hitMinion = (s: State, at: Uid, atk: number): number => {
  const life = lifeOf(s, minionAt(s, at)!);
  const again = s.players[ownerOf(s, at)].hero === 'brie-auche' ? 0.6 : 1;
  return again * (atk >= life ? 0.3 + 0.9 * minionWorth(s, at) : (0.6 * atk * minionWorth(s, at)) / life);
};

export const abilitySwing = (s: State, p: PlayerId, id: string, vented: number): number => {
  const a = abilityDef(id).attack!;
  const P = s.players[p];
  return a.atk + (a.perVent ?? 0) * vented + P.turn.next.atk + (P.blade ? 1 : 0) + bloodBonus(Math.max(0, blood(s, p) - 3));
};
