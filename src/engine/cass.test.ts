import { describe, expect, it } from 'vitest';
import { blockLimit, currentAtk, currentDef } from './combat';
import { chainLinkPrice, legalMoves } from './legal';
import type { Side } from './position';
import { Table } from './testkit';
import type { DuelConfig } from './types';
import { viewFor } from './view';

const C = 'cass-cade';
const D = 'drew-blood';
const deck = ['feedback', 'null-bolt', 'ion-probe', 'autoload', 'bookmark', 'feedback'];
const foe: Side = { hand: ['heavy-slash', 'hunger'], deck: ['hunger', 'hunger', 'hunger', 'hunger', 'hunger'] };
const table = (me: Side, them: Side = {}, cfg: Partial<DuelConfig> = {}) => new Table([C, D], { deck, ...me }, { ...foe, ...them }, cfg);
/** Cass defends instead. */
const facing = (them: Side, me: Side) => new Table([D, C], { deck: foe.deck, ...them }, { deck, ...me });
const at = (t: Table, arena: string) => { t.s = { ...t.s, arenaOn: true, arena: [arena] }; return t; };

describe('orbs', () => {
  it('cost 1 less from the wall, but never less than 1', () => {
    const t = table({ hand: ['gravity-well', 'gravity-well', 'gravity-well'], wall: ['null-bolt'] });
    const price = (from: 'hand' | 'wall') => legalMoves(t.s, 0).find((m) => m.t === 'play' && m.from === from) as { pitch: string[] };
    expect(price('hand').pitch).toHaveLength(2);
    expect(price('wall').pitch).toHaveLength(1);
    t.do({ t: 'endTurn' });
    const one = table({ hand: ['heavy-payload'], wall: ['charged-orb'], memory: ['heavy-payload'] });
    expect(one.why('charged-orb', 'wall')).toBe('pitch');
  });
  it('bring the next one with them, face up, and stand Cass on a hit', () => {
    const t = table({ hand: ['feedback', 'null-bolt', 'gravity-well'], wall: ['charged-orb'] }).play('charged-orb', 'wall', { pitch: ['feedback'] });
    expect(currentAtk(t.s)).toBe(8);
    t.resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'place', min: 1, max: 1 });
    t.choose('null-bolt');
    expect(t.slot(0, 'null-bolt')).toMatchObject({ faceUp: true });
    expect(viewFor(t.s, 1).cards[t.uid(0, 'wall', 'null-bolt')]!.id).toBe('null-bolt');
    expect(t.P(0).stood).toBe(true);
    expect(t.last('stand').reason).toBe('teleport');
  });
  it('get nothing extra from hand', () => {
    const t = table({ hand: ['charged-orb', 'feedback', 'feedback'] }).play('charged-orb');
    expect(currentAtk(t.s)).toBe(6);
    const n = table({ hand: ['null-bolt', 'null-bolt', 'null-bolt'], memory: ['feedback'] }, { memory: ['hunger'] }).play('null-bolt');
    expect(n.ids(1, 'memory')).toEqual(['hunger']);
  });
  it('Place even when fully blocked, but then do not stand Cass', () => {
    const t = table({ hand: ['feedback', 'null-bolt'], wall: ['ion-probe'] }, { hand: ['hollow-guard', 'nightfall-guard', 'clotting-guard'] })
      .play('ion-probe', 'wall').block('hollow-guard', 'nightfall-guard', 'clotting-guard').resolve();
    expect(t.ids(0, 'wall')).toEqual(['null-bolt']);
    expect(t.P(0).stood).toBe(false);
    expect(t.whyChain()).toBe('memory');
  });
  it('Place nothing without an attack in hand', () => {
    const t = table({ hand: ['feedback', 'bookmark'], wall: ['ion-probe'] }).play('ion-probe', 'wall').resolve();
    expect(t.ids(0, 'wall')).toEqual([]);
    expect(t.s.decision!.kind).toBe('main');
  });
  it('Null Bolt and Gravity Well strike as you play them from the wall', () => {
    const t = table({ hand: ['gravity-well', 'null-bolt'], wall: ['null-bolt'], memory: ['feedback'] }, { memory: ['hunger', 'sift'] })
      .play('null-bolt', 'wall', { pitch: ['gravity-well'] });
    expect(t.s.decision).toMatchObject({ key: 'null' });
    t.choose('hunger');
    expect(t.ids(1, 'memory')).toEqual(['sift']);
    expect(t.s.decision!.kind).toBe('block');
    const g = table({ hand: ['null-bolt'], wall: ['gravity-well'] }).play('gravity-well', 'wall');
    expect([g.P(1).hand.length, g.P(1).wall.length]).toEqual([1, 1]);
  });
  it('Ion Probe draws 1 and Tesla Barrage draws 2 on a hit', () => {
    const i = table({ hand: ['feedback'], wall: ['ion-probe'] }).play('ion-probe', 'wall').resolve();
    expect(i.P(0).hand).toHaveLength(1);
    const b = table({ hand: ['feedback', 'feedback'], wall: ['tesla-barrage'] }).play('tesla-barrage', 'wall').resolve();
    expect(b.P(0).hand).toHaveLength(2);
    expect(b.P(0).stood).toBe(true);
  });
  it('Singularity can answer an attack from Memory with a Null', () => {
    const t = facing({ hand: ['fade-strike', 'hunger', 'hunger', 'hunger'], memory: ['hunger', 'hunger'] }, { hand: ['null-bolt'], memory: ['singularity'] });
    t.play('fade-strike').block().pass().memory('singularity', ['null-bolt']);
    const before = t.P(0).memory.length;
    t.pass().pass();
    if (t.s.decision?.kind === 'choose') t.choose(t.ids(0, 'memory')[0]!);
    expect(t.P(0).memory.length).toBe(before - 1);
    expect(t.ids(1, 'grave')).toContain('singularity');
  });
});

