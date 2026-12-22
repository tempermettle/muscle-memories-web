export type Element = 'Fire' | 'Earth' | 'Air' | 'Water' | 'Void' | 'Plasma';
export type Pip = 'F' | 'E' | 'A' | 'W' | 'V' | 'P';
/** A pip to pay: one element, or any (off-identity and penalty pips). */
export type Cost = { el: Element | 'any'; fixed: boolean };
export type Kind = 'attack' | 'action' | 'reaction' | 'attackReaction' | 'defenceReaction' | 'instant' | 'minion' | 'bomb';
export type FormatId = 'memento' | 'instinct' | 'nostalgia';
export type PlayerId = 0 | 1;
export type Uid = string;

export interface CardData {
  id: string;
  name: string;
  icons: Element[];
  element: Element;
  cls: string;
  kind: Kind;
  typeLine: string;
  startup: number;
  startupPips: Pip[];
  recovery: number;
  atk: number | null;
  def: number;
  text: string[];
  memoryAbility: string | null;
  special: boolean;
  heroes: string[];
  needsHero?: string;
  fuse?: number;
  /** A picture to use instead of the one in cards/art. */
  art?: string;
}

export interface Loadout {
  mettle: number;
  grasp: number;
  wall: number;
  rules: string[];
  deck: [string, number][];
  balancedAgainst?: string;
}

export interface ArenaData { id: string; name: string; text: string }

export interface HeroData {
  id: string;
  name: string;
  archetype: string;
  elements: Element[];
  stars: number;
  plan: string;
  special: string[];
  memento: Loadout;
  instinct: Loadout;
  nostalgia: Loadout;
  arenas: ArenaData[];
}

/* ---------------------------------------------------------------- effects */

/** A step of an effect. Plain data, so a paused effect can be saved. */
export type Op =
  /** `perBomb`: up to this many more, one for each of your bombs in their wall. */
  | { op: 'draw'; n: number; perBomb?: number }
  | { op: 'damage'; to: 'opp' | 'self'; n: number }
  | { op: 'null' }
  | { op: 'rattle'; n: number }
  | { op: 'topToMemory' }
  | { op: 'wallToTheirDeck' }
  | { op: 'stand'; reason: StandReason }
  | { op: 'next'; atk?: number; less?: number; drawIfFull?: number; guardCrush?: number; undertow?: true }
  | { op: 'nextTurnAttack'; atk: number }
  | { op: 'chainLess'; n: number }
  | { op: 'noRecoveryLess'; n: number }
  | { op: 'handToWall'; min: number; max: number }
  | { op: 'handToMemory'; max: number; min?: number }
  /** Put this many attacks from hand face up into your wall. */
  | { op: 'place'; n: number }
  /** Take up to this many wall cards, then set up to that many from hand. */
  | { op: 'reload'; n: number }
  /** Your top cards go face up into your wall. Above 1, you say how many. */
  | { op: 'topToWall'; max: number }
  /** Any number of hand cards go face up into your wall. Draw that many. */
  | { op: 'rewrite' }
  | { op: 'drawToGrasp' }
  /** These cards were just paid as Recovery, and may go on top of the deck instead (arena). */
  | { op: 'loop'; uids: Uid[] }
  | { op: 'lookTop' }
  | { op: 'graveToDeck'; max: number }
  | { op: 'attackBonus'; atk?: number; guardCrush?: number }
  | { op: 'blockerBonus'; def: number }
  | { op: 'addBlade' }
  | { op: 'counter' }
  | { op: 'counterAttack'; notFromWall?: true }
  | { op: 'tether' }
  | { op: 'swap'; n: number }
  | { op: 'when'; cond: Cond; then: Op[] }
  | { op: 'either'; options: Either[] }
  | { op: 'burn'; then: Op[] }
  | { op: 'plant' }
  | { op: 'passBack' }
  | { op: 'tickOne' }
  | { op: 'tickAll' }
  /** Stick bombs from your hand without paying. `wall`: from your wall too. */
  | { op: 'throwBombs'; min: number; max: number; wall?: true }
  /** Every bomb of yours in their wall burns down now. */
  | { op: 'lightAll' }
  | { op: 'lookHand' }
  | { op: 'grab'; n: number; then?: Op[] }
  | { op: 'nextGrab'; less?: number; more?: number }
  | { op: 'magnetize' }
  | { op: 'recall'; n: number }
  /** The fighter across from you can't stand for the rest of this turn. */
  | { op: 'cantStand' }
  /** Put up to this many cards from hand into your graveyard. */
  | { op: 'prep'; n: number }
  | { op: 'gain'; n: number }
  | { op: 'standMinions' }
  /** Bring a minion back from your graveyard. It attacks at once. */
  | { op: 'rise' }
  | { op: 'moreRise'; n: number; free?: true }
  | { op: 'benchMinion' }
  /** Look at your top cards, bin any, and put the rest back in any order. */
  | { op: 'sortTop'; n: number }
  | { op: 'salvage' }
  /** Destroy one of your minions to weaken the attack by its printed DEF. */
  | { op: 'offer' }
  | { op: 'stale'; spare?: Uid }
  | { op: 'keepOneMemory' }
  | { op: 'memoryToDeck'; max: number };

