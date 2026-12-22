import { CARDS } from '../cards/effects';
import { cardData, heroData, arenaData } from '../cards/library';
import { abilityDef, type GameEvent, type PlayerId, type State, type Uid } from '../engine';

export interface Line { side: 'me' | 'opp' | 'sys'; verb: string; text: string; card?: string }

/** Words for what happened, from your side of the table. */
export class Teller {
  /** When both sides play the same hero, `rival` tells them apart. */
  constructor(private s: Pick<State, 'cards' | 'players'>, private me: PlayerId | null, private rival = '', private near = '') {}

  who(p: PlayerId): string { return p === this.me ? 'You' : this.near && !p && this.s.players[0].hero === this.s.players[1].hero ? this.near : this.rival && this.s.players[0].hero === this.s.players[1].hero ? this.rival : heroData(this.s.players[p].hero).name.split(' ')[0]!; }
  whose(p: PlayerId): string { return p === this.me ? 'your' : `${this.who(p)}'s`; }
  /** "You play", "Drew plays". */
  does(p: PlayerId, verb: string): string { return `${this.who(p)} ${p === this.me ? verb : /(ch|sh|s|x|go)$/.test(verb) ? `${verb}es` : `${verb}s`}`; }
  /** The same, as the one something is done to. */
  whom(p: PlayerId): string { return p === this.me ? 'you' : this.who(p); }
  card(uid: Uid | null): string { return uid && this.s.cards[uid] ? cardData(this.s.cards[uid]!.id).name : 'a card'; }
  /** A stack item or effect source: a card, an ability or an arena. */
  src(id: string): string {
    const base = id.split(':')[0]!;
    const own: Record<string, string> = { 'blood-rage': 'Blood Rage', plant: 'Plant a bomb', 'pass-back': 'Pass it back', bomb: 'Bombs away', leaven: 'Leaven', stale: 'Stale' };
    if (own[base]) return own[base]!;
    for (const find of [() => cardData(base).name, () => abilityDef(base).name, () => arenaData(base).name]) {
      try { return find(); } catch { /* try the next kind */ }
    }
    return base;
  }

