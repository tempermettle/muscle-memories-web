import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import { emit, moveCard, other, ownerOf, queue, type Draft } from './core';
import { choose } from './ops';
import { RULINGS } from './rulings';
import type { Bomb, PlayerId, StackItem, State, Uid, Zone } from './types';

const isBomb = (s: State, u: Uid): boolean => cardData(s.cards[u]!.id).kind === 'bomb';

/** This player's live bombs, in either wall or just one. */
export const bombsOf = (s: State, p: PlayerId, wall?: PlayerId): Bomb[] =>
  s.bombs.filter((b) => s.cards[b.uid]!.owner === p && (wall === undefined || b.wall === wall));

/** A bomb needs a card in the wall to stick to. Another bomb won't do. */
export const canStick = (s: State, wall: PlayerId): boolean => s.players[wall].wall.length > 0;

export const bombsInHand = (s: State, p: PlayerId): Uid[] => s.players[p].hand.filter((u) => isBomb(s, u));
/** Bombs set in your own wall. They're armed, and don't tick. */
export const armed = (s: State, p: PlayerId): Uid[] => s.players[p].wall.map((w) => w.uid).filter((u) => isBomb(s, u));

export function stick(d: Draft, uid: Uid, from: Zone, wall: PlayerId, how: 'throw' | 'plant'): void {
  const fuse = cardData(d.s.cards[uid]!.id).fuse ?? 1;
  moveCard(d, uid, from, 'bomb', { reason: how });
  d.s.bombs.push({ uid, wall, fuse });
  emit(d, ownerOf(d.s, uid), { e: 'stick', uid, wall, fuse, how });
}

/** Bombs you could move from your wall to theirs: armed ones, and yours that were passed back. */
export const plantable = (s: State, p: PlayerId): Uid[] =>
  (canStick(s, other(p)) ? [...bombsOf(s, p, p).map((b) => b.uid), ...armed(s, p)] : []);

/** Their bombs in your wall that you could send home when your attack hits. */
export const passable = (s: State, p: PlayerId): Uid[] =>
  (canStick(s, other(p)) ? bombsOf(s, other(p), p).filter((b) => !cardDef(s.cards[b.uid]!.id).sticky).map((b) => b.uid) : []);

export function moveBomb(d: Draft, uid: Uid, how: 'plant' | 'pass'): void {
  const b = d.s.bombs.find((x) => x.uid === uid);
  if (!b) return stick(d, uid, 'wall', other(ownerOf(d.s, uid)), 'plant');
  b.wall = other(b.wall);
  emit(d, how === 'pass' ? other(ownerOf(d.s, uid)) : ownerOf(d.s, uid), { e: 'stick', uid, wall: b.wall, fuse: b.fuse, how });
}

export function tick(d: Draft, uids: Uid[]): void {
  for (const b of d.s.bombs) {
    if (!uids.includes(b.uid) || b.fuse <= 0) continue;
    b.fuse -= 1;
    emit(d, ownerOf(d.s, b.uid), { e: 'fuse', uid: b.uid, n: b.fuse });
  }
}

/** Set off the next bomb that has burned down. Its owner picks the order. False if there is none. */
export function goOff(d: Draft): boolean {
  const { s } = d;
  const due = s.bombs.filter((b) => b.fuse <= 0);
  if (!due.length) return false;
  const turn = due.filter((b) => ownerOf(s, b.uid) === s.active);
  const now = turn.length ? turn : due;
  if (now.length > 1) choose(d, ownerOf(s, now[0]!.uid), 'bomb', 'bombOrder', now.map((b) => b.uid), 1, 1);
  else launch(d, now[0]!.uid);
  return true;
}

/** The bomb attacks whoever's wall it is in. The other player is the attacker. */
export function launch(d: Draft, uid: Uid): void {
  const { s } = d;
  const b = s.bombs.find((x) => x.uid === uid)!;
  const p = other(b.wall);
  const card = cardData(s.cards[uid]!.id);
  const def = cardDef(card.id);
  s.bombs = s.bombs.filter((x) => x !== b);
  moveCard(d, uid, 'bomb', 'stack', { reason: 'goOff' });
  const item: StackItem = { id: s.nextItem++, kind: 'attack', as: 'bomb', p, uid, src: card.id, from: 'bomb', target: null };
  s.players[ownerOf(s, uid)].turn.booms += 1;
  emit(d, p, { e: 'bombOff', item });
  s.stack.push(item);
  // Nobody declared this, so nothing waiting for "the next attack you declare" is spent on it.
  s.combat = {
    item: item.id, attacker: p, src: card.id, from: 'bomb', baseAtk: card.atk ?? 0, recovery: 0, isSuper: false, isBomb: true, adapt: null,
    blockers: [], guards: [], atkMods: [], guardCrush: def.guardCrush ? [def.guardCrush] : [], undertow: false, firstThisTurn: false, firstAway: false, minion: null, at: null, drawIfFull: 0,
  };
  queue(d, { op: 'askBlock', p: b.wall, src: '' });
}

/** What your attack does with bombs once it connects: plant yours, or pass theirs back. */
export function afterConnect(d: Draft, p: PlayerId, hit: boolean, byBomb: boolean): void {
  if (byBomb && !RULINGS.bombHitsMoveBombs) return;
  if (hit) queue(d, { op: 'passBack', p, src: 'bomb' });
  if (d.s.players[p].hero === 'art-tillery' && !d.s.gearOff[p]) queue(d, { op: 'plant', p, src: 'plant' });
}
