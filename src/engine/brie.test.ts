import { describe, expect, it } from 'vitest';
import { currentAtk, blockLimit } from './combat';
import { legalMoves } from './legal';
import type { Side } from './position';
import { Table } from './testkit';
import type { DuelConfig } from './types';

const B = 'brie-auche';
const D = 'drew-blood';
const deck = ['sift', 'yeast', 'knead', 'preheat', 'hard-crust', 'sift'];
const foe: Side = { hand: ['heavy-slash', 'hunger'], deck: ['hunger', 'hunger', 'hunger'] };
const up = (id: string, crumbs = 0) => ({ id, minion: true as const, crumbs });
const down = (id: string, crumbs = 0) => ({ id, minion: true as const, rested: true as const, crumbs });
const table = (me: Side, them: Side = {}, cfg: Partial<DuelConfig> = {}) => new Table([B, D], { deck, ...me }, { ...foe, ...them }, cfg);
/** Brie defends instead. */
const facing = (them: Side, me: Side) => new Table([D, B], { deck: foe.deck, ...them }, { deck, ...me });

describe('minions', () => {
  it('playing one is an Action: it enters rested, face up, and stands on your next turn', () => {
    const t = table({ hand: ['twist-roll', 'preheat'] }).play('twist-roll');
    expect(t.s.stack[0]!.kind).toBe('action');
    t.resolve();
    expect(t.slot(0, 'twist-roll')).toMatchObject({ faceUp: true, stood: false, crumbs: 0 });
    expect(t.P(0).stood).toBe(false);
    t.nextTurn();
    expect(t.slot(0, 'twist-roll')).toMatchObject({ stood: false, crumbs: 1 });
    t.nextTurn();
    expect(t.slot(0, 'twist-roll')!.stood).toBe(true);
  });
  it('needs an empty slot from hand, but can take its own when it was set', () => {
    const wall = ['sift', 'sift', 'sift', 'rye-roll'];
    const t = table({ hand: ['twist-roll', 'preheat', 'sift'], wall });
    expect(t.why('twist-roll')).toBe('noRoom');
    t.play('rye-roll', 'wall').resolve();
    expect(t.slot(0, 'rye-roll')).toMatchObject({ crumbs: 0, stood: false });
  });
  it('a card set face down is not a minion yet', () => {
    const t = table({ wall: ['twist-roll'] });
    expect(legalMoves(t.s, 0).some((m) => m.t === 'minion')).toBe(false);
  });
  it('attacks by resting, leaves the fighter standing, and never opens a Chain Link', () => {
    const t = table({ wall: [up('twist-roll')], memory: ['sift', 'sift', 'sift'] }).minion('twist-roll').resolve();
    expect(t.P(1).mettle).toBe(17);
    expect([t.P(0).stood, t.slot(0, 'twist-roll')!.stood, t.P(0).turn.chainReady]).toEqual([true, false, false]);
    expect(t.s.decision?.kind).toBe('main');
    expect(t.s.tasks).toEqual([]);
    expect(legalMoves(t.s, 0).some((m) => m.t === 'minion')).toBe(false);
  });
  it('keeps a Chain Link the fighter already opened', () => {
    const t = table({ hand: ['hearth-strike', 'preheat', 'oven-mitt'], wall: [up('twist-roll')], memory: ['sift', 'sift', 'sift'] }).play('hearth-strike').resolve();
    expect(t.whyChain()).toBeNull();
    t.minion('twist-roll').resolve();
    if (t.s.decision?.kind === 'choose') t.choose();
    expect(t.whyChain()).toBeNull();
  });
  it('pays its printed Recovery to attack', () => {
    const t = table({ wall: [up('crown-loaf')], memory: [] });
    expect(legalMoves(t.s, 0).some((m) => m.t === 'minion')).toBe(false);
    const u = table({ wall: [up('crown-loaf')], memory: ['sift'] }).minion('crown-loaf').resolve();
    expect(u.ids(0, 'memory')).toEqual(['sift']); // One paid, one Banked by Leaven.
    expect(u.ids(0, 'deck').at(-1)).toBe('sift');
  });
  it('can be blocked like any attack, and stays in its slot', () => {
    const t = table({ wall: [up('twist-roll')] }).minion('twist-roll').block('hunger').resolve();
    expect(t.last('resolve').item.from).toBe('minion');
    expect(t.ids(0, 'wall')).toEqual(['twist-roll']);
    expect(t.ids(1, 'grave')).toEqual(['hunger']);
  });
  it("can't block", () => {
    const t = facing({ hand: ['fade-strike', 'fade-out', 'hollow-guard'] }, { hand: ['sift'], wall: [up('twist-roll')] }).play('fade-strike');
    expect(legalMoves(t.s, 1).filter((m) => m.t === 'block')).toHaveLength(2);
  });
  it('fills a slot of the wall', () => {
    const t = table({ hand: ['sift'], wall: [up('twist-roll'), up('rye-roll'), up('hot-cross-bun'), up('mother-dough')], grave: ['crown-loaf'] });
    expect(t.whyAbility('rise')).toBe('blocked');
  });
});

