import { define } from '../define';
import { minionsOf } from '../../engine/minions';

export const BRIE = define({
  'mother-dough': { text: ['While this is in your wall, Rise costs no Memory.'], freeRise: true },
  'crown-loaf': { text: ['Your other minions get +1 ATK.'], leads: 1 },
  'hot-cross-bun': { text: ['Its attacks have Guard Crush 1.'], guardCrush: 1 },
  'twist-roll': { text: ['On hit: Prep 1.'], onHit: [{ op: 'prep', n: 1 }] },
  'rye-roll': { text: ['When this attacks, gain 1 Mettle.'], onPlay: [{ op: 'gain', n: 1 }] },
  'hearth-strike': {
    text: ['Momentum: this attack gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p === 0 ? 1 : 0].mettle < s.players[p].mettle ? 2 : 0),
  },
  'grain-strike': {
    text: ['When you play this, put up to 2 cards from your graveyard on the bottom of your deck.'],
    onPlay: [{ op: 'graveToDeck', max: 2 }],
  },
  knead: { text: ['When you play this, Prep 1. On hit: Teleport.'], onPlay: [{ op: 'prep', n: 1 }], onHit: [{ op: 'stand', reason: 'teleport' }] },
  'rolling-pin': {
    text: ['This attack gets +1 ATK for each of your minions (max +3).'],
    atk: ({ s, p }) => Math.min(3, minionsOf(s, p).length),
  },
  'twice-baked': { text: ['On hit: stand each of your minions.'], onHit: [{ op: 'standMinions' }] },
  'bakers-dozen': { text: ['Guard Crush 2. On hit: you may Rise one more time this turn.'], guardCrush: 2, onHit: [{ op: 'moreRise', n: 1 }] },
  'bench-rest': { text: ['Put a minion from your hand into an empty wall slot, rested.'], resolve: [{ op: 'benchMinion' }] },
  preheat: { text: ['This turn, you may Rise one more time.'], resolve: [{ op: 'moreRise', n: 1 }] },
  'batch-prep': {
    text: ['Look at the top 3 cards of your deck. Put any of them into your graveyard and the rest back in any order.'],
    resolve: [{ op: 'sortTop', n: 3 }],
  },
  yeast: {
    text: ['Bank 1.', "◆ Static: in your End step, one minion of your choice doesn't go Stale."],
    resolve: [{ op: 'topToMemory' }],
    memory: { timing: 'static', pitch: [], ops: [] },
  },
  sift: { text: ['Prep 1, then draw a card.'], resolve: [{ op: 'prep', n: 1 }, { op: 'draw', n: 1 }] },
  'oven-mitt': { text: ['Perfect Guard: Prep 1.'], perfectGuard: [{ op: 'prep', n: 1 }] },
  'hard-crust': { text: ['Perfect Guard: put a minion card from your graveyard into your hand.'], perfectGuard: [{ op: 'salvage' }] },
});
