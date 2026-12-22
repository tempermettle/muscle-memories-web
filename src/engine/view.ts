import type { GameEvent, PlayerId, State, Uid } from './types';

/**
 * The duel as one player sees it: the same shape as State, with every hidden
 * card replaced by a blank, and their deck list and the random seed removed. Bots, hints and the
 * stream only ever get this.
 */
export type View = State & { viewer: PlayerId };

const HIDDEN = '?';
export const isHidden = (uid: Uid): boolean => uid.startsWith(HIDDEN);

/** `open` is for someone watching two bots: both hands and walls face up. Never give it to a player or a bot. */
export function viewFor(s: State, viewer: PlayerId, open = false): View {
  const foe: PlayerId = viewer === 0 ? 1 : 0;
  let n = 0;
  const cards: State['cards'] = {};
  const blank = (owner: PlayerId): Uid => {
    const uid = `${HIDDEN}${++n}`;
    cards[uid] = { uid, id: HIDDEN, owner };
    return uid;
  };
  const show = (uid: Uid): Uid => {
    cards[uid] = s.cards[uid]!;
    return uid;
  };
  const v = structuredClone({ ...s, cards: {} }) as State;
  for (const p of [0, 1] as PlayerId[]) {
    const P = v.players[p];
    if (p === foe) {
      P.list = [];
      P.turn.into = null; // They paid for Skim, but the card is still in their hand.
    }
    // Nobody knows the order of a deck, not even its owner.
    P.deck = P.deck.map(() => blank(p));
    P.hand = P.hand.map((u) => (p === foe && !open ? blank(p) : show(u)));
    P.wall = P.wall.map((w) => (p === foe && !open && !w.faceUp ? { uid: blank(p), faceUp: false } : { ...w, uid: show(w.uid) }));
    P.memory.forEach(show);
    P.grave.forEach(show);
  }
  v.bombs.forEach((b) => show(b.uid));
  for (const i of [...v.stack, ...(v.resolving ? [v.resolving] : [])]) if (i.uid) show(i.uid);
  v.combat?.blockers.forEach((b) => show(b.uid));
  if (v.decision?.kind === 'choose') {
    // Your own choice shows you its cards, even the top of your deck. Theirs shows nothing.
    if (v.decision.p === viewer || open) [...v.decision.options, ...(v.decision.held ?? [])].forEach((u) => s.cards[u] && show(u));
    else {
      v.decision.options = v.decision.options.map(() => HIDDEN);
      if (v.decision.held) v.decision.held = v.decision.held.map(() => HIDDEN);
    }
  }
  // The steps still to come are public: they only name effects, never cards.
  return { ...v, cards, rng: 0, viewer };
}

/** Events with the hidden cards blanked out. */
export function viewEvents(events: GameEvent[], viewer: PlayerId, open = false): GameEvent[] {
  return events.map((e) => {
    if (e.e !== 'move' || e.faceUp) return e;
    const mine = (open || e.owner === viewer) && (e.from === 'hand' || e.from === 'wall' || e.to === 'hand' || e.to === 'wall' || e.reason === 'hilt-bash');
    return mine ? e : { ...e, uid: null };
  });
}
