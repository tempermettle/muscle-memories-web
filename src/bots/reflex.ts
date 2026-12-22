import { cardDef } from '../cards/effects';
import { cardData } from '../cards/library';
import {
  abilityDef, apply, counterTargets, grabDamage, grabParts, grabSize, armed, blockLimit, bombsInHand, bombsOf, passable, plantable, blockPool, blood, chainLinkPrice, currentAtk, currentDef, incoming, minionAt, lifeOf, minionsInGrave, risesLeft, wallRoom, explain, legalMoves, opsOf, playPrice, tethered, wallLimit, withBlockers,
  type Move, type Op, type PlayerId, type State, type Uid,
} from '../engine';
import { combinations, memorySuggestion, pitchOptions } from '../engine/cost';
import { abilitySwing, fromWallWorth, hitMinion, idOf, keep, minionSwing, minionWorth, opsWorth, sprungWorth, staticWorth, swing } from './worth';

/** How a player leans. The three bots, and their picture of you, are sets of these. */
export interface Lean {
  /** What a hand card is worth when you might spend it defending. */
  card: number;
  /** What a point of damage taken is worth. */
  pain: number;
  /** Above 1, one big hit beats two small ones. */
  big: number;
  /** What a hand card costs on your own turn, when you're about to draw back up. */
  spend: number;
  /** Extra value a card has to this player, by id: their pieces. */
  piece: (id: string) => number;
}

export const PLAIN: Lean = { card: 1.9, pain: 1, big: 1, spend: 0.45, piece: () => 0 };

/** Only a Reaction stops a Grab, so facing Paul one is worth holding on to. */
function heldBack(s: State, u: Uid): number {
  const p = s.cards[u]!.owner;
  const foe = s.players[p === 0 ? 1 : 0];
  if (foe.hero !== 'paul-ariety' || !cardDef(idOf(s, u)).counters) return 0;
  return foe.magnet ? 4 : 1.2;
}

const value = (s: State, u: Uid, w: Lean) => keep(idOf(s, u)) + w.piece(idOf(s, u)) + heldBack(s, u);

/** What a Grab would do if it were played now. Nothing blocks it, so it counts for more than an attack. */
const grabHit = (s: State, p: PlayerId, size: number): number =>
  grabParts(s, p, size, s.players[p].turn.grab.more).reduce((n, x) => n + x.n, 0);

/** Pay with the cards this player would miss least. */
export function payWell(s: State, p: PlayerId, m: Move, w: Lean): Move {
  if (m.t !== 'play' || !m.pitch.length) return m;
  const card = cardData(idOf(s, m.uid));
  const sets = pitchOptions(s, p, playPrice(s, p, card, m.from), m.from === 'hand' ? m.uid : null);
  // Pitching a Static is a way to turn it on.
  const cost = (us: Uid[]) => us.reduce((n, u) => n + value(s, u, w) - 1.5 * staticWorth(s, p, idOf(s, u)), 0);
  const pitch = sets.reduce((a, b) => (cost(b) < cost(a) ? b : a), m.pitch);
  return { ...m, pitch, memory: memorySuggestion(s, [...s.players[p].memory, ...pitch], card.recovery) };
}

/* ----------------------------------------------------------- your own turn */

/** Hand cards you set are replaced when you draw up, so each one is a card gained. */
const refuelWorth = (s: State, p: PlayerId): number => {
  const P = s.players[p];
  return 2.1 * Math.min(2, wallLimit(s, p) - P.wall.length, P.hand.length) + (P.blade ? 0 : 1.6);
};

/** Will this player get another attack this turn? If so, cheap attacks first leave cards for it. */
function goesAgain(s: State, p: PlayerId): boolean {
  const P = s.players[p];
  if (P.turn.cantStand) return false;
  if (P.hero === 'arielle-salt' && !s.gearOff[p] && (P.wall.length > 0 || P.turn.galeForce)) return true;
  if (P.hero === 'drew-blood' && !s.gearOff[p] && blood(s, p) < 3) return true;
  // Her Chain Links are cheap, and what she pitches for the first attack helps pay for the next.
  if (P.hero === 'anne-kerr' && !s.gearOff[p] && P.hand.length >= 4) return P.memory.length + 1 >= chainLinkPrice(s, p);
  return P.memory.length >= chainLinkPrice(s, p) + 1;
}

