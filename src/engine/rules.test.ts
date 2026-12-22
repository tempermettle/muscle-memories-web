import { describe, expect, it } from 'vitest';
import { cardData, heroData } from '../cards/library';
import { currentAtk } from './combat';
import { pitchOptions, price } from './cost';
import { apply, IllegalMove, newDuel } from './engine';
import { legalMoves } from './legal';
import { Table } from './testkit';
import type { State } from './types';

const A = 'arielle-salt';
const D = 'drew-blood';
const deckA = ['swoop', 'flyby', 'plunge', 'freefall', 'gale-strike', 'hilt-bash'];
const deckD = ['spark-strike', 'fade-strike', 'rushing-fang', 'phantom-clone', 'low-slash', 'scorch-cut'];
const four = ['hunger', 'fade-out', 'low-slash', 'scorch-cut'];

describe('setup and turns', () => {
  it('deals each hero their Memento numbers from the data', () => {
    const s = newDuel({ seed: 1, format: 'memento', heroes: [A, D] }).state;
    for (const p of [0, 1] as const) {
      const h = heroData(s.players[p].hero).memento;
      expect([s.players[p].mettle, s.players[p].hand.length, s.players[p].wallSize]).toEqual([h.mettle, h.grasp, h.wall]);
      expect(s.players[p].deck.length).toBe(20 - h.grasp);
      expect([s.players[p].memory.length, s.players[p].wall.length]).toEqual([0, 0]);
    }
  });
  it('gives the same duel for the same seed', () => {
    const a = newDuel({ seed: 5, format: 'memento', heroes: [A, D] });
    expect(newDuel({ seed: 5, format: 'memento', heroes: [A, D] })).toEqual(a);
    expect(newDuel({ seed: 6, format: 'memento', heroes: [A, D] }).state.players[0].hand).not.toEqual(a.state.players[0].hand);
  });
  it('after the first turn both players draw up; later only the active player does', () => {
    let s: State = newDuel({ seed: 3, format: 'memento', heroes: [A, D], first: 0 }).state;
    s = { ...s, players: [s.players[0], { ...s.players[1], grave: [...s.players[1].grave, s.players[1].hand[0]!], hand: s.players[1].hand.slice(1) }] };
    const end = () => {
      while (s.decision?.kind !== 'main') s = apply(s, { t: 'pass' }).state;
      s = apply(s, { t: 'endTurn' }).state;
      while ((s.decision?.kind as string) !== 'main') s = apply(s, s.decision!.kind === 'endSet' ? { t: 'set', uid: null } : { t: 'pass' }).state;
    };
    end();
    expect(s.players[1].hand.length).toBe(6);
    s = { ...s, players: [{ ...s.players[0], grave: [s.players[0].hand[0]!], hand: s.players[0].hand.slice(1) }, s.players[1]] };
    end();
    expect(s.players[0].hand.length).toBe(5);
  });
  it('sets one card face down in the End step, then draws up', () => {
    const t = new Table([A, D], { hand: ['swoop'], deck: deckA }, { deck: deckD }).endTurn();
    t.do({ t: 'set', uid: t.uid(0, 'hand', 'swoop') });
    expect(t.P(0).wall).toMatchObject([{ faceUp: false }]);
    expect(t.P(0).hand.length).toBe(6);
  });
  it('skips the set when the wall is full', () => {
    const t = new Table([A, D], { hand: ['swoop'], wall: ['flyby', 'flyby', 'flyby', 'flyby'], deck: deckA }, { deck: deckD }).endTurn();
    expect(t.s.decision).toMatchObject({ kind: 'window', p: 0, at: 'start' });
  });
  it('gives the other player a window at the start and end of your turn', () => {
    const t = new Table([A, D], { deck: deckA }, { hand: ['hunger', 'fade-out'], deck: deckD });
    t.do({ t: 'endTurn' });
    expect(t.s.decision).toEqual({ kind: 'window', p: 1, at: 'end' });
    t.play('hunger');
    expect(t.s.decision).toEqual({ kind: 'window', p: 1, at: 'end' });
  });
});

