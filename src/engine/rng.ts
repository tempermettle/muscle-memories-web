/** One step of mulberry32. The state is a plain integer kept in the duel, so any duel replays. */
export function step(state: number): { state: number; value: number } {
  const next = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { state: next, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

/** A small stand-alone generator for bots, tests and tools. */
export function makeRng(seed: number): { next(): number; int(n: number): number; pick<T>(xs: readonly T[]): T } {
  let s = seed | 0;
  const next = () => {
    const r = step(s);
    s = r.state;
    return r.value;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    pick: (xs) => {
      if (!xs.length) throw new Error('pick from an empty list');
      return xs[Math.floor(next() * xs.length)]!;
    },
  };
}
