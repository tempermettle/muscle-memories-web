import { DATA, cardData, deckList, heroData } from '../cards/library';
import { cardDef } from '../cards/effects';
import { afterConnect, canStick, goOff, stick, tick, bombsOf } from './bombs';
import { blockLimit, blockPool, currentAtk, currentDef, defender } from './combat';
import {
  activeArena, dropMagnet, topToMemory, cardOf, cloneState, damage, decideByMettle, draw, emit, freshNext, freshTurn, moveCard, other, queue, shuffle,
  stand, wallRoom, type Draft,
} from './core';
import { counterTargets } from './grabs';
import { abilityDef, blood, has, inBloodRage, opsOf } from './heroes';
import { canSet, check } from './legal';
import { crumble, enter, minionAt, minionsOf } from './minions';
import { choose, runChosen, runOp } from './ops';
import { RULINGS } from './rulings';
import { statics, wallStatics } from './statics';
import type {
  Combat, DuelConfig, GameEvent, Move, Op, PlayerId, PlayerState, StackItem, State, Step, Task, Uid,
} from './types';

export interface Applied { state: State; events: GameEvent[] }

export class IllegalMove extends Error {}

const ops = (list: readonly Op[] | undefined, p: PlayerId, src: string): Task[] => (list ?? []).map((o) => ({ ...o, p, src }));
const stepOf = (s: Step, p: PlayerId, src = ''): Task => ({ ...s, p, src });

/* ------------------------------------------------------------------ setup */

export function newDuel(cfg: DuelConfig): Applied {
  const cards: State['cards'] = {};
  let n = 0;
  const player = (p: PlayerId): PlayerState => {
    const hero = heroData(cfg.heroes[p]);
    const stats = hero[cfg.format];
    const list = cfg.decks?.[p] ?? deckList(hero.id, cfg.format);
    const deck = list.map((id) => {
      const uid = `c${++n}`;
      cards[uid] = { uid, id: cardData(id).id, owner: p };
      return uid;
    });
    return {
      hero: hero.id, list, mettle: cfg.mettle?.[p] ?? stats.mettle, grasp: stats.grasp, wallSize: stats.wall, stood: true,
      hand: [], deck, memory: [], grave: [], wall: [], blade: hero.id === 'arielle-salt' && !cfg.gearOff?.[p],
      tether: false, magnet: false, nextTurnAtk: 0, turn: freshTurn(),
    };
  };
  const players: State['players'] = [player(0), player(1)];
  const s: State = {
    version: 1, format: cfg.format, rng: cfg.seed | 0, arenaOn: cfg.arena ?? false,
    arena: cfg.heroes.flatMap((h) => heroData(h).arenas.map((a) => a.id)),
    gearOff: cfg.gearOff ?? [false, false], cards, players, bombs: [], active: 0, turn: 0, phase: 'start', stack: [],
    resolving: null, combat: null, priority: null, tasks: [], decision: null, result: null, nextItem: 1,
    calmTurns: 0, mettleAtTurn: [players[0].mettle, players[1].mettle],
  };
  const d: Draft = { s, ev: [] };
  // Drawn even when `first` is given, so a rematch from the same seed deals the same hands.
  const coin = { v: [0, 1] as PlayerId[] };
  shuffle(d, coin.v);
  s.active = cfg.first ?? coin.v[0]!;
  emit(d, s.active, { e: 'duelStart', first: s.active });
  if (s.arenaOn) {
    shuffle(d, s.arena);
    emit(d, s.active, { e: 'arena', id: s.arena[0]! });
  }
  for (const p of [0, 1] as PlayerId[]) if (!cfg.stacked) shuffle(d, s.players[p].deck);
  for (const p of [s.active, other(s.active)]) draw(d, p, s.players[p].grasp, 'setup');
  s.tasks = [stepOf({ op: 'turnStart' }, s.active)];
  run(d);
  return { state: d.s, events: d.ev };
}

/* ------------------------------------------------------------------ apply */