describe('Dark Current', () => {
  it('gets its Barren bonus only while they hold 3 or fewer in Memory', () => {
    const me: Side = { hand: ['dark-current', 'null-bolt', 'feedback'] };
    expect(currentAtk(table(me, { memory: ['hunger', 'hunger', 'hunger'] }).play('dark-current').s)).toBe(8);
    expect(currentAtk(table(me, { memory: ['hunger', 'hunger', 'hunger', 'hunger'] }).play('dark-current').s)).toBe(6);
  });
});

describe('Statics', () => {
  const me = (memory: string[]): Side => ({ hand: ['feedback', 'bookmark'], wall: ['ion-probe'], memory });
  it('Autoload draws whenever a card comes from the wall, once however many copies are on', () => {
    const t = table(me(['autoload', 'autoload'])).play('ion-probe', 'wall');
    expect(t.P(0).hand).toHaveLength(2);
    expect(table({ hand: ['ion-probe', 'feedback', 'feedback'], memory: ['autoload'] }).play('ion-probe').P(0).hand).toHaveLength(0);
  });
  it('Capacitor deals 1 as the card is played, and can win before it resolves', () => {
    const t = table(me(['capacitor'])).play('ion-probe', 'wall');
    expect(t.P(1).mettle).toBe(19);
    expect(table(me(['capacitor']), { mettle: 1 }).play('ion-probe', 'wall').s.result?.winner).toBe(0);
  });
  it('count a Static that was pitched to pay for the card', () => {
    const t = table({ hand: ['capacitor'], wall: ['ion-probe'] }).play('ion-probe', 'wall');
    expect(t.P(1).mettle).toBe(19);
  });
  it('Heavy Payload and Static Field change attacks from the wall only', () => {
    const t = table(me(['heavy-payload', 'static-field'])).play('ion-probe', 'wall');
    expect([currentAtk(t.s), blockLimit(t.s)]).toEqual([8, 2]);
    const h = table({ hand: ['ion-probe', 'feedback', 'feedback'], memory: ['heavy-payload', 'static-field'] }).play('ion-probe');
    expect([currentAtk(h.s), blockLimit(h.s)]).toEqual([6, Infinity]);
  });
  it('stop as soon as the card leaves Memory', () => {
    const t = table(me(['heavy-payload'])).play('ion-probe', 'wall');
    t.s = { ...t.s, players: [{ ...t.P(0), memory: [] }, t.P(1)] };
    expect(currentAtk(t.s)).toBe(6);
  });
  it('Cold Storage makes Chain Links free, and Queue Up Places on each one', () => {
    const t = table({ hand: ['dark-current', 'null-bolt', 'feedback', 'ion-probe'], memory: ['cold-storage', 'queue-up', 'feedback'] })
      .play('dark-current', 'hand', { pitch: ['null-bolt', 'feedback'], memory: ['feedback'] }).resolve();
    expect(chainLinkPrice(t.s, 0)).toBe(0);
    t.chainLink();
    expect(t.P(0).stood).toBe(true);
    expect(t.ids(0, 'wall')).toEqual(['ion-probe']);
    expect(t.P(0).memory).toHaveLength(4);
  });
});

