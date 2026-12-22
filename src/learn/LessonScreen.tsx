import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { botName } from '../bots/names';
import type { Move } from '../engine';
import { Duel, type LessonHooks } from '../table/Duel';
import type { Settings } from '../table/settings';
import { Sheet } from '../table/Sheets';
import { botPartner, ME, type Decide, type Match, type Step } from '../table/useDuel';
import { CardFace } from '../ui/CardFace';
import { fill } from './facts';
import { nextLesson } from './lessons';
import { finish } from './progress';
import { allowed, duelStart, judge, partnerMove, sceneStart } from './run';
import type { Lesson, LessonStep, Scene, Spot } from './types';

const WHERE: Record<Exclude<Spot, `card:${string}`>, string> = {
  hand: '.dz-fan', bar: '.action-bar', exchange: '.exchange', yourMettle: '.side-me .portrait-face', theirMettle: '.side-opp .portrait-face',
  yourMemory: ".mine [data-zone='Memory']", yourWall: ".mine [data-zone='Wall']", theirWall: ".theirs [data-zone='Wall']", theirSide: '.side-opp', theirMemory: ".theirs [data-zone='Memory']",
  stand: '.side-me .stand', abilities: '.abilities', phases: '.phases', blade: '.side-me .counters',
};
const query = (s: Spot): string => (s.startsWith('card:') ? `.side-me [data-card='${s.slice(5)}'], .mine [data-card='${s.slice(5)}']` : WHERE[s as keyof typeof WHERE]);

/** Where the free part of the screen ends: at the pinned prompt and hand on a phone, or the bottom edge. */
function floorFor(el?: Element | null): number {
  const dock = document.querySelector('.dock');
  return dock && !dock.contains(el ?? null) && getComputedStyle(dock).position === 'sticky' ? dock.getBoundingClientRect().top : innerHeight;
}

/** Follow something on the table, wherever the layout puts it. */
function useSpot(spot: Spot | undefined, key: string): DOMRect | null {
  const [box, setBox] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!spot) return setBox(null);
    let height = 0;
    const look = () => {
      const el = document.querySelector(query(spot));
      const r = el?.getBoundingClientRect() ?? null;
      // Bring it into view when it first shows up, and again when the layout moves it. Scrolling away yourself is fine.
      if (r && height !== document.documentElement.scrollHeight) {
        height = document.documentElement.scrollHeight;
        if (r.top < 60 || r.bottom > floorFor(el) - 20) el!.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
      setBox((b) => (r && b && Math.abs(b.x - r.x) + Math.abs(b.y - r.y) + Math.abs(b.width - r.width) + Math.abs(b.height - r.height) < 2 ? b : r));
    };
    look();
    const t = setInterval(look, 120);
    return () => clearInterval(t);
  }, [spot, key]);
  return box;
}

/** The coach box: next to what it's about, never on top of it. */
function CoachBox({ near, id, children }: { near: DOMRect | null; id: string; children: React.ReactNode }) {
  const me = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ left: 12, top: 80 });
  useLayoutEffect(() => {
    const el = me.current;
    if (!el) return;
    const { offsetWidth: w, offsetHeight: h } = el;
    const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
    if (!near) return setAt({ left: (innerWidth - w) / 2, top: innerHeight * 0.3 });
    // On a phone, stay at the far end of the screen, and off your hand if there's room.
    if (innerWidth < 640) {
      const free = floorFor() - h - 8;
      return setAt({ left: 12, top: near.top - 8 >= h + 8 || near.top + near.height / 2 > innerHeight * 0.45 ? 8 : free > near.bottom ? free : innerHeight - h - 8 });
    }
    // Next to a card, clear the whole fan so no name is covered.
    const fan = document.querySelector('.side-me .dz-fan')?.getBoundingClientRect();
    const inFan = fan && near.left >= fan.left && near.top >= fan.top - 40 && near.right <= fan.right;
    const above = (inFan ? Math.min(near.top, fan.top) : near.top) - h - 16;
    const below = near.bottom + 16;
    const top = above >= 8 ? above : below + h <= innerHeight - 8 ? below : clamp(near.top - h - 16, 8, innerHeight - h - 8);
    setAt({ left: clamp(near.left + near.width / 2 - w / 2, 12, innerWidth - w - 12), top });
  }, [near, id]);
  return <div ref={me} className="coach" style={at} role="region" aria-label="Lesson" aria-live="polite">{children}</div>;
}