/** The best swing you'd have if you were standing with this much Memory. */
function bestFollowUp(s: State, p: PlayerId, memoryLeft: number, w: Lean, only?: Uid): number {
  const P = s.players[p];
  const players = [...s.players] as State['players'];
  players[p] = { ...P, stood: true, memory: P.memory.slice(Math.max(0, P.memory.length - memoryLeft)) };
  const t = { ...s, players };
  const refuels = P.hero === 'arielle-salt' && !s.gearOff[p];
  let best = refuels ? refuelWorth(s, p) : 0;
  const see = (u: Uid, from: 'hand' | 'wall') => {
    const c = cardData(idOf(t, u));
    if (only && u !== only) return;
    const size = grabSize(c.id, true);
    if (size && !explain(t, p, u, from)) best = Math.max(best, 1.2 * grabHit(t, p, size) - w.spend * (1 + c.startup));
    if (c.kind === 'attack' && !explain(t, p, u, from)) best = Math.max(best, swing(t, p, c.id, from) + (from === 'wall' ? 1 + fromWallWorth(t, p, c.id) : 0) + 0.5 * opsWorth(cardDef(c.id).onHit) - w.spend * (1 + c.startup));
  };
  P.hand.forEach((u) => see(u, 'hand'));
  P.wall.forEach((x) => see(x.uid, 'wall'));
  return best;
}

/** Is there a Grab this player could play right now? */
const grabNext = (s: State, p: PlayerId): boolean =>
  [...s.players[p].hand.map((u) => [u, 'hand'] as const), ...s.players[p].wall.map((x) => [x.uid, 'wall'] as const)]
    .some(([u, from]) => cardDef(idOf(s, u)).grab && !explain(s, p, u, from)
      // The set-up card leaves too, so there has to be enough left to pitch.
      && s.players[p].hand.length - 1 > playPrice(s, p, cardData(idOf(s, u)), from).pay);

/** A tether pays off through a cheaper Chain Link, or a card that wants one. */
function hookWorth(s: State, p: PlayerId): number {
  const P = s.players[p];
  const cards = [...P.hand, ...P.wall.map((x) => x.uid)].map((u) => idOf(s, u));
  const draw = cards.includes('full-draw') && P.hand.length >= 5 ? 4 : 0;
  const links = P.hand.length >= 4 && P.memory.length + 2 >= chainLinkPrice(s, p) - 1 ? 1.5 : 0;
  return (P.stood ? 0.3 : 0) + draw + links + (cards.includes('ankle-cutter') ? 0.8 : 0) + (cards.includes('thorn-catch') ? 0.7 : 0);
}

/** What each of these bombs would do to someone who can still block. */
const blast = (s: State, us: Uid[]): number =>
  us.reduce((n, u) => n + (cardData(idOf(s, u)).atk ?? 0) + 0.5 * opsWorth(cardDef(idOf(s, u)).onConnect), 0);

/** Moving bombs between walls, or shaking off a magnet, when this player's attack gets there. */
const bombSwing = (s: State, p: PlayerId): number => (plantable(s, p).length ? 2.5 : 0) + (passable(s, p).length ? 2.5 : 0) + (s.players[p === 0 ? 1 : 0].magnet ? 2 : 0);

/** Their hand soaks up a bomb, so it hurts most once they have spent it. */
const soak = (s: State, p: PlayerId): number => 0.8 * s.players[p === 0 ? 1 : 0].hand.length;

/** Damage nobody can block, for Memory that could have bought another attack. */
function directWorth(s: State, p: PlayerId, id: string): number {
  const n = opsWorth(opsOf(s, abilityDef(id)));
  if (s.players[p === 0 ? 1 : 0].mettle <= n) return 60;
  // The same Memory could stand her up for a whole attack, so only spend what she can spare.
  const cost = abilityDef(id).memory(s, p);
  const spare = s.players[p].memory.length - cost >= chainLinkPrice(s, p);
  return n - (spare ? 0.6 : 1.3) * cost;
}

/** What a minion does on the turn it comes up, and what it's worth after that. */
function riseWorth(s: State, p: PlayerId, u: Uid): number {
  const c = cardData(idOf(s, u));
  const d = cardDef(c.id);
  return minionSwing(s, p, u) + 0.5 * opsWorth(d.onHit) + opsWorth(d.onPlay) + 0.8 * Math.max(0, c.def - 1) + (d.leads || d.freeRise ? 1.5 : 0);
}
/** Minions this player could still bring back this turn if they had more Rises. */
const moreToRise = (s: State, p: PlayerId): number => Math.min(minionsInGrave(s, p).length, wallRoom(s, p)) - risesLeft(s, p);

