import { DATA, cardData, heroData } from '../cards/library';
import { cardDef } from '../cards/effects';
import { counterTargets } from './grabs';
import { activeArena, attackOnStack, cardOf, other, wallRoom } from './core';
import { canStick } from './bombs';
import { blockPool } from './combat';
import { combinations, memorySuggestion, paysFor, pitchOptions, price, total, type Price } from './cost';
import { abilitiesOf, abilityDef, inBloodRage, tethered, type AbilityDef } from './heroes';
import { minionAt, minionPrice, minionsOf } from './minions';
import { statics } from './statics';
import { RULINGS } from './rulings';
import type { CardData, Element, Move, PlayerId, Reason, State, Uid } from './types';

const no = (code: string, text: string): Reason => ({ code, text });
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/* ----------------------------------------------------------------- prices */

export function playPrice(s: State, p: PlayerId, card: CardData, from: 'hand' | 'wall'): Price {
  const t = s.players[p].turn;
  const less = (card.kind === 'attack' ? t.next.less : 0) + (card.recovery === 0 ? t.noRecoveryLess : 0) + (from === 'wall' ? (cardDef(card.id).sprung?.less ?? 0) : 0);
  const identity = heroData(s.players[p].hero).elements;
  if (cardDef(card.id).grab) return price(card, identity, less + t.grab.less, 0, 1);
  const c = s.combat;
  const answering = c && !c.isSuper && c.attacker !== p && ['reaction', 'attackReaction', 'defenceReaction'].includes(card.kind);
  return price(card, identity, less, answering ? (cardDef(c.src).answerMore ?? 0) : 0);
}

const flatPrice = (pitch: Element[]): Price =>
  ({ pips: pitch.map((el) => ({ el, fixed: false })), less: 0, pay: pitch.length });

/** The Memory a ◆ costs besides its pips. Only Parry has any: some for each Startup pip printed on the attack. */
export function memoryPrice(s: State, uid: Uid): number {
  if (!cardDef(cardOf(s, uid).id).memory?.parry || !s.combat || s.combat.isSuper) return 0;
  return RULINGS.parryMemoryPerStartup * cardData(s.combat.src).startup;
}
/** Memory cards that can pay for a ◆. The card itself is being used, so it can't. */
export const memoryPool = (s: State, p: PlayerId, uid: Uid): Uid[] => s.players[p].memory.filter((u) => u !== uid);

/** `into` is a Skim card the Chain Link leads into. */
export function chainLinkPrice(s: State, p: PlayerId, into: Uid | null = null): number {
  if (statics(s, p).some((x) => x.m.freeChainLink)) return 0;
  let n = DATA.formats[s.format].chainLink - s.players[p].turn.chainLess;
  if (activeArena(s) === 'blood-moon-shrine' && s.players[p].memory.length >= 4) n -= 1;
  const ties = Number(tethered(s, p)) + Number(tethered(s, other(p)));
  n -= RULINGS.tethersStack ? ties : Math.min(1, ties);
  if (into !== null && cardDef(cardOf(s, into).id).skim) n -= 1;
  return Math.max(RULINGS.chainLinkMinimum, n);
}

/** Says which cards are missing to pay the pips. */
function pitchReason(s: State, p: PlayerId, cost: Price, except: Uid | null): Reason | null {
  if (cost.pay === 0 || pitchOptions(s, p, cost, except).length) return null;
  const hand = s.players[p].hand.filter((u) => u !== except);
  const els = [...new Set(cost.pips.map((x) => x.el))];
  if (els.length === 1 && els[0] !== 'any') {
    const have = hand.filter((u) => cardOf(s, u).icons.includes(els[0] as Element)).length;
    return no('pitch', `you need ${plural(cost.pay - have, `more ${els[0]} card`)} to pitch`);
  }
  if (hand.length < cost.pay) return no('pitch', `you need ${plural(cost.pay - hand.length, 'more card')} to pitch`);
  return no('pitch', `you need ${els.filter((e) => e !== 'any').join(' and ')} cards to pitch`);
}

