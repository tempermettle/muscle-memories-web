// Motion. Every draw replaces the table, so this looks at it just before and just after, works out what changed, and shows it happening.
// Nothing here touches the game. With motion off the table simply changes, and a rival's card is still held up so you can read it.
//
// data-m names a thing or a place, and data-n is a number that reacts when it changes.
//   c:id a card in your hand    k:id any other card you can see    z:p:zone a pile, or a hand you can't see    pt:p a portrait    mt:p Mettle
const root = document.documentElement, os = matchMedia('(prefers-reduced-motion: reduce)');
const LEVELS = { full: 1, quick: 0.5, off: 0 };
let level = null, kit = null, waits = 0, until = 0;
const layer = document.createElement('div'); layer.id = 'fly'; layer.setAttribute('aria-hidden', 'true');
const landing = new Map();                                   // things still in the air, and when they land

export const motion = {
  names: Object.keys(LEVELS),
  get level() { return level ?? (os.matches ? 'off' : 'full'); },
  set level(v) { level = v in LEVELS ? v : null; root.classList.toggle('still', this.off); },
  get off() { return this.level === 'off'; },
  get busy() { return waits > 0; },
  get left() { return waits ? Math.max(0, until - performance.now()) : 0; },
  use(k) { kit = k; document.body.append(layer); this.level = k.level; os.addEventListener?.('change', () => root.classList.toggle('still', this.off)); },
  slow: 1,                                                // lessons play a little slower
  drop: null,                                             // where a dragged card was let go
  say: (text, side) => banner(text, side),
  clear() { layer.replaceChildren(); landing.clear(); last = null; },
};
const k = () => (LEVELS[motion.level] || 0) * motion.slow;
const sound = (n, ms = 0) => kit.sound?.(n, ms * k());
const hold = (ms) => { until = Math.max(until, performance.now() + ms); waits++; setTimeout(() => { waits--; }, ms); };          // the practice rival waits for this
const run = (e, frames, ms, o = {}) => (motion.off || !e ? null : e.animate(frames, { duration: ms * k(), easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'backwards', ...o, delay: (o.delay || 0) * k() }));
const SLAM = 'cubic-bezier(.2,1.4,.4,1)';

export const pop = (e, big = 1.12, delay = 0) => run(e, [{ scale: 1 }, { scale: big, offset: 0.35 }, { scale: 0.98, offset: 0.7 }, { scale: 1 }], 300, { delay });
export const shake = (e, delay = 0, ms = 350, far = 1) => run(e, [0, -7, 6, -4, 3, 0].map((x) => ({ translate: x * far + 'px 0' })), ms, { easing: 'ease-out', delay });
const at = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const put = (html, cls) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; layer.append(e); return e; };
const gone = (e, ms) => setTimeout(() => e.remove(), ms * k() + 40);
function float(r, text, tone, delay = 0) {
  if (motion.off || !r) return; const e = put(text, 'float ' + tone); e.style.left = r.x + r.w / 2 + 'px'; e.style.top = r.y + Math.min(30, r.h / 3) + 'px';
  run(e, [{ opacity: 0, translate: '-50% 10px', scale: 0.7 }, { opacity: 1, translate: '-50% -6px', scale: 1.15, offset: 0.15 }, { opacity: 1, translate: '-50% -20px', scale: 1, offset: 0.65 }, { opacity: 0, translate: '-50% -46px' }], 1300, { delay, fill: 'both' }); gone(e, delay + 1350);
}
function ring(r, tone, delay = 0) {
  if (motion.off || !r) return; const e = put('', 'ring ' + tone); Object.assign(e.style, { left: r.x + r.w / 2 + 'px', top: r.y + r.h / 2 + 'px' });
  run(e, [{ opacity: 0, scale: 0.2 }, { opacity: 0.95, scale: 0.4, offset: 0.1 }, { opacity: 0, scale: 1.9 }], 520, { delay, fill: 'both', easing: 'ease-out' }); gone(e, delay + 560);
}
const centre = () => { const b = document.querySelector('.mid')?.getBoundingClientRect(); return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : { x: innerWidth / 2, y: innerHeight * 0.42 }; };
export function callout(text, tone = '', delay = 0) {
  const e = put(`<b>${text}</b>`, 'callout ' + tone), m = centre(); e.style.left = m.x + 'px'; e.style.top = m.y + 'px';
  if (motion.off) { hold(900); setTimeout(() => e.remove(), 900); return; }
  run(e, [{ opacity: 0, translate: '-50% -50%', scale: 1.7, rotate: '-5deg' }, { opacity: 1, translate: '-50% -50%', scale: 1, rotate: '-3deg', offset: 0.16, easing: 'linear' }, { opacity: 1, translate: '-50% -50%', scale: 1.04, rotate: '-3deg', offset: 0.74 }, { opacity: 0, translate: '-42% -56%', scale: 1.06, rotate: '-3deg' }], 1400, { delay, fill: 'both' }); gone(e, delay + 1400);
}
function banner(text, side, delay = 0) {
  const e = put(`<b>${text}</b>`, 'banner ' + side), m = centre(); e.style.left = m.x + 'px'; e.style.top = m.y + 'px'; if (motion.off) { setTimeout(() => e.remove(), 900); return; }
  run(e, [{ opacity: 0, translate: '-90% -50%' }, { opacity: 1, translate: '-50% -50%', offset: 0.22 }, { opacity: 1, translate: '-48% -50%', offset: 0.75 }, { opacity: 0, translate: '-10% -50%' }], 1000, { delay, fill: 'both' }); gone(e, delay + 1000);
}

