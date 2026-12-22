import { DATA } from '../cards/library';
import { bombsInHand, bombsOf, canStick } from './bombs';
import { minionsInGrave, minionsOf, riseIsFree, risesLeft } from './minions';
import { canTakeTop, other, wallLimit, wallRoom } from './core';
import type { Element, FormatId, Op, PlayerId, State } from './types';

export interface AbilityDef {
  id: string;
  hero: string;
  name: string;
  /**
   * free: your turn, empty stack, happens at once.
   * action: rests you and goes on the stack.
   * attack: a super that attacks.
   * instant: your turn, any time.
   * end: offered in your End step, and goes on the stack.
   * reaction: answers something on the stack, on either turn.
   */
  how: 'free' | 'action' | 'attack' | 'instant' | 'reaction' | 'end';
  /** An Instant that also works on the other player's turn. */
  anyTurn?: true;
  /** Only the hero's full version has it. */
  only?: FormatId;
  /** A reaction only the defender can use against an attack. */
  defence?: true;
  /** It is a Grab. */
  grab?: true;
  oncePerTurn?: true;
  /** Hand cards it costs: one card of any of these elements. */
  pitch?: Element[];
  isSuper: boolean;
  /** Memory cards it costs. */
  memory: (s: State, p: PlayerId) => number;
  /** Wall cards to put on the bottom of your deck. */
  vent: (s: State, p: PlayerId) => { min: number; max: number };
  /** Why it can't be used now, beyond its price and timing. */
  blocked: (s: State, p: PlayerId) => string | null;
  ops: Op[] | ((s: State) => Op[]);
  attack?: { atk: number; guardCrush: number; perVent?: number; after?: Op[] };
}

/** What Arielle's blade counter adds to her attacks. */
export const BLADE = 1;

export const has = (s: State, p: PlayerId, hero: string): boolean => s.players[p].hero === hero && !s.gearOff[p];

/** Is this player's opponent tethered to them? */
export const tethered = (s: State, p: PlayerId): boolean => s.players[p].tether;

export const blood = (s: State, p: PlayerId): number => (has(s, p, 'drew-blood') ? s.players[p].memory.length : 0);
export const inBloodRage = (s: State, p: PlayerId): boolean => blood(s, p) >= 4;
/** Drew's attacks with Recovery grow with Blood. */
export const bloodBonus = (b: number): number => (b >= 4 ? 4 : b === 3 ? 2 : b === 2 ? 1 : 0);

const superPrice = (s: State) => DATA.formats[s.format].super;
const none = () => 0;
const noVent = () => ({ min: 0, max: 0 });

const cantStand = (s: State, p: PlayerId): string | null => {
  if (s.players[p].stood) return 'you are already standing';
  return s.players[p].turn.cantStand ? "you can't stand this turn" : null;
};

