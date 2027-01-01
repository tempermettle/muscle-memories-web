// The practice rivals. They list what they could do, score it, and take the best one.
// They only use what a player in their seat could see: never your hand, your face-down wall or either deck.
import { CARDS as C, HEROES } from './cards.js';
import { Game, quote, autopay, card, free, wallCount, minions, isWallCard, range, rage, tied, declared, tally, targets, live, MEMORY, POWERS, sum, hits, has, minAtk, RAGE, SUPER } from './engine.js';

export const RIVALS = {
  timmy: { n: 'Timmy', line: 'Swings big. Forgets to block.', level: 'Easy', card: 0.35, guard: 0.45, fx: 0.4, noise: 2.6, hold: 0.6, rest: 0.85, most: 1, decks: ['paul', 'brie', 'drew'] },
  johnny: { n: 'Johnny', line: 'Lives for the long combo.', level: 'Medium', card: 0.6, guard: 0.65, fx: 1.1, noise: 1.8, hold: 0.75, rest: 0.65, most: 2, decks: ['cass', 'art', 'paul', 'drew'] },
  spike: { n: 'Spike', line: 'Counts everything. Plays to win.', level: 'Hard', card: 0.95, guard: 1, fx: 1, noise: 0.05, hold: 0.9, blk: 1.1, esc: 0.4, ahead: 14, wide: 7, decks: ['anne', 'ari', 'cass', 'drew'] },
};
const top = (l, f) => { let b, v = -Infinity; for (const x of l) { const n = f(x); if (n > v) { v = n; b = x; } } return b; };

// How much a card is worth keeping in hand.
export function worth(S, p, id) {
  const c = card(S, id), q = S.p[p]; if (!c) return 1; let v = 1.5;
  if (c.k === 'a') v += c.a * 0.13 - c.s * 0.15; else if (c.k === 'g') v += range(S, p) <= 1 ? 1.4 : 0.4; else if ('dx'.includes(c.k)) v += 0.7; else if (c.k === 'b' || c.k === 'm') v += 1; else v += 0.5;
  if (q.hand.filter((i) => S.name[i] === S.name[id]).length > 1) v -= 0.25; return v;
}
const memWorth = (S, p) => (id) => { const n = S.name[id]; return n && C[n].t.includes('// ◆') ? 1.6 : 1; };

