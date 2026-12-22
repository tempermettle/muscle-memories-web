import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cardDef } from '../cards/effects';
import { cardData, heroData } from '../cards/library';
import { lifeOf, minionAt, type ChoiceKey, type Decision, type Uid, type View } from '../engine';
import { heroArt } from '../ui/art';
import { cardLabel, CardFace, RulesText } from '../ui/CardFace';

import { plain } from '../learn/glossary';
import { heroRules } from '../learn/reminders';
import type { Hover } from './pieces';
import type { Teller } from './describe';

export function Sheet({ title, onClose, children, foot }: { title: string; onClose?: () => void; children: ReactNode; foot?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus?.();
  }, []);
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <h2>{title}</h2>
        {children}
        <div className="sheet-foot">{foot}{onClose && <button onClick={onClose}>Close</button>}</div>
      </div>
    </div>
  );
}

const PROMPTS: Record<ChoiceKey, (n: string) => string> = {
  adapt: () => 'Pick one.',
  either: () => 'Pick one.',
  swapHand: (n) => `Swap: pick ${n} from your hand to trade for the same number from your Memory.`,
  swapMemory: (n) => `Now pick ${n} from your Memory to take into your hand.`,
  burn: () => 'Burn: you may destroy a card in your Memory for the bonus.',
  plant: () => 'Plant: you may move a bomb from your wall to theirs.',
  passBack: () => 'Your attack hit, so you may send a bomb stuck in your wall back to theirs. It will go off on them instead.',
  tickOne: () => 'Pick a bomb to take a fuse counter from.',
  throwBombs: (n) => `Pick ${n} to throw. Bombs stick to their wall, and you pay nothing.`,
  bombOrder: () => 'More than one bomb is going off. Pick the next one.',
  lookHand: () => 'These are the cards in their hand.',
  prep: (n) => `Prep: you may put ${n} from your hand into your graveyard. A minion there is ready to Rise.`,
  rise: () => 'Pick a minion to bring back. It stands up in your wall and attacks at once.',
  aim: () => 'Who does it attack?',
  benchMinion: () => 'Pick a minion from your hand. It goes into your wall, rested.',
  sortGrave: (n) => `These are your top cards. Put ${n} into your graveyard. The rest go back on top.`,
  sortOrder: () => 'Pick the card that goes on top.',
  salvage: () => 'Pick a minion to take back into your hand.',
  offer: () => 'Pick one of your minions to give up. The attack gets weaker by the DEF printed on it.',
  yeast: () => "Yeast: pick a minion that doesn't take a crumb this turn.",
  recall: (n) => `Recall: pick ${n} from your Memory to take back into your hand.`,
  arc: () => 'Pick what to counter.',
  magnetize: () => 'You may put a Memory card under your deck to magnetize them. It deals damage and makes your next Grab much bigger. They can counter it with a Reaction.',
  place: (n) => `Place: pick ${n} from your hand. Attacks go face up into your wall, ready to play from there.`,
  reload: (n) => `Reload: take ${n} from your wall into your hand. Then you may set the same number.`,
  rewrite: (n) => `Pick ${n} to put face up into your wall. You draw that many.`,
  howMany: () => 'How many cards from the top of your deck go face up into your wall?',
  loop: () => 'Where do the cards you paid as Recovery go?',
  null: () => "Pick a card in their Memory to destroy.",
  handToWall: (n) => `Pick ${n} to put face down into your wall.`,
  handToMemory: (n) => `Pick ${n} to put into your Memory.`,
  lookTop: () => 'This is the top card of your deck.',
  graveToDeck: (n) => `Pick ${n} from your graveyard. They go under your deck.`,
  blockerBonus: () => 'Pick the blocking card that gets the bonus.',
  keepBlockers: (n) => `Guard Crush: pick ${n} to keep blocking. The rest come back to your hand.`,
  keepOneMemory: () => 'Pick the one Memory card to keep. The rest go under your deck.',
  memoryToDeck: (n) => `Blood Rage: pick ${n} to put under your deck and calm down.`,
};