/** What a card in this player's wall is worth staying there. */
const wallKeep = (s: State, p: PlayerId, u: Uid, w: Lean): number =>
  value(s, u, w) + 0.7 * sprungWorth(idOf(s, u)) - (cardData(idOf(s, u)).kind === 'attack' || p !== s.active ? 0 : 1.5);

/** How much this player likes a move in their main phase. Ending the turn is worth 0. */
export function likes(s: State, p: PlayerId, m: Move, w: Lean): number {
  const P = s.players[p];
  const foe = s.players[p === 0 ? 1 : 0];
  switch (m.t) {
    case 'play': {
      const id = idOf(s, m.uid);
      const c = cardData(id);
      const d = cardDef(id);
      const each = c.kind === 'attack' && goesAgain(s, p) ? w.spend + 1 : w.spend;
      const spent = each * (m.pitch.length + 1) + 0.12 * [m.uid, ...m.pitch].reduce((n, u) => n + w.piece(idOf(s, u)), 0);
      const wall = m.from === 'wall' ? fromWallWorth(s, p, id) + (d.sprung ? w.spend : 0) : 0;
      if (c.kind === 'attack') {
        const hit = swing(s, p, id, m.from);
        if (m.at) return hitMinion(s, m.at, hit) + wall + opsWorth(d.onHit) + 0.7 * opsWorth(d.onConnect) + opsWorth(d.onPlay) + bombSwing(s, p) - spent - 0.35 * c.recovery;
        return (hit >= foe.mettle ? 30 : 0) + hit ** w.big + wall + 0.5 * opsWorth(d.onHit) + 0.7 * opsWorth(d.onConnect) + opsWorth(d.onPlay) + bombSwing(s, p) - spent - 0.35 * c.recovery;
      }
      // It lands next turn, after they've had a chance to send it back.
      if (c.kind === 'bomb') return 0.6 * blast(s, [m.uid]) - spent - 0.35 * c.recovery;
      // It can't attack until next turn, and it takes this one to put down.
      if (c.kind === 'minion') return 0.45 * keep(id) - spent - 0.35 * c.recovery;
      if (id === 'bookmark') return 0.9 * Math.max(0, P.grasp - P.hand.length + m.pitch.length + (m.from === 'hand' ? 1 : 0)) + wall - spent - 0.35 * c.recovery;
      if (id === 'cold-storage' && !P.hand.some((u) => u !== m.uid && staticWorth(s, p, idOf(s, u)) > 0)) return 0.2 + wall - spent;
      if (id === 'preheat') return s.active === p && moreToRise(s, p) > 0 ? 4 - spent : -1;
      if (id === 'bench-rest') return P.hand.some((u) => u !== m.uid && cardData(idOf(s, u)).kind === 'minion') && wallRoom(s, p) > 1 ? 1.9 - spent : -1;
      if (id === 'wind-up' && !bombsInHand(s, p).length && !armed(s, p).length) return 0.5 - spent;
      const size = grabSize(id, true);
      if (size) {
        const hit = grabHit(s, p, size);
        return (hit >= foe.mettle ? 40 : 0) + 1.2 * hit ** w.big + 0.8 * (opsWorth(d.resolve) - size) - spent - 0.35 * c.recovery;
      }
      const ops = d.resolve ?? [];
      if (ops.some((o) => o.op === 'nextGrab')) return P.stood && grabNext(s, p) ? 16 : -1;
      const setup = ops.some((o) => o.op === 'next');
      if (setup && (!P.stood || bestFollowUp(s, p, P.memory.length, w) <= 0)) return -1;
      // Set-up cards go before the attack they help.
      return opsWorth(ops) + wall - spent + (setup ? 14 : 0);
    }
    case 'minion': {
      const d = cardDef(idOf(s, m.uid));
      const hit = minionSwing(s, p, m.uid);
      if (m.at) return hitMinion(s, m.at, hit) + opsWorth(d.onHit) + opsWorth(d.onPlay) - 0.35 * m.memory.length;
      return (hit >= foe.mettle ? 30 : 0) + hit ** w.big + 0.5 * opsWorth(d.onHit) + opsWorth(d.onPlay) + 0.5 * bombSwing(s, p) - 0.35 * m.memory.length;
    }
    case 'memory': {
      const ops = cardDef(idOf(s, m.uid)).memory!.ops;
      if (ops.some((o) => o.op === 'next')) return P.stood && bestFollowUp(s, p, P.memory.length, w) > 0 ? 15 : -1;
      // A tether thrown on their turn is gone before you can use it.
      if (ops.some((o) => o.op === 'tether')) return s.active === p ? hookWorth(s, p) - 0.5 - w.spend * m.pitch.length : -1;
      return opsWorth(ops) - 0.5 - w.spend * m.pitch.length;
    }
    case 'chainLink': return bestFollowUp(s, p, P.memory.length - m.memory.length, w, m.into) - 0.55 * m.memory.length;
    case 'ability':
    case 'super': {
      const a = abilityDef(m.id);
      if (a.attack) {
        const hit = abilitySwing(s, p, m.id, m.wall.length);
        if (m.t === 'super' && m.at) return hitMinion(s, m.at, hit) - 0.6 * m.memory.length - 1.1 * m.wall.length + opsWorth(a.attack.after);
        return (hit >= foe.mettle ? 30 : 0) + hit ** w.big - 0.6 * m.memory.length - 1.1 * m.wall.length + opsWorth(a.attack.after);
      }
      switch (m.id) {
        case 'shadowstep': return Math.max(blood(s, p) < 3 ? 0.6 : -1, bestFollowUp(s, p, P.memory.length, w) - (blood(s, p) >= 3 ? 1 : 0));
        case 'anchor': return bestFollowUp(s, p, P.memory.length, w) - 1.1 * m.wall.length;
        case 'refuel': return goesAgain(s, p) && bestFollowUp(s, p, P.memory.length, w) > refuelWorth(s, p) + 1 ? 0.2 : refuelWorth(s, p);
        case 'short-fuse': {
          const due = bombsOf(s, p, p === 0 ? 1 : 0).filter((b) => b.fuse === 1).map((b) => b.uid);
          // Wait until they've spent cards blocking, unless there's nothing left to swing with.
          return due.length ? Math.max(0.3, 0.45 * blast(s, due.slice(0, 1)) - (P.stood ? soak(s, p) : 0)) - 0.3 * m.memory.length : -1;
        }
        case 'firestorm': {
          const thrown = bombsInHand(s, p).sort((a2, b) => blast(s, [b]) - blast(s, [a2])).slice(0, 2);
          const all = blast(s, [...bombsOf(s, p, p === 0 ? 1 : 0).map((b) => b.uid), ...thrown]);
          return (all - 2.5 * foe.hand.length >= foe.mettle ? 30 : 0) + all ** w.big * 0.8 - soak(s, p) - 0.6 * m.memory.length - thrown.length * w.spend - (P.stood ? 2 : 0);
        }
        case 'tidal-breaker': {
          const hit = grabHit(s, p, grabSize(m.id, false));
          return (hit >= foe.mettle ? 40 : 0) + 1.2 * hit ** w.big - 0.9 * m.memory.length;
        }
        case 'rise': return Math.max(...minionsInGrave(s, p).map((u) => riseWorth(s, p, u))) - 0.4 * m.memory.length;
        case 'fresh-batch': return 4.5 * Math.min(2, moreToRise(s, p)) - 0.9 * m.memory.length;
        case 'hook-throw': return hookWorth(s, p) - w.spend;
        case 'sanzu-crossing':
        case 'hand-cannon': return directWorth(s, p, m.id);
        case 'swap-blades': return P.stood && P.wall.length >= 3 ? 9 : -1;
        // Trade a wall card for one off the top, which could be anything.
        case 'case-swap': return 5.6 - wallKeep(s, p, m.wall[0]!, w);
        case 'rewrite': return 1.5 * Math.min(wallRoom(s, p), P.hand.length) - 0.8 * m.memory.length;
        case 'test-case': return 1.7 * Math.min(3, wallRoom(s, p)) - 0.8 * m.memory.length;
        case 'gale-force': return P.wall.length < 2 && P.hand.length >= 4 && P.stood ? 12 : -1;
        default: return opsWorth(opsOf(s, a)) - 0.6 * m.memory.length;
      }
    }
    default: return 0;
  }
}

