import type { ReactNode } from 'react';
import { cardData } from '../cards/library';
import {
  abilityDef, atkParts, blockLimit, currentAtk, currentDef, defParts, grabParts, grabSize, isGrab, withBlockers, type GameEvent, type PlayerId, type StackItem, type Uid, type View, lifeOf, minionAt } from '../engine';
import { CardFace, RulesText, sprungText } from '../ui/CardFace';
import { DropZone } from './drag';
import type { Teller } from './describe';

const parts = (ps: { src: string; n: number }[], t: Teller) => ps.map((p) => `${t.src(p.src)} ${p.n}`).join(' + ');

function Face({ item }: { item: Pick<StackItem, 'src' | 'uid' | 'from'> }): ReactNode {
  if (item.uid || item.from === 'minion') return <CardFace id={item.src} />;
  const a = abilityDef(item.src);
  return (
    <div className="cw"><div className="back" style={{ font: 'italic 400 20px/1.1 var(--serif)', color: '#f4f1ea', textAlign: 'center', padding: 8 }}>{a.name}</div></div>
  );
}

/** The last thing the exchange decided, this turn or the one before: hit, blocked, fully blocked or countered. */
function lastResult(events: GameEvent[], t: Teller): { cls: string; badge: string; text: string; key: number; before: boolean } | null {
  let before = false; // It was last turn. It stays up until something else happens, so a new turn doesn't wipe it.

  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.e === 'turnStart') { if (before) return null; before = true; }
    if (e.e === 'counter') return { cls: 'countered', badge: 'Countered', text: `${t.src(e.by)} stops ${t.src(e.target.src)}`, key: i, before };
    if (e.e === 'grab') return { cls: 'hit', badge: 'Grabbed', text: `${t.src(e.src)}: ${e.n} damage`, key: i, before };
    if (e.e === 'resolve' && e.item.kind === 'attack') {
      const badge = { hit: 'Hit', blocked: 'Blocked', full: 'Fully blocked', done: '', gone: 'Missed' }[e.outcome];
      const text = e.outcome === 'gone' ? `${t.src(e.item.src)}: its target has left` : e.at ? `${t.src(e.item.src)}: ${e.damage} on ${t.card(e.at)}` : e.outcome === 'full' ? `${t.src(e.item.src)}: ${e.atk} ATK against ${e.def} DEF` : `${t.src(e.item.src)}: ${e.damage} damage${e.def ? ` gets through ${e.def} DEF` : ''}`;
      return { cls: e.outcome, badge, text, key: i, before };
    }
  }
  return null;
}

/** What an attack on a minion would do right now. */
function aimed(v: View, at: Uid, n: number): string {
  const m = minionAt(v, at);
  if (!m) return 'Its target has left';
  const life = lifeOf(v, m);
  return n >= life ? 'Destroys it now' : `Leaves it ${life - n} life now`;
}

/** A Grab has no DEF to beat, so it shows one number. */
function GrabMath({ v, item, t }: { v: View; item: StackItem; t: Teller }) {
  const ps = grabParts(v, item.p, grabSize(item.src, item.uid !== null), item.more ?? 0);
  const n = ps.reduce((x, y) => x + y.n, 0);
  return (
    <>
      <div className="xc-nums" aria-label={`Grab for ${n}`}><span className="xc-atk">{n}</span></div>
      <div className="xc-labels"><span>{parts(ps, t)}</span></div>
      <div className="xc-flags"><span className="pill warn">Only a Reaction stops it</span></div>
    </>
  );
}