// ---------- reading the table: which place each card is in, and which element stands for it
function zones(S, me) {
  const z = new Map(), X = S.at || S.ac, put = (id, loc, el) => { if (id !== null && id !== undefined) z.set(id, { loc, el }); };
  S.p.forEach((q, p) => {
    for (const id of q.deck) put(id, 'deck' + p, `z:${p}:deck`); for (const id of q.gr) put(id, 'gr' + p, `z:${p}:gr`); for (const id of q.mem) put(id, 'mem' + p, 'k:' + id);
    for (const id of [...q.hand, ...q.out]) put(id, 'hand' + p, p === me ? 'c:' + id : `z:${p}:hand`); q.wall.forEach((w) => { if (w) put(w.id, 'wall' + p, 'k:' + w.id); }); for (const b of q.live) put(b.id, 'live' + p, 'k:' + b.id); put(q.staff, 'staff' + p, 'k:' + q.staff);
  });
  if (X) for (const id of [X.id, ...(X.blk || []), ...(X.tat || []), ...X.stack.map((x) => x.id)]) if (id !== null && id !== undefined && !(z.get(id)?.loc.startsWith('wall'))) put(id, 'mid', 'k:' + id);
  return z;
}
const known = (S, me, id) => S.name[id] && (S.pub[id] || S.owner[id] === me);
let last = null;
export function before(app) { const m = new Map(); for (const e of app.querySelectorAll('[data-m]')) if (e.dataset.m && !m.has(e.dataset.m)) m.set(e.dataset.m, { r: at(e), n: e.dataset.n }); const d = motion.drop; motion.drop = null; if (d && m.has(d.key)) m.get(d.key).r = d.r; return m; }