/** Play one move for whoever is deciding. The state you pass in is never changed. */
export function apply(state: State, move: Move): Applied {
  const wrong = check(state, move);
  if (wrong) throw new IllegalMove(`${move.t}: ${wrong.text}`);
  const d: Draft = { s: cloneState(state), ev: [] };
  const before = [blood(state, 0), blood(state, 1)];
  const dec = d.s.decision!;
  d.s.decision = null;
  play(d, dec.p, move, dec);
  run(d);
  for (const p of [0, 1] as PlayerId[]) {
    const b = blood(d.s, p);
    if (b !== before[p]) emit(d, p, { e: 'counters', what: 'blood', n: b });
  }
  return { state: d.s, events: d.ev };
}

/** Where play goes back to after a card or ability played in this decision. */
function resume(p: PlayerId, dec: NonNullable<State['decision']>): Task {
  if (dec.kind === 'respond') return stepOf({ op: 'askRespond' }, p);
  if (dec.kind === 'window') return stepOf({ op: 'askWindow', at: dec.at }, p);
  return stepOf({ op: 'askMain' }, p);
}

function play(d: Draft, p: PlayerId, m: Move, dec: NonNullable<State['decision']>): void {
  const { s } = d;
  const P = s.players[p];
  switch (m.t) {
    case 'play': {
      const card = cardOf(s, m.uid);
      const def = cardDef(card.id);
      const kind = card.kind === 'attack' ? 'attack' : card.kind === 'action' || card.kind === 'bomb' || card.kind === 'minion' ? 'action' : card.kind === 'instant' ? 'instant' : 'reaction';
      const target = def.counters ? (counterTargets(s, p, def.counters).at(-1)?.id ?? null) : null;
      const item: StackItem = { id: s.nextItem++, kind, as: card.kind, p, uid: m.uid, src: card.id, from: m.from, target, ...(def.grab && { more: P.turn.grab.more }) };
      moveCard(d, m.uid, m.from, 'stack', { reason: 'play' });
      announce(d, item);
      pay(d, p, m.pitch, m.memory);
      P.turn.shadowReady = false;
      if (card.recovery === 0) P.turn.noRecoveryLess = 0;
      if (def.grab) P.turn.grab = { less: 0, more: 0 };
      // What playing it set off comes before anything it does itself.
      const after: Task[] = loop(s, p, m.memory);
      if (m.from === 'wall') {
        P.turn.walls += 1;
        for (const x of wallStatics(s, p)) after.push(...ops(x.ops, p, x.src));
      }
      if (kind === 'attack') {
        declare(d, item, { baseAtk: card.atk ?? 0, recovery: card.recovery, isSuper: false, guardCrush: def.guardCrush ? [def.guardCrush] : [], undertow: def.undertow ?? false, at: m.at ?? null });
        queue(d, ...(def.adapt ? [stepOf({ op: 'adapt' }, p, card.id)] : []), ...(m.from === 'wall' ? ops(def.sprung?.ops, p, card.id) : []), ...ops(def.onPlay, p, card.id), afterDeclare(s, p));
        queue(d, ...after);
        return;
      }
      place(d, item, p, dec, def.resolve);
      queue(d, ...after);
      return;
    }
    case 'minion':
      for (const u of m.memory) moveCard(d, u, 'memory', 'deck', { reason: 'recovery' });
      if (m.memory.length) emit(d, p, { e: 'pay', what: 'recovery', n: m.memory.length });
      queue(d, ...loop(s, p, m.memory), { op: 'minionAttack', uid: m.uid, ...(m.at && { at: m.at }), p, src: '' });
      return;
    case 'memory': {
      const id = cardOf(s, m.uid).id;
      const mem = cardDef(id).memory!;
      const item: StackItem = {
        id: s.nextItem++, kind: mem.timing === 'instant' ? 'instant' : 'reaction', as: 'memory', p, uid: m.uid, src: id,
        from: 'memory', target: mem.counters ? (counterTargets(s, p, mem.counters).at(-1)?.id ?? null) : null,
      };
      pay(d, p, m.pitch, []);
      for (const u of m.memory ?? []) moveCard(d, u, 'memory', 'deck', { reason: 'parry' });
      if (m.memory?.length) emit(d, p, { e: 'pay', what: 'parry', n: m.memory.length });
      moveCard(d, m.uid, 'memory', 'stack', { reason: 'memoryAbility' });
      announce(d, item);
      place(d, item, p, dec, mem.ops);
      return;
    }
    case 'ability':
    case 'super': {
      const a = abilityDef(m.id);
      emit(d, p, a.isSuper ? { e: 'super', id: a.id } : { e: 'ability', id: a.id });
      if (a.oncePerTurn) P.turn.used.push(a.id);
      if (m.pitch?.length) pay(d, p, m.pitch, []);
      for (const u of m.memory) moveCard(d, u, 'memory', 'deck', { reason: 'super' });
      if (m.memory.length) emit(d, p, { e: 'pay', what: 'super', n: m.memory.length });
      for (const u of m.wall) moveCard(d, u, 'wall', 'deck', { reason: 'vent' });
      if (m.wall.length) emit(d, p, { e: 'pay', what: 'vent', n: m.wall.length });
      if (a.how === 'free' || a.how === 'instant') {
        if (a.id === 'gale-force') P.turn.galeForce = true;
        queue(d, ...ops(opsOf(s, a), p, a.id), resume(p, dec));
        return;
      }
      const item: StackItem = {
        id: s.nextItem++, kind: a.how === 'attack' ? 'attack' : a.how === 'reaction' ? 'reaction' : 'action', as: a.isSuper ? 'super' : 'ability', p, uid: null,
        src: a.id, from: 'hero', target: null, ...(a.grab && RULINGS.superGrabsCount && { more: P.turn.grab.more }),
      };
      if (a.grab && RULINGS.superGrabsCount) P.turn.grab = { less: 0, more: 0 };
      announce(d, item);
      if (a.attack) {
        declare(d, item, {
          baseAtk: a.attack.atk, recovery: RULINGS.superAttacksCountAsRecovery ? m.memory.length : 0, isSuper: true,
          guardCrush: [a.attack.guardCrush], undertow: false, at: (m.t === 'super' && m.at) || null,
        });
        const extra = m.wall.length * (a.attack.perVent ?? 0);
        if (extra) s.combat!.atkMods.push({ src: 'Vent', n: extra });
        queue(d, afterDeclare(s, p));
        return;
      }
      place(d, item, p, dec, opsOf(s, a));
      return;
    }
    case 'chainLink':
      emit(d, p, { e: 'pay', what: 'chainLink', n: m.memory.length });
      P.turn.cheapLink ||= m.memory.length < DATA.formats[s.format].chainLink;
      P.turn.into = m.into ?? null;
      for (const u of m.memory) moveCard(d, u, 'memory', 'deck', { reason: 'chainLink' });
      P.turn.chainLess = 0;
      stand(d, p, 'chainLink');
      queue(d, ...statics(s, p).flatMap((x) => ops(x.m.onChainLink, p, x.src)), stepOf({ op: 'askMain' }, p));
      return;
    case 'block': {
      s.combat!.blockers = m.uids.map((uid) => ({ uid, bonus: 0, from: P.hand.includes(uid) ? 'hand' : 'wall' }));
      for (const b of s.combat!.blockers) moveCard(d, b.uid, b.from, 'block', { reason: 'block' });
      emit(d, p, { e: 'block', uids: m.uids, def: currentDef(s) });
      guardBreak(d);
      queue(d, stepOf({ op: 'openRespond' }, other(p)));
      return;
    }
    case 'pass':
      if (dec.kind !== 'respond') return;
      s.priority = { p: other(p), passes: s.priority!.passes + 1 };
      queue(d, stepOf(s.priority.passes >= 2 ? { op: 'resolveStack' } : { op: 'askRespond' }, other(p)));
      return;
    case 'endTurn':
      s.phase = 'end';
      emit(d, p, { e: 'phase', phase: 'end' });
      queue(d, stepOf({ op: 'askWindow', at: 'end' }, other(p)), stepOf({ op: 'heroEnd' }, p), stepOf({ op: 'askEndSet' }, p), stepOf({ op: 'drawUp' }, p));
      return;
    case 'set':
      if (m.uid) moveCard(d, m.uid, 'hand', 'wall', { reason: 'set' });
      if (m.uid && dec.kind === 'endSet' && !dec.again && activeArena(s) === 'the-archive') queue(d, stepOf({ op: 'askEndSet', again: true }, p));
      return;
    case 'choose':
      if (dec.kind === 'choose') queue(d, stepOf({ op: 'chosen', key: dec.key, picks: m.picks, ...(dec.held && { held: dec.held }), ...(dec.either && { either: dec.either }), ...(dec.then && { then: dec.then }), of: dec.options.length + (dec.key === 'sortOrder' ? dec.held!.length : 0) }, p, dec.src));
      return;
    case 'callIt':
      decideByMettle(d, 'calledIt', p);
  }
}

