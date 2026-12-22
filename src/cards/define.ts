import type { Element, Op, PlayerId, State } from '../engine/types';

/** What a live number may look at: the duel, and whose card it is. */
export interface Ctx { s: State; p: PlayerId }

export interface AdaptOption { label: string; atk?: number; onHit?: Op[] }

export interface MemoryDef {
  timing: 'instant' | 'attack' | 'defence';
  pitch: Element[];
  ops: Op[];
  /** Something the ability needs before it can be used, or null when it is fine. */
  blocked?: (c: Ctx) => string | null;
}

/**
 * One card's effect. `text` repeats the printed words: a test compares it with
 * the data, so changed card text can't go unnoticed.
 */
export interface CardDef {
  text: string[];
  /** Extra ATK, worked out live. */
  atk?: (c: Ctx) => number;
  guardCrush?: number;
  onPlay?: Op[];
  adapt?: [AdaptOption, AdaptOption];
  onConnect?: Op[];
  onHit?: Op[];
  /** When this attack is fully blocked. */
  onFull?: Op[];
  /** Where the attack goes once it has resolved. */
  goesTo?: 'memory';
  /** What a Reaction or Instant does as it resolves. */
  resolve?: Op[];
  /** Counters a non-attack Action. */
  counters?: 'action';
  perfectGuard?: Op[];
  memory?: MemoryDef;
}

export const define = (cards: Record<string, CardDef>): Record<string, CardDef> => cards;
