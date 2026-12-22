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

/** Where a card rests. In the fan it leans, lifts and slides aside, and nothing should chase it. */
function restOf(el: Element): DOMRect {
  const slot = el.closest<HTMLElement>('.side-me .fan-slot');
  const fan = slot?.parentElement;
  if (!slot || !fan) return el.getBoundingClientRect();
  const f = fan.getBoundingClientRect();
  return new DOMRect(f.left + slot.offsetLeft - fan.offsetLeft, f.top, slot.offsetWidth, f.height);
}

/** Follow something on the table, wherever the layout puts it. A card wears its own outline. */
function useSpot(spot: Spot | undefined, key: string): DOMRect | null {
  const [box, setBox] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!spot) return setBox(null);
    let height = 0;
    let frame = 0;
    let worn: Element | null = null;
    const look = () => {
      const el = document.querySelector(query(spot));
      if (spot.startsWith('card:') && el !== worn) {
        worn?.removeAttribute('data-spot');
        el?.setAttribute('data-spot', '');
        worn = el;
      }
      const r = el && restOf(el);
      // Bring it into view when it first shows up, and again when the layout moves it. Scrolling away yourself is fine.
      if (r && height !== document.documentElement.scrollHeight) {
        height = document.documentElement.scrollHeight;
        if (r.top < 60 || r.bottom > floorFor(el) - 20) el!.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
      setBox((b) => (r && b && Math.abs(b.x - r.x) + Math.abs(b.y - r.y) + Math.abs(b.width - r.width) + Math.abs(b.height - r.height) < 2 ? b : r));
    };
    const loop = () => { look(); frame = requestAnimationFrame(loop); };
    loop();
    return () => { cancelAnimationFrame(frame); worn?.removeAttribute('data-spot'); };
  }, [spot, key]);
  return box;
}

interface Block { x: number; y: number; r: number; b: number; cost: number }

/** What the coach box should keep off, and how much it matters. Anything you can point at comes first. */
function blocks(near: DOMRect | null): Block[] {
  const out: Block[] = [];
  const add = (q: string, cost: number) => document.querySelectorAll(q).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) out.push({ x: r.left - 6, y: r.top - 6, r: r.right + 6, b: r.bottom + 6, cost });
  });
  if (near) out.push({ x: near.left - 8, y: near.top - 8, r: near.right + 8, b: near.bottom + 8, cost: 60 });
  const fan = document.querySelector<HTMLElement>('.side-me .fan');
  const slots = fan?.querySelectorAll<HTMLElement>('.fan-slot');
  if (fan && slots?.length) {
    // As far as any card can reach when you point at it.
    const [f, first, last] = [fan.getBoundingClientRect(), slots[0]!, slots[slots.length - 1]!];
    const at = (s: HTMLElement) => f.left + s.offsetLeft - fan.offsetLeft;
    out.push({ x: at(first) - 36, y: f.top + first.offsetTop - fan.offsetTop - 34 - first.offsetHeight * 0.21 - 12, r: at(last) + last.offsetWidth + 44, b: f.bottom, cost: 60 });
  }
  add('.tile:not(.empty), .bomb', 40);
  add('.action-bar', 14);
  add('.xc-card, .xc-math, .exchange.last > *', 10);
  add('.abilities, .portrait', 7);
  add('.piles, .stage-side', 4);
  add('.side-opp .fan', 2);
  // The big picture of the card you point at.
  const wide = innerWidth >= 1024;
  out.push({ x: wide ? 0 : innerWidth / 2 - 125, y: wide ? 0 : 0, r: wide ? 252 : innerWidth / 2 + 125, b: wide ? innerHeight : 350, cost: wide ? 8 : 3 });
  return out;
}

const covered = (bs: Block[], x: number, y: number, w: number, h: number) =>
  bs.reduce((n, b) => n + b.cost * Math.max(0, Math.min(b.r, x + w) - Math.max(b.x, x)) * Math.max(0, Math.min(b.b, y + h) - Math.max(b.y, y)), 0);

