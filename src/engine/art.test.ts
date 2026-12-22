import { describe, expect, it } from 'vitest';
import { DATA, cardData } from '../cards/library';
import { blockLimit, currentAtk } from './combat';
import { newDuel } from './engine';
import { legalMoves } from './legal';
import type { Side } from './position';
import { Table } from './testkit';
import type { DuelConfig } from './types';
import { viewFor } from './view';

const T = 'art-tillery';
const D = 'drew-blood';
const A = 'arielle-salt';
const deckT = ['flare-strike', 'squall-strike', 'cinder-toss', 'downdraft'];
const deckD = ['spark-strike', 'fade-strike', 'rushing-fang', 'phantom-clone'];
const fire = ['clotting-guard', 'flash-step', 'scorch-cut'];
const three = ['flash-step', 'slip-wind', 'updraft'];

/** Art's turn. Their wall has a card, so bombs can stick. */
const art = (me: Side, foe: Side = {}, c?: Partial<DuelConfig>) =>
  new Table([T, D], { deck: deckT, ...me }, { deck: deckD, wall: ['fade-out'], ...foe }, c);
/** Drew attacks, Art defends. */
const under = (attack: string, me: Side, foe: Side = {}, c?: Partial<DuelConfig>) =>
  new Table([D, T], { hand: [attack, 'clotting-guard', 'flash-step', 'fade-out', 'nightfall-guard'], deck: deckD, wall: ['fade-out'], ...foe }, { deck: deckT, ...me }, c);
const bombs = (t: Table) => t.s.bombs.map((b) => [t.s.cards[b.uid]!.id, b.wall, b.fuse]);

