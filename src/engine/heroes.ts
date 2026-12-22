import { DATA } from '../cards/library';
import { canTakeTop, wallLimit } from './core';
import type { Op, PlayerId, State } from './types';

export interface AbilityDef {
  id: string;
  hero: string;
  name: string;
  /**
   * free: your turn, empty stack, happens at once.
   * action: rests you and goes on the stack.
   * attack: a super that attacks.
   * instant: your turn, any time.
   */
  how: 'free' | 'action' | 'attack' | 'instant';
  isSuper: boolean;
  /** Memory cards it costs. */
  memory: (s: State) => number;
  /** Wall cards to put on the bottom of your deck. */
  vent: (s: State, p: PlayerId) => { min: number; max: number };
  /** Why it can't be used now, beyond its price and timing. */
  blocked: (s: State, p: PlayerId) => string | null;
  ops: Op[];
  attack?: { atk: number; guardCrush: number; perVent?: number; after?: Op[] };
}

export const has = (s: State, p: PlayerId, hero: string): boolean => s.players[p].hero === hero && !s.gearOff[p];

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
  s.gearOff[p] ? [] : ABILITIES.filter((a) => a.hero === s.players[p].hero);