/* ------------------------------------------------------------- defending */

/** What this attack does beyond damage if any of it gets through. */
function hitExtras(s: State): number {
  const c = s.combat!;
  const sent = (!c.at && s.players[c.attacker === 0 ? 1 : 0].magnet ? 2.5 : 0) + (c.isBomb ? 0 : passable(s, c.attacker).length ? 2.5 : 0);
  if (c.isSuper) return sent;
  const d = cardDef(c.src);
  return sent + (c.undertow ? 0.6 : 0) + opsWorth(d.onHit) + opsWorth(c.adapt === null ? undefined : d.adapt?.[c.adapt]?.onHit);
}

/** A minion that blocks is one she can Rise, so she'd rather block with those. */
const fuel = (s: State, p: PlayerId, u: Uid): number =>
  (s.players[p].hero === 'brie-auche' && !s.gearOff[p] && cardData(idOf(s, u)).kind === 'minion' ? (minionsInGrave(s, p).length ? 0.9 : 1.8) : 0);

/** Every distinct block, best first for this player. */
export function blocks(s: State, p: PlayerId, w: Lean): { m: Extract<Move, { t: 'block' }>; v: number }[] {
  const P = s.players[p];
  const pool = blockPool(s, p);
  const limit = Math.min(blockLimit(s), pool.length, 6);
  const extras = hitExtras(s);
  const out: { m: Extract<Move, { t: 'block' }>; v: number }[] = [];
  for (let n = 0; n <= limit; n++) {
    for (const uids of combinations(pool, n)) {
      // Some attacks grow with the number of blockers.
      const atk = currentAtk(withBlockers(s, uids));
      const def = uids.reduce((x, u) => x + cardData(idOf(s, u)).def, 0);
      const through = Math.max(0, atk - def);
      // Tatami cards in the wall are there to block.
      const cost = uids.reduce((x, u) => x + (P.hand.includes(u) ? w.card + 0.16 * value(s, u, w) + 0.6 * heldBack(s, u) - fuel(s, p, u) : 1), 0);
      const pain = w.pain * through + (through ? extras : 0) + (through >= P.mettle ? 500 + through : 0);
      out.push({ m: { t: 'block', uids }, v: -pain - cost - 0.05 * Math.max(0, def - atk) });
    }
  }
  return out.sort((a, b) => b.v - a.v);
}

