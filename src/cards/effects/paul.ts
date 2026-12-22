import { define } from '../define';

export const PAUL = define({
  'shock-strike': { text: ['Reactions the opponent plays in response to this attack cost 1 more Startup.'], answerMore: 1 },
  'static-cling': {
    text: ['On hit: the next Grab you play this turn costs 1 less Startup (minimum 1).'],
    onHit: [{ op: 'nextGrab', less: 1 }],
  },
  'polar-palm': { text: ["Guard Crush 1. On connect: look at the opponent's hand."], guardCrush: 1, onConnect: [{ op: 'lookHand' }] },
  'breaker-lariat': {
    text: ['◆ Reaction, pitch 1 Plasma: Arc.'],
    memory: { timing: 'reaction', pitch: ['Plasma'], counters: 'arc', ops: [{ op: 'counter' }] },
  },
  'coil-slam': { text: ['Grab 3. If this deals damage, Bank 1.'], grab: true, resolve: [{ op: 'grab', n: 3, then: [{ op: 'topToMemory' }] }] },
  'magnetar-drop': { text: ['Grab 6.'], grab: true, resolve: [{ op: 'grab', n: 6 }] },
  'whirlpool-throw': { text: ['Grab 3. If this deals damage, draw a card.'], grab: true, resolve: [{ op: 'grab', n: 3, then: [{ op: 'draw', n: 1 }] }] },
  'deluge-drop': {
    text: ['Grab 6.', '◆ Instant, pitch 1 Water: draw a card.'],
    grab: true,
    resolve: [{ op: 'grab', n: 6 }],
    memory: { timing: 'instant', pitch: ['Water'], ops: [{ op: 'draw', n: 1 }] },
  },
  'surge-breaker': { text: ['Arc. Swap 1.'], counters: 'arc', resolve: [{ op: 'counter' }, { op: 'swap', n: 1 }] },
  'faraday-guard': { text: ["Perfect Guard: the attacking fighter can't stand this turn."], perfectGuard: [{ op: 'cantStand' }] },
  'charge-field': { text: ['The next Grab you play this turn deals 2 more damage.'], resolve: [{ op: 'nextGrab', more: 2 }] },
  'charge-cycle': { text: ['Draw a card, then Bank 1.'], resolve: [{ op: 'draw', n: 1 }, { op: 'topToMemory' }] },
  'rip-current': {
    text: ['Flowing: this attack gets +2 ATK.'],
    atk: ({ s, p }) => (s.players[p].hand.length >= 3 ? 2 : 0),
  },
  'riptide-hold': { text: ['Grip: Recall 1.'], onConnect: [{ op: 'when', cond: 'grip', then: [{ op: 'recall', n: 1 }] }] },
  breakwater: { text: ['If this attack is fully blocked, Bank 1.'], onFull: [{ op: 'topToMemory' }] },
  'low-tide': { text: ['Perfect Guard: Swap 1.'], perfectGuard: [{ op: 'swap', n: 1 }] },
  tidewall: {
    text: ['Flowing: this card gets +2 DEF.'],
    def: ({ s, p }) => (s.players[p].hand.length >= 3 ? 2 : 0),
  },
  'drag-under': {
    text: ['The attack gets +2 ATK. Grip: Recall 1.'],
    resolve: [{ op: 'attackBonus', atk: 2 }, { op: 'when', cond: 'grip', then: [{ op: 'recall', n: 1 }] }],
  },
  'slack-water': { text: ['Swap 2.'], resolve: [{ op: 'swap', n: 2 }] },
});
