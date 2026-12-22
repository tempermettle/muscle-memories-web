import type { View } from '../engine';
import { think } from './brain';
import type { BotId } from './names';
import type { Habits } from './habits';

export interface Ask { n: number; view: View; bot: BotId; seed: number; habits: Habits }

/** Bots think here, away from the page, so the table never drops a frame. */
self.onmessage = (e: MessageEvent<Ask>) => {
  const { n, view, bot, seed, habits } = e.data;
  self.postMessage({ n, thought: think(view, bot, seed, habits) });
};
