import { remindAbility } from '../learn/reminders';
import type { CSSProperties, ReactNode } from 'react';
import { cardDef } from '../cards/effects';
import { cardData, heroData } from '../cards/library';
import { abilitiesOf, ownerOf, blood, explainAbility, inBloodRage, isHidden, type Bomb, type PlayerId, type Uid, type View, ledBy, lifeOf, risesLeft, type MinionSlot } from '../engine';
import { heroArt } from '../ui/art';
import { CardBack, CardFace, cardLabel, elementColour, ElementIcon } from '../ui/CardFace';
import { useDrag, type DragFrom } from './drag';

export interface Mark { selected?: boolean; pitch?: number; returns?: boolean; tag?: string; off?: boolean; glow?: boolean }
export interface Hover { (id: string | null): void }

/* ---------------------------------------------------------------- a card */

export function CardButton({ uid, id, from, mark = {}, onPick, onHover, draggable = false, label }: {
  uid: Uid; id: string; from: DragFrom; mark?: Mark; onPick: () => void; onHover?: Hover; draggable?: boolean; label?: string;
}) {
  const { lifted, props } = useDrag(draggable ? { uid, from } : null);
  const cls = ['card-btn', mark.pitch ? 'pitch' : mark.selected ? 'selected' : mark.glow ? 'glow' : '', mark.off ? 'off' : '', lifted ? 'dragging-src' : ''];
  const state = mark.pitch ? `, pitching, number ${mark.pitch}${mark.returns ? ', then back to the deck as Recovery' : ''}` : mark.selected ? ', selected' : mark.glow ? ', can be used now' : mark.off ? ", can't be used now" : '';
  return (
    <button
      type="button" className={cls.filter(Boolean).join(' ')} data-nav={from} data-uid={uid} data-card={id} aria-label={`${label ?? cardLabel(cardData(id))}${state}`}
      aria-pressed={Boolean(mark.pitch || mark.selected)} onClick={onPick} {...props}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover?.(id)} onPointerLeave={() => onHover?.(null)}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover?.(id)} onBlur={() => onHover?.(null)}
    >
      <CardFace id={id} />
      <span className="ring" />
      {mark.pitch ? <><span className="tag">{mark.returns ? 'PITCH · R' : 'PITCH'}</span><span className="order">{mark.pitch}</span></> : mark.tag && <span className="tag blue">{mark.tag}</span>}
    </button>
  );
}

/* --------------------------------------------------------------- the fans */

const slot = (i: number, n: number): CSSProperties => {
  const off = i - (n - 1) / 2;
  return { '--off': off, '--abs': Math.abs(off), '--n': n, '--z': i + 1 } as CSSProperties;
};