describe('attacking a minion', () => {
  const at = (me: Side, them: Side = {}) => facing({ hand: ['fade-strike', 'fade-out', 'hollow-guard', 'heavy-slash'], ...me }, { hand: ['sift', 'yeast'], ...them });
  it("can't be blocked, hits, and leaves crumbs instead of hurting the fighter", () => {
    const t = at({ hand: ['spark-strike', 'fade-out', 'heavy-slash', 'flash-step'] }, { wall: [up('hot-cross-bun')], mettle: 20 });
    const strike = legalMoves(t.s, 0).filter((m) => m.t === 'play' && m.at);
    expect(strike.length).toBeGreaterThan(0);
    t.hit('spark-strike', 'hot-cross-bun');
    expect(t.s.decision?.kind).toBe('respond');
    t.resolve();
    expect(t.log.some((e) => e.e === 'resolve' && e.outcome === 'hit')).toBe(true);
    expect(t.ids(1, 'grave')).toContain('hot-cross-bun');
    expect(t.whyChain()).not.toBe('chain');
  });
  it('sets off on-hit effects', () => {
    const t = at({}, { wall: [up('mother-dough')] }).hit('fade-strike', 'mother-dough').resolve();
    expect(t.count('damage')).toBe(0);
    expect(t.P(1).hand).toHaveLength(1); // Rattled.
  });
  it('a Defence Reaction saves crumbs, but it still counts as a hit', () => {
    const t = at({}, { hand: ['oven-mitt', 'preheat', 'sift'], wall: [up('mother-dough')] }).hit('fade-strike', 'mother-dough').pass().play('oven-mitt');
    while (t.s.decision?.kind === 'respond') t.pass();
    expect(t.last('resolve').outcome).toBe('hit');
    expect(t.slot(1, 'mother-dough')!.crumbs).toBeLessThan(3);
  });
  it('crumbs stay from turn to turn', () => {
    const t = at({ wall: [] }, { wall: [up('hot-cross-bun', 1)] });
    expect(t.slot(1, 'hot-cross-bun')!.crumbs).toBe(1);
    t.nextTurn();
    expect(t.slot(1, 'hot-cross-bun')).toMatchObject({ crumbs: 1, stood: true });
  });
  it('hits nothing if the minion has left', () => {
    const t = at({}, { wall: [up('mother-dough')], memory: ['sift', 'sift', 'sift'] }).hit('fade-strike', 'mother-dough').pass().super('peace-offering');
    while (t.s.decision?.kind === 'respond') t.pass();
    expect(t.last('resolve').outcome).toBe('gone');
    expect(t.count('damage')).toBe(0);
    expect(t.s.decision?.kind).toBe('main');
  });
});