export function Exchange({ v, me, t, events, blocking, planned, idle }: {
  /** What to say while nothing is happening, instead of a hint for you. */
  idle?: string;
  v: View; me: PlayerId; t: Teller; events: GameEvent[]; blocking: Uid[]; planned: string | null;
}) {
  const c = v.combat;
  const stack = [...v.stack].reverse();
  if (c || stack.length) {
    const main = v.stack.find((i) => i.kind !== 'reaction') ?? v.stack[0] ?? v.resolving;
    if (!main) return <div className="exchange" />;
    // Some attacks grow with the number of cards you block with, so count the ones you've picked.
    const now = blocking.length ? withBlockers(v, blocking) : v;
    const atk = currentAtk(now);
    const extra = blocking.reduce((n, u) => n + cardData(v.cards[u]!.id).def, 0);
    const def = currentDef(v) + extra;
    const through = Math.max(0, atk - def);
    const limit = c ? blockLimit(v) : Infinity;
    return (
      <DropZone to="stage">
        <div className="exchange">
          <div key={main.id} className={`xc-card enter${main.as === 'bomb' && main.kind === 'attack' ? ' boom' : main.from === 'wall' ? ` from-wall ${main.p === me ? 'mine' : 'theirs'}` : ''}`}><Face item={main} /></div>
          <div className="xc-math">
            <span className="eyebrow">{c?.isBomb ? `${t.whose(c.attacker)[0]!.toUpperCase()}${t.whose(c.attacker).slice(1)} bomb goes off` : c?.minion ? `${t.whose(c.attacker)[0]!.toUpperCase()}${t.whose(c.attacker).slice(1)} minion attacks` : c ? t.does(c.attacker, 'attack') : t.does(main.p, 'play')} {main.from === 'wall' && '· from the wall'}{c?.at && ` · at ${t.card(c.at)}`}</span>
            {c ? (
              <>
                <div className="xc-nums" aria-label={`${atk} ATK against ${def} DEF`}>
                  <span className="xc-atk">{atk}</span><span className="xc-vs">vs</span><span className="xc-def">{def}</span>
                </div>
                <div className="xc-labels"><span>ATK: {parts(atkParts(now), t)}</span>{def > 0 && <span>DEF: {[parts(defParts(v), t), extra ? `chosen ${extra}` : ''].filter(Boolean).join(' + ')}</span>}</div>
                <div className="xc-flags">
                  {c.at && <span className="pill warn">Can't be blocked</span>}
                  {limit !== Infinity && !c.at && <span className="pill warn">Guard Crush: {limit === 1 ? '1 card' : `${limit} cards`} can block</span>}
                  <span className="pill">{c.at ? aimed(v, c.at, through) : through ? `Hits for ${through} now` : 'Fully blocked now'}</span>
                </div>
              </>
            ) : <><div className="ab-title">{t.src(main.src)}</div>{isGrab(main) && <GrabMath v={v} item={main} t={t} />}</>}
            {main.from === 'wall' && main.uid && sprungText(main.src) && <div key={main.id} className="sprung-line"><RulesText text={sprungText(main.src)!} /></div>}
            {c && c.blockers.length > 0 && <div className="xc-blockers">Blocking: {c.blockers.map((b) => cardData(v.cards[b.uid]!.id).name).join(', ')}</div>}
            {stack.length > 1 && (
              <ol className="stack-list" aria-label="The stack, next to resolve first">
                {stack.map((i) => <li key={i.id} className={i.p === me ? 'mine' : ''}>{t.src(i.src)} <span className="dim">{t.who(i.p)}</span></li>)}
              </ol>
            )}
          </div>
        </div>
      </DropZone>
    );
  }
  const last = lastResult(events, t);
  const hint = idle ?? (v.active !== me ? 'Waiting for their move.' : v.phase === 'main' ? 'Tap a card to play it, or drag it here.' : 'Your turn is ending.');
  return (
    <DropZone to="stage">
      <div className={`exchange${last && !planned ? ' last' : ''}`}>
        {planned ? <div className="xc-card"><CardFace id={planned} /></div>
          : last ? <><div key={last.key} className={`badge ${last.cls}`}>{last.badge}</div><div key={`t${last.key}`}>{last.before ? 'Last turn. ' : ''}{last.text}</div>{last.before && <span className="dim">{hint}</span>}</>
            : <span className="dim">{hint}</span>}
      </div>
    </DropZone>
  );
}

const STEPS = ['Declare', 'Block', 'Respond', 'Resolve', 'Follow up'];

export function Tracker({ v, me, t }: { v: View; me: PlayerId; t: Teller }) {
  const k = v.decision?.kind;
  const T = v.players[v.active].turn;
  const step = v.combat ? (k === 'block' ? 1 : k === 'respond' ? 2 : v.resolving ? 3 : 0) : k === 'main' && T.chainReady ? 4 : -1;
  return (
    <>
      <div key={v.turn} className={`turn-chip${v.active === me ? ' me' : ''}`}><span className="turn-dot" aria-hidden="true" />Turn {v.turn} · {t.who(v.active)}</div>
      <ol className="phases" aria-label="Phase">
        {(['start', 'main', 'end'] as const).map((p) => <li key={p} className={v.phase === p ? 'now' : ''} aria-current={v.phase === p ? 'step' : undefined}>{p}</li>)}
      </ol>
      {/* Kept in place between fights, so the table doesn't shift when one starts. */}
        <ol className={`combat-steps${step < 0 ? ' idle' : ''}`} aria-label="Combat step" aria-hidden={step < 0}>
          {STEPS.map((s, i) => <li key={s} className={i === step ? 'now' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>{s}</li>)}
        </ol>
    </>
  );
}