/** Closed Loop asks where the cards just paid as Recovery go. */
const loop = (s: State, p: PlayerId, paid: Uid[]): Task[] =>
  (paid.length && activeArena(s) === 'closed-loop' ? [{ op: 'loop', uids: [...paid], p, src: 'closed-loop' }] : []);

function announce(d: Draft, item: StackItem): void {
  if (item.kind === 'instant') emit(d, item.p, { e: 'instant', item });
  else if (item.kind === 'reaction') emit(d, item.p, { e: 'respond', item });
  else emit(d, item.p, { e: 'declare', item, sprung: item.from === 'wall' });
}

function pay(d: Draft, p: PlayerId, pitch: Uid[], recovery: Uid[]): void {
  for (const u of pitch) moveCard(d, u, 'hand', 'memory', { reason: 'pitch' });
  if (pitch.length) emit(d, p, { e: 'pay', what: 'startup', n: pitch.length });
  for (const u of recovery) moveCard(d, u, 'memory', 'deck', { reason: 'recovery' });
  if (recovery.length) emit(d, p, { e: 'pay', what: 'recovery', n: recovery.length });
  guardBreak(d);
}

/** Put an Action or Reaction on the stack, or resolve an Instant at once. */
function place(d: Draft, item: StackItem, p: PlayerId, dec: NonNullable<State['decision']>, instant: readonly Op[] | undefined): void {
  const { s } = d;
  if (item.kind === 'instant') {
    s.resolving = item;
    if (s.priority) s.priority = { p, passes: 0 };
    queue(d, ...ops(instant, p, item.src), stepOf({ op: 'finishItem' }, p), resume(p, dec));
    return;
  }
  s.stack.push(item);
  if (item.kind === 'action') {
    s.players[p].stood = false;
    s.players[p].turn.chainReady = false;
    s.players[p].turn.into = null;
    queue(d, stepOf({ op: 'openRespond' }, p));
    return;
  }
  s.priority = { p: other(p), passes: 0 };
  queue(d, stepOf({ op: 'askRespond' }, other(p)));
  // Arc can have more than one thing to hit. The latest is the usual one, so it's listed first.
  const arc = item.as === 'memory' ? cardDef(item.src).memory!.counters : item.uid ? cardDef(item.src).counters : undefined;
  const hits = arc === 'arc' ? counterTargets(s, p, arc).reverse() : [];
  if (hits.length > 1) s.decision = { kind: 'choose', p, key: 'arc', src: `${item.src}:${item.id}`, options: hits.map((i) => String(i.id)), min: 1, max: 1 };
}