// Every sensible answer to a main, block or react decision, paid for.
export function options(S, p, win) {
  const q = S.p[p], r = S.p[1 - p], out = [], keep = (id) => worth(S, p, id);
  const add = (a) => { const k = quote(S, p, a, win); if (k.err) return; const pay = autopay(S, p, a, k, keep, memWorth(S, p)); if (pay) out.push({ a: { ...a, ...pay }, k }); };
  const foes = [undefined, ...minions(S, 1 - p)];
  for (const c of [...q.hand, ...q.wall.filter(isWallCard).map((w) => w.id)]) {
    const n = S.name[c], x = C[n], a = { do: 'play', c };
    if (win === 'block' && !'it'.includes(x.k)) continue;
    if (x.k === 'a') for (const tgt of foes) {
      const b = tgt === undefined ? a : { ...a, tgt };
      if (n === 'Long Slash' || n === 'Door Kick') { add({ ...b, mode: 0 }); add({ ...b, mode: 1 }); } else add(b);
      if (n === 'Cinder Kick' && q.mem.length) add({ ...b, burn: q.mem.slice().sort((y, z) => memWorth(S, p)(y) - memWorth(S, p)(z))[0] });
    }
    else if (x.k === 'x') { for (const pick of targets(S, p, /^Arc/.test(x.t))) add({ ...a, pick }); if (!/^Arc/.test(x.t)) { const l = q.hand.filter((i) => i !== c).sort((y, z) => setWorth(S, p, z) - setWorth(S, p, y)); if (l.length) add({ ...a, pick: 'wall', card: l[0] }); } }
    else if (n === 'Phase Shift') { add({ ...a, mode: 0 }); add({ ...a, mode: 1 }); }
    else if (n === 'Magnetar Drop') { const x2 = Math.max(0, range(S, p)); add({ ...a, x: x2 }); } else add(a);
  }
  for (const c of q.mem) { const m = MEMORY[S.name[c]]; if (!m || (win === 'block' && m.k !== 'i')) continue; if (m.k === 'x') for (const pick of targets(S, p, true)) add({ do: 'mem', c, pick }); else add({ do: 'mem', c }); }
  for (const x of POWERS[q.hero]) {
    if (win === 'block' && !x.inst) continue; if (win === 'react' && !x.re && !x.inst) continue;
    const h = { do: 'hero', a: x.a }, w = q.wall.map((y, i) => (y && !y.min ? i : -1)).filter((i) => i >= 0).sort((i, j) => wallWorth(S, p, i) - wallWorth(S, p, j));
    if (x.a === 'latch' || x.a === 'blade') add(q.t.gale && x.a === 'latch' ? h : { ...h, at: w[0] });
    else if (x.a === 'case') { for (const el of ['V', 'P']) if (w.length) add({ ...h, at: w[0], el }); }
    else if (x.a === 'fuse') { for (const b of live(S, p)) add({ ...h, b: b.id }); }
    else if (x.a === 'refuel') { const l = q.hand.slice().sort((y, z) => setWorth(S, p, z) - setWorth(S, p, y)); const set = l.slice(0, Math.min(2, free(S, p).length)); if (set.length || !q.blade) add({ ...h, set }); }   // one that does nothing could go round forever with a free Latch
    else if (x.a === 'cyclone') for (const n of [0, 1, 2, 3]) { if (n <= w.length) add({ ...h, vent: w.slice(0, n) }); }
    else if (x.a === 'bite') { for (const at of minions(S, p)) for (const tgt of foes) add({ ...h, at, tgt }); }
    else if (x.a === 'rise') { for (const c of new Set(q.gr.filter((i) => card(S, i).k === 'm'))) for (const tgt of foes) add({ ...h, c, tgt }); }
    else if (x.a === 'peace') { for (const at of minions(S, p)) add({ ...h, at }); } else add(h);
  }
  return out;
}
function setWorth(S, p, id) {                       // how good it'd be face down in the wall
  const c = card(S, id); if (!c) return 0; let v = 1;
  if (/Sprung/.test(c.t)) v += 2.5; if ('dxr'.includes(c.k)) v += 1.4; if (c.k === 'i') v += 1; if (c.k === 'b') v += 1.3; if (c.k === 'g') v += 0.6; if (c.k === 'm') v -= 0.8; return v;
}
const wallWorth = (S, p, i) => { const w = S.p[p].wall[i]; return w.side ? 0 : setWorth(S, p, w.id) + (w.tat ? 0.3 : 0); };

