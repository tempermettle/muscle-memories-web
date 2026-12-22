/**
 * How strong are the bots? Each should beat a random player at least 90% of
 * the time, and Spike should beat the other two 55 to 70% of the time in
 * mirrors. Misses are reported. Cards are never changed to meet these.
 *
 *   npm run bots:check          about 4 minutes
 *   npm run bots:check -- 200   more duels for each matchup
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const HEROES = ['arielle-salt', 'drew-blood', 'anne-kerr', 'art-tillery', 'paul-ariety', 'brie-auche', 'cass-cade'];
const per = Number(process.argv[2] ?? 80);
const SHARDS = 4;

interface Goal { a: string; b: string; low: number; high: number; scale: number }
const goals: Goal[] = [
  ...['timmy', 'johnny', 'spike'].map((a) => ({ a, b: 'random', low: 90, high: 100, scale: a === 'timmy' ? 2 : 0.5 })),
  { a: 'spike', b: 'johnny', low: 55, high: 70, scale: 1 },
  { a: 'spike', b: 'timmy', low: 55, high: 70, scale: 0.5 },
];

const jobs = goals.flatMap((g) => HEROES.flatMap((h) => Array.from({ length: SHARDS }, (_, i) => ({ g, h, n: Math.max(2, Math.round((per * g.scale) / SHARDS)), from: 1 + i * 1000 }))));
const tally = new Map<string, { g: Goal; h: string; wins: number; n: number; slowest: number }>();

async function run(j: (typeof jobs)[number]): Promise<void> {
  const out = await new Promise<string>((done, fail) => {
    const p = spawn('npx', ['vite-node', 'scripts/arena.ts', j.g.a, j.g.b, j.h, j.h, String(j.n), String(j.from)]);
    let text = '';
    p.stdout.on('data', (d: Buffer) => { text += d.toString(); });
    p.stderr.on('data', (d: Buffer) => process.stderr.write(d));
    p.on('close', (code) => (code === 0 ? done(text) : fail(new Error(`A matchup stopped with code ${code}`))));
  });
  const r = JSON.parse(out.trim().split('\n').at(-1)!) as { wins: number; n: number; slowest: number };
  const key = `${j.g.a} ${j.g.b} ${j.h}`;
  const t = tally.get(key) ?? { g: j.g, h: j.h, wins: 0, n: 0, slowest: 0 };
  tally.set(key, { ...t, wins: t.wins + r.wins, n: t.n + r.n, slowest: Math.max(t.slowest, r.slowest) });
}

// Leave a couple of cores for everything else you're doing.
const lanes = Math.max(1, availableParallelism() - 2);
const queue = [...jobs];
await Promise.all(Array.from({ length: lanes }, async () => {
  for (let j = queue.shift(); j; j = queue.shift()) await run(j);
}));

let misses = 0;
for (const { g, h, wins, n, slowest } of [...tally.values()].sort((x, y) => goals.indexOf(x.g) - goals.indexOf(y.g))) {
  const rate = (100 * wins) / n;
  const give = 196 * Math.sqrt((rate / 100) * (1 - rate / 100) / n + 0.25 / (n * n));
  const ok = rate >= g.low && rate <= g.high;
  if (!ok) misses += 1;
  console.log(`${ok ? 'ok  ' : 'MISS'} ${g.a} against ${g.b}, ${h} mirror: ${rate.toFixed(0)}% ± ${give.toFixed(0)} over ${n} (goal ${g.low} to ${g.high}). Slowest move ${slowest}ms.`);
}
console.log(misses ? `${misses} goals missed.` : 'Every goal met.');
