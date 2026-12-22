import { deckList } from '../cards/library';
import { isHidden, makeRng, type PlayerId, type State, type Uid, type View } from '../engine';

/**
 * Fill a view's blanks with cards that could really be there, giving a whole
 * duel to try moves in. You know your own deck list. For theirs you assume the
 * hero's ready-made deck, less every card you can see.
 */
export function guess(v: View, seed: number): State {
  const rng = makeRng(seed);
  const s = structuredClone({ ...v, cards: {} }) as State & { viewer?: PlayerId };
  delete s.viewer;
  s.cards = { ...v.cards };
  s.rng = seed | 0;
  const look = v.decision?.kind === 'choose' && v.decision.p === v.viewer && ['lookTop', 'sortGrave', 'sortOrder'].includes(v.decision.key) ? v.decision : null;
  const known = look ? [...(look.held ?? []), ...look.options] : [];

  for (const p of [0, 1] as PlayerId[]) {
    const P = s.players[p];
    // Cards you are being shown sit on top of your deck, not among the unknowns.
    if (p === v.viewer) known.forEach((u, i) => { P.deck[i] = u; });
    const list = p === v.viewer ? P.list : deckList(P.hero, v.format);
    const pool = [...list];
    for (const c of Object.values(s.cards)) {
      if (c.owner !== p || isHidden(c.uid)) continue;
      const i = pool.indexOf(c.id);
      if (i >= 0) pool.splice(i, 1);
    }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    const fill = (uid: Uid) => {
      if (isHidden(uid)) s.cards[uid] = { uid, id: pool.pop() ?? rng.pick(list), owner: p };
    };
    P.hand.forEach(fill);
    P.wall.forEach((w) => fill(w.uid));
    P.deck.forEach(fill);
    P.list = list;
  }
  return s;
}