describe('paying', () => {
  const air = heroData(A).elements;
  it('needs the right element, and says how many are missing', () => {
    const t = new Table([A, D], { hand: ['gale-strike', 'whetstone', 'tailspin'] });
    expect(t.why('gale-strike')).toBe('pitch');
  });
  it('lets a card with two elements pitch as either', () => {
    const t = new Table([A, D], { hand: ['hilt-bash', 'spiral-rend'], deck: deckA }).play('hilt-bash');
    expect(t.ids(0, 'memory')).toEqual(['spiral-rend']);
  });
  it('may return the cards just pitched as Recovery', () => {
    const t = new Table([A, D], { hand: ['flyby', 'tailspin', 'slip-wind'], deck: deckA }).play('flyby');
    expect(t.P(0).memory.length).toBe(1);
    expect(['tailspin', 'slip-wind']).toContain(t.ids(0, 'deck').at(-1));
  });
  it('refuses a payment that does not fit, and changes nothing', () => {
    const t = new Table([A, D], { hand: ['swoop', 'whetstone', 'tailspin'], deck: deckA });
    const before = JSON.stringify(t.s);
    expect(() => t.play('swoop', 'hand', { pitch: ['whetstone'] })).toThrow(IllegalMove);
    expect(JSON.stringify(t.s)).toBe(before);
  });
  it('charges off-identity icons with extra pips no discount can remove', () => {
    const p = price(cardData('scorch-cut'), air, 5);
    expect(p.pips).toEqual([{ el: 'any', fixed: false }, { el: 'any', fixed: true }]);
    expect(p.pay).toBe(1);
    expect(price(cardData('hunger'), air, 5).pay).toBe(1);
  });
  it('offers every hand that pays', () => {
    const t = new Table([A, D], { hand: ['gale-strike', 'tailspin', 'slip-wind', 'lift-off', 'whetstone'] });
    expect(pitchOptions(t.s, 0, price(cardData('gale-strike'), air, 0), t.uid(0, 'hand', 'gale-strike')).length).toBe(3);
  });
});

describe('combat and the stack', () => {
  it('two ordinary cards stop a 7 ATK attack', () => {
    const t = new Table([A, D], { hand: ['gale-strike', 'tailspin', 'slip-wind'], deck: deckA, blade: false }, { hand: ['scorch-cut', 'spark-strike'], deck: deckD });
    t.play('gale-strike').block('scorch-cut', 'spark-strike').resolve();
    expect([t.P(1).mettle, t.last('resolve').outcome]).toEqual([20, 'full']);
    expect(t.ids(1, 'grave')).toEqual(['scorch-cut', 'spark-strike']);
  });
  it('gives the attacker the first response, and resolves after two passes in a row', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin', 'thermal', 'slip-wind'], deck: deckA }, { hand: ['clotting-guard', 'flash-step'], deck: deckD });
    t.play('swoop', 'hand', { pitch: ['tailspin'] }).block();
    expect(t.who).toBe(0);
    t.pass().play('clotting-guard').play('thermal').pass();
    expect(t.s.decision).toMatchObject({ kind: 'respond', p: 0 });
    t.pass();
    expect(t.P(1).mettle).toBe(20 - (5 + 1 + 2 - 5));
  });
  it('keeps Attack Reactions for the attacker and Defence Reactions for the defender', () => {
    const t = new Table([A, A], { hand: ['swoop', 'slip-wind', 'tailspin', 'thermal'], deck: deckA }, { hand: ['tailspin', 'thermal', 'slip-wind'], deck: deckA });
    expect(t.why('thermal')).toBe('timing');
    t.play('swoop', 'hand', { pitch: ['slip-wind'] }).block();
    expect([t.why('tailspin'), t.why('thermal')]).toEqual(['role', null]);
    t.pass();
    expect([t.why('thermal'), t.why('slip-wind')]).toEqual(['role', 'target']);
  });
  it('needs 3 Memory for a Chain Link, and only after a connection', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], memory: ['flyby', 'flyby', 'flyby'], deck: deckA }, { deck: deckD });
    expect(t.whyChain()).toBe('stood');
    t.play('swoop').resolve().chainLink();
    expect([t.P(0).stood, t.P(0).memory.length, t.last('stand').reason]).toEqual([true, 1, 'chainLink']);
    const u = new Table([A, D], { hand: ['swoop', 'tailspin'], deck: deckA }, { deck: deckD }).play('swoop').resolve();
    expect(u.whyChain()).toBe('memory');
  });
  it('plays wall cards like hand cards, but never pitches or blocks with them', () => {
    const t = new Table([A, D], { hand: ['tailspin'], wall: ['swoop', 'slip-wind'], deck: deckA }, { deck: deckD }).play('swoop', 'wall');
    expect(t.last('declare').sprung).toBe(true);
    const u = new Table([A, D], { hand: ['swoop'], wall: ['tailspin'], deck: deckA }, { deck: deckD });
    expect(u.why('swoop')).toBe('pitch');
  });
  it('ends the duel at the first knockout', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], mettle: 1, deck: deckA }, { mettle: 5, deck: deckD }).play('swoop').resolve();
    expect(t.s.result).toEqual({ winner: 0, reason: 'knockout' });
    expect([t.s.decision, legalMoves(t.s, 0)]).toEqual([null, []]);
  });
});