/** Checked as the effect resolves. */
export type Cond = 'tethered' | 'sprung' | 'undertow' | 'bomb' | 'grip';
export interface Either { label: string; ops: Op[] }

export type StandReason = 'card' | 'chainLink' | 'teleport' | 'anchor' | 'shadowstep';

/** Engine steps, queued with the effects they surround. */
export type Step =
  | { op: 'turnStart' }
  | { op: 'askMain' }
  | { op: 'bombsGo' }
  | { op: 'askBlock' }
  | { op: 'askRespond' }
  | { op: 'askWindow'; at: 'start' | 'end' }
  | { op: 'askEndSet'; again?: true }
  | { op: 'heroEnd' }
  | { op: 'drawUp' }
  | { op: 'adapt' }
  | { op: 'openRespond' }
  | { op: 'resolveStack' }
  | { op: 'resolveItem' }
  | { op: 'trimBlockers' }
  | { op: 'strike' }
  | { op: 'finishAttack' }
  | { op: 'finishItem' }
  /** This minion attacks: the other fighter, or one of their minions. */
  | { op: 'minionAttack'; uid: Uid; at?: Uid }
  | { op: 'chosen'; key: ChoiceKey; picks: string[]; held?: Uid[]; either?: Either[]; then?: Op[]; /** How many cards were on offer. */ of?: number };

/** `p` is the player the step belongs to: the effect's controller. */
export type Task = (Op | Step) & { p: PlayerId; src: string };

export type ChoiceKey =
  | 'adapt' | 'null' | 'handToWall' | 'handToMemory' | 'lookTop' | 'graveToDeck'
  | 'blockerBonus' | 'keepBlockers' | 'keepOneMemory' | 'memoryToDeck' | 'swapHand' | 'swapMemory' | 'either'
  | 'burn' | 'plant' | 'passBack' | 'tickOne' | 'throwBombs' | 'bombOrder' | 'lookHand'
  | 'magnetize' | 'recall' | 'arc'
  | 'place' | 'reload' | 'rewrite' | 'howMany' | 'loop'
  | 'prep' | 'rise' | 'aim' | 'benchMinion' | 'sortGrave' | 'sortOrder' | 'salvage' | 'offer' | 'yeast';

/* ------------------------------------------------------------------ state */

export interface CardInst { uid: Uid; id: string; owner: PlayerId }
/** A live bomb on top of a wall. It uses no slot, and stays if the card under it leaves. */
export interface Bomb { uid: Uid; wall: PlayerId; fuse: number }
/** `guard`: a Tatami card, which can block once from the wall. */
export interface WallSlot { uid: Uid; faceUp: boolean; guard?: true; stood?: boolean; crumbs?: number }
/** A minion in play: a wall card that stands or rests, and counts the damage it has taken. */
export interface MinionSlot extends WallSlot { stood: boolean; crumbs: number }

/** `guardCrush` 0 means none. */
export interface NextAttack { atk: number; less: number; drawIfFull: number; guardCrush: number; undertow: boolean }

