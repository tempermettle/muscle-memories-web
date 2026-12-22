import { describe, expect, it } from 'vitest';
import { currentAtk } from './combat';
import { MAGNET, grabDamage } from './grabs';
import type { Side } from './position';
import { Table } from './testkit';
import type { DuelConfig } from './types';

const P = 'paul-ariety';
const D = 'drew-blood';
const T = 'art-tillery';
const deckP = ['shock-strike', 'ripple-strike', 'tidewall', 'breakwater', 'low-tide', 'charge-field', 'slack-water'];
const deckD = ['spark-strike', 'fade-strike', 'rushing-fang', 'phantom-clone', 'low-slash', 'scorch-cut', 'long-slash'];
const plasma = ['faraday-guard', 'charge-cycle', 'coil-slam'];
const water = ['tidewall', 'low-tide', 'slack-water'];

const paul = (me: Side, foe: Side = {}, c?: Partial<DuelConfig>) => new Table([P, D], { deck: deckP, ...me }, { deck: deckD, ...foe }, c);
/** Drew attacks, Paul defends. */
const under = (attack: string, me: Side, foe: Side = {}, c?: Partial<DuelConfig>) =>
  new Table([D, P], { hand: [attack, 'clotting-guard', 'flash-step', 'fade-out', 'nightfall-guard'], deck: deckD, memory: ['low-slash', 'scorch-cut'], ...foe }, { deck: deckP, ...me }, c);
const inArena = (t: Table, id: string) => { t.s = { ...t.s, arenaOn: true, arena: [id] }; return t; };

describe('Grabs', () => {
  it('deal their damage, rest him, and open a Chain Link', () => {
    const t = paul({ hand: ['magnetar-drop', ...plasma], memory: ['breakwater', 'tidewall', 'low-tide', 'slack-water'] }).play('magnetar-drop').pass();
    expect(t.s.decision).toMatchObject({ kind: 'respond', p: 1 });
    t.resolve();
    expect([t.P(1).mettle, t.P(0).stood, t.whyChain()]).toEqual([20 - 6, false, null]);
    expect(t.last('grab')).toMatchObject({ to: 1, n: 6 });
  });
  it("can't be blocked, and aren't touched by ATK bonuses", () => {
    const t = paul({ hand: ['coil-slam', ...plasma] }, { hand: ['clotting-guard', 'nightfall-guard'] }).play('coil-slam').pass();
    expect([t.s.decision?.kind, t.s.combat]).toEqual(['respond', null]);
    expect([t.why('clotting-guard'), t.why('nightfall-guard')]).toEqual(['timing', 'timing']);
  });
  it('hit 6 harder while they are magnetized, then the magnet comes off', () => {
    const t = paul({ hand: ['coil-slam', ...plasma], magnet: true }).play('coil-slam');
    expect(grabDamage(t.s, t.s.stack[0]!)).toBe(3 + MAGNET);
    t.resolve();
    expect([t.P(1).mettle, t.P(0).magnet]).toEqual([11, false]);
  });
  it('a knockout takes the magnet off too', () => {
    const t = paul({ hand: ['coil-slam', ...plasma], magnet: true }, { mettle: 9 }).play('coil-slam').resolve();
    expect([t.s.result?.winner, t.P(0).magnet]).toEqual([0, false]);
  });
  it('a countered Grab does nothing, and takes the magnet with it', () => {
    const t = paul({ hand: ['magnetar-drop', ...plasma], magnet: true, memory: ['breakwater'] }, { hand: ['flash-step', 'clotting-guard'] }).play('magnetar-drop').pass().play('flash-step').resolve();
    expect([t.P(1).mettle, t.P(0).magnet, t.whyChain()]).toEqual([20, false, 'chain']);
  });
  it('Coil Slam Banks and Whirlpool Throw draws only when they deal damage', () => {
    const a = paul({ hand: ['coil-slam', ...plasma] }).play('coil-slam').resolve();
    expect(a.ids(0, 'memory')).toContain('shock-strike');
    const b = paul({ hand: ['whirlpool-throw', ...water] }).play('whirlpool-throw').resolve();
    expect(b.ids(0, 'hand')).toContain('shock-strike');
    const c = paul({ hand: ['whirlpool-throw', ...water] }, { hand: ['flash-step', 'clotting-guard'] }).play('whirlpool-throw').pass().play('flash-step').resolve();
    expect(c.ids(0, 'hand')).not.toContain('shock-strike');
  });
  it('Charge Field adds 2 to the next Grab only', () => {
    const t = paul({ hand: ['charge-field', 'coil-slam', ...plasma] }).play('charge-field');
    expect(t.P(0).turn.grab.more).toBe(2);
    t.play('coil-slam').resolve();
    expect([t.P(1).mettle, t.P(0).turn.grab.more]).toEqual([15, 0]);
  });
  it('Charge Field and the magnet add up, and Tidal Breaker gets both', () => {
    const t = paul({ hand: ['charge-field'], memory: water, magnet: true }).play('charge-field').super('tidal-breaker').resolve();
    expect(t.P(1).mettle).toBe(20 - 14);
  });
  it('Deluge Drop draws from Memory', () => {
    const t = paul({ hand: ['tidewall'], memory: ['deluge-drop'] }).memory('deluge-drop', ['tidewall']);
    expect([t.ids(0, 'hand'), t.ids(0, 'grave')]).toEqual([['shock-strike'], ['deluge-drop']]);
  });
});

