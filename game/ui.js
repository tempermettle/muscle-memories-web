// The page: draws whatever the match says and turns taps and drags into moves.
import { CARDS as C, HEROES, ELEMENTS, CLASSES, KINDS } from './cards.js';
import { card, free, isWallCard, minions, minAtk, range, rage, wallCount, quote, autopay, checkPay, linkCost, tally, targets, live, deckProblems, drBlock, notFor, missing, power, MEMORY, POWERS, METTLE, DECK, COPIES } from './engine.js';
import { DECKS, starter } from './decks.js';
import { RIVALS, worth } from './bot.js';
import { Match, VERSION } from './match.js';
import { pair, practice, findTable, newCode, cleanCode } from './pipes.js';
import { secret } from './rand.js';
import { LEVELS, explain } from './rules.js';
import { LESSONS, Lesson, TIPS } from './lessons.js';
import { frameOf, costs } from './look.js';
import { S as SY } from './sym.js';
import { person, colour, nameOf, hand as handPic, PLACES, THINGS } from './cast.js';
import { SCENES, HANDS, WOKE, frame } from './story.js';
import { motion, before, after, shake } from './motion.js';
import { play, setSound } from './sound.js';
import { aim } from './aim.js';
import { finale } from './finale.js';
import { recorder } from './record.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SITE = 'site' in document.documentElement.dataset, KEYS = SITE ? 'mmo.' : 'mm.';      // the open web version shares its address with the older app, so it saves under its own name
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(KEYS + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem(KEYS + k) : localStorage.setItem(KEYS + k, JSON.stringify(v)); } catch { /* private window: it just won't be remembered */ } } };
const games = recorder({ store, facts: () => ({ foe: st.kind === 'bot' ? st.foe : undefined, touch: touch(), wide: innerWidth >= 700 }) });      // recording games. Switched off: see record.js
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`, and = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)), first = (h) => HEROES[h].n.split(' ')[0];
const small = () => innerWidth < 700, touch = () => matchMedia('(hover: none)').matches;

const st = { view: 'home', name: store.get('name', ''), deckId: store.get('deck', 'drew'), mine: store.get('decks', []), who: store.get('who', 'timmy'), rdeck: 'any', match: null, bot: null, code: '', key: '', kind: '', u: {}, un: -1, note: '', status: '', table: undefined, busy: '', edit: null, filter: 'All', level: 'fundamental', over: false, call: null, marks: [], hush: null, rx: [], rxAt: null };
const STARTERS = DECKS.map((d) => ({ id: d.hero, name: HEROES[d.hero].n, deck: { hero: d.hero, cards: d.cards } })), decks = () => [...STARTERS, ...st.mine], deckNow = () => decks().find((d) => d.id === st.deckId) || STARTERS[1];

// ---------- drawing the pieces
const NAMES = Object.keys(C), HK = Object.keys(HEROES), COL = { F: '#c8402f', E: '#4d8a3a', A: '#7d8792', W: '#2f6db5', V: '#1f1f1f', P: '#7a4bb3' };
const pic = (n) => `url(art/${NAMES.indexOf(n)}.webp)`, art = (n) => `<i class="art" style="background-image:${pic(n)}" aria-hidden="true"></i>`;
const crest = (h, cls = '') => `<i class="crest ${cls}" style="background-position:${HK.indexOf(h) / 6 * 100}% 0" aria-hidden="true"></i>`;
const img = (k, s, alt) => `<img class="el" src="${SY[k]}" width="${s}" height="${s}" alt="${alt}">`;
const el = (e, s = 18) => {
  if (e.length > 1) return `<span class="or">${el(e[0], s)}${el(e[1], s)}</span>`;
  return img(e, s, ELEMENTS[e]);
};
const stamp = (k, s, alt, z) => `<svg class="${k === 's' ? 'sh' : 'el'}" width="${s}" height="${s}" viewBox="0 0 24 24" role="img" aria-label="${alt}"><image href="${SY[k]}" width="24" height="24"/>${z}</svg>`;
const num = (n, s = 18) => stamp('n', s, n ? `Any ${n === 1 ? 'card' : n + ' cards'}` : 'Free', `<text x="12" y="17.4" font-size="15" font-weight="800" text-anchor="middle" fill="#221d15">${n}</text>`);
const cost = (pips, s) => { const any = pips.filter((e) => e === '*').length; return pips.filter((e) => e !== '*').map((e) => el(e, s)).join('') + (any ? num(any, s) : ''); };   // symbols first, then a number any cards can pay
const rec = (s = 16, x) => img(x ? 'x' : 'r', s, 'Recovery');
const shield = (n, s = 26) => stamp('s', s, `Blocks ${n}`, `<text x="12" y="16.4" font-size="13" font-weight="800" text-anchor="middle" fill="#fff" stroke="#0d2140" stroke-width="2" paint-order="stroke">${n}</text>`);
const skin = (n) => { const e = C[n].e; return `--e:${COL[e[0]]};--e2:${COL[e.at(-1)]}`; };
const typeOf = (c) => KINDS[c.k] + (c.c === 'G' ? '' : ', ' + CLASSES[c.c]);
const KEY = /\b(Guard Crush \d|Multi-hit \d|Grab [\dX]|Tatami \d|Reel \d|Swap \d|Bank \d|Place \d|Reload \d|Prep \d|Recall \d|Flinch \d|Step In \d|Undertow|Follow-up|Burn|Tethered|Tether|Skim|Opening|Adapt|Null|Perfect Guard|On connect|On hit|On block|Sprung|Barren|Arc|Momentum|Rise|Flowing|Claw)\b/g;
const line = (t) => esc(t).replace(KEY, '<b>$1</b>');
function text(n) {
  const [a, b] = C[n].t.split('// '), para = (t) => t.split('¶').map((p) => { const l = p.trim().split('•'); return `<p>${line(l[0].trim())}</p>${l.slice(1).map((x) => `<p class="li">${line(x.trim())}</p>`).join('')}`; }).join('');
  const k = C[n].k, d = k === 'b' ? `<p>Fuse ${n === 'Powder Keg' ? 2 : 1}. Attacks when it runs out.</p>` : '';
  return (a.trim() ? para(a) : '') + d + (b ? `<div class="ma">${para(b.replace('◆ ', '◆ From Memory. '))}</div>` : '') || '<p class="dim">It hits. That’s all it needs to do.</p>';
}
const plain = (n) => C[n].t.replace(/[¶•]/g, ' ').replace('// ◆', ' From Memory,').replace(/\s+/g, ' ').trim();
// One card. Where it sits decides which of its three layouts shows (style.css). o.atk overrides what's printed when it's in play.
const breadth = (s) => [...s].reduce((w, x) => w + (/[ilI'’.,!]/.test(x) ? 0.3 : /[mwMW]/.test(x) ? 0.85 : /[A-Z]/.test(x) ? 0.66 : x === ' ' ? 0.27 : 0.53), 0);
function face(n, o = {}) {
  const c = C[n], l = costs(c), word = Math.max(...n.split(' ').map(breadth)), kd = c.k === 'a' ? 'Attack Action' : KINDS[c.k], len = c.t.length, inPlay = o.atk !== undefined && o.atk !== c.a;
  return `<span class="cf ${frameOf(n)} ${o.cls || ''}" style="--l:${l.length};--q:${(124 / breadth(n)).toFixed(1)};--q2:${Math.min(146 / word, 270 / breadth(n)).toFixed(1)};--t:${len > 150 ? 7.7 : len > 85 ? 8.6 : 9.6}"><i class="pic" style="background-image:${pic(n)}"></i><i class="fr"></i><b class="nm"><span>${esc(n)}</span></b>${l[0] === 'n' ? `<b class="nu">${c.s}</b>` : ''}<span class="tx">${text(n)}</span>${c.a !== undefined ? `<span class="atk ${inPlay ? (o.atk > c.a ? 'up' : 'dn') : ''}"><b>${o.atk ?? c.a}</b><small>ATK</small></span>` : ''}<span class="kd"><span>${c.only ? first(c.only) : CLASSES[c.c]}</span><span${kd.length > 13 ? ' class="lg"' : ''}>${kd}</span></span><b class="bl">${c.b}</b></span>`;
}
const big = (n, more = '') => `<div class="big">${face(n, { cls: 'bigf' })}${more}${(() => { const l = explain(n); return l.length ? `<dl class="exp">${l.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; })()}</div>`;
const back = '<span class="cf bk"><i></i></span>';
const btn = (label, a, o = {}) => `<button class="b ${o.cls || ''}" data-a="${esc(a)}" data-k="${esc(o.k || a)}" ${o.off ? 'aria-disabled="true"' : ''} ${o.on !== undefined ? `aria-pressed="${!!o.on}"` : ''} ${o.card ? `data-card="${esc(o.card)}"` : ''} ${o.label ? `aria-label="${esc(o.label)}"` : ''}>${label}</button>`;
const h2 = (t) => `<h2>${t}</h2>`;

// ---------- names in the log
function tell(l) {
  const m = st.match, S = m.g.S, you = l.p === m.seat, nm = (p) => first(S.p[p].hero);
  const w = { '{P}': you ? 'You' : nm(l.p), '{their}': you ? 'your' : 'their', '{theirs}': you ? nm(1 - l.p) + '’s' : 'your', '{theirown}': you ? 'your' : 'their' }; return l.t.replace(/\{.+?\}/g, (k) => w[k] ?? k);
}
const CARD_NAMES = new RegExp('(' + NAMES.slice().sort((a, b) => b.length - a.length).map((n) => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}])', 'gu');
const named = (t) => esc(t).replace(CARD_NAMES, (n) => `<span class="cn" data-card="${n}">${n}</span>`);

// ---------- where we are
const G = () => { const m = st.match, S = m.g.S, p = m.seat; return { m, g: m.g, S, p, q: S.p[p], r: S.p[1 - p], d: m.g.d }; };
const mine = () => { const { m, d } = G(); return !!d && d.who === m.seat && !m.talking && !m.stuck && !m.pending && !m.asked && d.k !== 'auto' && !st.setup && !alarm(); };
// The first few times a rival attacks, everything stops until you've seen it.
const alarm = () => { const m = st.match, S = m?.g?.S, d = m?.g?.d; return !st.setup && st.kind !== 'lesson' && !!S?.at && S.at.by !== m.seat && d?.k === 'block' && d.who === m.seat && !m.pending && !m.asked && st.heeded !== S.at && store.get('alarms', 0) < 3; };
function alarmBox() {
  if (!alarm()) return ''; const { S, r } = G(), rv = first(r.hero), T = tally(S);
  return `<div class="alarm" role="alertdialog" aria-label="You’re being attacked"><b>${rv} is attacking you</b><p>${esc(S.at.name)} does ${T.atk.length > 1 ? `${T.atk[0]} damage, ${T.atk.length} times` : `${T.total} damage`}. You can block with cards from your hand.</p>${btn('Choose blockers', 'heed', { cls: 'main big' })}</div>`;
}
const phase = () => (!mine() ? 'wait' : st.u.mode || G().d.k);
const win = () => { const k = G().d?.k; return k === 'main' || k === 'block' || k === 'react' ? k : 'none'; };
const keep = (id) => worth(G().S, G().p, id), memKeep = (id) => (C[G().S.name[id]].t.includes('◆') ? 2 : 1);
// Why can't I? Null when you can.
function whyNot(a) {
  const { S, p } = G(), w = win(); if (!mine()) return 'It isn’t your move yet.'; if (w === 'none') return 'Finish choosing first.';
  if (w === 'block' && !((a.do === 'play' && 'it'.includes(card(S, a.c).k)) || (a.do === 'mem' && MEMORY[S.name[a.c]]?.k === 'i') || (a.do === 'hero' && power(S, p, a.a).inst))) return 'Block first, then you can answer.';
  const k = quote(S, p, a, w); if (k.err) return k.err; if (!autopay(S, p, a, k, keep, memKeep)) return `You need ${need(k.pips)} to pitch.`; return null;
}
const need = (pips) => { const n = {}; for (const e of pips) n[e] = (n[e] || 0) + 1; return and(Object.entries(n).map(([e, k]) => (e === '*' ? (pips.length > k ? plural(k, 'more card') : k === 1 ? 'any card' : `any ${k} cards`) : k === 1 ? `${/^[AE]/.test(e) ? 'an' : 'a'} ${[...e].map((x) => ELEMENTS[x]).join(' or ')} card` : `${k} ${ELEMENTS[e]} cards`))); };

// ---------- what a move still needs you to choose
function ask(a) {
  const { S, p, q, r } = G(), w = win(), ok = (o) => !whyNot({ ...a, ...o }), N = (id) => S.name[id], O = (l, key, title, o = {}) => ({ key, title, opts: l.filter((x) => o.multi || ok({ [key]: x.v })), ...o });
  if (a.do === 'play') {
    const n = N(a.c), c = C[n];
    if (n === 'Long Slash' && a.mode === undefined) return O([{ v: 0, t: '+2 ATK' }, { v: 1, t: 'On hit, draw a card' }], 'mode', 'Adapt: pick one');
    if (n === 'Door Kick' && a.mode === undefined) return O([{ v: 0, t: '+2 ATK' }, { v: 1, t: 'Guard Crush 1', s: 'They can block with 1 card at most' }], 'mode', 'Adapt: pick one');
    if (n === 'Phase Shift' && a.mode === undefined) return O([{ v: 0, t: 'The attack against you gets -3 ATK' }, { v: 1, t: 'Your next attack has Guard Crush 1' }], 'mode', 'Pick one');
    if (c.k === 'x') {
      const X = S.at || S.ac, arc = /^Arc/.test(c.t), name = (i) => (i === -1 ? X.name : X.stack[i].name);
      if (a.pick === undefined) return O([...targets(S, p, arc).map((i) => ({ v: i, t: `Counter ${name(i)}`, n: C[name(i)] ? name(i) : null })), ...(arc ? [] : [{ v: 'wall', t: 'Set a card', s: 'Put a card from your hand face down into your wall' }].filter(() => q.hand.filter((i) => i !== a.c).length && (free(S, p).length || !q.hand.includes(a.c))))], 'pick', 'What should it do?');
      if (a.pick === 'wall' && a.card === undefined) return O(q.hand.filter((i) => i !== a.c).map((i) => ({ v: i, t: N(i), n: N(i), id: i })), 'card', 'Which card goes into your wall?');
    }
    if (n === 'Cinder Kick' && a.burn === undefined && q.mem.length) return O([{ v: null, t: 'Don’t burn' }, ...q.mem.map((i) => ({ v: i, t: `Burn ${N(i)} for +3 ATK`, n: N(i), id: i }))], 'burn', 'Burn a Memory card?');
    if (n === 'Magnetar Drop' && a.x === undefined) return O(Array.from({ length: Math.min(6, q.mem.length + 3) }, (_, x) => ({ v: x, t: `X = ${x}`, s: x >= range(S, p) ? 'In range' : 'Out of range right now' })), 'x', `How much Recovery? Their wall is ${range(S, p)} deep.`);
    if (c.k === 'a' && a.tgt === undefined && minions(S, 1 - p).length) return O([{ v: null, t: first(r.hero) }, ...minions(S, 1 - p).map((i) => ({ v: i, t: N(r.wall[i].id), n: N(r.wall[i].id), s: `${3 - r.wall[i].crumbs} life. Can’t be blocked.`, slot: i }))], 'tgt', 'Who are you attacking?');
  } else if (a.do === 'mem') {
    if (MEMORY[N(a.c)].k === 'x' && a.pick === undefined) { const X = S.at || S.ac; return O(targets(S, p, true).map((i) => ({ v: i, t: `Counter ${i === -1 ? X.name : X.stack[i].name}` })), 'pick', 'What does it counter?'); }
  } else {
    const wall = q.wall.map((y, i) => (y && !y.min ? { v: i, t: N(y.id), n: N(y.id), slot: i } : null)).filter(Boolean), react = w === 'react', foe = () => (minions(S, 1 - p).length ? O([{ v: null, t: first(r.hero) }, ...minions(S, 1 - p).map((i) => ({ v: i, t: N(r.wall[i].id), n: N(r.wall[i].id), s: `${3 - r.wall[i].crumbs} life. Can’t be blocked.`, slot: i }))], 'tgt', 'Who are you attacking?') : null);
    if (['latch', 'blade', 'case'].includes(a.a) && a.at === undefined && !(a.a === 'latch' && q.t.gale)) return O(wall, 'at', 'Which wall card goes to the bottom of your deck?');
    if (a.a === 'case' && !a.el) return O([{ v: 'V', t: 'Void', e: 'V' }, { v: 'P', t: 'Plasma', e: 'P' }], 'el', 'Which element are you looking for?');
    if (a.a === 'fuse' && a.b === undefined) return O(live(S, p).map((b) => ({ v: b.id, t: N(b.id), n: N(b.id), s: `${b.fuse} on the fuse, on ${b.on === p ? 'your' : 'their'} wall` })), 'b', 'Which bomb?');
    if (a.a === 'refuel' && !a.set) return O(q.hand.map((i) => ({ v: i, t: N(i), n: N(i), id: i })), 'set', 'Pick up to 2 cards to set', { multi: Math.min(2, free(S, p).length), done: 'Refuel' });
    if (a.a === 'cyclone' && !a.vent) return O(wall, 'vent', 'Put any wall cards under your deck for +3 ATK each', { multi: 4, done: 'Next' });
    if (a.a === 'bite' && a.at === undefined) return O(minions(S, p).map((i) => ({ v: i, t: N(q.wall[i].id), n: N(q.wall[i].id), s: `${minAtk(S, p, q.wall[i])} ATK`, slot: i })), 'at', 'Which minion attacks?');
    if (a.a === 'peace' && a.at === undefined) return O(minions(S, p).map((i) => ({ v: i, t: N(q.wall[i].id), n: N(q.wall[i].id), slot: i })), 'at', 'Which minion do you give up?');
    if (a.a === 'rise' && a.c === undefined) return O(q.gr.filter((i) => card(S, i).k === 'm').map((i) => ({ v: i, t: N(i), n: N(i) })), 'c', 'Which minion rises?');
    if (!react && ['edge', 'sanzu', 'cyclone', 'bite', 'rise'].includes(a.a) && a.tgt === undefined) return foe();
  }
  return null;
}
function settle() {                               // once nothing's left to choose, suggest a payment
  const u = st.u, { S, p } = G(); st.note = ''; u.q = ask(u.a); if (u.q) { if (u.q.opts.length === 1 && !u.q.multi) { u.a[u.q.key] = u.q.opts[0].v; return settle(); } u.multi = []; return; }
  u.k = quote(S, p, u.a, win()); const pay = !u.k.err && autopay(S, p, u.a, u.k, (st.kind === 'lesson' && st.match.keep) || keep, memKeep); if (!pay) { st.note = u.k.err || `You need ${need(u.k.pips)} to pitch.`; st.u = blank(); return; }
  u.link = pay.link; u.linked = !pay.link.length; u.back = pay.rec; u.pitch = pay.pitch; if (st.kind === 'lesson' && st.match.step?.pick && pay.pitch.length) { u.want = { pitch: pay.pitch, back: u.back }; u.pitch = []; u.back = []; }
}
const blank = () => ({ mode: null, v: [], blk: [], tat: [], pitch: [], link: [], linked: false, back: [], set: null, mag: null, rx: [] });
// Defence Reactions you've lined up while choosing blocks. They get played as soon as the blocks are in.
const canRx = (id) => { const { S, p } = G(); return st.kind !== 'lesson' && !!S.at && card(S, id)?.k === 'd' && !quote(S, p, { do: 'play', c: id }, 'react').err; };
const stops = (u) => { const { S, p } = G(); return [...u.blk.map((id) => ({ n: card(S, id).b, id })), ...u.rx.map((id) => ({ n: drBlock(S, p, S.name[id]), id }))]; };
// The exchange, counting blocks you've picked but not confirmed.
const sofar = () => { const { S, p } = G(), A = S.at, u = st.u; if (phase() !== 'block' || A.by === p) return tally(S); const keep = A.tat; A.tat = u.tat.map((i) => S.p[p].wall[i].id); const T = tally(S, stops(u)); A.tat = keep; return T; };
const ans = () => { const u = st.u; return { ...u.a, pitch: u.pitch, rec: u.back, link: u.link }; };
// A Chain Link is paid for first, on its own. Then comes the card's own cost.
const linking = () => { const u = st.u; return u.mode === 'move' && !u.q && !u.linked; };
const funds = () => { const u = st.u; return [...G().q.mem, ...u.pitch].filter((i) => i !== u.a.c && i !== u.a.burn && !u.link.includes(i)); };
function refill() { const u = st.u, l = funds(); u.back = u.back.filter((i) => l.includes(i)); for (const i of l.sort((a, b) => memKeep(a) - memKeep(b))) if (u.back.length < u.k.rec && !u.back.includes(i)) u.back.push(i); }
const pitched = () => st.u.pitch.length >= (st.u.k?.pips?.length || 0);      // Recovery is paid after the pitch, never at the same time
const unpaid = () => { const { S, p } = G(), u = st.u; if (u.pitch.length < u.k.pips.length) return `Pitch ${need(u.k.pips)}.`; return checkPay(S, p, ans(), u.k); };
function begin(a) { const bad = whyNot(a); if (bad) { st.note = bad; draw(); return false; } st.u = { ...blank(), mode: 'move', a }; settle(); draw(); return !!st.u.mode; }

// ---------- the table
const minion = (S, p, w) => ({ atk: minAtk(S, p, w) });
function slot(p, i) {
  const { S, m } = G(), w = S.p[p].wall[i], me = p === m.seat, h = phase(), u = st.u, n = w ? S.name[w.id] : null, k = (me ? 'wl' : 'rw') + i;
  const opt = h === 'move' && u.q?.opts.some((o) => o.slot === i) && (u.q.key === 'tgt' ? !me : me), pick = h === 'pick' && me && G().d.type === 'wall' && G().d.from.includes(i) && (!G().d.loose || G().d.loose(i)), tat = h === 'block' && me && w?.tat;
  if (!w && me && h === 'end' && u.set !== null && i === free(S, p)[0]) return `<button class="slot mine lit sethere" data-drop="wall" data-slot="${i}" data-a="go" data-k="setw" aria-label="Set ${esc(S.name[u.set])} in your wall and end your turn"><span>Set it and end turn</span></button>`;
  if (!w) return `<div class="slot ${me ? 'mine' : ''}" data-say="An empty spot in ${me ? 'your' : 'their'} wall. ${me ? 'You can set a card face down in it at the end of your turn, and play it later.' : 'Cards here can be played later, and they protect against Grabs.'}" data-drop="${me ? 'wall' : ''}" ${me ? `data-slot="${i}"` : ''}><span></span></div>`;
  const rx = h === 'block' && me && isWallCard(w) && canRx(w.id), can = opt || pick || tat || rx || (me && ['main', 'react', 'block'].includes(h) && isWallCard(w) && !whyNot({ do: 'play', c: w.id })) || (me && h === 'main' && w.min && !whyNot({ do: 'hero', a: 'bite', at: i })), on = u.tat?.includes(i) || (rx && u.rx.includes(w.id)) || (pick && u.v.includes(i)) || (u.a?.do === 'play' && u.a.c === w.id) || (opt && u.multi?.includes(i));
  const see = me || w.up, tags = [w.min ? `<em class="life" aria-label="${3 - w.crumbs} life left">${'●'.repeat(3 - w.crumbs)}${'○'.repeat(w.crumbs)}</em>` : '', w.tat ? '<em>Tatami</em>' : '', w.side ? '<em>Next turn</em>' : '', w.min && w.rest ? '<em>Resting</em>' : '', me && !w.up ? '<em>Set</em>' : '', on ? `<em class="on">${tat ? 'Blocking' : rx ? 'React' : 'This one'}</em>` : ''].join('');
  return `<button class="slot full ${me ? 'mine' : ''} ${can ? 'lit' : ''} ${on ? 'on' : ''} ${w.rest || w.side ? 'rest' : ''}" data-m="k:${w.id}" data-a="slot:${p}:${i}" data-k="${k}" ${w.min && !me ? `data-drop="minion" data-slot="${i}"` : ''} ${see ? `data-card="${esc(n)}"` : ''} aria-label="${see ? esc(n) : 'A face-down card'}${w.min ? `, minion, ${minAtk(S, p, w)} ATK, ${3 - w.crumbs} life` : ''}">${see ? face(n, w.min ? minion(S, p, w) : {}) : back}<span class="tags">${tags}</span></button>`;
}
function memory(p) {
  const { S, m } = G(), q = S.p[p], me = p === m.seat, h = phase(), u = st.u, d = G().d;
  const l = q.mem.map((id) => {
    const n = S.name[id], pay = h === 'move' && !u.q && me && (linking() || (u.k.rec && pitched())) && u.a.c !== id && u.a.burn !== id && !(u.linked && u.link.includes(id)), gone = h === 'move' && !u.q && me && u.linked && u.link.includes(id), opt = h === 'move' && u.q?.opts.some((o) => o.id === id), pick = h === 'pick' && ((d.type === 'mem' && me) || (d.type === 'theirmem' && !me)) && d.from.includes(id), mag = h === 'end' && me && canMag(), use = me && ['main', 'react', 'block'].includes(h) && MEMORY[n] && !whyNot({ do: 'mem', c: id });
    const on = (pay && (linking() ? u.link : u.back).includes(id)) || (pick && u.v.includes(id)) || u.mag === id || (h === 'move' && u.a.do === 'mem' && u.a.c === id), stat = /◆ Static/.test(C[n].t);
    return `<button class="mc ${pay || opt || pick || mag || use ? 'lit' : ''} ${on ? 'on' : ''} ${gone ? 'gone' : ''}" data-m="k:${id}" data-a="memo:${p}:${id}" data-k="mm${id}" data-card="${esc(n)}" aria-label="${esc(n)}, in Memory">${face(n)}${C[n].t.includes('◆') ? `<img class="dia ${stat ? 'st' : ''}" src="${SY.b}" alt="">` : ''}${on || gone ? `<span class="tags"><em class="${gone ? '' : 'on'}">${gone ? 'Spent' : pay ? (linking() ? 'Link' : 'Pay') : 'This one'}</em></span>` : ''}<i class="hit"></i></button>`;
  }).join('');
  return `<div class="mem ${me ? 'mine' : ''}" data-m="z:${p}:mem" style="--n:${Math.max(2, q.mem.length)}" aria-label="${me ? 'Your' : 'Their'} Memory, ${plural(q.mem.length, 'card')}"><span class="zl" data-say="Memory. Cards ${me ? 'you' : 'they'} pitch land here, and ${me ? 'you' : 'they'} spend them on Chain Links, Recovery and supers. Spent cards go to the bottom of the deck.">Memory <b data-m="mn:${p}" data-n="${q.mem.length}">${q.mem.length}</b></span><div>${l || `<span class="none">${me ? 'Cards you pitch go to your Memory' : ''}</span>`}</div></div>`;
}
function front(p) {                              // bombs in front of a wall, and a staff in play
  const { S, m } = G(), q = S.p[p], h = phase(), d = G().d;
  const l = q.live.map((b) => { const n = S.name[b.id], pick = h === 'pick' && d.type === 'bomb' && d.from.includes(b.id), opt = h === 'move' && u0().q?.key === 'b' && u0().q.opts.some((o) => o.v === b.id); return `<button class="bomb ${b.own === m.seat ? 'own' : ''} ${pick || opt ? 'lit' : ''}" data-m="k:${b.id}" data-n="${b.fuse}" data-a="bomb:${b.id}" data-k="bm${b.id}" data-card="${esc(n)}" aria-label="${esc(n)}, ${b.fuse} on the fuse, ${b.own === m.seat ? 'yours' : 'theirs'}">${art(n)}<b>${esc(n)}</b><u>${b.fuse}</u></button>`; });
  if (q.staff !== null) l.push(`<span class="bomb staff" data-m="k:${q.staff}" data-card="${esc(S.name[q.staff])}" tabindex="0">${art(S.name[q.staff])}<b>${esc(S.name[q.staff])}</b></span>`);
  return `<div class="front">${l.join('')}</div>`;
}
const u0 = () => st.u;
const KNOW = { blade: 'Your attacks get +1 ATK. You lose it when one of your attacks is fully blocked.', rage: '4 or more in Memory. Lose 2 Mettle at the start of your turn. You can’t Shadowstep or play cards without Recovery.', tether: 'Chain Links cost 1 less for both players.', magnet: 'Counts as 1 card fewer in the wall for Grabs.', dark: 'Attacks against them get +3 ATK until their next turn.' };
function chips(p) {
  const { S } = G(), q = S.p[p], l = [], lk = !q.stood && S.who === p && q.t.linkable && !q.t.noStand && q.mem.length >= linkCost(S, p); l.push(q.stood ? ['Standing', 'up', 'Ready to play an attack or an Action.'] : lk ? ['Can link', 'up', `Rested, but the last move got through. ${linkCost(S, p) ? 'Pay 1 Memory' : 'It’s free'} to Chain Link into another card.`] : ['Rested', 'down', 'Resting after an attack or an Action. To go again this turn, Chain Link by paying 1 Memory.']);
  if (rage(S, p)) l.push(['Blood Rage', 'hot', KNOW.rage]); if (q.hero === 'ari') l.push(q.blade ? ['Blade', 'good', KNOW.blade] : ['No blade', 'down', KNOW.blade]); if (q.tether) l.push(['Tethered', 'cold', KNOW.tether]); if (q.magnet) l.push(['Magnetized', 'cold', KNOW.magnet]); if (q.dark) l.push(['Blackout', 'hot', KNOW.dark]); if (q.t.noStand) l.push(['Can’t stand', 'hot']);
  return l.map(([t, c, h]) => `<em class="${c}" ${h ? `data-say="${esc(h)}"` : ''}>${t}</em>`).join('');
}
const asksWho = () => phase() === 'move' && st.u.q?.key === 'tgt' && st.u.q.opts.some((o) => o.v === null);      // your attack can go at the fighter or a minion
const portrait = (p) => { const { S, m } = G(), q = S.p[p], me = p === m.seat, pc = Math.max(0, Math.min(1, q.mettle / METTLE)), aimed = !me && asksWho(); return `<button class="pt ${me ? 'me' : 'rv'} ${aimed ? 'lit' : ''}" data-m="pt:${p}" data-a="hero:${p}" data-k="pt${p}" ${me ? '' : 'data-drop="play"'} style="--pc:${pc * 100}%" aria-label="${aimed ? `Attack ${esc(HEROES[q.hero].n)}` : `${esc(HEROES[q.hero].n)}. What can ${me ? 'you' : 'they'} do?`}"><span>${crest(q.hero)}</span></button>`; };
// The left column: how each fighter is doing, yours at the bottom and theirs at the top.
function who(p) {
  const { S, m } = G(), q = S.p[p], me = p === m.seat, l = first(q.hero), sub = me ? 'You' : st.kind === 'bot' ? q.name : st.kind === 'lesson' ? 'Rival' : q.name === l ? '' : q.name;
  return `<section class="who ${me ? 'me' : 'rv'} ${S.who === p ? 'go' : ''}"><h2>${l}${sub ? `<small>${esc(sub)}</small>` : ''}</h2>${small() ? portrait(p) : ''}
    <p class="mt" data-say="Mettle is how much fight ${me ? 'you have' : 'they have'} left. At 0, ${me ? 'you lose' : 'you win'}."><b data-m="mt:${p}" data-n="${Math.max(0, q.mettle)}">${Math.max(0, q.mettle)}</b><span>Mettle</span></p>
    <p class="ch">${chips(p)}</p>
    <p class="cts" data-say="${me ? 'You have' : l + ' has'} ${plural(q.hand.length, 'card')} in hand, and ${me ? 'draw' : 'draws'} back up to ${q.grasp} at the end of ${me ? 'your' : 'their'} turn." data-m="z:${p}:hand" data-n="${q.hand.length}">Hand ${q.hand.length}</p></section>`;
}
// The two piles at the end of a side, as they'd sit on a real table.
function piles(p) {
  const { S, m } = G(), q = S.p[p], me = p === m.seat, top = q.gr.at(-1), n = top !== undefined ? S.name[top] : null, w = me ? 'your' : 'their';
  return `<div class="piles"><span class="pile dk ${q.deck.length ? '' : 'none'}" data-m="z:${p}:deck" data-say="${me ? 'Your' : 'Their'} deck. ${plural(q.deck.length, 'card')} left to draw. When it runs out, ${w} graveyard gets shuffled into a new one.">${q.deck.length ? back : ''}<b>${q.deck.length}</b><em>Deck</em></span><button class="pile gy ${n ? '' : 'none'}" data-a="pile:${p}" data-k="gr${p}" data-m="z:${p}:gr" data-say="${me ? 'Your' : 'Their'} graveyard, where used cards go. ${touch() ? 'Tap' : 'Click'} it to see them all." aria-label="${me ? 'Your' : 'Their'} graveyard, ${plural(q.gr.length, 'card')}">${n ? face(n) : ''}<b>${q.gr.length}</b><em>${small() ? 'Grave' : 'Graveyard'}</em></button></div>`;
}
const side = (p) => { const { S, m } = G(), me = p === m.seat, n = wallCount(S, p); return `<div class="side ${me ? 'me' : 'rv'}">${small() ? '' : portrait(p)}<div class="wall" ${me ? 'data-drop="wall"' : ''} aria-label="${me ? 'Your' : 'Their'} wall"><span class="zl" data-say="${me ? 'Your' : 'Their'} wall. It holds up to 4 cards, face down until they’re played. The more there are, the harder it is to Grab ${me ? 'you' : 'them'}.">Wall <b>${n}</b></span>${[0, 1, 2, 3].map((i) => slot(p, i)).join('')}${me ? '<b class="dl">Set</b>' : ''}</div>${memory(p)}${piles(p)}</div>`; };
function hand() {
  const { S, m, q, d, p } = G(), h = phase(), u = st.u, n = q.hand.length, mid = (n - 1) / 2, T0 = h === 'block' ? sofar() : null, TH = T0?.atk.length > 1 ? T0 : null;
  return q.hand.map((id, i) => {
    const nm = S.name[id], pay = h === 'move' && !u.q && !linking() && u.k.pips.length && id !== u.a.c && id !== u.a.card, opt = h === 'move' && u.q?.opts.some((o) => o.id === id), pick = h === 'pick' && ['hand', 'any'].includes(d.type) && d.from.includes(id) && (!d.loose || d.loose(id));
    const no = ['main', 'react', 'block'].includes(h) ? whyNot({ do: 'play', c: id }) : 1, can = pay || opt || pick || h === 'end' || h === 'block' || !no;
    const tag = u.pitch.includes(id) && !linking() ? 'Pitch' : u.blk.includes(id) ? (TH ? (TH.spare.includes(id) ? 'Not needed' : `Hit ${TH.by.findIndex((x) => x.includes(id)) + 1}`) : 'Block') : u.rx.includes(id) ? 'React' : u.set === id ? 'Set' : (h === 'move' && u.a.c === id) || u.v.includes(id) ? 'This one' : u.multi?.includes(id) || u.a?.card === id ? 'Set' : '';
    return `<button class="card ${can ? 'lit' : ''} ${tag ? 'on' : ''}" style="--i:${i - mid};--d:${Math.abs(i - mid)}" data-m="c:${id}" data-a="hand:${id}" data-k="hd${id}" data-card="${esc(nm)}" aria-label="${esc(nm)}, ${typeOf(C[nm])}, Startup ${C[nm].s}, Recovery ${C[nm].r}${C[nm].a ? `, ${C[nm].a} ATK` : ''}, blocks ${C[nm].b}. ${esc(plain(nm))}">${face(nm)}${tag ? `<span class="tg">${tag}</span>` : ''}<i class="hit"></i></button>`;
  }).join('') || `<p class="none">Your hand is empty.${S.who === p && !S.at ? ' End your turn to draw back up.' : ''}</p>`; void m;
}
// The middle: the attack or Action on the table, what's stopping it and what's been played on top.
function exchange() {
  const { S, m, p } = G(), A = S.at, X = A || S.ac, h = phase(), u = st.u; if (!X || (X.kind === 'end' && !X.stack.length)) return idle();
  const foe = X.by !== p, nm = (q) => (q === p ? 'You' : first(S.p[q].hero)), pic = (n, id, cls = '') => `<span class="${cls === 'main' && !small() ? 'xm' : 'xc'} ${cls}" data-m="${id !== null && id !== undefined ? 'k:' + id : 'x'}" ${C[n] ? `data-card="${esc(n)}" tabindex="0"` : ''}>${C[n] ? face(n) : `<span class="cf sup"><b>${esc(n)}</b><small>${X.kind === 'super' || X.src === 'super' ? 'Super' : 'Hero'}</small></span>`}</span>`;
  const st2 = X.stack.map((x) => `<li class="${x.out ? 'out' : ''}" data-m="${x.id !== null ? 'k:' + x.id : ''}" ${C[x.name] ? `data-card="${esc(x.name)}" tabindex="0"` : ''}>${C[x.name] ? art(x.name) : ''}<span><b>${esc(x.name)}</b><small>${nm(x.by)}${x.block ? `, blocks ${x.block}` : ''}${x.pick === 'wall' ? ', sets a card' : x.pick !== undefined ? `, counters ${esc(x.pick === -1 ? X.name : X.stack[x.pick].name)}` : ''}</small></span></li>`).join('');
  if (!A) return `<div class="ex act ${foe ? 'foe' : 'own'}">${pic(X.name, X.id, 'main')}<div class="info">${X.kind === 'end' ? '' : `<p class="by ${foe ? 'hot' : ''}">${nm(X.by)} played this</p>`}<h3>${esc(X.name)}</h3><p>${X.kind === 'end' ? '' : foe ? 'You can answer it, or let it happen.' : `${nm(1 - X.by)} can answer it.`}</p>${st2 ? `<ol class="stk">${st2}</ol>` : ''}</div></div>`;
  const T = sofar(), multi = T.atk.length > 1;
  const tgt = A.tgt ? S.name[A.tgt.id] : A.by === p ? first(S.p[1 - p].hero) : 'you', blocks = A.blk.length + A.tat.length, crush = A.gc !== null && !A.tgt ? `<em class="hot">Guard Crush ${A.gc}</em>` : '';
  return `<div class="ex ${foe ? 'foe' : 'own'} ${multi ? 'mh' : ''}">${pic(A.name, A.id, 'main')}<div class="info"><p class="by ${foe ? 'hot' : ''}">${foe ? `${nm(X.by)} ${A.src === 'bomb' ? 'has a bomb going off' : 'is attacking you'}` : 'You’re attacking'}</p><h3>${esc(A.name)}${A.src === 'minion' ? '<small>Minion</small>' : A.src === 'bomb' ? '<small>Bomb</small>' : ''}</h3>
    ${multi ? hitRow(T, A, foe, tgt, pic) : `<div class="sum"><span class="a"><b>${T.atk.length > 1 ? (T.atk.every((x) => x === T.atk[0]) ? `${T.atk[0]}×${T.atk.length}` : `${T.atk[0]}+${T.atk[1]}×${T.atk.length - 1}`) : T.total}</b><small>ATK</small></span><i>−</i><span class="s"><b data-m="blk" data-n="${T.stopped}">${T.stopped}</b><small>blocked</small></span><i>=</i><span class="d ${T.dmg ? '' : 'ok'}"><b data-m="dmg" data-n="${T.dmg}">${T.dmg}</b><small>to ${esc(tgt)}</small></span></div>`}
    <p class="why">${T.why.map(([n, w]) => `<em data-say="Something changed this attack by ${n > 0 ? '+' : ''}${n}: ${esc(w)}.">${n > 0 ? '+' : ''}${n} ${esc(w)}</em>`).join('')}${crush}${A.noDR ? '<em class="hot">No Defence Reactions</em>' : ''}${A.und ? '<em class="cold">Undertow</em>' : ''}</p>${st2 ? `<ol class="stk">${st2}</ol>` : ''}</div>${blocks && !multi ? `<div class="blks">${[...A.blk, ...A.tat].map((i) => pic(S.name[i], i)).join('')}</div>` : ''}</div>`;
}
// Multi-hit: every hit stands on its own, with the cards on it underneath.
function hitRow(T, A, foe, tgt, pic) {
  const { S } = G(), down = new Set([...A.blk, ...A.tat]), used = new Set(), one = (id) => { if (id === null) return ''; const n = S.name[id]; if (small()) return `<span class="xc gh">${art(n)}</span>`; const real = down.has(id) && !used.has(id); used.add(id); return real ? pic(n, id) : `<span class="xc gh" data-card="${esc(n)}">${face(n)}</span>`; };
  return `<div class="hits" style="--n:${T.atk.length}" data-m="blk" data-n="${T.by.flat().length}">${T.atk.map((a, i) => { const t = T.through[i], on = T.by[i], none = !on.length; return `<div class="hit1 ${t ? (none ? '' : 'part') : 'ok'}" aria-label="Hit ${i + 1}, ${a} damage. ${t ? `${t} gets through` : 'Stopped'}."><small>Hit ${i + 1}</small><b>${a}</b><span class="on">${on.map(one).join('')}</span><em>${t ? (none ? (A.tgt ? 'Lands' : 'Open') : `${t} through`) : a ? 'Stopped' : 'No damage'}</em></div>`; }).join('')}</div>
    <p class="hsum"><b class="${T.dmg ? '' : 'ok'}" data-m="dmg" data-n="${T.dmg}">${T.dmg}</b><span>damage to ${esc(tgt)}. ${T.landed ? `${T.landed} of ${T.atk.length} hits ${T.landed === 1 ? 'gets' : 'get'} through.` : 'Every hit is stopped.'}</span></p>${T.spare.length ? `<p class="spare">${and(T.spare.filter((x) => x !== null).map((x) => esc(S.name[x])))} ${T.spare.length === 1 ? 'has' : 'have'} no hit left to stop.</p>` : ''}`; void foe;
}
// The rule in plain words, with this attack's numbers.
function howMulti(T) {
  const a = T.atk[0], n = T.atk.length, open = T.through.filter((x) => x).length;
  return `<div class="how"><p>It hits <b>${n} times for ${a}</b>. Each card you block with guards one hit, and any extra block on it is lost.</p><p>${open === n ? `${a > 3 ? 'A card that blocks 3 won’t fully stop one of these.' : a ? 'Put 1 card in front of each hit you want to stop.' : ''}` : open ? `${open} ${open === 1 ? 'hit is' : 'hits are'} still getting through.` : 'Every hit is stopped.'}</p></div>`;
}
function idle() {
  const { S, m, p } = G(), h = phase(), e = st.last;
  if (h === 'move' && !st.u.q && !linking() && !unpaid()) { const a = st.u.a, c = a.do === 'play' && card(S, a.c); return `<button class="ex playhere" data-a="go" data-k="mid">${c ? (c.k === 'a' ? 'Attack with' : 'Play') : 'Use'} ${esc(a.do === 'hero' ? power(S, p, a.a).n : S.name[a.c])}</button>`; }
  if (h === 'end' && st.kind !== 'lesson' && canSet()) return `<div class="ex empty asks"><h3>${st.u.set === null ? 'Do you want to set a card?' : `Set ${esc(S.name[st.u.set])}?`}</h3><p>${st.u.set === null ? 'Tap a card in your hand to put it face down in your wall. You can play it on a later turn, and you’ll still draw back up.' : 'It goes face down in your wall. Tap another card to change your mind.'}</p></div>`;
  const t = h === 'main' ? 'Tap a lit card in your hand to play it' : h === 'move' || h === 'end' ? '' : S.who === p ? '' : `${first(S.p[1 - p].hero)}’s turn`;
  return `<div class="ex empty">${e ? `<p class="lastr">${e}</p>` : ''}${t ? `<p>${t}</p>` : ''}</div>`; void m;
}
function tableView() {
  const { S, m, p } = G(), o = 1 - p, r = S.p[o];
  return `<header class="bar"><button class="mk" data-a="leave" data-k="leave">${small() ? 'MM' : 'Muscle Memories'}</button><span class="tn">Turn ${S.turn}</span><span class="sp"></span>${st.status ? `<span class="warn">${esc(st.status)}</span>` : ''}${st.kind === 'lesson' ? btn('Undo', 'undo', { off: !m.canUndo && !st.u.mode, cls: 'un' }) : btn('Undo', 'undo', { off: !(st.kind === 'bot' ? st.marks.length : m.canAsk) && !st.u.mode, cls: 'un' })}${small() ? btn('Log', 'log', { cls: 'q' }) : ''}${btn(`Motion: ${{ full: 'full', quick: 'quick', off: 'off' }[motion.level]}`, 'speed', { cls: 'q' })}${btn(small() ? `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7.5v5h3l4 3.5V4L6 7.5z" fill="currentColor"/><path d="${store.get('sound', true) ? 'M13 7.5q2 2.5 0 5M15.5 5q4 5 0 10' : 'M13 7.5l5 5M18 7.5l-5 5'}"/></svg>` : `Sound: ${store.get('sound', true) ? 'on' : 'off'}`, 'sound', { cls: 'q', label: `Sound is ${store.get('sound', true) ? 'on' : 'off'}` })}${btn('Rules', 'help', { cls: 'q' })}${btn('Leave', 'leave', { cls: 'q', k: 'lv' })}</header>
  <div class="rail">${who(o)}${turnMark()}${who(p)}</div>
  <div class="board">
    <div class="rhand" data-say="${esc(first(r.hero))}’s hand. ${plural(r.hand.length, 'card')}." aria-hidden="true" style="--n:${r.hand.length}">${r.hand.map((id, i) => `<i style="--i:${i - (r.hand.length - 1) / 2}" ${S.pub[id] ? `class="seen" data-card="${esc(S.name[id])}"` : ''}>${S.pub[id] ? face(S.name[id]) : ''}</i>`).join('')}</div>
    ${side(o)}${front(o)}
    <div class="mid" data-drop="play">${exchange()}<b class="dl">Play</b></div>
    ${front(p)}${side(p)}
    <div class="hand" style="--n:${Math.max(2, S.p[p].hand.length)}" aria-label="Your hand">${hand()}</div>
  </div>
  <aside class="panel">${small() ? '' : `<div class="low">${st.kind === 'lesson' ? parts() : `<div class="log" data-scroll="log" aria-label="What’s happened">${logs()}</div>`}<div class="peek" hidden></div></div>`}${doBox()}</aside>${alarmBox()}${tip()}`;
}
const turnMark = () => { const { S, p, r } = G(), my = S.who === p; return `<p class="tm ${my ? 'my' : ''}">${my ? 'Your turn' : `${first(r.hero)}’s turn`}</p>`; };
const doBox = () => `<div class="do" data-scroll="do" aria-live="polite">${panel()}</div>`;
const parts = () => `<ol class="parts">${st.match.L.parts.map((t, i) => `<li class="${i < st.match.part ? 'did' : i === st.match.part ? 'now' : ''}">${t}</li>`).join('')}</ol>`;
const logs = () => { const S = G().S; let t = -1; return S.log.slice(-90).map((l, i, a) => { const hd = l.turn !== t ? `<h4>Turn ${l.turn}, ${l.who === st.match.seat ? 'you' : first(S.p[l.who].hero)}</h4>` : ''; t = l.turn; return `${hd}<p data-i="${S.log.length - a.length + i}" class="${l.p === st.match.seat ? 'me' : 'rv'} ${S.log.length - a.length + i >= (st.logged ?? 0) ? 'new' : ''}">${named(tell(l))}</p>`; }).join(''); };

// ---------- the panel: what you can do, in words
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[\[(.)\]\]/g, (_, e) => (e === 'R' ? rec(20) : /\d/.test(e) ? num(Number(e), 20) : el(e, 20)));
const tint = (id) => `--s:${colour(id)[0]};--l:${colour(id)[1]}`;
const quoted = (id, t) => `<div class="quote" style="${tint(id)}"><span class="mug">${person(id, 'glad', { small: true })}</span><p><b>${nameOf(id)}</b>${esc(t)}</p></div>`;
function panel() {
  const m = st.match; if (st.setup && !m.stuck) return setupBox(); if (st.kind !== 'lesson' || m.stuck) return moves(); if (m.done) return btn('See what’s next', 'showover', { cls: 'main' });
  return (small() ? parts() : '') + (m.solo && !m.busy ? `<p class="goal">${m.shown ? 'No rush. Try the one that’s glowing.' : 'This one’s yours. Tap what you’d use.'}</p>` : '') + (m.keys.some((k) => /^(hp|opt:)/.test(k)) ? moves() : '');      // the words, and most buttons, are on the table
}
// Words on the table, beside the thing they're about: every step of a lesson, and tips the first time something comes up in a real game.
let said = '', saidN = 0;
const tipBox = (say, b, who) => { if (said !== say) { said = say; saidN++; } return `<div class="tip" data-k="tip${saidN}" role="status"><i></i>${who ? `<span class="mug" style="${tint(who)}">${person(who, 'calm', { small: true })}</span>` : ''}<p>${rich(say)}</p>${b}</div>`; };
// A lesson opens on the table, with a welcome in the middle of it.
const hello = (m) => `<div class="tip hello" role="status"><h2>${esc(m.step.hello)}</h2>${m.say.split('\n').map((t) => `<p>${rich(t)}</p>`).join('')}${btn(m.button, 'next', { cls: 'main' })}</div>`;
function goLabel() {
  const h = phase(), u = st.u; if (h === 'block') { const T = sofar(), n = u.blk.length; return n ? (T.dmg ? `Block, take ${T.dmg}` : 'Block it all') : 'Don’t block'; }
  if (h === 'pick') return `Go with ${u.v.length === 1 ? 'this' : 'these ' + u.v.length}`; if (h === 'end') return 'Set it and end turn'; if (linking()) return 'Chain Link'; const c = u.a?.do === 'play' ? card(G().S, u.a.c) : null; return c?.k === 'a' ? 'Attack' : c && u.a.do === 'play' ? 'Play it' : 'Use it';
}
function tip() {
  const m = st.match; st.tip = null; if (m.stuck || !sheet.hidden && sheet.dataset.kind === 'over') return '';
  if (st.kind === 'lesson') { if (m.done || m.busy || !m.step) return ''; if (m.step.hello) return hello(m); const l = m.allow, k = l.includes('go') ? 'go' : m.keys[0]; return (m.card ? `<div class="show">${face(m.card, { cls: 'bigf' })}</div>` : '') + tipBox(m.say, m.talking ? btn(m.button, 'next', { cls: 'main' }) : k === 'go' ? btn(goLabel(), 'go', { cls: 'main', k: 'go' }) : k === 'end' ? btn('End turn', 'end', { cls: 'main', k: 'end' }) : '', m.who); }
  if (st.kind !== 'bot' || m.over || !taught().includes('fundamental') || alarm()) return ''; const h = phase(), { S, p, q } = G(); if (st.u.mode && h !== 'end' || h === 'wait' || st.none) return '';
  const seen = store.get('tips', []), can = (a) => !whyNot(a), sup = h === 'main' && POWERS[q.hero].find((x) => x.sup && can({ do: 'hero', a: x.a }))?.a; if (st.tipped === S.n) return '';
  const t = TIPS.find((x) => x.on === h && !seen.includes(x.id) && !(x.by && taught().includes(x.by)) && (!x.if || x.if(S, p, can, sup))); if (!t) return '';
  st.tip = { id: t.id, at: t.at(S, p, can, sup) }; return tipBox(t.say, btn('Got it', 'gotit', { cls: 'main' }));
}
const sawTip = () => { if (st.tip) { store.set('tips', [...new Set([...store.get('tips', []), st.tip.id])]); st.tipped = G().S.n; } };
// Beside the thing, never on it: tries each side and keeps the one that covers least.
function placeTip() {
  const e = $('.tip', app); if (!e || e.classList.contains('hello')) return; const m = st.match, all = (s) => (s ? [...app.querySelectorAll(s)] : []).filter((x) => x.offsetWidth);
  const lit = all('.glow').filter((x) => !e.contains(x)), about = all(st.tip ? st.tip.at : m.look), on = about.length ? about : lit; if (st.kind === 'lesson') about.forEach((x) => x.classList.add('seen'));
  if (!on.length) { const c = all(phase() === 'block' ? '.mid .ex' : '.hand .on, .hand')[0]; if (c) on.push(c); }
  const vis = (x) => { const r = x.getBoundingClientRect(), n = x.matches('.card') && x.nextElementSibling; return n ? { left: r.left, right: Math.min(r.right, n.getBoundingClientRect().left + 14), top: r.top, bottom: r.bottom } : r; };
  const box = (l) => l.map(vis).reduce((a, r) => ({ l: Math.min(a.l, r.left), t: Math.min(a.t, r.top), r: Math.max(a.r, r.right), b: Math.max(a.b, r.bottom) }), { l: 1e5, t: 1e5, r: -1e5, b: -1e5 });
  const w = e.offsetWidth, h = e.offsetHeight, W = innerWidth, H = innerHeight, u = box(on), cx = (u.l + u.r) / 2, cy = (u.t + u.b) / 2, gap = 18, keep = (v, n, max) => Math.max(8, Math.min(max - n - 8, v));
  const hard = [...on, ...lit, ...all('.hand .lit'), ...all('.show, .hand .card.on')].map(vis), soft = all('.mid .ex:not(.empty), .do .b, .who .mt').map(vis), over = (x, y, r) => Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top));
  const tries = [['up', cx - w / 2, u.t - h - gap], ['down', cx - w / 2, u.b + gap], ['left', u.l - w - gap, cy - h / 2], ['right', u.r + gap, cy - h / 2]]; for (const s of [-1, 1]) tries.push(['up', cx - w / 2 + s * w * 0.42, u.t - h - gap], ['down', cx - w / 2 + s * w * 0.42, u.b + gap]);
  const at = tries.map(([s, x, y]) => { x = keep(x, w, W); y = keep(y, h, H); return { s, x, y, bad: hard.reduce((a, r) => a + over(x, y, r), 0) * 10 + soft.reduce((a, r) => a + over(x, y, r), 0) }; }).sort((a, b) => a.bad - b.bad)[0];
  const n = $('i', e), side = at.s === 'left' || at.s === 'right'; e.dataset.side = at.s; Object.assign(e.style, { left: at.x + 'px', top: at.y + 'px' });
  Object.assign(n.style, side ? { left: '', top: Math.max(16, Math.min(h - 16, cy - at.y)) + 'px' } : { top: '', left: Math.max(20, Math.min(w - 20, cx - at.x)) + 'px' });
}
addEventListener('resize', () => { if (st.view === 'table') placeTip(); });
// While a move is still being shown: no message, no glow and nothing to tap. Then a short pause, then the words.
let watching = null;
function watch() {
  clearTimeout(watching); watching = null; const on = $('.tip, .alarm', app), left = motion.left; if (!on || left < 100) { app.classList.remove('watch'); return; }
  app.classList.add('watch'); watching = setTimeout(watch, left + (st.kind === 'lesson' ? 350 : 60));
}
const note = () => (st.note ? `<p class="warn" role="alert">${esc(st.note)}</p>` : '');
const canSet = () => { const { S, p, q } = G(); return free(S, p).length > 0 && q.hand.length > 0; };
const canMag = () => { const { q, r } = G(); return q.hero === 'paul' && !r.magnet && q.mem.length > 0; };
const chip = (id, on, a) => btn(`${art(G().S.name[id])}<span>${esc(G().S.name[id])}</span>`, a, { on, cls: 'cp', card: G().S.name[id], k: 'cp' + id });
function moves() {
  const { S, m, p, q, r, d } = G(), h = phase(), u = st.u, rv = first(r.hero);
  if (m.stuck) return h2('The game stopped') + `<p>${esc(m.stuck)}</p>` + btn('Back to the start', 'home', { cls: 'main' });
  if (!d) return h2(S.win === p ? 'You won' : 'You lost') + btn('See how it ended', 'showover', { cls: 'main' });
  if (m.asked) return h2('Take that back?') + `<p>${rv} wants to take back their last move. The table goes back to just before it.</p>` + btn('Let them', 'allow', { cls: 'main' }) + btn('No, play on', 'refuse');
  if (m.pending) return h2(`Asking ${rv}`) + `<p>If ${rv} says yes, your last move comes back.</p><p class="dots" aria-hidden="true"><i></i><i></i><i></i></p>`;
  if (alarm()) return h2(`${rv} is attacking`) + '<p>Look at the attack, then choose what blocks it.</p>';
  if (h === 'wait') return h2(d.who === p ? 'One second' : { main: `${rv}’s turn`, block: `${rv} is choosing blockers`, react: `${rv} can answer`, pick: `${rv} is choosing`, auto: `${rv} is turning up a card` }[d.k]) + '<p class="dots" aria-hidden="true"><i></i><i></i><i></i></p>' + note();
  if (h === 'main') {
    const lk = linkCost(S, p), t = q.stood ? 'Your fighter is standing. Play an attack or an Action.' : q.t.linkable && !q.t.noStand ? (lk ? (q.mem.length >= lk ? `Your fighter is rested. Spend ${lk} Memory to Chain Link into another card.` : 'Your fighter is rested, and your Memory is too empty to Chain Link.') : 'Your fighter is rested, but your next Chain Link is free.') : 'Your fighter is rested.';
    const any = q.hand.some((c) => !whyNot({ do: 'play', c })) || q.wall.some((w) => isWallCard(w) && !whyNot({ do: 'play', c: w.id })) || POWERS[q.hero].some((x) => !whyNot({ do: 'hero', a: x.a }));
    return h2('Your turn') + `<p>${t}</p>` + note() + powers(any) + btn('End turn', 'end', { cls: any ? '' : 'main' });
  }
  if (h === 'end') {
    const ask = canSet(), id = u.set;
    return h2(!ask ? 'End your turn' : id === null ? 'Set a card?' : `Set ${esc(S.name[id])}?`) + (ask ? '' : `<p>You draw back up to ${q.grasp}.</p>`) + note() + (canMag() ? btn(`Magnetize ${u.mag === null ? 'for 1 Memory' : 'is on'}<small>Deal 1 damage, and their wall counts 1 smaller for your Grabs.</small>`, 'mag', { on: u.mag !== null, cls: 'pw' }) : '') + btn(!ask ? 'End turn' : id === null ? 'No, end my turn' : 'Set it and end turn', 'go', { cls: 'main' }) + btn('Keep playing', 'back');
  }
  if (h === 'move') return movePanel();
  if (h === 'block') {
    const A = S.at, T = sofar(), many = T.atk.length > 1, n = u.blk.length + u.tat.length, rx = u.rx, dr = [...q.hand, ...q.wall.filter(isWallCard).map((w) => w.id)].some(canRx), did = [n ? `block with ${n}` : '', rx.length ? 'react' : ''].filter(Boolean).join(' and '), Did = did[0]?.toUpperCase() + did.slice(1), inst = q.hand.some((c) => !whyNot({ do: 'play', c }));
    return h2(many ? `${esc(A.name)}, ${T.atk.length} hits` : `${esc(A.name)}, ${T.total} ATK`) + (many ? howMulti(T) : '') + `<p class="tapb">${many ? '' : `Tap or drag cards from your hand to block.${dr ? ' Defence Reactions get played right after blocks.' : ''}`}${A.gc !== null ? ` Guard Crush ${A.gc}: ${A.gc} at most.` : ''}${C[A.name] && /On hit|on hit|hits/.test(C[A.name].t) ? ' A full block stops its on hit effect.' : ''}</p>${card(S, u.blk[0]) ? '' : (r.t.sting ? '<p class="dim">Bite is adding 1 damage if it hits.</p>' : '')}` + note() + (rx.length ? `<div class="rxs">${rx.map((i) => `<p><b>${esc(S.name[i])}</b> plays after blocks.${q.hand.includes(i) ? btn('Block with it instead', 'asblock:' + i, { cls: 'q' }) : ''}</p>`).join('')}</div>` : '') + btn(did ? (T.dmg ? `${Did}, take ${T.dmg}` : `${Did}, stop it all`) : `Don’t block, take ${T.dmg}`, 'go', { cls: 'main' }) + (inst ? instants() : '');
  }
  if (h === 'react' && st.none) return h2(S.at ? `${tally(S).dmg || 'Nothing'} getting through` : esc(S.ac.name)) + '<p class="dots" aria-hidden="true"><i></i><i></i><i></i></p>';
  if (h === 'react') {
    const X = S.at || S.ac, own = X.by === p, T = S.at ? tally(S) : null, l = [...q.hand, ...q.wall.filter(isWallCard).map((w) => w.id)].filter((c) => !whyNot({ do: 'play', c }));
    if (X.kind === 'end' && !own && !X.stack.length) return h2(`${rv}’s turn is ending`) + '<p>You can play an Instant first.</p>' + note() + powers(false, true) + btn('Let it end<kbd>Space</kbd>', 'pass', { cls: 'main', k: 'pass' });
    return h2(S.at ? (own && T.dmg ? `${T.dmg} getting through` : T.dmg ? `${T.dmg} coming through` : 'Fully blocked') : `${esc(X.name)}`) + `<p>${X.stack.length && X.stack.at(-1).by !== p ? `${rv} played ${esc(X.stack.at(-1).name)}. ` : ''}${l.length ? 'Tap a lit card to answer, or let it go.' : 'You can answer with your hero or your Memory, or let it go.'}</p>` + note() + powers(false, true) + btn(own ? (T ? (T.dmg ? 'Let it hit' : 'Leave it') : 'Carry on') + '<kbd>Space</kbd>' : S.at ? (T.dmg ? `Take ${T.dmg}<kbd>Space</kbd>` : 'Done<kbd>Space</kbd>') : 'Let it happen<kbd>Space</kbd>', 'pass', { cls: 'main', k: 'pass' }) + (st.kind === 'lesson' ? '' : btn(small() ? 'Stop asking' : 'Stop asking until this is over', 'quiet', { cls: 'quiet' }));
  }
  return pickPanel(d);
}
const instants = () => { const { S, q } = G(); return `<div class="cps">${q.hand.filter((c) => !whyNot({ do: 'play', c })).map((c) => btn(`Play ${esc(S.name[c])}`, 'inst:' + c, { cls: 'cp', card: S.name[c] })).join('')}</div>`; };
function price(k, link) { return `<span class="pr">${cost(k.pips || [], 15)}${rec(14).repeat((k.rec || 0) + (link ? k.link || 0 : 0))}</span>`; }
function powers(any, reacting) {
  const { S, p, q } = G(), w = win(), l = POWERS[q.hero].filter((x) => (reacting ? x.re || x.inst : !x.re || x.use)).map((x) => { const no = whyNot({ do: 'hero', a: x.a }), k = quote(S, p, { do: 'hero', a: x.a }, w); return { x, no, k }; }).filter((y) => !reacting || !y.no); if (small()) l.sort((a, b) => !!a.no - !!b.no);
  const ma = q.mem.filter((c) => MEMORY[S.name[c]] && !whyNot({ do: 'mem', c }));
  void any; return (l.length || ma.length ? `<div class="pws">${l.map(({ x, no, k }) => btn(`<span><b>${x.n}</b>${x.sup ? '<i>Super</i>' : ''}${price({ pips: k.pips, rec: x.sup ? 2 : k.rec })}</span><small>${esc(x.t)}</small>`, 'power:' + x.a, { off: !!no, cls: 'pw ' + (x.sup ? 'su' : ''), k: 'hp' + x.a })).join('')}${ma.map((c) => btn(`<span><b>◆ ${esc(S.name[c])}</b>${price(quote(S, p, { do: 'mem', c }, w))}</span><small>${esc(C[S.name[c]].t.split('◆ ')[1])}</small>`, 'memo:' + p + ':' + c, { cls: 'pw', k: 'ma' + c, card: S.name[c] })).join('')}</div>` : '');
}
const optRow = (o, on, a) => btn(`${o.n ? art(o.n) : o.e ? el(o.e, 24) : ''}<span><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</span>`, a, { on, cls: 'row', card: o.n || '' });
function movePanel() {
  const { S, p, q } = G(), u = st.u, a = u.a, n = a.do === 'hero' ? power(S, p, a.a).n : S.name[a.c], c = a.do === 'hero' ? null : C[n], bk = btn('Never mind', 'back');
  if (u.q) return h2(esc(n)) + `<p>${esc(u.q.title)}</p>` + note() + `<div class="rows">${u.q.opts.map((o, i) => optRow(o, u.q.multi ? u.multi.includes(o.v) : undefined, 'opt:' + i)).join('')}</div>` + (u.q.multi !== undefined ? btn(u.q.key === 'vent' ? `Cyclone Cut for ${4 + 3 * u.multi.length}` : u.multi.length ? `Set ${plural(u.multi.length, 'card')}` : 'Set nothing', 'optdone', { cls: 'main' }) : '') + bk;
  const k = u.k, more = k.pips.length || k.rec;
  if (linking()) return h2('Chain Link') + note() + `<p>Your fighter is rested. Spend ${k.link} Memory to stand up and go again with <b>${esc(n)}</b>.</p>` + (more ? `<p class="dim">You’ll pay for ${esc(n)} next.</p>` : '') + `<div class="cps">${q.mem.filter((i) => i !== a.c && i !== a.burn).map((i) => chip(i, u.link.includes(i), 'payb:' + i)).join('')}</div>` + btn((u.link.length < k.link ? 'Pick a Memory card' : 'Chain Link') + '<kbd>Space</kbd>', 'go', { cls: 'main', off: u.link.length < k.link }) + bk;
  const bad = unpaid(), kinds = { a: 'Attack', b: 'Throw it', m: 'Play it' }, tot = k.rec;
  return h2(esc(n)) + (k.link ? '<p class="done">Chain Link paid. Now pay for the card.</p>' : '') + (c ? `<div class="mt1">${small() ? text(n) : ''}</div>` : `<p>${esc(power(S, p, a.a).t)}</p>`) + note() + (k.pips.length ? `<p class="pay"><b>Pitch</b> ${cost(k.pips, 18)} ${u.pitch.map((i) => `<span class="cn" data-card="${esc(S.name[i])}">${esc(S.name[i])}</span>`).join(', ')}</p>` : '') + (k.link === 0 ? '<p class="pay">This Chain Links for free.</p>' : '') + (tot && !pitched() ? `<p class="pay dim">After that, Recovery ${k.rec}.</p>` : tot ? `<p class="pay"><b>Recovery ${k.rec}</b> ${rec(18)} ${tot === 1 ? 'This card goes' : 'These go'} to the bottom of your deck.</p><div class="cps">${funds().map((i) => chip(i, u.back.includes(i), 'payb:' + i)).join('')}</div>` : '')
    + (!k.pips.length && !tot && k.link === null ? '<p class="pay">It’s free.</p>' : '') + btn(bad ? esc(bad) : c ? (a.do === 'mem' ? 'Use it' : kinds[c.k] || 'Play it') + '<kbd>Space</kbd>' : 'Do it<kbd>Space</kbd>', 'go', { cls: 'main', off: !!bad }) + bk;
}
function pickPanel(d) {
  const { S, q } = G(), u = st.u, N = (i) => S.name[i], one = d.max === 1 && d.min === 1, from = d.loose ? d.from.filter(d.loose) : d.from;
  const l = from.map((i) => (d.type === 'opt' ? { v: i, t: d.labels[i] } : d.type === 'wall' ? { v: i, t: N(q.wall[i].id), n: N(q.wall[i].id) } : { v: i, t: N(i), n: N(i), s: d.order && u.v.includes(i) ? ['Top card', 'Second', 'Third'][u.v.indexOf(i)] : typeOf(C[N(i)]) }));
  return h2(esc(d.why)) + `<p>${esc(d.text)}</p>` + note() + `<div class="rows">${l.map((o) => optRow(o, u.v.includes(o.v), 'pick:' + o.v)).join('') || '<p class="dim">Nothing fits.</p>'}</div>` + (one ? '' : btn(u.v.length ? d.order ? 'Put them back like this' : `Go with ${u.v.length === 1 ? 'this' : 'these ' + u.v.length}` : d.may ? 'Skip it' : d.order ? 'Pick the top card' : `Pick ${d.min}`, 'go', { cls: 'main', off: u.v.length < d.min }));
}

// ---------- the other pages
const heroTile = (id, a, on, o = {}) => { const d = decks().find((x) => x.id === id), h = HEROES[d.deck.hero]; return btn(`${crest(d.deck.hero)}<span><b>${esc(d.name)}</b><small>${o.own ? h.n : h.cls}, ${'★'.repeat(h.star)}${'☆'.repeat(3 - h.star)}</small><small>${esc(h.line)}</small></span><span class="els">${[...h.el].map((e) => el(e, 18)).join('')}</span>`, a + id, { on, cls: 'hero', k: a + id }); };
const picker = (a, cur, leg) => `<fieldset class="heroes"><legend>${leg}</legend>${decks().map((d) => heroTile(d.id, a, cur === d.id, { own: st.mine.includes(d) })).join('')}${a === 'rdeck:' ? btn('<span><b>Surprise me</b><small>Whoever suits them</small></span>', 'rdeck:any', { on: cur === 'any', cls: 'hero any' }) : ''}</fieldset>`;
const taught = () => store.get('lessons', []);
// ---------- the story, one line at a time
// Once you've had a lesson, the story runs straight past it.
const reading = () => { const s = SCENES[st.story.id]; return s.then === 'home' || (taught().includes(LESSONS[s.then].id)); };
const hands = () => { const h = store.get('hands', 'F'); return HANDS[h] ? h : 'F'; };
function storyView() {
  const { id, i } = st.story, f = frame(id, i, hands()), was = i ? frame(id, i - 1, hands()) : { on: [] };
  const folk = f.on.map((k, n) => `<div class="${n ? 'r' : 'l'} ${f.on.length === 1 ? 'solo' : ''} ${k === 'champ' ? 'ghost' : ''} ${f.at === 'flash' ? '' : k === f.who ? 'talk' : 'hush'} ${was.at === f.at && was.on[n] === k ? '' : 'new'}">${person(k, k === f.who ? f.mood : 'calm')}</div>`).join('');
  return `<div class="vn at-${f.at} ${was.at === f.at ? '' : 'cut'}">${PLACES[f.at](hands())}<div class="folk" aria-hidden="true">${folk}${f.thing ? `<div class="thing ${was.thing === f.thing ? '' : 'new'}">${THINGS[f.thing]()}</div>` : ''}</div>
    <div class="vtop">${i ? btn('Back', 'unsay') : '<span></span>'}${f.end ? '' : btn(reading() ? 'Close the story' : 'Skip to the fight', reading() ? 'home' : 'skip')}</div>
    <div class="talkbox ${f.who ? '' : 'told'}" ${f.who ? `style="${tint(f.who)}"` : ''}>${f.who ? `<p class="nm"><b>${nameOf(f.who)}</b></p>` : ''}<p class="ln" aria-live="polite" aria-label="${esc(f.t)}">${f.t.split(' ').map((x, n) => `<span style="animation-delay:${n * 26}ms" aria-hidden="true">${esc(x)}</span>`).join(' ')}</p>
      ${f.ask ? `<div class="faces">${Object.keys(HANDS).map((h) => btn(`${handPic(h)}<span>${HANDS[h]}</span>`, 'hands:' + h)).join('')}</div>` : btn(f.end ? (reading() && SCENES[id].next ? 'Keep reading' : SCENES[id].last) : 'Next', 'say', { k: 'say', cls: f.end ? 'main' : 'more2' })}</div></div>`;
}
const views = {
  story: storyView,
  home() {
    const s = store.get('match', null), done = taught(), nx = LESSONS.findIndex((l) => !done.includes(l.id));
    return `<div class="home"><header class="open"><div class="sky" aria-hidden="true">${PLACES.gym()}</div><div class="gang" aria-hidden="true">${['brie', 'drew', 'anne'].map((k) => `<span>${person(k, k === 'brie' ? 'glad' : 'calm')}</span>`).join('')}</div>
      <div class="pitch"><h1>Muscle Memories</h1><p class="lead">Last night you beat a champion who had never lost. This morning nobody remembers it, not even you.</p><p class="q">${s ? 'Your duel is right where you left it.' : nx === 0 ? 'It’s a card game for two. New here? Learn the basics first.' : 'It’s a card game for two.'}</p>
      <div class="cta">${s ? btn('Back to your duel', 'resume', { cls: 'main big' }) : ''}${btn('Learn the basics', 'lesson:0', { k: 'learnplay', cls: nx === 0 && !s ? 'main big' : 'big' })}${btn('Play a rival', 'practice', { cls: nx !== 0 && !s ? 'main big' : 'big' })}${btn('Play a person', 'online', { cls: 'big' })}</div></div></header>
      <nav class="more">${btn('How to play', 'help')}${btn('Cards and decks', 'build')}${btn('Read the full story', 'story:intro')}</nav>
      <section class="roster"><h2>Fighters</h2><div>${HK.map((h) => btn(`${crest(h)}<b>${esc(HEROES[h].n)}</b><small>${HEROES[h].cls}</small><span class="els">${[...HEROES[h].el].map((e) => el(e, 18)).join('')}</span>`, 'meet:' + h, { cls: 'fig' })).join('')}</div></section>
      ${done.length ? `<p class="less">Lessons: ${LESSONS.map((l, i) => `<button class="lk" data-a="lesson:${i}" data-k="ls${i}">${esc(l.name)}${done.includes(l.id) ? ', done' : ''}</button>`).join(' ')}</p>` : ''}<p class="fine">Rules ${VERSION.split('.')[0]}${SITE ? '. <a href="classic/">Memento and Nostalgia, in the older version</a>' : ''}</p>${notice()}</div>`;
  },
  learn: () => learn(false),
  practice: () => `<div class="set"><h1>Play a rival</h1><fieldset class="rivals"><legend>Who’s across the table?</legend>${Object.entries(RIVALS).map(([k, r]) => btn(`<b>${r.n}</b><em>${r.level}</em><small>${r.line}</small>`, 'who:' + k, { on: st.who === k, cls: 'rvl' })).join('')}</fieldset><p class="dim">They all play by the same rules as you, and they can’t see your hand. Win twice and you’ll move up to the next one.</p>${picker('deck:', deckNow().id, 'You’re playing')}${picker('rdeck:', st.rdeck, 'They’re playing')}<div class="bb stick">${btn('Flip for who goes first', 'startbot', { cls: 'main big' })}${btn('Back', 'home', { cls: 'big' })}</div>${notice()}</div>`,
  online: () => { const t = st.table; return `<div class="set"><h1>Play a person</h1>${t === undefined ? '<p>Checking the line…</p>' : t === null ? `<p>This page can’t carry a game between two people from where you’ve opened it. You can still play a rival.</p>${btn('Play a rival', 'practice', { cls: 'main' })}` : `
    <p>You both need to be here at the same time. ${SITE ? 'Your browsers connect straight to each other.' : 'They need this page shared with them, and permission to edit it.'}</p><label class="fl">Your name<input id="name" maxlength="24" autocomplete="nickname" value="${esc(st.name)}" placeholder="What should they call you?"></label>${picker('deck:', deckNow().id, 'You’re playing')}
    <div class="two"><section><h2>Start a game</h2><p>You get a code to send them. They call the coin.</p>${btn('Get a code', 'host', { cls: 'main', off: !!st.busy })}</section>
    <section><h2>Join one</h2><label class="fl">The code they sent<input id="code" maxlength="60" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(st.code)}"></label><p>Call the coin:</p><div class="bb">${btn('Heads', 'call:heads', { on: st.call === 'heads' })}${btn('Tails', 'call:tails', { on: st.call === 'tails' })}</div>${btn('Sit down', 'join', { cls: 'main', off: !!st.busy })}</section></div>`}
    ${st.busy ? `<p>${esc(st.busy)}</p>` : ''}${note()}${btn('Back', 'home')}${notice()}</div>`; },
  waiting: () => `<div class="set midv"><h1>${st.match.stuck ? 'That didn’t work' : 'Waiting for your rival'}</h1>${st.match.stuck ? `<p>${esc(st.match.stuck)}</p>` : st.match.seat ? '<p>You’re in. Your half of the coin is on its way to them.</p>' : `<p>Send them ${SITE ? 'the link, or ' : ''}this code. They open this page, choose Play a person and type it in.</p><p class="code">${esc(st.code)}</p><div class="bb">${SITE ? btn('Copy an invite link', 'invite', { cls: 'main' }) : ''}${btn('Copy the code', 'copy', { cls: SITE ? '' : 'main' })}</div><p class="dim">Keep this page open.</p>`}${st.status ? `<p class="warn">${esc(st.status)}</p>` : ''}${st.note ? `<p>${esc(st.note)}</p>` : ''}${btn('Give up on this game', 'drop')}</div>`,
  coin: () => `<div class="set midv coinv"><h1 id="ct" aria-live="polite">${st.match ? 'It’s in the air' : 'Call it'}</h1><div class="stage"><div class="toss"><div class="coin">${Array.from({ length: 9 }, (_, i) => `<i style="transform:translateZ(${i - 4}px)"></i>`).join('')}<b class="hd2">${el('F', 64)}<span>Heads</span></b><b class="tl">${el('V', 64)}<span>Tails</span></b></div></div><div class="shade"></div></div><p id="cs">${st.match ? '' : 'Win it and you go first.'}</p><div class="bb" id="cb">${st.match ? '' : btn('Heads', 'flipbot:heads', { cls: 'main big' }) + btn('Tails', 'flipbot:tails', { cls: 'main big' })}</div></div>`,
  table: tableView, build: buildView,
};
const LV = () => LEVELS.find((l) => l.id === st.level) || LEVELS[0];
const learn = (inSheet) => `<div class="learn"><header><h1>How to play</h1>${inSheet ? btn('Close', 'close') : btn('Back', 'home')}</header><nav class="tabs">${LEVELS.map((l) => btn(`${l.name}<small>${l.line}</small>`, 'level:' + l.id, { on: LV().id === l.id })).join('')}</nav>${inSheet ? '' : `<div class="bb play1">${LESSONS.map((l, i) => (l.stage === LEVELS.indexOf(LV()) + 1 ? btn(l.stage === 3 ? `Play it: ${l.name}` : 'Learn it by playing', 'lesson:' + i, { k: 'ls' + i, cls: l.stage === 3 ? '' : 'main' }) : '')).join('')}</div>`}<article>${LV().html.replace(/\{\{(.+?)\}\}/g, (_, n) => `<span class="pc" data-card="${n}" tabindex="0">${face(n)}</span>`).replace(/\[\[(.)\]\]/g, (_, e) => (e === 'R' ? rec(18) : e === 'S' ? shield(3, 20) : el(e, 18)))}</article></div>`;
function heroSheet(h, p) {
  const H = HEROES[h]; return `<div class="hs">${crest(h, 'lg')}<div><h1>${H.n}</h1><p>${H.cls}. ${H.line}</p><p>${H.plan}</p><p class="woke">${WOKE[h]}</p><p class="cts"><span>Mettle ${METTLE}</span><span>Grasp ${H.grasp}</span><span>${[...H.el].map((e) => `${el(e, 16)} ${ELEMENTS[e]}`).join(' ')}</span></p></div></div>${h === 'drew' ? '<p><b>Blood.</b> While you have 3 or more cards in Memory, your attacks with Recovery and Remnant Edge get +1 ATK. At 4 or more you’re in <b>Blood Rage</b>: lose 2 Mettle at the start of your turn, and you can’t Shadowstep or play cards without Recovery.</p>' : h === 'cass' ? '<p><b>Blackout.</b> If your Memory is empty when your turn ends, attacks against you get +3 ATK until your next turn.</p>' : h === 'brie' ? '<p><b>Minions</b> have 3 life and enter resting. They go a little staler every time your turn ends. Rivals can attack them.</p>' : h === 'paul' ? '<p><b>Magnetize.</b> When you end your turn, pay 1 Memory to deal 1 damage and make their wall count 1 smaller for your Grabs.</p>' : h === 'art' ? '<p><b>Bombs</b> go off at the start of your turn when their fuse runs out, but never on your first turn. When one of your attacks connects, you may plant one from your wall. If a rival hits you, they can pass one back.</p>' : h === 'ari' ? '<p><b>Blade.</b> While you have it, your attacks get +1 ATK. You lose it when one of them is fully blocked.</p>' : '<p><b>Tether.</b> Chain Links cost 1 less for both of you, and a lot of your cards get better.</p>'}<dl class="pwl">${POWERS[h].map((x) => `<div><dt>${x.n}${x.sup ? '<i>Super, 2 Memory</i>' : ''}</dt><dd>${esc(x.t)}</dd></div>`).join('')}</dl><div class="bb">${p === undefined ? btn(`Play as ${first(h)}`, 'playas:' + h, { cls: 'main' }) : ''}${btn('Close', 'close', { cls: p === undefined ? '' : 'main' })}</div>`;
}
function buildView() {
  const e = st.edit, d = e.deck, bad = deckProblems(d), count = (n) => d.cards.filter((x) => x === n).length, H = HEROES[d.hero];
  const pool = NAMES.filter((n) => !notFor(n, d.hero)), tabs = ['In your deck', 'All', ...[...H.el].map((x) => ELEMENTS[x]), 'Other elements'], f = tabs.includes(st.filter) ? st.filter : 'All';
  const l = pool.filter((n) => (f === 'All' ? true : f === 'In your deck' ? count(n) : f === 'Other elements' ? missing(n, d.hero) : [...C[n].e].some((x) => ELEMENTS[x] === f)));
  const groups = [['a', 'Attacks'], ['g', 'Grabs'], ['b', 'Bombs'], ['m', 'Minions'], ['ct', 'Actions and Staves'], ['i', 'Instants'], ['dxr', 'Reactions']];
  return `<div class="build"><header><label class="fl">Deck name<input id="dname" maxlength="30" value="${esc(e.name)}"></label><p class="cnt ${d.cards.length === DECK ? 'ok' : ''}"><b>${d.cards.length}</b> of ${DECK} cards</p><div class="bb">${btn('Save', 'savedeck', { cls: 'main' })}${st.mine.some((x) => x.id === e.id) ? btn('Delete', 'deldeck') : ''}${btn('Back', 'home')}</div></header><p class="msg">${bad.length ? esc(bad[0]) : 'It’s ready to play.'}${st.note ? ' ' + esc(st.note) : ''}</p>
    <nav class="hps" aria-label="Fighter">${HK.map((h) => btn(`${crest(h)}<span>${first(h)}</span>`, 'dhero:' + h, { on: d.hero === h, cls: 'hp' })).join('')}</nav><p class="dim">Up to ${COPIES} of each. Generic and ${H.cls} cards only. Generics cost the same for everyone. ${(() => { const x = pool.find((n) => missing(n, d.hero) && C[n].s); return x ? `${esc(x)} is ${[...C[x].e].map((k) => ELEMENTS[k]).join(' and ')}, which isn’t one of ${first(d.hero)}’s elements, so it costs one more card to pitch. Every ${H.cls} card like that does.` : ''; })()}</p>
    <div class="bb">${btn(`Fill it with ${first(d.hero)}’s kit`, 'fill')}${btn('Empty it', 'empty')}</div><nav class="tabs" aria-label="Which cards to show">${tabs.map((t) => btn(t, 'filter:' + t, { on: f === t })).join('')}</nav>
    ${groups.map(([ks, title]) => { const g = l.filter((n) => ks.includes(C[n].k)); return g.length ? `<h2>${title}</h2><div class="lib">${g.map((n) => { const k = count(n); return `<div class="lc ${k ? 'has' : ''}" data-card="${esc(n)}" tabindex="0">${face(n)}<span class="ct">${btn('−', 'less:' + n, { off: !k, label: `One fewer ${n}` })}<b aria-label="${k} in the deck">${k}</b>${btn('+', 'more:' + n, { off: k >= COPIES, label: `One more ${n}` })}</span></div>`; }).join('')}</div>` : ''; }).join('')}</div>`;
}
// After a loss to a rival: what cost you the duel, and one thing to try, taken from what happened.
function advice(S, me) {
  const rv = first(S.p[1 - me].hero), foe = 1 - me, turns = new Set(S.log.filter((l) => l.who === me).map((l) => l.turn)).size, n = (p, x) => S.log.filter((l) => l.p === p && x.test(l.t)).length;
  let open = 0, openN = 0, taken = 0, mine = 0, rage = 0, blocked = false, top = null; for (const l of S.log) {
    if (/^\{P\} attacked with| attacked\.$|^\{P\} used /.test(l.t)) blocked = false; if (l.p === me && /blocked with/.test(l.t)) blocked = true; const x = /^(.+) hit for (\d+)\.$/.exec(l.t), y = /took (\d+) from Blood Rage/.exec(l.t); if (y && l.p === me) rage += +y[1]; const z = /took (\d+) from (?!Blood Rage)(.+)\.$/.exec(l.t); if (z && l.p === me) { taken += +z[1]; if (!top || +z[1] > top.d) top = { n: z[2], d: +z[1] }; } if (!x) continue;
    if (l.p === me) mine++; else { taken += +x[2]; if (!top || +x[2] > top.d) top = { n: x[1], d: +x[2] }; if (!blocked) { open += +x[2]; openN++; } }
  }
  const links = n(me, /Chain Linked/), sets = n(me, /set (a|\d+) card/), atks = n(me, /attacked with/);
  const say = rage >= 6 ? `Blood Rage cost you ${rage} Mettle. Before you end a turn, spend Memory until you have 3 cards or fewer there.`
    : openN > 1 && open >= taken / 2 ? `${plural(openN, 'hit')} got through without a blocker, for ${open} damage. You draw back up every turn, so block with the cards you don’t need.`
    : atks < turns * 1.2 && !links ? 'You never used Chain Link. When an attack gets through, spend 1 Memory to attack again in the same turn.'
    : sets < turns / 3 ? 'Before you end your turn, set a card in your wall. You draw back up afterwards, so it’s an extra card every turn.'
    : top && top.d >= 6 ? `${top.n} hit you for ${top.d}. Keep a Defence Reaction for attacks like that. You play it after you block.`
    : `You landed ${plural(mine, 'attack')}. Look for attacks with Guard Crush, because ${rv} can’t block those with many cards.`; void foe;
  return `<div class="advice"><p>${rv} did ${taken} damage to you.</p><p><b>Try this next time</b></p><p>${esc(say)}</p></div>`;
}
function overSheet() {
  if (st.kind === 'lesson') {
    const m = st.match, on = st.path, done = taught(), more = LESSONS.map((l, i) => ({ l, i })).filter(({ l }) => l.stage === 3 && !done.includes(l.id)), big = 'main big';
    const next = m.L.stage === 1 ? btn('Learn more: Basics', 'lesson:1', { k: 'nextpart', cls: 'big' }) : more.length ? `<div class="picks"><p><b>${m.L.stage === 2 ? 'Or learn more. Pick any of these' : 'More short lessons'}</b></p>${more.map(({ l, i }) => btn(`<b>${l.name}</b><small>${l.line}</small>`, 'lesson:' + i, { k: 'ls' + i, cls: 'pick3' })).join('')}</div>` : '';
    return `<div class="over"><h1>${m.L.stage === 3 ? 'Lesson done' : `${m.L.name} done`}</h1>${quoted(m.L.by, m.L.done)}<div class="bb">${on ? btn('Keep reading', 'story:' + on, { k: 'nextpart', cls: big }) + btn('Play now', 'firstgame', { k: 'fullgame', cls: 'big' }) : btn('Play now', 'firstgame', { k: 'fullgame', cls: big }) + (m.L.stage === 1 ? next : '')}</div>${on || m.L.stage === 1 ? '' : next}<div class="bb">${btn('Back to the start', 'home')}</div></div>`;
  }
  const { m, S, r } = G(), won = S.win === m.seat, rv = first(r.hero), W = RIVALS[st.who], up = st.kind === 'bot' && won && st.up;
  return `<div class="over">${crest(S.p[S.win].hero, 'lg')}<h1>${won ? 'You win' : `${esc(rv)} wins`}</h1><p>${S.how === 'concede' ? (won ? `${esc(r.name)} left the table.` : 'You gave this one up.') : `K.O. on turn ${S.turn}, with ${Math.max(0, S.p[S.win].mettle)} Mettle left.`}</p>${st.kind === 'bot' && !won && S.how !== 'concede' ? advice(S, m.seat) : ''}${up ? `<p class="moveup"><b>You’ve beaten ${RIVALS[up].n} twice.</b> Next up is ${W.n}, on ${W.level}. You can change that whenever you like.</p>` : st.kind === 'bot' && won && NEXT[st.who] && st.foe === st.who ? `<p class="dim">Beat ${W.n} once more and you’ll move up to ${RIVALS[NEXT[st.who]].level}.</p>` : ''}${st.kind === 'bot' ? '' : `<p class="dim">${m.checked === null ? 'Waiting for their deck so we can check it.' : m.checked === '' ? 'Both decks opened and checked. Every card was real.' : `Their deck didn’t check out. ${esc(m.checked)}`}</p>`}<div class="bb">${st.kind === 'bot' ? btn(up ? `Play ${W.n}` : 'Play again', 'again', { cls: 'main big' }) + btn('Change fighters', 'practice', { cls: 'big' }) : btn('Another game', 'online', { cls: 'main big' })}${st.kind === 'bot' && st.marks.length ? btn('Undo my last move', 'undo', { cls: 'big' }) : ''}${btn('Look at the table', 'close', { cls: 'big' })}${btn('Back to the start', 'home', { cls: 'big' })}</div></div>`;
}

// What the magic line joins right now (aim.js): the card or fighter you picked, and what on the table you could pick next. Never a button in the panel.
const LINE = { F: ['#FF9A6B', '#B5341F'], E: ['#A3DB82', '#39742A'], A: ['#C9D9E8', '#56636F'], W: ['#82BBFF', '#245C9C'], V: ['#B7A2FF', '#4B3A86'], P: ['#DDA2FF', '#6B3AA6'], '': ['#F0CF8A', '#8A6114'] };
const dark = () => parseInt(getComputedStyle(document.body).color.match(/\d+/)[0], 10) > 128;      // light words mean a dark table
function aiming() {
  const d = st.match?.g?.d; if (st.view !== 'table' || !d || !mine() || G().S.win !== null) return null;
  const { S, p, q } = G(), u = st.u, h = phase(), at = (k) => `#app [data-k="${k}"]`, night = dark();
  const where = (id) => { const i = q.wall.findIndex((w) => w?.id === id); return at(q.hand.includes(id) ? 'hd' + id : i >= 0 ? 'wl' + i : 'mm' + id); };
  const line = (from, to, n, done, step = '') => ({ key: [S.n, h, step, from].join('|'), from: [from], to, done, light: !night, tint: LINE[C[n]?.e[0] || ''][night ? 0 : 1] });
  if (h === 'end') return u.set === null ? null : line(where(u.set), '.sethere', S.name[u.set]);
  if (h === 'move') {
    const a = u.a, from = a.do !== 'hero' ? where(a.c) : a.a === 'bite' && a.at !== undefined ? at('wl' + a.at) : at('pt' + p), n = a.do === 'hero' ? '' : S.name[a.c];
    if (u.q) return u.q.opts.some((o) => o.slot !== undefined || o.id !== undefined || u.q.key === 'b') ? line(from, '.slot.lit,.pt.lit,.bomb.lit,.mc.lit:not(.on),.hand .card.lit:not(.on)', n, '', u.q.key) : null;
    if (linking()) return u.link.length < u.k.link ? line(from, '.mem.mine .mc.lit:not(.on)', n, '', 'link') : line(from, '', n, at('mm' + u.link.at(-1)), 'link');
    if (!pitched()) return line(from, '.hand .card.lit:not(.on)', n, '', 'pitch');
    if (u.back.length < u.k.rec) return line(from, '.mem.mine .mc.lit:not(.on)', n, '', 'rec');
    return S.at || S.ac ? line(from, '', n, '.mid .main', 'go') : line(from, '.playhere', n, '', 'go');
  }
  if (h === 'pick' && ['hand', 'any', 'wall', 'mem', 'theirmem', 'bomb'].includes(d.type) && u.v.length < d.max) {      // a card that asks you to choose something on the table
    const n = esc(d.why), from = [`.mid [data-card="${n}"]`, `.side.me [data-card="${n}"]`, at('pt' + p)].find((x) => [...document.querySelectorAll(x)].some((e) => e.offsetWidth)); return from ? line(from, '.slot.lit:not(.on),.bomb.lit,.mc.lit:not(.on),.hand .card.lit:not(.on)', d.why) : null;
  }
  return null;
}
// Called after every draw. If the game moved on, or the same card has another step to go, the choice was made. If not, you changed your mind.
function aimLine() { const n = st.match?.g?.S.n, s = aiming(); aim.set(s, s || n !== st.aimed ? 'hit' : ''); st.aimed = n; }

// ---------- drawing
let holding = false, drag = null;
// Change only what's different, so whatever is under the mouse stays put and keeps its hover, its click and its motion.
const keyOf = (e) => (e.nodeType === 1 ? e.dataset.k || e.dataset.m || e.dataset.i || '' : '');
function patch(a, b) {
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; } if (a.classList.contains('peek')) return;
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name)) a.removeAttribute(x.name); for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value) { a.setAttribute(x.name, x.value); if (x.name === 'value' && a.tagName === 'INPUT') a.value = x.value; }
  if (a.innerHTML !== b.innerHTML) morph(a, b);
}
function morph(a, b) {
  const want = new Set([...b.childNodes].map(keyOf).filter(Boolean)), old = new Map(); for (const c of [...a.childNodes]) { const k = keyOf(c); if (!k) continue; if (want.has(k) && !old.has(k)) old.set(k, c); else c.remove(); }
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = keyOf(n); let m = null; if (k) { m = old.get(k) || null; old.delete(k); } else { m = cur; while (m && keyOf(m)) m = m.nextSibling; } if (m && m.nodeName !== n.nodeName) { if (k) { if (m === cur) cur = cur.nextSibling; m.remove(); } m = null; }
    if (!m) { a.insertBefore(n, cur); continue; } if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur); patch(m, n);
  }
  while (cur) { const x = cur.nextSibling; cur.remove(); cur = x; }
}
function draw() {
  if (drag?.e) { drag.late = true; return; }                    // never under a card in the air
  // during the ending, a draw would put back the cards that are flying
  if (holding || (finale.on && st.view === 'table')) return; const m = st.match; if (m?.g && st.view === 'table' && (st.un !== m.g.S.n || st.asks !== m.asks)) fresh();
  const f = document.activeElement, k = f?.dataset?.k, id = f?.id, sel = f?.selectionStart, sc = {}; app.querySelectorAll('[data-scroll]').forEach((e) => { sc[e.dataset.scroll] = [e.scrollTop, e.scrollHeight - e.clientHeight - e.scrollTop < 40]; });
  if (m?.g && st.painted !== m) { st.painted = m; fetchArt([...Object.keys(C).filter((n) => m.g.S.p.some((x) => HEROES[x.hero].deck.includes(n))), ...(m.deck?.cards || [])]); }
  if (['home', 'practice', 'online'].includes(st.view)) games.told();
  const was = before(app), h = st.view === 'table' ? phase() : ''; app.className = `v-${st.view} h-${h}` + (st.kind === 'lesson' ? ' lesson' : '') + (h && st.setup ? ` setup s${st.setup.i}` : '') + (st.drawn !== st.view ? ' enter' : ''); const same = st.drawn === st.view && st.view !== 'story'; st.drawn = st.view; if (same) { const t = document.createElement('template'); t.innerHTML = views[st.view](); morph(app, t.content); } else app.innerHTML = views[st.view]();
  app.querySelectorAll('[data-scroll]').forEach((e) => { const s = sc[e.dataset.scroll]; if (e.dataset.scroll === 'log') e.scrollTop = !s || s[1] ? 1e6 : s[0]; else if (s && st.lastDo === st.un + h) e.scrollTop = s[0]; }); st.lastDo = st.un + h; st.logged = st.view === 'table' ? m.g.S.log.length : Infinity;
  if (id && $('#' + id) && /name|code/.test(id)) { const e = $('#' + id); e.focus({ preventScroll: true }); try { e.setSelectionRange(sel, sel); } catch { /* not a text field */ } } else if (k) (app.querySelector(`[data-k="${CSS.escape(k)}"]`) || $('.tip .b.main') || $('.do .b.main'))?.focus?.({ preventScroll: true });
  const ended = st.view === 'table' && (st.kind === 'lesson' ? m?.done : m?.over), justOver = ended && !st.over; if (st.view === 'table' && m?.g && !ended) st.lived = m;
  if (!justOver && sheet.dataset.kind === 'over' && !sheet.hidden) sheet.firstElementChild.innerHTML = overSheet();
  fit(); paintPeek(); after(app, was, { S: st.view === 'table' && !(st.setup?.i < LAST) ? m?.g?.S : null, me: m?.seat, d: st.setup || (st.kind === 'lesson' && m?.step?.hello) ? null : m?.g?.d });
  if (justOver) { st.over = true; clearTimeout(st.ending); st.ending = setTimeout(() => st.over && st.match === m && ending(m), Math.max(700, motion.left + (motion.off ? 600 : 750))); }
  if (st.kind === 'lesson' && st.view === 'table') for (const x of m.done || !m.shown ? [] : m.keys) app.querySelectorAll(`[data-k="${CSS.escape(x)}"]`).forEach((e) => { e.classList.add('glow'); if (e.closest('.do') && !m.talking) e.scrollIntoView({ block: 'nearest' }); });
  if (st.view === 'table') { placeTip(); watch(); nudge(); } aimLine();
}
// The last hit has been shown, so celebrate or blow up (finale.js), and then open the end screen. A game that was already over when the page loaded goes straight there.
function ending(m) {
  const S = m.g.S, show = () => { if (st.match !== m || !st.over) return; draw(); open(overSheet, 'over'); }; if (st.lived !== m) return show(); if (!sheet.hidden) shut(); motion.clear();
  const won = st.kind === 'lesson' || S.win === m.seat; finale.play({ won, word: !won ? 'You lose' : S.win === m.seat ? 'You win' : 'Well done', tints: [...HEROES[S.p[m.seat].hero].el].map((e) => LINE[e][0]), done: show });
}
// On your own in a lesson: the glow comes back if you haven't found it after 15 seconds.
let nudging = null, nudged = '';
function nudge() { const m = st.match, k = st.kind === 'lesson' && !m.done && m.solo && !m.shown ? m.i + '|' + st.u.mode + st.u.pitch.length + st.u.blk.length : ''; if (k === nudged) return; nudged = k; clearTimeout(nudging); if (k) nudging = setTimeout(() => { if (st.match === m) { games.help(m); m.hint(); } }, 15000 + motion.left); }
// Card text either fits or stops at the end of a line, so nothing is cut through the middle.
const FITS = new Map();
function fit() {
  const l = [...app.querySelectorAll('.hand .tx, .xm .tx')].map((e) => { const c = e.closest('[data-card]'); return { e, key: `${c?.dataset.card}|${e.offsetWidth}|${e.offsetHeight}` }; }).filter((x) => x.e.offsetWidth);
  for (const { e, key } of l) { let v = FITS.get(key); if (v === undefined) { e.classList.remove('t1', 'cut'); v = ''; if (e.scrollHeight > e.clientHeight + 1) { e.classList.add('t1'); v = 't1'; if (e.scrollHeight > e.clientHeight + 1) v = 't1 cut'; } if (document.fonts?.status !== 'loading') FITS.set(key, v); e.classList.remove('t1'); } if (v) { e.classList.add(...v.split(' ')); if (v !== 't1') e.style.setProperty('--ln', Math.max(1, Math.floor(e.clientHeight / parseFloat(getComputedStyle(e).lineHeight)))); } }
}
document.fonts?.addEventListener?.('loadingdone', () => { FITS.clear(); if (st.view === 'table') draw(); });
// A new decision: forget half-made choices, and answer the questions that have only one answer.
function fresh() {
  const { S, m, d, q, p } = G(); const said = st.asks !== undefined && st.asks !== m.asks && m.refused !== null && m.refused === m.marks.at(-1) && !m.pending && !m.asked; st.asks = m.asks; st.un = S.n; st.at = performance.now(); st.note = said ? `${first(G().r.hero)} said no. Play on.` : ''; st.u = blank(); st.none = false; const e = S.ev.findLast((x) => x.t === 'result');
  if (S.ev.some((x) => x.t === 'turn')) st.last = ''; if (e) st.last = e.out ? `${esc(e.name)} was countered.` : e.full ? `${esc(e.name)} was fully blocked.` : `${esc(e.name)} hit for ${e.dmg}.`;
  const X = S.at || S.ac; if (st.hush !== X) st.hush = null; if (st.rxAt !== S.at) st.rx = []; if (!d || d.who !== m.seat || st.kind === 'lesson' || d.k === 'auto' || m.pending || m.asked) return;
  const later = (ans, ms) => setTimeout(() => { if (m.g.d === d && st.match === m) send(ans, true); }, ms);
  if (d.k === 'react' && S.at && st.rx.length) { const c = st.rx.shift(); if (!whyNot({ do: 'play', c })) { st.none = true; setTimeout(() => { if (m.g.d === d && st.match === m) { st.none = false; if (begin({ do: 'play', c }) && !st.u.q) act.go(); } }, 220); return; } }
  if (d.k === 'react') { const any = [...q.hand, ...q.wall.filter(isWallCard).map((w) => w.id)].some((c) => !whyNot({ do: 'play', c })) || q.mem.some((c) => MEMORY[S.name[c]] && !whyNot({ do: 'mem', c })) || POWERS[q.hero].some((x) => (x.re || x.inst) && !whyNot({ do: 'hero', a: x.a })); st.none = !any || st.hush; if (st.none) later({ do: 'pass' }, S.ac?.kind === 'end' ? 120 : 450); }
  if (d.k === 'pick') { const from = d.loose ? d.from.filter(d.loose) : d.from, only = !from.length ? (d.min ? null : []) : d.min === from.length && d.type !== 'peek' ? from : null; if (only) later({ v: only }, 350); } void p;
}
function send(a, auto) { if (!auto) sawTip(); const n = st.match.g?.history.length, bad = st.match.play(a, auto); if (bad) games.refused(st.match, bad); if (!bad && !auto && st.kind === 'bot') st.marks.push(n); if (bad) { st.note = bad; draw(); shake($('.do')); return false; } return true; }

