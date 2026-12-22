import { DATA, cardData } from '../cards/library';
import type {
  CardData, EventBody, GameEvent, NextAttack, PlayerId, PlayerState, Result, StackItem, State, Task, TurnFlags, Uid, Zone,
} from './types';
import { step } from './rng';
import { RULINGS } from './rulings';

/** A state being changed by one move, with the events it has produced so far. */
export interface Draft { s: State; ev: GameEvent[] }

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);

export const freshNext = (): NextAttack => ({ atk: 0, less: 0, drawIfFull: 0, guardCrush: 0, undertow: false });

export function freshTurn(): TurnFlags {
  return {
    attacks: 0, away: 0, walls: 0, minions: 0, rises: 0, moreRises: 0, freeRise: false, hit: false, next: freshNext(), grab: { less: 0, more: 0 }, chainLess: 0, noRecoveryLess: 0,
    chainReady: false, shadowReady: false, galeForce: false, used: [], into: null, cheapLink: false, booms: 0, cantStand: false, guardBroke: false,
  };
}

const cloneItem = (i: StackItem): StackItem => ({ ...i });
const clonePlayer = (P: PlayerState): PlayerState => ({
  ...P, hand: [...P.hand], deck: [...P.deck], memory: [...P.memory], grave: [...P.grave], wall: P.wall.map((w) => ({ ...w })),
  turn: { ...P.turn, next: { ...P.turn.next }, grab: { ...P.turn.grab }, used: [...P.turn.used] },
});

/**
 * Copies everything a move can change. The card table and deck lists never
 * change, and neither does a queued step, so those are shared. Bots copy the
 * duel thousands of times a move, so this is written out by hand: a test
 * checks nothing given to `apply` is ever changed.
 */
export function cloneState(s: State): State {
  return {
    ...s,
    arena: [...s.arena],
    players: [clonePlayer(s.players[0]), clonePlayer(s.players[1])],
    bombs: s.bombs.map((b) => ({ ...b })),
    stack: s.stack.map(cloneItem),
    resolving: s.resolving && cloneItem(s.resolving),
    combat: s.combat && {
      ...s.combat, atkMods: [...s.combat.atkMods], guardCrush: [...s.combat.guardCrush], guards: [...s.combat.guards],
      blockers: s.combat.blockers.map((b) => ({ ...b })),
    },
    priority: s.priority && { ...s.priority },
    tasks: [...s.tasks],
    mettleAtTurn: [...s.mettleAtTurn],
  };
}

export function emit(d: Draft, player: PlayerId, body: EventBody): void {
  d.ev.push({ ...body, seq: d.ev.length, player });
}

export function random(d: Draft, n: number): number {
  const r = step(d.s.rng);
  d.s.rng = r.state;
  return Math.floor(r.value * n);
}

export function shuffle(d: Draft, xs: unknown[]): void {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = random(d, i + 1);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
}

export const cardOf = (s: State, uid: Uid): CardData => {
  const c = s.cards[uid];
  if (!c) throw new Error(`No card ${uid}`);
  return cardData(c.id);
};

export const ownerOf = (s: State, uid: Uid): PlayerId => s.cards[uid]!.owner;

/** Queue steps to run next, before anything already waiting. */
export function queue(d: Draft, ...tasks: Task[]): void {
  d.s.tasks.unshift(...tasks);
}

/* ------------------------------------------------------------------ zones */

const isPublic = (z: Zone) => z === 'memory' || z === 'grave' || z === 'stack' || z === 'block' || z === 'bomb';

export interface MoveOptions { faceUp?: boolean; guard?: true; minion?: { stood: boolean }; bottom?: boolean; reason: string }

/** Takes a card out of its zone, and says if everyone had seen it. */
function take(P: PlayerState, uid: Uid, from: Zone): boolean {
  if (from === 'wall') {
    const i = P.wall.findIndex((w) => w.uid === uid);
    if (i < 0) throw new Error(`${uid} is not in the wall`);
    return P.wall.splice(i, 1)[0]!.faceUp;
  }
  if (from === 'stack' || from === 'block' || from === 'bomb') return true;
  const zone = P[from];
  const i = zone.indexOf(uid);
  if (i < 0) throw new Error(`${uid} is not in ${from}`);
  zone.splice(i, 1);
  return isPublic(from);
}

/** The one way a card changes zone. Cards always live in their owner's zones. */
export function moveCard(d: Draft, uid: Uid, from: Zone, to: Zone, o: MoveOptions): void {
  const owner = ownerOf(d.s, uid);
  const P = d.s.players[owner];
  const minion = from === 'wall' && P.wall.some((w) => w.uid === uid && w.crumbs !== undefined);
  const wasUp = take(P, uid, from);
  const faceUp = to === 'wall' ? (o.faceUp ?? false) : isPublic(to);
  if (to === 'wall') P.wall.push(o.guard ? { uid, faceUp, guard: true } : o.minion ? { uid, faceUp, stood: o.minion.stood, crumbs: 0 } : { uid, faceUp });
  else if (to === 'deck') {
    if (o.bottom === false) P.deck.unshift(uid);
    else P.deck.push(uid);
  } else if (to !== 'stack' && to !== 'block' && to !== 'bomb') P[to].push(uid);
  emit(d, owner, { e: 'move', uid, owner, from, to, faceUp: wasUp || faceUp, reason: o.reason });
  if (minion) emit(d, owner, { e: 'minionLeave', uid, to });
}

