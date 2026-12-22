import { describe, expect, it } from 'vitest';
import { DATA } from '../cards/library';
import { viewFor } from '../engine';
import { Table } from '../engine/testkit';
import { Teller } from '../table/describe';
import { isQuiet, mark, tip, took, warning } from './coach';
import { TERMS, termFor } from './glossary';
import { turningPoints } from './review';

const A = 'arielle-salt';
const D = 'drew-blood';
const deck = ['swoop', 'flyby', 'plunge'];

describe('coach', () => {
  it('names a Chain Link when one would lead to another attack', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin', 'hilt-bash', 'whetstone'], memory: ['flyby', 'flyby', 'flyby'], deck, blade: false }, { deck: ['hunger'] }, { gearOff: [true, true] }).play('swoop').resolve();
    const x = tip(viewFor(t.s, 0), 0)!;
    expect(x.rule).toBe('chainLink');
    expect(took(x, { t: 'chainLink', memory: [] })).toBe(true);
    expect(took(x, { t: 'endTurn' })).toBe(false);
  });
  it('says nothing about standing when there is nothing left to swing', () => {
    const t = new Table([A, D], { hand: ['swoop', 'tailspin'], memory: ['flyby', 'flyby', 'flyby'], deck, blade: false }, { deck: ['hunger'] }, { gearOff: [true, true] }).play('swoop').resolve();
    expect(tip(viewFor(t.s, 0), 0)).toBeNull();
  });
  it('goes quiet after two good uses, and speaks up again after two slips', () => {
    let m = mark(mark({}, 'chainLink', true), 'chainLink', true);
    expect(isQuiet(m, 'chainLink')).toBe(true);
    m = mark(m, 'chainLink', false);
    expect(isQuiet(m, 'chainLink')).toBe(true);
    expect(isQuiet(mark(m, 'chainLink', false), 'chainLink')).toBe(false);
  });
  const facing = (hand: string[], mettle: number) => {
    const t = new Table([D, A], { hand: ['fade-strike', 'fade-out', 'hunger'], deck: ['hunger'] }, { hand, mettle, deck, blade: false }).play('fade-strike');
    return { v: viewFor(t.s, 1), t };
  };
  it('warns before blocking with your whole hand when one card fewer would do', () => {
    const { v, t } = facing(['anvil-guard', 'dead-weight', 'swoop'], 18);
    const all = t.P(1).hand;
    expect(warning(v, 1, { t: 'block', uids: all })?.rule).toBe('wholeHand');
    expect(warning(v, 1, { t: 'block', uids: all.slice(0, 2) })).toBeNull();
  });
  it('warns before taking a knockout you could stop, and only then', () => {
    const { v } = facing(['anvil-guard', 'dead-weight'], 5);
    expect(warning(v, 1, { t: 'block', uids: [] })?.rule).toBe('lethal');
    expect(warning(facing(['swoop'], 2).v, 1, { t: 'block', uids: [] })).toBeNull();
    expect(warning(facing(['anvil-guard'], 18).v, 1, { t: 'block', uids: [] })).toBeNull();
  });
  it('warns before spending your only answer to a Grab while magnetized', () => {
    const v = (hand: string[], magnet: boolean) => {
      const t = new Table(['paul-ariety', A], { hand: ['static-cling', 'faraday-guard'], magnet, deck: ['tidewall'] }, { hand, deck }).play('static-cling');
      return { v: viewFor(t.s, 1), one: { t: 'block' as const, uids: t.P(1).hand.slice(0, 1) } };
    };
    const at = (hand: string[], magnet: boolean) => { const x = v(hand, magnet); return warning(x.v, 1, x.one)?.rule ?? null; };
    expect([at(['slip-wind', 'swoop'], true), at(['slip-wind', 'swoop'], false), at(['slip-wind', 'dead-weight'], true), at(['swoop', 'slip-wind'], true)]).toEqual(['lastAnswer', null, null, null]);
  });
  it('warns before passing when a Defence Reaction would save you', () => {
    const { t } = facing(['anvil-guard', 'dead-weight'], 5);
    t.block().pass();
    expect(warning(viewFor(t.s, 1), 1, { t: 'pass' })?.rule).toBe('lethal');
  });
});

describe('glossary', () => {
  it('explains every keyword printed on a card, and nothing twice', () => {
    const text = DATA.cards.map((c) => [...c.text, c.memoryAbility ?? ''].join(' ')).join(' ');
    for (const k of Object.keys(DATA.keywords)) if (new RegExp(`\\b${k}\\b`).test(text)) expect(termFor(k), k).toBeDefined();
    expect(new Set(TERMS.map((t) => t.name)).size).toBe(TERMS.length);
    expect(termFor('Bedrock')).toBeUndefined(); // No card uses it.
    expect(termFor('Guard Crush 2')?.name).toBe('Guard Crush');
    for (const t of TERMS) expect(t.text, t.name).not.toMatch(/[{}\u2014]/);
  });
});

describe('review', () => {
  it('finds a big hit and says what would have stopped it', () => {
    const t = new Table([D, A], { hand: ['heavy-slash', 'flash-step', 'clotting-guard'], deck: ['hunger'] }, { hand: ['anvil-guard', 'dead-weight', 'swoop'], deck, blade: false });
    const start = t.s;
    const steps: { state: typeof t.s; events: typeof t.log }[] = [];
    const go = (f: () => void) => { const n = t.log.length; f(); steps.push({ state: t.s, events: t.log.slice(n) }); };
    go(() => t.play('heavy-slash'));
    go(() => t.block());
    while (t.s.combat) go(() => t.pass());
    const [x] = turningPoints(start, steps, new Teller(t.s, 1), 1);
    expect(x!.happened).toBe("Drew's Heavy Slash hit for 8.");
    expect(x!.instead).toBe('Anvil Guard and Dead Weight would have blocked all of it.');
  });
});
