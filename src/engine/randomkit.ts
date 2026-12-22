/** Test helper: random players, with every state checked. */
import { currentAtk, currentDef } from './combat';
import { apply, newDuel } from './engine';
import { legalMoves } from './legal';
import { makeRng } from './rng';
import type { DuelConfig, GameEvent, Move, PlayerId, State } from './types';

/** Every card is in exactly one place, with nothing lost, copied or overflowing. */
function audit(s: State, size: number): void {
  const seen = new Set<string>();
  const see = (uid: string) => {
    if (seen.has(uid)) throw new Error(`${uid} is in two places`);
    seen.add(uid);
  };
  for (const p of [0, 1] as PlayerId[]) {
    const P = s.players[p];
    for (const u of [...P.hand, ...P.deck, ...P.memory, ...P.grave, ...P.wall.map((w) => w.uid)]) {
      if (s.cards[u]!.owner !== p) throw new Error(`${u} is in the wrong player's zone`);
      see(u);
    }
    if (P.wall.length > P.wallSize + (s.arena.includes('tatami-room') ? 1 : 0)) throw new Error('The wall is over its limit');
    if (!s.result && P.mettle <= 0) throw new Error('A fighter at 0 is still playing');
  }
  for (const b of s.bombs) see(b.uid);
  for (const i of s.stack) if (i.uid) see(i.uid);
  if (s.resolving?.uid) see(s.resolving.uid);
  for (const b of s.combat?.blockers ?? []) see(b.uid);
  if (seen.size !== size) throw new Error(`${seen.size} cards, not ${size}`);
  if (!s.result && !s.decision) throw new Error('Nobody is deciding');
  if (s.decision?.kind === 'main' && s.bombs.some((b) => b.fuse <= 0)) throw new Error('A bomb should have gone off');
  if (s.decision?.kind === 'main' && (s.stack.length || s.combat || s.resolving)) throw new Error('Main phase with a stack');
  if (s.combat && (currentAtk(s) < 0 || currentDef(s) < 0)) throw new Error('A negative number');
}

export interface Run { s: State; moves: Move[]; events: GameEvent[] }

export function randomDuel(cfg: DuelConfig): Run {
  const rng = makeRng(cfg.seed * 7919 + 1);
  const start = newDuel(cfg);
  let s = start.state;
  const size = Object.keys(s.cards).length;
  const moves: Move[] = [];
  const events = [...start.events];
  while (!s.result) {
    if (moves.length > 6000) throw new Error(`Seed ${cfg.seed} never ended`);
    // Play long past the first offer to call it, so the late game gets tested too.
    const patient = s.calmTurns < 40;
    const options = legalMoves(s, s.decision!.p).filter((m) => m.t !== 'callIt' || !patient);
    if (!options.length) throw new Error(`No legal move for ${s.decision!.kind}`);
    // Pick a kind of move first, so big block and choice lists don't swamp the rest.
    const kinds = [...new Set(options.map((m) => m.t))];
    const kind = rng.pick(kinds);
    const m = rng.pick(options.filter((x) => x.t === kind));
    const r = apply(s, m);
    s = r.state;
    moves.push(m);
    events.push(...r.events);
    audit(s, size);
  }
  return { s, moves, events };
}

export const matchups: [string, string][] = [
  ['arielle-salt', 'arielle-salt'], ['drew-blood', 'drew-blood'], ['arielle-salt', 'drew-blood'], ['drew-blood', 'arielle-salt'],
  ['anne-kerr', 'drew-blood'], ['arielle-salt', 'anne-kerr'], ['anne-kerr', 'anne-kerr'],
  ['art-tillery', 'arielle-salt'], ['drew-blood', 'art-tillery'], ['art-tillery', 'art-tillery'], ['anne-kerr', 'art-tillery'],
  ['brie-auche', 'brie-auche'], ['brie-auche', 'paul-ariety'], ['drew-blood', 'brie-auche'], ['arielle-salt', 'brie-auche'], ['brie-auche', 'art-tillery'],
  ['paul-ariety', 'paul-ariety'], ['paul-ariety', 'arielle-salt'], ['drew-blood', 'paul-ariety'], ['art-tillery', 'paul-ariety'],
  ['cass-cade', 'cass-cade'], ['cass-cade', 'paul-ariety'], ['drew-blood', 'cass-cade'], ['cass-cade', 'brie-auche'], ['arielle-salt', 'cass-cade'], ['cass-cade', 'anne-kerr'], ['art-tillery', 'cass-cade'],
];