describe('Instants', () => {
  it('Autoload draws, Cold Storage stores, and Heavy Payload charges the next attack', () => {
    const t = table({ hand: ['autoload', 'feedback', 'cold-storage', 'capacitor'] }).play('autoload', 'hand', { pitch: ['feedback'] });
    expect(t.P(0).hand).toHaveLength(3);
    t.play('cold-storage');
    expect(t.s.decision).toMatchObject({ key: 'handToMemory', min: 1 });
    t.choose('capacitor');
    expect(t.ids(0, 'memory')).toContain('capacitor');
    const h = table({ hand: ['heavy-payload', 'ion-probe', 'feedback', 'feedback'] }).play('heavy-payload').play('ion-probe');
    expect(currentAtk(h.s)).toBe(8);
  });
  it('Queue Up draws, then Places 2', () => {
    const t = table({ hand: ['queue-up', 'feedback', 'ion-probe', 'null-bolt'] }).play('queue-up', 'hand', { pitch: ['feedback'] });
    expect(t.ids(0, 'wall')).toEqual(['ion-probe', 'null-bolt']);
  });
  it('Bookmark refills your hand, on your turn only', () => {
    const t = table({ hand: ['bookmark', 'feedback', 'capacitor'], deck: [...deck, ...deck] }).play('bookmark');
    expect(t.P(0).hand).toHaveLength(t.P(0).grasp);
    const d = facing({ hand: ['fade-strike', 'hunger', 'hunger', 'hunger'], memory: ['hunger', 'hunger'] }, { hand: ['bookmark', 'feedback', 'feedback'] });
    d.play('fade-strike').block().pass();
    expect(d.why('bookmark')).toBe('timing');
  });
});

describe('defending', () => {
  const slash: Side = { hand: ['fade-strike', 'hunger', 'hunger', 'hunger'], memory: ['hunger', 'hunger'] };
  it('Capacitor Reloads 1, and draws from the wall', () => {
    const t = facing(slash, { hand: ['feedback', 'null-bolt'], wall: ['capacitor', 'autoload'] });
    t.play('fade-strike').block().pass().play('capacitor', 'wall').pass().pass();
    expect(t.s.decision).toMatchObject({ key: 'reload', min: 0, max: 1 });
    t.choose('autoload');
    expect(t.s.decision).toMatchObject({ key: 'handToWall', min: 0, max: 1 });
    t.choose('null-bolt');
    expect(t.slot(1, 'null-bolt')!.faceUp).toBe(false);
    // Fade Strike then Rattles one of the two cards Cass is left with.
    expect([...t.ids(1, 'hand'), ...t.ids(1, 'wall')].sort()).toEqual(['autoload', 'feedback', 'null-bolt']);
  });
  it('Static Field from the wall keeps the attacker down', () => {
    const t = facing(slash, { hand: ['null-bolt'], wall: ['static-field'] });
    t.play('fade-strike').block().pass().play('static-field', 'wall').pass().pass();
    while (t.s.decision!.kind === 'choose') t.choose();
    expect(t.P(0).turn.cantStand).toBe(true);
  });
  it('Feedback hurts the attacker only from the wall', () => {
    const w = facing(slash, { hand: ['feedback'], wall: ['feedback'] });
    w.play('fade-strike').block().pass().play('feedback', 'wall').pass().pass();
    expect(w.P(0).mettle).toBe(19);
    const h = facing(slash, { hand: ['feedback', 'feedback'] });
    h.play('fade-strike').block().pass().play('feedback').pass().pass();
    expect(h.P(0).mettle).toBe(20);
  });
  it('Short Circuit counters an Action, from hand or from Memory', () => {
    const t = new Table(['paul-ariety', C], { hand: ['magnetar-drop', 'charge-field', 'charge-field', 'charge-field'], memory: ['charge-field', 'charge-field'], deck: ['charge-field'] },
      { deck, hand: ['feedback'], memory: ['short-circuit'] });
    t.play('magnetar-drop').pass().memory('short-circuit', ['feedback']).resolve();
    expect(t.P(1).mettle).toBe(18);
    expect(t.ids(0, 'grave')).toContain('magnetar-drop');
  });
});

