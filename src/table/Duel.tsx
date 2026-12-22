import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { arenaData, cardData, heroData } from '../cards/library';
import {
  abilitiesOf, abilityDef, blockPool, canCallIt, chainLinkPrice, check, currentAtk, currentDef, explain, explainAbility, explainChainLink, explainMinion, minionAt, type MinionSlot,
  opsOf, wallLimit, withBlockers, type Move, type PlayerId, type Reason, type Uid, type View,
} from '../engine';
import { isQuiet, letGo, readMarks, remember, tip, took, warning, type Rule, type Tip } from '../learn/coach';
import { remindAbility, remindCard, remindWords } from '../learn/reminders';
import { turningPoints } from '../learn/review';
import { arenaArt } from '../ui/art';
import { CardFace, Glossary, RulesText } from '../ui/CardFace';
import { Reminders } from '../ui/Reminders';
import { Teller } from './describe';
import { DragLayer, DropZone, type Dragged, type DragRules, type Target } from './drag';
import { aims, isFree, moveOf, needs, pitchable, startAbility, skims, startChain, startMemory, startMinion, startPlay, swapsWall, toggle, togglePitch, type Draft } from './draft';
import { useMoments } from './Moments';
import { Abilities, BombTile, FoeHand, Hand, OpenHand, Piles, Portrait, Tile, Zone, type Mark } from './pieces';
import { speedFactor, type Settings } from './settings';
import { Browse, ChoiceSheet, HeroSheet, Sheet } from './Sheets';
import { Exchange, Tracker } from './Stage';
import { Stream, tell } from './Stream';
import { ME, useDuel, type Match, type Step } from './useDuel';

/** A lesson running on this table. */
export interface LessonHooks {
  /** The partner and your automatic moves wait while there is something to read. */
  paused: boolean;
  /** Why this move isn't what the lesson needs yet, or null. */
  gate(m: Move): string | null;
  onStep(s: Step): void;
}

type Open = { is: 'log' } | { is: 'review' } | { is: 'hero'; p: PlayerId } | { is: 'grave' | 'memory'; p: PlayerId };
const FOE: PlayerId = 1;

const kindOfDraft = (v: View, d: Draft | null) => (d?.k === 'play' ? cardData(v.cards[d.uid]!.id).kind : null);

/** The hand as it would be after standing again, to light up what you could chain into. */
function afterStanding(v: View): View | null {
  if (v.decision?.kind !== 'main' || v.decision.p !== ME || v.players[ME].stood) return null;
  const chain = !explainChainLink(v, ME);
  const into = chain ? null : (skims(v, ME)[0] ?? null);
  const free = abilitiesOf(v, ME).some((a) => opsOf(v, a).some((o) => o.op === 'stand') && !explainAbility(v, ME, a.id));
  if (!chain && !free && !into) return null;
  const P = v.players[ME];
  const memory = free ? P.memory : P.memory.slice(chainLinkPrice(v, ME, into));
  return { ...v, players: [{ ...P, stood: true, memory, turn: { ...P.turn, into: free ? null : into } }, v.players[FOE]] };
}