function Tap({ step, onDone }: { step: Extract<LessonStep, { tap: string }>; onDone: () => void }) {
  const [right, setRight] = useState(false);
  const [miss, setMiss] = useState(0);
  const pick = (e: MouseEvent) => {
    if (right) return;
    const part = (e.target as HTMLElement).closest<HTMLElement>('[data-part]')?.dataset.part;
    if (part === step.tap) setRight(true);
    else setMiss((n) => n + 1);
  };
  const parts = ['name', 'cost', 'recovery', 'atk', 'def', 'text'] as const;
  const words = { name: 'Name', cost: 'Startup', recovery: 'Recovery', atk: 'ATK', def: 'DEF', text: 'Text' };
  return (
    <Sheet title="Reading a card" foot={right ? <button className="big-btn" onClick={onDone}>Next</button> : undefined}>
      <p key={miss} className={miss && !right ? 'shake' : ''}>{right ? fill(step.right) : `${fill(step.ask)}${miss ? ' Not that one.' : ''}`}</p>
      <div className={`tap-card${right ? ` found-${step.tap}` : ''}`} onClick={pick}><CardFace id={step.card} /></div>
      <div className="tap-parts" role="group" aria-label="Or pick it by name">
        {parts.map((p) => <button key={p} className={right && p === step.tap ? 'on' : ''} onClick={() => (p === step.tap ? setRight(true) : setMiss((n) => n + 1))}>{words[p]}</button>)}
      </div>
    </Sheet>
  );
}

interface Props { lesson: Lesson; settings: Settings; change: (s: Partial<Settings>) => void; onLeave: () => void; onNext: (id: string | null) => void }

export function LessonScreen(p: Props) {
  return p.lesson.duel ? <Graduation {...p} duel={p.lesson.duel} /> : <Drill {...p} scenes={p.lesson.scenes!} />;
}

/** Done: what you learned, and the next one. */
function Finished({ lesson, onLeave, onNext }: Pick<Props, 'lesson' | 'onLeave' | 'onNext'>) {
  const next = nextLesson(lesson.id);
  useEffect(() => finish(lesson.id), [lesson.id]);
  return (
    <Sheet title={lesson.duel ? 'You graduated' : 'Got it'} foot={<><button onClick={onLeave}>All lessons</button><button className="big-btn" onClick={() => onNext(next?.id ?? null)}>{next ? `Next: ${next.title.replace('Graduation: ', '')}` : 'Play a duel'}</button></>}>
      <p>{fill(lesson.recap)}</p>
    </Sheet>
  );
}

