import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointer, type ReactNode } from 'react';
import type { Uid } from '../engine';

const MOUSE_START = 5;
const TOUCH_SLOP = 10;
const TOUCH_HOLD = 220;
const EDGE = 64;

export type DragFrom = 'hand' | 'wall' | 'memory';
/** `minion:` is one of their minions, by its uid. `deck` and `pool` are the two halves of the deckbuilder. */
export type Target = 'stage' | 'memory' | 'wall' | 'theirWall' | 'deck' | 'pool' | `minion:${Uid}`;
export interface Dragged { uid: Uid; from: DragFrom }

export interface DragRules {
  /** What dropping here would do ("Play", "Pitch"), or null if it does nothing. */
  label(card: Dragged, target: Target): string | null;
  drop(card: Dragged, target: Target): void;
}

interface Api {
  card: Dragged | null;
  over: Target | null;
  rules: DragRules;
  down(e: RPointer<HTMLElement>, card: Dragged): void;
}
const Ctx = createContext<Api | null>(null);

const TARGETS: Target[] = ['stage', 'memory', 'wall', 'theirWall', 'deck', 'pool'];

/** Pointer drag and drop. Touch holds to pick up, so a quick swipe still scrolls. */
export function DragLayer({ rules, children }: { rules: DragRules; children: ReactNode }) {
  const [card, setCard] = useState<Dragged | null>(null);
  const [over, setOver] = useState<Target | null>(null);
  const live = useRef(rules);
  live.current = rules;
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  const down = useMemo(() => (e: RPointer<HTMLElement>, c: Dragged) => {
    if (cancel.current || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (!TARGETS.some((t) => live.current.label(c, t))) return;
    const el = e.currentTarget;
    const touch = e.pointerType === 'touch';
    const id = e.pointerId;
    const [x0, y0] = [e.clientX, e.clientY];
    let [x, y] = [x0, y0];
    let armed = !touch;
    let active = false;
    let ghost: HTMLElement | null = null;
    let raf = 0;
    let target: Target | null = null;

    const hit = () => {
      const z = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]')?.dataset.drop as Target | undefined;
      const next = z && live.current.label(c, z) ? z : null;
      if (next !== target) setOver((target = next));
    };
    const place = () => {
      if (ghost) ghost.style.transform = `translate(${x - x0}px, ${y - y0}px) rotate(2deg) scale(1.05)`;
    };
    const scroll = () => {
      const by = y < EDGE ? -Math.ceil((EDGE - y) / 5) : y > innerHeight - EDGE ? Math.ceil((y - (innerHeight - EDGE)) / 5) : 0;
      if (by) {
        (document.scrollingElement ?? document.documentElement).scrollBy(0, by);
        hit();
      }
      raf = requestAnimationFrame(scroll);
    };
    const begin = () => {
      active = true;
      clearTimeout(timer);
      const box = el.getBoundingClientRect();
      ghost = el.cloneNode(true) as HTMLElement;
      ghost.classList.remove('armed');
      ghost.classList.add('drag-ghost');
      ghost.setAttribute('aria-hidden', 'true');
      const w = el.offsetWidth;
      Object.assign(ghost.style, { left: `${box.left + box.width / 2 - w / 2}px`, top: `${box.top + box.height / 2 - el.offsetHeight / 2}px`, width: `${w}px`, height: `${el.offsetHeight}px` });
      ghost.style.setProperty('--card-w', getComputedStyle(el).getPropertyValue('--card-w'));
      document.body.appendChild(ghost);
      document.documentElement.classList.add('dragging');
      setCard(c);
      place();
      raf = requestAnimationFrame(scroll);
    };
    const end = (drop: boolean) => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      ghost?.remove();
      el.classList.remove('armed');
      document.documentElement.classList.remove('dragging');
      off.abort();
      cancel.current = null;
      if (active) {
        // The click that follows a drag isn't a click.
        const eat = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        addEventListener('click', eat, true);
        setTimeout(() => removeEventListener('click', eat, true), 0);
      }
      setCard(null);
      setOver(null);
      if (drop && active && target) live.current.drop(c, target);
    };
    const timer = touch ? window.setTimeout(() => {
      armed = true;
      el.classList.add('armed');
      navigator.vibrate?.(8);
    }, TOUCH_HOLD) : 0;

    const off = new AbortController();
    const on = <K extends keyof WindowEventMap>(k: K, f: (ev: WindowEventMap[K]) => void, passive = true) =>
      addEventListener(k, f, { capture: true, passive, signal: off.signal });
    on('pointermove', (ev) => {
      if (ev.pointerId !== id) return;
      [x, y] = [ev.clientX, ev.clientY];
      if (!active) {
        const moved = Math.hypot(x - x0, y - y0);
        if (!armed) {
          if (moved > TOUCH_SLOP) end(false); // A swipe: let the page scroll.
          return;
        }
        if (moved < MOUSE_START) return;
        begin();
      }
      ev.preventDefault();
      place();
      hit();
    }, false);
    on('pointerup', (ev) => ev.pointerId === id && end(true));
    on('pointercancel', (ev) => ev.pointerId === id && end(false));
    on('keydown', (ev) => {
      if (ev.key === 'Escape' && active) { ev.preventDefault(); ev.stopPropagation(); end(false); }
    }, false);
    on('contextmenu', (ev) => { ev.preventDefault(); if (active && !touch) end(false); }, false);
    on('blur', (ev) => ev.target === window && end(false)); // Leaving the window, not a button losing focus as you press the card.
    on('touchmove', (ev) => { if ((armed || active) && ev.cancelable) ev.preventDefault(); }, false);
    cancel.current = () => end(false);
  }, []);

  const api = useMemo(() => ({ card, over, rules, down }), [card, over, rules, down]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useDrag(card: Dragged | null) {
  const api = useContext(Ctx)!;
  const lifted = card !== null && api.card?.uid === card.uid;
  return {
    lifted,
    props: card ? { onPointerDown: (e: RPointer<HTMLElement>) => api.down(e, card) } : {},
  };
}

export function DropZone({ to, children, className = '' }: { to: Target; children: ReactNode; className?: string }) {
  const api = useContext(Ctx)!;
  const label = api.card ? api.rules.label(api.card, to) : null;
  if (!label) return <div className={`dz ${className}`}>{children}</div>;
  return (
    <div className={`dz ok${api.over === to ? ' over' : ''} ${className}`} data-drop={to} style={{ '--drop-label': JSON.stringify(label) } as CSSProperties}>
      {children}
    </div>
  );
}
