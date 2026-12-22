import { cardData, heroData } from '../cards/library';
import { apply, check, currentAtk, currentDef, legalMoves, type Decision, type Move, type PlayerId, type State, type View } from '../engine';
import { guess } from './guess';
import { NO_HABITS, thrift, type Habits } from './habits';
import type { BotId } from './names';
import { planDead, planFor, type Plan } from './plans';
import { answers, blocks, likes, payWell, PLAIN, playOn, reflex, type Lean } from './reflex';
import { LEVEL, score, type Eyes } from './score';
import { idOf, swing } from './worth';

export interface Thought { move: Move; why: string }

export interface Profile {
  id: BotId;
  lean: Lean;
  eyes: Eyes;
  /** How many guesses at the hidden cards each option is tried against. 0 plays on instinct. */
  tries: number;
  /** How many turn ends to look past. */
  turns: number;
  options: number;
  /** The kinds of decision he thinks through. The rest are instinct. */
  looks: Decision['kind'][];
  /** How much landing his plan is worth. */
  plan: number;
  /** How fast it reads your habits. */
  learns: number;
}

const ALL: Decision['kind'][] = ['main', 'block', 'respond', 'window', 'choose', 'endSet'];

export const PROFILES: Record<BotId, Profile> = {
  timmy: {
    id: 'timmy',
    // No look ahead at all: he reaches for the big one and trusts his gut.
    lean: { ...PLAIN, card: 1.5, big: 1.1, spend: 0.4 }, eyes: LEVEL, tries: 0, turns: 0, options: 0, looks: [], plan: 0, learns: 0,
  },
  johnny: {
    id: 'johnny',
    lean: { ...PLAIN }, eyes: LEVEL, tries: 3, turns: 1, options: 7, looks: ALL, plan: 8, learns: 0.4,
  },
  spike: {
    id: 'spike',
    lean: { ...PLAIN }, eyes: LEVEL, tries: 14, turns: 1, options: 10, looks: ALL, plan: 0, learns: 1,
  },
};

const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
const key = (m: Move): string => JSON.stringify(m);

/** Stops after `n` more turns have ended. */
const after = (s: State, n: number) => {
  const until = s.turn + n;
  return (x: State) => x.turn >= until && x.decision?.kind === 'window' && x.decision.at === 'start';
};

/* ------------------------------------------------------- never miss, never die */

/** Does this move win this turn in every guess? */
function wins(worlds: State[], m: Move, me: PlayerId, lean: Lean): boolean {
  return worlds.every((w) => {
    const turn = w.turn;
    const end = playOn(apply(w, m).state, me === 0 ? [lean, PLAIN] : [PLAIN, lean], (x) => x.turn > turn);
    return end.result?.winner === me;
  });
}

/** Can this fighter live through the attack on the stack, if nothing more is added to it? */
function survives(s: State, me: PlayerId, depth = 0): boolean {
  if (s.result) return s.result.winner === me;
  const d = s.decision!;
  if (!s.combat || d.kind === 'main') return true;
  if (d.p !== me || d.kind !== 'respond') {
    const m: Move = d.kind === 'respond' ? { t: 'pass' } : reflex(s, PLAIN);
    return survives(apply(s, m).state, me, depth);
  }
  // A Reaction already on the stack counts once it resolves, so passing is always worth trying.
  if (survives(apply(s, { t: 'pass' }).state, me, depth)) return true;
  if (depth >= 3) return false;
  return legalMoves(s, me).some((m) => (m.t === 'play' || m.t === 'memory') && answers(s, me, m, PLAIN) > -50 && survives(apply(s, m).state, me, depth + 1));
}

/* ---------------------------------------------------------------- thinking */

interface Option { m: Move; v: number }

/** The options worth thinking about, best instinct first. */
function options(s: State, me: PlayerId, lean: Lean, most: number): Option[] {
  const d = s.decision!;
  if (d.kind === 'block') return blocks(s, me, lean).slice(0, most);
  const seen = new Set<string>();
  const out: Option[] = [];
  const add = (m: Move, v: number) => {
    const k = key(m);
    if (!seen.has(k)) { seen.add(k); out.push({ m, v }); }
  };
  add(reflex(s, lean), 100);
  for (const m of legalMoves(s, me)) {
    if (m.t === 'callIt') continue;
    if (d.kind === 'main') add(payWell(s, me, m, lean), m.t === 'endTurn' ? 60 : likes(s, me, m, lean));
    // Refuel for nothing, with free Anchors, could go round all day.
    else if (d.kind === 'choose' && d.src === 'refuel' && d.max > 0 && m.t === 'choose' && !m.picks.length) continue;
    else if (d.kind === 'choose') add(m, 0);
    else if (d.kind === 'endSet') add(m, m.t === 'set' && m.uid ? 1 : 0);
    else add(payWell(s, me, m, lean), m.t === 'pass' ? 60 : answers(s, me, m, lean));
  }
  return out.sort((a, b) => b.v - a.v).slice(0, most);
}

function leanWith(profile: Profile, plan: Plan | null): Lean {
  return plan ? { ...profile.lean, piece: plan.piece } : profile.lean;
}

