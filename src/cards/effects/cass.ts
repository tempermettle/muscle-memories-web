import { define, type CardDef, type Ctx } from '../define';
import type { Op } from '../../engine/types';

const place: Op[] = [{ op: 'place', n: 1 }];
const teleport: Op = { op: 'stand', reason: 'teleport' };
const them = ({ s, p }: Ctx) => s.players[p === 0 ? 1 : 0];
const noMemory = (c: Ctx) => (them(c).memory.length ? null : 'the opponent has no Memory to destroy');

/** An orb: cheaper from the wall, and it brings the next one with it. */
const orb = (text: string, o: { atk?: number; ops?: Op[]; hit?: Op[] } = {}): CardDef => ({
  text: [text], sprung: { less: 1, ...(o.atk && { atk: o.atk }), ...(o.ops && { ops: o.ops }) }, onConnect: place, onHit: [...(o.hit ?? []), teleport],
});

export const CASS = define({
  'null-bolt': orb('Sprung: this costs 1 less Startup, and Null. On connect: Place 1. On hit: Teleport.', { ops: [{ op: 'null' }] }),
  'ion-probe': orb('Sprung: this costs 1 less Startup. On connect: Place 1. On hit: draw a card, then Teleport.', { hit: [{ op: 'draw', n: 1 }] }),
  'gravity-well': orb('Sprung: this costs 1 less Startup, and Rattle 1. On connect: Place 1. On hit: Teleport.', { ops: [{ op: 'rattle', n: 1 }] }),
  'charged-orb': orb('Sprung: this costs 1 less Startup, and this attack gets +2 ATK. On connect: Place 1. On hit: Teleport.', { atk: 2 }),
  'tesla-barrage': orb('Sprung: this costs 1 less Startup. On connect: Place 1. On hit: draw 2 cards, then Teleport.', { hit: [{ op: 'draw', n: 2 }] }),
  singularity: {
    ...orb('Sprung: this costs 1 less Startup. On connect: Place 1. On hit: Teleport.'),
    text: ['Sprung: this costs 1 less Startup. On connect: Place 1. On hit: Teleport.', '◆ Reaction (defence), pitch 1 Void: Null.'],
    memory: { timing: 'defence', pitch: ['Void'], ops: [{ op: 'null' }], blocked: noMemory },
  },
  'dark-current': {
    text: ['Barren: this attack gets +2 ATK. On hit: Null.'],
    atk: (c) => (them(c).memory.length <= 3 ? 2 : 0),
    onHit: [{ op: 'null' }],
  },
  autoload: {
    text: ['Draw a card.', '◆ Static: whenever you play a card from your wall, draw a card.'],
    resolve: [{ op: 'draw', n: 1 }],
    memory: { timing: 'static', pitch: [], ops: [], fromWall: { ops: [{ op: 'draw', n: 1 }] } },
  },
  'cold-storage': {
    text: ['Put a card from your hand into your Memory.', '◆ Static: your Chain Links cost no Memory.'],
    resolve: [{ op: 'handToMemory', min: 1, max: 1 }],
    memory: { timing: 'static', pitch: [], ops: [], freeChainLink: true },
  },
  'heavy-payload': {
    text: ['The next attack you declare this turn gets +2 ATK.', '◆ Static: attacks you play from your wall get +2 ATK.'],
    resolve: [{ op: 'next', atk: 2 }],
    memory: { timing: 'static', pitch: [], ops: [], fromWall: { atk: 2 } },
  },
  'queue-up': {
    text: ['Draw a card, then Place 2.', '◆ Static: whenever you Chain Link, Place 1.'],
    resolve: [{ op: 'draw', n: 1 }, { op: 'place', n: 2 }],
    memory: { timing: 'static', pitch: [], ops: [], onChainLink: place },
  },
  capacitor: {
    text: ['Reload 1. Sprung: draw a card.', '◆ Static: whenever you play a card from your wall, deal 1 damage to the opposing fighter.'],
    resolve: [{ op: 'reload', n: 1 }, { op: 'when', cond: 'sprung', then: [{ op: 'draw', n: 1 }] }],
    memory: { timing: 'static', pitch: [], ops: [], fromWall: { ops: [{ op: 'damage', to: 'opp', n: 1 }] } },
  },
  'static-field': {
    text: ["Reload 2. Sprung: the attacking fighter can't stand this turn.", '◆ Static: attacks you play from your wall have Guard Crush 2.'],
    resolve: [{ op: 'reload', n: 2 }, { op: 'when', cond: 'sprung', then: [{ op: 'cantStand' }] }],
    memory: { timing: 'static', pitch: [], ops: [], fromWall: { guardCrush: 2 } },
  },
  bookmark: {
    text: ['Play this only on your turn. Draw cards until you have as many cards in hand as your Grasp.'],
    yourTurn: true,
    resolve: [{ op: 'drawToGrasp' }],
  },
  afterimage: {
    text: ['◆ Reaction (defence): Parry.'],
    memory: { timing: 'defence', pitch: [], ops: [{ op: 'counterAttack' }], parry: true },
  },
  feedback: {
    text: ['Sprung: deal 1 damage to the attacking fighter.'],
    resolve: [{ op: 'when', cond: 'sprung', then: [{ op: 'damage', to: 'opp', n: 1 }] }],
  },
  'short-circuit': {
    text: ['Arc.', '◆ Reaction, pitch 1 Plasma: Arc.'],
    counters: 'arc',
    resolve: [{ op: 'counter' }],
    memory: { timing: 'reaction', pitch: ['Plasma'], counters: 'arc', ops: [{ op: 'counter' }] },
  },
});
