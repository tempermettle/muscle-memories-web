import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { cardData, DATA, heroData } from '../cards/library';
import { legalMoves, makeRng, position } from '../engine';
import { remindCard } from '../learn/reminders';
import { Sheet } from '../table/Sheets';
import { cardLabel, CardFace, ElementIcon } from '../ui/CardFace';
import { Reminders } from '../ui/Reminders';
import { NAME_MAX, toCode, toRoute, toText } from './code';
import { addedPips, CURVE_TOP, flat, shape, whyNever, whyNotAdd, type DeckList } from './rules';

export interface Note { id: number; text: string; bad: boolean }
let notes = 0;
/** A short message at the bottom of the page. */
export function useNote(): [Note | null, (text: string, bad?: boolean) => void] {
  const [note, set] = useState<Note | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => set(null), note.bad ? 4000 : 2600);
    return () => clearTimeout(t);
  }, [note]);
  return [note, useCallback((text, bad = false) => set({ id: ++notes, text, bad }), [])];
}
export const Toast = ({ note }: { note: Note | null }) => (
  <div role="status">{note && <div key={note.id} className="toast" style={{ '--toast-ms': note.bad ? '4000ms' : '2600ms' } as CSSProperties}><div className={note.bad ? 'shake' : ''}>{note.text}</div></div>}</div>
);

/** Less, how many, and more. */
export function Stepper({ d, id, onChange }: { d: DeckList; id: string; onChange: (id: string, by: 1 | -1) => void }) {
  const n = d.cards[id] ?? 0;
  const { name } = cardData(id);
  return (
    <span className="stepper">
      <button aria-label={`Take out a ${name}`} disabled={!n} onClick={() => onChange(id, -1)}>−</button>
      <b key={n} className={n ? 'pop' : 'none'} aria-label={`${n} in your deck`}>{n}</b>
      <button aria-label={`Add a ${name}`} aria-disabled={whyNotAdd(d, id) !== null} onClick={() => onChange(id, 1)}>+</button>
    </span>
  );
}

/** One card, full size. Arrow keys flip through the rest. */
export function BigCard({ d, ids, id, onMove, onChange, onClose }: { d: DeckList; ids: string[]; id: string; onMove: (id: string) => void; onChange?: (id: string, by: 1 | -1) => void; onClose: () => void }) {
  const at = ids.indexOf(id);
  const c = cardData(id);
  const step = (by: number) => { const to = ids[at + by]; if (at >= 0 && to) onMove(to); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // A glossary opened from the card keeps its own keys.
      if (document.querySelectorAll('.sheet').length > 1 || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (onChange && (e.key === '+' || e.key === '=')) onChange(id, 1);
      else if (onChange && e.key === '-') onChange(id, -1);
      else return;
      e.preventDefault();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  });
  const never = whyNever(heroData(d.hero), c);
  const extra = never ? 0 : addedPips(heroData(d.hero), c);
  return (
    <Sheet title={c.name} onClose={onClose} foot={<>
      {ids.length > 1 && <><button aria-label="Previous card" disabled={at <= 0} onClick={() => step(-1)}>←</button><span className="dim">{at + 1} of {ids.length}</span><button aria-label="Next card" disabled={at === ids.length - 1} onClick={() => step(1)}>→</button></>}
      {onChange && <Stepper d={d} id={id} onChange={onChange} />}
    </>}>
      <div className="big-card">
        <CardFace key={id} id={id} linked />
        <div>
          <span className="sr">{cardLabel(c)}</span>
          <Reminders list={remindCard(id)} />
          {never && <p className="warning">{never}</p>}
          {extra > 0 && <p className="dim">Costs {heroData(d.hero).name} {extra} more to play, because {extra > 1 ? 'they are' : 'it is'} outside their elements. You can pay with any cards.</p>}
        </div>
      </div>
    </Sheet>
  );
}

export function DeckShape({ d }: { d: DeckList }) {
  const s = useMemo(() => shape(d), [d]);
  const top = Math.max(1, ...s.curve);
  const each = (n: number) => (s.size ? (n / s.size).toFixed(1) : '0');
  return (
    <div className="shape">
      <p className="eyebrow">Startup</p>
      <ol className="curve">
        {s.curve.map((n, i) => (
          <li key={i} aria-label={`${n} cards with Startup ${i}${i === CURVE_TOP ? ' or more' : ''}`}>
            <span>{n}</span><i style={{ transform: `scaleY(${n / top})` }} /><b>{i}{i === CURVE_TOP && '+'}</b>
          </li>
        ))}
      </ol>
      <p>{s.kinds.map(([k, n]) => `${n} ${n === 1 ? k.replace(/s$/, '') : k}`).join(', ') || 'No cards yet.'}</p>
      <dl>
        <div><dt>Average DEF</dt><dd>{s.def.toFixed(1)}</dd></div>
        <div><dt>Startup a card</dt><dd>{each(s.startup)}</dd></div>
        <div><dt>Recovery a card</dt><dd>{each(s.recovery)}</dd></div>
      </dl>
      <ul className="pips">
        {s.pips.map((p) => <li key={p.el}><span className="hero-el"><ElementIcon el={p.el} /></span>{p.el}: {p.need} to pay, {p.have} {p.have === 1 ? 'card' : 'cards'} to pitch</li>)}
      </ul>
      {s.warnings.map((w) => <p key={w} className="warning">{w}</p>)}
    </div>
  );
}