export interface TurnFlags {
  attacks: number;
  /** How many of them came from anywhere but your hand (arena). */
  away: number;
  /** Cards you played from your wall this turn. */
  walls: number;
  /** Attacks your minions made this turn. */
  minions: number;
  /** Times you used Rise, extra ones you may still use, and whether they're free. */
  rises: number;
  moreRises: number;
  freeRise: boolean;
  /** One of your attacks has dealt damage this turn (Opening). */
  hit: boolean;
  next: NextAttack;
  /** Waiting for the next Grab you play. */
  grab: { less: number; more: number };
  chainLess: number;
  noRecoveryLess: number;
  /** An attack connected or an Action resolved, so a Chain Link is open. */
  chainReady: boolean;
  /** The last card you played had no Recovery and connected or resolved. */
  shadowReady: boolean;
  galeForce: boolean;
  /** Once-a-turn abilities already used, by id. */
  used: string[];
  /** The Skim card you paid less to Chain Link into. It has to come next. */
  into: Uid | null;
  /** You Chain Linked for less than the full price. */
  cheapLink: boolean;
  /** Your bombs that went off this turn, in either wall. */
  booms: number;
  cantStand: boolean;
  /** Their hand ran out while they defended this turn (arena only, once per turn). */
  guardBroke: boolean;
}

export interface PlayerState {
  hero: string;
  /** The deck list you brought, by card id. Only its owner knows it. */
  list: string[];
  mettle: number;
  grasp: number;
  wallSize: number;
  stood: boolean;
  hand: Uid[];
  /** Index 0 is the top. */
  deck: Uid[];
  memory: Uid[];
  grave: Uid[];
  wall: WallSlot[];
  blade: boolean;
  /** Your tether is on the opponent. */
  tether: boolean;
  /** Your magnet is on the opponent. */
  magnet: boolean;
  /** Bonus waiting for the first attack of your next turn. */
  nextTurnAtk: number;
  turn: TurnFlags;
}

export type Zone = 'hand' | 'deck' | 'memory' | 'grave' | 'wall' | 'stack' | 'block' | 'bomb';

export interface StackItem {
  id: number;
  kind: 'attack' | 'action' | 'reaction' | 'instant';
  /** Which card kind it was played as, for attacker and defender checks. */
  as: Kind | 'super' | 'ability' | 'memory';
  p: PlayerId;
  uid: Uid | null;
  /** Card id, or the hero ability or super id. */
  src: string;
  /** `minion`: a minion in play is attacking. It stays in its slot. */
  from: 'hand' | 'wall' | 'memory' | 'hero' | 'bomb' | 'minion';
  target: number | null;
  /** Extra damage this Grab was charged with. */
  more?: number;
}

export interface Combat {
  item: number;
  attacker: PlayerId;
  src: string;
  recovery: number;
  isSuper: boolean;
  /** A bomb going off. Nobody's fighter is swinging. */
  isBomb: boolean;
  /** The minion that is attacking, and the one being attacked instead of the fighter. */
  minion: Uid | null;
  at: Uid | null;
  from: StackItem['from'];
  baseAtk: number;
  /** Flat bonuses with the name of what gave them, so the table can explain the number. */
  atkMods: { src: string; n: number }[];
  guardCrush: number[];
  adapt: number | null;
  firstThisTurn: boolean;
  /** That player's first attack this turn from anywhere but their hand (arena). */
  firstAway: boolean;
  undertow: boolean;
  blockers: { uid: Uid; bonus: number; from: 'hand' | 'wall' }[];
  guards: { src: string; p: PlayerId; n: number }[];
  drawIfFull: number;
}

export type Decision =
  | { kind: 'main'; p: PlayerId }
  | { kind: 'block'; p: PlayerId; limit: number }
  | { kind: 'respond'; p: PlayerId; to: number }
  | { kind: 'window'; p: PlayerId; at: 'start' | 'end' }
  /** `again`: an arena lets you set a second card. */
  | { kind: 'endSet'; p: PlayerId; again?: true }
  | { kind: 'choose'; p: PlayerId; key: ChoiceKey; src: string; options: string[]; min: number; max: number; held?: Uid[]; either?: Either[]; then?: Op[] };

export interface Result { winner: PlayerId | null; reason: 'knockout' | 'deckOut' | 'calledIt' }

export interface DuelConfig {
  seed: number;
  format: FormatId;
  heroes: [string, string];
  /** Card ids. Defaults to each hero's ready-made deck. */
  decks?: [string[], string[]];
  first?: PlayerId;
  arena?: boolean;
  /** Lessons can switch a hero's abilities off. */
  gearOff?: [boolean, boolean];
  /** Lessons can fix the order of the decks (top first). */
  stacked?: boolean;
  mettle?: [number, number];
}