/* ----------------------------------------------------------------- timing */

function timing(s: State, p: PlayerId, kind: CardData['kind'], counters: 'action' | 'arc' | undefined): Reason | null {
  const dec = s.decision;
  if (!dec || dec.p !== p) return no('notYours', 'the other player is deciding');
  if (kind === 'instant') {
    return ['main', 'respond', 'window'].includes(dec.kind) ? null : no('timing', 'finish this decision first');
  }
  if (kind === 'attack' || kind === 'action' || kind === 'bomb' || kind === 'minion') {
    if (dec.kind !== 'main') return no('timing', `${kind === 'attack' ? 'attacks' : kind === 'bomb' ? 'bombs' : kind === 'minion' ? 'minions' : 'Actions'} are played on your turn, with nothing on the stack`);
    return s.players[p].stood ? null : no('rested', 'your fighter is rested, so stand again first');
  }
  if (dec.kind !== 'respond') return no('timing', 'Reactions answer something on the stack');
  if (kind === 'reaction') {
    if (!counters || counterTargets(s, p, counters).length) return null;
    return no('target', counters === 'arc' ? 'they have no Action or Reaction on the stack to counter' : 'there is no Action to counter');
  }
  if (!attackOnStack(s)) return no('timing', 'it can only answer an attack');
  const attacking = s.combat!.attacker === p;
  if (kind === 'attackReaction') return attacking ? null : no('role', 'only the attacker can play it');
  return attacking ? no('role', 'only the defender can play it') : null;
}

/* ---------------------------------------------------------------- reasons */

/** You paid less to Chain Link into one card, so nothing else can rest you first. */
function promised(s: State, p: PlayerId, uid: Uid | null): Reason | null {
  const { into } = s.players[p].turn;
  return into && into !== uid ? no('skim', `you Chain Linked into ${cardOf(s, into).name} for less, so it comes next`) : null;
}
/** Can the attack on the stack be answered with a Defence Reaction? */
const noDefence = (s: State): Reason | null =>
  (s.combat && !s.combat.isSuper && cardDef(s.combat.src).noDefence ? no('noDefence', "Defence Reactions can't answer this attack") : null);

/** Why this card can't be used from this zone right now, or null if it can. */
export function explain(s: State, p: PlayerId, uid: Uid, zone: 'hand' | 'wall' | 'memory'): Reason | null {
  if (s.result) return no('over', 'the duel is over');
  if (s.cards[uid]?.owner !== p) return no('notYours', "it isn't your card");
  const P = s.players[p];
  const there = zone === 'wall' ? P.wall.some((w) => w.uid === uid) : P[zone].includes(uid);
  if (!there) return no('zone', `it isn't in your ${zone === 'memory' ? 'Memory' : zone}`);
  const card = cardOf(s, uid);
  const def = cardDef(card.id);
  if (zone === 'wall' && minionAt(s, uid)) return no('inPlay', "it's already in play. It can attack once a turn");
  if (zone === 'memory') {
    const m = def.memory;
    if (!m) return no('noAbility', 'it has no ◆ ability');
    if (m.timing === 'static') return no('static', "it works by itself for as long as it's in your Memory");
    const kind = m.timing === 'instant' ? 'instant' : m.timing === 'attack' ? 'attackReaction' : m.timing === 'reaction' ? 'reaction' : 'defenceReaction';
    const t = timing(s, p, kind, m.counters);
    if (t) return t;
    const barred = m.timing === 'defence' && RULINGS.noDefenceStopsMemoryAbilities ? noDefence(s) : null;
    if (barred) return barred;
    const b = m.blocked?.({ s, p });
    if (b) return no('useless', b);
    if (m.parry && !s.combat!.isSuper && cardDef(s.combat!.src).cantCounter) return no('target', "this attack can't be countered");
    const missing = memoryPrice(s, uid) - memoryPool(s, p, uid).length;
    if (missing > 0) return no('memory', `you need ${plural(missing, 'more card')} in Memory to Parry this`);
    return pitchReason(s, p, flatPrice(m.pitch), null);
  }
  const t = timing(s, p, card.kind, def.counters);
  if (t) return t;
  const barred = card.kind === 'defenceReaction' ? noDefence(s) : card.kind === 'attack' || card.kind === 'action' || card.kind === 'bomb' || card.kind === 'minion' ? promised(s, p, uid) : null;
  if (barred) return barred;
  if (def.yourTurn && s.active !== p) return no('timing', 'it only works on your own turn');
  if (card.kind === 'bomb' && !canStick(s, other(p))) return no('noWall', 'their wall has no card for it to stick to');
  if (card.kind === 'minion' && zone === 'hand' && !wallRoom(s, p)) return no('noRoom', 'your wall has no empty slot for it');
  if (card.recovery === 0 && inBloodRage(s, p)) return no('bloodRage', "in Blood Rage you can't play cards without Recovery");
  const cost = playPrice(s, p, card, zone);
  const short = pitchReason(s, p, cost, zone === 'hand' ? uid : null);
  if (short) return short;
  const missing = card.recovery - P.memory.length - cost.pay;
  return missing > 0 ? no('recovery', `you need ${plural(missing, 'more card')} in Memory for its Recovery`) : null;
}

