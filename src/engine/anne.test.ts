import { describe, expect, it } from 'vitest';
import { CARDS } from '../cards/effects';
import { cardData, heroData } from '../cards/library';
import { blockLimit, currentAtk } from './combat';
import { chainLinkPrice, legalMoves } from './legal';
import { newDuel } from './engine';
import { opsOf, abilityDef } from './heroes';
import type { Side } from './position';
import { Table } from './testkit';
import type { DuelConfig } from './types';
import { viewFor } from './view';

const N = 'anne-kerr';
const D = 'drew-blood';
const A = 'arielle-salt';
const air = ['tatami-screen', 'sidestep', 'hidden-blade'];
const deckN = ['gust-strike', 'current-palm', 'door-kick', 'long-sweep'];
const deckD = ['spark-strike', 'fade-strike', 'rushing-fang', 'phantom-clone'];

const anne = (me: Side, foe: Side = {}, c?: Partial<DuelConfig>) =>
  new Table([N, D], { deck: deckN, ...me }, { deck: deckD, ...foe }, c);
/** Drew attacks, Anne defends. */
const under = (attack: string, me: Side, foe: Side = {}) =>
  new Table([D, N], { hand: [attack, 'clotting-guard', 'flash-step', 'fade-out', 'nightfall-guard'], deck: deckD, ...foe }, { deck: deckN, ...me });