describe('Magnetize', () => {
  const end = (me: Side, foe: Side = {}) => paul(me, foe).endTurn();
  it('is offered in his End step, costs 1 Memory, and can be answered', () => {
    const t = end({ hand: ['breakwater'], memory: ['tidewall'] }, { hand: ['clotting-guard'] });
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'magnetize', p: 0, min: 0, max: 1 });
    t.choose('tidewall').pass();
    expect(t.s.decision).toMatchObject({ kind: 'respond', p: 1 });
    expect(t.ids(0, 'deck').at(-1)).toBe('tidewall');
    t.resolve();
    expect([t.P(1).mettle, t.P(0).magnet, t.s.phase]).toEqual([19, true, 'end']);
  });
  it('a Reaction counters it like an Action', () => {
    const t = end({ memory: ['tidewall'] }, { hand: ['flash-step', 'clotting-guard'] }).choose('tidewall').pass().play('flash-step').resolve();
    expect([t.P(1).mettle, t.P(0).magnet, t.ids(0, 'memory')]).toEqual([20, false, []]);
  });
  it('can be skipped, and is not offered without Memory or with a magnet already there', () => {
    const t = end({ memory: ['tidewall'], hand: ['breakwater'] }).choose();
    expect([t.P(0).magnet, t.s.decision?.kind, t.ids(0, 'memory')]).toEqual([false, 'endSet', ['tidewall']]);
    expect(end({ hand: ['breakwater'] }).s.decision?.kind).toBe('endSet');
    expect(end({ hand: ['breakwater'], memory: ['tidewall'], magnet: true }).s.decision?.kind).toBe('endSet');
  });
  it('lasts until his next turn', () => {
    const t = end({ memory: ['tidewall'] }).choose('tidewall').resolve();
    while (!(t.s.decision?.kind === 'main' && t.s.active === 0)) {
      if (t.s.decision?.kind === 'main') t.endTurn(); else if (t.s.decision?.kind === 'endSet') t.do({ t: 'set', uid: null }); else t.pass();
    }
    expect(t.P(0).magnet).toBe(true);
  });
  it('comes off when their attack hits him, but not when he blocks it all', () => {
    const hit = under('spark-strike', { magnet: true }).play('spark-strike').resolve();
    expect(hit.P(1).magnet).toBe(false);
    const full = under('spark-strike', { magnet: true, hand: ['tidewall', 'low-tide'] }).play('spark-strike').block('tidewall', 'low-tide').resolve();
    expect(full.P(1).magnet).toBe(true);
  });
  it('says why it is not a main phase move', () => {
    expect(paul({ memory: ['tidewall'] }).whyAbility('magnetize')).toBe('timing');
  });
});

describe('Tidal Breaker', () => {
  it('is an Action for 3 Memory: Grab 6', () => {
    const t = paul({ memory: water }).super('tidal-breaker').pass();
    expect(t.s.decision).toMatchObject({ kind: 'respond', p: 1 });
    t.resolve();
    expect([t.P(1).mettle, t.P(0).memory.length, t.P(0).stood]).toEqual([14, 0, false]);
  });
  it('can be countered, and needs him standing', () => {
    const t = paul({ memory: water, hand: ['coil-slam', ...plasma], magnet: true }, { hand: ['flash-step', 'clotting-guard'] }).super('tidal-breaker').pass().play('flash-step').resolve();
    expect([t.P(1).mettle, t.P(0).magnet, t.whyAbility('tidal-breaker')]).toEqual([20, false, 'rested']);
  });
});

