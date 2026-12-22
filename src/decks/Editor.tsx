import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cardData, DATA, heroData } from '../cards/library';
import type { Element, Kind } from '../engine/types';
import { DragLayer, DropZone, useDrag, type DragRules } from '../table/drag';
import { cardLabel, CardFace, ElementIcon } from '../ui/CardFace';
import { browse, inOrder, KEYWORDS, NO_FILTERS, type Filters, type Sort } from './browse';
import { fly, useReflow } from './motion';
import { about, BigCard, DeckShape, NameField, Share, Stepper, TestHand, Toast, useNote } from './Parts';
import { addedPips, check, CURVE_TOP, KINDS, LIMITS, size, whyNever, whyNotAdd, type Deck } from './rules';
import { addDeck, saveDeck } from './store';

type Change = (id: string, by: 1 | -1) => void;

/** Dragging borrows the table's words: a card from the pool is in 'hand', and one in your deck is in the 'wall'. */
function PoolCard({ d, id, bad, onLook, onChange, onKey }: { d: Deck; id: string; bad: boolean; onLook: () => void; onChange: Change; onKey: (e: KeyboardEvent) => void }) {
  const { lifted, props } = useDrag({ uid: id, from: 'hand' });
  const hero = heroData(d.hero);
  const never = whyNever(hero, cardData(id));
  const extra = addedPips(hero, cardData(id));
  return (
    <li data-id={id} className={never ? 'never' : ''}>
      <button type="button" className={`card-btn${lifted ? ' dragging-src' : ''}${bad ? ' shake' : ''}`} data-card={id} aria-label={`${cardLabel(cardData(id))}. ${d.cards[id] ?? 0} in your deck. Look closer`} onClick={onLook} onKeyDown={onKey} {...props}><CardFace id={id} /></button>
      <div className="under">
        {never ? <span className="pill">Can’t use</span> : extra > 0 ? <span className="pill warn" title="Outside your hero’s elements">+{extra} Startup</span> : <span />}
        <Stepper d={d} id={id} onChange={onChange} />
      </div>
    </li>
  );
}

function Row({ d, id, bad, onLook, onChange }: { d: Deck; id: string; bad: boolean; onLook: () => void; onChange: Change }) {
  const { lifted, props } = useDrag({ uid: id, from: 'wall' });
  const c = cardData(id);
  return (
    <li data-row={id} className={`${bad ? 'bad' : ''}${lifted ? ' dragging-src' : ''}`}>
      <button type="button" className="row-name" onClick={onLook} {...props}><span className="row-els">{c.icons.map((e) => <ElementIcon key={e} el={e} />)}</span>{c.name}</button>
      <Stepper d={d} id={id} onChange={onChange} />
    </li>
  );
}