describe("Art's bombs", () => {
  it('Throw is an Action that sticks a bomb to their wall with its counters, and never Chain Links', () => {
    const t = art({ hand: ['powder-keg', 'flash-step', 'resupply'], memory: [...three, 'updraft', 'updraft'] }).play('powder-keg');
    expect(t.s.decision?.kind).toBe('respond');
    t.resolve();
    expect(bombs(t)).toEqual([['powder-keg', 1, cardData('powder-keg').fuse]]);
    expect(t.ids(1, 'wall')).toEqual(['fade-out']);
    expect([t.P(0).stood, t.whyChain()]).toEqual([false, 'chain']);
  });
  it('needs a card in their wall to stick to', () => {
    expect(art({ hand: ['pinwheel', 'slip-wind'] }, { wall: [] }).why('pinwheel')).toBe('noWall');
  });
  it('a countered throw goes to the graveyard', () => {
    const t = art({ hand: ['firecracker', 'flash-step'] }, { hand: ['flash-step', ...fire] }).play('firecracker').pass().play('flash-step').resolve();
    expect([bombs(t), t.ids(0, 'grave')]).toEqual([[], ['firecracker']]);
  });
  it("loses a counter at the start of Art's turn only, then attacks", () => {
    const t = art({ bombs: [{ id: 'powder-keg', fuse: 2 }] }).nextTurn();
    expect([t.s.active, bombs(t)[0]![2]]).toEqual([1, 2]);
    t.nextTurn();
    expect([t.s.active, bombs(t)[0]![2]]).toEqual([0, 1]);
    t.nextTurn().endTurn();
    while (t.s.decision?.kind !== 'block' && t.s.decision?.kind !== 'respond') t.do({ t: 'set', uid: null });
    expect(t.s.combat).toMatchObject({ src: 'powder-keg', attacker: 0, isBomb: true });
    t.resolve();
    expect(t.P(1).mettle).toBe(20 - 11);
    expect(t.s.decision?.kind).toBe('window');
    expect(t.ids(0, 'grave')).toEqual(['powder-keg']);
  });
  it('one set in your own wall is armed, and does not tick', () => {
    const t = art({ wall: ['firecracker'] }).nextTurn().nextTurn();
    expect([t.ids(0, 'wall'), bombs(t)]).toEqual([['firecracker'], []]);
  });
  it('Plant moves one from your wall when your attack connects, even fully blocked', () => {
    const t = art({ hand: ['cinder-toss', 'flash-step'], wall: ['firecracker'] }, { hand: ['clotting-guard'] }).play('cinder-toss').choose().block('clotting-guard').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'plant', p: 0, min: 0 });
    t.choose('firecracker');
    expect([bombs(t), t.ids(0, 'wall')]).toEqual([[['firecracker', 1, 1]], []]);
  });
  it('Plant can be turned down', () => {
    const t = art({ hand: ['cinder-toss', 'flash-step'], wall: ['firecracker'] }).play('cinder-toss').choose().resolve().choose();
    expect(t.ids(0, 'wall')).toEqual(['firecracker']);
  });
  it('they may pass one back when their attack hits, and a full block stops it', () => {
    const t = under('spark-strike', { bombs: [{ id: 'firecracker' }], wall: ['updraft'] }).play('spark-strike').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'passBack', p: 0, min: 0, max: 1 });
    t.choose('firecracker');
    expect(bombs(t)).toEqual([['firecracker', 1, 1]]);
    const no = under('spark-strike', { hand: ['updraft', 'backdraft'], bombs: [{ id: 'firecracker' }], wall: ['updraft'] }).play('spark-strike').block('updraft', 'backdraft').resolve();
    expect([no.s.decision?.kind, bombs(no)[0]![1]]).toEqual(['main', 0]);
  });
  it('a passed-back bomb attacks Art, for whoever passed it', () => {
    const u = art({ memory: ['updraft'], bombs: [{ id: 'firecracker', mine: true }] }).ability('short-fuse');
    expect(u.s.combat).toMatchObject({ attacker: 1, src: 'firecracker' });
    u.resolve();
    expect([u.P(0).mettle, u.ids(1, 'hand'), u.ids(0, 'grave')]).toEqual([16, ['spark-strike'], ['firecracker']]);
  });
  it('Art can plant a passed-back bomb again, with the counters it has left', () => {
    const t = art({ hand: ['cinder-toss', 'flash-step'], bombs: [{ id: 'powder-keg', fuse: 1, mine: true }] }).play('cinder-toss').choose().resolve().choose('powder-keg');
    expect(bombs(t)).toEqual([['powder-keg', 1, 1]]);
  });
  it('stays when the card under it leaves, and takes no wall slot', () => {
    // Drew plays the only card in their wall, out from under the bomb.
    const t = art({ bombs: [{ id: 'powder-keg', fuse: 2 }] }, { hand: ['flash-step', 'clotting-guard'], wall: ['spark-strike'] }).nextTurn();
    t.play('spark-strike', 'wall').resolve();
    expect([t.P(1).wall, bombs(t)]).toEqual([[], [['powder-keg', 1, 2]]]);
  });
  it("isn't an attack you declared, so nothing set up is spent on it and Blood doesn't raise it", () => {
    const t = art({ memory: ['updraft'], bombs: [{ id: 'firecracker' }] });
    t.s.players[0].turn.next.atk = 3;
    t.ability('short-fuse');
    expect([currentAtk(t.s), t.P(0).turn.next.atk, t.P(0).turn.attacks]).toEqual([5, 3, 0]);
  });
  it('leaves an open Chain Link open', () => {
    const t = art({ hand: ['cinder-toss', 'flash-step'], memory: ['updraft', 'updraft', 'updraft', 'updraft'], bombs: [{ id: 'firecracker' }] })
      .play('cinder-toss').choose().resolve().ability('short-fuse').resolve();
    expect(t.whyChain()).toBeNull();
  });
  it('when several go off, Art picks the order', () => {
    const t = art({ memory: three, bombs: [{ id: 'firecracker' }, { id: 'powder-keg' }] }).super('firestorm');
    expect(t.s.decision).toMatchObject({ key: 'bombOrder', p: 0 });
    t.choose('powder-keg');
    expect(t.s.combat?.src).toBe('powder-keg');
    expect(t.pass().pass().s.combat?.src).toBe('firecracker');
    t.resolve();
    expect([t.P(1).mettle, t.s.decision?.kind]).toEqual([20 - 16, 'main']);
  });
  it('is face up for both players, on either wall', () => {
    const t = art({ bombs: [{ id: 'firecracker' }, { id: 'pinwheel', mine: true }] });
    for (const p of [0, 1] as const) {
      const v = viewFor(t.s, p);
      expect(v.bombs.map((b) => v.cards[b.uid]!.id)).toEqual(['firecracker', 'pinwheel']);
    }
  });
});