export const ABILITIES: AbilityDef[] = [
  {
    id: 'case-swap', hero: 'cass-cade', name: 'Case Swap', how: 'free', isSuper: false, oncePerTurn: true,
    memory: none, vent: () => ({ min: 1, max: 1 }), blocked: () => null,
    ops: [{ op: 'topToWall', max: 1 }],
  },
  {
    id: 'rewrite', hero: 'cass-cade', name: 'Rewrite', how: 'instant', isSuper: true, anyTurn: true,
    memory: superPrice, vent: noVent,
    blocked: (s, p) => (!s.players[p].hand.length ? 'you have no cards in hand' : wallRoom(s, p) ? null : 'your wall has no empty slot'),
    ops: [{ op: 'rewrite' }],
  },
  {
    id: 'test-case', hero: 'cass-cade', name: 'Test Case', how: 'instant', isSuper: true,
    memory: superPrice, vent: noVent,
    blocked: (s, p) => (!wallRoom(s, p) ? 'your wall has no empty slot' : canTakeTop(s, p) ? null : 'your deck and graveyard are empty'),
    ops: [{ op: 'topToWall', max: 3 }],
  },
  {
    id: 'rise', hero: 'brie-auche', name: 'Rise', how: 'free', isSuper: false,
    memory: (s, p) => (riseIsFree(s, p) ? 0 : 1), vent: noVent,
    blocked: (s, p) => (risesLeft(s, p) <= 0 ? 'you already used it this turn'
      : !minionsInGrave(s, p).length ? 'there is no minion in your graveyard'
        : wallRoom(s, p) ? null : 'your wall has no empty slot'),
    ops: [{ op: 'rise' }],
  },
  {
    id: 'fresh-batch', hero: 'brie-auche', name: 'Fresh Batch', how: 'free', isSuper: true,
    memory: superPrice, vent: noVent, blocked: () => null,
    ops: [{ op: 'moreRise', n: 2, free: true }],
  },
  {
    id: 'peace-offering', hero: 'brie-auche', name: 'Peace Offering', how: 'reaction', defence: true, isSuper: true,
    memory: superPrice, vent: noVent,
    blocked: (s, p) => (minionsOf(s, p).length ? null : 'you have no minion in play'),
    ops: [{ op: 'offer' }],
  },
  {
    id: 'magnetize', hero: 'paul-ariety', name: 'Magnetize', how: 'end', isSuper: false,
    memory: () => 1, vent: noVent,
    blocked: (s, p) => (s.players[p].magnet ? 'they are already magnetized' : null),
    ops: [{ op: 'damage', to: 'opp', n: 1 }, { op: 'magnetize' }],
  },
  {
    id: 'tidal-breaker', hero: 'paul-ariety', name: 'Tidal Breaker', how: 'action', isSuper: true, grab: true,
    memory: superPrice, vent: noVent, blocked: () => null,
    ops: [{ op: 'grab', n: 6 }],
  },
  {
    id: 'short-fuse', hero: 'art-tillery', name: 'Short Fuse', how: 'free', isSuper: false, oncePerTurn: true,
    // Pilot Light's ◆ Static pays for it.
    memory: (s, p) => (s.players[p].memory.some((u) => s.cards[u]!.id === 'pilot-light') ? 0 : 1),
    vent: noVent,
    blocked: (s, p) => (bombsOf(s, p).length ? null : 'you have no live bombs. One in your own wall is armed, not burning'),
    ops: [{ op: 'tickOne' }],
  },
  {
    id: 'firestorm', hero: 'art-tillery', name: 'Firestorm', how: 'free', isSuper: true,
    memory: superPrice, vent: noVent,
    blocked: (s, p) => {
      if (bombsOf(s, p, other(p)).length) return null;
      if (!canStick(s, other(p))) return 'their wall has no card for a bomb to stick to';
      return bombsInHand(s, p).length ? null : 'you have no bomb in hand or in their wall';
    },
    ops: [{ op: 'throwBombs', min: 0, max: 2 }, { op: 'lightAll' }],
  },
  {
    id: 'eye-of-the-storm', hero: 'art-tillery', name: 'Eye of the Storm', how: 'reaction', defence: true, isSuper: true,
    memory: superPrice, vent: noVent, blocked: () => null,
    ops: [{ op: 'attackBonus', atk: -4 }, { op: 'plant' }],
  },
  {
    id: 'hook-throw', hero: 'anne-kerr', name: 'Hook Throw', how: 'free', isSuper: false, oncePerTurn: true, pitch: ['Air', 'Water'],
    memory: none, vent: noVent,
    blocked: (s, p) => (tethered(s, p) ? 'they are already tethered' : null),
    ops: [{ op: 'tether' }],
  },
  {
    id: 'sanzu-crossing', hero: 'anne-kerr', name: 'Sanzu Crossing', how: 'reaction', isSuper: true,
    memory: superPrice, vent: noVent, blocked: () => null,
    ops: (s) => Array.from({ length: 3 }, () => ({ op: 'damage', to: 'opp', n: s.format === 'nostalgia' ? 2 : 1 })),
  },
  {
    id: 'hand-cannon', hero: 'anne-kerr', name: 'Hand Cannon', how: 'instant', isSuper: true, anyTurn: true, only: 'nostalgia',
    memory: superPrice, vent: noVent, blocked: () => null,
    ops: [{ op: 'damage', to: 'opp', n: 3 }],
  },
  {
    id: 'shadowstep', hero: 'drew-blood', name: 'Shadowstep', how: 'free', isSuper: false,
    memory: none, vent: noVent,
    blocked: (s, p) =>
      cantStand(s, p)
      ?? (inBloodRage(s, p) ? "you can't Shadowstep in Blood Rage" : null)
      ?? (s.players[p].turn.shadowReady ? null : 'it follows a card without Recovery that connected or resolved')
      ?? (canTakeTop(s, p) ? null : 'your deck and graveyard are empty'),
    ops: [{ op: 'topToMemory' }, { op: 'stand', reason: 'shadowstep' }],
  },
  {
    id: 'remnant-edge', hero: 'drew-blood', name: 'Remnant Edge', how: 'attack', isSuper: true,
    memory: superPrice, vent: noVent,
    blocked: (s, p) => (inBloodRage(s, p) ? null : 'it needs Blood Rage: 4 or more cards in your Memory'),
    ops: [],
    attack: { atk: 10, guardCrush: 2, after: [{ op: 'keepOneMemory' }] },
  },
  {
    id: 'anchor', hero: 'arielle-salt', name: 'Anchor', how: 'free', isSuper: false,
    memory: none,
    vent: (s, p) => (s.players[p].turn.galeForce ? { min: 0, max: 0 } : { min: 1, max: 1 }),
    blocked: cantStand,
    ops: [{ op: 'stand', reason: 'anchor' }],
  },
  {
    id: 'swap-blades', hero: 'arielle-salt', name: 'Swap Blades', how: 'free', isSuper: false,
    memory: none, vent: () => ({ min: 1, max: 1 }),
    blocked: (s, p) => (s.players[p].blade ? 'you already have your blades' : null),
    ops: [{ op: 'addBlade' }],
  },
  {
    id: 'refuel', hero: 'arielle-salt', name: 'Refuel', how: 'action', isSuper: false,
    memory: none, vent: noVent,
    blocked: (s, p) => {
      const P = s.players[p];
      const canSet = P.hand.length > 0 && P.wall.length < wallLimit(s, p);
      return canSet || !P.blade ? null : 'your tank is full and you have your blades';
    },
    ops: [{ op: 'handToWall', min: 0, max: 2 }, { op: 'addBlade' }],
  },
  {
    id: 'cyclone-cut', hero: 'arielle-salt', name: 'Cyclone Cut', how: 'attack', isSuper: true,
    memory: superPrice, vent: (s, p) => ({ min: 0, max: s.players[p].wall.length }),
    blocked: () => null,
    ops: [],
    attack: { atk: 6, guardCrush: 2, perVent: 2 },
  },
  {
    id: 'gale-force', hero: 'arielle-salt', name: 'Gale Force', how: 'instant', isSuper: true,
    memory: superPrice, vent: noVent,
    blocked: (s, p) => (s.players[p].turn.galeForce ? 'Anchor is already free this turn' : null),
    ops: [{ op: 'addBlade' }],
  },
];

const byId = new Map(ABILITIES.map((a) => [a.id, a]));
export function abilityDef(id: string): AbilityDef {
  const a = byId.get(id);
  if (!a) throw new Error(`Unknown ability ${id}`);
  return a;
}

export const abilitiesOf = (s: State, p: PlayerId): AbilityDef[] =>
  s.gearOff[p] ? [] : ABILITIES.filter((a) => a.hero === s.players[p].hero && (!a.only || a.only === s.format));

export const opsOf = (s: State, a: AbilityDef): Op[] => (typeof a.ops === 'function' ? a.ops(s) : a.ops);
