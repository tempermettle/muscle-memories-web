import { cardData } from '../cards/library';
import { cardDef } from '../cards/effects';
import { blood, bombsOf, minionsInGrave, minionsOf, statics, type Move, type PlayerId, type State } from '../engine';

/** One of Johnny's combos: what he's building, and how he knows it landed. */
export interface Plan {
  hero: string;
  name: string;
  /** Extra worth of a piece, so he keeps it. */
  piece: (id: string) => number;
  /** From 0 to 1: how close he is to being able to run it. */
  ready: (s: State, p: PlayerId) => number;
  /** Watches one step of a turn and says if the plan just landed. */
  landed: (before: State, m: Move, after: State, p: PlayerId) => boolean;
}

export const PLANS: Plan[] = [
  {
    hero: 'drew-blood',
    name: 'Blood Rage',
    piece: (id) => {
      const c = cardData(id);
      return c.kind === 'attack' && c.recovery ? 0.8 + 0.3 * c.recovery : id === 'hunger' ? 1.2 : 0;
    },
    ready: (s, p) => Math.min(1, blood(s, p) / 4) * (s.players[p].hand.some((u) => cardData(s.cards[u]!.id).recovery > 0) ? 1 : 0.6),
    landed: (before, _m, after, p) => {
      const c = before.combat;
      return c !== null && c.attacker === p && c.recovery > 0 && blood(before, p) >= 4 && after.players[p === 0 ? 1 : 0].mettle < before.players[p === 0 ? 1 : 0].mettle;
    },
  },
  {
    hero: 'arielle-salt',
    name: 'Full Tank',
    piece: (id) => {
      const c = cardData(id);
      return c.kind === 'attack' && c.startup === 1 ? 1.2 : id === 'whirl-cut' || id === 'lift-off' || id === 'gale-strike' ? 0.8 : 0;
    },
    ready: (s, p) => Math.min(1, s.players[p].wall.length / 3) * (s.players[p].blade ? 1 : 0.8),
    landed: (before, m, _after, p) => m.t === 'play' && before.active === p && before.decision?.kind === 'main'
      && cardData(before.cards[m.uid]!.id).kind === 'attack' && before.players[p].turn.attacks === 2,
  },
  {
    hero: 'anne-kerr',
    name: 'On the Hook',
    piece: (id) => (id === 'full-draw' ? 2.5 : id === 'ankle-cutter' ? 1.2 : id === 'tatami-flip' || id === 'tether-hook' || id === 'claw-hook' ? 0.8 : 0),
    ready: (s, p) => {
      const P = s.players[p];
      const bonus = [...P.hand, ...P.wall.map((w) => w.uid)].some((u) => ['full-draw', 'ankle-cutter'].includes(s.cards[u]!.id));
      return (bonus ? 0.6 : 0.2) + (P.memory.length >= 2 ? 0.3 : 0) + (P.tether ? 0.1 : 0);
    },
    // A Tethered bonus: Full Draw's ATK or Ankle Cutter's Guard Crush.
    landed: (before, _m, after, p) => {
      const c = before.combat;
      const P = before.players[p];
      return c !== null && c.attacker === p && ['full-draw', 'ankle-cutter'].includes(c.src) && P.tether && P.turn.cheapLink
        && after.players[p === 0 ? 1 : 0].mettle < before.players[p === 0 ? 1 : 0].mettle;
    },
  },
  {
    hero: 'art-tillery',
    name: 'Firestorm',
    piece: (id) => (cardData(id).kind === 'bomb' ? 1.6 : id === 'wind-up' ? 1.2 : id === 'pilot-light' ? 0.6 : 0),
    ready: (s, p) => {
      const P = s.players[p];
      const held = [...P.hand, ...P.wall.map((w) => w.uid)].filter((u) => cardData(s.cards[u]!.id).kind === 'bomb').length;
      return Math.min(1, 0.4 * Math.min(2, held + 1.5 * bombsOf(s, p, p === 0 ? 1 : 0).length) + 0.07 * Math.min(3, P.memory.length));
    },
    landed: (before, _m, after, p) => before.active === p && after.turn === before.turn && before.players[p].turn.booms < 2 && after.players[p].turn.booms >= 2,
  },
  {
    hero: 'paul-ariety',
    name: 'Zero Distance',
    piece: (id) => (cardDef(id).grab ? 1.6 : id === 'charge-field' ? 1 : id === 'static-cling' || id === 'surge-breaker' ? 0.6 : 0),
    ready: (s, p) => {
      const P = s.players[p];
      const grab = [...P.hand, ...P.wall.map((w) => w.uid)].some((u) => cardDef(s.cards[u]!.id).grab) || P.memory.length >= 3;
      return (P.magnet ? 0.6 : P.memory.length ? 0.2 : 0) + (grab ? 0.4 : 0);
    },
    // The magnet only comes off as they take damage when a Grab did it.
    landed: (before, _m, after, p) => before.players[p].magnet && !after.players[p].magnet
      && after.players[p === 0 ? 1 : 0].mettle < before.players[p === 0 ? 1 : 0].mettle,
  },
  {
    hero: 'brie-auche',
    name: 'Full Oven',
    piece: (id) => (cardData(id).kind === 'minion' ? 1 : id === 'preheat' || id === 'twice-baked' ? 1.2 : id === 'bakers-dozen' || id === 'bench-rest' ? 0.8 : 0),
    ready: (s, p) => Math.min(1, 0.3 * minionsOf(s, p).length + 0.15 * Math.min(2, minionsInGrave(s, p).length) + 0.08 * Math.min(3, s.players[p].memory.length)),
    // Three or more minion attacks in one turn.
    landed: (before, _m, after, p) => after.turn === before.turn && before.players[p].turn.minions < 3 && after.players[p].turn.minions >= 3,
  },
  {
    hero: 'cass-cade',
    name: 'The Cascade',
    piece: (id) => (cardDef(id).sprung ? 1.2 : cardDef(id).memory?.timing === 'static' ? 1 : 0),
    ready: (s, p) => {
      const P = s.players[p];
      const orbs = P.wall.filter((w) => cardData(s.cards[w.uid]!.id).kind === 'attack').length;
      return Math.min(1, 0.22 * Math.min(3, orbs) + 0.2 * Math.min(2, statics(s, p).length));
    },
    // Three cards from the wall in one turn, with a Static on.
    landed: (before, _m, after, p) => after.turn === before.turn && before.active === p && before.players[p].turn.walls < 3 && after.players[p].turn.walls >= 3
      && statics(after, p).length > 0,
  },
];

export const planFor = (hero: string): Plan | null => PLANS.find((x) => x.hero === hero) ?? null;

/** When either fighter is nearly out, combos stop mattering. */
export const planDead = (s: State): boolean => s.players[0].mettle <= 5 || s.players[1].mettle <= 5;