describe('running out of cards', () => {
  it('Memento shuffles the graveyard back in', () => {
    const t = new Table([A, D], { hand: ['lift-off'], deck: [], grave: ['swoop', 'flyby'] }, { deck: deckD }).play('lift-off');
    expect([t.count('reshuffle'), t.P(0).hand.length, t.P(0).deck.length]).toEqual([1, 1, 1]);
  });
  it('Memento draws nothing when both are empty', () => {
    const t = new Table([A, D], { hand: ['lift-off'], deck: [] }, { deck: deckD }).play('lift-off');
    expect([t.P(0).hand.length, t.s.result]).toEqual([0, null]);
  });
  it('Instinct does the same as Memento', () => {
    const t = new Table([A, D], { hand: ['lift-off'], deck: [], grave: ['swoop', 'flyby'] }, { deck: deckD }, { format: 'instinct' }).play('lift-off');
    expect([t.count('reshuffle'), t.P(0).hand.length, t.s.result]).toEqual([1, 1, null]);
  });
  it('Nostalgia ends the duel on Mettle, and a tie is a draw', () => {
    const run = (mine: number, theirs: number) =>
      new Table([A, D], { hand: ['lift-off'], deck: [], mettle: mine }, { deck: deckD, mettle: theirs }, { format: 'nostalgia' }).play('lift-off').s.result;
    expect(run(10, 9)).toEqual({ winner: 0, reason: 'deckOut' });
    expect(run(9, 10)).toEqual({ winner: 1, reason: 'deckOut' });
    expect(run(9, 9)).toEqual({ winner: null, reason: 'deckOut' });
  });
  it('offers "Call it" after 8 turns with no change in Mettle', () => {
    const t = new Table([A, D], { deck: deckA, mettle: 12 }, { deck: deckD, mettle: 11 });
    t.s = { ...t.s, mettleAtTurn: [12, 11] };
    for (let i = 0; i < 7; i++) t.nextTurn();
    expect(legalMoves(t.s, t.who)).not.toContainEqual({ t: 'callIt' });
    t.nextTurn();
    expect(legalMoves(t.s, t.who)).toContainEqual({ t: 'callIt' });
    expect(t.do({ t: 'callIt' }).s.result).toEqual({ winner: 0, reason: 'calledIt' });
  });
});