/** Why this minion can't attack right now, or null if it can. */
export function explainMinion(s: State, p: PlayerId, uid: Uid): Reason | null {
  if (s.result) return no('over', 'the duel is over');
  const m = s.cards[uid]?.owner === p ? minionAt(s, uid) : undefined;
  if (!m) return no('notYours', "it isn't a minion of yours in play");
  if (s.decision?.kind !== 'main' || s.decision.p !== p) return no('timing', 'minions attack on your turn, with nothing on the stack');
  if (!m.stood) return no('rested', "it's rested. It stands at the start of your turn");
  const missing = minionPrice(s, uid) - s.players[p].memory.length;
  return missing > 0 ? no('memory', `you need ${plural(missing, 'more card')} in Memory for it to attack`) : null;
}

/** What an attack by `p` could go for instead of the fighter. */
export const attackTargets = (s: State, p: PlayerId): Uid[] => minionsOf(s, other(p)).map((m) => m.uid);

/** Hand cards that could pay for an ability. */
export const abilityPitch = (s: State, p: PlayerId, a: AbilityDef): Uid[] =>
  s.players[p].hand.filter((u) => cardOf(s, u).icons.some((e) => a.pitch?.includes(e)));

/** Why a hero ability or super can't be used right now, or null if it can. */
export function explainAbility(s: State, p: PlayerId, id: string): Reason | null {
  if (s.result) return no('over', 'the duel is over');
  const a = abilityDef(id);
  if (!abilitiesOf(s, p).includes(a)) return no('notYours', "it isn't one of your abilities");
  const dec = s.decision;
  if (!dec || dec.p !== p) return no('notYours', 'the other player is deciding');
  if (a.how === 'end') return no('timing', a.blocked(s, p) ?? "you'll be asked in your End step");
  if (s.active !== p && a.how !== 'reaction' && !a.anyTurn) return no('timing', "it's used on your own turn");
  if (a.how === 'reaction') {
    if (dec.kind !== 'respond') return no('timing', a.defence ? 'it answers an attack on you' : 'it answers something on the stack');
    if (a.defence) {
      const t = timing(s, p, 'defenceReaction', undefined) ?? noDefence(s);
      if (t) return t;
    }
  } else if (a.how === 'instant') {
    if (dec.kind !== 'main' && dec.kind !== 'respond' && !(a.anyTurn && dec.kind === 'window')) return no('timing', 'finish this decision first');
  } else if (dec.kind !== 'main') return no('timing', 'it needs an empty stack');
  if ((a.how === 'action' || a.how === 'attack') && !s.players[p].stood) {
    return no('rested', 'your fighter is rested, so stand again first');
  }
  const barred = a.how === 'action' || a.how === 'attack' ? promised(s, p, null) : null;
  if (barred) return barred;
  if (a.oncePerTurn && s.players[p].turn.used.includes(a.id)) return no('used', 'you already used it this turn');
  const b = a.blocked(s, p);
  if (b) return no('blocked', b);
  if (a.pitch && !abilityPitch(s, p, a).length) return no('pitch', `you need a card to pitch: ${a.pitch.join(' or ')}`);
  const wall = a.vent(s, p).min - s.players[p].wall.length;
  if (wall > 0) return no('vent', `you need ${plural(wall, 'more card')} in your wall`);
  const mem = a.memory(s, p) - s.players[p].memory.length;
  return mem > 0 ? no('memory', `you need ${plural(mem, 'more card')} in Memory`) : null;
}