export function ChoiceSheet({ v, d, t, onDone, onHover }: {
  v: View; d: Extract<Decision, { kind: 'choose' }>; t: Teller; onDone: (picks: string[]) => void; onHover: Hover;
}) {
  const [picks, setPicks] = useState<string[]>([]);
  const [peek, setPeek] = useState(false);
  const count = d.min === d.max ? `${d.min} card${d.min === 1 ? '' : 's'}` : `up to ${d.max} card${d.max === 1 ? '' : 's'}`;
  const title = t.src(d.src);
  if (peek) return <button className="big-btn" style={{ position: 'fixed', right: 18, bottom: 18, zIndex: 66 }} onClick={() => setPeek(false)}>Back to {title}</button>;
  const table = <button onClick={() => { onHover(null); setPeek(true); }}>Look at the table</button>;
  if (d.key === 'adapt' || d.key === 'either') {
    const options = d.key === 'either' ? d.either! : cardDef(d.src).adapt!;
    return (
      <Sheet title={title} foot={table}>
        <p>{PROMPTS.adapt('')}</p>
        <div className="sheet-options">
          {options.map((o, i) => <button key={i} onClick={() => onDone([String(i)])}>{o.label}</button>)}
        </div>
      </Sheet>
    );
  }
  if (d.key === 'arc') {
    return (
      <Sheet title={title} foot={table}>
        <p>{PROMPTS.arc('')}</p>
        <div className="sheet-options">
          {d.options.map((o) => <button key={o} onClick={() => onDone([o])}>{t.src(v.stack.find((i) => String(i.id) === o)!.src)}</button>)}
        </div>
      </Sheet>
    );
  }
  if (d.key === 'howMany' || d.key === 'loop') {
    const said = (o: string) => (d.key === 'howMany' ? `${o} card${o === '1' ? '' : 's'}` : o === 'top' ? 'On top of your deck' : 'Under your deck');
    return (
      <Sheet title={title} foot={table}>
        <p>{PROMPTS[d.key]('')}{d.key === 'loop' && ` You paid ${(d.held ?? []).map((u) => t.card(u)).join(' and ')}.`}</p>
        <div className="sheet-options">{d.options.map((o) => <button key={o} onClick={() => onDone([o])}>{said(o)}</button>)}</div>
      </Sheet>
    );
  }
  if (d.key === 'aim') {
    const life = (u: Uid) => lifeOf(v, minionAt(v, u)!);
    return (
      <Sheet title={title} foot={table}>
        <p>{PROMPTS.aim('')}</p>
        <div className="sheet-options">
          {d.options.map((o) => <button key={o} onClick={() => onDone([o])}>{o === 'fighter' ? heroData(v.players[d.p === 0 ? 1 : 0].hero).name : `${t.card(o)}, a minion with ${life(o)} life left`}</button>)}
        </div>
      </Sheet>
    );
  }
  const tap = (u: Uid) => setPicks((p) => (p.includes(u) ? p.filter((x) => x !== u) : [...p, u].slice(-d.max)));
  const look = d.key === 'lookTop';
  const seen = d.max === 0; // Only being shown the cards.
  const where = (u: Uid): string | null => {
    const b = v.bombs.find((x) => x.uid === u);
    if (b) return `In ${b.wall === d.p ? 'your' : 'their'} wall, fuse ${b.fuse}`;
    return cardData(v.cards[u]!.id).kind !== 'bomb' ? null : v.players[d.p].wall.some((w) => w.uid === u) ? 'Armed in your wall' : 'In your hand';
  };
  return (
    <Sheet title={title} foot={<>
      {table}
      {look ? <><button onClick={() => onDone([...d.options])}>Put it on the bottom</button><button className="big-btn" onClick={() => onDone([])}>Keep it on top</button></> : seen ? <button className="big-btn" onClick={() => onDone([])}>Done</button> : <>
        <span className="dim">{picks.length} of {d.max} picked</span>
        <button className="big-btn" disabled={picks.length < d.min} onClick={() => onDone(picks)}>{picks.length ? 'Done' : d.min ? 'Pick a card' : d.key === 'magnetize' ? 'Not now' : 'Pick none'}</button>
      </>}
    </>}>
      <p>{PROMPTS[d.key](count)}</p>
      <div className="sheet-cards">
        {d.options.map((u) => {
          const c = cardData(v.cards[u]!.id);
          const n = picks.indexOf(u) + 1;
          return (
            <button key={u} type="button" className={`card-btn${n ? ' pitch' : ''}`} data-card={c.id} aria-pressed={n > 0} aria-label={cardLabel(c)} disabled={look || seen} onClick={() => tap(u)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(c.id)} onPointerLeave={() => onHover(null)}>
              <CardFace id={c.id} /><span className="ring" />{n > 0 && d.max > 1 && <span className="order">{n}</span>}
              {where(u) && <small className="where">{where(u)}</small>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

export function Browse({ title, ids, onClose, onHover }: { title: string; ids: string[]; onClose: () => void; onHover: Hover }) {
  return (
    <Sheet title={title} onClose={() => { onHover(null); onClose(); }}>
      <p className="dim">{ids.length ? `${ids.length} cards. Everyone can see these.` : 'Empty.'}</p>
      <div className="sheet-cards" style={{ '--card-w': 'min(210px, 42vw)' } as React.CSSProperties}>{ids.map((id, i) => <CardFace key={i} id={id} linked />)}</div>
    </Sheet>
  );
}

/** Hero rules, with their pips written out and a reminder under each. */
export function HeroSheet({ v, id, onClose }: { v: View; id: string; onClose: () => void }) {
  const h = heroData(id);
  return (
    <Sheet title={h.name} onClose={onClose}>
      <img className="crest" src={heroArt(id)} alt="" />
      <p className="dim">{h.archetype} · {h.elements.join(' and ')} · {h[v.format].mettle} Mettle · {h[v.format].grasp} cards in hand · wall of {h[v.format].wall}</p>
      {heroRules(id, v.format).map(({ rule, reminders }) => (
        <div key={rule} className="hero-rule">
          <p><RulesText text={plain(rule)} linked /></p>
          {reminders.map((r) => <p key={r} className="reminder">{r}</p>)}
        </div>
      ))}
      <p><b>The plan.</b> {h.plan}</p>
    </Sheet>
  );
}