/** Nobody can block for a minion, so an attack on one goes straight to Reactions. */
const afterDeclare = (s: State, p: PlayerId): Task => (s.combat!.at ? stepOf({ op: 'openRespond' }, p) : stepOf({ op: 'askBlock' }, other(p)));

/** A minion rests and attacks. The fighter behind it doesn't rest. */
function minionAttack(d: Draft, p: PlayerId, uid: Uid, at: Uid | null): void {
  const { s } = d;
  const card = cardOf(s, uid);
  const def = cardDef(card.id);
  minionAt(s, uid)!.stood = false;
  const item: StackItem = { id: s.nextItem++, kind: 'attack', as: 'minion', p, uid: null, src: card.id, from: 'minion', target: null };
  announce(d, item);
  declare(d, item, { baseAtk: card.atk ?? 0, recovery: card.recovery, isSuper: false, guardCrush: def.guardCrush ? [def.guardCrush] : [], undertow: false, at }, uid);
  const leaven: Op[] = has(s, p, 'brie-auche') ? [{ op: 'topToMemory' }] : [];
  queue(d, ...ops(leaven, p, 'leaven'), ...ops(def.onPlay, p, card.id), afterDeclare(s, p));
}

function declare(d: Draft, item: StackItem, a: Pick<Combat, 'baseAtk' | 'recovery' | 'isSuper' | 'guardCrush' | 'undertow' | 'at'>, minion: Uid | null = null): void {
  const { s } = d;
  const T = s.players[item.p].turn;
  if (!minion) { // A minion's attack leaves the fighter, and any open Chain Link, alone.
    s.players[item.p].stood = false;
    T.chainReady = false;
    T.shadowReady = false;
    T.into = null;
  }
  if (minion) T.minions += 1;
  T.attacks += 1;
  if (item.from !== 'hand') T.away += 1;
  s.stack.push(item);
  s.combat = {
    item: item.id, attacker: item.p, src: item.src, from: item.from, isBomb: false, minion, ...a, firstAway: item.from !== 'hand' && T.away === 1, adapt: null, blockers: [], guards: [],
    atkMods: T.next.atk ? [{ src: 'Set up earlier', n: T.next.atk }] : [],
    firstThisTurn: s.players[0].turn.attacks + s.players[1].turn.attacks === 1, drawIfFull: T.next.drawIfFull,
  };
  if (T.next.guardCrush) s.combat.guardCrush.push(T.next.guardCrush);
  s.combat.undertow ||= T.next.undertow;
  T.next = freshNext();
}

