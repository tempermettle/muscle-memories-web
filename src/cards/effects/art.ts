import { define } from '../define';

export const ART = define({
  'powder-keg': { text: [] },
  'cherry-bomb': { text: [] },
  firecracker: { text: ['On connect: draw a card.'], onConnect: [{ op: 'draw', n: 1 }] },
  'cluster-bomb': { text: ['On hit: each of your other bombs loses a counter.'], onHit: [{ op: 'tickAll' }] },
  pinwheel: { text: ['Guard Crush 1.'], guardCrush: 1 },
  flashbang: { text: ["Defence Reactions can't be played in response to this attack."], noDefence: true },
  thunderclap: { text: ["On connect: look at the defender's hand."], onConnect: [{ op: 'lookHand' }] },
  'smoke-bomb': { text: ['On connect: Rattle 1.'], onConnect: [{ op: 'rattle', n: 1 }] },
  'sticky-bomb': { text: ["This can't be passed back."], sticky: true },
  'flare-strike': {
    text: ['If this is the first attack you declared this turn, it gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p].turn.attacks === 1 ? 2 : 0),
  },
  'squall-strike': { text: ['Defence Reactions played in response to this attack give 2 less DEF.'], guardLess: 2 },
  'cinder-toss': { text: ['Burn: this attack gets +2 ATK.'], onPlay: [{ op: 'burn', then: [{ op: 'attackBonus', atk: 2 }] }] },
  downdraft: { text: ['Guard Crush 1. On hit: Teleport.'], guardCrush: 1, onHit: [{ op: 'stand', reason: 'teleport' }] },
  'blast-radius': {
    text: ['If one of your bombs went off this turn, this attack gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p].turn.booms > 0 ? 2 : 0),
  },
  'storm-front': {
    text: ['Guard Crush 2. On hit: each of your bombs loses a counter.', '◆ Instant, pitch 1 Air: Rattle 1.'],
    guardCrush: 2,
    onHit: [{ op: 'tickAll' }],
    memory: { timing: 'instant', pitch: ['Air'], ops: [{ op: 'rattle', n: 1 }] },
  },
  'wind-up': {
    text: ['Draw a card. Throw a bomb from your hand or wall without paying its costs.'],
    resolve: [{ op: 'draw', n: 1 }, { op: 'throwBombs', min: 1, max: 1, wall: true }],
  },
  'pilot-light': {
    text: ['Draw a card.', '◆ Static: Short Fuse costs no Memory.'],
    resolve: [{ op: 'draw', n: 1 }],
    memory: { timing: 'static', pitch: [], ops: [] },
  },
  resupply: {
    text: ["Draw a card, plus 1 for each of your bombs in the opponent's wall (up to 2 more)."],
    resolve: [{ op: 'draw', n: 1, perBomb: 2 }],
  },
  'fan-the-flames': {
    text: ['The attack gets +2 ATK. If a bomb is attacking, it gets +2 more ATK.'],
    resolve: [{ op: 'attackBonus', atk: 2 }, { op: 'when', cond: 'bomb', then: [{ op: 'attackBonus', atk: 2 }] }],
  },
  backdraft: { text: ['Perfect Guard: plant a bomb.'], perfectGuard: [{ op: 'plant' }] },
  updraft: { text: ['Perfect Guard: one of your bombs loses a counter.'], perfectGuard: [{ op: 'tickOne' }] },
});
