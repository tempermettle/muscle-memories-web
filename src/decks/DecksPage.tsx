import { useMemo, useState } from 'react';
import { cardData, DATA, heroData } from '../cards/library';
import type { FormatId } from '../engine/types';
import { Sheet } from '../table/Sheets';
import { heroArt } from '../ui/art';
import { CardFace } from '../ui/CardFace';
import { readDeck, recognised } from './code';
import { Editor } from './Editor';
import { about, BigCard, DeckShape } from './Parts';
import { check, LIMITS, readyDeck, size, type Deck, type DeckList } from './rules';
import { addDeck, deleteDeck, findDeck, saveDeck, savedDecks } from './store';

type Go = (to: string) => void;
const FORMATS = Object.keys(DATA.formats) as FormatId[];

/** `at` is the rest of the address: nothing, `new`, `import`, `in/<code>/<name>`, or a saved deck. */
export function DecksPage({ at, go }: { at: string; go: Go }) {
  if (!at) return <Shelf go={go} />;
  if (at === 'new') return <NewDeck go={go} />;
  if (at === 'import') return <ImportDeck key="paste" go={go} />;
  if (at.startsWith('in/')) return <ImportDeck key={at} shared={at.slice(3)} go={go} />;
  const deck = findDeck(at);
  if (deck) return <Editor key={at} deck={deck} go={go} />;
  return <main className="page"><h1>Decks</h1><p>That deck isn’t saved in this browser. If you made it somewhere else, open its share link here.</p><p><button className="big-btn" onClick={() => go('decks')}>See your decks</button></p></main>;
}

function Shelf({ go }: { go: Go }) {
  const [decks, setDecks] = useState(savedDecks);
  const [gone, setGone] = useState<Deck | null>(null);
  const [ready, setReady] = useState<DeckList | null>(null);
  const [look, setLook] = useState<string | null>(null);
  const copy = (d: DeckList, name: string) => go(`decks/${addDeck(d, name).id}`);
  const ids = ready ? Object.keys(ready.cards) : [];
  return (
    <main className="page">
      <h1>Decks</h1>
      <p className="lede">Build a deck, see how it’s shaped, and take it into a duel.</p>
      <div className="deck-acts"><button className="big-btn" onClick={() => go('decks/new')}>New deck</button><button onClick={() => go('decks/import')}>Import a deck</button></div>
      <div role="status">{gone && <p className="gone">Deleted {gone.name}. <button onClick={() => { saveDeck(gone); setGone(null); setDecks(savedDecks()); }}>Undo</button></p>}</div>
      <h2>Your decks</h2>
      {decks.length ? <p className="dim">Saved in this browser. Share a deck to use it on another device.</p> : <p className="dim">None yet. Start a new one, or copy a ready-made deck below and change it.</p>}
      <ul className="shelf">
        {decks.map((d) => {
          const problems = check(d);
          return (
            <li key={d.id}>
              <button className="door" onClick={() => go(`decks/${d.id}`)}><b>{d.name}</b><small>{about(d)} · {size(d)} cards</small><small className={problems.length ? '' : 'fine'}>{problems[0]?.text ?? 'Ready to play.'}</small></button>
              <div className="deck-acts">
                <button disabled={problems.length > 0} onClick={() => go(`play/${d.id}`)} aria-label={`Play ${d.name}`}>Play</button>
                <button onClick={() => copy(d, d.name)} aria-label={`Copy ${d.name}`}>Copy</button>
                <button onClick={() => { deleteDeck(d.id); setGone(d); setDecks(savedDecks()); }} aria-label={`Delete ${d.name}`}>Delete</button>
              </div>
            </li>
          );
        })}
      </ul>
      <h2>Ready-made decks</h2>
      <p className="dim">Three for every hero. Memento is quick, with one of each card. Instinct has two of each. Nostalgia is the full-length duel.</p>
      <ul className="shelf">
        {DATA.heroes.map((h) => (
          <li key={h.id}>
            <div className="ready"><b>{h.name}</b><small>{h.elements.join(' and ')} · {h.archetype}</small></div>
            <div className="deck-acts">{FORMATS.map((f) => <button key={f} onClick={() => setReady(readyDeck(h.id, f))} aria-label={`${h.name}, ${DATA.formats[f].name}`}>{DATA.formats[f].name}</button>)}</div>
          </li>
        ))}
      </ul>
      {ready && !look && (
        <Sheet title={about(ready)} onClose={() => setReady(null)} foot={<button className="big-btn" onClick={() => copy(ready, heroData(ready.hero).name)}>Copy and change it</button>}>
          <p>{heroData(ready.hero).plan}</p>
          <DeckShape d={ready} />
          <div className="sheet-cards">
            {ids.map((id) => <button key={id} type="button" className="card-btn" aria-label={`${cardData(id).name}, ${ready.cards[id]} in the deck. Look closer`} onClick={() => setLook(id)}><CardFace id={id} />{ready.cards[id]! > 1 && <small className="where">{ready.cards[id]} copies</small>}</button>)}
          </div>
        </Sheet>
      )}
      {ready && look && <BigCard d={ready} ids={ids} id={look} onMove={setLook} onClose={() => setLook(null)} />}
    </main>
  );
}

