import type { GameEvent, PlayerId } from '../engine';

/** What a bot has noticed about how you defend, from things everyone can see. */
export interface Habits { faced: number; stopped: number; answered: number }
export const NO_HABITS: Habits = { faced: 0, stopped: 0, answered: 0 };

export function watch(events: GameEvent[], you: PlayerId): Habits {
  const h = { ...NO_HABITS };
  for (const e of events) {
    if (e.e === 'resolve' && e.item.kind === 'attack' && e.player !== you && e.atk > 0) {
      h.faced += 1;
      h.stopped += Math.min(1, e.def / e.atk);
    }
    if (e.e === 'respond' && e.player === you && e.item.as === 'defenceReaction') h.answered += 1;
  }
  return h;
}

/** How dearly you seem to hold your cards when defending: 1 is typical, less means you block a lot. */
export function thrift(h: Habits, trust: number): number {
  if (!h.faced) return 1;
  const share = (h.stopped + 1.1) / (h.faced + 2); // Starts from a bit over half blocked.
  return 1 + trust * (0.55 - share) * 1.6;
}