// ---------- a closer look
let peeked = null;
let shown = null, away = 0, mouse = null;      // a card that turns up under a still mouse doesn't count as pointing at it
function paintPeek() { const e = $('.peek'); if (!e) return; if (!peeked) { e.hidden = true; return; } if (shown !== peeked || !e.firstChild) { shown = peeked; e.classList.toggle('note', peeked[0] === '¶'); e.innerHTML = peeked[0] === '¶' ? `<p>${esc(peeked.slice(1))}</p>` : big(peeked); } e.hidden = false; }
const spot = (t) => t.closest?.('[data-card]')?.dataset.card || null, note1 = (t) => { const s = t.closest?.('[data-say]')?.dataset.say; return s ? '¶' + s : null; };
app.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || drag?.e || (mouse && mouse.x === e.clientX && mouse.y === e.clientY && !peeked)) return; mouse = { x: e.clientX, y: e.clientY }; const n = spot(e.target) || note1(e.target); clearTimeout(away); if (n === peeked) return; if (n) { peeked = n; paintPeek(); } else away = setTimeout(() => { peeked = null; paintPeek(); }, 140); });
document.documentElement.addEventListener('pointerleave', () => { peeked = null; paintPeek(); });
app.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { peeked = spot(e.target); paintPeek(); } });
// Right-click opens a card large and keeps it open. On the table the browser's own menu never shows.
addEventListener('contextmenu', (e) => { const n = spot(e.target); if (!n && st.view !== 'table') return; e.preventDefault(); if (n && sheet.hidden && !holding && !touch()) openCard(n); });
const openNote = (t) => open(() => `<p>${esc(t)}</p>${btn('Close', 'close', { cls: 'main' })}`, 'card');
// A card up close. Point at a part of it, or tap it, and the line underneath says what it means.
const need1 = (c) => { const p = [...Array(c.s)].map(() => (c.c === 'G' ? '*' : c.e)); return c.s ? `Pitch ${need(p)} from your hand` : 'It’s free to play'; };
const KIND = { a: 'An attack. You play it on your turn, and your rival can block it.', g: 'A Grab. It can’t be blocked, but it misses if their wall has too many cards.', b: 'A bomb. It goes off when its fuse runs out.', m: 'A minion. It sits in your wall and attacks for you.', c: 'An Action. You play it on your turn.', t: 'A Staff. It stays in play.', i: 'An Instant. You can play it on either turn.', d: 'A Defence Reaction. You play it after you block, to stop more damage.', x: 'A Reaction. You play it to answer something your rival did.', r: 'An Attack Reaction. You play it during your own attack.' };
function zones(n) {
  const c = C[n], els = [...c.e].map((x) => ELEMENTS[x]).join(' and ');
  return [['ze', 'Its element', `${els}. You can pitch it to pay for ${els} symbols.`], ['zc', 'What it costs', `${need1(c)}.${c.r ? ` The arrow is Recovery: ${plural(c.r, 'card')} from your Memory ${c.r === 1 ? 'goes' : 'go'} under your deck.` : ''}`], ...(c.a !== undefined ? [['za', 'Its ATK', `${c.a} is how much damage it does${/Multi-hit/.test(c.t) ? ' with each hit' : ''}.`]] : []), ['zk', 'What kind of card it is', KIND[c.k] || KINDS[c.k] + '.'], ['zb', 'Its block', `It stops ${c.b} damage when you block with it.`]];
}
const openCard = (n) => { if (n[0] === '¶') return openNote(n.slice(1)); open(() => `<div class="one"><div class="zoom">${face(n, { cls: 'bigf' })}${zones(n).map(([k, l, t]) => `<button class="${k}" aria-label="${l}. ${esc(t)}" data-tell="${esc(t)}"></button>`).join('')}</div><p class="tellme" aria-live="polite">${touch() ? 'Tap' : 'Point at'} a part of the card to see what it means.</p>${(() => { const l = explain(n); return l.length ? `<dl class="exp">${l.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; })()}${btn('Close', 'close', { cls: 'main' })}</div>`, 'card'); };
for (const ev of ['pointerover', 'click', 'focusin']) sheet.addEventListener(ev, (e) => { const t = e.target.closest?.('[data-tell]'); if (t) $('.tellme', sheet).textContent = t.dataset.tell; });
let backTo = null;
function open(fn, kind) { if (sheet.hidden) backTo = document.activeElement?.dataset?.k; sheet.dataset.kind = kind; sheet.innerHTML = `<div class="box" role="dialog" aria-modal="true" tabindex="-1">${fn()}</div>`; sheet.hidden = false; app.inert = true; sheet.firstElementChild.focus(); }
function shut() { if (sheet.hidden) return; sheet.hidden = true; sheet.innerHTML = ''; app.inert = false; if (backTo) app.querySelector(`[data-k="${CSS.escape(backTo)}"]`)?.focus({ preventScroll: true }); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) shut(); });
// Space does the obvious thing. Escape backs out.
addEventListener('keydown', (e) => {
  if (e.key === 'Tab') st.keyed = true;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.closest?.('input') && st.view === 'table') { e.preventDefault(); undo(); return; }
  if (e.key === 'Escape') { if (!sheet.hidden) shut(); else if (st.view === 'table' && st.u.mode) act.back(); return; }
  if (e.key !== ' ' || e.repeat || st.view !== 'table' || !sheet.hidden || !st.match?.g || e.target.closest?.('input')) return;
  const f = document.activeElement; if (f?.matches?.('[data-a]:focus-visible') && !f.matches('.b.main') && st.keyed) return;
  e.preventDefault(); if (performance.now() - (st.at || 0) < 350) return; ($('.alarm .b.main') || $('.tip .b.main') || $('.do .b.main:not([aria-disabled=true])'))?.click();
});
addEventListener('keydown', (e) => { if (st.view !== 'story' || !sheet.hidden || e.repeat || e.target.closest?.('button')) return; if ([' ', 'Enter', 'ArrowRight'].includes(e.key) && $('.vn [data-k=say]')) { e.preventDefault(); act.say(); } if (e.key === 'ArrowLeft') act.unsay(); });
addEventListener('pointerdown', () => { st.keyed = false; });

// ---------- the coin
async function flip() {
  const m = st.match; st.view = 'coin'; holding = false; draw(); holding = true; const coin = $('.coin'), toss = $('.toss'), shade = $('.shade'), turn = m.coin === 'tails' ? 180 : 0, mineFirst = m.first === m.seat;
  if (motion.off) { coin.style.transform = `rotateX(${turn}deg)`; await coin.animate([{ opacity: 0 }, { opacity: 1 }], 300).finished; }
  else {
    const T = 2100, up = 'cubic-bezier(.2,.7,.4,1)', down = 'cubic-bezier(.6,0,.85,.4)', H = Math.min(220, innerHeight * 0.24), end = 360 * 6 + turn;
    toss.animate([{ transform: 'translateY(0) scale(1)', easing: 'ease-out' }, { transform: 'translateY(14px) scale(.97)', offset: 0.07, easing: up }, { transform: `translateY(-${H}px) scale(1.16)`, offset: 0.44, easing: down }, { transform: 'translateY(0)', offset: 0.8, easing: up }, { transform: 'translateY(-26px)', offset: 0.87, easing: down }, { transform: 'translateY(0)', offset: 0.95 }, { transform: 'translateY(0)' }], { duration: T, fill: 'forwards' });
    shade.animate([{ transform: 'scale(1)', opacity: 0.6 }, { transform: 'scale(.45)', opacity: 0.2, offset: 0.44, easing: down }, { transform: 'scale(1)', opacity: 0.6, offset: 0.8 }, { transform: 'scale(1)', opacity: 0.6 }], { duration: T });
    await coin.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(0)', offset: 0.07 }, { transform: `rotateX(${end - 22}deg) rotateZ(7deg)`, offset: 0.8, easing: 'ease-out' }, { transform: `rotateX(${end + 14}deg) rotateZ(3deg)`, offset: 0.87 }, { transform: `rotateX(${end}deg)` }], { duration: T, fill: 'forwards' }).finished;
  }
  if (st.match !== m || !$('.coin')) { holding = false; return; }
  $('#ct').textContent = m.coin === 'heads' ? 'Heads' : 'Tails'; $('#cs').textContent = `${m.seat === 1 ? 'You' : m.rival.name} called ${m.call}. ${mineFirst ? 'You go first.' : `${m.rival.name} goes first.`}`; $('#cb').innerHTML = btn('Take your seat', 'sit', { cls: 'main big' }); $('#cb button').focus();
}

// Said wherever a game can start, once recording is switched on. Nothing is recorded until this has been on the screen once.
const notice = () => (games.can ? `<p class="less">${games.wanted ? 'Games are recorded, without names, to help make Muscle Memories better.' : 'Your games aren’t being recorded.'} <button class="lk" data-a="records" data-k="records">${games.wanted ? 'What’s recorded, and how to turn it off' : 'Turn recording on'}</button></p>` : '');
const recordSheet = () => `<h2>Recording games</h2><p>When you play here, Muscle Memories keeps the cards, the moves, how long each one took and who won. Lessons and games against a rival count too. That shows which cards are too strong and where new players get stuck.</p><p>It doesn’t keep your name or anything that says who you are. It notes whether you’re on a phone, and how many games you’ve played on this device.</p><p>A game against a friend is only recorded if you both have this on when you start.</p><p><b>Recording is ${games.wanted ? 'on' : 'off'}.</b></p><div class="bb">${btn(games.wanted ? 'Turn it off' : 'Turn it on', 'record')}${btn('Close', 'close', { cls: 'main' })}</div>`;

// ---------- starting and saving
// Win twice at a level and you move up. Picking a rival yourself starts the count again.
const NEXT = { timmy: 'johnny', johnny: 'spike' };
function count() {
  const m = st.match; if (st.kind !== 'bot' || !m.over || st.counted === m) return; st.counted = m; st.up = null; if (m.g.S.win !== m.seat || !NEXT[st.who]) return;
  const n = store.get('wins', 0) + 1; if (st.foe !== st.who) return; if (n < 2) return store.set('wins', n); st.up = st.who; st.who = NEXT[st.who]; store.set('who', st.who); store.set('wins', 0);
}
function uncount() { if (st.counted !== st.match || !st.counted || st.match.g.S.win !== st.match.seat || !NEXT[st.foe]) return; if (st.up) { st.who = st.up; store.set('who', st.who); store.set('wins', 1); st.up = null; } else if (st.foe === st.who) store.set('wins', 0); }      // undoing a winning move
function changed() {
  const m = st.match; if (!m) return; try { if (st.kind === 'lesson') games.lesson(m); else if (!holding || m.over) games.game(m, st.kind, st.bot?.m); } catch (e) { console.warn('Not recorded:', e); } if (st.kind === 'lesson') { if (st.view !== 'table') return; if (m.done && !taught().includes(m.L.id)) store.set('lessons', [...taught(), m.L.id]); return draw(); }
  count(); if (m.g || st.kind !== 'bot') store.set('match', m.over && m.checked !== null ? null : saved()); if (st.view === 'waiting' && m.g) { flip(); return; }
  if (m.stuck && st.view === 'coin') { holding = false; st.view = m.g ? 'table' : 'waiting'; } draw();
}
const saved = () => ({ kind: st.kind, code: st.code, key: st.key, who: st.foe, me: st.match.save(), bot: st.bot?.m.save(), marks: st.marks });
function clear() { finale.stop(); clearTimeout(st.ending); st.match?.close(); st.bot?.close(); st.match = st.bot = null; st.over = false; st.hush = st.rxAt = null; st.rx = []; st.marks = []; motion.clear(); st.un = -1; st.asks = undefined; st.heeded = st.tipped = null; motion.slow = 1; st.status = ''; st.note = ''; st.last = ''; st.u = blank(); clearTimeout(st.setup?.t); st.setup = null; st.from = 0; holding = false; peeked = null; }
const ready = () => st.view === 'table' && !st.setup && performance.now() > (st.from || 0) && !motion.busy && sheet.hidden;
// Before the first turn the table lays itself out, a piece at a time, in about 7 seconds. Then it says who goes first, and waits a moment.
const LAYING = [1100, 1300, 1300, 1600, 1500], LAST = LAYING.length;
function setupBox() {
  const { S, p, q, r } = G(), i = st.setup.i, a = first(q.hero), b = first(r.hero);
  if (i === LAST) return h2(S.who === p ? 'You go first' : `${b} goes first`) + `<p>${S.who === p ? 'Look for an attack to start with.' : 'You’ll be blocking with the cards in your hand.'}</p>`;
  return h2([`You’re ${a}, against ${b}`, `${DECK} cards in each deck`, `${METTLE} Mettle each`, 'A wall and a Memory each', `${q.hand.length} cards in your hand`][i]) + btn('Skip', 'skipsetup', { cls: 'quiet' });
}
function layOut(i) {
  clearTimeout(st.setup?.t); st.setup = { i }; const m = st.match; holding = false; draw(); holding = true;
  if (i === LAST) { const { S, p, r } = G(); motion.say(S.who === p ? 'You go first' : `${first(r.hero)} goes first`, S.who === p ? 'me' : 'rv'); }
  st.setup.t = setTimeout(() => { if (st.match !== m || !st.setup) return; if (i < LAST) layOut(i + 1); else begun(); }, i < LAST ? LAYING[i] * (motion.level === 'quick' ? 0.6 : 1) : 1600);
}
function begun() { clearTimeout(st.setup?.t); st.setup = null; st.from = performance.now() + 500; holding = false; st.un = -1; draw(); }
const pace = (m) => ({ pick: 500, react: 650, block: 900, main: 950 })[m.g.d.k] || 700;
function startBot(call, s) {
  clear(); st.kind = 'bot'; const [a, b] = pair(), W = RIVALS[st.foe = s?.who || st.who], pool = W.decks.filter((h) => h !== deckNow().deck.hero), id = st.rdeck === 'any' ? pool[Math.floor(Math.random() * pool.length)] : st.rdeck; st.marks = s?.marks || [];
  st.bot = practice(a, { name: W.n, deck: s ? s.bot.deck : (decks().find((d) => d.id === id) || STARTERS[0]).deck, who: st.foe, saved: s?.bot, ready, wait: pace });
  st.match = new Match({ seat: 1, name: 'You', deck: deckNow().deck, call, pipe: b, saved: s?.me, change: () => queueMicrotask(changed) });
}
function startLesson(n) { shut(); clear(); st.kind = 'lesson'; motion.slow = 1.4; const later = (f) => { let tries = 0; const go = () => (motion.left > 60 || !tries++ ? setTimeout(go, Math.max(80, motion.left)) : setTimeout(f, 300)); setTimeout(go, 30); };
  st.match = new Lesson(n, { u: () => st.u, change: () => queueMicrotask(changed), later }); st.view = 'table'; draw(); scrollTo(0, 0); }
const status = (t) => { if (st.status !== t) { st.status = t; if (!holding) draw(); } };
const fetched = new Set(), fetchArt = (names) => names.forEach((n) => { if (n in C && !fetched.has(n)) { fetched.add(n); new Image().src = `art/${NAMES.indexOf(n)}.webp`; } });      // so a card never turns up blank
function startNet(seat, s) { st.kind = st.table.kind; const pipe = st.table.pipe(st.code, seat, status, st.key); st.match = new Match({ seat, name: st.name.trim() || (seat ? 'Guest' : 'Host'), deck: deckNow().deck, call: st.call, pipe, rec: games.on, saved: s?.me, change: () => queueMicrotask(changed) }); }
async function resume() {
  const s = store.get('match', null) || hotSave; if (!s) return act.home(); const nap = () => new Promise((r) => setTimeout(r, 20));
  if (s.kind === 'bot') { startBot(null, s); st.view = 'waiting'; holding = true; const m = st.match; for (let i = 0; i < 50 && !m.g; i++) await nap(); }
  else {
    clear(); st.busy = 'Finding your game…'; st.view = 'online'; draw(); await lineUp(); st.busy = ''; if (!st.table) { st.note = 'Can’t reach your game from here.'; return draw(); }
    st.code = s.code; st.key = s.key; startNet(s.me.seat, s); holding = true; for (let i = 0; i < 150 && !st.match?.g; i++) await nap();
  }
  const m = st.match; holding = false; if (!m) return; st.view = m.g ? 'table' : 'waiting'; draw();
}
// Back to just before your last choice. A person gets asked first: see 'ask' in match.js. Against a rival it just happens: Both sides keep their moves up to there and play them out again.
async function undo() {
  const m = st.match; if (st.view !== 'table' || holding || !m) return; if (st.u.mode) return act.back(); if (st.kind === 'lesson') { if (m.canUndo) { shut(); st.over = false; motion.clear(); st.un = -1; m.undo(); } return; } if (st.kind !== 'bot') return m.ask(); if (!st.marks.length) return; shut(); uncount();
  const marks = st.marks.slice(), n = marks.pop(), h = m.g.history.slice(0, n), s = JSON.parse(JSON.stringify(saved())), keep = (seat) => 2 + h.filter((x) => x.who === seat).length;
  s.me.mine.length = keep(m.seat); s.bot.mine.length = keep(1 - m.seat); s.marks = marks; startBot(null, s); holding = true; const w = st.match;
  for (let i = 0; i < 100 && st.match === w && !w.stuck && w.g?.history.length !== n; i++) await new Promise((r) => setTimeout(r, 10));
  if (st.match !== w) return; holding = false; if (w.g) w.g.S.ev = []; draw();
}
async function lineUp() { if (!st.table) { try { st.table = await findTable(); } catch { st.table = null; } } if (st.view === 'online') draw(); }
const goodDeck = () => { if (deckProblems(deckNow().deck).length) st.deckId = 'drew'; };
const toggle = (l, x, max = 99) => (l.includes(x) ? l.filter((y) => y !== x) : l.length < max ? [...l, x] : [...l.slice(1), x]);

const act = {
  home() { shut(); clear(); st.view = 'home'; draw(); scrollTo(0, 0); }, lesson(n) { st.path = ''; startLesson(Number(n)); },
  story(id) { shut(); clear(); st.story = { id, i: 0 }; st.view = 'story'; draw(); scrollTo(0, 0); $('.vn [data-k=say]')?.focus({ preventScroll: true }); },
  say() { if (Date.now() - (st.nextAt || 0) < 250) return; st.nextAt = Date.now(); if (st.story.i + 1 >= SCENES[st.story.id].lines.length) return act.skip(); st.story.i++; draw(); $('.vn [data-k=say]')?.focus({ preventScroll: true }); },
  unsay() { if (st.story.i) { st.story.i--; draw(); } },
  hands(h) { store.set('hands', h); st.nextAt = 0; act.say(); },
  skip() { const { id } = st.story, s = SCENES[id]; if (s.then === 'home') return act.home(); if (reading()) return act.story(s.next); st.path = s.next; void id; startLesson(s.then); }, next() { if (Date.now() - (st.nextAt || 0) < 350) return; st.nextAt = Date.now(); st.match.next(); },
  heed() { st.heeded = G().S.at; store.set('alarms', store.get('alarms', 0) + 1); st.un = -1; draw(); }, gotit() { sawTip(); draw(); }, sound() { const v = !store.get('sound', true); store.set('sound', v); setSound(v); draw(); },
  firstgame() { shut(); clear(); st.rdeck = 'any'; if (!st.mine.some((d) => d.id === st.deckId)) st.deckId = 'drew'; act.startbot(); },
  practice() { shut(); clear(); goodDeck(); st.view = 'practice'; draw(); scrollTo(0, 0); }, startbot() { clear(); st.view = 'coin'; draw(); scrollTo(0, 0); }, flipbot(c) { st.view = 'waiting'; holding = true; startBot(c); holding = true; }, again() { shut(); act.startbot(); }, sit() { st.view = 'table'; const n = store.get('setups', 0); store.set('setups', n + 1); layOut(motion.off || n > 2 ? LAST : 0); },
  records() { open(recordSheet, 'records'); }, record() { games.set(!games.wanted); draw(); act.records(); },
  skipsetup() { layOut(LAST); }, resume,
  meet(h) { open(() => heroSheet(h), 'hero'); }, playas(h) { st.deckId = h; store.set('deck', h); act.practice(); }, hero(p) { const { S, m } = G(); if (Number(p) !== m.seat && asksWho()) return act.opt(st.u.q.opts.findIndex((o) => o.v === null)); open(() => heroSheet(S.p[p].hero, Number(p)), 'hero'); },
  who(k) { st.who = k; store.set('who', k); store.set('wins', 0); draw(); }, deck(id) { st.deckId = id; store.set('deck', id); draw(); }, rdeck(id) { st.rdeck = id; draw(); }, call(c) { st.call = c; draw(); },
  online() { shut(); clear(); goodDeck(); st.view = 'online'; draw(); lineUp(); scrollTo(0, 0); }, async host() { st.busy = 'Setting up…'; st.note = ''; draw(); st.code = newCode(); await seat(0); },
  async join() { st.code = cleanCode(st.code); if (st.code.length !== 6) { st.note = 'That code should be 6 letters and numbers.'; return draw(); } if (!st.call) { st.note = 'Call the coin first. Heads or tails?'; return draw(); } st.busy = 'Sitting down…'; st.note = ''; draw(); await seat(1); },
  async invite() { try { await navigator.clipboard.writeText(location.href.split('#')[0] + '#join-' + st.code); st.note = 'Link copied.'; } catch { st.note = 'Copying is blocked here. Pick the code out by hand.'; } draw(); },
  async copy() { try { await navigator.clipboard.writeText(st.code); st.note = 'Copied.'; } catch { st.note = 'Copying is blocked here. Pick the code out by hand.'; } draw(); }, drop() { store.set('match', null); act.home(); },
  leave() { if (st.kind === 'lesson') return open(() => `<h2>Leave the lesson?</h2><p>You can start it again whenever you like.</p><div class="bb">${btn('Keep going', 'close', { cls: 'main' })}${btn('Back to the start', 'home')}</div>`, 'leave'); open(() => `<h2>Leave the table?</h2><p>${st.kind === 'bot' ? 'You can go back to the start and pick this up later, or give it up.' : `If you give up, ${esc(G().r.name)} wins.`}</p><div class="bb">${btn('Keep playing', 'close', { cls: 'main' })}${st.match.over ? '' : btn('Give up', 'quit')}${btn('Back to the start', 'home')}</div>`, 'leave'); }, quit() { shut(); st.match.leave(); },
  speed() { const l = motion.names; motion.level = l[(l.indexOf(motion.level) + 1) % l.length]; store.set('motion', motion.level); motion.clear(); draw(); }, close: shut, showover() { clearTimeout(st.ending); open(overSheet, 'over'); }, log() { open(() => `<h2>What’s happened</h2><div class="log">${logs()}</div>${btn('Close', 'close', { cls: 'main' })}`, 'log'); },
  help() { if (st.view === 'table') return open(() => learn(true), 'rules'); st.view = 'learn'; draw(); scrollTo(0, 0); }, level(id) { st.level = id; if (st.view === 'learn') { draw(); scrollTo(0, 0); } else open(() => learn(true), 'rules'); },
  pile(p) { const { S, m } = G(), l = S.p[p].gr; if (!l.length) return; open(() => `<h2>${Number(p) === m.seat ? 'Your' : first(S.p[p].hero) + '’s'} graveyard</h2><div class="pilev">${l.slice().reverse().map((i) => face(S.name[i])).join('')}</div>${btn('Close', 'close', { cls: 'main' })}`, 'pile'); },
  // ----- in a game
  asblock(id) { const u = st.u, A = G().S.at; id = Number(id); u.rx = u.rx.filter((x) => x !== id); if (A.gc !== null && u.blk.length >= A.gc) u.blk = u.blk.slice(1); if (A.gc !== 0) u.blk.push(id); draw(); },
  undo, allow() { st.match.answer(true); }, refuse() { st.match.answer(false); }, back() { st.u = blank(); st.note = ''; draw(); }, quiet() { const { S } = G(); st.hush = S.at || S.ac; send({ do: 'pass' }); }, pass() { send({ do: 'pass' }); }, inst(c) { begin({ do: 'play', c: Number(c) }); },
  end() { const { S, p, q } = G(); st.note = ''; if (st.kind === 'lesson') { if (!st.match.step?.hide) return send({ do: 'end', set: null, mag: null }); st.u = { ...blank(), mode: 'end' }; return draw(); } if ((free(S, p).length && q.hand.length) || canMag()) { st.u = { ...blank(), mode: 'end' }; if (canMag()) st.u.mag = q.mem.slice().sort((a, b) => memKeep(a) - memKeep(b))[0]; draw(); } else send({ do: 'end', set: null, mag: null }); },
  mag() { const { q } = G(); st.u.mag = st.u.mag === null ? q.mem.slice().sort((a, b) => memKeep(a) - memKeep(b))[0] : null; draw(); },
  power(a) { begin({ do: 'hero', a }); },
  opt(i) { const u = st.u, o = u.q.opts[i]; if (u.q.multi !== undefined) { u.multi = u.q.multi ? toggle(u.multi, o.v, u.q.multi) : []; return draw(); } u.a[u.q.key] = o.v; settle(); draw(); }, optdone() { const u = st.u; u.a[u.q.key] = u.multi; settle(); draw(); },
  payb(id) { const u = st.u, k = linking() ? 'link' : 'back'; id = Number(id); if (k === 'back' && !pitched()) return; if (k === 'back' && u.link.includes(id)) return; u[k] = toggle(u[k], id, k === 'link' ? u.k.link : u.k.rec); draw(); },
  hand(id) {
    id = Number(id); const h = phase(), u = st.u, { S, d } = G(), n = S.name[id]; st.note = '';
    if (h === 'pick' && ['hand', 'any'].includes(d.type) && d.from.includes(id)) return act.pick(id);
    if (h === 'end') { const { p } = G(); if (!free(S, p).length) { st.note = 'Your wall is full.'; return draw(); } u.set = u.set === id ? null : id; return draw(); }
    if (h === 'block' && !u.blk.includes(id) && canRx(id)) { u.rx = toggle(u.rx, id); return draw(); }
    if (h === 'block') { const A = S.at; if (!u.blk.includes(id) && A.gc !== null && u.blk.length >= A.gc) { if (A.gc === 1) { u.blk = [id]; return draw(); } st.note = `Guard Crush ${A.gc}: you can block with ${A.gc} at most.`; draw(); return shake($(`[data-k=hd${id}]`)); } u.blk = toggle(u.blk, id); return draw(); }
    if (h === 'move') {
      if (u.q) { const i = u.q.opts.findIndex((o) => o.id === id); if (i >= 0) return act.opt(i); return; } if (id === u.a.c) return act.back();
      if (!linking() && u.k.pips.length && id !== u.a.card) { u.pitch = toggle(u.pitch, id, u.k.pips.length); play('pick'); if (u.want) { if (u.pitch.length < u.want.pitch.length) u.back = []; else if (u.want.pitch.every((i) => u.pitch.includes(i))) u.back = u.want.back.slice(); else refill(); return draw(); } if (u.pitch.length === u.k.pips.length) refill(); else u.back = u.back.filter((x) => funds().includes(x)); return draw(); } if (G().d.k !== 'main') return;
    }
    if (['main', 'react', 'move'].includes(h)) { const k = `[data-k=hd${id}]`; if (!begin({ do: 'play', c: id })) { if (touch()) st.note = `${n}: ${st.note}`; shake($(k)); } return; }
    if (touch()) openCard(n);
  },
  slot(x) {
    const [p, i] = x.split(':').map(Number), { S, m, d } = G(), w = S.p[p].wall[i], h = phase(), u = st.u, me = p === m.seat; if (!w) return; st.note = '';
    if (h === 'move' && u.q) { const k = u.q.opts.findIndex((o) => o.slot === i); if (k >= 0 && (u.q.key === 'tgt' ? !me : me)) return act.opt(k); }
    if (h === 'pick' && me && d.type === 'wall' && d.from.includes(i)) return act.pick(i); if (h === 'block' && me && w.tat) { u.tat = toggle(u.tat, i); return draw(); }
    if (h === 'block' && me && isWallCard(w) && canRx(w.id)) { u.rx = toggle(u.rx, w.id); return draw(); }
    if (me && ['main', 'react', 'block', 'move'].includes(h)) { if (!begin(w.min ? { do: 'hero', a: 'bite', at: i } : { do: 'play', c: w.id })) shake($(`[data-k=wl${i}]`)); return; } if (touch() && (me || w.up)) openCard(S.name[w.id]);
  },
  memo(x) {
    const [p, id] = x.split(':').map(Number), { S, m, d } = G(), h = phase(), u = st.u, me = p === m.seat; st.note = '';
    if (h === 'pick' && ((d.type === 'mem' && me) || (d.type === 'theirmem' && !me))) return act.pick(id); if (h === 'end' && me && canMag()) { u.mag = u.mag === id ? null : id; return draw(); }
    if (h === 'move' && me) { if (u.q) { const i = u.q.opts.findIndex((o) => o.id === id); if (i >= 0) return act.opt(i); } else if ((linking() || (u.k.rec && pitched())) && id !== u.a.c && id !== u.a.burn) return act.payb(id); }
    if (me && MEMORY[S.name[id]] && ['main', 'react', 'block'].includes(h)) { if (!begin({ do: 'mem', c: id })) shake($(`[data-k=mm${id}]`)); return; } if (touch()) openCard(S.name[id]);
  },
  bomb(id) { id = Number(id); const h = phase(), u = st.u, { S, d } = G(); if (h === 'pick' && d.type === 'bomb') return act.pick(id); if (h === 'move' && u.q?.key === 'b') { const i = u.q.opts.findIndex((o) => o.v === id); if (i >= 0) return act.opt(i); } if (touch()) openCard(S.name[id]); },
  pick(x) { const { d } = G(), u = st.u; x = Number(x); if (!d.from.includes(x) || (d.loose && !d.loose(x))) { st.note = 'That one doesn’t fit.'; return draw(); } if (d.max === 1 && d.min === 1) return send({ v: [x] }); u.v = toggle(u.v, x, d.max); if (d.order && u.v.length === d.max - 1) u.v.push(d.from.find((i) => !u.v.includes(i))); draw(); },
  go() { const u = st.u, h = phase(); if (h === 'pick') return send({ v: u.v }); if (h === 'block') { st.rx = u.rx.slice(); st.rxAt = G().S.at; return send({ blk: u.blk, tat: u.tat }); } if (h === 'end') return send({ do: 'end', set: u.set, mag: u.mag }); if (h === 'move' && !u.q) { if (linking()) { if (u.link.length < u.k.link) return; u.linked = true; play('pick'); if (!u.want) refill(); if (u.k.pips.length || u.k.rec) return draw(); } const bad = unpaid(); if (bad) { st.note = bad; return draw(); } return send(ans()); } },
  // ----- the deck builder
  build() { const d = deckNow(), own = st.mine.includes(d); st.edit = JSON.parse(JSON.stringify(own ? d : { id: 'd' + secret().slice(0, 8), name: `My ${first(d.deck.hero)}`, deck: d.deck })); st.note = ''; st.filter = 'In your deck'; st.view = 'build'; draw(); scrollTo(0, 0); },
  dhero(h) { const d = st.edit.deck; if (d.hero === h) return; d.hero = h; d.cards = starter(h).cards; st.edit.name = /^My /.test(st.edit.name) ? `My ${first(h)}` : st.edit.name; st.note = ''; draw(); }, fill() { st.edit.deck.cards = starter(st.edit.deck.hero).cards; draw(); }, empty() { st.edit.deck.cards = []; st.filter = 'All'; draw(); }, filter(f) { st.filter = f; draw(); },
  more(n) { const d = st.edit.deck; if (d.cards.filter((x) => x === n).length < COPIES) d.cards.push(n); st.note = ''; draw(); }, less(n) { const l = st.edit.deck.cards, i = l.indexOf(n); if (i >= 0) l.splice(i, 1); st.note = ''; draw(); },
  savedeck() { const e = st.edit; e.name = e.name.trim() || 'My deck'; st.mine = [...st.mine.filter((d) => d.id !== e.id), JSON.parse(JSON.stringify(e))]; store.set('decks', st.mine); st.deckId = e.id; store.set('deck', e.id); st.note = 'Saved.'; draw(); }, deldeck() { st.mine = st.mine.filter((d) => d.id !== st.edit.id); store.set('decks', st.mine); st.deckId = 'drew'; act.home(); },
};
async function seat(n) { st.key = secret(); let bad; try { bad = await st.table.claim(st.code, n, st.key); } catch { bad = SITE ? 'Couldn’t get through. Try again in a moment.' : 'This page can’t save a game. Ask the owner for editing access.'; } st.busy = ''; if (bad) { st.note = bad; return draw(); } st.view = 'waiting'; startNet(n); draw(); }

const LESSON_FREE = new Set(['next', 'leave', 'close', 'home', 'help', 'level', 'speed', 'log', 'lesson', 'story', 'practice', 'showover', 'hero', 'pile', 'back', 'undo', 'sound', 'firstgame', 'heed']);
// A click counts for whatever you pressed on, even if the mouse slips off its edge before you let go.
let down = null; addEventListener('pointerdown', (e) => { const b = e.target.closest?.('[data-a]'); down = b && { b, k: b.dataset.k, x: e.clientX, y: e.clientY }; }, true);
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-a]'); const g = down; down = null; if (e.detail > 0 && g && g.b !== b && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 10) b = g.b.isConnected ? g.b : app.querySelector(`[data-k="${CSS.escape(g.k)}"]`); if (!b) return; const i = b.dataset.a.indexOf(':'), k = i < 0 ? b.dataset.a : b.dataset.a.slice(0, i), v = i < 0 ? undefined : b.dataset.a.slice(i + 1);
  if (b.getAttribute('aria-disabled') === 'true') { if (k === 'power') { st.note = whyNot({ do: 'hero', a: v }) || ''; draw(); shake($(`[data-k=hp${v}]`)); } return; }
  if (app.classList.contains('watch') && app.contains(b) && (st.kind === 'lesson' ? !['undo', 'leave', 'help', 'speed', 'sound'].includes(k) : b.closest('.tip, .alarm'))) return;      // still showing the last move
  if (st.kind === 'lesson' && st.view === 'table' && st.u.want?.pitch.includes(Number((b.dataset.k || '').slice(2))) && st.u.pitch.includes(Number(b.dataset.k.slice(2)))) return act[k]?.(v);      // taking a pick back
  if (st.kind === 'lesson' && st.view === 'table' && !LESSON_FREE.has(k) && !st.match.allow.includes(k === 'go' ? 'go' : b.dataset.k)) { if (touch() && b.dataset.card && !b.closest('.hand')) return openCard(b.dataset.card); games.miss(st.match); if (st.match.solo && b.dataset.k !== undefined) st.match.hint(); draw(); shake($(`[data-k="${CSS.escape(b.dataset.k)}"]`)); return; }
  act[k]?.(v);
});
addEventListener('input', (e) => { const v = e.target.value; if (e.target.id === 'name') { st.name = v; store.set('name', v); } if (e.target.id === 'code') st.code = v; if (e.target.id === 'dname') st.edit.name = v; });

// ---------- dragging a card: into the middle to play, block or pitch, onto your wall to set it
let dropped = 0, press = null;
const label = (g) => (phase() === 'block' && g.hand && !canRx(Number(g.k.slice(2))) ? 'Block' : phase() === 'move' ? 'Pitch' : 'Play');
app.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.hand .card, .side.me .slot.full'); clearTimeout(press); if (e.pointerType !== 'mouse') { const n = spot(e.target) || note1(e.target); if (n) press = setTimeout(() => { if (!drag?.e && sheet.hidden) { drag = null; dropped = performance.now() + 400; openCard(n); } }, 480); }
  if (!c || e.button > 0 || !mine() || st.kind === 'lesson' && !st.match.allow.includes(c.dataset.k)) return; drag = { k: c.dataset.k, x: e.clientX, y: e.clientY, e: null, id: e.pointerId, hand: c.matches('.card'), touch: e.pointerType !== 'mouse' };
});
addEventListener('pointermove', (e) => {
  if (!drag || drag.aimed || e.pointerId !== drag.id) return; const g = drag; g.cx = e.clientX; g.cy = e.clientY;
  if (!g.e) {
    if (Math.hypot(g.cx - g.x, g.cy - g.y) < (g.touch ? 10 : 8)) return; clearTimeout(press); if (takeAim(g)) { drag = { aimed: true, id: g.id, x: g.x, y: g.y }; return; } const c = $(`[data-k="${CSS.escape(g.k)}"]`); if (!c) { drag = null; return; } const w = c.offsetWidth, h = c.offsetHeight, r = c.getBoundingClientRect(), m = $('.mid .dl');
    const x = c.cloneNode(true); for (const a of ['data-m', 'data-k', 'data-a', 'style']) x.removeAttribute(a); x.className = 'dragged ' + (g.hand ? 'card' : 'slot full'); Object.assign(x.style, { left: r.left + r.width / 2 - w / 2 + 'px', top: r.top + r.height / 2 - h / 2 + 'px', width: w + 'px', height: h + 'px' });
    Object.assign(g, { n: G().S.n, m: c.dataset.m, lx: g.cx, tilt: 0, at: null }); document.body.append(x); c.classList.add('lifted'); app.classList.add('dragging'); app.classList.toggle('canset', g.hand && ['main', 'end'].includes(phase())); if (m) m.textContent = label(g); peeked = null; paintPeek(); g.e = x; carry();
  }
});
// Once a frame, however often the mouse reports.
function carry() {
  const g = drag; if (!g?.e) return; g.tilt += (Math.max(-9, Math.min(9, (g.cx - g.lx) * 0.7)) - g.tilt) * 0.2; g.lx = g.cx; g.e.style.transform = `translate3d(${g.cx - g.x}px, ${g.cy - g.y}px, 0) rotate(${g.tilt.toFixed(2)}deg)`;
  if (g.cx !== g.ox || g.cy !== g.oy) { g.ox = g.cx; g.oy = g.cy; const t = over(g.cx, g.cy); if (t !== g.at) { g.at?.classList.remove('aimed'); t?.classList.add('aimed'); g.at = t; g.e.classList.toggle('go', !!t); } }
  requestAnimationFrame(carry);
}
const over = (x, y) => { const t = document.elementFromPoint(x, y)?.closest('[data-drop]:not([data-drop=""])'); if (!t) return null; if (t.dataset.drop === 'wall') { if (!app.classList.contains('canset')) return null; return $('.side.me .wall'); } return t; };
// Dragging a card that has to be aimed at something: the card stays in your hand and the line follows you instead. Let go on what you want.
function takeAim(g) {
  if (phase() !== 'main' && phase() !== 'react') return false; const id = g.hand ? Number(g.k.slice(2)) : G().q.wall[Number(g.k.slice(2))]?.id, a = { do: 'play', c: id }; if (id === undefined || !playable(id) || whyNot(a)) return false;
  const q = ask(a); return q?.opts.length > 1 && q.opts.some((o) => o.slot !== undefined || o.id !== undefined) ? begin(a) : false;
}
const playable = (id) => { const w = G().q.wall.find((x) => x?.id === id); return !w || isWallCard(w); };
addEventListener('pointerup', (e) => {
  clearTimeout(press); const d = drag; if (d && e.pointerId !== d.id) return; if (d?.aimed) { drag = null; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.lit[data-a]'); if (b && app.contains(b) && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 30) { dropped = 0; b.click(); } dropped = performance.now(); return; } if (!d?.e) { drag = null; return; } dropped = performance.now(); const t = over(e.clientX, e.clientY), kind = t?.dataset.drop, slotN = t?.dataset.slot, id = Number(d.k.slice(2)), r = d.e.getBoundingClientRect(), near = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 30;
  drag = null; d.at?.classList.remove('aimed'); app.classList.remove('dragging', 'canset'); d.e.remove(); const was = $(`[data-k="${CSS.escape(d.k)}"]`); was?.classList.remove('lifted'); if (d.late) draw();
  if (!was?.isConnected || G().S.n !== d.n) return; if (near && !t) return d.hand ? act.hand(id) : act.slot(`${st.match.seat}:${id}`);                 // a click with a shaky hand
  if (!t) { was.animate([{ translate: `${e.clientX - d.x}px ${e.clientY - d.y}px` }, { translate: '0 0' }], { duration: motion.off ? 0 : 200, easing: 'cubic-bezier(.3,.8,.3,1)' }); return; }
  const h = phase(); motion.drop = { key: d.m, r: { x: r.left, y: r.top, w: r.width, h: r.height } };
  if (kind === 'wall') { const { S, p } = G(); if (!free(S, p).length) { st.note = 'Your wall is full.'; draw(); return; } st.u = { ...(h === 'end' ? st.u : blank()), mode: 'end', set: id }; if (h !== 'end' && canMag()) st.u.mag = G().q.mem.slice().sort((a, b) => memKeep(a) - memKeep(b))[0]; return draw(); }
  if (!d.hand) { act.slot(`${st.match.seat}:${id}`); if (h === 'block') return; } else if (h === 'block') { if (!st.u.blk.includes(id) && !st.u.rx.includes(id)) act.hand(id); return; } else if (h === 'move' && !st.u.q) { if (!st.u.pitch.includes(id)) act.hand(id); return; } else act.hand(id);
  if (kind === 'minion' && st.u.q?.key === 'tgt') { const i = st.u.q.opts.findIndex((o) => o.slot === Number(slotN)); if (i >= 0) act.opt(i); }
  if (st.u.mode === 'move' && !st.u.q && !linking() && st.kind !== 'lesson') act.go();                                 // nothing left to choose, so it's played
});
addEventListener('pointercancel', () => { clearTimeout(press); drag?.e?.remove(); drag?.at?.classList.remove('aimed'); drag = null; app.classList.remove('dragging', 'canset'); if (st.view === 'table') draw(); });
addEventListener('click', (e) => { if (performance.now() - dropped < 60) { e.stopPropagation(); e.preventDefault(); } }, true);

// A new version of the page reloads it. This carries the game and any half-built deck across.
let hotSave = null; const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ view: st.view, match: st.match && st.kind !== 'lesson' && !st.match.over ? saved() : null, edit: st.edit, name: st.name }));
function boot(d = {}) {
  setSound(store.get('sound', true));
  const fits = (x) => x?.me?.mine?.[0]?.v === VERSION; hotSave = fits(d.match) ? d.match : null; if (!fits(store.get('match', null))) store.set('match', null);      // a game from before a rules change can't be finished
  if (d.name) st.name = d.name; if (hotSave && ['table', 'coin', 'waiting'].includes(d.view)) return resume(); if (d.view === 'build' && d.edit) { st.edit = d.edit; st.view = 'build'; } draw();
}
let wide = small(); addEventListener('resize', () => { if (small() !== wide) { wide = small(); draw(); } });
motion.use({ level: store.get('motion', null), face: (n) => face(n), sound: play, verdict: (e, S, me) => { const df = 1 - e.p, nm = (p) => first(S.p[p].hero); return `<b>${esc(e.name)} did ${e.dmg}${e.tgt ? '' : e.p === me ? ` to ${nm(df)}` : ' to you'}</b><span>${e.blk ? `${e.p === me ? nm(df) : 'You'} stopped ${e.blk}. ` : ''}${e.tgt ? '' : `${e.p === me ? `${nm(df)} has` : 'You have'} ${Math.max(0, S.p[df].mettle)} Mettle left.`}</span>`; }, slam: (n) => (C[n] ? face(n) : `<span class="cf sup"><b>${esc(n)}</b></span>`), big: (n) => face(n, { cls: 'bigf' }), back, first: (S, p) => first(S.p[p].hero), esc });
document.addEventListener('visibilitychange', () => { if (document.hidden) games.flush(); }); addEventListener('pagehide', () => games.flush()); games.start();
// an invite link, on the open web: #join-abc123
function invited() { const c = SITE && /^#join-([a-z0-9]{6})$/i.exec(location.hash)?.[1].toLowerCase(); if (!c) return false; history.replaceState(null, '', location.href.split('#')[0]); if (st.view === 'table' || st.view === 'waiting') return false; act.online(); st.code = c; draw(); return true; }
addEventListener('hashchange', invited);
if (hot?.ready) hot.ready((d) => boot(d || {})); else { boot(); invited(); }