describe('Parry', () => {
  const pay = ['feedback', 'feedback', 'feedback', 'feedback'];
  it('counters the attack for 2 Memory per Startup, and cannot pay with itself', () => {
    const t = facing({ hand: ['fade-strike', 'hunger', 'hunger', 'hunger'], memory: ['hunger', 'hunger'] }, { memory: ['afterimage', ...pay], hand: ['feedback'] });
    t.play('fade-strike').block('feedback').pass();
    const n = 2 * 1;
    const m = legalMoves(t.s, 1).find((x) => x.t === 'memory');
    expect(m).toMatchObject({ t: 'memory', pitch: [] });
    expect((m as { memory: string[] }).memory.length % n).toBe(0);
    const cost = (m as { memory: string[] }).memory.length;
    t.do(m!).resolve();
    expect(t.P(1).mettle).toBe(18);
    expect(t.P(1).memory).toHaveLength(4 - cost);
    expect(t.ids(1, 'hand')).toEqual(['feedback']);
    expect(t.ids(0, 'grave')).toContain('fade-strike');
    expect(t.last('pay')).toMatchObject({ what: 'parry', n: cost });
  });
  it('needs the Memory, and refuses a short payment', () => {
    const side: Side = { hand: ['fade-strike', 'hunger', 'hunger', 'hunger'], memory: ['hunger', 'hunger'] };
    const poor = facing(side, { memory: ['afterimage'] });
    poor.play('fade-strike').resolve();
    const t = facing(side, { memory: ['afterimage'], hand: ['feedback'] }).play('fade-strike').block().pass();
    expect(t.why('afterimage', 'memory')).toBe('memory');
    const rich = facing(side, { memory: ['afterimage', ...pay], hand: ['feedback'] }).play('fade-strike').block().pass();
    expect(() => rich.memory('afterimage')).toThrow(/pay/);
  });
  it('is free against a super, which prints no Startup', () => {
    const t = new Table(['arielle-salt', C], { hand: ['whirl-cut'], memory: ['whirl-cut', 'whirl-cut', 'whirl-cut'], deck: ['whirl-cut'] }, { deck, memory: ['afterimage'], hand: ['feedback'] });
    t.super('cyclone-cut').block().pass().memory('afterimage').resolve();
    expect(t.P(1).mettle).toBe(18);
  });
  it("can't stop an attack that can't be countered", () => {
    const t = new Table(['anne-kerr', C], { hand: ['door-kick', 'gust-strike', 'gust-strike', 'gust-strike'], memory: ['gust-strike', 'gust-strike'], deck: ['gust-strike'] }, { deck, memory: ['afterimage', ...pay], hand: ['feedback'] });
    t.play('door-kick').block().pass();
    expect(t.why('afterimage', 'memory')).toBe('target');
  });
});

