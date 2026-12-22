import { DATA, cardData, heroData } from '../cards/library';
import { MAGNET } from '../engine/grabs';
import { BLADE, abilityDef, opsOf } from '../engine/heroes';
import type { FormatId, Kind, State } from '../engine/types';

/**
 * Reminder text: what a word or an ability does, in as few words as possible.
 * Printed text always wins. No number is typed here: each {token} is read from
 * the ability itself, and a card's numbers come from the card.
 */
export interface Reminder { word: string; text: string }

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/* ------------------------------------------------------------- abilities */

export const ABILITY_TEXT: Record<string, string> = {
  anchor: 'Spend a wall card to stand again.',
  'swap-blades': 'Spend a wall card to get your blades back: +{blade} ATK.',
  refuel: 'Put up to {handToWall.max} hand cards into your wall. Get your blades back.',
  'cyclone-cut': 'Attack for {atk}, +{perVent} for each wall card you spend. At most {guardCrush} cards can block.',
  'gale-force': 'Anchor is free this turn. Get your blades back.',
  shadowstep: "Stand again. Your deck's top card goes into your Memory.",
  'remnant-edge': 'Attack for {atk}. At most {guardCrush} cards can block. Then keep only one Memory card.',
  'hook-throw': 'Tether them: Chain Links cost you both less until your next turn.',
  'sanzu-crossing': 'Deal {damage.n} damage, {damage.count} times. It can’t be blocked.',
  'hand-cannon': 'Deal {damage.n} damage. It can’t be blocked.',
  'short-fuse': 'Take a fuse counter off one of your live bombs.',
  firestorm: 'Throw up to {throwBombs.max} bombs for free. Then all your bombs in their wall go off.',
  'eye-of-the-storm': 'The attack on you gets {attackBonus.atk} ATK. You may move a bomb from your wall to theirs.',
  'case-swap': 'Once a turn, trade a wall card for your deck’s top card. It arrives face up.',
  rewrite: 'Put any hand cards face up into your wall. Draw that many. Works on either turn.',
  'test-case': 'Put up to {topToWall.max} cards off the top of your deck face up into your wall.',
  rise: 'Once a turn, bring back a minion from your graveyard. It attacks at once.',
  'fresh-batch': 'Rise {moreRise.n} more times this turn. Rise is free.',
  'peace-offering': 'Give up a minion. The attack on you loses ATK equal to its printed DEF.',
  magnetize: 'Deal {damage.n} damage. Your next Grab deals {magnet} more.',
  'tidal-breaker': 'Deal {grab.n} damage. It can’t be blocked, only countered.',
};

/** Every number an ability has, by the step it belongs to. */
function numbers(s: Pick<State, 'format'>, id: string): Record<string, number> {
  const a = abilityDef(id);
  const out: Record<string, number> = { magnet: MAGNET, blade: BLADE };
  for (const [k, x] of Object.entries(a.attack ?? {})) if (typeof x === 'number') out[k] = x;
  for (const o of opsOf(s as State, a)) {
    out[`${o.op}.count`] = (out[`${o.op}.count`] ?? 0) + 1;
    for (const [k, x] of Object.entries(o)) if (typeof x === 'number') out[`${o.op}.${k}`] ??= x;
  }
  return out;
}

export function remindAbility(id: string, format: FormatId): string {
  const text = ABILITY_TEXT[id];
  if (!text) throw new Error(`${id} has no reminder`);
  const n = numbers({ format }, id);
  return text.replace(/\{([\w.]+)\}/g, (_, k: string) => {
    if (n[k] === undefined) throw new Error(`${id} has no number called ${k}`);
    return String(n[k]).replace('-', '−');
  });
}

/* ------------------------------------------------------------ hero rules */

/** For each hero, how a printed rule starts, and what to say under it. An ability's own reminder is named by its id. */
export const RULE_TEXT: Record<string, [string, string[]][]> = {
  'arielle-salt': [
    ['Gas is', ['anchor']],
    ['Blades:', ['You hit harder until one of your attacks is fully blocked.']],
    ['Action - Refuel', ['refuel']], ['Super: Cyclone', ['cyclone-cut']], ['Super: Gale', ['gale-force']],
  ],
  'drew-blood': [
    ['Blood is', ['The more Memory you hold, the harder your attacks with an R cost hit.']],
    ['Blood Rage (', ['Your strongest hits, but it hurts you every turn.']],
    ['Shadowstep', ['shadowstep']], ['Super: Remnant', ['remnant-edge']],
  ],
  'anne-kerr': [
    ['Hook Throw', ['hook-throw']],
    ['Tether:', ['Going again gets cheaper, for them too. It ends when your next turn starts.']],
    ['Super: Sanzu', ['sanzu-crossing']], ['Super: Hand Cannon', ['hand-cannon']],
  ],
  'art-tillery': [
    ['Short Fuse', ['short-fuse']],
    ['Bombs stick', ['A bomb is an attack that lands later. They can send it back by hitting you.']],
    ['Super: Firestorm', ['firestorm']], ['Super: Eye', ['eye-of-the-storm']],
    ['Throw (', ['Throwing one rests you. Planting one is free.']],
  ],
  'brie-auche': [
    ['Rise -', ['rise']],
    ['Leaven:', ['Each minion attack adds a card to your Memory. Every turn, your minions lose a little life.']],
    ['Super: Fresh', ['fresh-batch']], ['Super: Peace', ['peace-offering']],
    ['Playing a minion', ['Minions attack for you, turn after turn. Crumbs are damage. They go to the graveyard when crumbs reach their DEF.']],
  ],
  'cass-cade': [
    ['Case Swap', ['case-swap', 'Trade away a card you don’t want to play from there.']],
    ['Super: Rewrite', ['rewrite']], ['Super: Test Case', ['test-case']],
  ],
  'paul-ariety': [
    ['Magnetize', ['magnetize']],
    ['While they are', ['Magnetize first, then Grab.']],
    ['Remove the counter', ['One big Grab for each magnet. They can shake it off by hitting you.']],
    ['Super: Tidal', ['tidal-breaker']],
  ],
};
const ANYONE: [string, string[]][] = ['Memento rule', 'Instinct rule'].map((start) => [start, ['Your deck never runs dry for good.']]);