describe('Brie Auche', () => {
  it('Rise: a minion comes up standing and attacks at once, once a turn', () => {
    const t = table({ grave: ['twist-roll', 'rye-roll'], memory: ['sift'] }).ability('rise').choose('twist-roll');
    expect(t.s.combat).toMatchObject({ src: 'twist-roll', attacker: 0 });
    t.resolve();
    expect(t.P(1).mettle).toBe(17);
    expect(t.slot(0, 'twist-roll')!.stood).toBe(false);
    expect(t.P(0).stood).toBe(true);
    expect(t.whyAbility('rise')).toBe('blocked');
  });
  it('Rise attacks for free, even with a Recovery card', () => {
    const t = table({ grave: ['crown-loaf'], memory: ['yeast'] }).ability('rise').resolve();
    expect(t.P(0).memory).toHaveLength(1); // The one Leaven Banked.
    expect(t.P(1).mettle).toBe(17);
  });
  it('Rise can go for a minion', () => {
    const t = new Table([B, B], { deck, grave: ['twist-roll'], memory: ['sift'] }, { deck, hand: ['sift'], wall: [up('mother-dough')] }).ability('rise');
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'aim' });
    t.choose('mother-dough').resolve();
    expect(t.ids(1, 'grave')).toEqual(['mother-dough']);
  });
  it('Leaven Banks a card whenever a minion attacks', () => {
    const t = table({ wall: [up('twist-roll')] }).minion('twist-roll');
    expect(t.ids(0, 'memory')).toEqual(['sift']);
  });
  it('Stale: each minion takes a crumb in the End step, and can fall apart', () => {
    const t = table({ wall: [down('twist-roll', 1), up('hot-cross-bun')] }).nextTurn();
    expect(t.ids(0, 'wall')).toEqual(['hot-cross-bun']);
    expect(t.slot(0, 'hot-cross-bun')!.crumbs).toBe(1);
    expect(t.ids(0, 'grave')).toEqual(['twist-roll']);
  });
  it('Yeast in Memory keeps one minion of your choice fresh', () => {
    const t = table({ wall: [up('twist-roll'), up('rye-roll')], memory: ['yeast'] }).endTurn().choose('twist-roll');
    expect([t.slot(0, 'twist-roll')!.crumbs, t.slot(0, 'rye-roll')!.crumbs]).toEqual([0, 1]);
  });
  it('Fresh Batch: two more Rises, and none cost Memory', () => {
    const t = table({ grave: ['twist-roll', 'rye-roll', 'mother-dough'], memory: ['sift', 'sift', 'sift'] }).super('fresh-batch');
    for (const id of ['twist-roll', 'rye-roll', 'mother-dough']) {
      t.ability('rise');
      if (t.s.decision?.kind === 'choose') t.choose(id);
      t.resolve();
      if (t.s.decision?.kind === 'choose') t.choose();
    }
    expect(t.P(0).turn.minions).toBe(3);
    expect(t.whyAbility('rise')).toBe('blocked');
  });
  it('Peace Offering: a minion goes, and the attack loses its printed DEF', () => {
    const t = facing({ hand: ['fade-strike', 'fade-out', 'hollow-guard'] }, { hand: ['sift'], wall: [up('hot-cross-bun', 3)], memory: ['sift', 'sift', 'sift'] }).play('fade-strike').block().pass();
    const before = currentAtk(t.s);
    t.super('peace-offering').resolve();
    const hit = t.log.find((e) => e.e === 'resolve' && e.item.kind === 'attack');
    expect(hit).toMatchObject({ atk: Math.max(0, before - 4) });
    expect(t.ids(1, 'grave')).toEqual(['hot-cross-bun']);
  });
  it('Peace Offering needs a minion in play', () => {
    const t = facing({ hand: ['fade-strike', 'fade-out', 'hollow-guard'] }, { hand: ['sift'], memory: ['sift', 'sift', 'sift'] }).play('fade-strike').block().pass();
    expect(t.whyAbility('peace-offering')).toBe('blocked');
  });
});

