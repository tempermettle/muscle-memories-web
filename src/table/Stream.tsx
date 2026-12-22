import { memo } from 'react';
import type { GameEvent } from '../engine';
import type { Line, Teller } from './describe';

export interface Told { key: string; turn: number; lines: (Line & { key: string })[] }

/** The whole duel as short lines, newest turn last. */
export function tell(history: GameEvent[][], t: Teller): Told[] {
  const out: Told[] = [{ key: 'setup', turn: 0, lines: [] }];
  history.forEach((events, i) => {
    for (const e of events) {
      if (e.e === 'turnStart') out.push({ key: `t${e.turn}`, turn: e.turn, lines: [] });
      const line = t.line(e, events);
      if (line) out.at(-1)!.lines.push({ ...line, key: `${i}.${e.seq}` });
    }
  });
  return out;
}

export const Stream = memo(function Stream({ told, names, fresh }: { told: Told[]; names: (turn: number) => string; fresh: number }) {
  const recent = told.slice(-12).reverse();
  let first = true;
  return (
    <aside className="stream" aria-label="Play by play">
      <span className="eyebrow">Play by play</span>
      <ol>
        {recent.map((g) => (
          <li key={g.key}>
            <div className="st-turn">{g.turn ? `Turn ${g.turn} · ${names(g.turn)}` : 'Setup'}</div>
            <ol>
              {[...g.lines].reverse().map((l) => {
                const latest = first;
                first = false;
                return (
                  <li key={l.key} className={`st-entry ${l.side}${latest ? ' latest' : ''}${Number(l.key.split('.')[0]) >= fresh ? ' fresh' : ''}`}>
                    <span className="st-verb">{l.verb}</span><span className="st-text">{l.text}</span>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </aside>
  );
});