describe('abilities', () => {
  it('Case Swap trades a wall card for the top of your deck, face up, once a turn', () => {
    const t = table({ wall: ['bookmark', 'feedback'], hand: ['feedback'], deck: ['null-bolt', 'autoload'] }).ability('case-swap', ['bookmark']);
    expect(t.ids(0, 'wall')).toEqual(['feedback', 'null-bolt']);
    expect(t.slot(0, 'null-bolt')!.faceUp).toBe(true);
    expect(t.ids(0, 'deck')).toEqual(['autoload', 'bookmark']);
    expect(t.P(0).stood).toBe(true);
    expect(t.whyAbility('case-swap')).toBe('used');
    expect(table({ hand: ['feedback'] }).whyAbility('case-swap')).toBe('vent');
  });
  it('Rewrite puts hand cards into empty slots and draws that many, on either turn', () => {
    const three = ['feedback', 'feedback', 'feedback'];
    const t = table({ wall: ['bookmark', 'bookmark'], hand: ['null-bolt', 'ion-probe', 'capacitor'], memory: three }).super('rewrite');
    expect(t.s.decision).toMatchObject({ key: 'rewrite', min: 0, max: 2 });
    t.choose('null-bolt', 'ion-probe');
    expect(t.slot(0, 'null-bolt')!.faceUp).toBe(true);
    expect(t.P(0).hand).toHaveLength(3);
    expect(t.P(0).stood).toBe(true);
    const d = facing({ hand: ['hunger'] }, { hand: ['null-bolt'], memory: three }).do({ t: 'endTurn' });
    expect(d.s.decision!.kind).toBe('window');
    expect(d.whyAbility('rewrite')).toBeNull();
    expect(d.whyAbility('test-case')).toBe('timing');
  });
  it('Test Case fills empty slots from your deck, as many as you say', () => {
    const t = table({ wall: ['bookmark'], hand: ['feedback'], memory: ['feedback', 'feedback', 'feedback'] }).super('test-case');
    expect(t.s.decision).toMatchObject({ key: 'howMany', options: ['1', '2', '3'] });
    t.choose('2');
    expect(t.ids(0, 'wall')).toEqual(['bookmark', 'feedback', 'null-bolt']);
    const full = table({ wall: ['bookmark', 'bookmark', 'bookmark', 'bookmark'], memory: ['feedback', 'feedback', 'feedback'] });
    expect(full.whyAbility('test-case')).toBe('blocked');
    expect(full.whyAbility('rewrite')).toBe('blocked');
  });
});

describe('arenas', () => {
  it('The Archive lets you set 2 cards, one at a time', () => {
    const t = at(table({ hand: ['feedback', 'null-bolt', 'ion-probe'] }), 'the-archive').endTurn();
    t.do({ t: 'set', uid: t.uid(0, 'hand', 'null-bolt') });
    expect(t.s.decision).toMatchObject({ kind: 'endSet', again: true });
    t.do({ t: 'set', uid: t.uid(0, 'hand', 'ion-probe') });
    expect(t.ids(0, 'wall')).toEqual(['null-bolt', 'ion-probe']);
    expect(t.s.decision!.kind).not.toBe('endSet');
    const one = table({ hand: ['feedback', 'null-bolt'] }).endTurn();
    one.do({ t: 'set', uid: one.uid(0, 'hand', 'null-bolt') });
    expect(one.s.decision!.kind).not.toBe('endSet');
  });
  it('Closed Loop lets you put paid Recovery on top, in your order', () => {
    const hand = ['singularity', 'null-bolt', 'gravity-well', 'fade-strike'];
    const start = () => at(table({ hand, memory: ['capacitor', 'autoload'] }), 'closed-loop').play('singularity', 'hand', { memory: ['capacitor', 'autoload'] });
    const t = start();
    expect(t.s.decision).toMatchObject({ key: 'loop', options: ['bottom', 'top'] });
    t.choose('top').choose('autoload');
    expect(t.ids(0, 'deck').slice(0, 2)).toEqual(['autoload', 'capacitor']);
    expect(t.s.decision!.kind).toBe('block');
    expect(start().choose('bottom').ids(0, 'deck').slice(-2)).toEqual(['capacitor', 'autoload']);
  });
});

it('◆ Reactions and Statics never change the numbers of a defence', () => {
  const t = facing({ hand: ['fade-strike', 'hunger', 'hunger'], memory: ['hunger'] }, { memory: ['heavy-payload', 'static-field'], hand: ['feedback'] }).play('fade-strike');
  expect(currentDef(t.s)).toBe(0);
  expect(blockLimit(t.s)).toBe(Infinity);
});
