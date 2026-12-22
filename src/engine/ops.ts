import { cardData } from '../cards/library';
import { armed, bombsInHand, bombsOf, canStick, launch, moveBomb, passable, plantable, stick, tick } from './bombs';
import {
  activeArena, dropMagnet, attackOnStack, damage, draw, emit, moveCard, other, queue, random, stand, topOfDeck, topToMemory, wallRoom,
  type Draft,
} from './core';
import { cardDef } from '../cards/effects';
import { abilityDef } from './heroes';
import { crumble, destroy, enter, isMinionCard, minionsInGrave, minionsOf } from './minions';
import { grabParts, isGrab } from './grabs';
import { RULINGS } from './rulings';
import type { ChoiceKey, Op, PlayerId, StackItem, Task, Uid } from './types';

/** Ask a player to pick. With nothing to decide, the engine answers for them. */
export function choose(d: Draft, p: PlayerId, src: string, key: ChoiceKey, from: readonly string[], min: number, max: number, held?: Uid[]): void {
  // A copy: the zone it came from changes while the picks are carried out.
  const options = [...from];
  const most = Math.min(max, options.length);
  const least = Math.min(min, most);
  if (most === 0) return;
  if (least === most && options.length === most) {
    queue(d, { op: 'chosen', key, picks: options, p, src, ...(held && { held }) });
    return;
  }
  d.s.decision = { kind: 'choose', p, key, src, options, min: least, max: most, ...(held && { held }) };
}

/** Blockers whose block was undone go back where they came from. */
export function returnBlocker(d: Draft, b: { uid: Uid; from: 'hand' | 'wall' }, reason: string): void {
  const home = b.from === 'wall' && RULINGS.tatamiReturnsToWall && wallRoom(d.s, d.s.cards[b.uid]!.owner) > 0;
  if (home) moveCard(d, b.uid, 'block', 'wall', { faceUp: true, guard: true, reason });
  else moveCard(d, b.uid, 'block', 'hand', { reason });
}

function counterItem(d: Draft, target: StackItem, p: PlayerId, src: string): void {
  const { s } = d;
  s.stack = s.stack.filter((i) => i !== target);
  emit(d, p, { e: 'counter', target, by: src });
  if (target.uid) moveCard(d, target.uid, 'stack', 'grave', { reason: 'countered' });
  if (isGrab(target)) dropMagnet(d, target.p);
  if (s.combat?.item === target.id) {
    // A countered attack never connects, and its blockers go back.
    for (const b of s.combat.blockers) returnBlocker(d, b, 'countered');
    s.combat = null;
    if (activeArena(s) === 'sanzu-riverbank') draw(d, p, 1, 'sanzu-riverbank');
  }
  // Hero moves aren't cards.
  if ((target.uid || target.from === 'minion') && activeArena(s) === 'charged-cage') damage(d, other(p), 1, 'charged-cage', p);
}

/** Put looked-at cards back one at a time, topmost first. `done` are already in order. */
function askOrder(d: Draft, p: PlayerId, src: string, done: Uid[], left: Uid[]): void {
  const P = d.s.players[p];
  if (left.length > 1) {
    d.s.decision = { kind: 'choose', p, key: 'sortOrder', src, options: left, min: 1, max: 1, held: done };
    return;
  }
  const top = [...done, ...left];
  P.deck = [...top, ...P.deck.filter((u) => !top.includes(u))];
}

function topToWall(d: Draft, p: PlayerId, n: number, src: string): void {
  for (let i = 0; i < n && wallRoom(d.s, p); i++) {
    const uid = topOfDeck(d, p);
    if (uid === null) return;
    moveCard(d, uid, 'deck', 'wall', { faceUp: true, reason: src });
  }
}