describe("Paul's attacks", () => {
  it('Shock Strike makes their Reactions cost 1 more', () => {
    const go = (attack: string, hand: string[]) => paul({ hand: [attack, ...plasma, ...water] }, { hand }).play(attack).block().pass();
    expect(go('shock-strike', ['clotting-guard', 'scorch-cut']).why('clotting-guard')).toBe('pitch');
    expect(go('shock-strike', ['clotting-guard', 'scorch-cut', 'low-slash']).why('clotting-guard')).toBeNull();
    expect(go('riptide-hold', ['clotting-guard', 'scorch-cut']).why('clotting-guard')).toBeNull();
  });
  it('Static Cling makes the next Grab 1 cheaper, never free', () => {
    const t = paul({ hand: ['static-cling', 'faraday-guard', 'magnetar-drop', 'charge-field', 'charge-cycle'], memory: [...water, 'breakwater', 'rip-current'] }).play('static-cling', 'hand', { pitch: ['faraday-guard'] }).resolve();
    expect(t.P(0).turn.grab.less).toBe(1);
    t.chainLink().play('magnetar-drop');
    expect(t.ids(0, 'hand')).toEqual([]);
    expect(t.P(0).turn.grab.less).toBe(0);
  });
  it('Polar Palm shows him their hand when it connects', () => {
    const t = paul({ hand: ['polar-palm', ...plasma], memory: ['breakwater'] }, { hand: ['clotting-guard', 'flash-step'] }).play('polar-palm').block('clotting-guard').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'lookHand', p: 0, max: 0 });
  });
  it('Rip Current is Flowing, counted live', () => {
    const atk = (hand: string[]) => currentAtk(paul({ hand: ['rip-current', 'tidewall', ...hand] }).play('rip-current', 'hand', { pitch: ['tidewall'] }).s);
    expect([atk(['low-tide', 'slack-water']), atk(['low-tide', 'slack-water', 'breakwater'])]).toEqual([5, 7]);
  });
  it('Riptide Hold Recalls 1 only if they blocked from hand', () => {
    const go = (...b: string[]) => paul({ hand: ['riptide-hold', ...water], memory: ['magnetar-drop'] }, { hand: ['clotting-guard'] }).play('riptide-hold').block(...b).resolve();
    const t = go('clotting-guard');
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'recall', min: 1, max: 1 });
    t.choose('magnetar-drop');
    expect(t.ids(0, 'hand')).toContain('magnetar-drop');
    expect(go().s.decision?.kind).toBe('main');
  });
  it('Breakwater Banks when it is fully blocked', () => {
    const go = (...b: string[]) => paul({ hand: ['breakwater', ...water], memory: ['magnetar-drop'] }, { hand: ['clotting-guard', 'nightfall-guard', 'fade-out'] }).play('breakwater').block(...b).resolve();
    expect(go('clotting-guard', 'nightfall-guard', 'fade-out').ids(0, 'memory')).toContain('shock-strike');
    expect(go().ids(0, 'memory')).not.toContain('shock-strike');
  });
  it('Drag Under gives +2 ATK, and Recalls after a hand block', () => {
    const t = paul({ hand: ['rip-current', 'drag-under', 'tidewall', 'low-tide'], memory: ['magnetar-drop'] }, { hand: ['clotting-guard'] })
      .play('rip-current', 'hand', { pitch: ['low-tide'] }).block('clotting-guard').play('drag-under').pass().pass();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'recall' });
    expect(currentAtk(t.s)).toBe(7);
  });
});

