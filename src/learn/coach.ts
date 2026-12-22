import { cardData } from '../cards/library';
import { cardDef } from '../cards/effects';
import {
  abilitiesOf, apply, blockPool, chainLinkPrice, currentAtk, currentDef, incoming, explain, explainAbility, explainChainLink, legalMoves, opsOf, withBlockers, type Move, type PlayerId, type State, type View,
} from '../engine';
import { readStore, writeStore } from '../table/settings';

/** Things worth pointing out during a duel. Each goes quiet once you've used it right twice, and comes back if you slip twice. */
export type Rule = 'chainLink' | 'standAgain' | 'answer' | 'diamond' | 'set' | 'wholeHand' | 'lethal' | 'lastAnswer';
type Marks = Partial<Record<Rule, { right: number; wrong: number }>>;

const KEY = 'mm.coach';
export const QUIET = 2;

export function mark(marks: Marks, rule: Rule, right: boolean): Marks {
  const now = marks[rule] ?? { right: 0, wrong: 0 };
  if (right) return { ...marks, [rule]: { right: now.right + 1, wrong: 0 } };
  const wrong = now.wrong + 1;
  // The same slip twice means it hasn't stuck, so start again.
  return { ...marks, [rule]: wrong >= 2 ? { right: 0, wrong } : { ...now, wrong } };
}
export const isQuiet = (marks: Marks, rule: Rule): boolean => (marks[rule]?.right ?? 0) >= QUIET;

export const readMarks = (): Marks => readStore<Marks>(KEY) ?? {};
export const remember = (rule: Rule, right: boolean): void => writeStore(KEY, mark(readMarks(), rule, right));

export interface Tip { rule: Rule; text: string }

const nameOf = (v: State, u: string) => cardData(v.cards[u]!.id).name;

/** The one option most worth naming right now, or null. */
export function tip(v: View, me: PlayerId): Tip | null {
  const d = v.decision;
  if (!d || d.p !== me) return null;
  const P = v.players[me];
  if (d.kind === 'endSet') return { rule: 'set', text: 'Setting a card costs you nothing: you draw back up right after.' };
  if (d.kind === 'respond' && v.combat && v.combat.attacker !== me) {
    const m = legalMoves(v, me).find((x) => x.t === 'play' && cardData(v.cards[x.uid]!.id).kind === 'defenceReaction');
    const through = incoming(v);
    return m?.t === 'play' && through > 0 ? { rule: 'answer', text: `${nameOf(v, m.uid)} would stop ${Math.min(through, cardData(v.cards[m.uid]!.id).def)} more.` } : null;
  }
  if (d.kind !== 'main') return null;
  if (!P.stood) {
    const after: View = { ...v, players: me === 0 ? [{ ...P, stood: true }, v.players[1]] : [v.players[0], { ...P, stood: true }] };
    const swing = [...P.hand.map((u) => [u, 'hand'] as const), ...P.wall.map((w) => [w.uid, 'wall'] as const)]
      .some(([u, z]) => cardData(v.cards[u]!.id).kind === 'attack' && !explain(after, me, u, z));
    if (!swing) return null;
    const free = abilitiesOf(v, me).find((a) => opsOf(v, a).some((o) => o.op === 'stand') && !explainAbility(v, me, a.id));
    if (free) return { rule: 'standAgain', text: `${free.name} would stand you up for another attack.` };
    return explainChainLink(v, me) ? null : { rule: 'chainLink', text: `You can Chain Link: pay ${chainLinkPrice(v, me)} Memory and attack again.` };
  }
  const live = P.memory.find((u) => cardData(v.cards[u]!.id).memoryAbility && !explain(v, me, u, 'memory'));
  return live ? { rule: 'diamond', text: `${nameOf(v, live)} can be used from your Memory.` } : null;
}

/** Did this move take the tip? */
export function took(t: Tip, m: Move): boolean {
  switch (t.rule) {
    case 'chainLink': return m.t === 'chainLink';
    case 'standAgain': return m.t === 'ability' || m.t === 'chainLink';
    case 'answer': return m.t === 'play';
    case 'diamond': return m.t === 'memory';
    case 'set': return m.t === 'set' && m.uid !== null;
    default: return true;
  }
}

/** Moves that end the moment, so passing up the tip counts as missing it. */
export const letGo = (m: Move): boolean => m.t === 'endTurn' || m.t === 'pass' || (m.t === 'set' && m.uid === null);

/** A costly choice worth a second look, or null. */
export function warning(s: View, me: PlayerId, m: Move): Tip | null {
  const P = s.players[me];
  const spent = m.t === 'block' ? m.uids : 'pitch' in m ? (m.pitch ?? []) : [];
  const answers = [...P.hand, ...P.wall.map((w) => w.uid)].filter((u) => cardDef(s.cards[u]!.id).counters);
  /** Magnetized, and about to use up the last card that could stop a Grab. */
  const last = s.players[me === 0 ? 1 : 0].magnet && answers.length > 0 && answers.every((u) => spent.includes(u)) ? answers[0]! : null;
  const keepIt = (): Tip => ({ rule: 'lastAnswer', text: `You're magnetized, and ${nameOf(s, last!)} is your only way to stop a Grab. Keep it if you can.` });
  const defs = (us: string[]) => us.reduce((n, u) => n + cardData(s.cards[u]!.id).def, 0);
  if (m.t === 'block' && s.decision?.kind === 'block') {
    // Some attacks grow with the number of blockers, so ask the engine about each set.
    const through = (us: string[]) => currentAtk(withBlockers(s, us)) - defs(us);
    if (through(m.uids) >= P.mettle) {
      const best = blockPool(s, me).sort((a, b) => cardData(s.cards[b]!.id).def - cardData(s.cards[a]!.id).def).slice(0, s.decision.limit);
      if (through(best) < P.mettle) return { rule: 'lethal', text: `This would knock you out, and you can stop enough of it. ${best.map((u) => nameOf(s, u)).join(', ')} would do it.` };
    }
    const hand = m.uids.filter((u) => P.hand.includes(u));
    const spare = hand.length > 1 && hand.length === P.hand.length ? hand.find((u) => through(m.uids.filter((x) => x !== u)) <= Math.max(0, through(m.uids))) : undefined;
    if (spare) return { rule: 'wholeHand', text: `That empties your hand, and it works just as well without ${nameOf(s, spare)}.` };
    // Living through this attack comes first.
    if (last && through(m.uids.filter((u) => !answers.includes(u))) < P.mettle) return keepIt();
  }
  if (last && m.t !== 'block') return keepIt();
  if (m.t === 'pass' && s.decision?.kind === 'respond' && s.combat && s.combat.attacker !== me && !s.combat.at) {
    const coming = (x: State) => currentAtk(x) - currentDef(x) - x.stack.filter((i) => i.as === 'defenceReaction').reduce((n, i) => n + cardData(i.src).def, 0);
    if (coming(s) < P.mettle) return null;
    const save = legalMoves(s, me).find((x) => x.t === 'play' && coming(apply({ ...s, rng: 1 }, x).state) < P.mettle);
    if (save?.t === 'play') return { rule: 'lethal', text: `This would knock you out. ${nameOf(s, save.uid)} would save you.` };
  }
  return null;
}
