import { cardData } from '../cards/library';
import { currentAtk, type GameEvent, type PlayerId, type State } from '../engine';
import { blockLimit } from '../engine/combat';
import { combinations } from '../engine/cost';
import type { Teller } from '../table/describe';

export interface Turning { turn: number; happened: string; instead: string; why?: string; size: number }
interface Seen { state: State; events: GameEvent[]; why?: string }

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** The moments that decided the duel: big hits, counters, long strings and guard breaks, with what else could have happened. */
export function turningPoints(start: State, steps: Seen[], t: Teller, me: PlayerId, most = 5): Turning[] {
  const out: Turning[] = [];
  const foe: PlayerId = me === 0 ? 1 : 0;
  let block: State | null = null;
  let before = start;
  let reason = '';
  const strings = new Map<number, { p: PlayerId; n: number; dealt: number }>();

  for (const { state, events, why } of steps) {
    if (before.decision?.kind === 'block') block = before;
    for (const e of events) {
      if (e.e === 'declare' && e.item.kind === 'attack') {
        reason = e.player === foe ? (why ?? '') : '';
        const s = strings.get(state.turn) ?? { p: e.player, n: 0, dealt: 0 };
        strings.set(state.turn, { ...s, n: s.n + 1 });
      }
      if (e.e === 'resolve' && e.item.kind === 'attack') {
        const s = strings.get(state.turn);
        if (s) s.dealt += e.damage;
        if (e.damage >= 6) {
          const mine = e.player === me;
          out.push({
            turn: state.turn, size: e.damage, why: reason || undefined,
            happened: `${cap(t.whose(e.player))} ${t.src(e.item.src)} hit for ${e.damage}.`,
            instead: mine ? 'They let it through. Attacks that size are worth saving for when their hand is small.' : howToStop(block, me, t),
          });
        }
      }
      if (e.e === 'counter') {
        out.push({
          turn: state.turn, size: 5, happened: `${t.src(e.by)} countered ${t.src(e.target.src)}.`,
          instead: e.player === me ? 'Holding a Reaction back paid off.' : 'Actions can be countered. Play them when their hand is nearly empty.',
        });
      }
      if (e.e === 'guardBreak') {
        out.push({ turn: state.turn, size: 5, happened: `${cap(t.whose(e.player))} hand ran out while defending.`, instead: e.player === me ? 'Taking one smaller hit earlier would have kept a card back.' : 'An empty hand can’t block, so that was the moment to keep swinging.' });
      }
    }
    before = state;
  }
  for (const [turn, s] of strings) {
    if (s.n >= 3) out.push({ turn, size: 4 + s.n, happened: `${t.does(s.p, 'string')} ${s.n} attacks together for ${s.dealt}.`, instead: s.p === me ? 'Small attacks first leave you cards for the next one.' : 'Save a blocker for the last hit of a string. It is usually the biggest.' });
  }
  return out.sort((a, b) => b.size - a.size).slice(0, most).sort((a, b) => a.turn - b.turn);
}

/** The fewest cards that would have stopped it, from the hand you had. */
function howToStop(s: State | null, me: PlayerId, t: Teller): string {
  if (!s?.combat) return 'You had no cards to block with. Keeping one back helps.';
  const hand = s.players[me].hand;
  const atk = currentAtk(s);
  const most = Math.min(blockLimit(s), hand.length);
  const def = (us: string[]) => us.reduce((n, u) => n + cardData(s.cards[u]!.id).def, 0);
  for (let n = 1; n <= most; n++) {
    const found = combinations(hand, n).find((c) => def(c) >= atk);
    if (found) return `${found.map((u) => t.src(s.cards[u]!.id)).join(' and ')} would have blocked all of it.`;
  }
  return most < hand.length ? 'Guard Crush kept you from blocking it all. A Defence Reaction adds to your blocks.' : 'Your hand couldn’t stop it all. Cards you keep on their turn are your guard.';
}
