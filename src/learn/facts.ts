import { DATA, cardData, heroData } from '../cards/library';

const LEARNER = 'arielle-salt';

/** A rule or card number by name, read from the data: `chainLink`, `mettle`, `gale-strike.atk`. */
export function fact(name: string): number | string {
  const h = heroData(LEARNER).memento;
  const f = DATA.formats.memento;
  const simple: Record<string, number> = { mettle: h.mettle, grasp: h.grasp, wall: h.wall, chainLink: f.chainLink, super: f.super };
  if (name in simple) return simple[name]!;
  const [id, key] = name.split('.');
  const c = cardData(id!);
  if (key === 'name') return c.name;
  const v = { atk: c.atk, def: c.def, startup: c.startup, recovery: c.recovery }[key as 'atk'];
  if (v === null || v === undefined) throw new Error(`Unknown fact ${name}`);
  return v;
}

/** Fill in {facts}, so no lesson carries a number of its own. */
export const fill = (text: string): string => text.replace(/\{([\w.-]+)\}/g, (_, name: string) => String(fact(name)));
