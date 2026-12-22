import { cardData } from '../cards/library';
import { newDuel } from './engine';
import type { DuelConfig, PlayerId, State, Uid } from './types';

/** One side of a rigged position, by card id. Decks are listed top first. */
export interface Side {
  hand?: string[];
  memory?: string[];
  deck?: string[];
  grave?: string[];
  wall?: (string | { id: string; faceUp: boolean; guard?: true } | { id: string; minion: true; rested?: true; crumbs?: number })[];
  /** Your live bombs, in their wall unless `mine`. */
  bombs?: { id: string; fuse?: number; mine?: true }[];
  mettle?: number;
  blade?: boolean;
  tether?: boolean;
  /** Your magnet is on them. */
  magnet?: boolean;
}

/**
 * A duel set up mid-game, with the active player standing in their main phase.
 * Lessons and tests start from these: the same engine, just a chosen position.
 */
export function position(cfg: Omit<DuelConfig, 'decks'>, sides: [Side, Side], active: PlayerId = 0): State {
  const s = newDuel({ ...cfg, first: 0 }).state;
  const cards: State['cards'] = {};
  let n = 0;
  const make = (id: string, owner: PlayerId): Uid => {
    const uid = `c${++n}`;
    cards[uid] = { uid, id: cardData(id).id, owner };
    return uid;
  };
  sides.forEach((side, i) => {
    const p = i as PlayerId;
    const P = s.players[p];
    const zone = (ids: string[] | undefined) => (ids ?? []).map((id) => make(id, p));
    P.hand = zone(side.hand);
    P.memory = zone(side.memory);
    P.deck = zone(side.deck);
    P.grave = zone(side.grave);
    P.wall = (side.wall ?? []).map((w) =>
      typeof w !== 'string' && 'minion' in w ? { uid: make(w.id, p), faceUp: true, stood: !w.rested, crumbs: w.crumbs ?? 0 } : typeof w === 'string' ? { uid: make(w, p), faceUp: false } : { uid: make(w.id, p), faceUp: w.faceUp, ...(w.guard && { guard: w.guard }) });
    for (const b of side.bombs ?? []) s.bombs.push({ uid: make(b.id, p), wall: b.mine ? p : p === 0 ? 1 : 0, fuse: b.fuse ?? cardData(b.id).fuse ?? 1 });
    P.list = [...P.hand, ...P.memory, ...P.deck, ...P.grave, ...P.wall.map((w) => w.uid), ...s.bombs.map((b) => b.uid).filter((u) => cards[u]!.owner === p)].map((u) => cards[u]!.id);
    P.mettle = side.mettle ?? P.mettle;
    P.blade = side.blade ?? P.blade;
    P.tether = side.tether ?? false;
    P.magnet = side.magnet ?? false;
    P.stood = p === active;
  });
  // Turn 3, so nothing about the first turn applies.
  return {
    ...s, cards, turn: 3, active, phase: 'main', tasks: [], decision: { kind: 'main', p: active },
    mettleAtTurn: [s.players[0].mettle, s.players[1].mettle],
  };
}
