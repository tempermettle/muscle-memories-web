import type { View } from '../engine';
import type { Thought } from './brain';
import type { BotId } from './names';
import type { Habits } from './habits';

let worker: Worker | null = null;
let count = 0;
const waiting = new Map<number, { done: (t: Thought) => void; fail: () => void }>();

function start(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<{ n: number; thought: Thought }>) => {
    waiting.get(e.data.n)?.done(e.data.thought);
    waiting.delete(e.data.n);
  };
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    waiting.forEach((w) => w.fail());
    waiting.clear();
  };
  return worker;
}

/** Ask a bot for its move. It is only ever sent its own view of the duel. */
export async function askBot(view: View, bot: BotId, seed: number, habits: Habits): Promise<Thought> {
  try {
    return await new Promise<Thought>((done, fail) => {
      const n = ++count;
      waiting.set(n, { done, fail: () => fail(new Error('The bot worker stopped')) });
      start().postMessage({ n, view, bot, seed, habits });
    });
  } catch {
    // No workers here (some embeds block them), so think on the page instead.
    const { think } = await import('./brain');
    return think(view, bot, seed, habits);
  }
}