// ---------- showing it
export function after(app, was, o) {                         // o = { S, me, d }
  const els = new Map(); for (const e of app.querySelectorAll('[data-m]')) if (e.dataset.m && !els.has(e.dataset.m)) els.set(e.dataset.m, e);
  for (const e of els.values()) for (const x of e.getAnimations()) if (x.id === 'slide') x.cancel();
  const S = o.S, me = o.me, had = last && S && last.S === S ? last : null, now = S ? { S, z: zones(S, me), n: S.n, at: S.at } : null; last = now; const t = performance.now(), hide = new Map();
  if (!S) { landing.clear(); return; } if (!had) { landing.clear(); if (o.d?.who === me && o.d.k === 'main') { banner('Your turn', 'me', 200); if (!motion.off) hold(1000 * k()); } return; }
  const place = (key) => { const e = els.get(key); return e ? at(e) : was.get(key)?.r || null; }, from = (key) => was.get(key)?.r || place(key), pt = (p) => els.get('pt:' + p), land = (key, ms) => { if (!motion.off) landing.set(key, Math.max(landing.get(key) || 0, t + ms * k())); };
  let T = 0; const moved = had.n !== now.n;
  if (moved) {
    const L = [], used = new Set(); for (const [id, b] of now.z) { const a = had.z.get(id); if (a && a.loc !== b.loc) L.push({ id, a, b, p: S.owner[id], face: known(S, me, id) ? S.name[id] : null }); }
    for (const [id, a] of had.z) if (!now.z.has(id) && !a.loc.startsWith('deck')) L.push({ id, a, b: { loc: 'deck' + S.owner[id], el: `z:${S.owner[id]}:deck` }, p: S.owner[id], face: known(S, me, id) && !a.loc.startsWith('gr') ? S.name[id] : null, bury: true });
    const gone2 = L.filter((f) => f.a.loc.startsWith('gr') && f.b.loc.startsWith('deck')); for (const f of gone2) used.add(f.id);
    const go = (f, d, ms) => { used.add(f.id); const r0 = from(f.a.el), r1 = place(f.b.el); if (r0 && r1) { fly(f, r0, r1, d, ms); if (/^(c|k):/.test(f.b.el)) land(f.b.el, d + ms - 20); } };
    let paid = false; const pays = () => { if (paid) return; paid = true; const l = L.filter((f) => !used.has(f.id) && f.b.loc.startsWith('mem') && f.a.loc.startsWith('hand') || !used.has(f.id) && f.bury && f.a.loc.startsWith('mem')); l.forEach((f, i) => go(f, T + i * 60, 380)); if (l.length) T += 160 + l.length * 50; };
    for (const e of S.ev) switch (e.t) {
      case 'play': case 'memory': {
        const f = L.find((x) => x.id === e.id), key = f?.b.el || `z:${e.p}:gr`, r0 = from(had.z.get(e.id)?.el || `z:${e.p}:hand`), r1 = place(key), ff = { id: e.id, face: e.name, a: {}, b: {}, p: e.p }; used.add(e.id);
        if (e.p !== me && !(f?.a.loc.startsWith('wall') && S.pub[e.id] && false)) { if (motion.off) { held(e.name); break; } if (r0 && r1) { const ms = k() < 1 ? 2400 : k() > 1 ? 1300 : 1500; sound(S.at?.id === e.id ? 'attack' : 'card', T); stage(ff, r0, r1, T, ms); if (f) land(key, T + ms - 20); T += ms; } }
        else if (r0 && r1) { sound('card', T); fly(ff, r0, r1, T, 340); if (f) land(key, T + 320); T += 260; } pays(); break;
      }
      case 'link': pays(); sound('link', T); callout('Chain Link', '', T); T += 520; break;
      case 'super': pays(); sound('super', T); callout(e.name, 'gold', T); T += 750; break;
      case 'counter': sound('counter', T); callout('Countered', 'cold', T); T += 750; break;
      case 'boom': sound('boom', T); callout('Boom', 'hot', T); T += 400; break;
      case 'result': T = result(e, S, me, had, els, was, T, place); if (e.dmg && !e.tgt) hide.set('mt:' + (1 - e.p), T - 260); break;
      case 'hurt': { const q = S.ev.indexOf(e), r = S.ev[q - 1]; if (r?.t === 'result' && r.dmg === e.n && !r.out) break; float(place('pt:' + e.p), '-' + e.n, 'bad', T); shake(pt(e.p), T, 400); ring(place('pt:' + e.p), 'bad', T); hide.set('mt:' + e.p, T); T += 260; break; }
      case 'heal': float(place('mt:' + e.p), '+' + e.n, 'good', T); break;
      case 'stand': float(place('pt:' + e.p), 'Stand', 'good', T); pop(pt(e.p), 1.1, T); T += 200; break;
      case 'tether': callout('Tethered', 'cold', T); T += 500; break;
      case 'magnet': float(place('pt:' + e.p), 'Magnetized', 'cold', T); break;
      case 'dark': callout('Blackout', 'dark', T); T += 600; break;
      case 'noblade': float(place('pt:' + e.p), 'Blade lost', 'bad', T); break;
      case 'miss': callout('Out of range', 'cold', T); T += 700; break;
      case 'grab': callout('Grabbed', '', T); T += 350; break;
      case 'stuck': float(place('pt:' + e.p), 'Can’t stand', 'bad', T); break;
      case 'crumb': { const w = S.p[e.p].wall[e.i]; if (w) shake(els.get('k:' + w.id), T, 300); else { const f = L.find((x) => x.a.loc === 'wall' + e.p && x.b.loc === 'gr' + e.p); if (f) { sound('leave', T); float(from(f.a.el), 'No life left', 'bad', T); T += 300; } } break; }
      case 'rise': { const w = S.p[e.p].wall[e.i]; callout('Rise', 'gold', T); if (w) pop(els.get('k:' + w.id), 1.2, T); T += 400; break; }
      case 'turn': pays(); if (S.win === null && !S.at) { sound('turn', T + 100); banner(e.p === me ? 'Your turn' : `${kit.first(S, e.p)}’s turn`, e.p === me ? 'me' : 'rv', T + 100); T += 500; } break;
    }
    pays(); if (S.win !== null && S.how === 'ko') { sound(S.win === me ? 'victory' : 'defeat', T + 200); callout('K.O.', 'hot ko', T); T += 700; }
    // everything else that moved: blockers coming in, cards going to the graveyard, new cards from the deck
    const rest = L.filter((f) => !used.has(f.id)), blk = rest.filter((f) => f.b.loc === 'mid'), out = rest.filter((f) => f.b.loc.startsWith('gr')), other = rest.filter((f) => !blk.includes(f) && !out.includes(f));
    blk.forEach((f, i) => go(f, T + i * 80, 360)); if (blk.length) T += 300 + blk.length * 80;
    out.slice(0, 10).forEach((f, i) => go(f, T + i * 45, 340)); other.slice(0, 14).forEach((f, i) => go(f, T + 60 + i * 75, 320)); if (rest.length - blk.length) T += 200 + Math.min(14, other.length) * 75;
    if (T) hold((T + 150) * k());
  }
  // slide whatever stayed put but sits somewhere new, then hide what hasn't landed yet
  for (const [key, e] of els) { const a = was.get(key); if (!a || landing.has(key) || !/^(c|k):/.test(key)) continue; const r = at(e), dx = a.r.x + a.r.w / 2 - r.x - r.w / 2, dy = a.r.y + a.r.h / 2 - r.y - r.h / 2, d = Math.hypot(dx, dy); if (d < 4 || d > 900 || (key.startsWith('c:') && Math.abs(dy) > 8 && Math.abs(dx) < 4)) continue; const sl = run(e, [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], 220); if (sl) sl.id = 'slide'; }
  for (const [key, when] of landing) { const left = when - t, e = els.get(key); if (left <= 0) landing.delete(key); else if (e && !motion.off) e.animate([{ opacity: 0 }, { opacity: 0 }], left); }
  // numbers that changed. The old one stays until the hit lands.
  for (const [key, e] of els) { const a = was.get(key), x = Number(a?.n), y = Number(e.dataset.n); if (a?.n === undefined || Number.isNaN(x) || Number.isNaN(y) || x === y) continue; const d = hide.get(key) ?? 0; if (/^mt:/.test(key) && d && !motion.off) { e.textContent = a.n; setTimeout(() => { e.textContent = y; }, d * k()); } if (!/^z:/.test(key)) pop(e, y > x ? 1.3 : 0.8, d); }
}
// The attack lands: the card slams into whoever it hit, or bounces off the block.
function result(e, S, me, had, els, was, T, place) {
  const A = had.at, key = A && A.id !== null && A.id !== undefined ? 'k:' + A.id : 'x', r0 = was.get(key)?.r || (() => { const m = centre(); return { x: m.x - 46, y: m.y - 64, w: 92, h: 128 }; })(), df = 1 - e.p, goal = e.tgt && A?.tgt ? was.get('k:' + A.tgt.id)?.r || place('pt:' + df) : place('pt:' + df);
  if (e.out || !goal) return T; if (motion.off) { if (e.full) callout(e.perfect ? 'Perfect Guard' : 'Blocked', 'cold'); return T; }
  const c = put(kit.slam(e.name), 'slam'), x = goal.x + goal.w / 2 - 46, y = goal.y + goal.h / 2 - 64, sx = r0.x + r0.w / 2 - 46, sy = r0.y + r0.h / 2 - 64, f = e.full ? 0.5 : 1;
  run(c, [{ translate: `${sx}px ${sy}px`, scale: 1, rotate: '0deg', opacity: 1 }, { translate: `${sx}px ${sy + (y < sy ? 34 : -34)}px`, scale: 0.86, rotate: '-4deg', opacity: 1, offset: 0.3, easing: SLAM }, { translate: `${sx + (x - sx) * f}px ${sy + (y - sy) * f}px`, scale: 1.1, rotate: '3deg', opacity: 1, offset: 0.8 }, { translate: `${sx + (x - sx) * f}px ${sy + (y - sy) * f}px`, scale: 1, opacity: 0 }], 620, { delay: T, fill: 'both' }); gone(c, T + 620);
  const hit = T + 420, ko = S.win !== null;
  if (e.dmg) { float(goal, '-' + e.dmg, 'bad', hit); shake(e.tgt ? els.get('k:' + A?.tgt?.id) : els.get('pt:' + df), hit, 400, e.dmg >= 8 ? 1.6 : 1); ring(goal, 'bad', hit); if (e.dmg >= 8) shake(document.querySelector('.board'), hit, 300, 0.7); sound('hit', hit); return verdict(e, S, me, hit + 260, ko); }
  sound('block', hit); callout(e.perfect ? 'Perfect Guard' : 'Blocked', e.perfect ? 'gold' : 'cold', hit - 60); ring(place('blk') || goal, 'cold', hit); return hit + 600;
}

