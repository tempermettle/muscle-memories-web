import { describe, expect, it } from 'vitest';
import { CARDS } from '../cards/effects';
import { DATA, cardData } from '../cards/library';
import { currentAtk } from './combat';
import type { Side } from './position';
import { Table } from './testkit';
import type { DuelConfig } from './types';

const A = 'arielle-salt';
const D = 'drew-blood';
const N = 'anne-kerr';
// Plain fuel: cards to pitch and cards to sit in a deck.
const air = ['slip-wind', 'tailspin', 'lift-off'];
const earth = ['anvil-guard', 'whetstone', 'dead-weight'];
const fire = ['clotting-guard', 'flash-step', 'scorch-cut'];
const dark = ['fade-out', 'nightfall-guard', 'hollow-guard'];
const deckA = ['swoop', 'flyby', 'plunge', 'freefall'];
const deckD = ['spark-strike', 'fade-strike', 'rushing-fang', 'phantom-clone'];

const drew = (me: Side, foe: Side = {}, c?: Partial<DuelConfig>) =>
  new Table([D, A], { deck: deckD, ...me }, { deck: deckA, ...foe }, c);
const ari = (me: Side, foe: Side = {}, c?: Partial<DuelConfig>) =>
  new Table([A, D], { deck: deckA, blade: false, ...me }, { deck: deckD, ...foe }, c);

describe('card data', () => {
  it('has the printed text of every card that is built', () => {
    for (const [id, def] of Object.entries(CARDS)) {
      const c = cardData(id);
      expect(def.text, c.name).toEqual([...c.text, ...(c.memoryAbility ? [c.memoryAbility] : [])]);
    }
  });
  it('builds every card in both decks of every finished hero', () => {
    for (const h of DATA.heroes.filter((x) => [A, D, N, 'art-tillery', 'paul-ariety', 'brie-auche', 'cass-cade'].includes(x.id))) {
      for (const [id] of [...h.memento.deck, ...h.instinct.deck, ...h.nostalgia.deck]) expect(CARDS[id], id).toBeDefined();
    }
  });
  it('agrees with each card about its keywords and Guard Crush', () => {
    for (const [id, def] of Object.entries(CARDS)) {
      const words = cardData(id).text.join(' ');
      const gc = /(?:^|\. |^Its attacks have )Guard Crush (\d)/.exec(words);
      expect(def.guardCrush ?? null, id).toBe(gc ? Number(gc[1]) : null);
      expect(Boolean(def.perfectGuard), id).toBe(words.includes('Perfect Guard'));
      expect(Boolean(def.memory), id).toBe(cardData(id).memoryAbility !== null);
    }
  });
});

