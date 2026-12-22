import type { BotId } from '../bots/names';
import type { Side } from '../engine';

/** One move, by card id, for a lesson's partner and for the worked answer. */
export type Act =
  /** `at` is one of their minions, attacked instead of the fighter. */
  | { play: string; from?: 'wall'; pitch?: string[]; at?: string }
  | { minion: string }
  | { block: string[] }
  | { memory: string; pitch?: string[] }
  | { ability: string; wall?: string[]; pitch?: string[] }
  | { super: string; wall?: string[] }
  /** `into` is a Skim card. */
  | { chain: true; into?: string }
  | { set: string | null }
  | { choose: string[] }
  | { pass: true }
  | { end: true };

/** Something that happens on the table. A lesson moves on, or asks for a retry, when it sees one. */
export type Goal =
  | { when: 'play'; card?: string; from?: 'wall' }
  | { when: 'answer'; card?: string }
  | { when: 'ability' | 'super'; id: string }
  | { when: 'chainLink' }
  | { when: 'block' }
  /** You picked something the table asked for. */
  | { when: 'choose' }
  /** You stuck a bomb to their wall. */
  | { when: 'bomb'; how: 'throw' | 'plant' | 'pass' }
  /** One of their minions went to the graveyard. */
  | { when: 'minionDown' }
  /** One of your minions took its crumb for the turn. */
  | { when: 'stale' }
  | { when: 'set' }
  | { when: 'endTurn' }
  /** An attack finished. `by` is who attacked, `full` whether all of it was blocked. */
  | { when: 'attackDone'; by: 'you' | 'them'; full?: boolean }
  | { when: 'yourTurn' }
  | { when: 'win' }
  | { when: 'lose' };

/** Parts of the table a lesson can point at. */
export type Spot =
  | 'hand' | 'bar' | 'exchange' | 'yourMettle' | 'theirMettle' | 'yourMemory' | 'yourWall' | 'theirWall' | 'theirSide' | 'theirMemory' | 'stand'
  | 'abilities' | 'phases' | 'blade' | `card:${string}`;

export type LessonStep =
  /** Tell: you read it and tap on. The other player waits. */
  | { say: string; point?: Spot }
  /** Do: goes on when the goal happens. `only` keeps you to that move; without it you can play freely. */
  | { ask: string; until: Goal; point?: Spot; only?: boolean; fail?: { on: Goal; text: string }[] }
  /** Tap the right part of a big card. */
  | { tap: 'name' | 'cost' | 'recovery' | 'atk' | 'def' | 'text'; card: string; ask: string; right: string };

export interface Scene {
  you: Side;
  them: Side;
  /** Who you and the partner play. Both play Arielle unless a primer says otherwise. */
  heroes?: [string, string];
  /** Whose turn it starts on. */
  turn?: 'you' | 'them';
  /** Arielle's gas, blades and supers. Off until lesson 12. */
  gear?: boolean;
  /** What the partner does, by kind of decision. Out of script, they pass, don't block and end their turn. */
  script?: { main?: Act[]; block?: Act[]; respond?: Act[] };
  steps: LessonStep[];
  /** A worked answer. A test plays it to prove the lesson can be finished. */
  solve: Act[];
}

export type Section = 'quick' | 'basics' | 'advanced' | 'heroes';

export interface Lesson {
  id: string;
  section: Section;
  /** The hero a primer is about. */
  hero?: string;
  title: string;
  /** Why it matters, in one line. */
  why: string;
  recap: string;
  /** Rules and card numbers the lesson leans on. A test fails if one no longer matches the data. */
  needs: Record<string, number>;
  /** When to stop and ask about Reactions. Early lessons never do. */
  windows?: 'never' | 'smart';
  teachesSet?: boolean;
  scenes?: Scene[];
  /** A whole duel instead of rigged scenes. */
  duel?: { hero: string; foe: 'passive' | BotId; gear: boolean; undo: boolean; coach: boolean };
}