/** Deal hands alone. Tap what you'd use, then draw back up. */
export function TestHand({ d, onClose }: { d: DeckList; onClose: () => void }) {
  const { grasp } = heroData(d.hero)[d.format];
  const deal = () => {
    const rng = makeRng(Math.floor(Math.random() * 2 ** 31));
    const deck = flat(d).map((id, i) => ({ id, i }));
    for (let i = deck.length - 1; i > 0; i--) { const j = rng.int(i + 1); [deck[i], deck[j]] = [deck[j]!, deck[i]!]; }
    return { turn: 1, hand: deck.slice(0, grasp), deck: deck.slice(grasp), used: [] as number[] };
  };
  const [t, set] = useState(deal);
  // The real rules say what this hand could play first.
  const can = useMemo(() => {
    const s = position({ seed: 1, format: d.format, heroes: [d.hero, d.hero] }, [{ hand: t.hand.map((c) => c.id) }, {}]);
    const plays = new Set(legalMoves(s, 0).flatMap((m) => (m.t === 'play' ? [m.uid] : [])));
    return new Set(t.hand.filter((_, i) => plays.has(s.players[0].hand[i]!)).map((c) => c.i));
  }, [d.format, d.hero, t.hand]);
  const next = () => set((x) => {
    const kept = x.hand.filter((c) => !x.used.includes(c.i));
    const n = Math.max(0, grasp - kept.length);
    return { turn: x.turn + 1, hand: [...kept, ...x.deck.slice(0, n)], deck: x.deck.slice(n), used: [] };
  });
  return (
    <Sheet title="Test hand" onClose={onClose} foot={<><button onClick={() => set(deal())}>New hand</button><button className="big-btn" onClick={next}>Next turn</button></>}>
      <p>Turn {t.turn}. {t.turn === 1 && 'The outlined cards are ones you could play first. '}Tap the cards you would use this turn, then draw back up.</p>
      <div className="sheet-cards">
        {t.hand.map((c) => {
          const used = t.used.includes(c.i);
          return (
            <button key={c.i} type="button" className={`card-btn${used ? ' spent' : ''}${t.turn === 1 && can.has(c.i) ? ' playable' : ''}`} aria-pressed={used} aria-label={cardLabel(cardData(c.id))}
              onClick={() => set((x) => ({ ...x, used: used ? x.used.filter((u) => u !== c.i) : [...x.used, c.i] }))}><CardFace id={c.id} /></button>
          );
        })}
        {!t.hand.length && <p className="dim">No cards to draw.</p>}
      </div>
      <p className="dim">{t.deck.length} left in your deck.</p>
    </Sheet>
  );
}

export function Share({ d, name, onClose, say }: { d: DeckList; name: string; onClose: () => void; say: (text: string, bad?: boolean) => void }) {
  const link = `${location.origin}${location.pathname}#/${toRoute(d, name)}`;
  const ways: [string, string, string][] = [['Link', 'Opens this deck on any device.', link], ['Code', 'Paste it into Import a deck.', toCode(d)], ['List', 'Plain text, for anywhere.', toText(d, name)]];
  const copy = async (what: string, text: string) => {
    try { await navigator.clipboard.writeText(text); say(`${what} copied.`); } catch { say("Your browser didn't allow copying. Select the text and copy it instead.", true); }
  };
  return (
    <Sheet title="Share this deck" onClose={onClose}>
      {ways.map(([what, line, text]) => (
        <div key={what} className="share">
          <div><b>{what}</b> <span className="dim">{line}</span></div>
          <textarea readOnly rows={what === 'List' ? 6 : 2} value={text} aria-label={what} onFocus={(e) => e.target.select()} />
          <button onClick={() => copy(what, text)}>Copy the {what.toLowerCase()}</button>
        </div>
      ))}
    </Sheet>
  );
}

export function NameField({ name, onName }: { name: string; onName: (name: string) => void }) {
  const [text, set] = useState(name);
  return <input className="deck-name" value={text} maxLength={NAME_MAX} aria-label="Deck name" onChange={(e) => { set(e.target.value); if (e.target.value.trim()) onName(e.target.value.trim()); }} onBlur={() => set(name)} />;
}

export const about = (d: DeckList): string => `${heroData(d.hero).name} · ${DATA.formats[d.format].name}`;
