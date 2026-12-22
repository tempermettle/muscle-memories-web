import { createContext, memo, useContext, type CSSProperties, type ReactNode } from 'react';
import { DATA, cardData, elementOf } from '../cards/library';
import type { CardData, Element } from '../engine/types';
import { cardArt } from './art';

/** Pip fills a little deeper than the printed colour, so white letters pass AA contrast. */
const PIP: Record<Element, string> = {
  Fire: '#c0392b', Earth: '#3f7730', Air: '#2f6db5', Water: '#626c77', Void: '#1f1f1f', Plasma: '#7a4bb3',
};

export const elementColour = (e: Element): string => DATA.elements[e].colour;

export function ElementIcon({ el }: { el: Element }) {
  // The icons are our own SVG, from the card data.
  return <span className="el-icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: DATA.elements[el].icon }} />;
}

const terms = [...Object.keys(DATA.keywords), 'On hit', 'On connect', 'Chain Link', 'Tether'].sort((a, b) => b.length - a.length);
const TERM = new RegExp(`\\b(${terms.join('|')}|Guard Crush \\d)\\b|(◆)`, 'g');

/** Opens the glossary at a word. Null where words can't be tapped, such as inside a card that is a button. */
export const Glossary = createContext<((word: string) => void) | null>(null);

/** The part of a card that only counts from the wall. */
export const sprungText = (id: string): string | null => /Sprung:[^.]*\./.exec(cardData(id).text.join(' '))?.[0] ?? null;

/** Card text with its keywords in bold. With `linked`, tapping one explains it. */
export function RulesText({ text, linked = false }: { text: string; linked?: boolean }): ReactNode {
  const open = useContext(Glossary);
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(TERM)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(linked && open ? <button key={m.index} type="button" className="kw" onClick={(e) => { e.stopPropagation(); open(m[0]); }}>{m[0]}</button> : <b key={m.index}>{m[0]}</b>);
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

export function costText(c: CardData): string {
  const n = new Map<string, number>();
  for (const p of c.startupPips) n.set(elementOf(p), (n.get(elementOf(p)) ?? 0) + 1);
  const start = n.size ? `Costs ${[...n].map(([e, k]) => `${k} ${e}`).join(' and ')}` : 'Free to play';
  return c.recovery ? `${start}, Recovery ${c.recovery}` : start;
}

/** Everything on a card, for a screen reader. */
export function cardLabel(c: CardData): string {
  return [
    c.name, c.typeLine, costText(c), c.atk !== null ? `${c.atk} ATK` : '', `${c.def} DEF`, ...c.text, c.memoryAbility ?? '',
  ].filter(Boolean).map((x) => x.replace(/\.$/, '')).join('. ');
}

export const CardFace = memo(function CardFace({ id, linked = false }: { id: string; linked?: boolean }) {
  const c = cardData(id);
  const [first, ...rest] = c.typeLine.split(' ');
  const art = c.art ?? cardArt(id);
  return (
    <div className="cw">
      <div className="card" style={{ '--el': elementColour(c.element) } as CSSProperties} aria-hidden={!linked}>
        <div className="head">
          <span className="icons">{c.icons.map((e, i) => <ElementIcon key={i} el={e} />)}</span>
          <span className="name" data-part="name">{c.name}</span>
        </div>
        <div className="cost">
          {Array.from({ length: c.recovery }, (_, i) => <span key={`r${i}`} className="pip rec" data-part="recovery">R</span>)}
          {c.startupPips.map((p, i) => <span key={i} className="pip" data-part="cost" style={{ '--pip': PIP[elementOf(p)] } as CSSProperties}>{p}</span>)}
          {c.startup === 0 && <span className="pip zero">0</span>}
        </div>
        <div className="art" style={art ? { backgroundImage: `url("${art}")` } : undefined}>
          {!art && <span className="wm">{c.icons.map((e, i) => <ElementIcon key={i} el={e} />)}</span>}
        </div>
        <div className="text" data-part="text">
          {c.text.map((t) => <p key={t}><RulesText text={t} linked={linked} /></p>)}
          {c.memoryAbility && <p className="mem"><RulesText text={c.memoryAbility} linked={linked} /></p>}
        </div>
        {c.memoryAbility && <span className="live">◆</span>}
        <div className="foot">
          <span className="atk" data-part="atk">{c.atk ?? ''}</span>
          <span className="type"><span className="cls">{first} </span>{rest.join(' ')}</span>
          <span className="def" data-part="def">{c.def}</span>
        </div>
      </div>
    </div>
  );
});

export const CardBack = () => <div className="cw"><div className="back" aria-hidden="true">M</div></div>;