  line(e: GameEvent, all: GameEvent[]): Line | null {
    const p = e.player;
    const side = p === (this.me ?? 0) ? 'me' : 'opp';
    const say = (verb: string, text: string, card?: string): Line => ({ side, verb, text, card });
    const cards = (us: (Uid | null)[]) => us.map((u) => this.card(u)).join(', ');
    switch (e.e) {
      case 'duelStart': return { side: 'sys', verb: 'Start', text: `${this.does(e.first, 'go')} first.` };
      case 'declare': {
        const paid = all.filter((x) => x.e === 'move' && x.reason === 'pitch').length;
        const pay = paid ? `, pitching ${paid}` : '';
        const from = e.sprung ? ' from the wall' : '';
        if (e.item.from === 'minion') return say('Attack', `${this.whose(p)[0]!.toUpperCase()}${this.whose(p).slice(1)} ${this.src(e.item.src)} attacks.`, e.item.src);
        if (e.item.kind === 'attack') return say('Attack', `${this.does(p, 'attack')} with ${this.src(e.item.src)}${from}${pay}.`, e.item.src);
        return say('Action', `${this.does(p, e.item.uid ? 'play' : 'use')} ${this.src(e.item.src)}${from}${pay}.`, e.item.src);
      }
      case 'respond': return say(e.item.as === 'memory' ? '◆' : 'Respond', `${this.does(p, 'answer')} with ${this.src(e.item.src)}${e.item.from === 'wall' ? ' from the wall' : ''}.`, e.item.src);
      case 'instant': return say(e.item.as === 'memory' ? '◆' : 'Instant', `${this.does(p, 'use')} ${this.src(e.item.src)}${e.item.from === 'wall' ? ' from the wall' : ''}.`, e.item.src);
      case 'super': return say('Super', `${this.does(p, 'unleash')} ${this.src(e.id)}!`);
      case 'ability': return e.id === 'refuel' || e.id === 'magnetize' ? null : say('Ability', `${this.does(p, 'use')} ${this.src(e.id)}.`);
      case 'block': return say('Block', e.uids.length ? `${this.does(p, 'block')} with ${cards(e.uids)} (${e.def} DEF).` : `${this.does(p, "don't block").replace("don't blocks", "doesn't block")}.`);
      case 'counter': return say('Counter', `${this.src(e.by)} counters ${this.src(e.target.src)}.`, e.by);
      case 'fizzle': return say('Miss', `${this.src(e.item.src)} has nothing left to counter.`);
      case 'resolve':
        if (e.item.kind !== 'attack') return null;
        if (e.outcome === 'gone') return say('Miss', `${this.src(e.item.src)} finds its target gone.`, e.item.src);
        if (e.at) return say('Hit', `${this.src(e.item.src)} hits ${this.card(e.at)} for ${e.damage}${e.def ? `: ${e.atk} against ${e.def}` : ''}.`, e.item.src);
        return say(e.outcome === 'full' ? 'Blocked' : 'Hit', e.outcome === 'full'
          ? `${this.src(e.item.src)} is fully blocked: ${e.atk} against ${e.def}.`
          : `${this.src(e.item.src)} hits for ${e.damage}${e.def ? `: ${e.atk} against ${e.def}` : ''}.`, e.item.src);
      case 'grab': return say('Grab', `${this.src(e.src)} grabs ${e.to === this.me ? 'you' : this.who(e.to)} for ${e.n}.`);
      case 'damage':
        if (all.some((x) => x.e === 'grab' && x.src === e.src && x.n === e.n)) return null;
        if (all.some((x) => x.e === 'resolve' && x.item.kind === 'attack' && x.item.src === e.src && x.damage === e.n)) return null;
        return say('Damage', `${this.src(e.src)} deals ${e.n} to ${e.to === this.me ? 'you' : this.who(e.to)}.`);
      case 'perfectGuard': return say('Guard', `Perfect Guard: ${this.src(e.src)} pays off.`, e.src);
      case 'guardBreak': return { side: 'sys', verb: 'Arena', text: `Guard break! The arena moves to ${this.src(e.arena)}.` };
      case 'arena': return { side: 'sys', verb: 'Arena', text: `The arena is ${this.src(e.id)}.` };
      case 'stand':
        if (e.reason === 'turn') return null;
        return say(e.reason === 'chainLink' ? 'Chain Link' : 'Stand', `${this.does(p, 'stand')} and ${p === this.me ? 'go' : 'goes'} again.`);
      case 'choice': return say(e.key === 'loop' ? 'Arena' : e.key === 'either' ? 'Choose' : 'Adapt', `${this.src(e.src)}: ${e.label}.`);
      case 'reshuffle': return say('Shuffle', `${this.does(p, 'shuffle')} ${p === this.me ? 'your' : 'their'} graveyard into a new deck.`);
      case 'trim': return say('Guard Crush', `${this.does(p, 'take')} back ${cards(e.uids)}.`);
      case 'counters':
        if (e.what === 'blade') return say('Blades', e.n ? `${this.does(p, 'get')} ${p === this.me ? 'your' : 'their'} blades back.` : `${this.does(p, 'lose')} ${p === this.me ? 'your' : 'their'} blades to a full block.`);
        if (e.what === 'tether') {
          const who = this.whom(p === 0 ? 1 : 0);
          return say('Tether', e.n ? `${this.does(p, 'tether')} ${who}.` : `${p === this.me ? 'Your' : this.whose(p)} tether lets go.`);
        }
        if (e.what === 'magnet') {
          const who = this.whom(p === 0 ? 1 : 0);
          return say('Magnet', e.n ? `${this.does(p, 'magnetize')} ${who}.` : `The magnet comes off ${who}.`);
        }
        return e.n === 4 ? say('Blood Rage', `${this.does(p, 'enter')} Blood Rage.`) : null;
      case 'stick': {
        const wall = `${this.whose(e.wall)} wall`;
        const name = this.card(e.uid);
        if (e.how === 'pass') return say('Pass back', `${this.does(p, 'pass')} ${name} back to ${wall}.`);
        return say(e.how === 'plant' ? 'Plant' : 'Bomb', e.how === 'plant' ? `${this.does(p, 'plant')} ${name} in ${wall}.` : `${name} sticks to ${wall}.`);
      }
      case 'fuse': return e.n ? say('Fuse', `${this.card(e.uid)} burns down to ${e.n}.`) : null;
      case 'bombOff': return say('Boom', `${this.src(e.item.src)} goes off in ${this.whose(p === 0 ? 1 : 0)} wall!`, e.item.src);
      case 'minionEnter': return say(e.how === 'rise' ? 'Rise' : 'Minion', e.how === 'rise' ? `${this.card(e.uid)} rises in ${this.whose(p)} wall.` : `${this.card(e.uid)} settles in ${this.whose(p)} wall, rested.`);
      case 'minionLeave': return e.to === 'grave' ? say('Minion', `${this.card(e.uid)} goes to the graveyard.`) : null;
      case 'crumbs':
        if (all.some((x) => x.e === 'resolve' && x.at === e.uid)) return null;
        return say('Stale', `${this.card(e.uid)} takes ${e.add === 1 ? 'a crumb' : `${e.add} crumbs`}.`);
      case 'gain': return say('Mettle', `${this.src(e.src)}: ${this.does(p, 'gain').replace('You', 'you')} ${e.n} Mettle.`);
      case 'move': return this.moveLine(e, say);
      case 'duelEnd': return {
        side: 'sys', verb: 'End',
        text: e.winner === null ? 'The duel is a draw.' : `${this.does(e.winner, 'win')}${e.reason === 'knockout' ? ' by knockout' : ' on Mettle'}.`,
      };
      default: return null;
    }
  }