describe("Art's abilities", () => {
  it('Short Fuse costs 1 Memory, once a turn, and only on your turn', () => {
    const t = art({ memory: ['updraft', 'updraft'], bombs: [{ id: 'powder-keg', fuse: 2 }] }).ability('short-fuse');
    expect([bombs(t)[0]![2], t.P(0).memory.length, t.whyAbility('short-fuse')]).toEqual([1, 1, 'used']);
    expect(art({ memory: ['updraft'], wall: ['firecracker'] }).whyAbility('short-fuse')).toBe('blocked');
    expect(art({ bombs: [{ id: 'firecracker' }] }).whyAbility('short-fuse')).toBe('memory');
  });
  it('Pilot Light in Memory makes Short Fuse free, and stays there', () => {
    const t = art({ memory: ['pilot-light'], bombs: [{ id: 'powder-keg', fuse: 2 }] });
    expect(t.why('pilot-light', 'memory')).toBe('static');
    t.ability('short-fuse');
    expect(t.ids(0, 'memory')).toEqual(['pilot-light']);
  });
  it('Firestorm throws up to 2 from hand for free, then everything in their wall goes off', () => {
    const t = art({ hand: ['pinwheel', 'smoke-bomb', 'firecracker'], memory: three, bombs: [{ id: 'powder-keg', fuse: 2 }, { id: 'sticky-bomb', mine: true }] }, { mettle: 40 }).super('firestorm');
    t.choose('pinwheel', 'firecracker');
    while (t.s.decision?.kind !== 'main') t.s.decision?.kind === 'choose' ? t.do({ t: 'choose', picks: [t.s.decision.options[0]!] }) : t.resolve();
    expect(t.P(1).mettle).toBe(40 - 11 - 5 - 5);
    expect([bombs(t), t.P(0).stood, t.P(0).turn.booms]).toEqual([[['sticky-bomb', 0, 1]], true, 3]);
  });
  it('Firestorm needs a bomb to set off', () => {
    expect(art({ memory: three }).whyAbility('firestorm')).toBe('blocked');
    expect(art({ memory: three, hand: ['pinwheel'] }, { wall: [] }).whyAbility('firestorm')).toBe('blocked');
  });
  it('Eye of the Storm takes 4 ATK off an attack on you, then may plant', () => {
    const t = under('spark-strike', { memory: three, wall: ['firecracker'] }).play('spark-strike').pass().super('eye-of-the-storm').resolve();
    expect(t.s.decision).toMatchObject({ key: 'plant', p: 1 });
    t.choose('firecracker').resolve();
    expect(t.P(1).mettle).toBe(21 - 1 - 2);
    expect(bombs(t)).toEqual([['firecracker', 0, 1]]);
  });
  it('Eye of the Storm only answers an attack on you', () => {
    const t = art({ hand: ['flare-strike', ...fire], memory: three }).play('flare-strike');
    expect(t.s.decision?.kind).toBe('respond');
    expect(t.whyAbility('eye-of-the-storm')).toBe('role');
  });
});