export function Duel({ match, foeName, nearName, settings, change, onLeave, onRematch, lesson, coach = settings.coach, noUndo = false, result }: {
  match: Match; foeName: string;
  /** The bot on the near side, when you're watching two of them. */
  nearName?: string; settings: Settings; change: (s: Partial<Settings>) => void; onLeave: () => void; onRematch: () => void;
  lesson?: LessonHooks; coach?: boolean; noUndo?: boolean;
  /** Replaces the result sheet: lessons and graduations end their own way. */
  result?: ((won: boolean) => ReactNode) | null;
}) {
  const busy = useRef(0);
  const duel = useDuel(match, settings, lesson?.paused ?? false, busy);
  const { view: v, playback } = duel;
  const watching = playback !== null;
  const dec = !watching && v.decision?.p === ME && !duel.passing ? v.decision : null;
  const t = useMemo(() => new Teller(v, watching ? null : ME, foeName, nearName), [v, watching, foeName, nearName]);
  const fx = useMoments(duel.history, t, watching ? null : ME, speedFactor(settings), playback?.skipping, busy);
  const { say } = fx;

  const [picked, setDraft] = useState<Draft | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [menu, setMenu] = useState(false);
  const [review, setReview] = useState(false);
  const [warn, setWarn] = useState<{ t: Tip; m: Move } | null>(null);
  const warned = useRef(new Set<Rule>());
  const explainWord = useContext(Glossary);
  const first = useRef(duel.history.length);
  const bar = useRef<HTMLDivElement>(null);

  // A new decision starts with a clean slate.
  const step = duel.history.length;
  useEffect(() => {
    setDraft(null);
    setHover(null);
  }, [step]);

  const reported = useRef(duel.steps.length);
  useEffect(() => {
    for (const s of duel.steps.slice(reported.current)) lesson?.onStep(s);
    reported.current = duel.steps.length;
  }, [duel.steps, lesson]);

  const advice = useMemo(() => (coach && !lesson && !watching ? tip(v, ME) : null), [coach, lesson, watching, v]);
  const shownTip = advice && !isQuiet(readMarks(), advice.rule) ? advice : null;

  const draft: Draft | null = dec?.kind === 'block' ? (picked?.k === 'block' ? picked : { k: 'block', uids: [] })
    : dec?.kind === 'endSet' ? (picked?.k === 'set' ? picked : { k: 'set', uid: null })
      : dec ? picked : null;

  const why = useCallback((r: Reason) => say(`Why not: ${r.text}.`, true), [say]);
  const commit = useCallback((m: Move) => {
    const r = check(v, m);
    if (r) return why(r);
    const no = lesson?.gate(m);
    if (no) return say(no, true);
    const w = coach && !lesson ? warning(v, ME, m) : null;
    if (w && !warned.current.has(w.rule) && !isQuiet(readMarks(), w.rule)) {
      warned.current.add(w.rule);
      return setWarn({ t: w, m });
    }
    if (advice && (took(advice, m) || letGo(m))) remember(advice.rule, took(advice, m));
    setHover(null);
    setPinned(null);
    duel.play(m);
  }, [v, why, duel, lesson, coach, advice, say]);
  const plan = (d: Draft) => (isFree(v, ME, d) && d.k !== 'play' ? commit(moveOf(d)) : setDraft(d));

  /* ------------------------------------------------------ taps and drops */

  const P = v.players[ME];
  const F = v.players[FOE];
  const need = draft ? needs(v, ME, draft) : null;
  const canPitch = useMemo(() => (draft?.k === 'play' || draft?.k === 'memory' || draft?.k === 'ability' ? pitchable(v, ME, draft) : new Set<Uid>()), [v, draft]);

  const tapHand = (uid: Uid) => {
    if (watching) return pin(v.cards[uid]!.id);
    if (!dec) return say(v.result ? 'The duel is over.' : "It isn't your move yet.", true);
    if (draft?.k === 'block') return setDraft({ k: 'block', uids: toggle(draft.uids, uid, dec.kind === 'block' ? dec.limit : 0) });
    if (draft?.k === 'set') return setDraft({ k: 'set', uid: draft.uid === uid ? null : uid });
    if ((draft?.k === 'play' || draft?.k === 'memory' || draft?.k === 'ability') && need!.pitch) {
      if (draft.k !== 'ability' && draft.uid === uid) return setDraft(null);
      if (canPitch.has(uid)) return setDraft(togglePitch(v, ME, draft, uid));
      return say(`Why not: ${cardData(v.cards[uid]!.id).name} can't pay for this. Cancel first to play it instead.`, true);
    }
    if (draft?.k === 'play' && draft.uid === uid) return setDraft(null);
    const r = explain(v, ME, uid, 'hand');
    return r ? why(r) : setDraft(startPlay(v, ME, uid, 'hand'));
  };
  const pin = (id: string) => setPinned((x) => (x === id ? null : id));
  const tapMemory = (uid: Uid) => {
    if (watching) return pin(v.cards[uid]!.id);
    if (draft?.k === 'memory' && draft.uid === uid) return setDraft(null);
    if (draft && need!.memory && 'memory' in draft) return setDraft({ ...draft, memory: toggle(draft.memory, uid, need!.memory) });
    const c = cardData(v.cards[uid]!.id);
    if (!c.memoryAbility) return pin(c.id);
    const r = explain(v, ME, uid, 'memory');
    return r ? (pin(c.id), why(r)) : plan(startMemory(v, ME, uid));
  };
  const canGuard = (uid: Uid) => draft?.k === 'block' && P.wall.some((w) => w.uid === uid && w.guard);
  const targets = aims(v, ME, draft);
  /** One of their minions: go for it instead of the fighter, or look at it. */
  const tapFoe = (uid: Uid) => {
    if (!draft || !targets.includes(uid)) return pin(v.cards[uid]!.id);
    setDraft({ ...draft, at: 'at' in draft && draft.at === uid ? undefined : uid } as Draft);
  };
  const tapWall = (uid: Uid) => {
    if (watching) return pin(v.cards[uid]!.id);
    if (canGuard(uid)) return tapHand(uid);
    if (minionAt(v, uid) && !(draft?.k === 'ability' && need!.wall.max)) {
      if (draft?.k === 'minion' && draft.uid === uid) return setDraft(null);
      const no = explainMinion(v, ME, uid);
      return no ? (pin(v.cards[uid]!.id), why(no)) : plan(startMinion(v, ME, uid));
    }
    if (draft?.k === 'ability' && need!.wall.max) return setDraft({ ...draft, wall: toggle(draft.wall, uid, need!.wall.max) });
    if (draft?.k === 'play' && draft.uid === uid) return setDraft(null);
    const r = explain(v, ME, uid, 'wall');
    return r ? (pin(v.cards[uid]!.id), why(r)) : setDraft(startPlay(v, ME, uid, 'wall'));
  };
  const tapAbility = (id: string) => {
    if (watching) return setOpen({ is: 'hero', p: ME });
    if (draft?.k === 'ability' && draft.id === id) return setDraft(null);
    const r = explainAbility(v, ME, id);
    return r ? why(r) : plan(startAbility(v, ME, id));
  };
  const tapChain = (into: Uid | null) => {
    const r = explainChainLink(v, ME, into);
    return r ? why(r) : plan(startChain(v, ME, into));
  };

  const rules: DragRules = {
    label(c: Dragged, to: Target) {
      if (!dec) return null;
      if (draft?.k === 'block') return (c.from === 'hand' || canGuard(c.uid)) && to === 'stage' && !draft.uids.includes(c.uid) ? 'Block' : null;
      if (draft?.k === 'set') return c.from === 'hand' && to === 'wall' ? 'Set' : null;
      if (c.from === 'hand' && to === 'memory' && canPitch.has(c.uid) && draft && 'pitch' in draft && !draft.pitch.includes(c.uid)) return 'Pitch';
      if (c.from === 'wall' && minionAt(v, c.uid)) return (to === 'stage' || to.startsWith('minion:')) && !explainMinion(v, ME, c.uid) ? 'Attack' : null;
      if (to.startsWith('minion:')) return c.from !== 'memory' && cardData(v.cards[c.uid]!.id).kind === 'attack' && !explain(v, ME, c.uid, c.from) ? 'Attack' : null;
      const bomb = c.from !== 'memory' && cardData(v.cards[c.uid]!.id).kind === 'bomb';
      if ((to !== 'stage' && !(to === 'theirWall' && bomb)) || explain(v, ME, c.uid, c.from)) return null;
      if (bomb) return 'Throw';
      return c.from === 'memory' ? 'Use ◆' : 'Play';
    },
    drop(c, to) {
      if (to === 'wall') return commit({ t: 'set', uid: c.uid });
      if (to === 'memory' || draft?.k === 'block') return tapHand(c.uid);
      const at = to.startsWith('minion:') ? to.slice(7) : undefined;
      const from = c.from === 'memory' ? startMemory(v, ME, c.uid) : c.from === 'wall' && minionAt(v, c.uid) ? startMinion(v, ME, c.uid) : startPlay(v, ME, c.uid, c.from);
      const d = { ...from, ...(at && { at }) } as Draft;
      // Where it was dropped says who it's for, so there's nothing left to ask.
      const n = needs(v, ME, d);
      if (d.k === 'minion' && !n.memory) return commit(moveOf(d));
      return isFree(v, ME, d) ? commit(moveOf(d)) : setDraft(d);
    },
  };

  /* ------------------------------------------------------------- how cards look */

  const chained = useMemo(() => afterStanding(v), [v]);
  const marks = useMemo(() => {
    const out = new Map<Uid, Mark>();
    for (const u of P.hand) {
      const m: Mark = {};
      if (draft?.k === 'block') m.selected = draft.uids.includes(u);
      else if (draft?.k === 'set') m.selected = draft.uid === u;
      else if (draft) {
        const paying = 'pitch' in draft ? draft.pitch.indexOf(u) : -1;
        if (paying >= 0) {
          m.pitch = paying + 1;
          m.returns = draft.k === 'play' && draft.memory.includes(u);
        } else if ('uid' in draft && draft.uid === u) {
          m.selected = true;
          m.tag = 'PLAYING';
        } else m.off = !canPitch.has(u);
      } else if (dec && dec.kind !== 'choose') {
        const can = !explain(v, ME, u, 'hand');
        if (chained) m.glow = can || !explain(chained, ME, u, 'hand');
        else if (dec.kind !== 'main') m.glow = can;
        m.off = !can && !m.glow;
      }
      if (m.selected && draft?.k === 'block') m.tag = 'BLOCK';
      if (m.selected && draft?.k === 'set') m.tag = 'SET';
      out.set(u, m);
    }
    return out;
  }, [v, P, draft, dec, canPitch, chained]);

  const draggable = (uid: Uid, from: Dragged['from']) => Boolean(dec) && (['stage', 'memory', 'wall', 'theirWall'] as const).some((z) => rules.label({ uid, from }, z));
  const memoryMark = (u: Uid): Mark => (draft && need!.memory && 'memory' in draft && draft.memory.includes(u) ? { selected: true, tag: 'PAY' } : draft?.k === 'memory' && draft.uid === u ? { selected: true, tag: 'USING' } : {});
  const usable = (u: Uid) => !watching && !draft && Boolean(cardData(v.cards[u]!.id).memoryAbility) && !explain(v, ME, u, 'memory');

  /* ------------------------------------------------------------ the action bar */

  const blocking = draft?.k === 'block' ? draft.uids : [];
  const problem = draft && draft.k !== 'set' ? check(v, moveOf(draft)) : null;
  let title = '';
  let text = '';
  let primary: { label: string; act: () => void; end?: boolean } | null = null;
  const others: { label: string; act: () => void; off?: boolean }[] = [];
  const foe = t.who(FOE);

  if (v.result) {
    title = v.result.winner === null ? 'A draw' : t.does(v.result.winner, 'win');
  } else if (playback) {
    title = `${t.who(v.active)}'s turn`;
    text = playback.skipping ? 'Playing to the end.' : playback.paused ? 'Paused.' : '';
    primary = { label: playback.paused ? 'Play' : 'Pause', act: playback.toggle };
    others.push({ label: 'Back', act: playback.back, off: !playback.canBack }, { label: 'Step', act: playback.step }, { label: 'Skip to end', act: playback.skip });
  } else if (!dec) {
    title = duel.passing && v.stack.length ? t.src(v.stack.at(-1)!.src) : `${foe}'s ${v.active === FOE ? 'turn' : 'move'}`;
  } else if (draft?.k === 'block') {
    const through = Math.max(0, currentAtk(blocking.length ? withBlockers(v, blocking) : v) - currentDef(v) - blocking.reduce((n, u) => n + cardData(v.cards[u]!.id).def, 0));
    title = `Block ${t.src(v.combat!.src)}?`;
    text = dec.kind === 'block' && dec.limit < blockPool(v, ME).length ? `Guard Crush: at most ${dec.limit} of your cards can block.`
      : `Tap hand cards to block with${P.wall.some((w) => w.guard) ? ', or a Tatami card in your wall' : ''}. They go to your graveyard.`;
    primary = { label: through ? `Take ${through}` : 'Block all of it', act: () => commit(moveOf(draft)) };
  } else if (draft?.k === 'set') {
    const again = dec.kind === 'endSet' && dec.again;
    title = again ? 'Set another card?' : 'Set a card?';
    text = `Put 1 ${again ? 'more ' : ''}hand card face down into your wall to play later. Then you draw back up.`;
    if (draft.uid) primary = { label: `Set ${cardData(v.cards[draft.uid]!.id).name}`, act: () => commit(moveOf(draft)) };
    // Kept plain and out of End turn's way, so a double tap can't skip it.
    others.push({ label: again ? "Don't set another" : "Don't set a card", act: () => commit({ t: 'set', uid: null }) });
  } else if (draft) {
    const name = draft.k === 'chain' ? `Chain Link${draft.into ? ` into ${cardData(v.cards[draft.into]!.id).name}` : ''}` : draft.k === 'ability' ? abilityDef(draft.id).name : cardData(v.cards[(draft as { uid: Uid }).uid]!.id).name;
    title = name;
    const n = need!;
    text = [
      n.pitch ? `Pitch ${n.pitch}: tap hand cards to change them.` : '', n.memory ? (draft.k === 'play' ? `Recovery ${n.memory}: goes from Memory under your deck. Tap Memory cards to change it.` : `Pay ${n.memory} Memory: tap Memory cards to change them.`) : '',
      swapsWall(draft) ? 'Tap the wall card to put under your deck. Your top card takes its place, face up.' : n.wall.max ? (n.wall.min === n.wall.max ? `Vent ${n.wall.min}: tap a wall card.` : `Vent any number: tap wall cards for more ATK.`) : '',
      draft.k === 'chain' && draft.into ? 'It has to be your next attack.' : '',
      targets.length ? ('at' in draft && draft.at ? `Attacking ${t.card(draft.at)}. Nobody can block. Tap it again to attack ${foe} instead.` : `Attacking ${foe}. To attack a minion instead, tap it.`) : '',
    ].filter(Boolean).join(' ') || 'Free to play.';
    const kind = draft.k === 'play' ? cardData(v.cards[draft.uid]!.id).kind : '';
    primary = { label: kind === 'attack' || draft.k === 'minion' ? 'Attack' : kind === 'bomb' ? 'Throw it' : draft.k === 'chain' ? 'Go again' : draft.k === 'play' ? 'Play it' : 'Use it', act: () => commit(moveOf(draft)) };
    others.push({ label: 'Cancel', act: () => setDraft(null) });
  } else if (dec.kind === 'main') {
    title = P.stood ? 'Your turn' : 'Go again?';
    text = P.stood ? 'Attack, play a card, or end your turn.' : 'You are rested. Stand to keep attacking, or end your turn.';
    if (P.turn.into) text = `You Chain Linked into ${cardData(v.cards[P.turn.into]!.id).name}, so play it next.`;
    if (!P.stood) {
      others.push({ label: `Chain Link (${chainLinkPrice(v, ME) ? `${chainLinkPrice(v, ME)} Memory` : 'free'})`, act: () => tapChain(null), off: Boolean(explainChainLink(v, ME)) });
      for (const u of skims(v, ME)) others.push({ label: `Into ${cardData(v.cards[u]!.id).name} (${chainLinkPrice(v, ME, u)} Memory)`, act: () => tapChain(u) });
    }
    if (canCallIt(v)) others.push({ label: 'Call it', act: () => commit({ t: 'callIt' }) });
    primary = { label: 'End turn', act: () => commit({ t: 'endTurn' }), end: true };
  } else if (dec.kind === 'respond') {
    const top = v.stack.at(-1)!;
    title = top.p === ME ? `Add to ${t.src(top.src)}?` : `Answer ${t.src(top.src)}?`;
    text = v.combat ? 'Cards you can use are lit. When you both pass, it all resolves.' : 'Only a Reaction can stop it. When you both pass, it resolves.';
    primary = { label: 'Pass', act: () => commit({ t: 'pass' }) };
  } else if (dec.kind === 'window') {
    title = dec.at === 'end' ? `${foe}'s turn is ending` : `${foe}'s turn is starting`;
    text = 'You can play an Instant now.';
    primary = { label: 'Pass', act: () => commit({ t: 'pass' }) };
  }
  // The last thing a bot did for a reason, in its own words.
  const told1 = watching ? duel.steps.findLast((s) => s.move.t !== 'pass' && s.why) : undefined;
  const reason = told1 && { by: told1.by === ME ? nearName : foeName, why: told1.why };
  if (kindOfDraft(v, draft) === 'minion') text += ' It takes an empty slot in your wall, and can attack from your next turn.';
  if (kindOfDraft(v, draft) === 'bomb') text += ' It sticks to their wall. This is your move for the turn, and it never opens a Chain Link.';
  const plannedId = draft?.k === 'play' || draft?.k === 'memory' || draft?.k === 'minion' ? v.cards[draft.uid]!.id : null;
  const words = plannedId ? (draft!.k === 'memory' ? [cardData(plannedId).memoryAbility!] : cardData(plannedId).text) : draft?.k === 'ability' ? [remindAbility(draft.id, v.format)] : [];

  useEffect(() => {
    if ((!dec && !watching) || !bar.current) return;
    const r = bar.current.getBoundingClientRect();
    // On a phone the prompt and hand are pinned, so bring what you're answering into the space above them.
    const dock = bar.current.parentElement!;
    if (getComputedStyle(dock).position === 'sticky') {
      const x = document.querySelector('.exchange')!.getBoundingClientRect();
      const floor = dock.getBoundingClientRect().top - 24;
      // With nothing to answer, it's your own side you need. Lessons point at things themselves.
      const own = !watching && !v.combat && !v.stack.length && v.active === ME && !lesson;
      const low = own ? document.querySelector('.me-left')!.getBoundingClientRect().bottom : x.bottom;
      const by = low > floor ? Math.max(Math.min(low - floor, x.top - 8), 0) : x.top < 0 ? x.top - 8 : 0;
      if (by) scrollBy({ top: by, behavior: settings.speed === 'normal' ? 'smooth' : 'auto' });
      return;
    }
    if (r.top < 0 || r.bottom > innerHeight) bar.current.scrollIntoView({ block: 'nearest', behavior: settings.speed === 'normal' ? 'smooth' : 'auto' });
  }, [dec, watching, v.combat !== null, settings.speed]);

  /* --------------------------------------------------------------- keyboard */

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const el = e.target as HTMLElement;
    if (el.matches('select, input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (warn) setWarn(null);
      else if (open) setOpen(null);
      else if (menu) setMenu(false);
      else if (pinned) setPinned(null);
      else if (picked) setDraft(null);
      return;
    }
    const sheet = open !== null || warn !== null || dec?.kind === 'choose' || (v.result && !review && result !== null);
    if (sheet) { // Sheets keep the browser's own keys, but Space still confirms.
      const ok = document.querySelector<HTMLButtonElement>('.sheet .big-btn:not(:disabled)');
      if (e.key === ' ' && ok && !e.repeat) { e.preventDefault(); ok.click(); }
      return;
    }
    const done = () => e.preventDefault();
    if (e.key === ' ') { done(); if (primary && !e.repeat) primary.act(); return; }
    const k = e.key.toLowerCase();
    if (k === 'p' && (dec?.kind === 'respond' || dec?.kind === 'window')) return commit({ t: 'pass' });
    if (k === 'p' && dec?.kind === 'endSet') return commit({ t: 'set', uid: null });
    if (k === 'u' && duel.canUndo && !noUndo) return duel.undo();
    if (k === 'l') return setOpen({ is: 'log' });
    if (k === 'h') return duel.hold();
    if (!e.key.startsWith('Arrow')) return;
    done();
    const rows = (['memory', 'wall', 'hand'] as const).map((z) => [...document.querySelectorAll<HTMLElement>(`.side-me [data-nav='${z}'], .mine [data-nav='${z}']`)]).filter((r) => r.length);
    const y = rows.findIndex((r) => r.includes(document.activeElement as HTMLElement));
    if (y < 0) return rows.at(-1)?.[0]?.focus();
    const x = rows[y]!.indexOf(document.activeElement as HTMLElement);
    const row = rows[Math.max(0, Math.min(rows.length - 1, y + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0)))]!;
    const nx = row === rows[y] ? x + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0) : x;
    row[Math.max(0, Math.min(row.length - 1, nx))]!.focus();
  };
  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current(e);
    // Space confirms, so it must not also press the focused card.
    const up = (e: KeyboardEvent) => { if (e.key === ' ' && !(e.target as HTMLElement).matches('select, input, textarea')) e.preventDefault(); };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); };
  }, []);

  /* ------------------------------------------------------------------ words */

  const told = useMemo(() => tell(duel.history, t), [duel.history, t]);
  const latest = told.flatMap((g) => g.lines).at(-1);
  // Turns alternate, so whoever has turn 1, 3 or 5 went first. Lessons start mid-duel, with no deal to read it from.
  const firstPlayer = v.turn % 2 ? v.active : v.active === ME ? FOE : ME;
  const whoseTurn = useCallback((n: number) => t.who(((n - 1 + firstPlayer) % 2) as PlayerId), [t, firstPlayer]);
  const copyLog = async () => {
    const lines = told.flatMap((g) => [g.turn ? `\nTurn ${g.turn}: ${whoseTurn(g.turn)}` : 'Muscle Memories', ...g.lines.map((l) => `  ${l.text}`)]);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      say('Match log copied.');
    } catch {
      say("Your browser didn't allow copying.", true);
    }
  };

  /* ------------------------------------------------------------------ zones */

  const zones = (p: PlayerId) => {
    const Q = v.players[p];
    const mine = p === ME;
    const live = Q.memory.filter((u) => cardData(v.cards[u]!.id).memoryAbility);
    const plain = Q.memory.filter((u) => !cardData(v.cards[u]!.id).memoryAbility);
    const tile = (u: Uid) => (
      <Tile key={u} v={v} uid={u} from="memory" faceUp onHover={setHover} mark={mine ? memoryMark(u) : {}} can={mine && usable(u)}
        onPick={() => (mine ? tapMemory(u) : pin(v.cards[u]!.id))} draggable={mine && draggable(u, 'memory')} />
    );
    const wall = (
      <Zone title="Wall" count={`${Q.wall.length}/${wallLimit(v, p)}`} note={watching ? '' : mine ? (P.hero === 'arielle-salt' && !v.gearOff[ME] ? 'your gas' : P.hero === 'brie-auche' ? 'minions and face-down cards' : Q.wall.some((w) => w.faceUp) ? 'they see the face-up ones' : 'only you see these') : Q.wall.some((w) => w.crumbs !== undefined) ? 'minions face up' : Q.wall.some((w) => w.faceUp) ? 'face-up ones can be played too' : 'face down'}>
        {v.bombs.filter((b) => b.wall === p).map((b) => <BombTile key={b.uid} v={v} bomb={b} me={ME} onHover={setHover} onPick={() => pin(v.cards[b.uid]!.id)} />)}
        {Q.wall.map((w, i) => {
          const minion = w.crumbs === undefined ? undefined : (w as MinionSlot);
          const aimedAt = draft !== null && 'at' in draft && draft.at === w.uid;
          if (minion && !mine) {
            return (
              <DropZone key={w.uid} to={`minion:${w.uid}`}>
                <Tile v={v} uid={w.uid} from="wall" faceUp minion={minion} onHover={setHover} onPick={() => tapFoe(w.uid)} mark={aimedAt ? { selected: true, tag: 'TARGET' } : targets.includes(w.uid) ? { tag: 'TAP TO HIT' } : {}} />
              </DropZone>
            );
          }
          const can = !explain(v, ME, w.uid, 'wall') || (minion && !explainMinion(v, ME, w.uid));
          return <Tile key={mine ? w.uid : i} minion={minion} v={v} uid={w.uid} from="wall" faceUp={w.faceUp} guard={w.guard} onHover={setHover} onPick={() => (mine ? tapWall(w.uid) : pin(v.cards[w.uid]!.id))}
            mark={mine && draft?.k === 'ability' && draft.wall.includes(w.uid) ? { selected: true, tag: swapsWall(draft) ? 'SWAP' : 'VENT' } : mine && blocking.includes(w.uid) ? { selected: true, tag: 'BLOCK' } : mine && canGuard(w.uid) ? { tag: 'CAN BLOCK' } : mine && draft?.k === 'minion' && draft.uid === w.uid ? { selected: true, tag: 'ATTACKING' } : {}}
            can={mine && !draft && Boolean(dec) && can} draggable={mine && draggable(w.uid, 'wall')} />;
        })}
        {Array.from({ length: Math.max(0, wallLimit(v, p) - Q.wall.length) }, (_, i) => <div key={`e${i}`} className="tile empty" />)}
      </Zone>
    );
    const memory = (
      <Zone title="Memory" count={Q.memory.length} note={live.length ? '◆ cards do something' : ''} onOpen={() => setOpen({ is: 'memory', p })}>
        {live.map(tile)}{live.length > 0 && plain.length > 0 && <span className="gap" />}{plain.map(tile)}
        {!Q.memory.length && <div className="tile empty" />}
      </Zone>
    );
    return (
      <div className={`zones ${mine ? 'mine' : 'theirs'}`}>
        {mine ? <><DropZone to="wall">{wall}</DropZone><DropZone to="memory">{memory}</DropZone></> : <><DropZone to="theirWall">{wall}</DropZone>{memory}</>}
      </div>
    );
  };

  const shown = hover ?? pinned;
  const offTurn = Boolean(dec) && v.active !== ME;
  const arena = v.arenaOn ? arenaData(v.arena[0]!) : null;

  return (
    <DragLayer rules={rules}>
      <div className="shell">
        <Stream told={told} names={whoseTurn} fresh={first.current} />
        <main className={`board turn-${v.active === ME ? 'me' : 'opp'}${v.result ? ' over' : ''}`}>
          <section className="side-opp" aria-label={`${foe}'s side`}>
            <span className="side-glow" />
            <Portrait v={v} p={FOE} pilot={foeName} toAct={false} hits={fx.hits.filter((h) => h.to === FOE)} hurt={fx.hurt[FOE]} onHero={() => setOpen({ is: 'hero', p: FOE })} />
            {watching ? <OpenHand v={v} p={FOE} name={foe} onPick={pin} onHover={setHover} /> : <FoeHand n={F.hand.length} name={foe} />}
            <Piles v={v} p={FOE} name={`${foe}'s`} onGrave={() => setOpen({ is: 'grave', p: FOE })} />
          </section>
          {zones(FOE)}
          <button className={`ticker ${latest?.side ?? ''}`} onClick={() => setOpen({ is: 'log' })}><b>{latest?.verb}</b> {latest?.text}</button>
          <section className="stage" aria-label="The exchange">
            <Exchange v={v} me={ME} t={t} events={duel.history.flat()} blocking={blocking} planned={plannedId} idle={watching ? `${t.who(v.active)} is choosing.` : undefined} />
            <div className="stage-side">
              <Tracker v={v} me={ME} t={t} />
              {arena && <button className="arena" onClick={() => say(arena.text)}><img src={arenaArt(arena.id)} alt="" /><b>{arena.name}</b><span>{arena.text}</span></button>}
              <div className="menu">
                {!noUndo && !watching && <button onClick={duel.undo} disabled={!duel.canUndo} title="Take back your last decision (U)">Undo</button>}
                <button onClick={() => setOpen({ is: 'log' })}>Log</button>
                <button onClick={() => setMenu(!menu)} aria-expanded={menu}>Menu</button>
                {menu && (
                  <div className="menu-pop">
                    {!watching && <label>Ask me to respond<select value={settings.windows} onChange={(e) => change({ windows: e.target.value as Settings['windows'] })}><option value="smart">Smart</option><option value="every">Every time</option><option value="never">Never</option></select></label>}
                    {!watching && <button className={duel.held ? 'on' : ''} aria-pressed={duel.held} onClick={duel.hold}>Stop at the next window (H)</button>}
                    <label>Motion<select value={settings.speed} onChange={(e) => change({ speed: e.target.value as Settings['speed'] })}><option value="normal">Normal</option><option value="fast">Fast</option><option value="instant">Instant</option></select></label>
                    <label>Theme<select value={settings.theme} onChange={(e) => change({ theme: e.target.value as Settings['theme'] })}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
                    {!lesson && !watching && <label>Coach<select value={settings.coach ? 'on' : 'off'} onChange={(e) => change({ coach: e.target.value === 'on' })}><option value="on">On</option><option value="off">Off</option></select></label>}
                    {explainWord && <button onClick={() => { setMenu(false); explainWord(''); }}>Glossary</button>}
                    <button onClick={copyLog}>Copy the match log</button>
                    <button onClick={onLeave}>Leave</button>
                  </div>
                )}
              </div>
            </div>
          </section>
          {zones(ME)}
          <section className="side-me" aria-label={watching ? `${t.who(ME)}'s side` : 'Your side'}>
            <span className="side-glow" />
            <div className="me-left">
              <div className="me-row">
                <Portrait v={v} p={ME} pilot={nearName} toAct={Boolean(dec)} hits={fx.hits.filter((h) => h.to === ME)} hurt={fx.hurt[ME]} onHero={() => setOpen({ is: 'hero', p: ME })} />
                <Piles v={v} p={ME} name={watching ? `${t.who(ME)}'s` : 'Your'} onGrave={() => setOpen({ is: 'grave', p: ME })} />
              </div>
              <Abilities v={v} me={ME} armed={draft?.k === 'ability' ? draft.id : null} onPick={tapAbility} />
            </div>
            <div className="dock">
            <div className="dock-score" aria-hidden="true">{t.who(ME)} <b>{Math.max(0, P.mettle)}</b> · {foe} <b>{Math.max(0, F.mettle)}</b></div>
            <Hand v={v} me={ME} name={watching ? t.who(ME) : undefined} marks={marks} onPick={tapHand} onHover={setHover} draggable={(u) => draggable(u, 'hand')} />
            <div className={`me-right${offTurn ? ' off-turn' : ''}${watching ? ' watching' : ''}`} ref={bar}>
              {offTurn && <div className="respond-tag">Respond · {foe}'s turn</div>}
              <div className="action-bar" aria-live={watching ? 'off' : 'polite'}>
                <div className="ab-body" key={title}>
                <div className="ab-title">{title}</div>
                {words.length > 0 && <div className="ab-text ab-card"><RulesText text={words.join(' ')} linked /></div>}
                {plannedId && <Reminders list={remindWords(words.join(' '))} />}
                {!dec && !v.result && !watching ? <div className="ab-text thinking">{foe} is thinking.</div> : text && <div className="ab-text">{text}</div>}
                {watching && !v.result && <div className="ab-tip ab-why">{reason ? <><b>{reason.by}</b> {reason.why}</> : 'Watch what they do, and tap any card to read it.'}</div>}
                {shownTip && !picked && <div className="ab-tip"><b>Coach</b> {shownTip.text}</div>}
                {problem && draft?.k !== 'block' && <div className="ab-error">{problem.text}</div>}
                </div>
                {watching && !v.result && <label className="pace">Pace <select value={settings.pace} onChange={(e) => change({ pace: e.target.value as Settings['pace'] })}><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>}
                <div className={`ab-buttons${draft?.k === 'set' ? ' set' : ''}`}>
                  {others.map((o) => <button key={o.label} onClick={o.act} aria-disabled={o.off} style={o.off ? { opacity: 0.6 } : undefined}>{o.label}</button>)}
                  {primary && <button className={`big-btn${primary.end ? ' end' : ''}`} onClick={primary.act} disabled={Boolean(problem)}>{primary.label}</button>}
                  {v.result && review && <button className="big-btn" onClick={() => setReview(false)}>Result</button>}
                </div>
              </div>
            </div>
            </div>
          </section>
        </main>
      </div>

      {shown && !document.documentElement.classList.contains('dragging') && (
        <div className={`preview${hover ? '' : ' pinned'}`} onClick={() => setPinned(null)}><CardFace id={shown} linked={!hover} /><Reminders list={remindCard(shown)} /></div>
      )}
      {fx.callout && <div key={fx.callout.id} className={`callout ${fx.callout.tone}`} style={{ '--t-callout': `${fx.callout.ms}ms` } as React.CSSProperties} aria-hidden="true">{fx.callout.text}<span className="callout-sub">{fx.callout.sub}</span></div>}
      {fx.banner && <div key={fx.banner.id} className={`turn-banner${fx.banner.mine ? ' me' : ''}`} style={{ '--t-banner': `${fx.banner.ms}ms` } as React.CSSProperties} aria-hidden="true"><span>{fx.banner.text}</span></div>}
      <div className="sr" role="status">{fx.callout ? `${fx.callout.text}. ${fx.callout.sub}` : (fx.banner?.text ?? '')}</div>
      <div role="status">{fx.toast && <div key={fx.toast.id} className="toast" style={{ '--toast-ms': `${fx.toast.ms}ms` } as React.CSSProperties}><div className={fx.toast.bad ? 'shake' : ''}>{fx.toast.text}</div></div>}</div>

      {dec?.kind === 'choose' && <ChoiceSheet key={step} v={v} d={dec} t={t} onDone={(picks) => commit({ t: 'choose', picks })} onHover={setHover} />}
      {open?.is === 'hero' && <HeroSheet v={v} id={v.players[open.p].hero} onClose={() => setOpen(null)} />}
      {(open?.is === 'grave' || open?.is === 'memory') && (
        <Browse title={`${open.p === ME ? 'Your' : `${foe}'s`} ${open.is === 'grave' ? 'graveyard' : 'Memory'}`} ids={v.players[open.p][open.is].map((u) => v.cards[u]!.id)} onClose={() => setOpen(null)} onHover={setHover} />
      )}
      {open?.is === 'log' && (
        <Sheet title="Log" onClose={() => setOpen(null)} foot={<button onClick={copyLog}>Copy</button>}>
          <ol className="log-list">{told.flatMap((g) => [<li key={g.key} className="turn">{g.turn ? `Turn ${g.turn}: ${whoseTurn(g.turn)}` : 'Setup'}</li>, ...g.lines.map((l) => <li key={l.key}>{l.text}</li>)])}</ol>
        </Sheet>
      )}
      {warn && (
        <Sheet title="Hold on" foot={<>
          <button onClick={() => { const { t: x, m } = warn; remember(x.rule, false); setWarn(null); duel.play(m); }}>Do it anyway</button>
          <button className="big-btn" onClick={() => { remember(warn.t.rule, true); setWarn(null); }}>Rethink</button>
        </>}>
          <p>{warn.t.text}</p>
        </Sheet>
      )}
      {open?.is === 'review' && (
        <Sheet title="Turning points" onClose={() => setOpen(null)}>
          {(() => {
            const points = turningPoints(match.start.state, duel.steps, t, ME);
            return points.length ? points.map((x, i) => (
              <div key={i} className="point"><span className="eyebrow">Turn {x.turn}</span><p><b>{x.happened}</b></p><p>{x.instead}</p>{x.why && <p className="dim">{foeName}: {x.why}</p>}</div>
            )) : <p>No single moment decided this one. Small hits add up.</p>;
          })()}
        </Sheet>
      )}
      {v.result && !review && open?.is !== 'review' && result !== undefined && result?.(v.result.winner === ME)}
      {v.result && !review && open?.is !== 'review' && result === undefined && (
        <Sheet title={title} foot={<>{!watching && <button onClick={() => setOpen({ is: 'review' })}>Review</button>}<button onClick={() => setReview(true)}>Look at the table</button><button onClick={copyLog}>Copy the log</button><button onClick={onLeave}>Change duel</button><button className="big-btn" onClick={onRematch}>{watching ? 'Watch another' : 'Rematch'}</button></>}>
          <p>{v.result.reason === 'knockout' ? 'Knockout' : 'Decided on Mettle'} on turn {v.turn}. {watching ? `${nearName}'s ${heroData(P.hero).name}` : 'You'} finished on {Math.max(0, P.mettle)}, {foeName}'s {heroData(F.hero).name} on {Math.max(0, F.mettle)}.</p>
        </Sheet>
      )}
    </DragLayer>
  );
}
