import { describe, expect, it } from 'vitest';
import { apply, check, currentAtk, currentDef, isHidden, legalMoves, newDuel, viewFor, type PlayerId, type State, type View } from '../engine';
import { matchups, randomDuel } from '../engine/randomkit';
import { Table } from '../engine/testkit';
import { think } from './brain';
import type { BotId } from './names';
import { guess } from './guess';
import { NO_HABITS, thrift, watch } from './habits';
import { planFor, PLANS } from './plans';
import { cardData, DATA } from '../cards/library';

const BOTS: BotId[] = ['timmy', 'johnny', 'spike'];
const A = 'arielle-salt';
const D = 'drew-blood';

/** Positions from the middle of random duels, one every few moves. */
function* moments(duels: number, every: number, keep: (s: State) => boolean): Generator<State> {
  for (let i = 0; i < duels; i++) {
    const cfg = { seed: 700 + i, format: 'memento' as const, heroes: matchups[i % matchups.length]!, arena: i % 2 === 0 };
    const { moves } = randomDuel(cfg);
    let s = newDuel(cfg).state;
    let n = 0;
    for (const m of moves.slice(0, 260)) {
      if (keep(s) && n++ % every === 0) yield s;
      s = apply(s, m).state;
    }
  }
}

describe('fair play', () => {
  it('reads nothing a player in its seat could not see', () => {
    // Swap every hidden card for a different one. A fair bot can't tell, so it plays the same move.
    let checked = 0;
    for (const s of moments(8, 9, (x) => legalMoves(x, x.decision!.p).length > 2)) {
      const p = s.decision!.p;
      const foe: PlayerId = p === 0 ? 1 : 0;
      if (s.decision!.kind === 'choose') continue; // Shows real cards on purpose.
      const swapped: State = structuredClone(s);
      const F = swapped.players[foe];
      const hidden = [...F.hand, ...F.deck, ...F.wall.filter((w) => !w.faceUp).map((w) => w.uid)];
      const ids = hidden.map((u) => swapped.cards[u]!.id).reverse();
      hidden.forEach((u, i) => { swapped.cards[u] = { ...swapped.cards[u]!, id: ids[i]! }; });
      swapped.players[p].deck.reverse();
      swapped.rng = 12345;
      expect(viewFor(swapped, p)).toEqual(viewFor(s, p));
      for (const b of BOTS) expect(think(viewFor(swapped, p), b, 3)).toEqual(think(viewFor(s, p), b, 3));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('refuses to touch a real hidden card: the view has none to give', () => {
    const v = viewFor(newDuel({ seed: 3, format: 'memento', heroes: [A, D] }).state, 0);
    expect(v.players[1].hand.every(isHidden)).toBe(true);
    expect(v.players[1].list).toEqual([]);
  });

  it('guesses whole, legal duels that agree with everything it can see', () => {
    for (const s of moments(8, 6, () => true)) {
      const p = s.decision!.p;
      const v = viewFor(s, p);
      const g = guess(v, 11);
      const count = (x: State | View) => x.players.map((P) => [P.hand.length, P.deck.length, P.wall.length, P.memory.length, P.grave.length]);
      expect(count(g)).toEqual(count(s));
      // Each guess is a real deck: no card appears more often than the deck holds it.
      for (const q of [0, 1] as PlayerId[]) {
        const have = Object.values(g.cards).filter((c) => c.owner === q && c.id !== '?').map((c) => c.id).sort();
        expect(have).toEqual([...s.players[q].list].sort());
      }
      const mine = (x: State) => x.players[p].hand.map((u) => x.cards[u]!.id);
      expect(mine(g)).toEqual(mine(s));
    }
  });
});

describe('every bot', () => {
  it('always plays a legal move, and the same one every time', () => {
    for (const s of moments(12, 11, () => true)) {
      const v = viewFor(s, s.decision!.p);
      for (const b of BOTS) {
        const t = think(v, b, 21);
        expect(check(s, t.move), `${b} ${s.decision!.kind} ${JSON.stringify(t.move)}`).toBeNull();
        expect(think(v, b, 21)).toEqual(t);
      }
    }
  });

  it('never misses a lethal attack that nothing can stop', () => {
    // An empty hand and wall, 5 Mettle left, and a 5 ATK attack in hand.
    for (const b of BOTS) {
      for (let seed = 1; seed < 9; seed++) {
        const t = new Table([A, D], { hand: ['hilt-bash', 'whetstone', 'anvil-guard', 'dead-weight'], deck: ['swoop', 'flyby', 'plunge'], blade: false }, { mettle: 5, deck: ['hunger', 'fade-out', 'low-slash'] });
        for (let i = 0; i < 12 && !t.s.result && t.s.turn === 3; i++) t.do(t.who === 0 ? think(viewFor(t.s, 0), b, seed + i).move : t.s.decision!.kind === 'choose' ? { t: 'choose', picks: [] } : { t: 'pass' });
        expect(t.s.result, b).toEqual({ winner: 0, reason: 'knockout' });
      }
    }
  });

  it('never dies to an attack it could have stopped', () => {
    /** Try every block and every answer: is there a line where this fighter lives? */
    const canLive = (s: State, me: PlayerId, depth = 0): boolean => {
      if (s.result) return s.result.winner === me;
      const d = s.decision!;
      if (!s.combat || d.kind === 'main') return true;
      if (d.p !== me) return d.kind === 'respond' ? canLive(apply(s, { t: 'pass' }).state, me, depth) : true;
      if (depth > 3) return false;
      return legalMoves(s, me).some((m) => canLive(apply(s, m).state, me, depth + (m.t === 'pass' ? 0 : 1)));
    };
    let tested = 0;
    for (const s of moments(60, 1, (x) => x.decision?.kind === 'block')) {
      const me = s.decision!.p;
      // Make the attack deadly, then ask whether it can be survived at all.
      const low = structuredClone(s);
      low.players[me].mettle = Math.max(1, Math.min(low.players[me].mettle, currentAtk(low) - currentDef(low) - 1));
      if (currentAtk(low) < low.players[me].mettle || !canLive(low, me)) continue;
      for (const b of BOTS) {
        let x = low;
        const attack = low.combat!.item; // A bomb can follow it, but that's another attack.
        for (let i = 0; i < 20 && !x.result && x.combat?.item === attack; i++) x = apply(x, x.decision!.p === me ? think(viewFor(x, me), b, 5 + i).move : x.decision!.kind === 'choose' ? legalMoves(x, x.decision!.p)[0]! : { t: 'pass' }).state;
        expect(x.result?.winner ?? me, `${b} died to a stoppable attack`).toBe(me);
      }
      tested += 1;
    }
    expect(tested).toBeGreaterThan(80);
  });
});

describe('habits', () => {
  it('notices someone who blocks everything, and trusts it slowly', () => {
    const block = { faced: 6, stopped: 6, answered: 0 };
    const open = { faced: 6, stopped: 0, answered: 0 };
    expect(thrift(NO_HABITS, 1)).toBe(1);
    expect(thrift(block, 1)).toBeLessThan(thrift(open, 1));
    expect(Math.abs(1 - thrift(block, 0.4))).toBeLessThan(Math.abs(1 - thrift(block, 1)));
    expect(thrift(block, 0)).toBe(1);
  });
  it('counts only attacks against you', () => {
    const t = new Table([A, D], { hand: ['hilt-bash', 'whetstone'], blade: false }, { hand: ['clotting-guard'] }).play('hilt-bash').block('clotting-guard').resolve();
    expect(watch(t.log, 1)).toEqual({ faced: 1, stopped: 1, answered: 0 });
    expect(watch(t.log, 0).faced).toBe(0);
  });
});

describe('duels end', () => {
  it("Arielle doesn't Refuel for nothing while Anchor is free", () => {
    let s = newDuel({ seed: 9003, format: 'memento', heroes: [A, D], first: 1 }).state;
    for (let k = 0; !s.result && k < 600; k++) s = apply(s, think(viewFor(s, s.decision!.p), 'spike', 93 + k * 977).move).state;
    expect(s.result).not.toBeNull();
  }, 20000);
});

describe("Johnny's plans", () => {
  it('has one for every hero that can be played', () => {
    for (const h of [A, D, 'anne-kerr', 'art-tillery', 'paul-ariety', 'brie-auche', 'cass-cade']) expect(planFor(h)?.name).toBeTruthy();
    for (const p of PLANS) expect(DATA.heroes.some((h) => h.id === p.hero)).toBe(true);
  });
  it('knows On the Hook landed when Full Draw hits a tethered fighter after a cheap Chain Link', () => {
    const plan = planFor('anne-kerr')!;
    const run = (tether: boolean) => {
      const t = new Table(['anne-kerr', D], { hand: ['sleeve-blade', 'sidestep', 'full-draw', 'hidden-blade', 'tatami-screen', 'gust-strike'], memory: ['door-kick', 'long-sweep', 'iron-fan'], tether, deck: ['gust-strike'] }, { deck: ['hunger'] });
      t.play('sleeve-blade', 'hand', { pitch: ['sidestep'] }).resolve().chainLink().play('full-draw');
      let landed = false;
      while (t.s.combat && !t.s.result) {
        const before = t.s;
        t.do({ t: 'pass' });
        landed ||= plan.landed(before, { t: 'pass' }, t.s, 0);
      }
      return landed;
    };
    expect([run(true), run(false)]).toEqual([true, false]);
  });
  it('knows Firestorm landed when a second bomb goes off in one turn', () => {
    const plan = planFor('art-tillery')!;
    const run = (...ids: string[]) => {
      const t = new Table(['art-tillery', D], { memory: ['updraft', 'updraft', 'updraft'], bombs: ids.map((id) => ({ id })), deck: ['flare-strike'] }, { wall: ['fade-out'], deck: ['hunger'] });
      let landed = false;
      const step = (go: () => void) => { const before = t.s; go(); landed ||= plan.landed(before, { t: 'pass' }, t.s, 0); };
      step(() => t.super('firestorm'));
      while (t.s.decision!.kind !== 'main') step(() => (t.s.decision!.kind === 'choose' ? t.choose(ids[0]!) : t.pass()));
      return landed;
    };
    expect([run('firecracker', 'pinwheel'), run('firecracker')]).toEqual([true, false]);
  });
  it('sends bombs home, and sets its own to plant', () => {
    for (const b of BOTS) {
      const t = new Table([D, 'art-tillery'], { hand: ['spark-strike', 'clotting-guard', 'flash-step'], deck: ['hunger'] }, { wall: ['updraft'], bombs: [{ id: 'powder-keg' }], deck: ['flare-strike'] }).play('spark-strike').resolve();
      t.do(think(viewFor(t.s, 0), b, 4).move);
      expect(t.s.bombs[0]!.wall, b).toBe(1);
    }
  });
  it('knows Zero Distance landed when a Grab lands on a magnetized fighter', () => {
    const plan = planFor('paul-ariety')!;
    const run = (magnet: boolean) => {
      const t = new Table(['paul-ariety', D], { hand: ['coil-slam', 'charge-cycle', 'faraday-guard'], magnet, deck: ['shock-strike'] }, { deck: ['hunger'] }).play('coil-slam');
      let landed = false;
      while (t.s.decision!.kind === 'respond') {
        const before = t.s;
        t.pass();
        landed ||= plan.landed(before, { t: 'pass' }, t.s, 0);
      }
      return landed;
    };
    expect([run(true), run(false)]).toEqual([true, false]);
  });
  it('counters a deadly Grab, and grabs for the win', () => {
    for (const b of BOTS) {
      const them = new Table(['paul-ariety', D], { hand: ['magnetar-drop', 'coil-slam', 'charge-cycle', 'faraday-guard'], magnet: true, memory: ['tidewall'], deck: ['shock-strike'] }, { hand: ['flash-step', 'clotting-guard', 'fade-out'], mettle: 10, deck: ['hunger'] }).play('magnetar-drop').pass();
      expect(them.do(think(viewFor(them.s, 1), b, 4).move).s.stack.at(-1)?.src, b).toBe('flash-step');
      const us = new Table(['paul-ariety', D], { hand: ['coil-slam', 'charge-cycle', 'faraday-guard'], magnet: true, deck: ['shock-strike'] }, { hand: ['clotting-guard'], mettle: 9, deck: ['hunger'] });
      for (let i = 0; i < 8 && !us.s.result && us.s.turn === 3; i++) us.do(us.who === 0 ? think(viewFor(us.s, 0), b, i).move : { t: 'pass' });
      expect(us.s.result?.winner, b).toBe(0);
    }
  });
  it('knows Full Oven landed on the third minion attack of a turn', () => {
    const plan = planFor('brie-auche')!;
    const loaf = (id: string) => ({ id, minion: true as const });
    const run = (...ids: string[]) => {
      const t = new Table(['brie-auche', D], { wall: ids.map(loaf), deck: ['sift', 'sift', 'sift', 'sift'] }, { deck: ['hunger'] });
      let landed = false;
      for (const id of ids) {
        const before = t.s;
        t.minion(id);
        landed ||= plan.landed(before, { t: 'pass' }, t.s, 0);
        t.resolve();
      }
      return landed;
    };
    expect([run('mother-dough', 'rye-roll', 'twist-roll'), run('mother-dough', 'rye-roll')]).toEqual([true, false]);
  });
  it('Rises when it can, and attacks with a minion that is standing', () => {
    for (const b of BOTS) {
      const rise = new Table(['brie-auche', D], { grave: ['mother-dough'], memory: ['sift'], deck: ['sift', 'sift'] }, { deck: ['hunger'] });
      expect(think(viewFor(rise.s, 0), b, 4).move, b).toMatchObject({ t: 'ability', id: 'rise' });
      const swing = new Table(['brie-auche', D], { wall: [{ id: 'mother-dough', minion: true }], deck: ['sift', 'sift'] }, { deck: ['hunger'] });
      expect(think(viewFor(swing.s, 0), b, 4).move, b).toMatchObject({ t: 'minion' });
    }
  });
  it('takes the win over a minion', () => {
    for (const b of BOTS) {
      const t = new Table([D, 'brie-auche'], { hand: ['spark-strike', 'clotting-guard', 'flash-step'], deck: ['hunger'] }, { mettle: 4, wall: [{ id: 'mother-dough', minion: true }], deck: ['sift'] });
      for (let i = 0; i < 8 && !t.s.result && t.s.turn === 3; i++) t.do(t.who === 0 ? think(viewFor(t.s, 0), b, i).move : { t: 'pass' });
      expect(t.s.result?.winner, b).toBe(0);
    }
  });
  it('knows The Cascade landed on the third wall card, but only with a Static on', () => {
    const plan = planFor('cass-cade')!;
    const run = (memory: string[], ...wall: string[]) => {
      const t = new Table(['cass-cade', D], { wall, memory, hand: ['feedback', 'feedback', 'feedback', 'feedback'], deck: ['feedback', 'feedback', 'feedback'] }, { deck: ['hunger'], mettle: 40 });
      let landed = false;
      for (const id of wall) {
        const before = t.s;
        t.play(id, 'wall');
        landed ||= plan.landed(before, { t: 'pass' }, t.s, 0);
        t.resolve();
      }
      return landed;
    };
    const orbs = ['ion-probe', 'charged-orb', 'tesla-barrage'];
    expect([run(['heavy-payload'], ...orbs), run(['feedback'], ...orbs), run(['heavy-payload'], 'ion-probe', 'charged-orb')]).toEqual([true, false, false]);
  });
  it('opens with an orb from the wall, not the same one from hand', () => {
    for (const b of BOTS) {
      const t = new Table(['cass-cade', D], { wall: ['charged-orb'], hand: ['charged-orb', 'feedback', 'feedback'], deck: ['feedback', 'null-bolt'] }, { deck: ['hunger'] });
      for (let i = 0; i < 6 && !t.s.combat; i++) t.do(think(viewFor(t.s, 0), b, i).move);
      expect(t.s.combat, b).toMatchObject({ src: 'charged-orb', from: 'wall' });
    }
  });
  it('Parries a deadly attack it has no other answer to', () => {
    for (const b of BOTS) {
      const t = new Table([D, 'cass-cade'], { hand: ['fade-strike', 'hunger', 'hunger'], deck: ['hunger'] }, { mettle: 3, memory: ['afterimage', 'feedback', 'feedback', 'feedback', 'feedback'], deck: ['feedback'] }).play('fade-strike');
      for (let i = 0; i < 6 && !t.s.result && t.s.stack.length; i++) t.do(t.who === 1 ? think(viewFor(t.s, 1), b, i).move : { t: 'pass' });
      expect(t.s.result, b).toBeNull();
      expect(t.ids(1, 'grave'), b).toContain('afterimage');
    }
  });
  it('knows Blood Rage landed when a sword hits at 4 Blood', () => {
    const plan = planFor(D)!;
    const t = new Table([D, A], { hand: ['low-slash', 'hunger'], memory: ['fade-out', 'fade-out', 'fade-out', 'scorch-cut'], deck: ['spark-strike'] }, { deck: ['swoop'] }).play('low-slash');
    let landed = false;
    while (t.s.combat) {
      const before = t.s;
      const m = legalMoves(t.s, t.who).find((x) => x.t === 'pass' || (x.t === 'block' && !x.uids.length))!;
      t.do(m);
      landed ||= plan.landed(before, m, t.s, 0);
    }
    expect(landed).toBe(true);
    expect(cardData('low-slash').recovery).toBeGreaterThan(0);
  });
});