/** Arena only: the defender's hand running out moves the arena on, once a turn. */
function guardBreak(d: Draft): void {
  const { s } = d;
  if (!s.arenaOn || !s.combat) return;
  const p = defender(s);
  const P = s.players[p];
  if (P.hand.length || P.turn.guardBroke) return;
  P.turn.guardBroke = true;
  s.arena.push(s.arena.shift()!);
  emit(d, p, { e: 'guardBreak', arena: s.arena[0]! });
}

/* ------------------------------------------------------------- the steps */

function run(d: Draft): void {
  for (let guard = 0; d.s.tasks.length && !d.s.decision && !d.s.result; guard++) {
    if (guard > 5000) throw new Error('The engine is stuck');
    exec(d, d.s.tasks.shift()!);
  }
  if (d.s.decision) emit(d, d.s.decision.p, { e: 'decision', kind: d.s.decision.kind });
}

function exec(d: Draft, t: Task): void {
  const { s } = d;
  const { p } = t;
  switch (t.op) {
    case 'turnStart':
      startTurn(d, p);
      return;
    case 'askMain':
      // A bomb that burned down goes off as soon as the stack is empty.
      if (goOff(d)) return;
      if (s.phase !== 'main') {
        s.phase = 'main';
        emit(d, p, { e: 'phase', phase: 'main' });
      }
      s.decision = { kind: 'main', p: s.active };
      return;
    case 'bombsGo':
      if (s.bombs.some((b) => b.fuse <= 0)) {
        queue(d, t);
        goOff(d);
      }
      return;
    case 'askWindow':
      s.decision = { kind: 'window', p, at: t.at };
      return;
    case 'askBlock': {
      const pool = blockPool(s, p).length;
      const limit = Math.min(blockLimit(s), pool);
      if (pool) s.decision = { kind: 'block', p, limit };
      else queue(d, stepOf({ op: 'openRespond' }, other(p)));
      return;
    }
    case 'openRespond':
      s.priority = { p, passes: 0 };
      queue(d, stepOf({ op: 'askRespond' }, p));
      return;
    case 'askRespond':
      s.decision = { kind: 'respond', p: s.priority!.p, to: s.stack[s.stack.length - 1]!.id };
      return;
    case 'adapt': {
      const labels = cardDef(t.src).adapt!;
      s.decision = { kind: 'choose', p, key: 'adapt', src: t.src, options: labels.map((_, i) => String(i)), min: 1, max: 1 };
      return;
    }
    case 'resolveStack': {
      s.priority = null;
      const item = s.stack.pop();
      if (!item) {
        // Bombs can go off before the main phase starts. Then the turn just carries on.
        if (s.phase === 'main' && s.tasks[0]?.op !== 'askMain') queue(d, stepOf({ op: 'askMain' }, s.active));
        return;
      }
      s.resolving = item;
      queue(d, stepOf({ op: 'resolveItem' }, item.p, item.src), stepOf({ op: 'resolveStack' }, p));
      return;
    }
    case 'resolveItem':
      resolveItem(d, s.resolving!);
      return;
    case 'trimBlockers': {
      const c = s.combat!;
      const extra = c.blockers.length - blockLimit(s);
      if (extra > 0 && RULINGS.lateGuardCrushReturnsExtras) {
        const keep = c.blockers.length - extra;
        choose(d, p, c.src, 'keepBlockers', c.blockers.map((b) => b.uid), keep, keep);
      }
      return;
    }
    case 'strike':
      strike(d, s.resolving!);
      return;
    case 'finishAttack':
      finishAttack(d, s.resolving!);
      return;
    case 'minionAttack':
      minionAttack(d, p, t.uid, t.at ?? null);
      return;
    case 'finishItem':
      finishItem(d, s.resolving!);
      return;
    case 'heroEnd':
      if (has(s, p, 'paul-ariety') && !s.players[p].magnet && s.players[p].memory.length) {
        s.decision = { kind: 'choose', p, key: 'magnetize', src: 'magnetize', options: [...s.players[p].memory], min: 0, max: 1 };
      }
      if (has(s, p, 'brie-auche') && minionsOf(s, p).length) {
        const yeast = s.players[p].memory.some((u) => s.cards[u]!.id === 'yeast');
        if (yeast) choose(d, p, 'yeast', 'yeast', minionsOf(s, p).map((m) => m.uid), 1, 1);
        else queue(d, { op: 'stale', p, src: 'stale' });
      }
      if (inBloodRage(s, p)) queue(d, { op: 'memoryToDeck', max: 2, p, src: 'blood-rage' });
      return;
    case 'askEndSet':
      if (canSet(s, p)) s.decision = { kind: 'endSet', p, ...(t.again && { again: true }) };
      return;
    case 'drawUp':
      endTurn(d, p);
      return;
    case 'chosen':
      if (t.key === 'adapt') emit(d, p, { e: 'choice', key: 'adapt', src: t.src, label: cardDef(t.src).adapt![Number(t.picks[0])]!.label });
      runChosen(d, t);
      return;
    default:
      runOp(d, t);
  }
}

