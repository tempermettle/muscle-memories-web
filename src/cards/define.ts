import type { Element, Op, PlayerId, State } from '../engine/types';

/** What a live number may look at: the duel, and whose card it is. */
export interface Ctx { s: State; p: PlayerId }

export interface AdaptOption { label: string; atk?: number; onHit?: Op[] }

export interface MemoryDef {
  /** `static` is always on, and never used. */
  timing: 'instant' | 'attack' | 'defence' | 'reaction' | 'static';
  pitch: Element[];
  ops: Op[];
  /** What a ◆ Reaction counters. */
  counters?: 'action' | 'arc';
  /** Something the ability needs before it can be used, or null when it is fine. */
  blocked?: (c: Ctx) => string | null;
  /** It counters the attack, and also costs Memory for each Startup pip printed on that attack. */
  parry?: true;
  /** ◆ Static: what cards you play from your wall get. */
  fromWall?: { ops?: Op[]; atk?: number; guardCrush?: number };
  /** ◆ Static: your Chain Links cost no Memory. */
  freeChainLink?: true;
  /** ◆ Static: happens whenever you Chain Link. */
  onChainLink?: Op[];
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
  /** Guard Crush it only sometimes has, worked out live. */
  guardCrushIf?: (c: Ctx) => number | null;
  /** What this attack gets if it was played from the wall. */
  sprung?: { less?: number; atk?: number; ops?: Op[] };
  /** An Instant that only works on your own turn. */
  yourTurn?: true;
  /** You can Chain Link after it only if it hit. */
  poke?: true;
  /** A Chain Link into it costs 1 less. */
  skim?: true;
  undertow?: true;
  cantCounter?: true;
  /** Defence Reactions can't answer it. */
  noDefence?: true;
  /** Defence Reactions give this much less DEF against it. */
  guardLess?: number;
  /** A bomb that can't be passed back. */
  sticky?: true;
  /** As you play it. For a minion, as it attacks. */
  onPlay?: Op[];
  adapt?: [AdaptOption, AdaptOption];
  onConnect?: Op[];
  onHit?: Op[];
  /** When this attack is fully blocked. */
  onFull?: Op[];
  /** Where it goes once it has resolved. In the wall it sits face up and can block once (Tatami). */
  goesTo?: 'memory' | 'wall';
  /** What a Reaction or Instant does as it resolves. */
  resolve?: Op[];
  /** Counters a non-attack Action. Arc counters a Reaction too. */
  counters?: 'action' | 'arc';
  /** Its Action is a Grab. */
  grab?: true;
  /** Extra DEF for a Defence Reaction, worked out as it resolves. */
  def?: (c: Ctx) => number;
  /** Reactions the defender plays against it cost this much more Startup. */
  answerMore?: number;
  perfectGuard?: Op[];
  /** ATK this minion gives your other minions. */
  leads?: number;
  /** Rise costs no Memory while this minion is in play. */
  freeRise?: true;
  memory?: MemoryDef;
}

export const define = (cards: Record<string, CardDef>): Record<string, CardDef> => cards;
