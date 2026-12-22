import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import { abilityDef, legalMoves, type Move, type PlayerId, type State } from '../engine';
import type { Settings } from './settings';

/** Does this Instant do anything besides set up a turn you aren't taking yet? */
function worksNow(ops: readonly { op: string }[] | undefined): boolean {
  return (ops ?? []).some((o) => o.op !== 'next' && o.op !== 'nextGrab' && o.op !== 'moreRise' && o.op !== 'tether');
}

/** Is this play worth stopping for on someone else's time? */
function matters(s: State, me: PlayerId, m: Move): boolean {
  if (m.t === 'super') {
    // Most supers are for your own main phase. Some answer an attack, or wait for the end of their turn.
    const a = abilityDef(m.id);
    return a.how === 'reaction' || (a.anyTurn === true && s.decision?.kind === 'window' && s.decision.at === 'end' && s.active !== me);
  }
  if (m.t !== 'play' && m.t !== 'memory') return false;
  const id = s.cards[m.uid]!.id;
  const reaction = m.t === 'memory' ? cardDef(id).memory!.timing !== 'instant' : cardData(id).kind !== 'instant';
  if (reaction) return true;
  // Instants wait for the end of the other player's turn, when you know what you kept.
  if (s.decision?.kind !== 'window' || s.decision.at !== 'end' || s.active === me) return false;
  return worksNow(m.t === 'memory' ? cardDef(id).memory!.ops : cardDef(id).resolve);
}

/** Should the table pass for you here? Blocks and choices are always yours. */
export function autoPasses(s: State, me: PlayerId, mode: Settings['windows'], held: boolean): boolean {
  const d = s.decision;
  if (!d || d.p !== me || (d.kind !== 'respond' && d.kind !== 'window')) return false;
  if (held || mode === 'every') return false;
  if (mode === 'never') return true;
  return !legalMoves(s, me).some((m) => matters(s, me, m));
}