function startTurn(d: Draft, p: PlayerId): void {
  const { s } = d;
  s.turn += 1;
  s.active = p;
  s.phase = 'start';
  s.players[0].turn = freshTurn();
  s.players[1].turn = freshTurn();
  const P = s.players[p];
  P.turn.next.atk = P.nextTurnAtk;
  P.nextTurnAtk = 0;
  emit(d, p, { e: 'turnStart', turn: s.turn });
  if (P.tether) {
    P.tether = false;
    emit(d, p, { e: 'counters', what: 'tether', n: 0 });
  }
  stand(d, p, 'turn');
  for (const m of minionsOf(s, p)) m.stood = true;
  tick(d, bombsOf(s, p).map((b) => b.uid));
  if (inBloodRage(s, p)) damage(d, p, 2, 'blood-rage', p);
  if (activeArena(s) === 'rooftops' && !P.wall.length) draw(d, p, 1, 'rooftops');
  if (s.result) return;
  queue(d, stepOf({ op: 'bombsGo' }, p), stepOf({ op: 'askWindow', at: 'start' }, other(p)), stepOf({ op: 'askMain' }, p));
}

function endTurn(d: Draft, p: PlayerId): void {
  const { s } = d;
  const drawUp = (q: PlayerId) => draw(d, q, Math.max(0, s.players[q].grasp - s.players[q].hand.length), 'drawUp');
  drawUp(p);
  // After the very first turn both players draw up.
  if (s.turn === 1) drawUp(other(p));
  if (s.result) return;
  const now: [number, number] = [s.players[0].mettle, s.players[1].mettle];
  // Gaining Mettle doesn't get anyone closer to a knockout, so it doesn't restart the count.
  s.calmTurns = now[0] >= s.mettleAtTurn[0] && now[1] >= s.mettleAtTurn[1] ? s.calmTurns + 1 : 0;
  s.mettleAtTurn = now;
  queue(d, stepOf({ op: 'turnStart' }, other(p)));
}