describe("Brie's cards", () => {
  it('Mother Dough: Rise is free while it is in play', () => {
    const t = table({ wall: [up('mother-dough')], grave: ['twist-roll'], memory: ['yeast'] }).ability('rise');
    expect(t.ids(0, 'memory')).toEqual(['yeast', 'sift']);
  });
  it('Mother Dough set face down does nothing', () => {
    expect(table({ wall: ['mother-dough'], grave: ['twist-roll'] }).whyAbility('rise')).toBe('memory');
  });
  it('Crown Loaf: other minions get +1 ATK, but not itself', () => {
    const me = { wall: [up('crown-loaf'), up('twist-roll')], memory: ['sift'] };
    expect(currentAtk(table(me).minion('twist-roll').s)).toBe(4);
    expect(currentAtk(table(me).minion('crown-loaf').s)).toBe(3);
  });
  it('Hot Cross Bun: at most one card can block it', () => {
    expect(blockLimit(table({ wall: [up('hot-cross-bun')], memory: ['sift'] }).minion('hot-cross-bun').s)).toBe(1);
  });
  it('Twist Roll: on hit, Prep', () => {
    const t = table({ hand: ['rye-roll', 'sift'], wall: [up('twist-roll')] }).minion('twist-roll').resolve().choose('rye-roll');
    expect(t.ids(0, 'grave')).toEqual(['rye-roll']);
  });
  it('Rye Roll: gain Mettle when it attacks, even if it is blocked', () => {
    const t = table({ mettle: 10, wall: [up('rye-roll')] }).minion('rye-roll').block('hunger').resolve();
    expect(t.P(0).mettle).toBe(11);
  });
  it('gaining Mettle has no top, and does not put off calling a duel that is going nowhere', () => {
    const t = table({ mettle: 20, wall: [up('rye-roll')] }).minion('rye-roll').block('hunger').resolve();
    expect(t.P(0).mettle).toBe(21);
    t.nextTurn();
    expect(t.s.calmTurns).toBe(1);
  });
  it('Hearth Strike: Momentum', () => {
    const go = (mine: number, theirs: number) => currentAtk(table({ mettle: mine, hand: ['hearth-strike', 'preheat', 'oven-mitt'] }, { mettle: theirs }).play('hearth-strike').s);
    expect([go(10, 9), go(10, 10), go(9, 10)]).toEqual([8, 6, 6]);
  });
  it('Grain Strike: put up to 2 graveyard cards under your deck', () => {
    const t = table({ hand: ['grain-strike', 'sift', 'yeast'], grave: ['knead', 'preheat', 'rye-roll'] }).play('grain-strike').choose('knead', 'preheat');
    expect(t.ids(0, 'deck').slice(-2)).toEqual(['knead', 'preheat']);
    expect(t.ids(0, 'grave')).toEqual(['rye-roll']);
  });
  it('Knead: Prep as you play it, Teleport on hit', () => {
    const t = table({ hand: ['knead', 'sift', 'rye-roll'] }).play('knead', 'hand', { pitch: ['sift'] }).choose('rye-roll').resolve();
    expect(t.ids(0, 'grave')).toEqual(['rye-roll', 'knead']);
    expect(t.P(0).stood).toBe(true);
  });
  it('Rolling Pin: +1 for each minion, up to 3', () => {
    const go = (n: number) => currentAtk(table({ hand: ['rolling-pin', 'sift', 'yeast'], wall: ['twist-roll', 'rye-roll', 'mother-dough', 'crown-loaf'].slice(0, n).map((x) => up(x)) }).play('rolling-pin').s);
    expect([go(0), go(2), go(4)]).toEqual([6, 8, 9]);
  });
  it('Twice Baked: on hit, your minions stand and can attack again', () => {
    const t = table({ hand: ['twice-baked', 'preheat'], wall: [up('rye-roll')] }).minion('rye-roll').resolve().play('twice-baked').resolve();
    expect(t.slot(0, 'rye-roll')!.stood).toBe(true);
    t.minion('rye-roll').resolve();
    expect(t.P(0).turn.minions).toBe(2);
  });
  it("Baker's Dozen and Preheat: one more Rise each", () => {
    const t = table({ hand: ['preheat', 'bakers-dozen', 'hearth-strike', 'oven-mitt', 'twice-baked'], memory: ['sift', 'sift'], grave: ['rye-roll', 'mother-dough'] });
    t.play('preheat');
    expect(t.P(0).turn.moreRises).toBe(1);
    t.play('bakers-dozen');
    expect(blockLimit(t.s)).toBe(2);
    t.resolve();
    expect(t.P(0).turn.moreRises).toBe(2);
  });
  it('Bench Rest: a minion from hand, rested, without using your Action', () => {
    const t = table({ hand: ['bench-rest', 'crown-loaf', 'twist-roll'] }).play('bench-rest').choose('crown-loaf');
    expect(t.slot(0, 'crown-loaf')!.stood).toBe(false);
    expect(t.P(0).stood).toBe(true);
  });
  it('Batch Prep: bin any of the top 3 and put the rest back in any order', () => {
    const t = table({ hand: ['batch-prep'], deck: ['twist-roll', 'sift', 'knead', 'yeast'] }).play('batch-prep').resolve().choose('twist-roll').choose('knead');
    expect(t.ids(0, 'deck')).toEqual(['knead', 'sift', 'yeast']);
    expect(t.ids(0, 'grave')).toEqual(['twist-roll', 'batch-prep']);
  });
  it('Batch Prep: keep all three, and order every one', () => {
    const t = table({ hand: ['batch-prep'], deck: ['twist-roll', 'sift', 'knead', 'yeast'] }).play('batch-prep').resolve().choose().choose('knead').choose('sift');
    expect(t.ids(0, 'deck')).toEqual(['knead', 'sift', 'twist-roll', 'yeast']);
  });
  it('Yeast: Bank 1', () => {
    expect(table({ hand: ['yeast'] }).play('yeast').ids(0, 'memory')).toEqual(['sift']);
  });
  it('Sift: Prep 1, then draw', () => {
    const t = table({ hand: ['sift', 'rye-roll'] }).play('sift').choose('rye-roll');
    expect(t.ids(0, 'hand')).toEqual(['sift']);
    expect(t.ids(0, 'grave')).toEqual(['rye-roll', 'sift']);
  });
  it('Oven Mitt: Perfect Guard Preps', () => {
    const t = facing({ hand: ['spark-strike', 'flash-step', 'heavy-slash'] }, { hand: ['oven-mitt', 'preheat', 'rye-roll', 'hot-cross-bun'] }).play('spark-strike').block('hot-cross-bun').pass().play('oven-mitt', 'hand', { pitch: ['preheat'] }).resolve();
    t.choose('rye-roll');
    expect(t.ids(1, 'grave')).toContain('rye-roll');
  });
  it('Hard Crust: Perfect Guard brings a minion card back to hand', () => {
    const t = facing({ hand: ['spark-strike', 'flash-step', 'heavy-slash'] }, { hand: ['hard-crust', 'sift', 'hot-cross-bun'], grave: ['rye-roll'] }).play('spark-strike').block('hot-cross-bun').pass().play('hard-crust').resolve();
    expect(t.ids(1, 'hand')).toEqual(['rye-roll']);
  });
});