export function explainChainLink(s: State, p: PlayerId, into: Uid | null = null): Reason | null {
  if (s.result) return no('over', 'the duel is over');
  if (s.decision?.kind !== 'main' || s.decision.p !== p) return no('timing', 'it needs your turn and an empty stack');
  const P = s.players[p];
  if (P.stood) return no('stood', 'you are already standing');
  if (P.turn.cantStand) return no('cantStand', "you can't stand this turn");
  if (!P.turn.chainReady) return no('chain', 'it follows an attack that connected or an Action that resolved');
  const cost = chainLinkPrice(s, p, into);
  const missing = cost - P.memory.length;
  if (missing > 0) return no('memory', `you need ${plural(missing, 'more card')} in Memory`);
  if (into === null) return null;
  const from = P.hand.includes(into) ? 'hand' : P.wall.some((w) => w.uid === into) ? 'wall' : null;
  if (!from || !cardDef(cardOf(s, into).id).skim) return no('skim', "it doesn't have Skim");
  // Only promise a card you could still pay for afterwards.
  const players = [...s.players] as State['players'];
  players[p] = { ...P, stood: true, memory: P.memory.slice(cost) };
  return explain({ ...s, players }, p, into, from);
}

/* -------------------------------------------------------------- one move */

const distinct = (xs: string[]) => new Set(xs).size === xs.length;
const within = (xs: string[], pool: string[]) => distinct(xs) && xs.every((x) => pool.includes(x));
const badPayment = no('payment', "those cards don't pay the cost");

function checkAbility(s: State, p: PlayerId, a: AbilityDef, m: { memory: Uid[]; wall: Uid[]; pitch?: Uid[] }): Reason | null {
  const r = explainAbility(s, p, a.id);
  if (r) return r;
  const P = s.players[p];
  const v = a.vent(s, p);
  const pitch = m.pitch ?? [];
  const pays = a.pitch ? pitch.length === 1 && within(pitch, abilityPitch(s, p, a)) : pitch.length === 0;
  const ok = pays && m.memory.length === a.memory(s, p) && within(m.memory, P.memory)
    && m.wall.length >= v.min && m.wall.length <= v.max && within(m.wall, P.wall.map((w) => w.uid));
  return ok ? null : badPayment;
}