export function Hand({ v, me, name, marks, onPick, onHover, draggable }: {
  /** Whose hand it is, when it isn't yours. */
  name?: string;
  v: View; me: PlayerId; marks: Map<Uid, Mark>; onPick: (u: Uid) => void; onHover: Hover; draggable: (u: Uid) => boolean;
}) {
  const hand = v.players[me].hand;
  return (
    <ul className="fan dz-fan" aria-label={`${name ? `${name}'s` : 'Your'} hand, ${hand.length} cards`}>
      {hand.map((u, i) => {
        const m = marks.get(u) ?? {};
        return (
          <li key={u} className={`fan-slot${m.pitch || m.selected ? ' raised' : m.glow ? ' lift' : ''}`} style={slot(i, hand.length)}>
            <CardButton uid={u} id={v.cards[u]!.id} from="hand" mark={m} onPick={() => onPick(u)} onHover={onHover} draggable={draggable(u)} />
          </li>
        );
      })}
      {!hand.length && <li className="fan-empty">{name ? 'No cards in hand' : 'Your hand is empty. You draw back up at the end of your turn.'}</li>}
    </ul>
  );
}

/** Their hand face up, when you're watching. */
export function OpenHand({ v, p, name, onPick, onHover }: { v: View; p: PlayerId; name: string; onPick: (id: string) => void; onHover: Hover }) {
  const hand = v.players[p].hand;
  return (
    <ul className="fan fan-top open" aria-label={`${name}'s hand, ${hand.length} cards`}>
      {hand.map((u, i) => <li key={u} className="fan-slot" style={slot(i, hand.length)}><CardButton uid={u} id={v.cards[u]!.id} from="hand" onPick={() => onPick(v.cards[u]!.id)} onHover={onHover} /></li>)}
      {!hand.length && <li className="fan-empty">No cards in hand</li>}
    </ul>
  );
}

export function FoeHand({ n, name }: { n: number; name: string }) {
  return (
    <ul className="fan fan-top" aria-label={`${name}'s hand, ${n} cards`}>
      {Array.from({ length: n }, (_, i) => <li key={i} className="fan-slot" style={slot(i, n)}><CardBack /></li>)}
      {!n && <li className="fan-empty">No cards in hand</li>}
    </ul>
  );
}

/* ------------------------------------------------------------- portraits */

export interface Hit { id: number; to: PlayerId; n: number }
/** How often a fighter has been hurt, and whether a Grab did it last. */
export interface Hurt { n: number; grab: boolean }

export function Portrait({ v, p, pilot, toAct, hits, hurt, onHero }: {
  v: View; p: PlayerId; pilot?: string; toAct: boolean; hits: Hit[]; hurt: Hurt; onHero: () => void;
}) {
  const P = v.players[p];
  const hero = heroData(P.hero);
  const max = hero[v.format].mettle;
  const active = v.active === p && !v.result;
  const b = blood(v, p);
  const waiting = P.turn.next;
  const { tether: hooked, magnet: pulled } = v.players[p === 0 ? 1 : 0];
  return (
    <div className={`portrait${active ? ' is-active' : ''}${toAct ? ' to-act' : ''}`}>
      <div key={hurt.n} className={`portrait-face${hurt.n ? (hurt.grab ? ' grabbed' : ' hurt') : ''}${pulled ? ' pulled' : ''}`} style={{ '--hp': Math.max(0, Math.min(1, P.mettle / max)) } as CSSProperties} role="img" aria-label={`${hero.name}: ${Math.max(0, P.mettle)} of ${max} Mettle`}>
        <span className="turn-ring" /><span className="hurt-ring" />
        <span key={P.mettle} className="portrait-hp">{Math.max(0, P.mettle)}</span>
        <span className="portrait-hp-label">METTLE</span>
        <img className="crest" src={heroArt(P.hero)} alt="" />
        {hooked && <span className="tether bow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 10.4C7.6 7 4.2 5 3 5.9s-1.2 8 0 8.9 4.6-1 7-3.4M14 10.4c2.4-3.4 5.8-5.4 7-4.5s1.2 8 0 8.9-4.6-1-7-3.4M10.6 13.3 6.6 21M13.4 13.3l4 7.7" /><rect className="knot" x="10" y="8.7" width="4" height="4.4" rx="1.3" /></svg></span>}
        {pulled && <span className="tether magnet" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 14.5V11a6 6 0 0 1 12 0v3.5M6 17.5V21M18 17.5V21" /></svg></span>}
        {hits.map((h, i) => <span key={h.id} className="floater" style={{ '--i': i } as CSSProperties}>−{h.n}</span>)}
      </div>
      <div className="portrait-meta">
        <span className="portrait-name">
          <button className="link" onClick={onHero} style={{ color: 'inherit', fontWeight: 600 }}>{hero.name}</button>
          {pilot && <span className="pill">{pilot}</span>}
          {hero.elements.map((e) => <span key={e} title={e} className="hero-el"><ElementIcon el={e} /></span>)}
        </span>
        <span className={`stand${P.stood ? ' up' : ''}`}><i aria-hidden="true" />{P.stood ? 'Stood' : 'Rested'}</span>
        <span className="counters">
          {P.hero === 'drew-blood' && !v.gearOff[p] && (
            <span className="pill blood" title="Blood: cards in Memory. Attacks with Recovery get +1 at 2, +2 at 3, +4 at 4 or more.">
              Blood {b}{[1, 2, 3, 4].map((k) => <i key={k} className={b >= k ? 'on' : ''} />)}
            </span>
          )}
          {inBloodRage(v, p) && <span className="pill rage">Blood Rage</span>}
          {P.hero === 'arielle-salt' && !v.gearOff[p] && <span key={String(P.blade)} className="pill">{P.blade ? '⚔ Blades +1' : 'No blades'}</span>}
          {hooked && <span className="pill hooked" title="Chain Links cost 1 less for both fighters while this lasts.">Tethered</span>}
          {pulled && <span className="pill hooked" title="The next Grab on this fighter hits much harder. A hit on the other fighter shakes the magnet off.">Magnetized</span>}
          {P.turn.grab.more > 0 && <span className="pill">Next Grab +{P.turn.grab.more}</span>}
          {P.turn.grab.less > 0 && <span className="pill">Next Grab costs {P.turn.grab.less} less</span>}
          {P.turn.freeRise && <span className="pill">Rise is free</span>}
          {P.hero === 'brie-auche' && risesLeft(v, p) > 1 && <span className="pill">{risesLeft(v, p)} Rises left</span>}
          {P.turn.galeForce && <span className="pill">Free Anchor</span>}
          {waiting.atk > 0 && <span className="pill">Next attack +{waiting.atk}</span>}
          {waiting.less > 0 && <span className="pill">Next attack costs {waiting.less} less</span>}
          {waiting.guardCrush > 0 && <span className="pill">Next attack: Guard Crush {waiting.guardCrush}</span>}
          {waiting.undertow && <span className="pill">Next attack: Undertow</span>}
          {P.nextTurnAtk > 0 && <span className="pill">Next turn: +{P.nextTurnAtk}</span>}
          {P.turn.chainLess > 0 && <span className="pill">Chain Link costs {P.turn.chainLess} less</span>}
        </span>
      </div>
    </div>
  );
}

export function Piles({ v, p, name, onGrave }: { v: View; p: PlayerId; name: string; onGrave: () => void }) {
  const P = v.players[p];
  return (
    <div className="piles">
      <div className="pile deck" role="img" aria-label={`${name} deck, ${P.deck.length} cards`}><span className="pile-n">{P.deck.length}</span><span className="pile-label">Deck</span></div>
      <button className="pile" onClick={onGrave} aria-label={`${name} graveyard, ${P.grave.length} cards. Open it`}><span className="pile-n">{P.grave.length}</span><span className="pile-label">Grave</span></button>
    </div>
  );
}

export function Abilities({ v, me, armed, onPick }: { v: View; me: PlayerId; armed: string | null; onPick: (id: string) => void }) {
  return (
    <div className="abilities" role="group" aria-label="Hero abilities">
      {abilitiesOf(v, me).map((a) => {
        const why = explainAbility(v, me, a.id);
        const vent = a.vent(v, me);
        const price = [a.pitch ? 'pitch 1' : '', a.memory(v, me) ? `${a.memory(v, me)} Memory` : '', vent.min ? (a.id === 'case-swap' ? `Swap ${vent.min}` : `Vent ${vent.min}`) : '', a.id === 'shadowstep' ? 'deck top' : '', a.how === 'action' ? 'Action' : a.how === 'attack' ? 'Attack' : a.how === 'reaction' ? 'Reaction' : a.how === 'end' ? 'End step' : ''].filter(Boolean).join(', ') || 'free';
        return (
          <button key={a.id} className={`ability${a.isSuper ? ' super' : ''}${armed === a.id ? ' armed' : ''}`} aria-disabled={why !== null} title={why ? `Why not: ${why.text}` : undefined} onClick={() => onPick(a.id)}>
            <span className="ability-top"><b>{a.name}</b><span className="price">{price}</span></span>
            <span className="reminder">{remindAbility(a.id, v.format)}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------- wall and Memory */

export function Tile({ v, uid, from, faceUp, guard = false, mark = {}, onPick, onHover, can, draggable = false, minion }: {
  v: View; uid: Uid; from: 'wall' | 'memory'; faceUp: boolean; guard?: boolean; minion?: MinionSlot; mark?: Mark; onPick?: () => void; onHover?: Hover; can?: boolean; draggable?: boolean;
}) {
  const { lifted, props } = useDrag(draggable ? { uid, from } : null);
  if (isHidden(uid)) return <div className="tile down" role="img" aria-label="A face-down card" />;
  const c = cardData(v.cards[uid]!.id);
  return (
    <button
      type="button" className={`tile${mark.selected ? ' paying' : can ? ' can' : ''}${lifted ? ' dragging-src' : ''}${minion ? ` minion${minion.stood ? '' : ' rested'}` : ''}`} data-nav={from} data-uid={uid} data-card={c.id}
      style={{ '--el': elementColour(c.element) } as CSSProperties} aria-label={`${cardLabel(c)}${minion ? `. In play, ${minion.stood ? 'stood' : 'rested'}, ${lifeOf(v, minion)} life left` : ''}${guard ? ', can block once from the wall' : ''}${can ? ', can be used now' : ''}`} aria-pressed={Boolean(mark.selected)}
      onClick={onPick} {...props}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover?.(c.id)} onPointerLeave={() => onHover?.(null)}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover?.(c.id)} onBlur={() => onHover?.(null)}
    >
      <span className="tile-top"><ElementIcon el={c.element} />{c.memoryAbility && from === 'memory' && <span className="live">◆{cardDef(c.id).memory?.timing === 'static' && <small>on</small>}</span>}{minion && <span className="mn-nums"><b className="mn-atk">{(c.atk ?? 0) + ledBy(v, ownerOf(v, uid), uid).reduce((n, x) => n + x.n, 0)}</b><b className="mn-life">{lifeOf(v, minion)}</b></span>}{from === 'wall' && faceUp && !minion && <span style={{ fontSize: 9 }}>{guard ? 'can block' : 'face up'}</span>}</span>
      <span className="tile-name">{c.name}</span>
      {minion && <span className="crumbs" aria-hidden="true">{Array.from({ length: minion.crumbs }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}{!minion.stood && <em>rested</em>}</span>}
      {(mark.tag || can) && <span className="tile-tag">{mark.tag ?? (minion ? 'ATTACK' : 'USE')}</span>}
    </button>
  );
}

/** A live bomb, stuck on top of a wall. One dot for each fuse counter it came with. */
export function BombTile({ v, bomb, me, onPick, onHover }: { v: View; bomb: Bomb; me: PlayerId; onPick: () => void; onHover: Hover }) {
  const c = cardData(v.cards[bomb.uid]!.id);
  const dots = Math.max(c.fuse ?? 1, bomb.fuse);
  const mine = ownerOf(v, bomb.uid) === me;
  const left = `${bomb.fuse} fuse counter${bomb.fuse === 1 ? '' : 's'} left`;
  return (
    <button type="button" className={`bomb ${mine ? 'mine' : 'theirs'}${bomb.fuse <= 1 ? ' soon' : ''}`} data-card={c.id} data-bomb={bomb.uid} style={{ '--el': elementColour(c.element) } as CSSProperties}
      aria-label={`Live bomb: ${cardLabel(c)}. ${left}. Stuck to ${bomb.wall === me ? 'your' : 'their'} wall`} title={left} onClick={onPick}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(c.id)} onPointerLeave={() => onHover(null)}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onHover(c.id)} onBlur={() => onHover(null)}>
      <span className="fuse" aria-hidden="true">{Array.from({ length: dots }, (_, i) => <i key={i} className={i < bomb.fuse ? 'lit' : 'out'} />)}</span>
      <span className="tile-name">{c.name}</span>
      <span className="bomb-atk" aria-hidden="true">{c.atk}</span>
    </button>
  );
}

export function Zone({ title, count, note, onOpen, children }: { title: string; count: ReactNode; note: string; onOpen?: () => void; children: ReactNode }) {
  const head = <><b>{count}</b>{title}<em>{note}</em></>;
  return (
    <div className="zone" data-zone={title}>
      {onOpen ? <button className="zone-head" onClick={onOpen} aria-label={`Open ${title}`}>{head}</button> : <div className="zone-head">{head}</div>}
      <div className="tiles">{children}</div>
    </div>
  );
}