/** ATK this step would add right now. */
const bonusOf = (s: State, o: Op): number =>
  (o.op === 'attackBonus' ? (o.atk ?? 0) : o.op === 'when' && (o.cond === 'undertow' ? s.combat?.undertow : o.cond === 'bomb' && s.combat?.isBomb) ? o.then.reduce((n, x) => n + bonusOf(s, x), 0) : 0);

/** What stopping something on the stack is worth. */
function counterWorth(s: State, p: PlayerId, what: 'action' | 'arc', w: Lean): number {
  const t = counterTargets(s, p, what).at(-1);
  if (!t || t.p === p) return 0;
  if (t.kind === 'reaction') {
    // Stopping their counter saves the Grab under it. Otherwise it takes back a guard.
    const saved = s.stack.find((i) => i.id === t.target);
    return saved?.p === p ? 1 + Math.max(2.5, 1.2 * grabDamage(s, saved)) : 3;
  }
  const hit = grabDamage(s, t);
  if (hit) return 1 + w.pain * hit + (hit >= s.players[p].mettle ? 500 : 0);
  return t.src === 'magnetize' ? 4 : 3.5;
}

/** Would this card stop the attack outright? */
function stops(s: State, id: string, memory = false): boolean {
  const c = s.combat;
  if (!c || !(memory ? cardDef(id).memory!.ops : cardDef(id).resolve)?.some((o) => o.op === 'counterAttack')) return false;
  // A Parry doesn't care where the attack came from.
  return (memory || c.from !== 'wall') && (c.isSuper || !cardDef(c.src).cantCounter);
}

/** Extra DEF a guard would have once it's paid for. */
function liveDef(s: State, p: PlayerId, id: string, m: Extract<Move, { t: 'play' }>): number {
  const extra = cardDef(id).def;
  if (!extra) return 0;
  const players = [...s.players] as State['players'];
  players[p] = { ...players[p], hand: players[p].hand.filter((u) => u !== m.uid && !m.pitch.includes(u)) };
  return extra({ s: { ...s, players }, p });
}

