import { define } from '../define';

export const DREW = define({
  'spark-strike': {
    text: ['When you play this, deal 1 damage to the opposing fighter.'],
    onPlay: [{ op: 'damage', to: 'opp', n: 1 }],
  },
  'fade-strike': { text: ['On hit: Rattle 1.'], onHit: [{ op: 'rattle', n: 1 }] },
  'rushing-fang': { text: ['On hit: stand.'], onHit: [{ op: 'stand', reason: 'card' }] },
  'phantom-clone': { text: ['On hit: Null.'], onHit: [{ op: 'null' }] },
  'vaulting-kick': {
    text: ['If the opponent has 2 or more cards in their wall, this attack gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p === 0 ? 1 : 0].wall.length >= 2 ? 2 : 0),
  },
  'ashen-edge': {
    text: ['On hit: put the top card of your deck into your Memory.'],
    onHit: [{ op: 'topToMemory' }],
  },
  'umbral-rend': {
    text: ["On hit: put a random card from the opponent's wall on the bottom of their deck."],
    onHit: [{ op: 'wallToTheirDeck' }],
  },
  'scorch-cut': { text: [] },
  'long-slash': {
    text: ['Adapt: choose one. This attack gets +2 ATK; or on hit, the next card without Recovery you play this turn costs 1 less Startup.'],
    adapt: [
      { label: 'This attack gets +2 ATK', atk: 2 },
      { label: 'On hit, your next card without Recovery costs 1 less Startup', onHit: [{ op: 'noRecoveryLess', n: 1 }] },
    ],
  },
  'heavy-slash': {
    text: ['◆ Instant: the next attack you declare this turn gets +2 ATK.'],
    memory: { timing: 'instant', pitch: [], ops: [{ op: 'next', atk: 2 }] },
  },
  'crimson-cleave': {
    text: ['Guard Crush 2.', '◆ Reaction (defence): one of your blocking cards gets +2 DEF.'],
    guardCrush: 2,
    memory: {
      timing: 'defence', pitch: [], ops: [{ op: 'blockerBonus', def: 2 }],
      blocked: ({ s }) => (s.combat?.blockers.length ? null : 'you have no blocking card'),
    },
  },
  'low-slash': {
    text: ['On hit: your next Chain Link this turn costs 1 less Memory.'],
    onHit: [{ op: 'chainLess', n: 1 }],
  },
  'flash-step': {
    text: ["Counter a non-attack Action. Deal 1 damage to its player's fighter."],
    counters: 'action',
    resolve: [{ op: 'counter' }, { op: 'damage', to: 'opp', n: 1 }],
  },
  'frenzied-slash': {
    text: ['Follow-up: this attack gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p].turn.attacks >= 2 ? 2 : 0),
  },
  'lingering-cut': {
    text: ['Guard Crush 1.', '◆ Instant, pitch 1 Void: Null.'],
    guardCrush: 1,
    memory: {
      timing: 'instant', pitch: ['Void'], ops: [{ op: 'null' }],
      blocked: ({ s, p }) => (s.players[p === 0 ? 1 : 0].memory.length ? null : 'the opponent has no Memory to destroy'),
    },
  },
  hunger: {
    text: ['Put up to 2 cards from your hand into your Memory. Draw a card.'],
    resolve: [{ op: 'handToMemory', max: 2 }, { op: 'draw', n: 1 }],
  },
  'fade-out': {
    text: ['Counter a non-attack Action. Rattle 1.'],
    counters: 'action',
    resolve: [{ op: 'counter' }, { op: 'rattle', n: 1 }],
  },
  'nightfall-guard': {
    text: ['Perfect Guard: deal 2 damage to the attacking fighter.'],
    perfectGuard: [{ op: 'damage', to: 'opp', n: 2 }],
  },
  'hollow-guard': { text: ['Perfect Guard: Null.'], perfectGuard: [{ op: 'null' }] },
  'clotting-guard': {
    text: ['Perfect Guard: put the top card of your deck into your Memory.'],
    perfectGuard: [{ op: 'topToMemory' }],
  },
});
