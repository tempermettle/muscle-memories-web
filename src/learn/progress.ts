import { readStore, writeStore } from '../table/settings';
import { LESSONS } from './lessons';

const KEY = 'mm.learn';
interface Progress { done: Record<string, true> }

export const progress = (): Progress => readStore<Progress>(KEY) ?? { done: {} };
export const finish = (id: string): void => { const p = progress(); writeStore(KEY, { done: { ...p.done, [id]: true } } satisfies Progress); };
export const started = (): boolean => Object.keys(progress().done).length > 0;
export const upNext = () => LESSONS.find((l) => !progress().done[l.id]) ?? null;
