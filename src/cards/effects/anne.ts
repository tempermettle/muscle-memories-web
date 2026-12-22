import { tethered } from '../../engine/heroes';
import { define } from '../define';

export const ANNE = define({
  'gust-strike': {
    text: ['If this attack is blocked by 2 or more cards, it gets +2 ATK.'],
    atk: ({ s }) => ((s.combat?.blockers.length ?? 0) >= 2 ? 2 : 0),
  },
  'ripple-strike': { text: ['When you play this, Swap 1.'], onPlay: [{ op: 'swap', n: 1 }] },
  'current-palm': { text: ['On hit: draw a card.'], onHit: [{ op: 'draw', n: 1 }] },
  'sleeve-blade': {
    text: ['Poke. On hit: the next attack you declare this turn gets +2 ATK.'],
    poke: true,
    onHit: [{ op: 'next', atk: 2 }],
  },
  'ankle-cutter': {
    text: ['Poke. Tethered: this attack has Guard Crush 2.'],
    poke: true,
    guardCrushIf: ({ s, p }) => (tethered(s, p) ? 2 : null),
  },
  'long-sweep': {
    text: ['On hit: the next attack you declare this turn has Guard Crush 1.'],
    onHit: [{ op: 'next', guardCrush: 1 }],
  },
  'door-kick': { text: ["This attack can't be countered."], cantCounter: true },
  'full-draw': {
    text: ['Tethered: this attack gets +5 ATK.', '◆ Instant, pitch 1 Water: Tether.'],
    atk: ({ s, p }) => (tethered(s, p) ? 5 : 0),
    memory: {
      timing: 'instant', pitch: ['Water'], ops: [{ op: 'tether' }],
      blocked: ({ s, p }) => (tethered(s, p) ? 'they are already tethered' : null),
    },
  },
  'iron-fan': { text: ['Skim. Undertow.'], skim: true, undertow: true },
  'tether-hook': { text: ['On hit: Tether.'], onHit: [{ op: 'tether' }] },
  'claw-hook': {
    text: ["Defence Reactions can't be played in response to this attack. Claw."],
    noDefence: true,
    onHit: [{
      op: 'either',
      options: [
        { label: 'Tether them', ops: [{ op: 'tether' }] },
        { label: 'Your next attack this turn has Undertow', ops: [{ op: 'next', undertow: true }] },
      ],
    }],
  },
  'tatami-flip': {
    text: ['On hit: your next Chain Link this turn costs 1 less Memory. Tatami.'],
    onHit: [{ op: 'chainLess', n: 1 }],
    goesTo: 'wall',
  },
  'thorn-catch': {
    text: ['Counter the attack unless it has Grab or was played from a wall. Tethered: deal 3 damage to the attacking fighter.'],
    // Grabs are Actions, so no attack has one.
    resolve: [{ op: 'counterAttack', notFromWall: true }, { op: 'when', cond: 'tethered', then: [{ op: 'damage', to: 'opp', n: 3 }] }],
  },
  'tatami-screen': { text: ['Tatami.'], goesTo: 'wall' },
  sidestep: { text: ['Perfect Guard: draw a card.'], perfectGuard: [{ op: 'draw', n: 1 }] },
  'hidden-blade': {
    text: ['Sprung: deal 2 damage to the attacking fighter.'],
    resolve: [{ op: 'when', cond: 'sprung', then: [{ op: 'damage', to: 'opp', n: 2 }] }],
  },
  'point-blank': {
    text: ['The next attack you declare this turn gets +2 ATK and Undertow.'],
    resolve: [{ op: 'next', atk: 2, undertow: true }],
  },
  'pull-taut': {
    text: ['The attack gets +1 ATK. If it has Undertow, it gets +2 more ATK.'],
    resolve: [{ op: 'attackBonus', atk: 1 }, { op: 'when', cond: 'undertow', then: [{ op: 'attackBonus', atk: 2 }] }],
  },
  'wash-out': {
    text: ['Counter a non-attack Action. Swap 2.'],
    counters: 'action',
    resolve: [{ op: 'counter' }, { op: 'swap', n: 2 }],
  },
});
