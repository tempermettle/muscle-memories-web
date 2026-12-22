import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameEvent, PlayerId } from '../engine';
import { momentOf, type Moment, type Teller } from './describe';
import type { Hit, Hurt } from './pieces';

const CALLOUT_GAP = 1100;
const SHOWN = 1500;

export interface Toast { id: number; text: string; bad: boolean }

/** Callouts, banners and damage numbers, queued so none sits on top of another. */
export function useMoments(history: GameEvent[][], t: Teller, me: PlayerId | null, speed: number, quiet = false) {
  const [callout, setCallout] = useState<(Extract<Moment, { kind: 'callout' }> & { id: number }) | null>(null);
  const [banner, setBanner] = useState<(Extract<Moment, { kind: 'banner' }> & { id: number }) | null>(null);
  const [hits, setHits] = useState<Hit[]>([]);
  const [hurt, setHurt] = useState<[Hurt, Hurt]>([{ n: 0, grab: false }, { n: 0, grab: false }]);
  const [toast, setToast] = useState<Toast | null>(null);
  const seen = useRef(history.length > 1 ? history.length : 0);
  const id = useRef(0);
  const timers = useRef<number[]>([]);
  const free = useRef({ next: 0, clear: 0 });

  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    free.current = { next: 0, clear: 0 };
    setCallout(null);
    setBanner(null);
    setHits([]);
  }, []);
  useEffect(() => clear, [clear]);

  useEffect(() => {
    if (quiet || history.length < seen.current) {
      seen.current = history.length; // Undone, or skipping ahead.
      clear();
      return;
    }
    // After a jump, only the last thing that happened is worth showing.
    const events = history.slice(history.length - seen.current > 3 ? -1 : seen.current).flat();
    seen.current = history.length;
    const later = (f: () => void, ms: number) => timers.current.push(window.setTimeout(f, ms));

    const fresh = events.flatMap((e) => (e.e === 'damage' ? [{ id: ++id.current, to: e.to, n: e.n }] : []));
    if (fresh.length) {
      setHits((h) => [...h, ...fresh]);
      const after = (h: Hurt, p: PlayerId): Hurt => (fresh.some((x) => x.to === p) ? { n: h.n + 1, grab: events.some((e) => e.e === 'grab' && e.to === p) } : h);
      setHurt((h) => [after(h[0], 0), after(h[1], 1)]);
      const ids = new Set(fresh.map((x) => x.id));
      later(() => setHits((h) => h.filter((x) => !ids.has(x.id))), 1300 * speed + 120 * fresh.length + 100);
    }

    for (const e of events) {
      const m = momentOf(e, t, me);
      if (!m) continue;
      const now = performance.now();
      const n = ++id.current;
      // Even at Instant speed a callout stays long enough to read.
      const shown = SHOWN * Math.max(speed, 0.5);
      if (free.current.next - now > 3000) { // Too far behind to be worth showing: skip to now.
        timers.current.forEach(clearTimeout);
        timers.current = [];
        free.current = { next: now, clear: now };
      }
      const at = Math.max(now, m.kind === 'banner' ? free.current.clear : free.current.next);
      later(() => {
        if (m.kind === 'callout') { setCallout({ ...m, id: n }); setBanner(null); } else setBanner({ ...m, id: n });
      }, at - now);
      later(() => {
        setCallout((c) => (c?.id === n ? null : c));
        setBanner((b) => (b?.id === n ? null : b));
      }, at - now + shown);
      free.current = { next: at + (m.kind === 'banner' ? shown : CALLOUT_GAP * Math.max(speed, 0.5)), clear: at + shown };
    }
  }, [history, t, me, speed, quiet, clear]);

  const say = useCallback((text: string, bad = false) => {
    const n = ++id.current;
    setToast({ id: n, text, bad });
    window.setTimeout(() => setToast((x) => (x?.id === n ? null : x)), bad ? 4000 : 2600);
  }, []);

  return { callout, banner, hits, hurt, toast, say };
}