describe("Anne's cards", () => {
  it('each keyword is built on exactly the cards that print it', () => {
    for (const [id, def] of Object.entries(CARDS)) {
      const c = cardData(id);
      // "It has Undertow" and "gets Undertow" are about other attacks.
      const has = (w: string) => c.kind !== 'instant' && c.text.some((t) => new RegExp(`(?:^|\\. )${w}\\.`).test(t));
      expect(Boolean(def.poke), id).toBe(has('Poke'));
      expect(Boolean(def.skim), id).toBe(has('Skim'));
      expect(Boolean(def.undertow), id).toBe(has('Undertow'));
      expect(def.goesTo === 'wall', id).toBe(has('Tatami'));
      expect(Boolean(def.onHit?.some((o) => o.op === 'either')), id).toBe(has('Claw'));
    }
  });
  it('Gust Strike grows only when 2 or more cards block it', () => {
    const hand = ['clotting-guard', 'flash-step'];
    expect(currentAtk(anne({ hand: ['gust-strike', ...air] }, { hand }).play('gust-strike').block('clotting-guard').s)).toBe(6);
    expect(currentAtk(anne({ hand: ['gust-strike', ...air] }, { hand }).play('gust-strike').block(...hand).s)).toBe(8);
  });
  it('Ripple Strike may trade a hand card for a Memory card, even one just pitched', () => {
    const t = anne({ hand: ['ripple-strike', 'wash-out', 'pull-taut', 'door-kick'] }).play('ripple-strike', 'hand', { pitch: ['wash-out', 'pull-taut'] });
    t.choose('door-kick').choose('wash-out');
    expect(t.ids(0, 'hand')).toEqual(['wash-out']);
    expect(t.ids(0, 'memory').sort()).toEqual(['door-kick', 'pull-taut']);
    expect(t.resolve().P(1).mettle).toBe(13);
    const no = anne({ hand: ['ripple-strike', 'wash-out', 'pull-taut', 'door-kick'] }).play('ripple-strike').choose();
    expect(no.ids(0, 'hand')).toHaveLength(1);
    expect(no.s.decision?.kind).toBe('respond');
  });
  it('Current Palm draws on hit', () => {
    expect(anne({ hand: ['current-palm', 'pull-taut', 'wash-out'] }).play('current-palm').resolve().ids(0, 'hand')).toEqual(['gust-strike']);
  });
  it('Sleeve Blade sets up the next attack on hit, and Poke stops a Chain Link after a full block', () => {
    const me = { hand: ['sleeve-blade', 'sidestep'], memory: ['door-kick', 'door-kick', 'door-kick'] };
    const t = anne(me).play('sleeve-blade').resolve();
    expect(t.P(0).turn.next.atk).toBe(2);
    expect(t.whyChain()).toBeNull();
    const u = anne(me, { hand: ['clotting-guard', 'flash-step'] }).play('sleeve-blade').block('clotting-guard', 'flash-step').resolve();
    expect([u.P(0).turn.next.atk, u.whyChain()]).toEqual([0, 'chain']);
  });
  it('Ankle Cutter gets Guard Crush 2 only while they are tethered', () => {
    const me = { hand: ['ankle-cutter', 'pull-taut', 'wash-out'] };
    const foe = { hand: deckD };
    expect(blockLimit(anne(me, foe).play('ankle-cutter').s)).toBe(Infinity);
    expect(blockLimit(anne({ ...me, tether: true }, foe).play('ankle-cutter').s)).toBe(2);
  });
  it('Long Sweep gives the next attack Guard Crush 1 on hit', () => {
    const t = anne({ hand: ['long-sweep', 'pull-taut', 'wash-out', 'door-kick', ...air], memory: ['gust-strike', 'gust-strike', 'gust-strike'] }, { hand: ['clotting-guard', 'flash-step'] });
    t.play('long-sweep').block().resolve().chainLink().play('door-kick');
    expect(t.s.decision).toMatchObject({ kind: 'block', limit: 1 });
    expect(t.P(0).turn.next.guardCrush).toBe(0);
  });
  it("Door Kick can't be countered, but Thorn Catch still deals its damage", () => {
    const t = new Table([N, N], { hand: ['door-kick', ...air], deck: deckN }, { hand: ['thorn-catch', 'pull-taut'], memory: ['long-sweep', 'long-sweep'], tether: true, deck: deckN });
    t.play('door-kick').block().pass().play('thorn-catch').resolve();
    expect(t.count('counter')).toBe(0);
    expect([t.P(0).mettle, t.P(1).mettle]).toEqual([15, 11]);
  });
  it('Full Draw hits for 13 on a tether, and its ◆ tethers from Memory', () => {
    const t = anne({ hand: ['full-draw', ...air] }).play('full-draw');
    expect(currentAtk(t.s)).toBe(8);
    const u = anne({ hand: ['full-draw', 'pull-taut', ...air], memory: ['full-draw'] }).memory('full-draw', ['pull-taut']);
    expect(u.P(0).tether).toBe(true);
    expect(u.ids(0, 'grave')).toEqual(['full-draw']);
    expect(currentAtk(u.play('full-draw').s)).toBe(13);
    expect(anne({ hand: ['pull-taut'], memory: ['full-draw'], tether: true }).why('full-draw', 'memory')).toBe('useless');
  });
  it('Iron Fan: Skim makes a Chain Link into it cost 1 less, and then it has to come next', () => {
    const me = { hand: ['sleeve-blade', 'sidestep', 'iron-fan', 'hidden-blade', 'pull-taut', 'gust-strike', 'tatami-screen'], memory: ['door-kick', 'long-sweep'] };
    const t = anne(me).play('sleeve-blade', 'hand', { pitch: ['sidestep'] }).resolve();
    const fan = t.uid(0, 'hand', 'iron-fan');
    expect([chainLinkPrice(t.s, 0), chainLinkPrice(t.s, 0, fan)]).toEqual([3, 2]);
    expect(legalMoves(t.s, 0).filter((m) => m.t === 'chainLink')).toHaveLength(2);
    expect(() => t.chainLink('gust-strike')).toThrow(/Skim/);
    t.chainLink('iron-fan');
    expect(t.why('gust-strike')).toBe('skim');
    t.play('iron-fan').resolve();
    expect(t.P(0).turn.into).toBeNull();
  });
  it("Iron Fan's Skim is only offered if you could still pay for it", () => {
    const t = anne({ hand: ['sleeve-blade', 'sidestep', 'iron-fan', 'hidden-blade'], memory: ['door-kick', 'long-sweep'] }).play('sleeve-blade', 'hand', { pitch: ['sidestep'] }).resolve();
    expect(legalMoves(t.s, 0).filter((m) => m.t === 'chainLink')).toHaveLength(1);
  });
  it('Undertow feeds your Memory on hit, and theirs when fully blocked', () => {
    const me = { hand: ['iron-fan', 'sidestep', 'pull-taut'] };
    const t = anne(me).play('iron-fan').resolve();
    expect([t.ids(0, 'memory').includes('gust-strike'), t.ids(1, 'memory')]).toEqual([true, []]);
    const u = anne(me, { hand: ['clotting-guard', 'flash-step', 'fade-out'] }).play('iron-fan').block('clotting-guard', 'flash-step', 'fade-out').resolve();
    expect([u.ids(0, 'memory').includes('gust-strike'), u.ids(1, 'memory')]).toEqual([false, ['spark-strike']]);
  });
  it('Tether Hook tethers on hit', () => {
    expect(anne({ hand: ['tether-hook', 'pull-taut', 'wash-out'] }).play('tether-hook').resolve().P(0).tether).toBe(true);
  });
  it("Claw Hook shuts off Defence Reactions, and its Claw picks a tether or an Undertow", () => {
    const foe = { hand: ['clotting-guard', 'fade-out', 'flash-step'], memory: ['crimson-cleave'] };
    const t = anne({ hand: ['claw-hook', 'pull-taut', 'wash-out'] }, foe).play('claw-hook').block('fade-out').pass();
    expect([t.why('clotting-guard'), t.why('crimson-cleave', 'memory')]).toEqual(['noDefence', 'noDefence']);
    t.pass();
    const v = viewFor(t.s, 1);
    expect(v.decision?.kind === 'choose' && v.decision.options).toEqual(['?', '?']);
    expect(t.choose('0').P(0).tether).toBe(true);
    const u = anne({ hand: ['claw-hook', 'pull-taut', 'wash-out'] }).play('claw-hook').resolve().choose('1');
    expect([u.P(0).tether, u.P(0).turn.next.undertow]).toEqual([false, true]);
  });
  it('Tatami Flip discounts a Chain Link on hit, then waits in the wall and can block once', () => {
    const t = anne({ hand: ['tatami-flip', 'sidestep', 'hidden-blade'] }, { hand: ['spark-strike', ...['clotting-guard', 'flash-step']] }).play('tatami-flip').block().resolve();
    expect(chainLinkPrice(t.s, 0)).toBe(2);
    expect(t.P(0).wall).toMatchObject([{ faceUp: true, guard: true }]);
    t.nextTurn().play('spark-strike').block('tatami-flip');
    expect(t.s.combat!.blockers).toMatchObject([{ from: 'wall' }]);
    t.resolve();
    expect(t.ids(0, 'grave')).toContain('tatami-flip');
    expect(t.ids(0, 'wall')).toEqual([]);
  });
  it('a Tatami card goes to the graveyard when the wall is full, and can be played again from the wall', () => {
    const t = anne({ hand: ['tatami-flip', 'sidestep', 'hidden-blade'], wall: deckN.slice(0, 3) }).play('tatami-flip').resolve();
    expect(t.ids(0, 'grave')).toEqual(['tatami-flip']);
    const u = anne({ hand: ['sidestep', 'hidden-blade'], wall: [{ id: 'tatami-flip', faceUp: true, guard: true }] }).play('tatami-flip', 'wall');
    expect(u.last('declare').sprung).toBe(true);
  });
  it('an empty hand can still block with a Tatami card', () => {
    const t = under('fade-strike', { wall: [{ id: 'tatami-screen', faceUp: true, guard: true }, 'door-kick'] }).play('fade-strike');
    expect(t.s.decision).toMatchObject({ kind: 'block', p: 1, limit: 1 });
    expect(() => t.block('door-kick')).toThrow();
    expect(t.block('tatami-screen').resolve().P(1).mettle).toBe(18 - (cardData('fade-strike').atk! - 4));
  });
  it('Thorn Catch counters an attack from hand, gives blockers back, and deals 3 on a tether', () => {
    const me = { hand: ['thorn-catch', 'pull-taut', 'sidestep'], memory: ['long-sweep', 'long-sweep'], wall: [{ id: 'tatami-screen', faceUp: true, guard: true as const }] };
    const t = under('fade-strike', { ...me, tether: true }).play('fade-strike').block('sidestep', 'tatami-screen').pass().play('thorn-catch').resolve();
    expect([t.P(0).mettle, t.P(1).mettle]).toEqual([17, 18]);
    expect(t.ids(1, 'hand')).toEqual(['sidestep']);
    expect(t.P(1).wall).toMatchObject([{ faceUp: true, guard: true }]);
    expect([t.whyChain(0), t.s.decision?.kind]).toEqual(['chain', 'main']);
    expect(under('fade-strike', me).play('fade-strike').block().pass().play('thorn-catch').resolve().P(0).mettle).toBe(20);
  });
  it('Thorn Catch does not counter an attack from the wall', () => {
    const t = under('hunger', { hand: ['thorn-catch', 'pull-taut'], memory: ['long-sweep', 'long-sweep'], tether: true }, { wall: ['fade-strike'] }).play('fade-strike', 'wall').block().pass().play('thorn-catch').resolve();
    expect([t.count('counter'), t.P(0).mettle, t.P(1).mettle]).toEqual([0, 17, 18 - cardData('fade-strike').atk!]);
  });
  it('Thorn Catch counters a super attack', () => {
    const t = new Table([A, N], { memory: ['swoop', 'flyby', 'swoop'], wall: ['flyby'], deck: ['flyby'] }, { hand: ['thorn-catch', 'pull-taut'], memory: ['long-sweep', 'long-sweep'], deck: deckN });
    t.super('cyclone-cut', ['flyby']).block().pass().play('thorn-catch').resolve();
    expect([t.count('counter'), t.P(1).mettle]).toEqual([1, 18]);
  });
  it('Tatami Screen adds its DEF now, then stays to block later', () => {
    const t = under('fade-strike', { hand: ['tatami-screen', 'sidestep'] }).play('fade-strike').block().pass().play('tatami-screen').resolve();
    expect(t.P(1).mettle).toBe(18 - (cardData('fade-strike').atk! - 4));
    expect(t.P(1).wall).toMatchObject([{ guard: true }]);
  });
  it('Sidestep draws on a Perfect Guard', () => {
    const t = under('fade-strike', { hand: ['sidestep', 'hidden-blade', 'tether-hook'] }).play('fade-strike').block('tether-hook').pass().play('sidestep').resolve();
    expect(t.count('perfectGuard')).toBe(1);
    expect(t.ids(1, 'hand')).toEqual(['gust-strike']);
  });
  it('Hidden Blade deals 2 only from the wall', () => {
    const wall = under('fade-strike', { hand: ['sidestep'], wall: ['hidden-blade'] }).play('fade-strike').block().pass().play('hidden-blade', 'wall').resolve();
    expect(wall.P(0).mettle).toBe(18);
    const hand = under('fade-strike', { hand: ['sidestep', 'hidden-blade'] }).play('fade-strike').block().pass().play('hidden-blade').resolve();
    expect(hand.P(0).mettle).toBe(20);
  });
  it('Point Blank gives the next attack +2 and Undertow, and Pull Taut rewards it', () => {
    const t = anne({ hand: ['point-blank', 'gust-strike', ...air, 'pull-taut', 'wash-out'] }).play('point-blank').play('gust-strike');
    expect([currentAtk(t.s), t.s.combat!.undertow]).toEqual([8, true]);
    t.play('pull-taut', 'hand', { pitch: ['wash-out'] }).pass().pass();
    expect(t.last('resolve').atk).toBe(11);
    const u = anne({ hand: ['gust-strike', ...air, 'pull-taut', 'wash-out'] }).play('gust-strike').play('pull-taut', 'hand', { pitch: ['wash-out'] }).pass().pass();
    expect(u.last('resolve').atk).toBe(7);
  });
  it('Wash Out counters an Action and swaps up to 2', () => {
    const t = new Table([A, N], { hand: ['swoop'], blade: false, deck: ['flyby'] }, { hand: ['wash-out', 'pull-taut', 'door-kick'], memory: ['full-draw'], deck: deckN });
    t.ability('refuel').pass().play('wash-out').resolve();
    expect(t.count('counter')).toBe(1);
    t.choose('door-kick').choose('full-draw');
    expect(t.ids(1, 'hand')).toEqual(['full-draw']);
    expect(t.ids(0, 'wall')).toEqual([]);
  });
});

