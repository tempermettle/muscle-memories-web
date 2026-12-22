import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import {
  abilityDef, abilityPitch, attackTargets, minionPrice, chainLinkPrice, legalMoves, memoryPool, memoryPrice, playPrice, suggestPlay, type Move, type PlayerId, type State, type Uid,
} from '../engine';
import { memorySuggestion, pitchOptions } from '../engine/cost';

/** A move being put together: what you picked, and how you'd pay for it. */
export type Draft =
  | { k: 'play'; uid: Uid; from: 'hand' | 'wall'; pitch: Uid[]; memory: Uid[]; at?: Uid }
  /** One of your minions attacks. `at` is a minion of theirs to hit instead of the fighter. */
  | { k: 'minion'; uid: Uid; memory: Uid[]; at?: Uid }
  | { k: 'memory'; uid: Uid; pitch: Uid[]; memory: Uid[] }
  | { k: 'ability'; id: string; memory: Uid[]; wall: Uid[]; pitch: Uid[]; at?: Uid }
  /** `into` is a Skim card you're paying less to go into. */
  | { k: 'chain'; memory: Uid[]; into: Uid | null }
  | { k: 'block'; uids: Uid[] }
  | { k: 'set'; uid: Uid | null };

const id = (s: State, uid: Uid) => s.cards[uid]!.id;

export function moveOf(d: Draft): Move {
  switch (d.k) {
    case 'play': return { t: 'play', uid: d.uid, from: d.from, pitch: d.pitch, memory: d.memory, ...(d.at && { at: d.at }) };
    case 'minion': return { t: 'minion', uid: d.uid, memory: d.memory, ...(d.at && { at: d.at }) };
    case 'memory': return { t: 'memory', uid: d.uid, pitch: d.pitch, ...(d.memory.length > 0 && { memory: d.memory }) };
    case 'ability': return { t: abilityDef(d.id).isSuper ? 'super' : 'ability', id: d.id, memory: d.memory, wall: d.wall, ...(d.pitch.length > 0 && { pitch: d.pitch }), ...(d.at && { at: d.at }) } as Move;
    case 'chain': return { t: 'chainLink', memory: d.memory, ...(d.into && { into: d.into }) };
    case 'block': return { t: 'block', uids: d.uids };
    case 'set': return { t: 'set', uid: d.uid };
  }
}

export function startPlay(s: State, me: PlayerId, uid: Uid, from: 'hand' | 'wall'): Draft {
  const m = suggestPlay(s, me, uid, from);
  return { k: 'play', uid, from, pitch: m.pitch, memory: m.memory };
}
export const startMinion = (s: State, me: PlayerId, uid: Uid): Draft => ({ k: 'minion', uid, memory: memorySuggestion(s, s.players[me].memory, minionPrice(s, uid)) });

/** Minions this draft could go for instead of the fighter. */
export function aims(s: State, me: PlayerId, d: Draft | null): Uid[] {
  const attack = d?.k === 'minion' || (d?.k === 'play' && cardData(id(s, d.uid)).kind === 'attack') || (d?.k === 'ability' && abilityDef(d.id).attack);
  return attack ? attackTargets(s, me) : [];
}
export function startMemory(s: State, me: PlayerId, uid: Uid): Draft {
  const m = legalMoves(s, me).find((x) => x.t === 'memory' && x.uid === uid);
  return { k: 'memory', uid, pitch: m?.t === 'memory' ? m.pitch : [], memory: memorySuggestion(s, memoryPool(s, me, uid), memoryPrice(s, uid)) };
}
export function startAbility(s: State, me: PlayerId, ability: string): Draft {
  const a = abilityDef(ability);
  const P = s.players[me];
  const m = legalMoves(s, me).find((x) => (x.t === 'ability' || x.t === 'super') && x.id === ability);
  return {
    k: 'ability', id: ability, memory: memorySuggestion(s, P.memory, a.memory(s, me)),
    wall: P.wall.slice(0, a.vent(s, me).min).map((w) => w.uid),
    pitch: m && 'pitch' in m ? (m.pitch ?? []) : [],
  };
}
export const startChain = (s: State, me: PlayerId, into: Uid | null = null): Draft =>
  ({ k: 'chain', into, memory: memorySuggestion(s, s.players[me].memory, chainLinkPrice(s, me, into)) });