/** Reactions, for either side of an exchange. Passing is worth 0. */
export function answers(s: State, p: PlayerId, m: Move, w: Lean): number {
  if (m.t === 'super' && m.id === 'eye-of-the-storm') {
    if (!s.combat || s.combat.attacker === p) return -1;
    const now = Math.max(0, currentAtk(s) - currentDef(s));
    const saved = Math.min(4, now);
    return w.pain * saved + (saved === now && now ? hitExtras(s) : 0) + (plantable(s, p).length ? 2 : 0) + (now >= s.players[p].mettle && saved ? 400 : 0) - 1.1 * m.memory.length;
  }
  if (m.t === 'super' && m.id === 'peace-offering') {
    if (!s.combat || s.combat.attacker === p || s.combat.at) return -1;
    const now = incoming(s);
    const give = offered(s, p);
    const saved = Math.min(now, cardData(idOf(s, give)).def);
    return w.pain * saved + (saved === now && now ? hitExtras(s) : 0) + (now >= s.players[p].mettle && saved ? 400 : 0) - minionWorth(s, give) - 0.8 * m.memory.length;
  }
  // On their turn, only as it ends: until then those cards could still block.
  if (m.t === 'super' && m.id === 'rewrite') return s.decision?.kind === 'window' && s.decision.at === 'end' ? likes(s, p, m, w) : -1;
  if (m.t === 'super' && m.id === 'test-case') return -1;
  if (m.t === 'super') return directWorth(s, p, m.id);
  if (m.t !== 'play' && m.t !== 'memory') return -1;
  const id = idOf(s, m.uid);
  const d = cardDef(id);
  const ops = (m.t === 'memory' ? d.memory!.ops : d.resolve) ?? [];
  const cards = m.t === 'memory' ? m.pitch.length : m.pitch.length + (m.from === 'hand' ? 1 : 0.6);
  const mine = s.active === p;
  const spent = cards * (mine ? w.spend : w.card) + (m.t === 'memory' ? 0.8 * (m.memory?.length ?? 0) : 0);
  const counters = m.t === 'memory' ? d.memory!.counters : d.counters;
  if (counters) {
    const worth = counterWorth(s, p, counters, w);
    return worth ? worth + opsWorth(ops.filter((o) => o.op !== 'counter')) - spent : -1;
  }
  if (!s.combat) return -1;
  const through = Math.max(0, currentAtk(s) - currentDef(s));
  if (s.combat.attacker === p) {
    const more = ops.reduce((n, o) => n + bonusOf(s, o), 0);
    if (!more) return -1;
    const gain = Math.max(0, currentAtk(s) + more - currentDef(s)) - through;
    const foe = s.players[p === 0 ? 1 : 0];
    return gain + (through === 0 && gain > 0 ? hitExtras(s) : 0) + (through < foe.mettle && through + gain >= foe.mettle ? 50 : 0) - spent;
  }
  if (cardData(id).kind !== 'defenceReaction' && m.t === 'play') return -1;
  if (s.combat.at) {
    // Only a minion is at stake, so it's worth a card only if that saves a good one.
    const target = minionAt(s, s.combat.at);
    if (!target || m.t !== 'play') return -1;
    const life = lifeOf(s, target);
    return through >= life && through - cardData(id).def < life ? minionWorth(s, target.uid) - spent : -1;
  }
  const caught = stops(s, id, m.t === 'memory');
  const extra = (id === 'thorn-catch' && tethered(s, p) ? 3 : 0) + (id === 'hidden-blade' && m.t === 'play' && m.from === 'wall' ? 2 : 0) + (d.goesTo === 'wall' ? 1 : 0) + (m.t === 'play' && m.from === 'wall' && id !== 'hidden-blade' ? fromWallWorth(s, p, id) : 0);
  const def = caught ? through : m.t === 'play' ? cardData(id).def + liveDef(s, p, id, m) : opsWorth(ops);
  const stopped = Math.min(def, through);
  const perfect = def >= through;
  const P = s.players[p];
  return extra + (caught ? 0.8 * s.combat.blockers.length : 0) + w.pain * stopped + (perfect && through ? hitExtras(s) : 0) + (perfect ? opsWorth(d.perfectGuard) : 0)
    + (through >= P.mettle && through > 0 ? 500 : 0) - spent;
}

