import { useEffect, useState } from 'react';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  speed: 'normal' | 'fast' | 'instant';
  /** When to ask you about responding: when it matters, every time, or never. */
  windows: 'smart' | 'every' | 'never';
  botDelay: number;
  /** How fast two bots play when you're watching. */
  pace: 'slow' | 'normal' | 'fast';
  /** Point out options during duels, and check before costly choices. */
  coach: boolean;
}

const KEY = 'mm.settings';
const DEFAULTS: Settings = { theme: 'system', speed: 'normal', windows: 'smart', botDelay: 1000, pace: 'normal', coach: true };

export function readStore<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
export function writeStore(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* A private window may refuse. The duel still plays. */ }
}

/** How long each move stays on the table while you watch. */
export const PACE: Record<Settings['pace'], number> = { slow: 2400, normal: 1300, fast: 500 };

/** How long some words stay up: a moment to notice them, then time to read them. */
export const readTime = (text: string, least: number): number => Math.min(5000, Math.max(least, 900 + text.length * 55));

export const speedFactor = (s: Settings): number => ({ normal: 1, fast: 0.5, instant: 0 })[s.speed];

export function useSettings(): [Settings, (change: Partial<Settings>) => void] {
  const [settings, set] = useState<Settings>(() => {
    const kept = readStore<Partial<Settings>>(KEY);
    if (kept?.botDelay === 600) delete kept.botDelay; // The old pace, saved before it was slowed down.
    return { ...DEFAULTS, ...kept };
  });
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const paint = () => {
      const root = document.documentElement;
      root.dataset.theme = settings.theme === 'system' ? (dark.matches ? 'dark' : 'light') : settings.theme;
      root.dataset.speed = settings.speed;
    };
    paint();
    dark.addEventListener('change', paint);
    writeStore(KEY, settings);
    return () => dark.removeEventListener('change', paint);
  }, [settings]);
  return [settings, (change) => set((s) => ({ ...s, ...change }))];
}
