import { DATA, heroData } from '../cards/library';
import { fill } from './facts';

export interface Term { name: string; text: string; kind: 'Basics' | 'Keyword' | 'Hero' }

const cardText = DATA.cards.map((c) => [...c.text, c.memoryAbility ?? ''].join(' ')).join(' ');
const rulesText = DATA.heroes.map((h) => [...h.memento.rules, ...h.instinct.rules, ...h.nostalgia.rules, ...h.special].join(' ')).join(' ');
const used = (w: string) => new RegExp(`\\b${w}\\b`).test(cardText) || new RegExp(`\\b${w}\\b`).test(rulesText);

/** The words the rules themselves use. Numbers come from the data. */
const BASICS: [string, string][] = [
  ['Mettle', 'Your health. At zero you are knocked out.'],
  ['Grasp', 'How many cards you draw back up to at the end of your turn.'],
  ['ATK', 'How hard an attack hits. The red number.'],
  ['DEF', 'How much a card stops when it blocks, or when it is played as a Defence Reaction. The blue number.'],
  ['Startup', 'The round pips. Pitch one hand card of that element into your Memory for each.'],
  ['Recovery', 'The square R pips. That many Memory cards go under your deck. Cards you just pitched can pay it.'],
  ['Pitch', 'To put a hand card into your Memory to pay for something.'],
  ['Memory', 'Pitched cards wait here, face up for everyone. It pays for Recovery, Chain Links and supers.'],
  ['Wall', 'Cards you set aside, usually face down. They play like hand cards, but can’t be pitched or block.'],
  ['Chain Link', 'After your attack connects or your Action resolves, pay {chainLink} Memory to stand and go again.'],
  ['Super', 'A big move that costs {super} Memory. Use it as often as you can pay for it.'],
  ['On connect', 'Happens if the attack hit or was blocked. Only a counter stops it.'],
  ['On hit', 'Happens if any damage got through. Block all of it to stop this.'],
  ['Counter', 'The countered card goes to the graveyard and does nothing. Its costs stay paid.'],
  ['Instant', 'Play it any time, on either turn. It happens at once and can’t be answered.'],
  ['Reaction', 'Answers something on the stack. The last one played resolves first.'],
  ['Minion', 'Lives in its owner’s wall and attacks for them. It can’t block. An attack can go for it instead of the fighter, and nobody can block that.'],
  ['Crumb', 'Damage on a minion. It stays there. When crumbs reach the minion’s DEF, it goes to the graveyard.'],
  ['Action', 'Rests your fighter like an attack, but nobody is attacking. Only a Reaction can stop it.'],
  ['◆', 'An ability that works from your Memory. Pay its pips, use it, then the card goes to the graveyard. ◆ Static costs nothing and stays on.'],
];

/** Hero words, explained by the hero's own printed rule. */
const HERO: [string, string, string][] = [
  ['Blood', 'drew-blood', 'Blood is'], ['Blood Rage', 'drew-blood', 'Blood Rage ('], ['Shadowstep', 'drew-blood', 'Shadowstep -'], ['Remnant Edge', 'drew-blood', 'Super: Remnant'],
  ['Tether', 'anne-kerr', 'Tether:'], ['Hook Throw', 'anne-kerr', 'Hook Throw'],
  ['Short Fuse', 'art-tillery', 'Short Fuse'],
  ['Gas', 'arielle-salt', 'Gas is'], ['Vent', 'arielle-salt', 'Gas is'], ['Anchor', 'arielle-salt', 'Gas is'], ['Blades', 'arielle-salt', 'Blades:'], ['Refuel', 'arielle-salt', 'Action - Refuel'],
  ['Cyclone Cut', 'arielle-salt', 'Super: Cyclone'], ['Gale Force', 'arielle-salt', 'Super: Gale'],
  ['Rise', 'brie-auche', 'Rise -'], ['Leaven', 'brie-auche', 'Leaven:'], ['Stale', 'brie-auche', 'Leaven:'], ['Fresh Batch', 'brie-auche', 'Super: Fresh'], ['Peace Offering', 'brie-auche', 'Super: Peace'],
  ['Magnetize', 'paul-ariety', 'Magnetize -'], ['Tidal Breaker', 'paul-ariety', 'Super: Tidal'],
  ['Case Swap', 'cass-cade', 'Case Swap'], ['Rewrite', 'cass-cade', 'Super: Rewrite'], ['Test Case', 'cass-cade', 'Super: Test Case'],
];

export const plain = (s: string): string => s.replace(/(\{R\})+/g, (m) => `${m.length / 3} Memory`)
  .replace(/\{([FEAWVP])\}/g, (_, l: string) => `1 ${Object.entries(DATA.elements).find(([, e]) => e.letter === l)![0]}`).replace(' - ', ': ');

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export const TERMS: Term[] = [
  ...BASICS.map(([name, text]): Term => ({ name, text: fill(text), kind: 'Basics' })),
  ...HERO.map(([name, hero, start]): Term => {
    const rule = heroData(hero).memento.rules.find((r) => r.startsWith(start));
    if (!rule) throw new Error(`${heroData(hero).name} has no rule starting "${start}"`);
    return { name, text: `${heroData(hero).name}. ${plain(rule)}`, kind: 'Hero' };
  }),
  // Keywords no card or hero uses would only confuse.
  ...Object.entries(DATA.keywords).filter(([k]) => used(k) && !HERO.some(([n]) => n === k)).map(([name, text]): Term => ({ name, text: `${cap(text)}.`, kind: 'Keyword' })),
].sort((a, b) => a.name.localeCompare(b.name));

/** Find the entry for a word on a card. "Guard Crush 2" is under "Guard Crush". */
export const termFor = (word: string): Term | undefined =>
  TERMS.find((t) => t.name.toLowerCase() === word.replace(/ \d+$/, '').toLowerCase());