describe('Drew Blood', () => {
  it('grows attacks with Recovery as Blood fills, counted live', () => {
    const atk = (n: number) => {
      const t = new Table([D, A], { hand: ['low-slash', 'hunger'], memory: Array<string>(n).fill('fade-out'), deck: deckD });
      return currentAtk(t.play('low-slash').s); // Pitches 1 and returns 1, so Blood stays at n.
    };
    expect([1, 2, 3, 4, 5].map(atk)).toEqual([5, 6, 7, 9, 9]);
  });
  it('gives nothing to attacks without Recovery', () => {
    const t = new Table([D, A], { hand: ['phantom-clone', 'hunger'], memory: ['fade-out', 'fade-out'], deck: deckD });
    expect(currentAtk(t.play('phantom-clone').s)).toBe(4);
  });
  it('Blood Rage costs 2 Mettle at the start of the turn, and can lose the duel', () => {
    const t = new Table([A, D], { deck: deckA }, { memory: four, deck: deckD, mettle: 10 }).nextTurn();
    expect(t.P(1).mettle).toBe(8);
    const u = new Table([A, D], { deck: deckA }, { memory: four, deck: deckD, mettle: 2 }).endTurn();
    expect(u.s.result).toEqual({ winner: 0, reason: 'knockout' });
  });
  it('Blood Rage locks every card without Recovery, even in defence', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], deck: deckA }, { hand: ['clotting-guard', 'flash-step'], memory: four, deck: deckD });
    t.play('swoop').block().pass();
    expect(t.why('clotting-guard')).toBe('bloodRage');
  });
  it('Blood Rage lets up to 2 Memory cards go at end of turn', () => {
    const t = new Table([D, A], { memory: four, deck: deckD }, { deck: deckA }).endTurn();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'memoryToDeck', min: 0, max: 2 });
    expect(t.choose('hunger', 'fade-out').ids(0, 'memory')).toEqual(['low-slash', 'scorch-cut']);
  });
  it('Shadowsteps after a card without Recovery, not after a sword', () => {
    const t = new Table([D, A], { hand: ['phantom-clone', 'hunger'], deck: deckD }, { deck: deckA }).play('phantom-clone').resolve().ability('shadowstep');
    expect([t.P(0).stood, t.ids(0, 'memory'), t.last('stand').reason]).toEqual([true, ['hunger', 'spark-strike'], 'shadowstep']);
    const u = new Table([D, A], { hand: ['low-slash', 'hunger'], deck: deckD }, { deck: deckA }).play('low-slash').resolve();
    expect(u.whyAbility('shadowstep')).toBe('blocked');
  });
  it('Remnant Edge needs Blood Rage, and counts Blood after its price', () => {
    const t = new Table([D, A], { memory: [...four, 'hunger', 'hunger', 'hunger'], deck: deckD }, { hand: ['swoop', 'swoop', 'swoop'], deck: deckA });
    t.super('remnant-edge');
    expect([currentAtk(t.s), t.s.decision]).toEqual([14, { kind: 'block', p: 1, limit: 2 }]);
    t.block().resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'keepOneMemory' });
    expect(t.choose('scorch-cut').ids(0, 'memory')).toEqual(['scorch-cut']);
    expect(new Table([D, A], { memory: four.slice(1) }).whyAbility('remnant-edge')).toBe('blocked');
  });
});

