import { useLayoutEffect, useRef, type RefObject } from 'react';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cards slide to their new places when the list changes. Only `transform` moves, and motion.css sets the time. */
export function useReflow(list: RefObject<HTMLElement>, order: string): void {
  const before = useRef(new Map<string, [number, number]>());
  useLayoutEffect(() => {
    const kids = [...(list.current?.children ?? [])] as HTMLElement[];
    const now = new Map(kids.map((k) => [k.dataset.id ?? '', [k.offsetLeft, k.offsetTop] as [number, number]]));
    const moved = kids.filter((k) => {
      const [a, b] = [before.current.get(k.dataset.id ?? ''), now.get(k.dataset.id ?? '')!];
      k.classList.remove('reflow');
      if (!a || (a[0] === b[0] && a[1] === b[1])) return false;
      k.style.setProperty('--fx', `${a[0] - b[0]}px`);
      k.style.setProperty('--fy', `${a[1] - b[1]}px`);
      return true;
    });
    if (moved.length && !still()) {
      void list.current!.offsetWidth; // Restart the animation on cards that were still moving.
      moved.forEach((k) => k.classList.add('reflow'));
    }
    before.current = now;
  }, [list, order]);
}

/** A copy of a card travels from where it was to where it went. */
export function fly(from: HTMLElement, to: Element | null): void {
  if (!to || still()) return;
  const [a, b] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
  const g = from.cloneNode(true) as HTMLElement;
  g.classList.add('fly');
  g.setAttribute('aria-hidden', 'true');
  Object.assign(g.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  g.style.setProperty('--card-w', `${a.width}px`);
  g.style.setProperty('--dx', `${b.left + b.width / 2 - a.left - a.width / 2}px`);
  g.style.setProperty('--dy', `${b.top + b.height / 2 - a.top - a.height / 2}px`);
  const done = () => g.remove();
  g.addEventListener('animationend', done);
  setTimeout(done, 1000); // In case the page was hidden and the end never came.
  document.body.append(g);
}