/** Skim cards you could Chain Link into for less, one for each name. */
export function skims(s: State, me: PlayerId): Uid[] {
  const into = legalMoves(s, me).flatMap((m) => (m.t === 'chainLink' && m.into ? [m.into] : []));
  return into.filter((u, i) => into.findIndex((x) => id(s, x) === id(s, u)) === i);
}

/** How many of each this draft needs. */
export function needs(s: State, me: PlayerId, d: Draft): { pitch: number; memory: number; wall: { min: number; max: number } } {
  const wall = { min: 0, max: 0 };
  if (d.k === 'play') {
    const c = cardData(id(s, d.uid));
    return { pitch: playPrice(s, me, c, d.from).pay, memory: c.recovery, wall };
  }
  if (d.k === 'memory') return { pitch: cardDef(id(s, d.uid)).memory!.pitch.length, memory: memoryPrice(s, d.uid), wall };
  if (d.k === 'ability') {
    const a = abilityDef(d.id);
    return { pitch: a.pitch ? 1 : 0, memory: a.memory(s, me), wall: a.vent(s, me) };
  }
  if (d.k === 'minion') return { pitch: 0, memory: minionPrice(s, d.uid), wall };
  return { pitch: 0, memory: d.k === 'chain' ? chainLinkPrice(s, me, d.into) : 0, wall };
}

/** A wall card this ability trades away, rather than spends. */
export const swapsWall = (d: Draft | null): boolean => d?.k === 'ability' && d.id === 'case-swap';

/** Does it need you to look at the payment, or can one tap do it? */
export function isFree(s: State, me: PlayerId, d: Draft): boolean {
  const n = needs(s, me, d);
  return n.pitch === 0 && n.memory === 0 && n.wall.max === 0 && !aims(s, me, d).length;
}

/** Hand cards that could be part of some payment for this draft. */
export function pitchable(s: State, me: PlayerId, d: Draft): Set<Uid> {
  if (d.k === 'play') {
    const cost = playPrice(s, me, cardData(id(s, d.uid)), d.from);
    return new Set(pitchOptions(s, me, cost, d.from === 'hand' ? d.uid : null).flat());
  }
  if (d.k === 'memory') {
    const pitch = cardDef(id(s, d.uid)).memory!.pitch;
    const cost = { pips: pitch.map((el) => ({ el, fixed: false })), less: 0, pay: pitch.length };
    return new Set(pitch.length ? pitchOptions(s, me, cost, null).flat() : []);
  }
  if (d.k === 'ability') return new Set(abilityPitch(s, me, abilityDef(d.id)));
  return new Set();
}

/** Add or remove a pick, dropping the oldest when there are too many. */
export function toggle(list: Uid[], uid: Uid, max: number): Uid[] {
  if (list.includes(uid)) return list.filter((u) => u !== uid);
  return max <= 0 ? list : [...list, uid].slice(-max);
}

export function togglePitch(s: State, me: PlayerId, d: Extract<Draft, { k: 'play' | 'memory' | 'ability' }>, uid: Uid): Draft {
  const pitch = toggle(d.pitch, uid, needs(s, me, d).pitch);
  if (d.k !== 'play') return { ...d, pitch };
  // Keep the Recovery picks that still make sense, and fill the rest in.
  const pool = [...s.players[me].memory, ...pitch];
  const keep = d.memory.filter((u) => pool.includes(u));
  const n = needs(s, me, d).memory;
  return { ...d, pitch, memory: [...keep, ...memorySuggestion(s, pool.filter((u) => !keep.includes(u)), n - keep.length)].slice(0, n) };
}