export function Editor({ deck, go }: { deck: Deck; go: (to: string) => void }) {
  const [d, setDeck] = useState(deck);
  const [f, setFilters] = useState<Filters>(NO_FILTERS);
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState<'cards' | 'deck'>('cards');
  const [look, setLook] = useState<{ id: string; ids: string[] } | null>(null);
  const [open, setOpen] = useState<'hand' | 'share' | null>(null);
  const [shook, setShook] = useState<string | null>(null);
  const [kept, setKept] = useState(true);
  const [note, say] = useNote();
  const grid = useRef<HTMLUListElement>(null);
  const flight = useRef<{ id: string; from: HTMLElement } | null>(null);

  const ids = useMemo(() => browse(d, f), [d, f]);
  const problems = useMemo(() => check(d), [d]);
  const n = size(d);
  const { min, max } = LIMITS[d.format];
  useReflow(grid, ids.join());

  const update = (part: Partial<Deck>) => {
    const next = { ...d, ...part, at: Date.now() };
    setDeck(next);
    setKept(saveDeck(next));
  };
  const change: Change = (id, by) => {
    const why = by > 0 ? whyNotAdd(d, id) : null;
    setShook(null);
    if (why) {
      requestAnimationFrame(() => setShook(id));
      return say(why, true);
    }
    const count = (d.cards[id] ?? 0) + by;
    if (count < 0) return;
    const cards = { ...d.cards, [id]: count };
    if (!count) delete cards[id];
    const from = grid.current?.querySelector<HTMLElement>(`[data-card='${id}']`);
    if (by > 0 && from && !look) flight.current = { id, from };
    update({ cards });
  };
  useEffect(() => {
    const go = flight.current;
    flight.current = null;
    if (!go) return;
    const row = document.querySelector(`[data-row='${go.id}']`);
    fly(go.from, row?.getClientRects().length ? row : document.querySelector('.deck-tab'));
  }, [d]);

  const rules: DragRules = {
    label: (c, to) => (c.from === 'hand' && to === 'deck' ? (whyNotAdd(d, c.uid) ? 'Can’t add' : 'Add') : c.from === 'wall' && to === 'pool' ? 'Take out' : null),
    drop: (c, to) => change(c.uid, to === 'deck' ? 1 : -1),
  };

  const onKey = (id: string) => (e: KeyboardEvent) => {
    const cards = [...(grid.current?.querySelectorAll<HTMLElement>('.card-btn') ?? [])];
    const at = cards.indexOf(e.currentTarget as HTMLElement);
    const y = (x: HTMLElement) => x.closest('li')!.offsetTop;
    const wide = Math.max(1, cards.findIndex((x) => y(x) > y(cards[0]!)));
    const by = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide } as Record<string, number>)[e.key];
    if (by) cards[at + by]?.focus();
    else if (e.key === '+' || e.key === '=') change(id, 1);
    else if (e.key === '-') change(id, -1);
    else return;
    e.preventDefault();
  };
  const jump = (card?: string) => {
    if (!card) { setTab('cards'); requestAnimationFrame(() => document.querySelector<HTMLElement>('.filters .search')?.focus()); return; }
    setTab('deck');
    requestAnimationFrame(() => {
      const row = document.querySelector<HTMLElement>(`[data-row='${card}']`);
      row?.scrollIntoView({ block: 'center' });
      row?.querySelector<HTMLElement>('.row-name')?.focus();
    });
  };
  const filter = (part: Partial<Filters>) => setFilters((x) => ({ ...x, ...part }));
  const select = (label: string, value: string, set: (v: string) => void, options: [string, string][]) => (
    <label><span>{label}</span><select value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select></label>
  );
  const plain = JSON.stringify({ ...f, sort: 'cost' }) === JSON.stringify(NO_FILTERS);
  const hero = heroData(d.hero);

  return (
    <DragLayer rules={rules}>
      <main className={`builder show-${tab}`}>
        <section className="pool" aria-label="Cards">
          <div className={`filters${more ? ' more' : ''}`}>
            <input className="search" type="search" value={f.find} onChange={(e) => filter({ find: e.target.value })} placeholder="Search names and text" aria-label="Search cards" />
            <button className="more-btn" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide filters' : 'Filters and sorting'}</button>
            <div className="els" role="group" aria-label="Elements">
              {(Object.keys(DATA.elements) as Element[]).map((e) => (
                <button key={e} className={f.elements.includes(e) ? 'on' : ''} aria-pressed={f.elements.includes(e)} onClick={() => filter({ elements: f.elements.includes(e) ? f.elements.filter((x) => x !== e) : [...f.elements, e] })}>
                  <span className="hero-el"><ElementIcon el={e} /></span>{e}
                </button>
              ))}
            </div>
            <div className="selects">
              {select('Type', f.kind, (v) => filter({ kind: v as Kind | '' }), [['', 'Any'], ...KINDS])}
              {select('Startup', f.startup, (v) => filter({ startup: v }), [['', 'Any'], ...Array.from({ length: CURVE_TOP + 1 }, (_, i): [string, string] => { const x = i === CURVE_TOP ? `${i}+` : String(i); return [x, x]; })])}
              {select('Keyword', f.keyword, (v) => filter({ keyword: v }), [['', 'Any'], ...KEYWORDS.map((k): [string, string] => [k, k])])}
              {select('Sort by', f.sort, (v) => filter({ sort: v as Sort }), [['cost', 'Cost'], ['element', 'Element'], ['name', 'Name']])}
              <label className="tickbox"><input type="checkbox" checked={f.mine} onChange={(e) => filter({ mine: e.target.checked })} /> In my deck</label>
              <label className="tickbox"><input type="checkbox" checked={f.all} onChange={(e) => filter({ all: e.target.checked })} /> Show cards {hero.name} can’t use</label>
            </div>
          </div>
          <p className="dim" role="status">{ids.length} {ids.length === 1 ? 'card' : 'cards'}{!plain && <> · <button className="link" onClick={() => setFilters({ ...NO_FILTERS, sort: f.sort })}>Clear filters</button></>}</p>
          <DropZone to="pool">
            <div>
              <ul className="pool-grid" ref={grid}>
                {ids.map((id) => <PoolCard key={id} d={d} id={id} bad={shook === id} onLook={() => setLook({ id, ids })} onChange={change} onKey={onKey(id)} />)}
              </ul>
              {!ids.length && <p>Nothing matches that. <button onClick={() => setFilters(NO_FILTERS)}>Show every card</button></p>}
            </div>
          </DropZone>
        </section>

        <DropZone to="deck">
          <aside className="deck-panel" aria-label="Your deck">
            <NameField key={d.id} name={d.name} onName={(name) => update({ name })} />
            <p className="dim">{about(d)} · {hero.archetype} · {hero.elements.join(' and ')}</p>
            <div className="legality" role="status">
              <b key={n} className="pop">{n}</b><span> of {min === max ? max : `${min} to ${max}`} cards</span>
              {problems.length ? <ul>{problems.map((p) => <li key={p.text}><button className="link" onClick={() => jump(p.card)}>{p.text}</button></li>)}</ul> : <p className="fine">Ready to play.</p>}
              {!kept && <p className="warning">Your browser won’t save this deck. Use Share to keep a copy.</p>}
            </div>
            <div className="deck-acts">
              <button className="big-btn" disabled={problems.length > 0} onClick={() => go(`play/${d.id}`)}>Play it now</button>
              <button disabled={!n} onClick={() => setOpen('hand')}>Test hand</button>
              <button onClick={() => setOpen('share')}>Share</button>
              <button onClick={() => go(`decks/${addDeck(d, d.name).id}`)}>Make a copy</button>
              <button onClick={() => go('decks')}>All decks</button>
            </div>
            {KINDS.map(([kind, name]) => {
              const rows = inOrder(d, kind);
              return rows.length > 0 && (
                <section key={kind}>
                  <h3>{name} <span className="dim">{rows.reduce((a, id) => a + d.cards[id]!, 0)}</span></h3>
                  <ul className="rows">{rows.map((id) => <Row key={id} d={d} id={id} bad={problems.some((p) => p.card === id)} onLook={() => setLook({ id, ids: KINDS.flatMap(([k]) => inOrder(d, k)) })} onChange={change} />)}</ul>
                </section>
              );
            })}
            {!n && <p className="dim">Empty for now. Press + under a card, or drag it here.</p>}
            <h3>Deck shape</h3>
            <DeckShape d={d} />
          </aside>
        </DropZone>

        <div className="builder-tabs" role="group" aria-label="Show">
          <button className={tab === 'cards' ? 'on' : ''} aria-pressed={tab === 'cards'} onClick={() => setTab('cards')}>Cards</button>
          <button className={`deck-tab${tab === 'deck' ? ' on' : ''}`} aria-pressed={tab === 'deck'} onClick={() => setTab('deck')}>Deck <b key={n} className="pop">{n}</b> of {max}</button>
        </div>
      </main>
      {look && <BigCard d={d} ids={look.ids} id={look.id} onMove={(id) => setLook({ ...look, id })} onChange={change} onClose={() => setLook(null)} />}
      {open === 'hand' && <TestHand d={d} onClose={() => setOpen(null)} />}
      {open === 'share' && <Share d={d} name={d.name} say={say} onClose={() => setOpen(null)} />}
      <Toast note={note} />
    </DragLayer>
  );
}