function PickHero({ hero, set }: { hero: string; set: (id: string) => void }) {
  return (
    <fieldset>
      <legend>Hero</legend>
      {DATA.heroes.map((h) => <button key={h.id} className={`hero${hero === h.id ? ' on' : ''}`} aria-pressed={hero === h.id} onClick={() => set(h.id)}><img className="crest" src={heroArt(h.id)} alt="" /><b>{h.name}</b>{h.elements.join(' and ')} · {h.archetype}</button>)}
    </fieldset>
  );
}

function NewDeck({ go }: { go: Go }) {
  const [hero, setHero] = useState('arielle-salt');
  const [format, setFormat] = useState<FormatId>('memento');
  const start = (list: DeckList) => go(`decks/${addDeck(list, heroData(hero).name).id}`);
  const says = (f: FormatId) => { const { min, max, copies } = LIMITS[f]; return `${min === max ? max : `${min} to ${max}`} cards, ${copies === 1 ? 'one of each' : `up to ${copies} of each`}`; };
  return (
    <main className="page start">
      <h1>New deck</h1>
      <PickHero hero={hero} set={setHero} />
      <fieldset>
        <legend>Format</legend>
        {FORMATS.map((f) => <button key={f} className={`hero${format === f ? ' on' : ''}`} aria-pressed={format === f} onClick={() => setFormat(f)}><b>{DATA.formats[f].name}</b>{says(f)}</button>)}
      </fieldset>
      <div className="row">
        <button className="big-btn" onClick={() => start(readyDeck(hero, format))}>Start from the ready-made deck</button>
        <button onClick={() => start({ hero, format, cards: {} })}>Start empty</button>
      </div>
    </main>
  );
}

/** Paste a link, a code or a list, or arrive from a shared link. Nothing is saved until you say so. */
function ImportDeck({ shared, go }: { shared?: string; go: Go }) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [look, setLook] = useState<string | null>(null);
  const found = useMemo(() => readDeck(shared ?? text), [shared, text]);
  const hero = found?.hero ?? picked;
  const list: DeckList | null = found && hero ? { hero, format: found.format, cards: found.cards } : null;
  const ids = found ? Object.keys(found.cards) : [];
  const problems = list ? check(list) : [];
  return (
    <main className="page start">
      <h1>{shared === undefined ? 'Import a deck' : found?.name || 'A shared deck'}</h1>
      {shared === undefined && <textarea className="search" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Paste a link, a code, or a list like this:\nHero: Drew Blood\n3 Hunger\n2 Fade Strike'} aria-label="Deck link, code or list" />}
      {!found && (shared !== undefined || text.trim()) && <p role="status">There’s no deck in that. Check that you copied all of it.</p>}
      {found && (
        <>
          <p role="status">{list ? `${about(list)}. ` : ''}Found {recognised(found)} {recognised(found) === 1 ? 'card' : 'cards'}.</p>
          {found.missed.length > 0 && <div className="warning"><p>{found.missed.length === 1 ? 'One line wasn’t recognised:' : `${found.missed.length} lines weren’t recognised:`}</p><ul>{found.missed.map((m, i) => <li key={i}>{m}</li>)}</ul></div>}
          {!found.hero && <><p>Who is this deck for?</p><PickHero hero={picked ?? ''} set={setPicked} /></>}
          {list && (problems.length ? <ul className="problems">{problems.map((p) => <li key={p.text}>{p.text}</li>)}</ul> : <p className="fine">Ready to play.</p>)}
          {list && <div className="row"><button className="big-btn" onClick={() => go(`decks/${addDeck(list, found.name || heroData(list.hero).name).id}`)}>Save to my decks</button></div>}
          <div className="sheet-cards">
            {ids.map((id) => <button key={id} type="button" className="card-btn" aria-label={`${cardData(id).name}, ${found.cards[id]} in the deck. Look closer`} onClick={() => list && setLook(id)}><CardFace id={id} />{found.cards[id]! > 1 && <small className="where">{found.cards[id]} copies</small>}</button>)}
          </div>
        </>
      )}
      {list && look && <BigCard d={list} ids={ids} id={look} onMove={setLook} onClose={() => setLook(null)} />}
    </main>
  );
}