describe("Art's cards", () => {
  /** A bomb of this kind going off right now. */
  const boom = (id: string, me: Side = {}, foe: Side = {}) => art({ memory: ['updraft'], ...me, bombs: [{ id, fuse: 1 }, ...(me.bombs ?? [])] }, foe);
  const light = (t: Table, id: string) => { t.ability('short-fuse'); return t.s.decision?.kind === 'choose' ? t.choose(id) : t; };

  it('every bomb has a fuse', () => {
    for (const c of DATA.cards.filter((x) => x.kind === 'bomb')) expect(c.fuse, c.id).toBeGreaterThan(0);
  });
  it('Powder Keg and Cherry Bomb just hit', () => {
    for (const id of ['powder-keg', 'cherry-bomb']) expect(light(boom(id), id).resolve().P(1).mettle).toBe(20 - cardData(id).atk!);
  });
  it('Firecracker draws on connect', () => {
    expect(light(boom('firecracker', {}, { hand: ['clotting-guard'] }), 'firecracker').block('clotting-guard').resolve().ids(0, 'hand')).toEqual(['flare-strike']);
  });
  it('Cluster Bomb takes a counter from your other bombs on hit', () => {
    const t = light(boom('cluster-bomb', { bombs: [{ id: 'powder-keg', fuse: 2 }] }), 'cluster-bomb').resolve();
    expect(bombs(t)).toEqual([['powder-keg', 1, 1]]);
  });
  it('Pinwheel has Guard Crush 1', () => {
    expect(blockLimit(light(boom('pinwheel', {}, { hand: ['clotting-guard', 'flash-step'] }), 'pinwheel').s)).toBe(1);
  });
  it('Smoke Bomb Rattles on connect', () => {
    expect(light(boom('smoke-bomb', {}, { hand: ['spark-strike'] }), 'smoke-bomb').resolve().ids(1, 'wall')).toEqual(['fade-out', 'spark-strike']);
  });
  it("Sticky Bomb can't be passed back", () => {
    expect(under('spark-strike', { bombs: [{ id: 'sticky-bomb' }], wall: ['updraft'] }).play('spark-strike').resolve().s.decision?.kind).toBe('main');
  });
  it("Flashbang can't be answered with Defence Reactions", () => {
    const t = light(boom('flashbang', {}, { hand: ['clotting-guard', 'flash-step', 'scorch-cut'] }), 'flashbang').block().pass();
    expect(t.why('clotting-guard')).toBe('noDefence');
  });
  it("Thunderclap shows Art the defender's hand, and nobody else sees that", () => {
    const t = light(boom('thunderclap', {}, { hand: ['clotting-guard', 'hunger'] }), 'thunderclap').resolve();
    const d = t.s.decision!;
    expect(d).toMatchObject({ key: 'lookHand', p: 0, max: 0 });
    const mine = viewFor(t.s, 0);
    expect(mine.decision?.kind === 'choose' && mine.decision.options.map((u) => mine.cards[u]!.id)).toEqual(['clotting-guard', 'hunger']);
    expect(t.choose().s.decision?.kind).toBe('main');
  });
  it('Flare Strike gets +2 as the first attack you declare', () => {
    expect(currentAtk(art({ hand: ['flare-strike', ...fire] }).play('flare-strike').s)).toBe(8);
    const t = art({ hand: ['flare-strike', ...fire] });
    t.s.players[0].turn.attacks = 1;
    expect(currentAtk(t.play('flare-strike').s)).toBe(6);
  });
  it('Squall Strike takes 2 DEF off Defence Reactions, not off blocks', () => {
    const t = art({ hand: ['squall-strike', 'slip-wind', 'updraft'] }, { hand: ['clotting-guard', 'flash-step', 'scorch-cut'] }).play('squall-strike').block('scorch-cut').pass().play('clotting-guard').resolve();
    expect(t.P(1).mettle).toBe(20 - (7 - cardData('scorch-cut').def - (cardData('clotting-guard').def - 2)));
  });
  it('Cinder Toss may Burn a Memory card for +2', () => {
    const t = art({ hand: ['cinder-toss', 'flash-step'], memory: ['updraft'] }).play('cinder-toss');
    expect(t.s.decision).toMatchObject({ key: 'burn', min: 0, max: 1 });
    t.choose('updraft');
    expect([currentAtk(t.s), t.ids(0, 'grave')]).toEqual([7, ['updraft']]);
    expect(currentAtk(art({ hand: ['cinder-toss', 'flash-step'] }).play('cinder-toss').choose().s)).toBe(5);
  });
  it('Downdraft has Guard Crush 1 and Teleports on hit', () => {
    const t = art({ hand: ['downdraft', 'slip-wind', 'updraft'] }, { hand: ['hunger', 'hunger'] }).play('downdraft');
    expect(blockLimit(t.s)).toBe(1);
    expect(t.resolve().P(0).stood).toBe(true);
  });
  it('Blast Radius gets +2 once one of your bombs has gone off this turn', () => {
    const t = art({ hand: ['blast-radius', ...fire], memory: ['updraft'], bombs: [{ id: 'firecracker' }] });
    t.ability('short-fuse').resolve().play('blast-radius');
    expect(currentAtk(t.s)).toBe(9);
    expect(currentAtk(art({ hand: ['blast-radius', ...fire] }).play('blast-radius').s)).toBe(7);
  });
  it('Storm Front has Guard Crush 2, ticks your bombs on hit, and its ◆ Rattles', () => {
    const t = art({ hand: ['storm-front', 'slip-wind', 'updraft', 'pinwheel'], bombs: [{ id: 'powder-keg', fuse: 2 }] }).play('storm-front');
    expect(blockLimit(t.s)).toBe(2);
    expect(bombs(t.resolve())[0]![2]).toBe(1);
    const u = art({ hand: ['updraft'], memory: ['storm-front'] }, { hand: ['spark-strike'] }).memory('storm-front', ['updraft']);
    expect(u.ids(1, 'wall')).toEqual(['fade-out', 'spark-strike']);
  });
  it('Wind Up draws, then throws from hand or wall for free', () => {
    const t = art({ hand: ['wind-up'], wall: ['powder-keg', 'updraft'], deck: ['pinwheel'] }).play('wind-up').resolve();
    const d = t.s.decision;
    expect(d?.kind === 'choose' && d.options.map((u) => t.s.cards[u]!.id)).toEqual(['pinwheel', 'powder-keg']);
    t.choose('powder-keg');
    expect([bombs(t), t.whyChain()]).toEqual([[['powder-keg', 1, 2]], 'memory']);
  });
  it('Pilot Light draws a card', () => {
    expect(art({ hand: ['pilot-light'] }).play('pilot-light').ids(0, 'hand')).toEqual(['flare-strike']);
  });
  it('Resupply draws 1, and up to 2 more for bombs in their wall', () => {
    const drawn = (n: number) => art({ hand: ['resupply', 'flash-step'], memory: ['updraft'], bombs: [...Array.from({ length: n }, () => ({ id: 'firecracker' })), { id: 'pinwheel', mine: true as const }] }).play('resupply').P(0).hand.length;
    expect([0, 1, 2, 3].map(drawn)).toEqual([1, 2, 3, 3]);
  });
  it('Fan the Flames gives +2, or +4 to a bomb', () => {
    const t = art({ hand: ['flare-strike', ...fire, 'fan-the-flames', 'updraft'] }).play('flare-strike', 'hand', { pitch: ['clotting-guard', 'scorch-cut'] }).play('fan-the-flames').pass().pass();
    t.resolve();
    expect(t.P(1).mettle).toBe(20 - 10);
    const u = art({ hand: ['fan-the-flames', 'updraft'], memory: ['updraft'], bombs: [{ id: 'firecracker' }] }).ability('short-fuse').play('fan-the-flames').resolve();
    expect(u.P(1).mettle).toBe(20 - 9);
  });
  it('Backdraft plants on a Perfect Guard only', () => {
    const t = under('spark-strike', { hand: ['backdraft', 'flash-step', 'updraft'], wall: ['firecracker'] }).play('spark-strike').block('updraft').pass().play('backdraft').resolve();
    expect(t.s.decision).toMatchObject({ key: 'plant', p: 1 });
    const u = under('spark-strike', { hand: ['backdraft', 'flash-step'], wall: ['firecracker'] }).play('spark-strike').block().pass().play('backdraft').resolve();
    expect(u.s.decision?.kind).toBe('main');
  });
  it('Updraft ticks a bomb on a Perfect Guard, and it goes off on their turn', () => {
    const t = under('spark-strike', { hand: ['updraft', 'slip-wind', 'backdraft'], bombs: [{ id: 'firecracker' }] }).play('spark-strike').block('backdraft').pass().play('updraft').pass().pass();
    expect(t.s.combat).toMatchObject({ src: 'firecracker', attacker: 1 });
    t.resolve();
    expect([t.P(0).mettle, t.s.active, t.s.decision?.kind]).toEqual([15, 0, 'main']);
  });
});