function Drill({ lesson, scenes, settings, change, onLeave, onNext }: Props & { scenes: Scene[] }) {
  const [at, setAt] = useState({ scene: 0, step: 0, tries: 0 });
  const [retry, setRetry] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const scene = scenes[at.scene]!;
  const step = scene.steps[at.step];
  const here = `${at.scene}.${at.step}.${at.tries}`;
  const now = useRef({ at, retry, done });
  now.current = { at, retry, done };

  const match = useMemo<Match>(() => {
    const foe: Decide = async (state, steps: Step[]) => {
      const kinds = steps.flatMap((s, i) => (s.by === ME ? [] : [(i ? steps[i - 1]!.state : first.state).decision!.kind]));
      return { move: partnerMove(state, scene, kinds) };
    };
    const first = sceneStart(scene, 7 + at.scene);
    return { start: first, foe, save: null, skipSet: !lesson.teachesSet };
  }, [scene, at.scene, at.tries, lesson]); // eslint-disable-line react-hooks/exhaustive-deps

  const forward = useCallback(() => {
    const { at: a } = now.current;
    const s = scenes[a.scene]!;
    const next = a.step + 1 < s.steps.length ? { ...a, step: a.step + 1 } : a.scene + 1 < scenes.length ? { scene: a.scene + 1, step: 0, tries: 0 } : null;
    if (next) {
      now.current.at = next;
      setAt(next);
    } else setDone(true);
  }, [scenes]);

  const hooks = useMemo<LessonHooks>(() => ({
    paused: !step || 'say' in step || 'tap' in step || retry !== null || done,
    gate: (m: Move) => {
      const s = scenes[at.scene]!.steps[at.step];
      if (retry) return 'Try that again first.';
      if (!s || !('until' in s)) return 'Read this first, then carry on.';
      // Cards never change id during a scene, so its opening position is enough to name them.
      return s.only && !allowed(s.until, m, match.start.state) ? fill(s.ask) : null;
    },
    onStep: (st: Step) => {
      const n = now.current;
      const s = scenes[n.at.scene]!.steps[n.at.step];
      if (!s || n.retry || n.done) return;
      const v = judge(s, st.move, st.by, st.events);
      if (v.kind === 'next') {
        const lastInScene = n.at.step + 1 >= scenes[n.at.scene]!.steps.length;
        // Let the hit land before the table changes.
        if (lastInScene) window.setTimeout(forward, settings.speed === 'instant' ? 50 : 1300);
        else forward();
      } else if (v.kind === 'retry') window.setTimeout(() => setRetry(v.text), settings.speed === 'instant' ? 50 : 900);
    },
  }), [step, retry, done, scenes, at, forward, settings.speed, match]);

  const again = useCallback(() => {
    setRetry(null);
    setAt((a) => ({ scene: a.scene, step: 0, tries: a.tries + 1 }));
  }, []);

  const say = step && 'say' in step && !done;
  const act = retry ? again : say ? forward : null;
  useEffect(() => {
    if (!act) return;
    const key = (e: KeyboardEvent) => {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      act();
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [act]);

  const spot = step && !('tap' in step) && !done ? step.point : undefined;
  const box = useSpot(spot, here);
  const own: Settings = { ...settings, windows: lesson.windows ?? 'never' };

  return (
    <>
      <Duel key={`${at.scene}.${at.tries}`} match={match} foeName="Partner" settings={own} change={change} onLeave={onLeave} onRematch={again} lesson={hooks} noUndo result={null} />
      {box && !retry && <div className="spot" style={{ left: box.x - 4, top: box.y - 4, width: box.width + 8, height: box.height + 8 }} aria-hidden="true" />}
      {step && 'tap' in step && !done && <Tap key={here} step={step} onDone={forward} />}
      {!done && step && !('tap' in step) && (
        <CoachBox near={retry ? null : box} id={`${here}${retry ?? ''}`}>
          <div className="eyebrow">{lesson.title}{scenes.length > 1 && ` · ${at.scene + 1} of ${scenes.length}`}</div>
          <p>{fill(retry ?? ('say' in step ? step.say : step.ask))}</p>
          <div className="coach-foot">
            <button className="link" onClick={onLeave}>Leave</button>
            {!retry && !say && <button className="link" onClick={again}>Start over</button>}
            {!retry && !say && <button className="link" onClick={() => setDone(true)}>Skip</button>}
            {retry ? <button className="big-btn" onClick={again}>Try again</button> : say && <button className="big-btn" onClick={forward}>Next</button>}
          </div>
        </CoachBox>
      )}
      {done && <Finished lesson={lesson} onLeave={onLeave} onNext={onNext} />}
    </>
  );
}

function Graduation({ lesson, duel, settings, change, onLeave, onNext }: Props & { duel: NonNullable<Lesson['duel']> }) {
  const [round, setRound] = useState(0);
  const [begun, setBegun] = useState(false);
  const match = useMemo<Match>(() => {
    const seed = Math.floor(Math.random() * 2 ** 31) + round;
    const start = duelStart(duel, seed);
    const dummy: Decide = async (state) => ({ move: partnerMove(state, null, []) });
    return { start, foe: duel.foe === 'passive' ? dummy : botPartner(duel.foe, seed), save: null };
  }, [duel, round]);
  const name = duel.foe === 'passive' ? 'Dummy' : botName(duel.foe);
  const again = () => setRound((r) => r + 1);
  return (
    <>
      <Duel
        key={round} match={match} foeName={name} settings={{ ...settings, windows: lesson.windows ?? 'never' }} change={change} onLeave={onLeave} onRematch={again}
        coach={duel.coach} noUndo={!duel.undo}
        result={(won) => (won ? <Finished lesson={lesson} onLeave={onLeave} onNext={onNext} /> : (
          <Sheet title="Not this time" foot={<><button onClick={onLeave}>All lessons</button><button className="big-btn" onClick={again}>Go again</button></>}>
            <p>{name} got you. Everyone loses this one a few times. Set a card every turn, and keep two blockers back.</p>
          </Sheet>
        ))}
      />
      {!begun && (
        <Sheet title={lesson.title} foot={<><button onClick={onLeave}>Not yet</button><button className="big-btn" onClick={() => setBegun(true)}>Start</button></>}>
          <p>{fill(lesson.why)}</p>
        </Sheet>
      )}
    </>
  );
}
