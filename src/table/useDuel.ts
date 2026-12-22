import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { randomMove } from '../bots/random';
import { apply, newDuel, viewEvents, viewFor, type DuelConfig, type GameEvent, type Move, type PlayerId, type State, type View } from '../engine';
import { readStore, speedFactor, writeStore, type Settings } from './settings';
import { autoPasses } from './windows';

export interface Step { move: Move; by: PlayerId; auto: boolean; state: State; events: GameEvent[] }
interface Saved { cfg: DuelConfig; moves: { m: Move; by: PlayerId; a: boolean }[] }

const KEY = 'mm.duel';
export const ME: PlayerId = 0;

export const savedDuel = (): Saved | null => readStore<Saved>(KEY);
export const forgetDuel = (): void => writeStore(KEY, null);

function rebuild(saved: Saved): Step[] {
  const steps: Step[] = [];
  let s = newDuel(saved.cfg).state;
  for (const { m, by, a } of saved.moves) {
    const r = apply(s, m);
    s = r.state;
    steps.push({ move: m, by, auto: a, state: s, events: r.events });
  }
  return steps;
}

export interface DuelControl {
  view: View;
  /** Every event so far, as you saw it, by step. The first entry is the deal. */
  history: GameEvent[][];
  thinking: boolean;
  canUndo: boolean;
  held: boolean;
  hold(): void;
  play(m: Move): void;
  undo(): void;
}

export function useDuel(cfg: DuelConfig, settings: Settings, resume: boolean): DuelControl {
  const start = useMemo(() => newDuel(cfg), [cfg]);
  const [steps, setSteps] = useState<Step[]>(() => {
    const saved = resume ? savedDuel() : null;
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
  const push = useCallback((move: Move, by: PlayerId, auto: boolean, at: number) => {
    const from = latest.current;
    if (from.length !== at) return;
    const r = apply(from.at(-1)?.state ?? start.state, move);
    latest.current = [...from, { move, by, auto, state: r.state, events: r.events }];
    setSteps(latest.current);
  }, [start]);

  useEffect(() => {
    writeStore(KEY, state.result ? null : { cfg, moves: steps.map((s) => ({ m: s.move, by: s.by, a: s.auto })) } satisfies Saved);
  }, [steps, cfg, state.result]);

  // The bot, and your own automatic passes.
  const decider = state.decision?.p;
  const passing = autoPasses(state, ME, settings.windows, held);
  useEffect(() => {
    if (decider === undefined) return;
    const n = steps.length;
    if (decider === ME) {
      if (passing) push({ t: 'pass' }, ME, true, n);
      return;
    }
    // A pass or an empty block has nothing to show, so it doesn't wait.
    const m = randomMove(viewFor(state, decider), (cfg.seed * 31 + n * 977) | 0);
    const quiet = m.t === 'pass';
    const t = setTimeout(() => push(m, decider, false, n), quiet ? 0 : settings.botDelay * speedFactor(settings));
    return () => clearTimeout(t);
  }, [state, decider, passing, cfg.seed, settings, push, steps.length]);

  const view = useMemo(() => viewFor(state, ME), [state]);
  const seen = useRef(new WeakMap<GameEvent[], GameEvent[]>());
  const history = useMemo(() => [start.events, ...steps.map((s) => s.events)].map((e) => {
    let v = seen.current.get(e);
    if (!v) seen.current.set(e, (v = viewEvents(e, ME)));
    return v;
  }), [start, steps]);

  const mine = steps.some((s) => s.by === ME && !s.auto);
  return {
    view, history, held, canUndo: mine,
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