function resolveItem(d: Draft, item: StackItem): void {
  const { s } = d;
  const { p, src } = item;
  if (item.kind === 'attack') {
    queue(d, stepOf({ op: 'trimBlockers' }, other(p)), stepOf({ op: 'strike' }, p), stepOf({ op: 'finishAttack' }, p));
    return;
  }
  if (item.as === 'ability' || item.as === 'super') {
    queue(d, ...ops(opsOf(s, abilityDef(src)), p, src), stepOf({ op: 'finishItem' }, p));
    return;
  }
  const def = cardDef(src);
  if (item.target !== null && !s.stack.some((i) => i.id === item.target)) emit(d, p, { e: 'fizzle', item });
  if (item.as === 'defenceReaction' && s.combat) {
    const less = s.combat.isSuper ? 0 : (cardDef(s.combat.src).guardLess ?? 0);
    s.combat.guards.push({ src, p, n: Math.max(0, cardData(src).def + (def.def?.({ s, p }) ?? 0) - less) });
  }
  queue(d, ...ops(item.as === 'memory' ? def.memory!.ops : def.resolve, p, src), stepOf({ op: 'finishItem' }, p));
}

/** Damage, then what the attack does, then what the defence does. */
function strike(d: Draft, item: StackItem): void {
  const { s } = d;
  const c = s.combat!;
  const p = item.p;
  const P = s.players[p];
  const atk = currentAtk(s);
  const def = currentDef(s);
  const dealt = Math.max(0, atk - def);
  const target = c.at ? minionAt(s, c.at) : null;
  if (c.at && !target) { // What it was aimed at has left, so it hits nothing.
    emit(d, p, { e: 'resolve', item, outcome: 'gone', atk, def, damage: 0, at: c.at });
    return;
  }
  // An attack on a minion always counts as a hit, even if a guard stopped every crumb.
  const full = dealt === 0 && !target;
  emit(d, p, { e: 'resolve', item, outcome: full ? 'full' : def > 0 && !target ? 'blocked' : 'hit', atk, def, damage: dealt, ...(c.at && { at: c.at }) });
  if (!c.isBomb && !c.minion) { // A bomb or a minion never opens a Chain Link, or closes one.
    P.turn.chainReady = !(full && !c.isSuper && cardDef(item.src).poke);
    P.turn.shadowReady = !c.isSuper && c.recovery === 0;
  }
  if (dealt > 0) P.turn.hit = true;
  if (target) crumble(d, [target.uid], dealt, p);
  else {
    if (!full) dropMagnet(d, other(p)); // Hitting whoever magnetized you shakes it off.
    damage(d, other(p), dealt, item.src, p);
  }
  if (s.result) return;
  if (full && !c.isBomb && has(s, p, 'arielle-salt') && P.blade) {
    P.blade = false;
    emit(d, p, { e: 'counters', what: 'blade', n: 0 });
  }
  const mine: Op[] = [];
  if (!c.isSuper) {
    const card = cardDef(item.src);
    mine.push(...(card.onConnect ?? []));
    if (full) mine.push(...(card.onFull ?? []));
    else mine.push(...(card.onHit ?? []), ...((c.adapt === null ? undefined : card.adapt?.[c.adapt]?.onHit) ?? []));
  }
  if (full && c.drawIfFull) mine.push({ op: 'draw', n: c.drawIfFull });
  if (c.undertow && !full) mine.push({ op: 'topToMemory' });
  const theirs: Task[] = full && c.undertow ? ops([{ op: 'topToMemory' }], other(p), item.src) : [];
  if (dealt === 0) {
    for (const g of c.guards) {
      const perfect = cardDef(g.src).perfectGuard;
      if (!perfect) continue;
      emit(d, g.p, { e: 'perfectGuard', src: g.src });
      theirs.push(...ops(perfect, g.p, g.src));
    }
  }
  if (full && activeArena(s) === 'ember-field') theirs.push({ op: 'damage', to: 'opp', n: 1, p, src: 'ember-field' });
  afterConnect(d, p, !full, c.isBomb);
  queue(d, ...ops(mine, p, item.src), ...theirs);
}

