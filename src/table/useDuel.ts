import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { askBot } from '../bots/client';
import { watch } from '../bots/habits';
import type { BotId } from '../bots/names';
import { apply, newDuel, viewEvents, viewFor, type Applied, type DuelConfig, type GameEvent, type Move, type PlayerId, type State, type View } from '../engine';
import { PACE, readStore, speedFactor, writeStore, type Settings } from './settings';
import { autoPasses } from './windows';

/** `why` is the bot's own reason, kept for coaching after the duel. */
export interface Step { move: Move; by: PlayerId; auto: boolean; why?: string; state: State; events: GameEvent[] }
interface Saved { cfg: DuelConfig; bot: BotId; moves: { m: Move; by: PlayerId; a: boolean; w?: string }[] }

const KEY = 'mm.duel';
export const ME: PlayerId = 0;

export function savedDuel(): Saved | null {
  const s = readStore<Saved>(KEY);
  return s && { ...s, bot: s.bot ?? 'timmy' };
}
export const forgetDuel = (): void => writeStore(KEY, null);

function rebuild(saved: Saved): Step[] {
  const steps: Step[] = [];
  let s = newDuel(saved.cfg).state;
  for (const { m, by, a, w } of saved.moves) {
    const r = apply(s, m);
    s = r.state;
    steps.push({ move: m, by, auto: a, why: w, state: s, events: r.events });
  }
  return steps;
}

/** Whoever sits across from you: a bot, or a lesson's partner following a script. */
export type Decide = (state: State, steps: Step[]) => Promise<{ move: Move; why?: string }>;

export const botPartner = (bot: BotId, seed: number, seat: PlayerId = 1): Decide => (state, steps) =>
  askBot(viewFor(state, seat), bot, (seed * 31 + steps.length * 977) | 0, watch(steps.flatMap((s) => s.events), seat === 0 ? 1 : 0));

/** Did this step change anything you'd notice? Most passes don't. */
const shows = (s: Step): boolean => s.move.t !== 'pass' || s.events.some((e) => e.e === 'resolve' || e.e === 'counter' || e.e === 'damage' || e.e === 'turnStart' || e.e === 'duelEnd');

/** What a duel is played on: a normal duel that saves itself, or a lesson's position. */
export interface Match {
  start: Applied;
  foe: Decide;
  /** Two bots: this one plays the near side, and you watch. */
  near?: Decide;
  save: { cfg: DuelConfig; bot: BotId; resume: boolean } | null;
  /** Lessons set nothing for you until they've taught it. */
  skipSet?: boolean;
}

/** The controls for watching two bots. */
export interface Playback {
  paused: boolean;
  /** Playing to the end as fast as the bots can think. */
  skipping: boolean;
  canBack: boolean;
  toggle(): void;
  step(): void;
  back(): void;
  skip(): void;
}

export interface DuelControl {
  /** Only when you're watching. */
  playback: Playback | null;
  view: View;
  /** Every event so far, as you saw it, by step. The first entry is the deal. */
  history: GameEvent[][];
  steps: Step[];
  thinking: boolean;
  /** The table is about to pass for you. */
  passing: boolean;
  canUndo: boolean;
  held: boolean;
  hold(): void;
  play(m: Move): void;
  undo(): void;
}

/** How long a new attack stays on the table before passes nobody chose can resolve it. */
const LAND = 700;