/** Why this exact move is illegal for the player deciding, or null if it is legal. */
export function check(s: State, m: Move): Reason | null {
  const dec = s.decision;
  if (s.result || !dec) return no('over', 'the duel is over');
  const p = dec.p;
  const P = s.players[p];
  const wrong = no('timing', "you can't do that now");
  if ('at' in m && m.at !== undefined && !attackTargets(s, p).includes(m.at)) return no('target', "that isn't one of their minions");
  switch (m.t) {
    case 'play': {
      const r = explain(s, p, m.uid, m.from);
      if (r) return r;
      const card = cardOf(s, m.uid);
      if (m.at && card.kind !== 'attack') return no('target', 'only an attack can go for a minion');
      const hand = P.hand.filter((u) => u !== m.uid);
      if (!within(m.pitch, hand) || !paysFor(s, m.pitch, playPrice(s, p, card, m.from))) return badPayment;
      return m.memory.length === card.recovery && within(m.memory, [...P.memory, ...m.pitch]) ? null : badPayment;
    }
    case 'minion':
      return explainMinion(s, p, m.uid) ?? (m.memory.length === minionPrice(s, m.uid) && within(m.memory, P.memory) ? null : badPayment);
    case 'memory': {
      const r = explain(s, p, m.uid, 'memory');
      if (r) return r;
      const cost = flatPrice(cardDef(cardOf(s, m.uid).id).memory!.pitch);
      const memory = m.memory ?? [];
      return within(m.pitch, P.hand) && paysFor(s, m.pitch, cost) && memory.length === memoryPrice(s, m.uid) && within(memory, memoryPool(s, p, m.uid)) ? null : badPayment;
    }
    case 'ability':
    case 'super': {
      const a = abilityDef(m.id);
      if (m.t === 'super' && m.at && !a.attack) return no('target', 'only an attack can go for a minion');
      return a.isSuper === (m.t === 'super') ? checkAbility(s, p, a, m) : wrong;
    }
    case 'chainLink': {
      const r = explainChainLink(s, p, m.into ?? null);
      if (r) return r;
      return m.memory.length === chainLinkPrice(s, p, m.into ?? null) && within(m.memory, P.memory) ? null : badPayment;
    }
    case 'block':
      if (dec.kind !== 'block') return wrong;
      if (m.uids.length > dec.limit) return no('guardCrush', `at most ${plural(dec.limit, 'card')} can block this`);
      return within(m.uids, blockPool(s, p)) ? null : wrong;
    case 'pass':
      return dec.kind === 'respond' || dec.kind === 'window' ? null : wrong;
    case 'endTurn':
      return dec.kind === 'main' ? null : wrong;
    case 'set':
      if (dec.kind !== 'endSet') return wrong;
      return m.uid === null || P.hand.includes(m.uid) ? null : wrong;
    case 'choose':
      if (dec.kind !== 'choose') return wrong;
      if (m.picks.length < dec.min || m.picks.length > dec.max) return no('count', 'pick a different number of cards');
      return within(m.picks, dec.options) ? null : wrong;
    case 'callIt':
      return dec.kind === 'main' && canCallIt(s) ? null : wrong;
  }
}

export const canCallIt = (s: State): boolean =>
  DATA.formats[s.format].deckOut === 'reshuffle' && s.calmTurns >= RULINGS.calmTurnsToCallIt;

/* ------------------------------------------------------------- all moves */

/** The payment the table fills in: the hand cards you'd miss least, then plain Memory cards. */
export function suggestPlay(s: State, p: PlayerId, uid: Uid, from: 'hand' | 'wall'): Extract<Move, { t: 'play' }> {
  const card = cardOf(s, uid);
  const sets = pitchOptions(s, p, playPrice(s, p, card, from), from === 'hand' ? uid : null);
  const pitch = sets.reduce((a, b) => (total(s, b) < total(s, a) ? b : a), sets[0] ?? []);
  return { t: 'play', uid, from, pitch, memory: memorySuggestion(s, [...s.players[p].memory, ...pitch], card.recovery) };
}

/**
 * Every different thing the deciding player can do. Costs come with a suggested
 * payment: `check` accepts any other payment that works.
 */