/** A resolved card goes to the graveyard, unless it says otherwise. A ◆ used from Memory always does. */
function leaveStack(d: Draft, item: StackItem): void {
  const to = item.as === 'memory' ? 'grave' : (cardDef(item.src).goesTo ?? 'grave');
  if (to !== 'wall') moveCard(d, item.uid!, 'stack', to, { reason: 'resolved' });
  else if (wallRoom(d.s, item.p)) moveCard(d, item.uid!, 'stack', 'wall', { faceUp: true, guard: true, reason: 'tatami' });
  else moveCard(d, item.uid!, 'stack', 'grave', { reason: 'resolved' });
}

function finishAttack(d: Draft, item: StackItem): void {
  const { s } = d;
  for (const b of s.combat!.blockers) moveCard(d, b.uid, 'block', 'grave', { reason: 'blocked' });
  if (item.uid) leaveStack(d, item);
  s.combat = null;
  s.resolving = null;
  if (item.as === 'super') queue(d, ...ops(abilityDef(item.src).attack?.after, item.p, item.src));
}

function finishItem(d: Draft, item: StackItem): void {
  const { s } = d;
  const T = s.players[item.p].turn;
  if (item.kind === 'action') T.chainReady = item.as !== 'bomb';
  if (item.uid && item.as !== 'memory') T.shadowReady = cardData(item.src).recovery === 0;
  if (item.as === 'bomb' && canStick(s, other(item.p))) stick(d, item.uid!, 'stack', other(item.p), 'throw');
  else if (item.as === 'minion' && wallRoom(s, item.p)) enter(d, item.uid!, 'stack', 'play');
  else if (item.uid) leaveStack(d, item);
  // Magnetize can be answered like an Action, but it isn't one.
  if (item.kind === 'action' && item.src !== 'magnetize' && activeArena(s) === 'power-station') topToMemory(d, item.p, 'power-station');
  emit(d, item.p, { e: 'resolve', item, outcome: 'done', atk: 0, def: 0, damage: 0 });
  s.resolving = null;
}

/** Rebuild a duel from its setup and moves. */
export function replay(cfg: DuelConfig, moves: Move[]): State {
  return moves.reduce((s, m) => apply(s, m).state, newDuel(cfg).state);
}