/** Decide one move. The same view and seed always give the same answer, so undo changes nothing. */
export function think(v: View, id: BotId, seed: number, habits: Habits = NO_HABITS): Thought {
  const profile = PROFILES[id];
  const me = v.viewer;
  const foe = other(me);
  const d = v.decision!;
  const plan = profile.plan && !planDead(v) ? planFor(v.players[me].hero) : null;
  const lean = leanWith(profile, plan);
  const you: Lean = { ...PLAIN, card: PLAIN.card * thrift(habits, profile.learns) };
  const leans: [Lean, Lean] = me === 0 ? [lean, you] : [you, lean];
  const world = guess(v, seed);
  const legal = (m: Move) => !check(v, m);

  // Call an endless duel once it's offered and he isn't behind.
  if (legal({ t: 'callIt' }) && v.players[me].mettle > v.players[foe].mettle) return { move: { t: 'callIt' }, why: 'The duel was going nowhere, and he was ahead.' };

  // Everyone checks for a win first.
  if (d.kind === 'main' || (d.kind === 'respond' && v.combat?.attacker === me)) {
    const reach = v.players[foe].mettle <= 26;
    if (reach) {
      const worlds = [0, 1, 2].map((i) => guess(v, seed + 7919 * (i + 1)));
      const tries = options(world, me, lean, 8).filter((o) => o.m.t !== 'endTurn' && o.m.t !== 'pass' && legal(o.m));
      const kill = tries.find((o) => wins(worlds, o.m, me, lean));
      if (kill) return { move: kill.m, why: 'He saw a way to finish it this turn.' };
    }
  }

  // And nobody dies to something they could have stopped.
  if (d.kind === 'block' && currentAtk(world) >= world.players[me].mettle) {
    const live = blocks(world, me, lean).filter((o) => survives(apply(world, o.m).state, me));
    if (live.length) return { move: live[0]!.m, why: 'He had to stop that one to stay in the duel.' };
  }
  if (d.kind === 'respond' && v.combat?.attacker === foe && currentAtk(world) - currentDef(world) >= world.players[me].mettle) {
    const live = legalMoves(world, me).filter((m) => m.t !== 'pass' && survives(apply(world, m).state, me, 1));
    const best = live.map((m) => {
      // A nicer payment is only nicer if it still leaves him alive.
      const nicer = payWell(world, me, m, lean);
      return survives(apply(world, nicer).state, me, 1) ? nicer : m;
    }).sort((a, b) => answers(world, me, b, lean) - answers(world, me, a, lean))[0];
    if (best) return { move: best, why: 'He had to stop that one to stay in the duel.' };
  }

  const gut = reflex(world, lean);
  if (!profile.tries || !profile.looks.includes(d.kind)) return { move: gut, why: gutWhy(world, me, gut) };

  // Try each option against the same set of guesses, and keep the best average.
  const list = options(world, me, lean, profile.options).filter((o) => legal(o.m));
  if (list.length === 1) return { move: list[0]!.m, why: '' };
  const stop = after(world, profile.turns);
  const sums = list.map(() => 0);
  let ran = 0;
  let landed = 0;
  let top = 0;
  for (let i = 0; i < profile.tries; i++) {
    const w = i ? guess(v, seed + 104729 * i) : world;
    list.forEach((o, k) => {
      let hit = 0;
      let steps = 0;
      const see = (a: State, m: Move, b: State) => {
        if (a.decision!.p === me && a.decision!.kind === 'main') steps += 1;
        if (plan && !hit && a.active === me && plan.landed(a, m, b, me)) hit = 1;
      };
      const first = apply(w, o.m).state;
      see(w, o.m, first);
      const end = playOn(first, leans, stop, see);
      // Every move costs a little, so two routes to the same place aren't a tie, and nobody runs in circles.
      sums[k]! += score(end, me, profile.eyes) - 0.08 * steps + (plan ? profile.plan * hit + 1.2 * plan.ready(end, me) : 0);
      if (k === top) landed += hit;
    });
    ran += 1;
    // Drop the hopeless ones early, so the time goes to the close calls.
    if (i === 3 && list.length > 4) {
      const cut = [...sums].sort((a, b) => b - a)[3]!;
      for (let k = list.length - 1; k >= 0; k--) if (sums[k]! < cut - 12) { list.splice(k, 1); sums.splice(k, 1); }
      top = 0;
    }
  }
  const best = sums.indexOf(Math.max(...sums));
  const planned = plan && landed / ran > 0.4 ? `He was going for ${plan.name}.` : '';
  return { move: list[best]!.m, why: planned || searchWhy(world, me, list[best]!.m, gut) };
}

/* ----------------------------------------------------- reasons, for coaching */

function gutWhy(s: State, me: PlayerId, m: Move): string {
  if (m.t === 'play' && cardData(idOf(s, m.uid)).kind === 'attack') return `It was the biggest hit he had: ${swing(s, me, idOf(s, m.uid))} ATK.`;
  if (m.t === 'block') return m.uids.length ? 'He gave up a card or two so it would not hurt too much.' : 'He took it to keep his big cards.';
  if (m.t === 'super') return 'He had the Memory for a super, so of course he used it.';
  if (m.t === 'set') return 'He is saving something big for later.';
  return '';
}

function searchWhy(s: State, me: PlayerId, m: Move, gut: Move): string {
  if (m.t === 'block') return m.uids.length ? 'He decided those cards were worth less than the damage.' : 'He judged his cards worth more than the damage.';
  if (m.t === 'endTurn') return `He kept what he had left for ${heroData(s.players[other(me)].hero).name.split(' ')[0]}'s turn.`;
  if (key(m) !== key(gut)) return 'He looked ahead and found something better than the obvious play.';
  return 'It came out ahead when he played the turn through.';
}
