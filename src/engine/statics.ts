import { cardDef } from '../cards/effects';
import type { MemoryDef } from '../cards/define';
import type { PlayerId, State } from './types';

/** The ◆ Static abilities on in this player's Memory. Copies of the same one don't add up. */
export const statics = (s: State, p: PlayerId): { src: string; m: MemoryDef }[] => {
  const out: { src: string; m: MemoryDef }[] = [];
  for (const u of s.players[p].memory) {
    const src = s.cards[u]!.id;
    const m = cardDef(src).memory;
    if (m?.timing === 'static' && !out.some((x) => x.src === src)) out.push({ src, m });
  }
  return out;
};

/** What cards this player plays from their wall get right now. */
export const wallStatics = (s: State, p: PlayerId) => statics(s, p).flatMap(({ src, m }) => (m.fromWall ? [{ src, ...m.fromWall }] : []));