  private moveLine(e: Extract<GameEvent, { e: 'move' }>, say: (verb: string, text: string, card?: string) => Line): Line | null {
    const p = e.owner;
    const name = this.card(e.uid);
    const their = p === this.me ? 'your' : 'their';
    const known = this.me === null || p === this.me;
    const step = `${e.from}>${e.to}`;
    if (e.reason === 'null') return say('Null', `${name} is destroyed from ${this.whose(p)} Memory.`);
    if (e.reason === 'burn') return say('Burn', `${this.does(p, 'burn')} ${name} from Memory.`);
    if (e.reason === 'rattle') return say('Rattle', `${known ? name : 'A card'} is knocked from ${this.whose(p)} hand into ${their} wall.`);
    if (e.reason === 'prep') return say('Prep', `${this.does(p, 'put')} ${name} into ${their} graveyard.`);
    if (step === 'deck>grave') return say('Graveyard', `${name} goes from ${this.whose(p)} deck to ${their} graveyard.`);
    if (step === 'grave>hand') return say('Take back', `${this.does(p, 'take')} ${name} back from ${their} graveyard.`);
    if (step === 'hand>wall' && e.reason === 'bench') return null;
    if (e.reason === 'place') return say('Place', `${this.does(p, 'put')} ${name} face up in ${their} wall.`);
    if (step === 'deck>wall') return say('Wall', `${name} goes face up from ${this.whose(p)} deck into ${their} wall.`);
    if (e.reason === 'reload') return say('Reload', `${this.does(p, 'take')} ${name} back from ${their} wall.`);
    if (step === 'hand>wall') return say('Set', `${this.does(p, 'set')} ${known ? name : 'a card'} in ${their} wall.`);
    if (step === 'wall>deck' && e.reason !== 'vent') return say('Wall', `${known ? name : 'A card'} goes from ${this.whose(p)} wall to the bottom of ${their} deck.`);
    if (e.reason === 'tatami') return say('Tatami', `${name} stays in ${this.whose(p)} wall, ready to block.`);
    if (e.reason === 'recall') return say('Recall', `${this.does(p, 'take')} ${name} back from Memory.`);
    if (step === 'memory>hand' && e.reason === 'swap') return say('Swap', `${this.does(p, 'take')} ${name} from Memory.`);
    if (step === 'hand>memory' && e.reason !== 'pitch') return say('Memory', `${this.does(p, 'put')} ${name} into Memory.`);
    if (step === 'deck>memory') return say('Memory', `${name} goes from ${this.whose(p)} deck into Memory.`);
    if (step === 'deck>hand' && e.reason !== 'drawUp' && e.reason !== 'setup') return say('Draw', `${this.does(p, 'draw')} ${name}.`);
    return null;
  }
}

/* ------------------------------------------------------------- big moments */

export type Moment =
  | { kind: 'callout'; text: string; sub: string; tone: 'green' | 'blue' | 'orange' }
  | { kind: 'banner'; text: string; mine: boolean };

/** Callouts for our supers are one of the new pieces, so they can be judged apart from the old set. */
export const NEW_MOTION = true;

/** `me` is null when nobody at the table is you. */
export function momentOf(e: GameEvent, t: Teller, me: PlayerId | null): Moment | null {
  const again = `${t.does(e.player, 'stand')} and ${e.player === me ? 'go' : 'goes'} again`;
  const call = (text: string, tone: 'green' | 'blue' | 'orange', sub: string): Moment => ({ kind: 'callout', text, tone, sub });
  switch (e.e) {
    case 'turnStart': return { kind: 'banner', text: e.player === me ? 'Your turn' : `${t.whose(e.player)} turn`, mine: e.player === (me ?? 0) };
    case 'stand':
      if (e.reason === 'chainLink') return call('CHAIN LINK', 'green', again);
      if (e.reason === 'teleport') return call('TELEPORT', 'green', again);
      if (e.reason === 'anchor') return call('ANCHOR', 'green', again);
      if (e.reason === 'shadowstep') return call('SHADOWSTEP', 'green', again);
      return null;
    case 'counter': return CARDS[e.by]?.memory?.parry ? call('PARRY', 'blue', `Countered: ${t.src(e.by)} stops ${t.src(e.target.src)}`) : call('COUNTERED', 'blue', `${t.src(e.by)} stops ${t.src(e.target.src)}`);
    case 'perfectGuard': return call('PERFECT GUARD', 'blue', `${t.src(e.src)} pays off`);
    case 'guardBreak': return call('GUARD BREAK', 'orange', `${t.whose(e.player)[0]!.toUpperCase()}${t.whose(e.player).slice(1)} hand is empty. On to ${t.src(e.arena)}`);
    case 'super': return NEW_MOTION ? call(t.src(e.id).toUpperCase(), 'orange', `${t.whose(e.player)[0]!.toUpperCase()}${t.whose(e.player).slice(1)} super`) : null;
    case 'duelEnd': {
      const sub = e.winner === null ? 'A draw' : `${t.does(e.winner, 'win')}`;
      return call(e.reason === 'knockout' ? 'K.O.' : 'DECISION', 'orange', e.reason === 'knockout' ? sub : `${sub}${e.winner === null ? '' : ' on Mettle'}`);
    }
    default: return null;
  }
}
