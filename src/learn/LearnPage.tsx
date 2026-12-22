import { useMemo, useState } from 'react';
import { isReady } from '../cards/effects';
import { DATA } from '../cards/library';
import { Sheet } from '../table/Sheets';
import { TERMS, termFor } from './glossary';
import { LESSONS } from './lessons';
import { progress, upNext } from './progress';
import type { Section } from './types';

const SECTIONS: { id: Section; name: string; line: string }[] = [
  { id: 'quick', name: 'Quick guide', line: 'Five minutes, and you’ll know what this game is.' },
  { id: 'basics', name: 'Basics', line: 'Everything you need to beat a training dummy.' },
  { id: 'advanced', name: 'Advanced', line: 'Strings, answers, and what makes Arielle dangerous.' },
  { id: 'heroes', name: 'Heroes', line: 'A short primer for each: how they win, and how to beat them.' },
];

export function LearnPage({ go }: { go: (route: string) => void }) {
  const { done } = progress();
  const next = upNext();
  return (
    <main className="page">
      <h1>How to play</h1>
      <p className="lede">You learn by playing. Pick up where you left off, or skip to anything.</p>
      {next && <p><button className="big-btn" onClick={() => go(`learn/${next.id}`)}>{Object.keys(done).length ? `Continue: ${next.title}` : 'Start here'}</button></p>}
      {SECTIONS.map((s) => (
        <section key={s.id}>
          <h2>{s.name}</h2>
          <p className="dim">{s.line}</p>
          <ol className="lessons">
            {LESSONS.filter((l) => l.section === s.id).map((l) => (
              <li key={l.id}><button onClick={() => go(`learn/${l.id}`)}><span className={`tick${done[l.id] ? ' yes' : ''}`} aria-label={done[l.id] ? 'Done' : 'Not done yet'}>{done[l.id] ? '✓' : ''}</span><span><b>{l.title}</b><small>{l.why}</small></span></button></li>
            ))}
          </ol>
        </section>
      ))}
      <section>
        <h2>On the way</h2>
        <p className="dim">These heroes bring their own primers when they arrive.</p>
        <ul className="lessons">{DATA.heroes.filter((h) => !isReady(h.id)).map((h) => <li key={h.id}><div className="soon"><b>{h.name}</b><small>{h.elements.join(' and ')} · {h.archetype}</small></div></li>)}</ul>
      </section>
      <p><button onClick={() => go('glossary')}>Open the glossary</button></p>
    </main>
  );
}

export function GlossaryList({ start = '' }: { start?: string }) {
  const [find, setFind] = useState(start && termFor(start)?.name ? termFor(start)!.name : start);
  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    const hit = TERMS.filter((t) => t.name.toLowerCase().includes(q) || t.text.toLowerCase().includes(q));
    return hit.sort((a, b) => Number(b.name.toLowerCase() === q) - Number(a.name.toLowerCase() === q) || Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)));
  }, [find]);
  return (
    <>
      <input className="search" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search words and rules" aria-label="Search the glossary" />
      <dl className="glossary">
        {shown.map((t) => <div key={t.name}><dt>{t.name} <span className="pill">{t.kind}</span></dt><dd>{t.text}</dd></div>)}
        {!shown.length && <p className="dim">Nothing matches that.</p>}
      </dl>
    </>
  );
}

export const GlossarySheet = ({ word, onClose }: { word: string; onClose: () => void }) => <Sheet title="Glossary" onClose={onClose}><GlossaryList start={word} /></Sheet>;
