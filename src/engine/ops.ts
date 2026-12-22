import { cardData } from '../cards/library';
import {
  damage, draw, emit, moveCard, other, queue, random, stand, topOfDeck, topToMemory, wallRoom,
  type Draft,
} from './core';
import type { ChoiceKey, Op, PlayerId, Task } from './types';

/** Ask a player to pick. With nothing to decide, the engine answers for them. */
export function choose(d: Draft, p: PlayerId, src: string, key: ChoiceKey, from: readonly string[], min: number, max: number): void {
  // A copy: the zone it came from changes while the picks are carried out.
  const options = [...from];
  const most = Math.min(max, options.length);
  const least = Math.min(min, most);
  if (most === 0) return;
  if (least === most && options.length === most) {
    queue(d, { op: 'chosen', key, picks: options, p, src });
    return;
  }
  d.s.decision = { kind: 'choose', p, key, src, options, min: least, max: most };
}

/** Run one step of a card or hero effect. */
export function runOp(d: Draft, t: Op & { p: PlayerId; src: string }): void {
  const { s } = d;
  const { p, src } = t;
  const P = s.players[p];
  const foe = other(p);
  switch (t.op) {
    case 'draw':
      draw(d, p, t.n, src);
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
      choose(d, p, src, 'handToMemory', P.hand, 0, t.max);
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
      if (t.atk) s.combat.atkMods.push({ src: cardData(src).name, n: t.atk });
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
      if (!target) return;
      s.stack = s.stack.filter((i) => i !== target);
      emit(d, p, { e: 'counter', target, by: src });
      if (target.uid) moveCard(d, target.uid, 'stack', 'grave', { reason: 'countered' });
      if (s.combat?.item === target.id) {
        // A countered attack never connects, and its blockers go back to hand.
        for (const b of s.combat.blockers) moveCard(d, b.uid, 'block', 'hand', { reason: 'countered' });
        s.combat = null;
      }
      return;
    }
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
      const back = c.blockers.filter((b) => !picks.includes(b.uid)).map((b) => b.uid);
      c.blockers = c.blockers.filter((b) => picks.includes(b.uid));
      emit(d, p, { e: 'trim', uids: back });
      for (const u of back) moveCard(d, u, 'block', 'hand', { reason: 'guardCrush' });
    }
  }
}