/** The minion to give up: the smallest one that stops it all, or else the one that stops the most. */
function offered(s: State, p: PlayerId): Uid {
  const now = incoming(s);
  const all = s.players[p].wall.filter((x) => x.crumbs !== undefined).map((x) => x.uid);
  const def = (u: Uid) => cardData(idOf(s, u)).def;
  return all.sort((a, b) => Math.min(now, def(b)) - Math.min(now, def(a)) || minionWorth(s, a) - minionWorth(s, b))[0]!;
}

/* ----------------------------------------------------------------- choices */

/** Cards that Reload set only attacks: a guard is better kept in hand. */
const RELOADS: Record<string, true> = { capacitor: true, 'static-field': true };

export function picks(s: State, p: PlayerId, w: Lean): string[] {
  const d = s.decision;
  if (d?.kind !== 'choose') return [];
  const P = s.players[p];
  const by = (f: (u: Uid) => number) => [...d.options].sort((a, b) => f(b) - f(a));
  const live = (u: Uid) => (cardData(idOf(s, u)).memoryAbility ? 1 : 0);
  switch (d.key) {
    case 'adapt': return [currentAtk(s) >= 0 ? '0' : '1'];
    case 'null': return by(live).slice(0, 1);
    // A minion in the graveyard is one to Rise. Anything else stays in hand.
    case 'prep': {
      const minions = by((u) => (s.active === p ? riseWorth(s, p, u) : -keep(idOf(s, u)))).filter((u) => cardData(idOf(s, u)).kind === 'minion');
      return minions.slice(0, d.max);
    }
    case 'rise': return by((u) => riseWorth(s, p, u)).slice(0, 1);
    case 'aim': {
      const uid = d.src.split(':')[1]!;
      const hit = minionSwing(s, p, uid);
      const extra = 0.5 * opsWorth(cardDef(idOf(s, uid)).onHit);
      const foe = s.players[p === 0 ? 1 : 0];
      const worth = (o: string) => (o === 'fighter' ? hit + (hit >= foe.mettle ? 30 : 0) : hitMinion(s, o, hit) + extra);
      return [...d.options].sort((a, b) => worth(b) - worth(a)).slice(0, 1);
    }
    case 'benchMinion':
    case 'salvage': return by((u) => keep(idOf(s, u))).slice(0, 1);
    case 'sortGrave': return d.options.filter((u) => cardData(idOf(s, u)).kind === 'minion');
    case 'sortOrder': return by((u) => value(s, u, w)).slice(0, 1);
    case 'offer': return [offered(s, p)];
    case 'yeast': return by((u) => minionWorth(s, u) / Math.max(1, lifeOf(s, minionAt(s, u)!))).slice(0, 1);
    case 'recall': return by((u) => value(s, u, w)).slice(0, d.min);
    case 'arc': return d.options.slice(0, 1);
    // A magnet is worth a Memory card unless there's no Grab to follow it.
    case 'magnetize': return by((u) => -live(u) - 0.1 * value(s, u, w)).slice(0, 1);
    case 'burn': return by((u) => -live(u) - 0.1 * value(s, u, w)).filter((u) => !live(u)).slice(0, 1);
    case 'plant':
    case 'passBack': return by((u) => blast(s, [u])).slice(0, 1);
    case 'throwBombs': return by((u) => blast(s, [u])).slice(0, d.max);
    case 'tickOne': return by((u) => { const b = s.bombs.find((x) => x.uid === u)!; return (b.wall === p ? -100 : 0) - 20 * b.fuse + blast(s, [u]); }).slice(0, 1);
    // Small ones first, to draw out their blocks.
    case 'bombOrder': return by((u) => -blast(s, [u])).slice(0, 1);
    case 'lookHand': return [];
    case 'place': return by((u) => value(s, u, w) + sprungWorth(idOf(s, u))).slice(0, Math.max(d.min, d.max));
    case 'rewrite': return by((u) => (cardData(idOf(s, u)).kind === 'attack' ? 3 : 0) + sprungWorth(idOf(s, u)) + value(s, u, w)).slice(0, d.max);
    // Pick up what does more from hand, and leave the attacks waiting.
    case 'reload': return d.options.filter((u) => cardData(idOf(s, u)).kind !== 'attack').slice(0, d.max);
    case 'howMany': return d.options.slice(-1);
    case 'loop': return [d.held!.reduce((n, u) => n + value(s, u, w), 0) / d.held!.length > 5 ? 'top' : 'bottom'];
    case 'handToWall': if (d.src in RELOADS) return by((u) => value(s, u, w) + sprungWorth(idOf(s, u))).filter((u) => cardData(idOf(s, u)).kind === 'attack').slice(0, d.max);
      return by((u) => (cardData(idOf(s, u)).kind === 'attack' ? 4 : 0) + value(s, u, w)).slice(0, d.max);
    case 'handToMemory': {
      // Fill Memory toward a Chain Link, or toward the strong Blood levels.
      const want = Math.max(0, 3 - P.memory.length);
      return by((u) => 2 * staticWorth(s, p, idOf(s, u)) - value(s, u, w)).slice(0, Math.min(d.max, Math.max(d.min, want)));
    }
    case 'lookTop': return keep(idOf(s, d.options[0]!)) < 3.4 ? d.options.slice(0, 1) : [];
    case 'graveToDeck': return by((u) => value(s, u, w)).slice(0, d.max);
    case 'blockerBonus': return d.options.slice(0, 1);
    case 'keepBlockers': return by((u) => cardData(idOf(s, u)).def).slice(0, d.min);
    case 'keepOneMemory': return by(live).slice(0, 1);
    case 'either': {
      // Claw: tether them, unless they already are.
      const good = (d.either ?? []).map((o) => (o.ops.some((x) => x.op === 'tether') && tethered(s, p) ? -1 : opsWorth(o.ops)));
      return [String(good.indexOf(Math.max(...good)))];
    }
    case 'swapHand': {
      // Trade your worst hand cards for Memory cards that beat them.
      const mem = [...P.memory].map((u) => value(s, u, w)).sort((a, b) => b - a);
      return by((u) => -value(s, u, w)).slice(0, d.max).filter((u, i) => (mem[i] ?? 0) > value(s, u, w) + 1);
    }
    case 'swapMemory': return by((u) => value(s, u, w)).slice(0, d.min);
    case 'memoryToDeck': {
      // Blood Rage hurts every turn and locks your Reactions, so come out of it if you can.
      const out = P.memory.length - 3;
      return out <= d.max ? by((u) => -live(u)).slice(0, out) : [];
    }
  }
}