describe("Art's arenas", () => {
  const under2 = (id: string, t: Table) => { t.s.arenaOn = true; t.s.arena = [id]; return t; };
  it('Squall Line lets only 1 card block an attack with 5 or less ATK', () => {
    const foe = { hand: ['clotting-guard', 'flash-step'] };
    expect(blockLimit(under2('squall-line', art({ hand: ['cinder-toss', 'flash-step'] }, foe)).play('cinder-toss').choose().s)).toBe(1);
    expect(blockLimit(under2('squall-line', art({ hand: ['flare-strike', ...fire] }, foe)).play('flare-strike').s)).toBe(Infinity);
  });
  it('Ember Field burns a defender for 1 after a full block', () => {
    const t = under2('ember-field', art({ hand: ['cinder-toss', 'flash-step'] }, { hand: ['clotting-guard', 'flash-step'] })).play('cinder-toss').choose().block('clotting-guard').resolve();
    expect(t.P(1).mettle).toBe(19);
  });
});

it('Art plays a whole Nostalgia deck and starts with no bombs down', () => {
  const s = newDuel({ seed: 1, format: 'nostalgia', heroes: [T, A] }).state;
  expect([s.bombs, s.players[0].mettle]).toEqual([[], 30]);
  expect(legalMoves(s, s.decision!.p).length).toBeGreaterThan(0);
});
