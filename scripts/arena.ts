/** Play one matchup many times. Run by bots-check, or alone: npx vite-node scripts/arena.ts spike timmy drew-blood drew-blood 40 */
import { randomMove } from '../src/bots/random';
import { PROFILES, think } from '../src/bots/brain';
import type { BotId } from '../src/bots/names';
import { watch } from '../src/bots/habits';
import { apply, newDuel, viewFor, type GameEvent, type PlayerId } from '../src/engine';

// Try a change without editing the bots: TUNE='{"timmy":{"lean":{"card":2}}}'
for (const [id, change] of Object.entries(JSON.parse(process.env.TUNE ?? '{}') as Record<BotId, { lean?: object; eyes?: object }>)) {
  const p = PROFILES[id as BotId];
  PROFILES[id as BotId] = { ...p, ...change, lean: { ...p.lean, ...change.lean }, eyes: { ...p.eyes, ...change.eyes } };
}

type Seat = BotId | 'random';
const [a, b, heroA, heroB, count, from] = process.argv.slice(2) as [Seat, Seat, string, string, string, string?];
const seats = [a, b];
let wins = 0;
let turns = 0;
let long = 0;
let slowest = 0;
let spent = 0;
let moves = 0;
const n = Number(count);
const base = Number(from ?? 1);
for (let i = 0; i < n; i++) {
  const seed = base + i;
  const start = newDuel({ seed, format: 'memento', heroes: [heroA, heroB], first: (i % 2) as PlayerId });
  let s = start.state;
  const events: GameEvent[] = [];
  for (let k = 0; !s.result && k < 3000; k++) {
    const p = s.decision!.p;
    const v = viewFor(s, p);
    const who = seats[p]!;
    const t0 = performance.now();
    const m = who === 'random' ? randomMove(v, seed * 31 + k * 977) : think(v, who, seed * 31 + k * 977, watch(events, p === 0 ? 1 : 0)).move;
    if (who !== 'random') { const ms = performance.now() - t0; slowest = Math.max(slowest, ms); spent += ms; moves += 1; }
    const r = apply(s, m);
    s = r.state;
    // Only what the habits read, and both players see these.
    events.push(...r.events.filter((e) => e.e === 'resolve' || e.e === 'respond'));
  }
  if (!s.result) throw new Error(`${a} as ${heroA} against ${b} as ${heroB}, seed ${seed}: the duel never ended`);
  wins += s.result?.winner === 0 ? 1 : s.result?.winner === 1 ? 0 : 0.5;
  turns += s.turn;
  long = Math.max(long, s.turn);
}
console.log(JSON.stringify({ secs: Math.round(performance.now() / 1000), long, a, b, heroA, heroB, n, wins, turns: turns / n, slowest: Math.round(slowest), mean: +(spent / Math.max(1, moves)).toFixed(1) }));