/** The wall card to set: an attack worth swinging later, or any spare for Arielle's gas. */
export function setPick(s: State, p: PlayerId, w: Lean): Move {
  const P = s.players[p];
  if (!P.hand.length) return { t: 'set', uid: null };
  // A full wall leaves no slot to Rise into.
  if (P.hero === 'brie-auche' && !s.gearOff[p] && wallRoom(s, p) <= 1) return { t: 'set', uid: null };
  const uid = [...P.hand].sort((a, b) => rank(b) - rank(a))[0]!;
  function rank(u: Uid): number {
    const c = cardData(idOf(s, u));
    // An armed bomb gets planted for free the next time an attack connects.
    const bomb = c.kind === 'bomb' ? (armed(s, p).length < 2 ? 5 : 2) : 0;
    return sprungWorth(c.id) + (c.kind === 'attack' ? 3 : c.kind === 'minion' ? -4 : 0) + bomb - 0.5 * c.def + value(s, u, w);
  }
  return { t: 'set', uid };
}

/** A quick, sensible move for whoever is deciding. Every look ahead plays both sides with this. */
export function reflex(s: State, w: Lean): Move {
  const d = s.decision!;
  const p = d.p;
  switch (d.kind) {
    case 'block': return blocks(s, p, w)[0]!.m;
    case 'choose': return { t: 'choose', picks: picks(s, p, w) };
    case 'endSet': return setPick(s, p, w);
    case 'window': return { t: 'pass' };
    default: {
      let best: Move = d.kind === 'main' ? { t: 'endTurn' } : { t: 'pass' };
      let top = 0;
      for (const m of legalMoves(s, p)) {
        const v = d.kind === 'main' ? likes(s, p, m, w) : answers(s, p, m, w);
        if (v > top) [best, top] = [m, v];
      }
      return payWell(s, p, best, w);
    }
  }
}

/** Play on with reflexes until `stop` says so. */
export function playOn(s: State, leans: [Lean, Lean], stop: (s: State) => boolean, seen?: (before: State, m: Move, after: State) => void): State {
  for (let n = 0; n < 120 && !s.result && !stop(s); n++) {
    const m = reflex(s, leans[s.decision!.p]);
    const next = apply(s, m).state;
    seen?.(s, m, next);
    s = next;
  }
  return s;
}