describe('her arenas', () => {
  const on = (t: Table, id: string) => { t.s = { ...t.s, arenaOn: true, arena: [id] }; return t; };
  it('Stone Oven: +1 for the first attack from anywhere but hand', () => {
    const t = on(table({ hand: ['knead', 'sift'], wall: [up('twist-roll'), up('rye-roll')] }), 'stone-oven').minion('twist-roll');
    expect(currentAtk(t.s)).toBe(4);
    t.resolve();
    if (t.s.decision?.kind === 'choose') t.choose();
    expect(currentAtk(t.minion('rye-roll').s)).toBe(2);
  });
  it('Stone Oven: attacks from hand never count', () => {
    const t = on(table({ hand: ['twice-baked', 'preheat'], wall: [up('twist-roll')] }), 'stone-oven').play('twice-baked');
    expect(currentAtk(t.s)).toBe(5);
    t.resolve();
    expect(currentAtk(t.minion('twist-roll').s)).toBe(4);
  });
  it('Crowded Kitchen: one fewer slot, and nothing already there is lost', () => {
    const t = on(table({ hand: ['twist-roll', 'preheat'], wall: ['sift', 'sift', 'yeast', 'knead'] }), 'crowded-kitchen');
    expect(t.why('twist-roll')).toBe('noRoom');
    expect(t.P(0).wall).toHaveLength(4);
  });
});