export function botMove(g, who = 'spike', rnd = Math.random) {
  const S = g.S, d = g.d, p = d.who, W = typeof who === 'object' ? who : RIVALS[who] || RIVALS.spike, q = S.p[p], r = S.p[1 - p], t = q.t, jig = () => (rnd() - 0.5) * W.noise;
  if (d.k === 'auto') return {};
  if (d.k === 'pick') return { v: pick() };
  if (d.k === 'main') return W.ahead ? ahead() : main(); if (d.k === 'block') return block(); return react();

  function hpw(n, hp) { return n >= hp ? 40 : n * (hp <= 8 ? 1.35 : hp <= 14 ? 1.1 : 1); }     // what n damage is worth
  function price(o) {                                                                           // what a move uses up
    const a = o.a, hand = (a.pitch || []).length + (a.do === 'play' && q.hand.includes(a.c) ? 1 : 0), wall = a.do === 'play' && !q.hand.includes(a.c) ? 0.5 : 0;
    return hand * (d.k === 'main' ? W.card : 1) + wall + (o.k.rec + (o.k.link || 0)) * (q.mem.length > 5 ? 0.05 : 0.35) - (a.pitch || []).length * 0.3;
  }
  function fx(txt, f = 1) {                                                                       // what the words on a card are worth
    let v = 0; const has = (x) => txt.includes(x);
    if (/[Dd]raw a card/.test(txt)) v += 1.1; if (has('Draw 2') || has('draw 2')) v += 2.1; const b = /Bank (\d)/.exec(txt); if (b) v += 0.7 * b[1]; if (has('Null')) v += r.mem.length ? 0.8 : 0;
    if (/stand\b/.test(txt)) v += q.hand.length > 1 ? 2.2 : 0.4; if (has('Chain Link this turn is free')) v += 0.8; if (has('Reel')) v += 0.7; if (/next attack/.test(txt)) v += q.hand.length > 2 ? 1.3 : 0.1;
    if (has('Place')) v += 0.8; if (has('Tether') && !tied(S, p)) v += 1.5; if (has('Flinch')) v += 0.8; if (has('Rise')) v += 1; if (has('Undertow')) v += 0.5; if (has('Prep')) v += 0.3; return v * f * W.fx;
  }
  function strike(name, o, tgt) {                                                                 // what declaring this attack is worth
    const D = declared(S, p, name, o), atk = Math.max(0, D.base + sum(D.mods)) * D.hits + (q.hero === 'drew' && C[name]?.r > 0 && q.mem.length >= 2 ? D.hits : 0), txt = C[name]?.t.split('//')[0] || '';
    if (tgt !== undefined) { const w = r.wall[tgt], left = 3 - w.crumbs; return (D.base + sum(D.mods) >= left ? 2.6 + minAtk(S, 1 - p, w) * 0.4 : 0.4) + fx(txt.replace(/On block[^¶]*/, ''), 0.9); }
    const h = r.hand.length, can = Math.min(h, D.gc ?? 9), likely = Math.min(can, h >= 5 ? 1.7 : h >= 3 ? 1.2 : h * 0.4), through = Math.max(atk * 0.12, atk - 3 * likely), hit = 1 - Math.min(0.75, 3 * can / Math.max(1, atk) * 0.4);
    return hpw(through, r.mettle) + (can * 3 < atk && atk - can * 3 >= r.mettle ? 30 : 0) + (atk - through) * 0.28 + fx(txt, hit) + (D.gc !== null ? 0.6 : 0) + (q.hero === 'art' && q.wall.some((w) => w && card(S, w.id)?.k === 'b') ? 1.5 : 0);
  }
  function value(o) {
    const a = o.a;
    if (a.do === 'play') {
      const n = S.name[a.c], c = C[n], wall = !q.hand.includes(a.c), leaving = wall;
      if (c.k === 'a') return strike(n, { wall, leaving, mode: a.mode, burn: a.burn, tgt: a.tgt }, a.tgt) - (a.burn != null ? 0.4 : 0) + (n === 'Long Slash' && a.mode === 1 ? -0.3 : 0);
      if (c.k === 'g') { const reach = c.r === 'X' ? a.x : Number(/Grab (\d)/.exec(c.t)[1]); return range(S, p) <= reach ? hpw(Number(/deal (\d)/.exec(c.t)[1]), r.mettle) + fx(c.t) + 0.5 : -9; }
      if (c.k === 'b') return C[n].a * 0.55 + (r.live.length ? 0 : 1);
      if (c.k === 'm') return minions(S, p).length < 3 ? 4.2 : 1;
      if (c.k === 'c') return n === 'Wind Up' ? 4 + ([...q.hand, ...q.wall.filter(isWallCard).map((w) => w.id)].some((i) => card(S, i)?.k === 'b') ? 3 : 0) : 2.2;
      if (c.k === 't') return q.staff === null ? 1.8 : -1;
      switch (n) {
        case 'Hunger': return q.hand.length > 2 && q.mem.length < 3 ? 2.4 : -1;
        case 'Point Blank': case 'Whetstone': return attackNext() ? 2.6 : -3;
        case 'Lift Off': return 1.8 + (t.dealt && attackNext() ? 1.8 : 0);
        case 'Preheat': return q.gr.some((i) => card(S, i).k === 'm') && free(S, p).length ? 3 : -2;
        case 'Bench Rest': return q.hand.some((i) => card(S, i)?.k === 'm') ? 2.8 : -3;
        case 'Maglev Step': return range(S, p) > 0 && q.hand.some((i) => card(S, i)?.k === 'g') ? 2.4 : -3;
        case 'Phase Shift': return a.mode === 0 ? saved(3, 1) : attackNext() ? 1.8 : -3;
        case 'Bookmark': return Math.max(0, q.grasp - q.hand.length + 1 + o.k.pips.length) * 1.1 - 0.5;
        case 'Cold Storage': return q.hand.length > 2 ? 1.6 : -1; case 'Queue Up': return 2.2; case 'Slack Water': return -0.5; case 'Yeast': return 1.4;
      }
      return fx(c.t, 1.1) + (c.r ? 0.3 : 0.4);
    }
    if (a.do === 'mem') { const n = S.name[a.c]; if (n === 'Heavy Slash') return attackNext() ? 1.7 : -3; if (n === 'Deluge Drop') return 0.7; if (n === 'Storm Front') return q.wall.some((w) => w && card(S, w.id)?.k === 'b') ? 3 : -3; if (n === 'Cloud Splitter') return 1.4; if (n === 'Lingering Cut') return 0.3; return 0; }
    const more = q.hand.some((i) => 'agcmb'.includes(card(S, i)?.k)) || q.wall.some((w) => isWallCard(w) && card(S, w.id)?.k === 'a');
    switch (a.a) {
      case 'step': return more ? 4 : 0.2;
      case 'edge': return strike('Remnant Edge', { src: 'super' }) - 0.5;
      case 'hook': return attackNext(2) ? 2.6 : 1.4;
      case 'sanzu': return strike('Sanzu Crossing', { src: 'super' }) + (r.hand.length ? -1.5 : 1);
      case 'fuse': { const b = live(S, p).find((x) => x.id === a.b); return b.on === 1 - p ? (b.fuse === 1 ? 2.5 + (r.hand.length < 3 ? 2 : 0) : 1) : -5; }
      case 'fire': return 3 * r.live.filter((b) => b.own === p).length + 3.2 * Math.min(2, q.hand.filter((i) => card(S, i)?.k === 'b').length) - 1.5;
      case 'latch': return more && (q.hand.length > 1 || t.gale) ? 3.4 : -2;
      case 'blade': return attackNext() ? 0.9 : -1;
      case 'refuel': return (q.blade ? 0.2 : 1.3) + a.set.length * 1.1 - 1;
      case 'cyclone': return strike('Cyclone Cut', { src: 'super', vents: a.vent.length }) - a.vent.length * 1.1;
      case 'gale': return q.hand.length >= 5 ? 3 : -2;
      case 'case': return wallCount(S, p) ? 1.1 : 0;
      case 'charge': return q.mettle > 14 && q.hand.length > 3 && !q.stood ? 1 : -4;
      case 'scan': return q.mem.length < 4 ? 0.9 : -1;
      case 'test': return free(S, p).length >= 2 ? 2.4 : 0.6;
      case 'bite': { const w = q.wall[a.at]; return strike(S.name[w.id], { src: 'minion', atk: minAtk(S, p, w), tgt: a.tgt }, a.tgt) + 1.2; }
      case 'rise': return strike(S.name[a.c], { src: 'minion', atk: 2, tgt: a.tgt }, a.tgt) + 2;
      case 'batch': return q.gr.filter((i) => card(S, i).k === 'm').length >= 2 && free(S, p).length >= 2 ? 4 : -2;
      case 'tidal': return range(S, p) <= 0 ? hpw(5, r.mettle) + 1 : -9;
    }
    return 0;
  }
  function attackNext(n = 1) { return (q.stood || (t.linkable && q.mem.length)) && q.hand.filter((i) => 'a'.includes(card(S, i)?.k)).length + q.wall.filter((w) => isWallCard(w) && card(S, w.id)?.k === 'a').length >= n && q.hand.length > n; }

  // Try the best few ideas out on an imagined table: your hidden cards are guesses from what your hero usually plays.
  function ahead() {
    const l = options(S, p, 'main').map((o) => ({ a: o.a, v: value(o) - price(o) })).sort((a, b) => b.v - a.v).slice(0, W.wide), end = finish(); if (!l.length) return end;
    const all = [...l.map((x) => ({ a: x.a, n: 0, s: x.v * 0.15 })), { a: end, n: 0, s: 0 }], till = Date.now() + 700;
    for (let k = 0; k < W.ahead && (k < 2 || Date.now() < till); k++) { const st = imagine(S, p, rnd); for (const x of all) { x.s += future(structuredClone(st), x.a, p, rnd); x.n++; } }
    return top(all, (x) => x.s / x.n + jig()).a;
  }
  function finish() {
    const a = { do: 'end', set: null, mag: null };
    if (free(S, p).length && q.hand.length) a.set = top(q.hand, (id) => setWorth(S, p, id) + jig() * 0.5);
    if (q.hero === 'paul' && !r.magnet && q.mem.length) a.mag = q.mem.slice().sort((x, y) => memWorth(S, p)(x) - memWorth(S, p)(y))[0]; return a;
  }
  function main() {
    if (W.rest && !q.stood && rnd() < W.rest) return finish();      // an easy rival is often happy with one attack
    const l = options(S, p, 'main').map((o) => ({ o, v: value(o) - price(o) + jig() })), best = top(l, (x) => x.v);
    // Your hand fills back up when your turn ends, so an unused card is a wasted one: a move only has to be worth something.
    const spare = (x) => x.v + ((x.o.a.pitch || []).length + (x.o.a.do === 'play' && q.hand.includes(x.o.a.c) ? 1 : 0)) * W.card * W.hold;
    const go = best && best.v > 0 ? best : top(l, spare); if (go && spare(go) > 0.3) return go.o.a;
    return finish();
  }
  // How much a further n of blocking or -ATK is worth against the attack on the table.
  // cut lowers every hit, a block guards one
  function saved(n, cut) { const A = S.at; if (!A || A.by === p || A.tgt) return -9; const T = tally(S), now = T.dmg, then = A.hits === 1 ? Math.max(0, now - n) : cut ? T.through.reduce((x, t) => x + Math.max(0, t - n), 0) : tally(S, [n]).dmg; return now ? hpw(now, q.mettle) - hpw(then, q.mettle) + (then === 0 ? fullBonus() : 0) : -9; }
  function fullBonus() { const A = S.at, txt = C[A.name]?.t.split('//')[0] || ''; return (/On hit/.test(txt) ? 1.2 : 0) + (S.p[A.by].hero === 'ari' && S.p[A.by].blade ? 1 : 0) + (S.p[A.by].t.sting ? 1 : 0); }
  function block() {
    const A = S.at, now = hpw(tally(S).dmg, q.mettle), hand = q.hand.slice().sort((x, y) => worth(S, p, x) - worth(S, p, y)), max = Math.min(A.gc ?? 9, hand.length, W.most ?? 5), tat = q.wall.map((w, i) => (w?.tat ? i : -1)).filter((i) => i >= 0);
    let best = { v: -0.01, a: { blk: [], tat: [] } };
    for (let nt = 0; nt <= Math.min(1, tat.length); nt++) for (let n = 0; n <= max; n++) {
      if (!n && !nt) continue; const l = hand.slice(0, n), A0 = A.tat; A.tat = tat.slice(0, nt).map((i) => q.wall[i].id); const T = tally(S, l.map((i) => card(S, i).b)); A.tat = A0;
      const cost = l.reduce((s, id, i) => s + worth(S, p, id) * (W.blk ?? 0.72) * (1 + Math.max(0, i + 1 - Math.max(0, hand.length - 3)) * (W.esc ?? 0)), 0) + nt * 0.8, v = (now - hpw(T.dmg, q.mettle) + (T.dmg ? 0 : fullBonus())) * W.guard - cost * (q.mettle <= 6 ? 0.6 : 1) + jig() * 0.6;
      if (v > best.v) best = { v, a: { blk: l, tat: tat.slice(0, nt) } };
    }
    return best.a;
  }
  function react() {
    const A = S.at, l = [];
    for (const o of options(S, p, 'react')) {
      const a = o.a, n = a.do === 'hero' ? POWERS[q.hero].find((x) => x.a === a.a).n : S.name[a.c], c = C[n]; let v = -9;
      if (a.do === 'hero') { if (a.a === 'eye') v = saved(4, 1) + 1; if (a.a === 'peace') v = saved(4, 1) - 1.5; if (a.a === 'sanzu') v = hpw(tied(S, p) ? 5 : 3, r.mettle) + (A?.by === p ? 0 : -0.4); if (a.a === 'scan') v = -1; }
      else if (a.do === 'play' && c.k === 'd') { const e = card(S, a.c).b, b = blockOf(n); v = saved(b) + (c.t.includes('Deal 2') || (/deal 2/.test(c.t) && tied(S, p)) ? 1.8 : 0) + (tally(S).dmg <= b && tally(S).dmg ? fx(c.t, 0.8) : 0); void e; }
      else if (a.do === 'mem' && n === 'Crimson Cleave') v = saved(2, 1);
      else if (n === 'Phase Shift') v = saved(3, 1);
      else if ((a.do === 'play' && c.k === 'r') || n === 'Spiral Rend') { if (A && A.by === p) { const b = (A.name && n === 'Tailwind' ? 3 : 2) * A.hits, T = tally(S), gap = T.stopped - T.total; v = A.tgt ? -1 : T.dmg > 0 ? hpw(T.dmg + b, r.mettle) - hpw(T.dmg, r.mettle) + 0.2 : gap < b ? b - gap + fx(C[A.name]?.t || '', 0.8) : -5; if (r.hand.length > 3) v -= 0.4; if (n === 'Fan the Flames' && A.src === 'bomb') v += 0.7; } }
      else if (a.pick !== undefined && a.pick !== 'wall') v = threat(a.pick);
      else if (a.pick === 'wall') v = q.hand.length > 3 ? 1.6 + fx(c.t.split('either way')[1] || '', 1) * 0.5 : -1;
      if (v > -5) l.push({ a, v: v - price(o) * 0.9 + jig() });
    }
    const best = top(l, (x) => x.v); return best && best.v > 0.3 ? best.a : { do: 'pass' };
  }
  function blockOf(n) { let b = C[n].b; if (n === 'Anvil Guard' && wallCount(S, p) >= 4) b += 2; if (n === 'Tidewall' && q.hand.length >= 3) b += 2; if (S.at?.name === 'Squall Strike') b = Math.max(0, b - 3); return b; }
  function threat(i) {
    const X = S.at || S.ac, x = i === -1 ? X : X.stack[i], n = x.name, c = C[n];
    if (i === -1 && X === S.at) return hpw(tally(S).dmg, q.mettle) + 1.5; if (x.kind === 'super' || x.sup) return n === 'Firestorm' ? 6 : 4; if (n === 'Magnetize') return 1; if (n === 'Hook Throw') return 2.4; if (n === 'Refuel') return 1.5; if (c?.k === 'b') return c.a * 0.45; if (c?.k === 'm') return 3; return 2.2;
  }

  function pick() {
    const F = d.from, n = d.max, keep = (id) => worth(S, p, id), low = F.slice().sort((a, b) => keep(a) - keep(b)), ok = d.loose ? F.filter(d.loose) : F, best = (f, m = n) => ok.slice().sort((a, b) => f(b) - f(a)).slice(0, m);
    if (d.type === 'theirmem') return best((id) => (C[S.name[id]].t.includes('◆') ? 2 : 1) + rnd() * 0.1);
    if (d.type === 'opt') return [tied(S, p) ? 1 : 0];
    if (d.type === 'bomb') { const all = [...S.p[0].live, ...S.p[1].live]; return best((id) => { const b = all.find((x) => x.id === id); return C[S.name[id]].a - b.fuse * 2; }, 1); }
    if (d.type === 'wall') { if (d.why === 'Yeast') return best(() => 0, 1); if (/^Plant/.test(d.text)) return best((i) => C[S.name[q.wall[i].id]].a, 1); if (/^Reload/.test(d.text)) return ok.filter((i) => 'ag'.includes(card(S, q.wall[i].id)?.k)).slice(0, n); return ok.slice(0, n); }
    if (d.type === 'gr') return /minion/.test(d.text) ? best(() => 1, 1) : best((id) => keep(id)).slice(0, n);
    if (d.type === 'mem') { if (d.why === 'Blood Rage') { const x = Math.max(0, Math.min(n, q.mem.length - RAGE + 1)); return low.slice(0, q.mettle <= 6 || rnd() < 0.7 ? x : 0); } if (d.why === 'Remnant Edge') return best(memWorth(S, p), 1); return best(keep, n); }
    if (d.type === 'peek') { if (d.order) return best(keep); if (d.why === 'Hilt Bash') return keep(F[0]) < 1.9 ? F : []; if (d.why === 'Batch Prep') return ok.filter((id) => card(S, id).k === 'm').slice(0, n); return best(memWorth(S, p), 1); }
    if (d.type === 'any') return best((id) => C[S.name[id]].a, 1);
    if (/^Prep/.test(d.text)) { const m = ok.filter((id) => card(S, id).k === 'm'); return m.length > 1 || (m.length && !free(S, p).length) ? m.slice(0, 1) : []; }
    if (/^Swap/.test(d.text)) return [];
    if (/^Place/.test(d.text)) return best((id) => setWorth(S, p, id));
    if (d.why === 'Hunger') return low.slice(0, Math.max(0, Math.min(n, 3 - q.mem.length)));
    if (d.why === 'Cold Storage') return best(memWorth(S, p), 1);
    if (/minion|bomb/.test(d.text)) return best((id) => C[S.name[id]].a || 1);
    if (/face down/.test(d.text)) return best((id) => setWorth(S, p, id));
    return d.may ? [] : low.slice(0, Math.max(d.min, 1));
  }
  void HEROES; void hits; void has; void rage; void SUPER;
}