describe("Drew's cards", () => {
  it('Spark Strike deals 1 when played, then 6', () => {
    const t = drew({ hand: ['spark-strike', ...fire] });
    t.play('spark-strike');
    expect(t.P(1).mettle).toBe(17);
    expect(t.resolve().P(1).mettle).toBe(11);
  });
  it('Fade Strike rattles a hand card into the wall on hit, but not when fully blocked', () => {
    const t = drew({ hand: ['fade-strike', ...dark] }, { hand: ['swoop'] }).play('fade-strike').resolve();
    expect([t.ids(1, 'hand'), t.ids(1, 'wall')]).toEqual([[], ['swoop']]);
    const u = drew({ hand: ['fade-strike', ...dark] }, { hand: ['plunge', 'gale-strike', 'swoop'] });
    u.play('fade-strike').block('plunge', 'gale-strike').resolve();
    expect(u.P(1).mettle).toBe(18);
    expect(u.ids(1, 'wall')).toEqual([]);
  });
  it('Rattle does nothing when the wall is full', () => {
    const t = drew({ hand: ['fade-strike', ...dark] }, { hand: ['swoop'], wall: ['flyby', 'flyby', 'flyby', 'flyby'] });
    t.play('fade-strike').resolve();
    expect(t.ids(1, 'hand')).toEqual(['swoop']);
  });
  it('Rushing Fang stands on hit, only on hit', () => {
    const t = drew({ hand: ['rushing-fang', ...fire] }).play('rushing-fang').resolve();
    expect(t.P(0).stood).toBe(true);
    const u = drew({ hand: ['rushing-fang', ...fire] }, { hand: ['anvil-guard'] }).play('rushing-fang').block('anvil-guard').resolve();
    expect(u.P(0).stood).toBe(false);
  });
  it('Phantom Clone Nulls a card you pick', () => {
    const t = drew({ hand: ['phantom-clone', ...dark] }, { memory: ['swoop', 'flyby'] }).play('phantom-clone').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'null', p: 0 });
    t.choose('flyby');
    expect([t.ids(1, 'memory'), t.ids(1, 'grave')]).toEqual([['swoop'], ['flyby']]);
  });
  it('Vaulting Kick gets +2 against 2 or more wall cards', () => {
    const atk = (wall: string[]) => currentAtk(drew({ hand: ['vaulting-kick', ...dark] }, { wall }).play('vaulting-kick').s);
    expect([atk(['swoop']), atk(['swoop', 'flyby'])]).toEqual([5, 7]);
  });
  it('Ashen Edge fills Memory from the deck on hit', () => {
    const t = drew({ hand: ['ashen-edge', ...fire] }).play('ashen-edge').resolve();
    expect(t.ids(0, 'memory')).toContain('spark-strike');
  });
  it('Umbral Rend puts a wall card on the bottom of its deck', () => {
    const t = drew({ hand: ['umbral-rend', ...dark] }, { wall: ['swoop'] }).play('umbral-rend').resolve();
    expect(t.ids(1, 'wall')).toEqual([]);
    expect(t.ids(1, 'deck').at(-1)).toBe('swoop');
  });
  it('Scorch Cut hits for 7 and needs 2 Recovery', () => {
    expect(drew({ hand: ['scorch-cut', 'flash-step'] }).why('scorch-cut')).toBe('recovery');
    const t = drew({ hand: ['scorch-cut', 'flash-step'], memory: ['hunger'] }).play('scorch-cut').resolve();
    expect(t.P(1).mettle).toBe(11);
    expect(t.ids(0, 'memory')).toEqual([]);
  });
  it('Long Slash adapts: +2 ATK, or a discount on hit', () => {
    const start = () => drew({ hand: ['long-slash', ...fire, 'fade-strike', 'fade-out'], memory: ['hunger', 'hunger'] })
      .play('long-slash', 'hand', { pitch: ['clotting-guard', 'flash-step'], memory: ['hunger'] });
    // 3 Blood after paying: +2.
    expect(currentAtk(start().choose('0').s)).toBe(6 + 2 + 2);
    const t = start().choose('1');
    expect(currentAtk(t.s)).toBe(6 + 2);
    t.resolve().chainLink().play('fade-strike');
    expect(t.P(0).memory.length).toBe(1); // Startup 2, less 1.
  });
  it('Heavy Slash hits for 8, and its ◆ gives the next attack +2', () => {
    const t = drew({ hand: ['rushing-fang', ...fire], memory: ['heavy-slash'] }).memory('heavy-slash');
    expect(t.ids(0, 'grave')).toEqual(['heavy-slash']);
    expect(currentAtk(t.play('rushing-fang').s)).toBe(8);
    expect(drew({ hand: ['heavy-slash', ...fire] }).play('heavy-slash').resolve().P(1).mettle).toBe(10);
  });
  it('Crimson Cleave lets 2 cards block, and its ◆ adds 2 DEF to a blocker', () => {
    const t = drew({ hand: ['crimson-cleave', ...fire] }, { hand: ['swoop', 'flyby', 'plunge'] }).play('crimson-cleave');
    expect(t.s.decision).toMatchObject({ kind: 'block', limit: 2 });
    const u = ari({ hand: ['gale-strike', ...air] }, { hand: ['scorch-cut'], memory: ['crimson-cleave'] });
    u.play('gale-strike').block('scorch-cut').pass().memory('crimson-cleave').resolve();
    expect(u.P(1).mettle).toBe(20 - (7 - 6));
    const v = ari({ hand: ['gale-strike', ...air] }, { hand: ['scorch-cut'], memory: ['crimson-cleave'] }).play('gale-strike').block().pass();
    expect(v.why('crimson-cleave', 'memory')).toBe('useless');
  });
  it('Low Slash makes the next Chain Link cost 1 less', () => {
    const t = drew({ hand: ['low-slash', 'fade-out'], memory: ['hunger', 'hunger'] }).play('low-slash').resolve();
    expect(t.whyChain()).toBe(null);
    t.chainLink();
    expect([t.P(0).stood, t.P(0).memory.length]).toEqual([true, 0]);
  });
  it('Flash Step counters an Action and deals 1 to its player', () => {
    const t = ari({ hand: ['swoop'], blade: false }, { hand: ['flash-step', 'scorch-cut'] }).ability('refuel').pass().play('flash-step').resolve();
    expect([t.P(0).mettle, t.P(0).blade, t.count('counter')]).toEqual([17, false, 1]);
    expect(t.whyChain()).toBe('chain'); // A countered Action doesn't open a Chain Link.
  });
  it('Frenzied Slash gets +2 after an earlier attack', () => {
    const t = drew({ hand: ['rushing-fang', 'frenzied-slash', ...fire] }).play('rushing-fang', 'hand', { pitch: ['flash-step'] }).resolve().play('frenzied-slash');
    expect(currentAtk(t.s)).toBe(8);
    expect(currentAtk(drew({ hand: ['frenzied-slash', ...fire] }).play('frenzied-slash').s)).toBe(6);
  });
  it('Lingering Cut lets 1 card block, and its ◆ pitches a Void card to Null', () => {
    expect(drew({ hand: ['lingering-cut', ...dark] }, { hand: ['swoop', 'flyby'] }).play('lingering-cut').s.decision).toMatchObject({ limit: 1 });
    const t = drew({ hand: ['fade-out'], memory: ['lingering-cut'] }, { memory: ['swoop'] }).memory('lingering-cut', ['fade-out']);
    expect([t.ids(1, 'memory'), t.ids(0, 'memory'), t.ids(0, 'grave')]).toEqual([[], ['fade-out'], ['lingering-cut']]);
    expect(drew({ hand: ['flash-step'], memory: ['lingering-cut'] }, { memory: ['swoop'] }).why('lingering-cut', 'memory')).toBe('pitch');
  });
  it('Hunger puts up to 2 hand cards into Memory, then draws', () => {
    const t = drew({ hand: ['hunger', 'fade-out', 'scorch-cut', 'low-slash'] }).play('hunger', 'hand', { pitch: ['fade-out'] });
    t.choose('scorch-cut', 'low-slash');
    expect([t.ids(0, 'memory'), t.ids(0, 'hand')]).toEqual([['fade-out', 'scorch-cut', 'low-slash'], ['spark-strike']]);
    expect(t.s.decision?.kind).toBe('main');
  });
  it('Fade Out counters an Action and Rattles', () => {
    const t = ari({ hand: ['swoop'] }, { hand: ['fade-out', 'hunger'] }).ability('refuel').pass().play('fade-out').resolve();
    expect([t.ids(0, 'wall'), t.P(0).wall[0]!.faceUp, t.count('counter')]).toEqual([['swoop'], false, 1]);
  });
  it('Nightfall, Hollow and Clotting Guard pay off only on a Perfect Guard', () => {
    const guard = (id: string, pay: string, blockers: string[]) => {
      const t = ari({ hand: ['swoop', 'tailspin'], memory: ['flyby'] }, { hand: [id, pay, ...blockers] });
      return t.play('swoop').block(...blockers).pass().play(id, 'hand', { pitch: [pay] }).resolve();
    };
    const n = guard('nightfall-guard', 'fade-out', ['rushing-fang']);
    expect([n.P(0).mettle, n.P(1).mettle, n.count('perfectGuard')]).toEqual([16, 20, 1]);
    const miss = guard('nightfall-guard', 'fade-out', []);
    expect([miss.P(0).mettle, miss.P(1).mettle, miss.count('perfectGuard')]).toEqual([18, 19, 0]);
    const h = guard('hollow-guard', 'fade-out', ['rushing-fang']);
    expect(h.s.decision).toMatchObject({ kind: 'choose', key: 'null', p: 1 });
    expect(guard('clotting-guard', 'flash-step', []).ids(1, 'memory')).toEqual(['flash-step', 'spark-strike']);
  });
});