/** The nearest place that hides the least. */
function place(near: DOMRect | null, w: number, h: number): { x: number; y: number } {
  const bs = blocks(near);
  const [cx, cy] = near ? [near.left + near.width / 2, near.top + near.height / 2] : [innerWidth / 2, innerHeight * 0.3 + h / 2];
  let best = { x: 12, y: 8, score: Infinity };
  const [mx, my] = [Math.max(12, innerWidth - w - 12), Math.max(8, innerHeight - h - 8)];
  for (let y = 8; y <= my; y += 8) {
    for (let x = 12; x <= mx; x += 16) {
      const score = covered(bs, x, y, w, h) / 40 + Math.hypot(x + w / 2 - cx, y + h / 2 - cy);
      if (score < best.score) best = { x, y, score };
    }
  }
  return best;
}

/** The coach box: close to what it's about, never on top of it or of a card you can point at. */
function CoachBox({ near, id, children }: { near: DOMRect | null; id: string; children: React.ReactNode }) {
  const me = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ x: 12, y: 80 });
  const [placed, setPlaced] = useState(false);
  useLayoutEffect(() => {
    const el = me.current;
    if (!el) return;
    let now = { x: 0, y: 0 };
    const go = (to: { x: number; y: number }) => { now = { x: to.x, y: to.y }; setAt((a) => (a.x === to.x && a.y === to.y ? a : now)); };
    const settle = () => {
      const { offsetWidth: w, offsetHeight: h } = el;
      if (innerWidth >= 640) return go(place(near, w, h));
      // On a phone, stay at the far end of the screen, and off your hand if there's room.
      if (!near) return go({ x: (innerWidth - w) / 2, y: innerHeight * 0.3 });
      const free = floorFor() - h - 8;
      go({ x: 12, y: near.top - 8 >= h + 8 || near.top + near.height / 2 > innerHeight * 0.45 ? 8 : free > near.bottom ? free : innerHeight - h - 8 });
    };
    settle();
    // It appears where it belongs, and slides from then on.
    const frame = requestAnimationFrame(() => setPlaced(true));
    addEventListener('resize', settle);
    // A card may turn up under it, or the table may settle a moment later. Then it steps aside.
    const watch = setInterval(() => {
      if (innerWidth >= 640 && covered(blocks(near).filter((b) => b.cost >= 40), now.x, now.y, el.offsetWidth, el.offsetHeight)) settle();
    }, 200);
    return () => { clearInterval(watch); cancelAnimationFrame(frame); removeEventListener('resize', settle); };
  }, [near, id]);
  return <div ref={me} className={`coach${placed ? ' placed' : ''}`} style={{ translate: `${at.x}px ${at.y}px` }} role="region" aria-label="Lesson" aria-live="polite">{children}</div>;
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
    <Sheet title="Reading a card" foot={<button className="big-btn" style={right ? undefined : { visibility: 'hidden' }} onClick={onDone}>Next</button>}>
      <p style={{ minHeight: '4.35em' }} key={miss} className={miss && !right ? 'shake' : ''}>{right ? fill(step.right) : `${fill(step.ask)}${miss ? ' Not that one.' : ''}`}</p>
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
      // The last move may have brought up something to read. If so, make no move: the table asks again once it's been read.
      await null;
      const { at: a, retry: r, done: d } = now.current;
      if (r || d || !('until' in (scenes[a.scene]!.steps[a.step] ?? {}))) return new Promise(() => {});
      const kinds = steps.flatMap((s, i) => (s.by === ME ? [] : [(i ? steps[i - 1]!.state : first.state).decision!.kind]));
      return { move: partnerMove(state, scene, kinds) };
    };
    const first = sceneStart(scene, 7 + at.scene);
    return { start: first, foe, save: null, skipSet: !lesson.teachesSet };
  }, [scene, scenes, at.scene, at.tries, lesson]); // eslint-disable-line react-hooks/exhaustive-deps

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
      {box && !retry && !spot?.startsWith('card:') && <div className="spot" style={{ left: box.x - 4, top: box.y - 4, width: box.width + 8, height: box.height + 8 }} aria-hidden="true" />}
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