const QUICK = { card: 0.5, guard: 0.8, fx: 1, noise: 0.3, hold: 0.9, blk: 1.1, esc: 0.4 };
function imagine(S, p, rnd) {
  const T = structuredClone({ ...S, log: [], ev: [] }), r = 1 - p, mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const own = mix(T.p[p].deck.map((i) => T.name[i])); T.p[p].deck.forEach((id, i) => { T.name[id] = own[i]; });
  const q = T.p[r], pool = HEROES[q.hero].deck.flatMap((c) => [c, c]), seen = [...q.hand, ...q.wall.filter(Boolean).map((w) => w.id), ...q.mem, ...q.gr, ...T.p[0].live.concat(T.p[1].live).filter((b) => b.own === r).map((b) => b.id), ...(q.staff !== null ? [q.staff] : [])].filter((i) => T.pub[i]);
  for (const i of seen) { const k = pool.indexOf(T.name[i]); if (k >= 0) pool.splice(k, 1); }
  mix(pool); let k = 0; for (const id of [...q.hand, ...q.out, ...q.wall.filter(Boolean).map((w) => w.id), ...q.deck]) if (!T.pub[id]) T.name[id] = pool[k++ % Math.max(1, pool.length)] || HEROES[q.hero].deck[0];
  return T;
}
function future(T, a, p, rnd) {                       // play the move, then both sides' best guesses until my next turn starts
  const g = new Game({ state: T, rnd: (n) => Math.floor(rnd() * n) }), till = T.turn + 2; if (g.submit(a).error) return -99;
  for (let n = 0; g.d && n < 160 && !(g.S.turn >= till && g.d.k === 'main'); n++) if (g.submit(botMove(g, QUICK, rnd)).error) break;
  const S = g.S, q = S.p[p], r = S.p[1 - p]; if (S.win !== null) return S.win === p ? 60 : -60;
  const side = (x) => x.wall.reduce((n, w) => n + (w ? (w.min ? 1.6 : w.up ? 0.9 : 0.8) : 0), 0) + Math.min(3, x.mem.length) * 0.35 + (x.hero === 'ari' && x.blade ? 0.8 : 0);
  const bombs = (o) => r.live.concat(q.live).filter((b) => b.own === o).length;
  return (q.mettle - r.mettle) + (q.mettle <= 6 ? (q.mettle - 6) * 0.5 : 0) - (r.mettle <= 6 ? (r.mettle - 6) * 0.5 : 0) + side(q) - side(r) + q.hand.length * 0.9 + (bombs(p) - bombs(1 - p)) * 1.5 + (q.tether ? -0.7 : 0) + (r.tether ? 0.7 : 0);
}