/** Run one step of a card or hero effect. */
export function runOp(d: Draft, t: Op & { p: PlayerId; src: string }): void {
  const { s } = d;
  const { p, src } = t;
  const P = s.players[p];
  const foe = other(p);
  switch (t.op) {
    case 'draw':
      draw(d, p, t.n + Math.min(t.perBomb ?? 0, bombsOf(s, p, foe).length), src);
      return;
    case 'damage':
      damage(d, t.to === 'opp' ? foe : p, t.n, src, p);
      return;
    case 'null':
      choose(d, p, src, 'null', s.players[foe].memory, 1, 1);
      return;
    case 'rattle':
      for (let i = 0; i < t.n; i++) {
        const hand = s.players[foe].hand;
        if (!hand.length || !wallRoom(s, foe)) return;
        moveCard(d, hand[random(d, hand.length)]!, 'hand', 'wall', { reason: 'rattle' });
      }
      return;
    case 'topToMemory':
      topToMemory(d, p, src);
      return;
    case 'wallToTheirDeck': {
      const wall = s.players[foe].wall;
      if (wall.length) moveCard(d, wall[random(d, wall.length)]!.uid, 'wall', 'deck', { reason: src });
      return;
    }
    case 'stand':
      stand(d, p, t.reason);
      return;
    case 'next':
      P.turn.next.atk += t.atk ?? 0;
      P.turn.next.less += t.less ?? 0;
      P.turn.next.drawIfFull += t.drawIfFull ?? 0;
      if (t.guardCrush) P.turn.next.guardCrush = Math.min(P.turn.next.guardCrush || Infinity, t.guardCrush);
      if (t.undertow) P.turn.next.undertow = true;
      return;
    case 'nextTurnAttack':
      P.nextTurnAtk += t.atk;
      return;
    case 'chainLess':
      P.turn.chainLess += t.n;
      return;
    case 'noRecoveryLess':
      P.turn.noRecoveryLess += t.n;
      return;
    case 'handToWall': {
      const max = Math.min(t.max, wallRoom(s, p));
      choose(d, p, src, 'handToWall', P.hand, t.min, max);
      return;
    }
    case 'handToMemory':
      choose(d, p, src, 'handToMemory', P.hand, t.min ?? 0, t.max);
      return;
    case 'place': {
      const max = Math.min(t.n, wallRoom(s, p));
      choose(d, p, src, 'place', P.hand.filter((u) => cardData(s.cards[u]!.id).kind === 'attack'), RULINGS.placeIsForced ? max : 0, max);
      return;
    }
    case 'reload':
      queue(d, { op: 'handToWall', min: 0, max: t.n, p, src });
      choose(d, p, src, 'reload', P.wall.map((w) => w.uid), 0, t.n);
      return;
    case 'rewrite':
      choose(d, p, src, 'rewrite', P.hand, 0, wallRoom(s, p));
      return;
    case 'topToWall': {
      const max = Math.min(t.max, wallRoom(s, p));
      if (max > 1) s.decision = { kind: 'choose', p, key: 'howMany', src, options: Array.from({ length: max }, (_, i) => String(i + 1)), min: 1, max: 1 };
      else if (max) topToWall(d, p, 1, src);
      return;
    }
    case 'drawToGrasp':
      draw(d, p, Math.max(0, P.grasp - P.hand.length), src);
      return;
    case 'loop':
      s.decision = { kind: 'choose', p, key: 'loop', src: 'closed-loop', options: ['bottom', 'top'], min: 1, max: 1, held: t.uids };
      return;
    case 'lookTop': {
      const top = topOfDeck(d, p);
      // Always a real choice: keep it on top, or put it on the bottom.
      if (top) s.decision = { kind: 'choose', p, key: 'lookTop', src, options: [top], min: 0, max: 1 };
      return;
    }
    case 'graveToDeck':
      choose(d, p, src, 'graveToDeck', P.grave, 0, t.max);
      return;
    case 'attackBonus':
      if (!s.combat) return;
      if (t.atk) s.combat.atkMods.push({ src: s.resolving?.uid === null ? abilityDef(src).name : cardData(src).name, n: t.atk });
      if (t.guardCrush) s.combat.guardCrush.push(t.guardCrush);
      return;
    case 'blockerBonus':
      if (s.combat) choose(d, p, `${src}:${t.def}`, 'blockerBonus', s.combat.blockers.map((b) => b.uid), 1, 1);
      return;
    case 'addBlade':
      if (P.blade) return;
      P.blade = true;
      emit(d, p, { e: 'counters', what: 'blade', n: 1 });
      return;
    case 'counter': {
      const target = s.stack.find((i) => i.id === s.resolving?.target);
      if (target) counterItem(d, target, p, src);
      return;
    }
    case 'counterAttack': {
      const target = attackOnStack(s);
      if (!target || (t.notFromWall && target.from === 'wall') || (!s.combat!.isSuper && cardDef(target.src).cantCounter)) return;
      counterItem(d, target, p, src);
      return;
    }
    case 'tether':
      if (P.tether) return;
      P.tether = true;
      emit(d, p, { e: 'counters', what: 'tether', n: 1 });
      return;
    case 'swap':
      choose(d, p, src, 'swapHand', P.hand, 0, Math.min(t.n, P.memory.length));
      return;
    case 'when': {
      const yes = t.cond === 'tethered' ? P.tether : t.cond === 'sprung' ? (s.resolving ?? s.combat)?.from === 'wall' : t.cond === 'grip' ? Boolean(s.combat?.blockers.some((b) => b.from === 'hand')) : t.cond === 'bomb' ? Boolean(s.combat?.isBomb) : Boolean(s.combat?.undertow);
      if (yes) queue(d, ...t.then.map((o) => ({ ...o, p, src })));
      return;
    }
    case 'either':
      s.decision = { kind: 'choose', p, key: 'either', src, options: t.options.map((_, i) => String(i)), min: 1, max: 1, either: t.options };
      return;
    case 'burn':
      if (P.memory.length) s.decision = { kind: 'choose', p, key: 'burn', src, options: [...P.memory], min: 0, max: 1, then: t.then };
      return;
    case 'plant':
      choose(d, p, src, 'plant', plantable(s, p), 0, 1);
      return;
    case 'passBack':
      choose(d, p, 'pass-back', 'passBack', passable(s, p), 0, 1);
      return;
    case 'tickOne':
      choose(d, p, src, 'tickOne', bombsOf(s, p).map((b) => b.uid), 1, 1);
      return;
    case 'tickAll':
      tick(d, bombsOf(s, p).map((b) => b.uid));
      return;
    case 'throwBombs':
      // With nothing there to set off, the point is to throw at least one.
      if (canStick(s, foe)) choose(d, p, src, 'throwBombs', [...bombsInHand(s, p), ...(t.wall ? armed(s, p) : [])], bombsOf(s, p, foe).length ? t.min : Math.max(1, t.min), t.max);
      return;
    case 'lightAll':
      for (const b of bombsOf(s, p, foe)) while (b.fuse > 0) tick(d, [b.uid]);
      return;
    case 'lookHand':
      // Nothing to pick: it only shows you the cards.
      if (s.players[foe].hand.length) s.decision = { kind: 'choose', p, key: 'lookHand', src, options: [...s.players[foe].hand], min: 0, max: 0 };
      return;
    case 'grab': {
      const n = grabParts(s, p, t.n, s.resolving?.more ?? 0).reduce((x, y) => x + y.n, 0);
      emit(d, p, { e: 'grab', to: foe, n, src });
      dropMagnet(d, p); // Before the damage, so a knockout takes it off too.
      if (damage(d, foe, n, src, p) && !s.result) queue(d, ...(t.then ?? []).map((o) => ({ ...o, p, src })));
      return;
    }
    case 'nextGrab':
      P.turn.grab.less += t.less ?? 0;
      P.turn.grab.more += t.more ?? 0;
      return;
    case 'magnetize':
      if (P.magnet) return;
      P.magnet = true;
      emit(d, p, { e: 'counters', what: 'magnet', n: 1 });
      return;
    case 'recall':
      choose(d, p, src, 'recall', P.memory, t.n, t.n);
      return;
    case 'cantStand':
      s.players[foe].turn.cantStand = true;
      return;
    case 'prep':
      choose(d, p, src, 'prep', P.hand, 0, t.n);
      return;
    case 'gain':
      P.mettle += t.n;
      emit(d, p, { e: 'gain', n: t.n, mettle: P.mettle, src });
      return;
    case 'standMinions':
      for (const m of minionsOf(s, p)) m.stood = true;
      return;
    case 'rise':
      if (!wallRoom(s, p)) return;
      P.turn.rises += 1;
      choose(d, p, src, 'rise', minionsInGrave(s, p), 1, 1);
      return;
    case 'moreRise':
      P.turn.moreRises += t.n;
      if (t.free) P.turn.freeRise = true;
      return;
    case 'benchMinion':
      if (wallRoom(s, p)) choose(d, p, src, 'benchMinion', P.hand.filter((u) => isMinionCard(s, u)), 1, 1);
      return;
    case 'sortTop': {
      topOfDeck(d, p); // Reshuffles if the deck is empty.
      const top = P.deck.slice(0, t.n);
      if (top.length) s.decision = { kind: 'choose', p, key: 'sortGrave', src, options: top, min: 0, max: top.length };
      return;
    }
    case 'salvage':
      choose(d, p, src, 'salvage', minionsInGrave(s, p), 1, 1);
      return;
    case 'offer':
      if (s.combat) choose(d, p, src, 'offer', minionsOf(s, p).map((m) => m.uid), 1, 1);
      return;
    case 'stale':
      crumble(d, minionsOf(s, p).map((m) => m.uid).filter((u) => u !== t.spare), 1, p);
      return;
    case 'keepOneMemory':
      if (P.memory.length > 1) choose(d, p, src, 'keepOneMemory', P.memory, 1, 1);
      return;
    case 'memoryToDeck':
      choose(d, p, src, 'memoryToDeck', P.memory, 0, t.max);
      return;
  }
}