export interface State {
  version: 1;
  format: FormatId;
  rng: number;
  arenaOn: boolean;
  arena: string[];
  gearOff: [boolean, boolean];
  cards: Record<Uid, CardInst>;
  players: [PlayerState, PlayerState];
  bombs: Bomb[];
  active: PlayerId;
  turn: number;
  phase: 'start' | 'main' | 'end';
  stack: StackItem[];
  resolving: StackItem | null;
  combat: Combat | null;
  priority: { p: PlayerId; passes: number } | null;
  tasks: Task[];
  decision: Decision | null;
  result: Result | null;
  nextItem: number;
  calmTurns: number;
  mettleAtTurn: [number, number];
}

/* ------------------------------------------------------------------ moves */

export interface Payment { pitch: Uid[]; memory: Uid[] }

export type Move =
  /** `at` is the minion an attack goes for. Without it, it goes for the fighter. */
  | ({ t: 'play'; uid: Uid; from: 'hand' | 'wall'; at?: Uid } & Payment)
  | { t: 'minion'; uid: Uid; memory: Uid[]; at?: Uid }
  /** Only Parry costs Memory too. */
  | { t: 'memory'; uid: Uid; pitch: Uid[]; memory?: Uid[] }
  | { t: 'ability'; id: string; memory: Uid[]; wall: Uid[]; pitch?: Uid[] }
  | { t: 'super'; id: string; memory: Uid[]; wall: Uid[]; pitch?: Uid[]; at?: Uid }
  /** `into` names a Skim card, for a cheaper price. */
  | { t: 'chainLink'; memory: Uid[]; into?: Uid }
  | { t: 'block'; uids: Uid[] }
  | { t: 'pass' }
  | { t: 'endTurn' }
  | { t: 'set'; uid: Uid | null }
  | { t: 'choose'; picks: string[] }
  | { t: 'callIt' };

/** Why something can't be done, in words a player can use. */
export interface Reason { code: string; text: string }

/* ----------------------------------------------------------------- events */

export type EventBody =
  | { e: 'duelStart'; first: PlayerId }
  | { e: 'turnStart'; turn: number }
  | { e: 'phase'; phase: State['phase'] }
  | { e: 'move'; uid: Uid | null; owner: PlayerId; from: Zone; to: Zone; faceUp: boolean; reason: string }
  | { e: 'pay'; what: 'startup' | 'recovery' | 'chainLink' | 'super' | 'parry' | 'vent' | 'shadowstep'; n: number }
  | { e: 'declare'; item: StackItem; sprung: boolean }
  | { e: 'respond'; item: StackItem }
  | { e: 'instant'; item: StackItem }
  | { e: 'ability'; id: string }
  | { e: 'super'; id: string }
  | { e: 'block'; uids: Uid[]; def: number }
  | { e: 'counter'; target: StackItem; by: string }
  | { e: 'fizzle'; item: StackItem }
  | { e: 'resolve'; item: StackItem; outcome: 'hit' | 'blocked' | 'full' | 'done' | 'gone'; atk: number; def: number; damage: number; at?: Uid }
  | { e: 'damage'; to: PlayerId; n: number; mettle: number; src: string }
  | { e: 'gain'; n: number; mettle: number; src: string }
  | { e: 'minionEnter'; uid: Uid; how: 'play' | 'rise' | 'bench' }
  | { e: 'minionLeave'; uid: Uid; to: Zone }
  /** `n` is how many it has now. */
  | { e: 'crumbs'; uid: Uid; n: number; add: number }
  | { e: 'perfectGuard'; src: string }
  | { e: 'guardBreak'; arena: string }
  | { e: 'stand'; reason: StandReason | 'turn' }
  | { e: 'grab'; to: PlayerId; n: number; src: string }
  | { e: 'counters'; what: 'blood' | 'blade' | 'tether' | 'magnet'; n: number }
  | { e: 'stick'; uid: Uid; wall: PlayerId; fuse: number; how: 'throw' | 'plant' | 'pass' }
  | { e: 'fuse'; uid: Uid; n: number }
  | { e: 'bombOff'; item: StackItem }
  | { e: 'choice'; key: ChoiceKey; src: string; label: string }
  | { e: 'reshuffle'; n: number }
  | { e: 'trim'; uids: Uid[] }
  | { e: 'arena'; id: string }
  | { e: 'decision'; kind: Decision['kind'] }
  | { e: 'duelEnd'; winner: PlayerId | null; reason: Result['reason'] };

/** `player` is who the event belongs to. `seq` orders events within one move. */
export type GameEvent = EventBody & { seq: number; player: PlayerId };
