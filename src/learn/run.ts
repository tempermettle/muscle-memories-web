import { cardData } from '../cards/library';
import { abilityDef, blockPool, chainLinkPrice, minionPrice, suggestPlay, newDuel, position, type Applied, type Decision, type DuelConfig, type GameEvent, type Move, type PlayerId, type State, type Uid } from '../engine';
import type { Act, Goal, Lesson, LessonStep, Scene } from './types';

export const LEARNER = 'arielle-salt';
const YOU: PlayerId = 0;
const THEM: PlayerId = 1;

/* -------------------------------------------------------------- positions */

/** The learner and the partner play the same deck, so there is one set of cards to learn. */
export function sceneStart(scene: Scene, seed = 7): Applied {
  const off = !scene.gear;
  const cfg: Omit<DuelConfig, 'decks'> = { seed, format: 'memento', heroes: scene.heroes ?? [LEARNER, LEARNER], gearOff: [off, off] };
  const side = (s: Scene['you']) => ({ blade: false, ...s });
  return { state: position(cfg, [side(scene.you), side(scene.them)], scene.turn === 'them' ? THEM : YOU), events: [] };
}

export const duelStart = (d: NonNullable<Lesson['duel']>, seed: number): Applied =>
  newDuel({ seed, format: 'memento', heroes: [LEARNER, d.hero], gearOff: [!d.gear, !d.gear], first: YOU });

/* ------------------------------------------------------------------ moves */

const idOf = (s: State, u: Uid) => s.cards[u]!.id;

function find(s: State, pool: Uid[], ids: string[]): Uid[] {
  const left = [...pool];
  return ids.map((id) => {
    const i = left.findIndex((u) => idOf(s, u) === id);
    if (i < 0) throw new Error(`${cardData(id).name} isn't there`);
    return left.splice(i, 1)[0]!;
  });
}

/** Turn a written move into a real one for whoever is deciding. */
export function toMove(s: State, a: Act): Move {
  const p = s.decision!.p;
  const P = s.players[p];
  const wall = P.wall.map((w) => w.uid);
  if ('play' in a) {
    const from = a.from ?? 'hand';
    const m = suggestPlay(s, p, find(s, from === 'wall' ? wall : P.hand, [a.play])[0]!, from);
    const at = a.at ? { at: find(s, s.players[p === 0 ? 1 : 0].wall.map((w) => w.uid), [a.at])[0]! } : {};
    if (!a.pitch) return { ...m, ...at };
    const pitch = find(s, P.hand, a.pitch);
    return { ...m, ...at, pitch, memory: [...P.memory, ...pitch].slice(0, m.memory.length) };
  }
  if ('minion' in a) {
    const uid = find(s, wall, [a.minion])[0]!;
    return { t: 'minion', uid, memory: P.memory.slice(0, minionPrice(s, uid)) };
  }
  if ('block' in a) return { t: 'block', uids: find(s, blockPool(s, p), a.block) };
  if ('memory' in a) return { t: 'memory', uid: find(s, P.memory, [a.memory])[0]!, pitch: find(s, P.hand, a.pitch ?? []) };
  if ('ability' in a) return { t: 'ability', id: a.ability, memory: P.memory.slice(0, abilityDef(a.ability).memory(s, p)), wall: find(s, wall, a.wall ?? []), ...(a.pitch && { pitch: find(s, P.hand, a.pitch) }) };
  if ('super' in a) return { t: 'super', id: a.super, memory: P.memory.slice(0, 3), wall: find(s, wall, a.wall ?? []) };
  if ('chain' in a) {
    const into = a.into ? find(s, [...P.hand, ...wall], [a.into])[0]! : null;
    return { t: 'chainLink', memory: P.memory.slice(0, chainLinkPrice(s, p, into)), ...(into && { into }) };
  }
  if ('set' in a) return { t: 'set', uid: a.set === null ? null : find(s, P.hand, [a.set])[0]! };
  if ('choose' in a) {
    const d = s.decision!;
    if (d.kind !== 'choose') throw new Error('Nothing to choose');
    const left = [...d.options];
    return { t: 'choose', picks: a.choose.map((x) => left.splice(left.findIndex((o) => o === x || s.cards[o]?.id === x), 1)[0]!) };
  }
  return 'pass' in a ? { t: 'pass' } : { t: 'endTurn' };
}