describe("Arielle's cards", () => {
  it('Gale Strike gets +3 once an attack has dealt damage this turn', () => {
    const t = ari({ hand: ['gale-strike', ...air] }).play('gale-strike');
    expect(currentAtk(t.s)).toBe(7);
    const u = ari({ hand: ['swoop', 'gale-strike', ...air], wall: ['flyby'] }).play('swoop').resolve().ability('anchor', ['flyby']).play('gale-strike');
    expect(currentAtk(u.s)).toBe(7 + 3 + 2); // Opening, and Swoop's +2.
  });
  it('Swoop gives the next attack +2 on hit', () => {
    const t = ari({ hand: ['swoop', 'hilt-bash', 'lift-off', 'anvil-guard'], wall: ['flyby'] }).play('swoop').resolve();
    expect(currentAtk(t.ability('anchor', ['flyby']).play('hilt-bash').s)).toBe(7);
  });
  it('Flyby may put a hand card face down into the wall on connect', () => {
    const t = ari({ hand: ['flyby', ...air, 'iron-strike'] }).play('flyby').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'handToWall', min: 0, max: 1 });
    t.choose('iron-strike');
    expect(t.P(0).wall).toMatchObject([{ faceUp: false }]);
  });
  it('Whirl Cut gets +4 after 2 other attacks', () => {
    const t = ari({ hand: ['swoop', 'hilt-bash', 'whirl-cut', ...air, 'anvil-guard'], wall: ['flyby', 'plunge'] });
    t.play('swoop').resolve().ability('anchor', ['flyby']).play('hilt-bash').resolve().choose().ability('anchor', ['plunge']).play('whirl-cut');
    expect(currentAtk(t.s)).toBe(11);
  });
  it('Freefall gets +3 with an empty wall', () => {
    expect(currentAtk(ari({ hand: ['freefall', ...air] }).play('freefall').s)).toBe(9);
    expect(currentAtk(ari({ hand: ['freefall', ...air], wall: ['swoop'] }).play('freefall').s)).toBe(6);
  });
  it('Spiral Rend has Guard Crush 2, and its ◆ gives an attack +2', () => {
    const t = ari({ hand: ['swoop', 'tailspin', 'slip-wind'], memory: ['spiral-rend'] }).play('swoop', 'hand', { pitch: ['tailspin'] });
    t.memory('spiral-rend', ['slip-wind']).resolve();
    expect(t.P(1).mettle).toBe(20 - 7);
    expect(ari({ hand: ['spiral-rend', ...air] }, { hand: ['hunger', 'hunger', 'hunger'] }).play('spiral-rend').s.decision).toMatchObject({ limit: 2 });
  });
  it('Thermal adds 2 ATK, and its Guard Crush sends extra blockers back', () => {
    const t = ari({ hand: ['gale-strike', 'thermal', ...air] }, { hand: ['scorch-cut', 'hunger', 'fade-out'] });
    t.play('gale-strike', 'hand', { pitch: ['slip-wind', 'tailspin'] }).block('scorch-cut', 'hunger', 'fade-out').play('thermal').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'keepBlockers', p: 1, min: 2, max: 2 });
    t.choose('scorch-cut', 'hunger');
    expect([t.P(1).mettle, t.ids(1, 'hand')]).toEqual([20 - (9 - 8), ['fade-out']]);
  });
  it('Lift Off draws and makes the next attack cost 1 less, never below 1', () => {
    const t = ari({ hand: ['lift-off', 'gale-strike', 'swoop', 'slip-wind', 'tailspin'] }).play('lift-off');
    expect(t.ids(0, 'hand')).toContain('swoop');
    t.play('gale-strike');
    expect(t.P(0).memory.length).toBe(1);
    const u = ari({ hand: ['lift-off', 'swoop', 'slip-wind'] }).play('lift-off').play('swoop');
    expect(u.P(0).memory.length).toBe(1);
  });
  it('Slip Wind counters an Action and draws', () => {
    const t = new Table([A, A], { deck: deckA, hand: ['swoop'], blade: false }, { deck: deckA, hand: ['slip-wind', 'tailspin'] });
    t.ability('refuel').pass().play('slip-wind').resolve();
    expect([t.ids(1, 'hand'), t.count('counter')]).toEqual([['swoop'], 1]);
  });
  it('Tailspin saves +2 for the first attack of your next turn', () => {
    const t = drew({ hand: ['phantom-clone', 'fade-out'] }, { hand: ['tailspin', 'slip-wind', 'swoop', 'lift-off'], blade: false });
    t.play('phantom-clone').block().pass().play('tailspin', 'hand', { pitch: ['slip-wind'] }).resolve();
    expect(t.count('perfectGuard')).toBe(1);
    t.nextTurn();
    expect(currentAtk(t.play('swoop', 'hand', { pitch: ['lift-off'] }).s)).toBe(7);
  });
  it('Iron Strike goes to Memory once it resolves', () => {
    const t = ari({ hand: ['iron-strike', ...earth] }).play('iron-strike').resolve();
    expect([t.ids(0, 'memory').at(-1), t.ids(0, 'grave')]).toEqual(['iron-strike', []]);
  });
  it('Hilt Bash looks at the top card on connect, even when blocked', () => {
    const t = ari({ hand: ['hilt-bash', 'anvil-guard'] }, { hand: ['clotting-guard'] }).play('hilt-bash').block('clotting-guard').resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'lookTop' });
    t.choose('swoop');
    expect(t.ids(0, 'deck')).toEqual(['flyby', 'plunge', 'freefall', 'swoop']);
  });
  it('Twin Edge deals 1 when fully blocked', () => {
    const t = ari({ hand: ['twin-edge', ...earth] }, { hand: ['clotting-guard', 'hunger'] }).play('twin-edge').block('clotting-guard', 'hunger').resolve();
    expect(t.P(1).mettle).toBe(19);
  });
  it('Plunge lets 1 card block and Rattles on hit', () => {
    const t = ari({ hand: ['plunge', ...earth] }, { hand: ['hunger', 'fade-out'] }).play('plunge');
    expect(t.s.decision).toMatchObject({ limit: 1 });
    t.block('hunger').resolve();
    expect([t.P(1).mettle, t.ids(1, 'wall')]).toEqual([18, ['fade-out']]);
  });
  it('Full Weight gets +2 with 3 or more wall cards', () => {
    const atk = (n: number) => currentAtk(ari({ hand: ['full-weight', ...earth], wall: deckA.slice(0, n) }).play('full-weight').s);
    expect([atk(2), atk(3)]).toEqual([8, 10]);
  });
  it('Whetstone gives +2, and a card if that attack is fully blocked', () => {
    const t = ari({ hand: ['whetstone', 'swoop', 'tailspin'] }, { hand: ['scorch-cut', 'hunger'] }).play('whetstone').play('swoop');
    expect(currentAtk(t.s)).toBe(7);
    expect(t.block('scorch-cut', 'hunger').resolve().ids(0, 'hand')).toEqual(['swoop']);
  });
  it('Dead Weight counters an Action and recycles up to 2 graveyard cards', () => {
    const t = new Table([A, A], { deck: deckA, hand: ['swoop'], blade: false }, { deck: deckA, hand: ['dead-weight', 'whetstone'], grave: ['plunge', 'flyby'] });
    t.ability('refuel').pass().play('dead-weight').resolve().choose('flyby', 'plunge');
    expect(t.ids(1, 'deck').slice(-2)).toEqual(['flyby', 'plunge']);
  });
  it('Scabbard Draw draws 2, then sets 1', () => {
    const t = ari({ hand: ['scabbard-draw', 'whetstone'] }).play('scabbard-draw').choose('flyby');
    expect([t.ids(0, 'hand'), t.ids(0, 'wall')]).toEqual([['swoop'], ['flyby']]);
  });
  it('Ground Brace sets a hand card on a Perfect Guard', () => {
    const t = drew({ hand: ['phantom-clone', 'fade-out'] }, { hand: ['ground-brace', 'whetstone', 'swoop', 'flyby'] });
    t.play('phantom-clone').block().pass().play('ground-brace', 'hand', { pitch: ['whetstone'] }).resolve();
    expect(t.s.decision).toMatchObject({ kind: 'choose', key: 'handToWall', p: 1, min: 1 });
    expect(t.choose('flyby').ids(1, 'wall')).toEqual(['flyby']);
  });
  it('Anvil Guard adds 6 DEF', () => {
    const t = drew({ hand: ['fade-strike', ...dark] }, { hand: ['anvil-guard', 'whetstone'] });
    t.play('fade-strike').block().pass().play('anvil-guard').resolve();
    expect(t.P(1).mettle).toBe(17);
  });
});