export function useDuel(match: Match, settings: Settings, paused: boolean, busy?: { current: number }): DuelControl {
  const { start, foe, near, save, skipSet } = match;
  const watching = near !== undefined;
  const [steps, setSteps] = useState<Step[]>(() => {
    const saved = save?.resume ? savedDuel() : null;
    try {
      return saved ? rebuild(saved) : [];
    } catch {
      return []; // Saved by an older version of the rules.
    }
  });
  const [held, setHeld] = useState(false);
  const [mode, setMode] = useState<'play' | 'pause' | 'skip'>('play');
  /** While paused, how many steps there were when you asked for one more. */
  const [from, setFrom] = useState<number | null>(null);
  const state = steps.at(-1)?.state ?? start.state;
  const latest = useRef(steps);
  latest.current = steps;

  /** `at` is the step the move was decided on. A late or repeated move for an older step is dropped. */
  const push = useCallback((move: Move, by: PlayerId, auto: boolean, at: number, why?: string) => {
    const from = latest.current;
    if (from.length !== at) return;
    const r = apply(from.at(-1)?.state ?? start.state, move);
    latest.current = [...from, { move, by, auto, why, state: r.state, events: r.events }];
    setSteps(latest.current);
  }, [start]);

  useEffect(() => {
    if (!save) return;
    writeStore(KEY, state.result ? null : {
      cfg: save.cfg, bot: save.bot, moves: steps.map((s) => ({ m: s.move, by: s.by, a: s.auto, w: s.why || undefined })),
    } satisfies Saved);
  }, [steps, save, state.result]);

  // The other player, and your own automatic passes.
  const decider = state.decision?.p;
  const passing = !watching && autoPasses(state, ME, settings.windows, held);
  const waiting = paused || (watching && mode === 'pause' && (from === null || steps.slice(from).some(shows)));
  const setting = Boolean(skipSet) && state.decision?.kind === 'endSet';
  useEffect(() => {
    if (decider === undefined || waiting) return;
    const n = steps.length;
    const landing = steps.at(-1)?.events.some((e) => e.e === 'declare' || e.e === 'bombOff') ? LAND * speedFactor(settings) : 0;
    if (decider === ME && !near) {
      if (passing && landing) {
        const wait = window.setTimeout(() => push({ t: 'pass' }, ME, true, n), landing);
        return () => clearTimeout(wait);
      }
      if (passing) push({ t: 'pass' }, ME, true, n);
      else if (setting) push({ t: 'set', uid: null }, ME, true, n);
      return;
    }
    let live = true;
    let timer = 0;
    const asked = performance.now();
    void (decider === ME ? near! : foe)(state, latest.current).then(({ move, why }) => {
      if (!live) return;
      // A pass has nothing to show, so it only waits for the attack to land. Time spent thinking counts toward the pause.
      const rest = watching ? PACE[settings.pace] : settings.botDelay;
      const pause = mode === 'pause' || mode === 'skip' ? 0 : (move.t === 'pass' ? landing : rest * speedFactor(settings)) - (performance.now() - asked);
      // Let you finish reading what just popped up. At the quickest speeds, don't.
      const reading = move.t === 'pass' || mode !== 'play' || !speedFactor(settings) || (watching && settings.pace === 'fast') ? 0 : (busy?.current ?? 0) - performance.now();
      timer = window.setTimeout(() => push(move, decider, false, n, why), Math.max(0, pause, reading));
    });
    return () => { live = false; clearTimeout(timer); };
  }, [state, decider, passing, setting, foe, near, watching, mode, waiting, settings, push, steps, busy]);

  const view = useMemo(() => viewFor(state, ME, watching), [state, watching]);
  const seen = useRef(new WeakMap<GameEvent[], GameEvent[]>());
  const history = useMemo(() => [start.events, ...steps.map((s) => s.events)].map((e) => {
    let v = seen.current.get(e);
    if (!v) seen.current.set(e, (v = viewEvents(e, ME, watching)));
    return v;
  }), [start, steps, watching]);

  return {
    view, history, steps, held,
    playback: !watching ? null : {
      paused: mode === 'pause', skipping: mode === 'skip', canBack: steps.some(shows),
      toggle: () => { setFrom(null); setMode((m) => (m === 'play' ? 'pause' : 'play')); },
      step: () => { setMode('pause'); setFrom(latest.current.length); },
      back: () => {
        setMode('pause');
        setFrom(null);
        // To just after the last thing you'd have noticed before this one. Bots repeat their choices, so playing on goes the same way.
        const at = latest.current.findLastIndex(shows);
        const kept = at < 0 ? 0 : latest.current.slice(0, at).findLastIndex(shows) + 1;
        setSteps((latest.current = latest.current.slice(0, kept)));
      },
      skip: () => { setFrom(null); setMode('skip'); },
    },
    passing: decider === ME && passing && !paused,
    canUndo: !watching && steps.some((s) => s.by === ME && !s.auto),
    thinking: decider !== undefined && decider !== ME,
    hold: () => setHeld((h) => !h),
    play: (m) => {
      if (held && m.t === 'pass') setHeld(false);
      push(m, ME, false, steps.length);
    },
    undo: () => {
      const i = latest.current.findLastIndex((s) => s.by === ME && !s.auto);
      if (i >= 0) setSteps((latest.current = latest.current.slice(0, i)));
    },
  };
}