/** Carry out a choice. */
export function runChosen(d: Draft, t: Extract<Task, { op: 'chosen' }>): void {
  const { s } = d;
  const { p, src, picks } = t;
  const P = s.players[p];
  switch (t.key) {
    case 'adapt':
      if (s.combat) s.combat.adapt = Number(picks[0]);
      return;
    case 'null':
      for (const u of picks) moveCard(d, u, 'memory', 'grave', { reason: 'null' });
      return;
    case 'handToWall':
      for (const u of picks) moveCard(d, u, 'hand', 'wall', { reason: src });
      return;
    case 'handToMemory':
      for (const u of picks) moveCard(d, u, 'hand', 'memory', { reason: src });
      return;
    case 'place':
      for (const u of picks) moveCard(d, u, 'hand', 'wall', { faceUp: true, reason: 'place' });
      return;
    case 'reload':
      for (const u of picks) moveCard(d, u, 'wall', 'hand', { reason: 'reload' });
      return;
    case 'rewrite':
      for (const u of picks) moveCard(d, u, 'hand', 'wall', { faceUp: true, reason: 'place' });
      draw(d, p, picks.length, src);
      return;
    case 'howMany':
      topToWall(d, p, Number(picks[0]), src);
      return;
    case 'loop': {
      if (picks[0] !== 'top') return;
      const paid = t.held!;
      emit(d, p, { e: 'choice', key: 'loop', src, label: 'those cards go on top of the deck' });
      P.deck = [...paid, ...P.deck.filter((u) => !paid.includes(u))];
      askOrder(d, p, src, [], [...paid]);
      return;
    }
    case 'lookTop':
      for (const u of picks) moveCard(d, u, 'deck', 'deck', { reason: src });
      return;
    case 'graveToDeck':
      for (const u of picks) moveCard(d, u, 'grave', 'deck', { reason: src });
      return;
    case 'memoryToDeck':
      for (const u of picks) moveCard(d, u, 'memory', 'deck', { reason: src });
      return;
    case 'keepOneMemory':
      for (const u of P.memory.filter((m) => !picks.includes(m))) moveCard(d, u, 'memory', 'deck', { reason: src });
      return;
    case 'blockerBonus': {
      const b = s.combat?.blockers.find((x) => x.uid === picks[0]);
      if (b) b.bonus += Number(src.split(':')[1]);
      return;
    }
    case 'keepBlockers': {
      const c = s.combat;
      if (!c) return;
      const back = c.blockers.filter((b) => !picks.includes(b.uid));
      c.blockers = c.blockers.filter((b) => picks.includes(b.uid));
      emit(d, p, { e: 'trim', uids: back.map((b) => b.uid) });
      for (const b of back) returnBlocker(d, b, 'guardCrush');
      return;
    }
    case 'prep':
      for (const u of picks) moveCard(d, u, 'hand', 'grave', { reason: 'prep' });
      return;
    case 'rise': {
      const uid = picks[0]!;
      enter(d, uid, 'grave', 'rise');
      const foes = minionsOf(s, other(p)).map((m) => m.uid);
      if (foes.length) s.decision = { kind: 'choose', p, key: 'aim', src: `${s.cards[uid]!.id}:${uid}`, options: ['fighter', ...foes], min: 1, max: 1 };
      else queue(d, { op: 'minionAttack', uid, p, src });
      return;
    }
    case 'aim':
      queue(d, { op: 'minionAttack', uid: src.split(':')[1]!, ...(picks[0] !== 'fighter' && { at: picks[0]! }), p, src });
      return;
    case 'benchMinion':
      for (const u of picks) enter(d, u, 'hand', 'bench');
      return;
    case 'sortGrave': {
      const { deck } = P;
      const seen = deck.slice(0, t.of ?? 0);
      for (const u of picks) moveCard(d, u, 'deck', 'grave', { reason: src });
      askOrder(d, p, src, [], seen.filter((u) => !picks.includes(u)));
      return;
    }
    case 'sortOrder': {
      const done = [...(t.held ?? []), picks[0]!];
      askOrder(d, p, src, done, P.deck.slice(0, t.of ?? 0).filter((u) => !done.includes(u)));
      return;
    }
    case 'salvage':
      for (const u of picks) moveCard(d, u, 'grave', 'hand', { reason: src });
      return;
    case 'offer':
      for (const u of picks) {
        s.combat?.atkMods.push({ src: abilityDef(src).name, n: -cardData(s.cards[u]!.id).def });
        destroy(d, u);
      }
      return;
    case 'yeast':
      queue(d, { op: 'stale', p, src: 'stale', ...(picks[0] && { spare: picks[0] }) });
      return;
    case 'recall':
      for (const u of picks) moveCard(d, u, 'memory', 'hand', { reason: 'recall' });
      return;
    case 'arc': {
      const item = s.stack.find((i) => i.id === Number(src.split(':')[1]));
      if (item) item.target = Number(picks[0]);
      return;
    }
    case 'magnetize': {
      if (!picks.length) return;
      for (const u of picks) moveCard(d, u, 'memory', 'deck', { reason: 'magnetize' });
      const item: StackItem = { id: s.nextItem++, kind: 'action', as: 'ability', p, uid: null, src: 'magnetize', from: 'hero', target: null };
      emit(d, p, { e: 'ability', id: 'magnetize' });
      emit(d, p, { e: 'declare', item, sprung: false });
      s.stack.push(item);
      queue(d, { op: 'openRespond', p, src: '' });
      return;
    }
    case 'burn':
      if (!picks.length) return;
      for (const u of picks) moveCard(d, u, 'memory', 'grave', { reason: 'burn' });
      queue(d, ...(t.then ?? []).map((o) => ({ ...o, p, src })));
      return;
    case 'plant':
      for (const u of picks) moveBomb(d, u, 'plant');
      return;
    case 'passBack':
      for (const u of picks) moveBomb(d, u, 'pass');
      return;
    case 'tickOne':
      tick(d, picks);
      return;
    case 'throwBombs':
      for (const u of picks) stick(d, u, P.hand.includes(u) ? 'hand' : 'wall', other(p), 'throw');
      return;
    case 'bombOrder':
      launch(d, picks[0]!);
      return;
    case 'swapHand':
      if (picks.length) choose(d, p, src, 'swapMemory', P.memory, picks.length, picks.length, picks);
      return;
    case 'swapMemory':
      for (const u of t.held ?? []) moveCard(d, u, 'hand', 'memory', { reason: 'swap' });
      for (const u of picks) moveCard(d, u, 'memory', 'hand', { reason: 'swap' });
      return;
    case 'either': {
      const o = t.either![Number(picks[0])]!;
      emit(d, p, { e: 'choice', key: 'either', src, label: o.label });
      queue(d, ...o.ops.map((x) => ({ ...x, p, src })));
    }
  }
}
