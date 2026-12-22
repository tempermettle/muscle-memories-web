import { describe, expect, it } from 'vitest';
import { CARDS, isReady } from '../cards/effects';
import { DATA } from '../cards/library';
import { ABILITIES } from '../engine/heroes';
import type { FormatId } from '../engine';
import { ABILITY_TEXT, RULE_TEXT, heroRules, remindAbility, remindCard, remindWords } from './reminders';

describe('reminder text', () => {
  it('covers every ability, in one or two short sentences', () => {
    expect(Object.keys(ABILITY_TEXT).sort()).toEqual(ABILITIES.map((a) => a.id).sort());
    for (const a of ABILITIES) for (const f of ['memento', 'instinct', 'nostalgia'] as FormatId[]) {
      const t = remindAbility(a.id, f);
      expect(t, a.id).not.toMatch(/[{}]/);
      expect(t.length, a.id).toBeLessThanOrEqual(100);
    }
  });
  it('covers every printed rule of every hero you can play', () => {
    for (const h of DATA.heroes.filter((x) => isReady(x.id))) for (const f of ['memento', 'instinct', 'nostalgia'] as FormatId[]) {
      for (const r of heroRules(h.id, f)) expect(r.reminders.length, `${h.name}: ${r.rule}`).toBeGreaterThan(0);
    }
  });
  it('carries no number of its own', () => {
    const texts = [...Object.values(ABILITY_TEXT), ...Object.values(RULE_TEXT).flat().flatMap(([, xs]) => xs)];
    for (const t of texts) expect(t).not.toMatch(/\d/);
  });
  it('reads numbers from the ability and the card', () => {
    expect(remindAbility('sanzu-crossing', 'memento')).toContain('Deal 1 damage, 3 times');
    expect(remindAbility('sanzu-crossing', 'instinct')).toContain('Deal 1 damage, 3 times');
    expect(remindAbility('sanzu-crossing', 'nostalgia')).toContain('Deal 2 damage, 3 times');
    expect(remindWords('Guard Crush 2. On hit: Bank 1.')).toEqual([
      { word: 'Guard Crush 2', text: 'At most 2 cards can block this.' },
      { word: 'On hit', text: 'Works if any damage gets through.' },
      { word: 'Bank 1', text: 'Put the top card of your deck into your Memory.' },
    ]);
  });
  it('leaves no blank on any card', () => {
    for (const id of Object.keys(CARDS)) for (const r of remindCard(id)) expect(`${id}: ${r.text}`).not.toMatch(/that (much|many) |\bN\b/);
  });
});
