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
const DEFAULTS: Settings = { theme: 'system', speed: 'normal', windows: 'smart', botDelay: 600, pace: 'normal', coach: true };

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

export const speedFactor = (s: Settings): number => ({ normal: 1, fast: 0.5, instant: 0 })[s.speed];

export function useSettings(): [Settings, (change: Partial<Settings>) => void] {
  const [settings, set] = useState<Settings>(() => ({ ...DEFAULTS, ...readStore<Partial<Settings>>(KEY) }));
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
