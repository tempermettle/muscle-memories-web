import { define } from '../define';

export const ARIELLE = define({
  'gale-strike': {
    text: ['Opening: this attack gets +3 ATK.'],
    atk: ({ s, p }) => (s.players[p].turn.hit ? 3 : 0),
  },
  swoop: {
    text: ['On hit: the next attack you declare this turn gets +2 ATK.'],
    onHit: [{ op: 'next', atk: 2 }],
  },
  flyby: {
    text: ['On connect: you may put a card from your hand face down into your wall.'],
    onConnect: [{ op: 'handToWall', min: 0, max: 1 }],
  },
  'whirl-cut': {
    text: ['If you declared 2 or more other attacks this turn, this attack gets +4 ATK.'],
    atk: ({ s, p }) => (s.players[p].turn.attacks >= 3 ? 4 : 0),
  },
  freefall: {
    text: ['If your wall is empty, this attack gets +3 ATK.'],
    atk: ({ s, p }) => (s.players[p].wall.length === 0 ? 3 : 0),
  },
  'spiral-rend': {
    text: ['Guard Crush 2.', '◆ Reaction (attack), pitch 1 Air: the attack gets +2 ATK.'],
    guardCrush: 2,
    memory: { timing: 'attack', pitch: ['Air'], ops: [{ op: 'attackBonus', atk: 2 }] },
  },
  thermal: {
    text: ['The attack gets +2 ATK and Guard Crush 2.'],
    resolve: [{ op: 'attackBonus', atk: 2, guardCrush: 2 }],
  },
  'lift-off': {
    text: ['Draw a card. The next attack you declare this turn costs 1 less Startup.'],
    resolve: [{ op: 'draw', n: 1 }, { op: 'next', less: 1 }],
  },
  'slip-wind': {
    text: ['Counter a non-attack Action. Draw a card.'],
    counters: 'action',
    resolve: [{ op: 'counter' }, { op: 'draw', n: 1 }],
  },
  tailspin: {
    text: ['Perfect Guard: the first attack you declare next turn gets +2 ATK.'],
    perfectGuard: [{ op: 'nextTurnAttack', atk: 2 }],
  },
  'iron-strike': {
    text: ['After this attack resolves, put it into your Memory instead of your graveyard.'],
    goesTo: 'memory',
  },
  'hilt-bash': {
    text: ['On connect: look at the top card of your deck. You may put it on the bottom.'],
    onConnect: [{ op: 'lookTop' }],
  },
  'twin-edge': {
    text: ['If this attack is fully blocked, deal 1 damage to the defending fighter.'],
    onFull: [{ op: 'damage', to: 'opp', n: 1 }],
  },
  plunge: { text: ['Guard Crush 1. On hit: Rattle 1.'], guardCrush: 1, onHit: [{ op: 'rattle', n: 1 }] },
  'full-weight': {
    text: ['If you have 3 or more cards in your wall, this attack gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p].wall.length >= 3 ? 2 : 0),
  },
  whetstone: {
    text: ['The next attack you declare this turn gets +2 ATK. If it is fully blocked, draw a card.'],
    resolve: [{ op: 'next', atk: 2, drawIfFull: 1 }],
  },
  'dead-weight': {
    text: ['Counter a non-attack Action. Put up to 2 cards from your graveyard on the bottom of your deck.'],
    counters: 'action',
    resolve: [{ op: 'counter' }, { op: 'graveToDeck', max: 2 }],
  },
  'scabbard-draw': {
    text: ['Draw 2 cards, then put a card from your hand face down into your wall.'],
    resolve: [{ op: 'draw', n: 2 }, { op: 'handToWall', min: 1, max: 1 }],
  },
  'ground-brace': {
    text: ['Perfect Guard: put a card from your hand face down into your wall.'],
    perfectGuard: [{ op: 'handToWall', min: 1, max: 1 }],
  },
  'anvil-guard': { text: [] },
});