/** The partner's next move. `made` is what they've decided so far, so a retry plays out the same. */
export function partnerMove(s: State, scene: Scene | null, made: Decision['kind'][]): Move {
  const d = s.decision!;
  const n = made.filter((k) => k === d.kind).length;
  const act = scene?.script?.[d.kind as 'main' | 'block' | 'respond']?.[n];
  if (act) return toMove(s, act);
  switch (d.kind) {
    case 'main': return { t: 'endTurn' };
    case 'block': return { t: 'block', uids: [] };
    case 'choose': return { t: 'choose', picks: d.options.slice(0, d.min) };
    case 'endSet': return { t: 'set', uid: null };
    default: return { t: 'pass' };
  }
}

/* ------------------------------------------------------------------ goals */

/** Did this goal happen in this one step? */
export function reached(g: Goal, move: Move, by: PlayerId, events: GameEvent[]): boolean {
  const mine = by === YOU;
  switch (g.when) {
    case 'play': return mine && events.some((e) => (e.e === 'declare' || e.e === 'instant') && e.item.as !== 'memory'
      && (!g.card || e.item.src === g.card) && (!g.from || e.item.from === g.from));
    case 'answer': return mine && events.some((e) => (e.e === 'respond' || (e.e === 'instant' && e.item.as === 'memory')) && (!g.card || e.item.src === g.card));
    case 'ability': return mine && events.some((e) => e.e === 'ability' && e.id === g.id);
    case 'super': return mine && events.some((e) => e.e === 'super' && e.id === g.id);
    case 'chainLink': return mine && move.t === 'chainLink';
    case 'block': return mine && move.t === 'block';
    case 'choose': return mine && move.t === 'choose';
    case 'bomb': return mine && events.some((e) => e.e === 'stick' && e.how === g.how && e.player === YOU);
    case 'minionDown': return events.some((e) => e.e === 'minionLeave' && e.to === 'grave' && e.player === THEM);
    case 'stale': return events.some((e) => e.e === 'crumbs' && e.player === YOU);
    case 'set': return mine && move.t === 'set' && move.uid !== null;
    case 'endTurn': return mine && move.t === 'endTurn';
    case 'attackDone': return events.some((e) => e.e === 'resolve' && e.item.kind === 'attack' && e.player === (g.by === 'you' ? YOU : THEM)
      && (g.full === undefined || (e.outcome === 'full') === g.full));
    case 'yourTurn': return events.some((e) => e.e === 'turnStart' && e.player === YOU);
    case 'win': return events.some((e) => e.e === 'duelEnd' && e.winner === YOU);
    case 'lose': return events.some((e) => e.e === 'duelEnd' && e.winner !== YOU);
  }
}

/** Would this move work toward the goal? Lessons that say `only` hold you to it. */
export function allowed(g: Goal, m: Move, s: State): boolean {
  if (g.when === 'choose' || g.when === 'bomb') return m.t === 'choose' || m.t === 'pass' || (g.when === 'bomb' && g.how === 'throw' && m.t === 'play');
  if (m.t === 'choose' || m.t === 'pass') return g.when !== 'answer' || m.t === 'choose';
  switch (g.when) {
    case 'play': return m.t === 'play' && (!g.card || idOf(s, m.uid) === g.card) && (!g.from || m.from === g.from);
    case 'answer': return (m.t === 'play' || m.t === 'memory') && (!g.card || idOf(s, m.uid) === g.card);
    case 'ability': return m.t === 'ability' && m.id === g.id;
    case 'super': return m.t === 'super' && m.id === g.id;
    case 'chainLink': return m.t === 'chainLink';
    case 'block': return m.t === 'block';
    case 'attackDone': return g.by === 'them' ? m.t === 'block' || m.t === 'play' || m.t === 'memory' : m.t !== 'endTurn';
    case 'set': return m.t === 'set' && m.uid !== null;
    case 'endTurn': return m.t === 'endTurn';
    default: return true;
  }
}

export type Verdict = { kind: 'go' } | { kind: 'next' } | { kind: 'retry'; text: string };

/** What one step on the table means for the lesson step you're on. */
export function judge(step: LessonStep, move: Move, by: PlayerId, events: GameEvent[]): Verdict {
  if (!('until' in step)) return { kind: 'go' };
  if (reached(step.until, move, by, events)) return { kind: 'next' };
  const f = step.fail?.find((x) => reached(x.on, move, by, events));
  return f ? { kind: 'retry', text: f.text } : { kind: 'go' };
}