export function legalMoves(s: State, p: PlayerId): Move[] {
  const dec = s.decision;
  if (s.result || !dec || dec.p !== p) return [];
  const P = s.players[p];
  if (dec.kind === 'block') {
    const out: Move[] = [];
    // A big hand has too many sets to list, and nobody needs more than 5 blockers.
    const pool = blockPool(s, p);
    const most = Math.min(dec.limit, pool.length, pool.length > 8 ? 5 : 8);
    for (let n = 0; n <= most; n++) for (const uids of combinations(pool, n)) out.push({ t: 'block', uids });
    return out;
  }
  if (dec.kind === 'choose') {
    const out: Move[] = [];
    for (let n = dec.min; n <= dec.max; n++) for (const picks of combinations(dec.options, n)) out.push({ t: 'choose', picks });
    return out;
  }
  if (dec.kind === 'endSet') return [{ t: 'set', uid: null }, ...P.hand.map((uid) => ({ t: 'set' as const, uid }))];

  const out: Move[] = [];
  for (const uid of P.hand) if (!explain(s, p, uid, 'hand')) out.push(suggestPlay(s, p, uid, 'hand'));
  for (const { uid } of P.wall) if (!explain(s, p, uid, 'wall')) out.push(suggestPlay(s, p, uid, 'wall'));
  for (const uid of P.memory) {
    if (!cardOf(s, uid).memoryAbility || explain(s, p, uid, 'memory')) continue;
    const sets = pitchOptions(s, p, flatPrice(cardDef(cardOf(s, uid).id).memory!.pitch), null);
    const n = memoryPrice(s, uid);
    out.push({ t: 'memory', uid, pitch: sets.reduce((a, b) => (total(s, b) < total(s, a) ? b : a), sets[0] ?? []), ...(n && { memory: memorySuggestion(s, memoryPool(s, p, uid), n) }) });
  }
  for (const a of abilitiesOf(s, p)) {
    if (explainAbility(s, p, a.id)) continue;
    const memory = memorySuggestion(s, P.memory, a.memory(s, p));
    const v = a.vent(s, p);
    const wall = P.wall.map((w) => w.uid);
    const t = a.isSuper ? 'super' : 'ability';
    if (a.pitch) {
      const least = abilityPitch(s, p, a).reduce((x, u) => (total(s, [u]) < total(s, [x]) ? u : x));
      out.push({ t, id: a.id, memory, wall: [], pitch: [least] });
      continue;
    }
    if (v.max === 1) for (const u of wall) out.push({ t, id: a.id, memory, wall: [u] });
    else for (let n = v.min; n <= v.max; n++) out.push({ t, id: a.id, memory, wall: wall.slice(0, n) });
  }
  for (const m of minionsOf(s, p)) if (!explainMinion(s, p, m.uid)) out.push({ t: 'minion', uid: m.uid, memory: memorySuggestion(s, P.memory, minionPrice(s, m.uid)) });
  // Any attack can go for a minion instead.
  const foes = attackTargets(s, p);
  if (foes.length) for (const m of [...out]) {
    const hits = m.t === 'minion' || (m.t === 'play' && cardOf(s, m.uid).kind === 'attack') || (m.t === 'super' && abilityDef(m.id).attack);
    if (hits) for (const at of foes) out.push({ ...m, at } as Move);
  }
  if (!explainChainLink(s, p)) out.push({ t: 'chainLink', memory: memorySuggestion(s, P.memory, chainLinkPrice(s, p)) });
  for (const into of [...P.hand, ...P.wall.map((w) => w.uid)]) {
    if (!cardDef(cardOf(s, into).id).skim || explainChainLink(s, p, into)) continue;
    const cost = chainLinkPrice(s, p, into);
    if (cost < chainLinkPrice(s, p)) out.push({ t: 'chainLink', memory: memorySuggestion(s, P.memory, cost), into });
  }
  if (dec.kind === 'main') {
    if (canCallIt(s)) out.push({ t: 'callIt' });
    out.push({ t: 'endTurn' });
  } else out.push({ t: 'pass' });
  return out;
}

/** Can this player set a card in the End step? */
export const canSet = (s: State, p: PlayerId): boolean => s.players[p].hand.length > 0 && wallRoom(s, p) > 0;

export const nameOf = (id: string): string => cardData(id).name;
export { other };
