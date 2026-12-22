import { elementOf } from '../cards/library';
import { cardOf } from './core';
import type { CardData, Cost, Element, PlayerId, State, Uid } from './types';

/** Icons the hero's identity doesn't cover. Each adds 1 pip of any element. */
export function missingIcons(card: CardData, identity: Element[]): number {
  return card.icons.filter((e) => !identity.includes(e)).length;
}

export interface Price { pips: Cost[]; less: number; pay: number }

/**
 * What a card costs right now. Off-identity pips take any element, the added
 * pips can't be discounted, and a discount never takes an attack below 1, or below `least`.
 */
export function price(card: CardData, identity: Element[], less: number, more = 0, least = card.kind === 'attack' ? 1 : 0): Price {
  const pips: Cost[] = card.startupPips.map((p) => {
    const el = elementOf(p);
    return { el: identity.includes(el) ? el : 'any', fixed: false };
  });
  for (let i = missingIcons(card, identity) + more; i > 0; i--) pips.push({ el: 'any', fixed: true });
  const removable = pips.filter((p) => !p.fixed).length;
  const cut = Math.max(0, Math.min(less, removable, pips.length - least));
  return { pips, less: cut, pay: pips.length - cut };
}

/** Can these cards pay the price? Each card gives one of its icons, and a discount may remove any plain pips. */
export function paysFor(s: State, pitch: Uid[], cost: Price): boolean {
  if (pitch.length !== cost.pay) return false;
  const icons = pitch.map((u) => cardOf(s, u).icons);
  const used = new Array<boolean>(cost.pips.length).fill(false);
  const place = (i: number): boolean => {
    if (i === icons.length) return cost.pips.every((p, k) => used[k] || !p.fixed);
    return cost.pips.some((p, k) => {
      if (used[k] || (p.el !== 'any' && !icons[i]!.includes(p.el))) return false;
      used[k] = true;
      if (place(i + 1)) return true;
      used[k] = false;
      return false;
    });
  };
  return place(0);
}

export function combinations<T>(xs: readonly T[], n: number): T[][] {
  if (n === 0) return [[]];
  if (n > xs.length) return [];
  const out: T[][] = [];
  const walk = (from: number, acc: T[]) => {
    if (acc.length === n) {
      out.push(acc);
      return;
    }
    for (let i = from; i <= xs.length - (n - acc.length); i++) walk(i + 1, [...acc, xs[i]!]);
  };
  walk(0, []);
  return out;
}

/** Every set of hand cards that pays, not counting the card itself. */
export function pitchOptions(s: State, p: PlayerId, cost: Price, except: Uid | null): Uid[][] {
  const hand = s.players[p].hand.filter((u) => u !== except);
  return combinations(hand, cost.pay).filter((c) => paysFor(s, c, cost));
}

/** How much you'd miss a hand card: the suggested payment pitches the lowest. */
export function keepValue(card: CardData): number {
  if (card.kind === 'attack') return (card.atk ?? 0) - card.recovery * 0.5;
  if (card.kind === 'defenceReaction') return card.def + 1;
  return card.def + (card.kind === 'instant' ? 0.5 : 2);
}

export const total = (s: State, uids: Uid[]): number => uids.reduce((n, u) => n + keepValue(cardOf(s, u)), 0);

/** Memory cards to pay with: plain cards before ones with a ◆, oldest first. */
export function memorySuggestion(s: State, pool: Uid[], n: number): Uid[] {
  return [...pool]
    .map((u, i) => ({ u, i, live: cardOf(s, u).memoryAbility ? 1 : 0 }))
    .sort((a, b) => a.live - b.live || a.i - b.i)
    .slice(0, n)
    .map((x) => x.u);
}