/** The hero's printed rules, each with its reminder. */
export function heroRules(hero: string, format: FormatId): { rule: string; reminders: string[] }[] {
  const h = heroData(hero);
  return [...h[format].rules, ...h.special].map((rule) => ({
    rule,
    reminders: ([...(RULE_TEXT[hero] ?? []), ...ANYONE].find(([start]) => rule.startsWith(start))?.[1] ?? [])
      .map((x) => (ABILITY_TEXT[x] ? remindAbility(x, format) : x)),
  }));
}

/* ----------------------------------------------------------------- cards */

const KIND: Partial<Record<Kind, Reminder>> = {
  action: { word: 'Action', text: 'Rests you, like an attack. Only a Reaction can stop it.' },
  reaction: { word: 'Reaction', text: 'Play it to answer something, on either turn.' },
  attackReaction: { word: 'Attack Reaction', text: 'Play it after you attack, once they have blocked.' },
  defenceReaction: { word: 'Defence Reaction', text: 'Play it when you’re attacked. Its DEF is added to your block.' },
  instant: { word: 'Instant', text: 'Play it any time, on either turn. Nothing can answer it.' },
  minion: { word: 'Minion', text: 'Playing it rests you. It stays in your wall and can attack from your next turn.' },
  bomb: { word: 'Bomb', text: 'Throwing it rests you. It sticks to their wall, and attacks when its fuse runs out.' },
};

/** Shorter, plainer words than the printed meaning. "that many" becomes the card's own number. */
const WORDS: Record<string, string> = {
  'On hit': 'Works if any damage gets through.',
  'On connect': 'Works if it hits or is blocked.',
  'Perfect Guard': 'Works if you stop all the damage.',
  Opening: 'Works if you already dealt attack damage this turn.',
  Momentum: 'Works if they have less Mettle than you.',
  Grip: 'Works if they blocked with a card from hand.',
  Tethered: 'Works if they are tethered to you.',
  Tether: 'Chain Links cost you both less until your next turn.',
  Grab: 'Deal that much damage. It can’t be blocked. Only a Reaction stops it.',
  Undertow: 'If it hits, your deck’s top card goes into your Memory. If it’s fully blocked, the defender does this instead.',
  Swap: 'Trade up to that many hand cards for cards in your Memory.',
  Rattle: 'Move that many random cards from their hand to their wall.',
  Null: 'Destroy a card in their Memory.',
  Arc: 'Counter an Action or a Reaction, but not an attack.',
  Teleport: 'Stand again for free.',
  Prep: 'You may put that many hand cards into your graveyard.',
  Rise: 'Bring back a minion from your graveyard. It attacks at once.',
  Sprung: 'Works if you play this from your wall.',
  Place: 'Put that many attacks from your hand face up into your wall, ready to play.',
  Reload: 'Take back up to that many wall cards. Then set up to that many from your hand.',
  Parry: DATA.keywords.Parry!.replace('counter the attack; also pay', 'Counter the attack. It costs you'),
  Stale: 'In your End step, each of your minions takes a crumb of damage.',
  Adapt: 'Pick one when you play it.',
  Vent: 'Put that many of your wall cards under your deck.',
  '◆ Static': 'Always on while this is in your Memory.',
  '◆': 'Use it from your Memory. Then it goes to your graveyard.',
};

const all: Record<string, string> = { ...DATA.keywords, ...WORDS };
const FIND = new RegExp(Object.keys(all).sort((a, b) => b.length - a.length)
  .map((w) => `${/^\w/.test(w) ? '\\b' : ''}${w}${/\w$/.test(w) ? '\\b' : ''}`).join('|'), 'g');

/** "at most that many cards" becomes "at most 2 cards". */
const withNumber = (text: string, n: string) => {
  const t = text.replace(/that (much|many)/g, n).replace(/\bN\b/g, n);
  return n === '1' ? t.replace('the top 1 cards', 'the top card').replace(/\b1 ((?:random |hand |wall )?)(card|attack)s\b/g, '1 $1$2').replace('hand card for cards', 'hand card for a card') : t;
};

/** What each special word on a card means, in the order the card says them. */
export function remindWords(words: string): Reminder[] {
  const out: Reminder[] = [];
  for (const m of words.matchAll(FIND)) {
    const n = /^ (\d+)/.exec(words.slice(m.index + m[0].length))?.[1];
    const word = n ? `${m[0]} ${n}` : m[0];
    if (out.some((r) => r.word === word)) continue;
    const said = all[m[0]]!.replace(/^if /, 'works if ').replace('that much damage', n ? 'that much damage' : 'damage');
    const text = cap(n ? withNumber(said, n) : said);
    out.push({ word, text: text.endsWith('.') ? text : `${text}.` });
  }
  return out;
}

export function remindCard(id: string): Reminder[] {
  const c = cardData(id);
  const kind = KIND[c.kind];
  return [...(kind ? [kind] : []), ...remindWords([...c.text, c.memoryAbility ?? ''].join(' '))];
}
