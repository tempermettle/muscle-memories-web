/** Test helper: play a rigged position by card id. */
import { cardData } from '../cards/library';
import { apply } from './engine';
import { chainLinkPrice, explain, explainAbility, explainChainLink, suggestPlay } from './legal';
import { abilityDef } from './heroes';
import { minionPrice } from './minions';
import { position, type Side } from './position';
import type { DuelConfig, GameEvent, Move, PlayerId, State, Uid } from './types';

export class Table {
  s: State;
  log: GameEvent[] = [];

  constructor(heroes: [string, string], me: Side, foe: Side = {}, cfg: Partial<DuelConfig> = {}) {
    this.s = position({ seed: 7, format: 'memento', heroes, ...cfg }, [me, foe]);
  }

  P(p: PlayerId) { return this.s.players[p]; }
  ids(p: PlayerId, zone: 'hand' | 'deck' | 'memory' | 'grave' | 'wall'): string[] {
    const uids = zone === 'wall' ? this.P(p).wall.map((w) => w.uid) : this.P(p)[zone];
    return uids.map((u) => this.s.cards[u]!.id);
  }
  uid(p: PlayerId, zone: 'hand' | 'deck' | 'memory' | 'grave' | 'wall', id: string): Uid {
    const uids = zone === 'wall' ? this.P(p).wall.map((w) => w.uid) : this.P(p)[zone];
    const u = uids.find((x) => this.s.cards[x]!.id === id);
    if (!u) throw new Error(`${cardData(id).name} is not in player ${p}'s ${zone}`);
    return u;
  }
  get who(): PlayerId { return this.s.decision!.p; }

  do(m: Move): this {
    const r = apply(this.s, m);
    this.s = r.state;
    this.log.push(...r.events);
    return this;
  }
  play(id: string, from: 'hand' | 'wall' = 'hand', pay: { pitch?: string[]; memory?: string[] } = {}): this {
    const p = this.who;
    const uid = this.uid(p, from, id);
    const m = suggestPlay(this.s, p, uid, from);
    if (pay.pitch) m.pitch = pay.pitch.map((c) => this.uid(p, 'hand', c));
    if (pay.memory) {
      const pool = [...this.P(p).memory, ...m.pitch];
      m.memory = pay.memory.map((c) => pool.find((u) => this.s.cards[u]!.id === c)!);
    }
    return this.do(m);
  }
  memory(id: string, pitch: string[] = []): this {
    const p = this.who;
    return this.do({ t: 'memory', uid: this.uid(p, 'memory', id), pitch: pitch.map((c) => this.uid(p, 'hand', c)) });
  }
  ability(id: string, wall: string[] = [], pitch?: string): this {
    const p = this.who;
    return this.do({
      t: 'ability', id, memory: this.P(p).memory.slice(0, abilityDef(id).memory(this.s, p)), wall: wall.map((c) => this.uid(this.who, 'wall', c)),
      ...(pitch && { pitch: [this.uid(this.who, 'hand', pitch)] }),
    });
  }
  super(id: string, wall: string[] = []): this {
    const p = this.who;
    return this.do({ t: 'super', id, memory: this.P(p).memory.slice(0, 3), wall: wall.map((c) => this.uid(p, 'wall', c)) });
  }
  /** Attack with a minion in play, at the fighter or at one of their minions. */
  minion(id: string, at?: string): this {
    const p = this.who;
    const uid = this.uid(p, 'wall', id);
    return this.do({ t: 'minion', uid, memory: this.P(p).memory.slice(0, minionPrice(this.s, uid)), ...(at && { at: this.uid(p === 0 ? 1 : 0, 'wall', at) }) });
  }
  /** An attack card that goes for a minion. */
  hit(id: string, at: string): this {
    const p = this.who;
    return this.do({ ...suggestPlay(this.s, p, this.uid(p, 'hand', id), 'hand'), at: this.uid(p === 0 ? 1 : 0, 'wall', at) });
  }
  slot(p: PlayerId, id: string) { return this.P(p).wall.find((w) => this.s.cards[w.uid]!.id === id); }
  chainLink(into?: string): this {
    const p = this.who;
    const uid = into ? this.uid(p, this.ids(p, 'hand').includes(into) ? 'hand' : 'wall', into) : null;
    return this.do({ t: 'chainLink', memory: this.P(p).memory.slice(0, chainLinkPrice(this.s, p, uid)), ...(uid && { into: uid }) });
  }
  block(...ids: string[]): this {
    const p = this.who;
    return this.do({ t: 'block', uids: ids.map((c) => this.uid(p, this.ids(p, 'hand').includes(c) ? 'hand' : 'wall', c)) });
  }
  pass(): this { return this.do({ t: 'pass' }); }
  /** Both players pass, so the stack resolves. */
  resolve(): this {
    if (this.s.decision?.kind === 'block') this.block();
    while (this.s.decision?.kind === 'respond') this.pass();
    return this;
  }
  /** Pick by card id, or by position for choices that aren't cards. */
  choose(...picks: string[]): this {
    const d = this.s.decision;
    if (d?.kind !== 'choose') throw new Error(`Nothing to choose: ${d?.kind}`);
    const left = [...d.options];
    return this.do({
      t: 'choose',
      picks: picks.map((x) => {
        const i = left.findIndex((o) => o === x || this.s.cards[o]?.id === x);
        if (i < 0) throw new Error(`${x} is not an option`);
        return left.splice(i, 1)[0]!;
      }),
    });
  }
  endTurn(): this {
    this.do({ t: 'endTurn' });
    if (this.s.decision?.kind === 'window') this.pass();
    return this;
  }
  /** End the turn, set nothing, and arrive at the other player's main phase. */
  nextTurn(): this {
    this.endTurn();
    while (this.s.decision && this.s.decision.kind !== 'main') {
      const k = this.s.decision.kind;
      if (k === 'endSet') this.do({ t: 'set', uid: null });
      else if (this.s.decision.kind === 'choose') this.do({ t: 'choose', picks: this.s.decision.options.slice(0, this.s.decision.min) });
      else this.pass();
    }
    return this;
  }
  why(id: string, from: 'hand' | 'wall' | 'memory' = 'hand', p: PlayerId = this.who): string | null {
    return explain(this.s, p, this.uid(p, from, id), from)?.code ?? null;
  }
  whyAbility(id: string, p: PlayerId = this.who): string | null { return explainAbility(this.s, p, id)?.code ?? null; }
  whyChain(p: PlayerId = this.who): string | null { return explainChainLink(this.s, p)?.code ?? null; }
  last<E extends GameEvent['e']>(e: E): Extract<GameEvent, { e: E }> {
    const x = this.log.filter((y) => y.e === e).at(-1);
    if (!x) throw new Error(`No ${e} event`);
    return x as Extract<GameEvent, { e: E }>;
  }
  count(e: GameEvent['e']): number { return this.log.filter((x) => x.e === e).length; }
}