describe("Anne's abilities", () => {
  it('Hook Throw pitches one Air or Water card, once a turn', () => {
    const t = anne({ hand: ['pull-taut', 'sidestep', 'tether-hook'] }).ability('hook-throw', [], 'sidestep');
    expect([t.P(0).tether, t.ids(0, 'memory')]).toEqual([true, ['sidestep']]);
    expect(t.whyAbility('hook-throw')).toBe('used');
    expect(anne({ hand: [] }).whyAbility('hook-throw')).toBe('pitch');
    expect(() => anne({ hand: ['sidestep'] }).ability('hook-throw')).toThrow();
  });
  it('a tether makes Chain Links cost 1 less for both players, until your next turn', () => {
    const t = anne({ hand: ['sidestep'] }).ability('hook-throw', [], 'sidestep');
    expect([chainLinkPrice(t.s, 0), chainLinkPrice(t.s, 1)]).toEqual([2, 2]);
    t.nextTurn();
    expect(chainLinkPrice(t.s, 1)).toBe(2);
    t.nextTurn();
    expect([t.P(0).tether, chainLinkPrice(t.s, 1)]).toEqual([false, 3]);
  });
  it('discounts add up, but a mirror tether counts once and the price stops at 1', () => {
    const t = new Table([N, N], { hand: ['tatami-flip', 'sidestep', 'hidden-blade', 'iron-fan'], tether: true, deck: deckN }, { tether: true, deck: deckN });
    expect(chainLinkPrice(t.s, 0)).toBe(2);
    t.play('tatami-flip', 'hand', { pitch: ['sidestep', 'hidden-blade'] }).resolve();
    expect([chainLinkPrice(t.s, 0), chainLinkPrice(t.s, 0, t.uid(0, 'hand', 'iron-fan'))]).toEqual([1, 1]);
    t.chainLink();
    expect(t.P(0).turn.cheapLink).toBe(true);
  });
  it('Sanzu Crossing answers the stack on either turn and hits 3 times', () => {
    const memory = ['door-kick', 'long-sweep', 'gust-strike'];
    expect(anne({ memory }).whyAbility('sanzu-crossing')).toBe('timing');
    const t = under('fade-strike', { memory }).play('fade-strike').pass().super('sanzu-crossing').resolve();
    expect(t.log.filter((e) => e.e === 'damage' && e.src === 'sanzu-crossing').map((e) => e.e === 'damage' && e.n)).toEqual([1, 1, 1]);
    expect(t.P(0).mettle).toBe(17);
  });
  it('the full version hits harder, and has Hand Cannon', () => {
    const s = newDuel({ seed: 1, format: 'nostalgia', heroes: [N, D] }).state;
    const total = opsOf(s, abilityDef('sanzu-crossing')).reduce((n, o) => n + (o.op === 'damage' ? o.n : 0), 0);
    expect(total).toBe(6);
    expect(heroData(N).nostalgia.rules.some((r) => r.includes('deal 2 damage to the opposing fighter 3 times'))).toBe(true);
    const memory = ['door-kick', 'long-sweep', 'gust-strike'];
    const t = anne({ memory }, {}, { format: 'nostalgia' }).super('hand-cannon');
    expect(t.P(1).mettle).toBe(heroData(D).nostalgia.mettle - 3);
    expect(anne({ memory }).whyAbility('hand-cannon')).toBe('notYours');
    expect(anne({ memory }, {}, { format: 'instinct' }).whyAbility('hand-cannon')).toBe('notYours');
  });
});

describe("Anne's arenas", () => {
  const inArena = (t: Table, id: string) => { t.s = { ...t.s, arenaOn: true, arena: [id] }; return t; };
  it('Sanzu Riverbank draws for whoever counters an attack', () => {
    const t = inArena(under('fade-strike', { hand: ['thorn-catch', 'pull-taut'], memory: ['long-sweep', 'long-sweep'] }), 'sanzu-riverbank');
    expect(t.play('fade-strike').block().pass().play('thorn-catch').resolve().ids(1, 'hand')).toEqual(['gust-strike']);
  });
  it('Tatami Room makes room for 1 more wall card', () => {
    const t = inArena(anne({ hand: ['tatami-flip', 'sidestep', 'hidden-blade'], wall: deckN.slice(0, 3) }), 'tatami-room');
    expect(t.play('tatami-flip').resolve().P(0).wall).toHaveLength(4);
  });
});
