import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { askBot } from '../bots/client';
import { watch } from '../bots/habits';
import type { BotId } from '../bots/names';
import { apply, newDuel, viewEvents, viewFor, type Applied, type DuelConfig, type GameEvent, type Move, type PlayerId, type State, type View } from '../engine';
import { readStore, speedFactor, writeStore, type Settings } from './settings';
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

export const botPartner = (bot: BotId, seed: number): Decide => (state, steps) =>
  askBot(viewFor(state, 1), bot, (seed * 31 + steps.length * 977) | 0, watch(steps.flatMap((s) => s.events), ME));

/** What a duel is played on: a normal duel that saves itself, or a lesson's position. */
export interface Match {
  start: Applied;
  foe: Decide;
  save: { cfg: DuelConfig; bot: BotId; resume: boolean } | null;
  /** Lessons set nothing for you until they've taught it. */
  skipSet?: boolean;
}

export interface DuelControl {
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

export function useDuel(match: Match, settings: Settings, paused: boolean): DuelControl {
  const { start, foe, save, skipSet } = match;
  const [steps, setSteps] = useState<Step[]>(() => {
    const saved = save?.resume ? savedDuel() : null;
    try {
      return saved ? rebuild(saved) : [];
    } catch {
      return []; // Saved by an older version of the rules.
    }
  });
  const [held, setHeld] = useState(false);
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
  const passing = autoPasses(state, ME, settings.windows, held);
  const setting = Boolean(skipSet) && state.decision?.kind === 'endSet';
  useEffect(() => {
    if (decider === undefined || paused) return;
    const n = steps.length;
    const landing = steps.at(-1)?.events.some((e) => e.e === 'declare' || e.e === 'bombOff') ? LAND * speedFactor(settings) : 0;
    if (decider === ME) {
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
    void foe(state, latest.current).then(({ move, why }) => {
      if (!live) return;
      // A pass has nothing to show, so it only waits for the attack to land. Time spent thinking counts toward the pause.
      const pause = (move.t === 'pass' ? landing : settings.botDelay * speedFactor(settings)) - (performance.now() - asked);
      timer = window.setTimeout(() => push(move, decider, false, n, why), Math.max(0, pause));
    });
    return () => { live = false; clearTimeout(timer); };
  }, [state, decider, passing, setting, foe, paused, settings, push, steps]);

  const view = useMemo(() => viewFor(state, ME), [state]);
  const seen = useRef(new WeakMap<GameEvent[], GameEvent[]>());
  const history = useMemo(() => [start.events, ...steps.map((s) => s.events)].map((e) => {
    let v = seen.current.get(e);
    if (!v) seen.current.set(e, (v = viewEvents(e, ME)));
    return v;
  }), [start, steps]);

  return {
    view, history, steps, held,
    passing: decider === ME && passing && !paused,
    canUndo: steps.some((s) => s.by === ME && !s.auto),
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
