/**
 * Rulings the printed rules leave open. Each one is listed in
 * docs/open-rulings.md. Change a value here, never in the engine.
 */
export const RULINGS = {
  /** Discounts never take a Chain Link below this, unless a card says it costs no Memory. */
  chainLinkMinimum: 1,
  /** A Memento or Instinct duel offers "Call it" after this many turns with neither fighter losing Mettle. */
  calmTurnsToCallIt: 8,
  /** Remnant Edge's price counts as Recovery, so it gets the Blood bonus. */
  superAttacksCountAsRecovery: true,
  /** Guard Crush added after blocks: the defender keeps that many blockers and takes the rest back. */
  lateGuardCrushReturnsExtras: true,
  /** In Nostalgia only a draw from an empty deck ends the duel. */
  onlyDrawsEndNostalgia: true,
  /** In a mirror both fighters can be tethered. Chain Links still cost only 1 less. */
  tethersStack: false,
  /** A Tatami blocker goes back to the wall, not to hand, when its block is undone. */
  tatamiReturnsToWall: true,
  /** "Defence Reactions can't be played" also stops a ◆ Reaction (defence). */
  noDefenceStopsMemoryAbilities: true,
  /** Plant and pass back follow a fighter's attack, not a bomb's. */
  bombHitsMoveBombs: false,
  /** Tidal Breaker is a Grab you play, so it uses up a Charge Field or a Static Cling discount. */
  superGrabsCount: true,
  /** Place puts an attack down whenever you have one and a slot. If false, you may choose not to. */
  placeIsForced: true,
  /** Memory a Parry costs for each Startup pip printed on the attack. A super prints none. */
  parryMemoryPerStartup: 2,
  /** Attacking with a minion costs the Recovery printed on it. If false, it always costs 1 Memory. */
  minionsPayPrintedRecovery: true,
} as const;
