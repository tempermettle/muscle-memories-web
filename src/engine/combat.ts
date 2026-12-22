import { cardData } from '../cards/library';
import { cardDef } from '../cards/effects';
import { activeArena, cardOf, other } from './core';
import { BLADE, blood, bloodBonus, has } from './heroes';
import { ledBy } from './minions';
import { wallStatics } from './statics';
import type { PlayerId, State, Uid } from './types';

export interface Part { src: string; n: number }

/** ATK right now, with each part named. Nothing about it is stored, so it can't go stale. */
export function atkParts(s: State): Part[] {
  const c = s.combat;
  if (!c) return [];
  const p = c.attacker;
  const parts: Part[] = [{ src: c.src, n: c.baseAtk }];
  if (!c.isSuper) {
    const def = cardDef(c.src);
    const own = def.atk?.({ s, p }) ?? 0;
    if (own) parts.push({ src: cardData(c.src).name, n: own });
    if (c.from === 'wall' && def.sprung?.atk) parts.push({ src: 'Sprung', n: def.sprung.atk });
    const chosen = c.adapt === null ? undefined : def.adapt?.[c.adapt];
    if (chosen?.atk) parts.push({ src: chosen.label, n: chosen.atk });
  }
  // A bomb hits for what's printed on it. Blood and Blades are the fighter's.
  if (c.isBomb) return [...parts, ...c.atkMods];
  if (activeArena(s) === 'stone-oven' && c.firstAway) parts.push({ src: 'Stone Oven', n: 1 });
  if (c.minion) return [...parts, ...ledBy(s, p, c.minion), ...(activeArena(s) === 'open-field' && c.firstThisTurn ? [{ src: 'Open Field', n: 1 }] : []), ...c.atkMods];
  const b = c.recovery > 0 ? bloodBonus(blood(s, p)) : 0;
  if (b) parts.push({ src: 'Blood', n: b });
  if (has(s, p, 'arielle-salt') && s.players[p].blade) parts.push({ src: 'Blades', n: BLADE });
  if (activeArena(s) === 'open-field' && c.firstThisTurn) parts.push({ src: 'Open Field', n: 1 });
  if (c.from === 'wall') for (const x of wallStatics(s, p)) if (x.atk) parts.push({ src: x.src, n: x.atk });
  return [...parts, ...c.atkMods];
}

const sum = (xs: Part[]) => xs.reduce((n, x) => n + x.n, 0);
export const currentAtk = (s: State): number => Math.max(0, sum(atkParts(s)));

export function defParts(s: State): Part[] {
  const c = s.combat;
  if (!c) return [];
  return [
    ...c.blockers.map((b) => ({ src: cardOf(s, b.uid).name, n: cardOf(s, b.uid).def + b.bonus })),
    ...c.guards.map((g) => ({ src: cardData(g.src).name, n: g.n })),
  ];
}
export const currentDef = (s: State): number => sum(defParts(s));
/** What the defending fighter would lose if it resolved now. An attack on a minion never reaches them. */
export const incoming = (s: State): number => (s.combat && !s.combat.at ? Math.max(0, currentAtk(s) - currentDef(s)) : 0);

/** The most hand cards that can block this attack. */
export function blockLimit(s: State): number {
  const c = s.combat;
  if (!c) return 0;
  const limits = [...c.guardCrush];
  const live = c.isSuper ? null : cardDef(c.src).guardCrushIf?.({ s, p: c.attacker });
  if (live) limits.push(live);
  if (c.from === 'wall') for (const x of wallStatics(s, c.attacker)) if (x.guardCrush) limits.push(x.guardCrush);
  if (activeArena(s) === 'hollow-pass' && currentAtk(s) >= 9) limits.push(2);
  if (activeArena(s) === 'squall-line' && currentAtk(s) <= 5) limits.push(1);
  return limits.length ? Math.min(...limits) : Infinity;
}

/** Every card this player could block with: their hand, and Tatami cards in their wall. */
export const blockPool = (s: State, p: PlayerId): Uid[] =>
  [...s.players[p].hand, ...s.players[p].wall.filter((w) => w.guard).map((w) => w.uid)];

/** The same moment with these cards blocking, to see what a block would do. */
export const withBlockers = (s: State, uids: Uid[]): State =>
  (s.combat ? { ...s, combat: { ...s.combat, blockers: uids.map((uid) => ({ uid, bonus: 0, from: 'hand' })) } } : s);

export const defender = (s: State) => other(s.combat!.attacker);
