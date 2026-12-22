import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import { cardOf, emit, moveCard, ownerOf, type Draft } from './core';
import { RULINGS } from './rulings';
import type { MinionSlot, PlayerId, State, Uid, Zone } from './types';

/** The minions this player has in play. A minion card set face down isn't one yet. */
export const minionsOf = (s: State, p: PlayerId): MinionSlot[] => s.players[p].wall.filter((w): w is MinionSlot => w.crumbs !== undefined);
export const minionAt = (s: State, uid: Uid): MinionSlot | undefined => minionsOf(s, ownerOf(s, uid)).find((w) => w.uid === uid);

/** Damage a minion can still take. */
export const lifeOf = (s: State, m: MinionSlot): number => cardOf(s, m.uid).def - m.crumbs;

export const isMinionCard = (s: State, u: Uid): boolean => cardData(s.cards[u]!.id).kind === 'minion';
export const minionsInGrave = (s: State, p: PlayerId): Uid[] => s.players[p].grave.filter((u) => isMinionCard(s, u));

/** Memory it costs to attack with a minion that is already in play. */
export const minionPrice = (s: State, uid: Uid): number => (RULINGS.minionsPayPrintedRecovery ? cardOf(s, uid).recovery : 1);

/** ATK a minion gets from the ones beside it. */
export const ledBy = (s: State, p: PlayerId, uid: Uid): { src: string; n: number }[] =>
  minionsOf(s, p).flatMap((m) => {
    const n = m.uid === uid ? 0 : (cardDef(cardOf(s, m.uid).id).leads ?? 0);
    return n ? [{ src: cardOf(s, m.uid).name, n }] : [];
  });

export const riseIsFree = (s: State, p: PlayerId): boolean =>
  s.players[p].turn.freeRise || minionsOf(s, p).some((m) => cardDef(cardOf(s, m.uid).id).freeRise);
export const risesLeft = (s: State, p: PlayerId): number => 1 + s.players[p].turn.moreRises - s.players[p].turn.rises;

export function enter(d: Draft, uid: Uid, from: Zone, how: 'play' | 'rise' | 'bench'): void {
  moveCard(d, uid, from, 'wall', { faceUp: true, minion: { stood: how === 'rise' }, reason: how });
  emit(d, ownerOf(d.s, uid), { e: 'minionEnter', uid, how });
}

/** Damage on minions stays as crumbs. When it reaches their DEF, they're gone. */
export function crumble(d: Draft, uids: Uid[], n: number, by: PlayerId): void {
  if (n <= 0) return;
  for (const uid of uids) {
    const m = minionAt(d.s, uid);
    if (!m) continue;
    m.crumbs += n;
    emit(d, by, { e: 'crumbs', uid, n: m.crumbs, add: n });
  }
  for (const uid of uids) {
    const m = minionAt(d.s, uid);
    if (m && lifeOf(d.s, m) <= 0) destroy(d, uid);
  }
}
export const destroy = (d: Draft, uid: Uid): void => moveCard(d, uid, 'wall', 'grave', { reason: 'destroyed' });