// What that attack came to, held up long enough to read.
function verdict(e, S, me, T, ko) {
  if (ko || k() < 1) return T + 120; const m = centre(), v = put(kit.verdict(e, S, me), 'verdict ' + (e.p === me ? 'good' : 'bad')), ms = 1250; v.style.left = m.x + 'px'; v.style.top = m.y + 'px';
  run(v, [{ opacity: 0, translate: '-50% -40%' }, { opacity: 1, translate: '-50% -50%', offset: 0.12 }, { opacity: 1, translate: '-50% -50%', offset: 0.9 }, { opacity: 0, translate: '-50% -54%' }], ms, { delay: T, fill: 'both' }); gone(v, T + ms); return T + ms - 100;
}

// ---------- cards in the air
const W = 92, H = 128;
function fly(f, a, b, delay, ms) {
  if (motion.off) return; const e = put(f.face ? kit.face(f.face) : kit.back, 'flycard'), c = (r) => `${r.x + r.w / 2 - W / 2}px ${r.y + r.h / 2 - H / 2}px`, s0 = Math.min(1.3, Math.max(0.3, a.h / H)), s1 = Math.min(1.3, Math.max(0.3, b.h / H)), mx = (a.x + a.w / 2 + b.x + b.w / 2) / 2 - W / 2, my = (a.y + a.h / 2 + b.y + b.h / 2) / 2 - H / 2 - Math.min(50, Math.hypot(a.x - b.x, a.y - b.y) / 7);
  run(e, [{ translate: c(a), scale: s0, opacity: 0 }, { translate: c(a), scale: s0 * 1.05, opacity: 1, offset: 0.08 }, { translate: `${mx}px ${my}px`, scale: Math.max(s0, s1, 0.75), rotate: Math.max(-8, Math.min(8, (b.x - a.x) / 60)) + 'deg', offset: 0.52, opacity: 1 }, { translate: c(b), scale: s1, rotate: '0deg', opacity: 0.9 }], ms, { delay, fill: 'both', easing: 'cubic-bezier(.45,.05,.35,1)' }); gone(e, delay + ms);
}
// A rival's card stops in the middle of the table, big enough to read.
function stage(f, a, b, delay, ms) {
  const e = put(kit.big(f.face), 'stagecard'), m = centre(), w = 250, h = 350, sm = innerWidth < 1000, y = Math.max(h / 2 * (sm ? 0.8 : 1) + 8, Math.min(m.y, innerHeight - h / 2 - 20)), off = (r) => `${r.x + r.w / 2 - w / 2}px ${r.y + r.h / 2 - h / 2}px`, mid = `${m.x - w / 2}px ${y - h / 2}px`, big = sm ? 0.8 : 1;
  run(e, [{ translate: off(a), scale: 0.18, opacity: 0 }, { translate: mid, scale: big, opacity: 1, offset: 0.2, easing: 'linear' }, { translate: mid, scale: big * 1.03, opacity: 1, offset: 0.8, easing: 'cubic-bezier(.6,0,.8,.4)' }, { translate: off(b), scale: 0.25, opacity: 0.8 }], ms, { delay, fill: 'both' }); gone(e, delay + ms);
}
function held(n) { const e = put(kit.big(n), 'stagecard still'), m = centre(); e.style.left = m.x - 125 + 'px'; e.style.top = Math.max(8, m.y - 175) + 'px'; hold(1300); setTimeout(() => e.remove(), 1300); }