export const activeArena = (s: State): string | null => (s.arenaOn ? (s.arena[0] ?? null) : null);

/** An arena can change how many cards a wall holds. */
export const wallLimit = (s: State, p: PlayerId): number => s.players[p].wallSize + (activeArena(s) === 'tatami-room' ? 1 : activeArena(s) === 'crowded-kitchen' ? -1 : 0);
export const wallRoom = (s: State, p: PlayerId): number => Math.max(0, wallLimit(s, p) - s.players[p].wall.length);

/* ------------------------------------------------------------ life and deck */

export function endDuel(d: Draft, result: Result, by: PlayerId): void {
  if (d.s.result) return;
  d.s.result = result;
  d.s.tasks = [];
  d.s.decision = null;
  d.s.priority = null;
  emit(d, by, { e: 'duelEnd', winner: result.winner, reason: result.reason });
}

/** Damage ends the duel the moment a fighter reaches 0, so the first effect to resolve decides. */
export function damage(d: Draft, to: PlayerId, n: number, src: string, by: PlayerId): number {
  if (n <= 0 || d.s.result) return 0;
  const P = d.s.players[to];
  P.mettle -= n;
  emit(d, by, { e: 'damage', to, n, mettle: P.mettle, src });
  // Losing Mettle to your own effect hands the win to the other fighter.
  if (P.mettle <= 0) endDuel(d, { winner: other(to), reason: 'knockout' }, by);
  return n;
}

export function decideByMettle(d: Draft, reason: Result['reason'], by: PlayerId): void {
  const [a, b] = [d.s.players[0].mettle, d.s.players[1].mettle];
  endDuel(d, { winner: a === b ? null : a > b ? 0 : 1, reason }, by);
}

/** Can a card be taken from the top of this deck, reshuffling first if the format allows it? */
export function canTakeTop(s: State, p: PlayerId): boolean {
  const P = s.players[p];
  return P.deck.length > 0 || (DATA.formats[s.format].deckOut === 'reshuffle' && P.grave.length > 0);
}

/** The top card of the deck, or null if there is none. */
export function topOfDeck(d: Draft, p: PlayerId): Uid | null {
  const P = d.s.players[p];
  if (!P.deck.length && DATA.formats[d.s.format].deckOut === 'reshuffle' && P.grave.length) {
    P.deck = P.grave;
    P.grave = [];
    shuffle(d, P.deck);
    emit(d, p, { e: 'reshuffle', n: P.deck.length });
  }
  return P.deck[0] ?? null;
}

export function draw(d: Draft, p: PlayerId, n: number, reason: string): void {
  for (let i = 0; i < n && !d.s.result; i++) {
    const uid = topOfDeck(d, p);
    if (uid === null) {
      if (DATA.formats[d.s.format].deckOut === 'mettle') decideByMettle(d, 'deckOut', p);
      return;
    }
    moveCard(d, uid, 'deck', 'hand', { reason });
  }
}

export function topToMemory(d: Draft, p: PlayerId, reason: string): boolean {
  const uid = topOfDeck(d, p);
  if (uid === null) {
    if (!RULINGS.onlyDrawsEndNostalgia && DATA.formats[d.s.format].deckOut === 'mettle') decideByMettle(d, 'deckOut', p);
    return false;
  }
  moveCard(d, uid, 'deck', 'memory', { reason });
  return true;
}

/** The magnet comes off. `p` is the player who put it there. */
export function dropMagnet(d: Draft, p: PlayerId): void {
  if (!d.s.players[p].magnet) return;
  d.s.players[p].magnet = false;
  emit(d, p, { e: 'counters', what: 'magnet', n: 0 });
}

export function stand(d: Draft, p: PlayerId, reason: Extract<GameEvent, { e: 'stand' }>['reason']): void {
  const P = d.s.players[p];
  if (P.turn.cantStand && reason !== 'turn') return;
  P.stood = true;
  P.turn.chainReady = false;
  P.turn.shadowReady = false;
  emit(d, p, { e: 'stand', reason });
}

/* --------------------------------------------------------------- the stack */

export const attackOnStack = (s: State): StackItem | null =>
  s.combat ? (s.stack.find((i) => i.id === s.combat!.item) ?? null) : null;

/** Card id and name behind a stack item, for events and messages. */
export const itemName = (i: StackItem): string => (i.uid || i.from === 'memory' || i.from === 'minion' ? cardData(i.src).name : i.src);