describe('Arielle Salt', () => {
  it('starts with her blades, worth +1, and loses them to a full block', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], wall: ['flyby'], deck: deckA }, { hand: ['scorch-cut', 'spark-strike'], deck: deckD }).play('swoop');
    expect(currentAtk(t.s)).toBe(6);
    t.block('scorch-cut', 'spark-strike').resolve();
    expect(t.P(0).blade).toBe(false);
    expect(t.ability('swap-blades', ['flyby']).P(0).blade).toBe(true);
    expect(t.ids(0, 'deck').at(-1)).toBe('flyby');
  });
  it('Anchors for 1 wall card, and not while standing', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], wall: ['flyby'], deck: deckA }, { deck: deckD });
    expect(t.whyAbility('anchor')).toBe('blocked');
    t.play('swoop').resolve().ability('anchor', ['flyby']);
    expect([t.P(0).stood, t.P(0).wall.length]).toEqual([true, 0]);
  });
  it('Refuels as an Action: sets up to 2 and brings the blades back', () => {
    const t = new Table([A, D], { hand: ['swoop', 'flyby', 'plunge'], blade: false, deck: deckA }, { deck: deckD }).ability('refuel').resolve().choose('swoop', 'plunge');
    expect([t.ids(0, 'wall'), t.P(0).blade, t.P(0).stood]).toEqual([['swoop', 'plunge'], true, false]);
  });
  it('Cyclone Cut gets +2 for each card Vented', () => {
    const t = new Table([A, D], { memory: ['swoop', 'swoop', 'swoop'], wall: ['flyby', 'plunge'], deck: deckA }, { deck: deckD }).super('cyclone-cut', ['flyby', 'plunge']);
    expect(currentAtk(t.s)).toBe(6 + 4 + 1);
    expect(t.resolve().P(1).mettle).toBe(9);
  });
  it('Gale Force makes Anchor free for the turn', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], memory: ['flyby', 'flyby', 'flyby'], blade: false, deck: deckA }, { deck: deckD });
    t.super('gale-force').play('swoop').resolve().ability('anchor');
    expect([t.P(0).blade, t.P(0).stood]).toEqual([true, true]);
  });
  it('has none of it in a lesson with her gear off', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], wall: ['flyby'], deck: deckA }, { deck: deckD }, { gearOff: [true, false] });
    expect(currentAtk(t.play('swoop').s)).toBe(5);
    expect(t.resolve().whyAbility('anchor')).toBe('notYours');
  });
});

describe('arena', () => {
  const on = (top: string, me: ConstructorParameters<typeof Table>[1], foe: ConstructorParameters<typeof Table>[2]) => {
    const t = new Table([A, D], me, foe, { arena: true });
    t.s = { ...t.s, arena: [top, ...t.s.arena.filter((a) => a !== top)] };
    return t;
  };
  it('Open Field gives the first attack of the turn +1', () => {
    expect(currentAtk(on('open-field', { hand: ['swoop', 'tailspin'] }, {}).play('swoop').s)).toBe(7);
  });
  it('Hollow Pass lets 2 cards block 9 or more ATK', () => {
    const t = on('hollow-pass', { hand: ['freefall', 'tailspin', 'slip-wind'] }, { hand: ['hunger', 'hunger', 'hunger'] }).play('freefall');
    expect(t.s.decision).toMatchObject({ limit: 2 });
  });
  it('Blood Moon Shrine discounts Chain Links at 4 or more Memory', () => {
    const t = on('blood-moon-shrine', { hand: ['swoop', 'tailspin'], memory: ['flyby', 'flyby', 'flyby'], deck: deckA }, { deck: deckD }).play('swoop').resolve().chainLink();
    expect(t.P(0).memory.length).toBe(2);
  });
  it('Rooftops draws for a player whose wall is empty', () => {
    const t = on('rooftops', { deck: deckA }, { deck: deckD, hand: [] }).nextTurn();
    expect(t.P(1).hand.length).toBe(1);
  });
  it('a guard break moves to the next arena, once a turn', () => {
    const t = on('open-field', { hand: ['swoop', 'tailspin'], deck: deckA }, { hand: ['hunger'], deck: deckD }).play('swoop').block('hunger');
    expect([t.count('guardBreak'), t.s.arena[0] !== 'open-field', t.s.arena.at(-1)]).toEqual([1, true, 'open-field']);
  });
});
