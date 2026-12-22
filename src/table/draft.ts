import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import {
  abilityDef, chainLinkPrice, legalMoves, playPrice, suggestPlay, type Move, type PlayerId, type State, type Uid,
} from '../engine';
import { memorySuggestion, pitchOptions } from '../engine/cost';

/** A move being put together: what you picked, and how you'd pay for it. */
export type Draft =
  | { k: 'play'; uid: Uid; from: 'hand' | 'wall'; pitch: Uid[]; memory: Uid[] }
  | { k: 'memory'; uid: Uid; pitch: Uid[] }
  | { k: 'ability'; id: string; memory: Uid[]; wall: Uid[] }
  | { k: 'chain'; memory: Uid[] }
  | { k: 'block'; uids: Uid[] }
  | { k: 'set'; uid: Uid | null };

const id = (s: State, uid: Uid) => s.cards[uid]!.id;

export function moveOf(d: Draft): Move {
  switch (d.k) {
    case 'play': return { t: 'play', uid: d.uid, from: d.from, pitch: d.pitch, memory: d.memory };
    case 'memory': return { t: 'memory', uid: d.uid, pitch: d.pitch };
    case 'ability': return { t: abilityDef(d.id).isSuper ? 'super' : 'ability', id: d.id, memory: d.memory, wall: d.wall };
    case 'chain': return { t: 'chainLink', memory: d.memory };
    case 'block': return { t: 'block', uids: d.uids };
    case 'set': return { t: 'set', uid: d.uid };
  }
}

export function startPlay(s: State, me: PlayerId, uid: Uid, from: 'hand' | 'wall'): Draft {
  const m = suggestPlay(s, me, uid, from);
  return { k: 'play', uid, from, pitch: m.pitch, memory: m.memory };
}
export function startMemory(s: State, me: PlayerId, uid: Uid): Draft {
  const m = legalMoves(s, me).find((x) => x.t === 'memory' && x.uid === uid);
  return { k: 'memory', uid, pitch: m?.t === 'memory' ? m.pitch : [] };
}
export function startAbility(s: State, me: PlayerId, ability: string): Draft {
  const a = abilityDef(ability);
  const P = s.players[me];
  return {
    k: 'ability', id: ability, memory: memorySuggestion(s, P.memory, a.memory(s)),
    wall: P.wall.slice(0, a.vent(s, me).min).map((w) => w.uid),
  };
}
export const startChain = (s: State, me: PlayerId): Draft =>
  ({ k: 'chain', memory: memorySuggestion(s, s.players[me].memory, chainLinkPrice(s, me)) });

/** How many of each this draft needs. */
export function needs(s: State, me: PlayerId, d: Draft): { pitch: number; memory: number; wall: { min: number; max: number } } {
  const wall = { min: 0, max: 0 };
  if (d.k === 'play') {
    const c = cardData(id(s, d.uid));
    return { pitch: playPrice(s, me, c).pay, memory: c.recovery, wall };
  }
  if (d.k === 'memory') return { pitch: cardDef(id(s, d.uid)).memory!.pitch.length, memory: 0, wall };
  if (d.k === 'ability') {
    const a = abilityDef(d.id);
    return { pitch: 0, memory: a.memory(s), wall: a.vent(s, me) };
  }
  return { pitch: 0, memory: d.k === 'chain' ? chainLinkPrice(s, me) : 0, wall };
}

/** Does it need you to look at the payment, or can one tap do it? */
export function isFree(s: State, me: PlayerId, d: Draft): boolean {
  const n = needs(s, me, d);
  return n.pitch === 0 && n.memory === 0 && n.wall.max === 0;
}

/** Hand cards that could be part of some payment for this draft. */
export function pitchable(s: State, me: PlayerId, d: Draft): Set<Uid> {
  if (d.k === 'play') {
    const cost = playPrice(s, me, cardData(id(s, d.uid)));
    return new Set(pitchOptions(s, me, cost, d.from === 'hand' ? d.uid : null).flat());
  }
  if (d.k === 'memory') {
    const pitch = cardDef(id(s, d.uid)).memory!.pitch;
    const cost = { pips: pitch.map((el) => ({ el, fixed: false })), less: 0, pay: pitch.length };
    return new Set(pitch.length ? pitchOptions(s, me, cost, null).flat() : []);
  }
  return new Set();
}

/** Add or remove a pick, dropping the oldest when there are too many. */
export function toggle(list: Uid[], uid: Uid, max: number): Uid[] {
  if (list.includes(uid)) return list.filter((u) => u !== uid);
  return max <= 0 ? list : [...list, uid].slice(-max);
}

export function togglePitch(s: State, me: PlayerId, d: Extract<Draft, { k: 'play' | 'memory' }>, uid: Uid): Draft {
  const pitch = toggle(d.pitch, uid, needs(s, me, d).pitch);
  if (d.k === 'memory') return { ...d, pitch };
  // Keep the Recovery picks that still make sense, and fill the rest in.
  const pool = [...s.players[me].memory, ...pitch];
  const keep = d.memory.filter((u) => pool.includes(u));
  const n = needs(s, me, d).memory;
  return { ...d, pitch, memory: [...keep, ...memorySuggestion(s, pool.filter((u) => !keep.includes(u)), n - keep.length)].slice(0, n) };
}