describe("Paul's Reactions and guards", () => {
  it('Surge Breaker counters an Action, then Swaps', () => {
    const t = new Table([P, P], { deck: deckP, hand: ['coil-slam', ...plasma] }, { deck: deckP, hand: ['surge-breaker', 'charge-field', 'low-tide'], memory: ['breakwater'] })
      .play('coil-slam').pass().play('surge-breaker').pass().pass();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'swapHand', p: 1 });
    t.choose().resolve();
    expect([t.P(1).mettle, t.ids(0, 'grave')]).toEqual([18, ['coil-slam']]);
  });
  it('Arc counters a Reaction, so his Grab lands', () => {
    const t = paul({ hand: ['magnetar-drop', ...plasma, 'surge-breaker', 'charge-field'] }, { hand: ['flash-step', 'clotting-guard'] })
      .play('magnetar-drop', 'hand', { pitch: plasma }).pass().play('flash-step').play('surge-breaker').resolve();
    expect([t.P(1).mettle, t.ids(1, 'grave')]).toEqual([14, ['flash-step']]);
  });
  it('Arc needs something of theirs to counter, and attacks do not count', () => {
    expect(under('spark-strike', { hand: ['surge-breaker', 'tidewall'] }).play('spark-strike').block().pass().why('surge-breaker')).toBe('target');
  });
  it('Arc picks a target when there is more than one', () => {
    const u = new Table([P, P], { deck: deckP, hand: ['coil-slam', ...plasma, 'surge-breaker', 'charge-field'] }, { deck: deckP, hand: ['surge-breaker', 'charge-field', 'surge-breaker', 'charge-cycle'] })
      .play('coil-slam', 'hand', { pitch: ['faraday-guard', 'charge-cycle'] }).pass().play('surge-breaker').play('surge-breaker').play('surge-breaker');
    // The other player's second Arc could hit the Grab or the Arc answering theirs.
    expect(u.s.decision).toMatchObject({ kind: 'choose', key: 'arc', p: 1, min: 1, max: 1 });
    const [latest, grab] = u.s.decision!.kind === 'choose' ? u.s.decision!.options : [];
    expect([latest, grab].map((o) => u.s.stack.find((i) => String(i.id) === o)!.src)).toEqual(['surge-breaker', 'coil-slam']);
    u.choose(grab!);
    expect(String(u.s.stack.at(-1)!.target)).toBe(grab);
  });
  it('Breaker Lariat is an Arc from Memory', () => {
    const t = paul({ hand: ['coil-slam', ...plasma, 'shock-strike'], memory: ['breaker-lariat'] }, { hand: ['flash-step', 'clotting-guard'] })
      .play('coil-slam', 'hand', { pitch: ['faraday-guard', 'charge-cycle'] }).pass().play('flash-step').memory('breaker-lariat', ['shock-strike']).resolve();
    expect([t.P(1).mettle, t.ids(0, 'grave')]).toEqual([17, expect.arrayContaining(['breaker-lariat'])]);
  });
  it("Faraday Guard's Perfect Guard keeps the attacker down", () => {
    const t = under('spark-strike', { hand: ['faraday-guard', 'coil-slam', 'tidewall'] }).play('spark-strike').block('tidewall').pass().play('faraday-guard').resolve();
    expect([t.P(0).turn.cantStand, t.whyAbility('shadowstep')]).toEqual([true, 'blocked']);
    const no = under('heavy-slash', { hand: ['faraday-guard', 'coil-slam'] }).play('heavy-slash').block().pass().play('faraday-guard').resolve();
    expect(no.P(0).turn.cantStand).toBe(false);
  });
  it('Low Tide Swaps on a Perfect Guard', () => {
    const t = under('spark-strike', { hand: ['low-tide', 'slack-water', 'tidewall', 'coil-slam'], memory: ['magnetar-drop'] }).play('spark-strike').block('tidewall').pass().play('low-tide').pass().pass();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'swapHand', p: 1, max: 1 });
  });
  it('Tidewall is Flowing', () => {
    const def = (hand: string[]) => {
      const t = under('spark-strike', { hand: ['tidewall', 'low-tide', ...hand] }).play('spark-strike').block().pass().play('tidewall', 'hand', { pitch: ['low-tide'] }).pass().pass();
      return t.last('resolve').def;
    };
    expect([def(['breakwater']), def(['breakwater', 'coil-slam', 'slack-water'])]).toEqual([5, 7]);
  });
});

describe("Paul's Instants", () => {
  it('Charge Cycle draws, then Banks', () => {
    const t = paul({ hand: ['charge-cycle'] }).play('charge-cycle');
    expect([t.ids(0, 'hand'), t.ids(0, 'memory')]).toEqual([['shock-strike'], ['ripple-strike']]);
  });
  it('Slack Water Swaps up to 2', () => {
    const t = paul({ hand: ['slack-water', 'tidewall', 'low-tide'], memory: ['magnetar-drop', 'breakwater'] }).play('slack-water');
    expect(t.s.decision).toMatchObject({ key: 'swapHand', min: 0, max: 2 });
    t.choose('tidewall', 'low-tide'); // Only two cards to take, so nothing more to ask.
    expect(t.ids(0, 'hand')).toEqual(['magnetar-drop', 'breakwater']);
  });
});

describe("Paul's arenas", () => {
  it('Power Station Banks 1 when an Action resolves, but not for Magnetize', () => {
    const t = inArena(paul({ hand: ['magnetar-drop', ...plasma], memory: ['breakwater'] }), 'power-station').play('magnetar-drop').resolve();
    expect(t.ids(0, 'memory')).toContain('shock-strike');
    const u = inArena(paul({ memory: ['breakwater'] }), 'power-station').endTurn().choose('breakwater').resolve();
    expect(u.ids(0, 'memory')).toEqual([]);
  });
  it('Charged Cage hurts whoever got countered', () => {
    const t = inArena(paul({ hand: ['coil-slam', ...plasma] }, { hand: ['flash-step', 'clotting-guard'] }), 'charged-cage').play('coil-slam').pass().play('flash-step').resolve();
    // Flash Step deals 1 of its own.
    expect(t.P(0).mettle).toBe(18 - 2);
  });
});

it('a bomb that hits Paul shakes his magnet off too', () => {
  const t = new Table([T, P], { deck: ['flare-strike'], memory: ['updraft'], bombs: [{ id: 'firecracker', fuse: 1 }] }, { deck: deckP, magnet: true }).ability('short-fuse').resolve();
  expect(t.P(1).magnet).toBe(false);
});
