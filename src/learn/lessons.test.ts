import { describe, expect, it } from 'vitest';
import { apply, check, type Decision, type GameEvent, type Move, type State } from '../engine';
import { autoPasses } from '../table/windows';
import { fact, fill } from './facts';
import { LESSONS } from './lessons';
import { allowed, judge, partnerMove, sceneStart, toMove } from './run';
import type { Act, Lesson, LessonStep, Scene } from './types';

const strings = (l: Lesson): string[] => [
  l.title, l.why, l.recap,
  ...(l.scenes ?? []).flatMap((s) => s.steps.flatMap((x) => ('say' in x ? [x.say] : 'tap' in x ? [x.ask, x.right] : [x.ask, ...(x.fail ?? []).map((f) => f.text)]))),
];

/** Play a scene as the lesson screen would: tells are tapped through, the partner waits for them, and goals move it on. */
function play(l: Lesson, scene: Scene, acts: Act[]): { finished: boolean; retry: string | null } {
  let s = sceneStart(scene).state;
  const todo = [...acts];
  const made: Decision['kind'][] = [];
  let at = 0;
  const skip = () => { while (scene.steps[at] && !('until' in scene.steps[at]!)) at += 1; };
  skip();
  for (let n = 0; n < 200 && scene.steps[at]; n++) {
    const step = scene.steps[at] as Extract<LessonStep, { until: unknown }>;
    const by = s.decision!.p;
    let m: Move;
    if (by === 1) {
      m = partnerMove(s, scene, made);
      made.push(s.decision!.kind);
    } else if (autoPasses(s, 0, l.windows ?? 'never', false)) m = { t: 'pass' };
    else if (s.decision!.kind === 'endSet' && !l.teachesSet) m = { t: 'set', uid: null };
    else if (s.decision!.kind === 'respond' || s.decision!.kind === 'window') {
      const next = todo[0];
      const answers = next && (('play' in next && s.decision!.kind === 'respond' && (s.combat || s.stack.at(-1)!.p !== 0)) || 'memory' in next);
      m = answers ? toMove(s, todo.shift()!) : { t: 'pass' };
    } else if (s.decision!.kind === 'choose' && todo[0] && 'choose' in todo[0]) m = toMove(s, todo.shift()!);
    else if (s.decision!.kind === 'choose') m = { t: 'choose', picks: s.decision!.options.slice(0, s.decision!.min) };
    else {
      const next = todo.shift();
      if (!next) throw new Error(`${l.id}: the worked answer ran out at step ${at + 1} (${s.decision!.kind})`);
      m = toMove(s, next);
    }
    if (by === 0 && step.only) expect(allowed(step.until, m, s), `${l.id} step ${at + 1} blocks its own answer: ${JSON.stringify(m)}`).toBe(true);
    expect(check(s, m), `${l.id} step ${at + 1}`).toBeNull();
    const r = apply(s, m);
    s = r.state;
    const v = judge(step, m, by, r.events as GameEvent[]);
    if (v.kind === 'retry') return { finished: false, retry: v.text };
    if (v.kind === 'next') { at += 1; skip(); }
    if (s.result) break;
  }
  return { finished: at >= scene.steps.length, retry: null };
}

describe('every lesson', () => {
  for (const l of LESSONS) {
    it(`${l.id}: matches the rules, reads well, and its answer works`, () => {
      for (const [name, n] of Object.entries(l.needs)) expect(fact(name), name).toBe(n);
      for (const s of strings(l)) {
        expect(s, 'a number typed into a lesson').not.toMatch(/\d(?![^{]*\})/);
        expect(fill(s), 'a fact that was not filled in').not.toMatch(/[{}]/);
        expect(s).not.toContain('\u2014');
      }
      for (const scene of l.scenes ?? []) {
        // Never more than three boxes before the player does something.
        let run = 0;
        for (const x of scene.steps) { run = 'say' in x ? run + 1 : 0; expect(run).toBeLessThanOrEqual(3); }
        if (scene.solve.length) expect(play(l, scene, scene.solve), l.id).toEqual({ finished: true, retry: null });
        for (const x of scene.steps) if ('tap' in x) expect(fact(`${x.card}.name`)).toBeTruthy();
      }
      expect(Boolean(l.scenes) !== Boolean(l.duel)).toBe(true);
    });
  }
  it('has unique ids and starts with the quick guide', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    expect(LESSONS[0]!.section).toBe('quick');
  });
});

describe('getting it wrong asks for a retry', () => {
  const scene = (id: string, i = 0): [Lesson, Scene] => { const l = LESSONS.find((x) => x.id === id)!; return [l, l.scenes![i]!]; };
  it.each([
    ['block', 0, [{ block: ['iron-strike'] }]],
    ['on-hit', 0, [{ block: ['swoop'] }]],
    ['read-the-table', 0, [{ play: 'hilt-bash' }]],
    ['the-stack', 2, [{ block: ['ground-brace'] }]],
    ['arielle', 2, [{ super: 'cyclone-cut' }]],
    ['anne', 0, [{ ability: 'hook-throw', pitch: ['sidestep'] }, { play: 'sleeve-blade', pitch: ['tatami-screen'] }, { chain: true }, { end: true }]],
    ['drew', 1, [{ play: 'hunger', pitch: ['fade-out'] }, { choose: [] }, { super: 'remnant-edge' }]],
    ['art', 0, [{ play: 'squall-strike', pitch: ['slip-wind', 'updraft'] }, { choose: [] }, { end: true }]],
    ['art', 3, [{ play: 'swoop', pitch: ['slip-wind'] }, { choose: [] }, { end: true }]],
    ['paul', 0, [{ play: 'shock-strike', pitch: ['faraday-guard', 'charge-cycle'] }, { end: true }, { choose: [] }]],
    ['paul', 1, [{ super: 'tidal-breaker' }, { end: true }]],
    ['paul', 2, [{ play: 'coil-slam', pitch: ['faraday-guard', 'charge-cycle'] }, { end: true }]],
    ['brie', 0, [{ ability: 'rise' }, { end: true }]],
    ['brie', 1, [{ block: ['dead-weight'] }, { end: true }]],
    ['brie', 2, [{ super: 'fresh-batch' }, { ability: 'rise' }, { choose: ['crown-loaf'] }, { end: true }]],
    ['brie', 3, [{ play: 'swoop' }]],
    ['cass', 0, [{ play: 'charged-orb', from: 'wall', pitch: ['ion-probe'] }, { end: true }]],
    ['cass', 1, [{ play: 'cold-storage' }, { choose: ['feedback'] }, { end: true }]],
    ['cass', 2, [{ ability: 'case-swap', wall: ['bookmark'] }, { super: 'test-case' }, { choose: ['1'] }, { end: true }]],
    ['cass', 3, [{ block: [] }]],
  ] as [string, number, Act[]][])('%s', (id, i, acts) => {
    const [l, sc] = scene(id, i);
    const r = play(l, sc, acts);
    expect(r.finished).toBe(false);
    expect(r.retry).toBeTruthy();
  });
  it('a partner plays the same way every time', () => {
    const [, sc] = scene('block');
    const s: State = sceneStart(sc).state;
    expect(partnerMove(s, sc, [])).toEqual(partnerMove(sceneStart(sc).state, sc, []));
  });
});
