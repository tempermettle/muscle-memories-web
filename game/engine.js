// The rules of Muscle Memories, v26-2 (Instinct). No page code in here, and nothing random that isn't seeded.
//
// A Game asks for one decision at a time (game.d) and game.submit(answer) moves it on.
// Cards are numbered. S.name[id] is null when this browser isn't allowed to know what the card is: a rival's hand,
// face-down wall and deck. When a card turns face up, only its owner's browser can say what it is, so submit() returns
// its name for the rival's copy. If a rival's move turns one of your cards up, the game asks you first with an 'auto'
// decision, which the page answers by itself.
import { CARDS as C, HEROES, METTLE, WALL } from './cards.js';
import { stream, shuffle } from './rand.js';

export { METTLE, WALL };
export const DECK = 40, COPIES = 2, RAGE = 4, SUPER = 2, FUSE = (n) => (n === 'Powder Keg' ? 2 : 1), LIFE = 3;
const uniq = (l) => new Set(l).size === l.length;
const DONE = Symbol('done');

export function deckProblems(deck) {
  const out = [], n = {};
  if (!deck || !Object.hasOwn(HEROES, deck.hero) || !Array.isArray(deck.cards)) return ['That isn’t a deck.'];
  const h = HEROES[deck.hero];
  for (const c of deck.cards) {
    if (typeof c !== 'string' || !Object.hasOwn(C, c)) return ['There’s a card in there that doesn’t exist.'];
    n[c] = (n[c] || 0) + 1;
  }
  if (deck.cards.length !== DECK) out.push(`Your deck has ${deck.cards.length} cards. It needs ${DECK}.`);
  for (const c in n) {
    if (n[c] > COPIES) out.push(`You have ${n[c]} of ${c}. The limit is ${COPIES}.`);
    const no = notFor(c, deck.hero); if (no) out.push(no);
  }
  void h; return out;
}
export function notFor(name, hero) {
  const c = C[name], h = HEROES[hero];
  if (c.only && c.only !== hero) return `${name} only works with ${HEROES[c.only].n}.`;
  if (c.c !== 'G' && { Z: 'Zoner', M: 'Midrange', R: 'Rushdown', C: 'Grappler' }[c.c] !== h.cls) return `${h.n} can’t use ${name}. It isn’t a ${h.cls} card.`;
  return null;
}
export const missing = (name, hero) => [...C[name].e].filter((e) => !HEROES[hero].el.includes(e)).length;

// ---------- looking things up
export const nm = (S, id) => S.name[id];
export const card = (S, id) => C[S.name[id]];
export const hits = (c) => Number(/Multi-hit (\d)/.exec(c.t)?.[1] || 1);
export const has = (S, p, n) => S.p[p].mem.some((id) => S.name[id] === n);                       // a ◆ Static that's on
export const free = (S, p) => [0, 1, 2, 3].filter((i) => !S.p[p].wall[i]);
export const wallCount = (S, p) => S.p[p].wall.filter(Boolean).length;
export const minions = (S, p) => S.p[p].wall.map((w, i) => (w?.min ? i : -1)).filter((i) => i >= 0);
export const isWallCard = (w) => !!w && !w.min && !w.tat;                                          // one you can play from the wall
export const range = (S, p) => { const r = S.p[1 - p], n = r.wall.filter((w) => w && !w.min).length; return Math.max(0, n - S.p[p].t.stepIn - (r.magnet ? 1 : 0)); };
export const rage = (S, p) => S.p[p].hero === 'drew' && S.p[p].mem.length >= RAGE;
export const tied = (S, p) => S.p[1 - p].tether;                                                    // the opponent is tethered to p
const swordLike = (S, A) => S.p[A.by].hero === 'drew' && ((A.src === 'card' && C[A.name].r > 0) || A.name === 'Remnant Edge');
export const where = (S, p, id) => { const q = S.p[p]; if (q.hand.includes(id)) return 'hand'; const i = q.wall.findIndex((w) => w?.id === id); if (i >= 0) return i; return q.mem.includes(id) ? 'mem' : null; };
export const minAtk = (S, p, w) => C[S.name[w.id]].a + 2 * S.p[p].wall.filter((x) => x?.min && x !== w && S.name[x.id] === 'Crown Loaf').length;

export function linkCost(S, p, skim = 0) {
  const t = S.p[p].t; if (t.free || has(S, p, 'Cold Storage')) return 0;
  return Math.max(0, 1 - (S.p[0].tether || S.p[1].tether ? 1 : 0) - t.linkDisc - skim);
}
// Startup, as a list of what each symbol takes. '*' takes anything.
export function pipsOf(S, p, name, sprung = false, tax = 0) {
  const c = C[name], home = HEROES[S.p[p].hero].el, out = [];
  let n = c.s; if (c.c === 'G') return Array(n + tax).fill('*');   // a Generic costs a number, and any card pays it
  if (sprung && /this costs 1 less Startup/.test(c.t)) n = Math.max(1, n - 1);
  if (c.k === 'g' && S.p[p].t.grabDisc) n = Math.max(1, n - S.p[p].t.grabDisc);
  if (c.e.length === 2 && n === 1) out.push([...c.e].some((e) => home.includes(e)) ? c.e : '*');
  else for (let i = 0; i < n; i++) { const e = c.e[i % c.e.length]; out.push(home.includes(e) ? e : '*'); }
  for (let i = 0; i < missing(name, S.p[p].hero) + tax; i++) out.push('*');
  return out;
}
const memPip = (S, p, name, e) => { const m = !HEROES[S.p[p].hero].el.includes(e); return m ? ['*', ...Array(C[name].c === 'G' ? 0 : missing(name, S.p[p].hero)).fill('*')] : [e]; };
export function covers(S, ids, pips) {                 // can these cards pay these symbols, one each?
  if (ids.length !== pips.length) return false; const el = ids.map((i) => card(S, i)?.e || '');
  const go = (k, left) => k === pips.length || left.some((j) => (pips[k] === '*' || [...pips[k]].some((e) => el[j].includes(e))) && go(k + 1, left.filter((x) => x !== j)));
  return go(0, ids.map((_, i) => i));
}

// ◆ abilities you use from Memory
export const MEMORY = {
  'Heavy Slash': { k: 'i', turn: true }, 'Lingering Cut': { k: 'i', pip: 'V' }, 'Crimson Cleave': { k: 'd' }, 'Cloud Splitter': { k: 'i', pip: 'W' }, 'Storm Front': { k: 'i', pip: 'A' },
  'Spiral Rend': { k: 'r', pip: 'A' }, 'Singularity': { k: 'd', pip: 'V' }, 'Short Circuit': { k: 'x', pip: 'P' }, 'Breaker Lariat': { k: 'x', pip: 'P' }, 'Deluge Drop': { k: 'i', pip: 'W' },
};
// What heroes can do, and what it takes. use: your fighter's action. sup: a super.
export const POWERS = {
  drew: [{ a: 'step', n: 'Shadowstep', t: 'After your attack or Action without Recovery, put 1 Memory on the bottom of your deck to stand. Once per turn.' }, { a: 'edge', n: 'Remnant Edge', sup: 1, use: 1, t: 'Attack for 10 with Guard Crush 2, Blood Rage only. Then all but 1 of your Memory goes to the bottom of your deck.' }],
  anne: [{ a: 'hook', n: 'Hook Throw', use: 1, t: 'Tether them. Once per turn.' }, { a: 'sanzu', n: 'Sanzu Crossing', sup: 1, use: 1, re: 1, t: 'Attack for 1, 3 times. Or as a Reaction: deal 1 damage 3 times. 5 times if they’re tethered.' }],
  art: [{ a: 'fuse', n: 'Short Fuse', t: 'Take a fuse counter off one of your live bombs. Once per turn, and not on your first turn.' }, { a: 'fire', n: 'Firestorm', sup: 1, t: 'Throw up to 2 bombs from hand, free. Then every live bomb of yours on their wall goes off. Not on your first turn.' }, { a: 'eye', n: 'Eye of the Storm', sup: 1, re: 1, t: 'When you’re attacked: the attack gets -4 ATK. Then you may plant a bomb.' }],
  ari: [{ a: 'latch', n: 'Latch', t: 'Put a wall card on the bottom of your deck to stand.' }, { a: 'blade', n: 'Swap Blades', t: 'Put a wall card on the bottom of your deck to get your blade back.' }, { a: 'refuel', n: 'Refuel', use: 1, t: 'Set up to 2 hand cards into your wall and get your blade back.' }, { a: 'cyclone', n: 'Cyclone Cut', sup: 1, use: 1, t: 'Attack for 4 with Guard Crush 2. +3 ATK for each wall card you put on the bottom of your deck.' }, { a: 'gale', n: 'Gale Force', sup: 1, t: 'Latch is free this turn. Get your blade back.' }],
  cass: [{ a: 'case', n: 'Case Swap', t: 'Put a wall card on the bottom of your deck, then choose Void or Plasma. Reveal until you find one, and put it face up into your wall. Once per turn.' }, { a: 'charge', n: 'Recharge', t: 'Only with no Memory: lose 4 Mettle to Bank 1. Once per turn.' }, { a: 'scan', n: 'Deep Scan', sup: 1, inst: 1, t: 'Look at your top 5 cards. Put 1 into your Memory and the rest on the bottom.' }, { a: 'test', n: 'Test Case', sup: 1, t: 'Put up to the top 2 cards of your deck face up into your wall.' }],
  brie: [{ a: 'bite', n: 'Send a minion', t: 'A standing minion rests and attacks. It doesn’t use your action.' }, { a: 'rise', n: 'Rise', t: 'Put a minion from your graveyard into your wall, standing. It attacks at once, free.' }, { a: 'batch', n: 'Fresh Batch', sup: 1, t: 'Rise 2 more times this turn, for no Memory.' }, { a: 'peace', n: 'Peace Offering', sup: 1, re: 1, t: 'When you’re attacked: destroy one of your minions. The attack gets -4 ATK.' }],
  paul: [{ a: 'tidal', n: 'Tidal Breaker', sup: 1, use: 1, t: 'Grab 0: deal 5 damage, then Reel 1.' }],
};
export const power = (S, p, a) => POWERS[S.p[p].hero].find((x) => x.a === a);

// ---------- working out an attack
// What it looks like as it's declared. Used by the rules, the page and the practice rivals.
export function declared(S, p, name, o = {}) {           // o = { wall, mode, burn, src, vents, minion }
  const c = C[name], q = S.p[p], r = S.p[1 - p], t = q.t, src = o.src || 'card', tie = tied(S, p), mods = [];
  const add = (n, why) => { if (n) mods.push([n, why]); };
  let base = c ? c.a : { 'Remnant Edge': 10, 'Sanzu Crossing': 1, 'Cyclone Cut': 4 }[name], h = c ? hits(c) : name === 'Sanzu Crossing' ? (tie ? 5 : 3) : 1, gc = null, und = false, noDR = false;
  const crush = (n) => { gc = gc === null ? n : Math.min(gc, n); };
  const text = c?.t.split('//')[0] || '', g = /^Guard Crush (\d)/.exec(text) || /¶ Guard Crush (\d)/.exec(text); if (g) crush(Number(g[1]));
  if (/^(Its attacks have )?Guard Crush 1/.test(text)) crush(1);
  if (name === 'Remnant Edge' || name === 'Cyclone Cut') crush(2);
  if (src === 'minion') base = o.atk;
  switch (name) {
    case 'Vaulting Kick': if (wallCount(S, 1 - p) >= 2) add(2, 'their wall'); break;
    case 'Long Slash': if (o.mode === 0) add(2, 'Adapt'); break;
    case 'Door Kick': if (o.mode === 0) add(2, 'Adapt'); else crush(1); break;
    case 'Frenzied Slash': if (t.atks) add(2, 'Follow-up'); break;
    case 'Ankle Cutter': if (tie) crush(1); break;
    case 'Cloud Splitter': if (tie) add(2, 'tethered'); break;
    case 'Iron Fan': und = true; break;
    case 'Claw Hook': noDR = true; break;
    case 'Flare Strike': if (!t.atks) crush(1); break;
    case 'Cinder Kick': if (o.burn !== undefined && o.burn !== null) add(3, 'Burn'); break;
    case 'Blast Radius': if (t.booms) add(2, 'a bomb went off'); break;
    case 'Gale Strike': if (t.dealt) add(3, 'Opening'); break;
    case 'Whirl Cut': if (t.atks >= 2) h++; break;
    case 'Freefall': if (!wallCount(S, p) || (wallCount(S, p) === 1 && o.leaving)) add(3, 'empty wall'); break;
    case 'Full Weight': if (wallCount(S, p) - (o.leaving ? 1 : 0) >= 3) add(2, 'full wall'); break;
    case 'Gravity Well': if (o.wall) add(2, 'Sprung'); break;
    case 'Charged Orb': case 'Ion Probe': case 'Null Bolt': if (o.wall) add(3, 'Sprung'); break;
    case 'Dark Current': if (r.mem.length <= 3) add(2, 'Barren'); break;
    case 'Hearth Strike': if (r.mettle < q.mettle) add(2, 'Momentum'); break;
    case 'Rolling Pin': add(Math.min(3, minions(S, p).length), 'minions'); break;
    case 'Cyclone Cut': add(3 * (o.vents || 0), 'wall cards'); break;
  }
  if (src === 'card' || src === 'super') {
    for (const [n, why] of t.next.atk) add(n, why);
    if (t.next.gc) crush(t.next.gc); if (t.next.und) und = true;
    if (q.hero === 'ari' && q.blade) add(1, 'blade');
  }
  if (o.wall && has(S, p, 'Stasis Field')) crush(2);
  if (o.wall && q.staff !== null && S.name[q.staff] === 'Accelerator') noDR = true;
  if (r.dark && !o.tgt) add(3, 'Blackout');
  return { base, mods, hits: h, gc, und, noDR };
}
export const sum = (l) => l.reduce((a, [n]) => a + n, 0);
export function drBlock(S, p, name) {                     // what a Defence Reaction would block for right now
  const q = S.p[p]; let n = C[name].b;
  if (name === 'Anvil Guard' && q.wall.filter((w) => w).length >= 3) n += 2;
  if (name === 'Tidewall' && q.hand.length >= 3) n += 2;
  if (S.at?.name === 'Squall Strike') n = Math.max(0, n - 3);
  return n;
}
// The exchange as it stands: every hit, what's stopping it, and the damage that gets through. by[i] is the cards on hit i, spare the ones that had nothing left to stop.
// extra is blocks still being chosen: numbers, or { n, id } to have them show up in by.
export function tally(S, extra = []) {
  const A = S.at, why = A.mods.slice(); if (swordLike(S, A) && S.p[A.by].mem.length >= 3) why.push([1, 'Blood']);
  const atk = Array(A.hits).fill(Math.max(0, A.base + sum(why))), blk = atk.map(() => 0), by = atk.map(() => []), spare = [], left = (i) => atk[i] - blk[i];
  const worst = (skip) => atk.map((_, i) => i).filter((i) => i !== skip).sort((a, b) => left(b) - left(a))[0];
  if (!A.tgt) {
    const l = [...A.blk.map((id) => ({ n: card(S, id).b, id })), ...A.stack.filter((x) => x.block && !x.out).map((x) => ({ n: x.block, id: x.id })), ...extra.map((x) => (typeof x === 'number' ? { n: x, id: null } : x))].sort((a, b) => b.n - a.n);
    for (const x of l) { const i = worst(); (left(i) > 0 ? by[i] : spare).push(x.id); blk[i] += x.n; }
    for (let i = 0; i < A.tat.length; i++) { const a = worst(), b = worst(a); (left(a) > 0 ? by[a] : spare).push(A.tat[i]); if (b !== undefined && left(b) > 0) by[b].push(A.tat[i]); blk[a] += 3; if (b !== undefined) blk[b] += 3; }
  }
  const through = atk.map((a, i) => Math.max(0, a - blk[i])), n = through.reduce((a, b) => a + b, 0), plus = n && !A.tgt0 && S.p[A.by].t.sting && A.src !== 'bomb' ? 1 : 0;
  return { atk, blk, by, spare, through, why, dmg: n + plus, total: atk.reduce((a, b) => a + b, 0), stopped: blk.reduce((a, b) => a + b, 0), landed: through.filter((x) => x > 0).length };
}
// What a counter could hit. arc: Reactions too.
export function targets(S, p, arc) {
  const l = [], base = S.ac && S.ac.by !== p && S.ac.kind !== 'grab' && S.ac.kind !== 'end' && !S.ac.out ? S.ac : S.at && S.at.by !== p && S.at.src === 'super' && !S.at.out ? S.at : null;
  if (base) l.push(-1);
  (S.at || S.ac)?.stack.forEach((x, i) => { if (x.by !== p && !x.out && (x.sup || arc)) l.push(i); });
  return l;
}

// ---------- is this allowed, and what does it cost?
// Returns { err } or { pips, rec, link }. win is where we are: 'main', 'block' or 'react'.
export function quote(S, p, a, win) {
  const q = S.p[p], t = q.t, no = (err) => ({ err }), out = { pips: [], rec: 0, link: null }, A = S.at, mine = S.who === p;
  const action = (skim) => {
    if (win !== 'main') return 'Your fighter can only do that on your turn, with nothing else going on.';
    if (q.stood) return null; if (t.noStand) return 'Your fighter can’t stand again this turn.';
    if (!t.linkable) return 'Your fighter is rested. You can Chain Link after an attack connects or an Action resolves.';
    out.link = linkCost(S, p, skim); return out.link > q.mem.length ? 'You need a card in Memory to Chain Link.' : null;
  };
  if (a.do === 'play') {
    const at = where(S, p, a.c), c = card(S, a.c), n = S.name[a.c]; if (at === null || at === 'mem' || !c) return no('You can’t play that from there.');
    const w = at === 'hand' ? null : q.wall[at];
    if (w) { if (!isWallCard(w)) return no('That’s already in play.'); if (w.side) return no('Tesla Coil can’t be played again until your next turn.'); if (t.noWall) return no('Smoke Bomb: you can’t play from your wall this turn.'); }
    let e = null;
    if ('acgmb'.includes(c.k)) e = action(n === 'Iron Fan' ? 1 : 0);
    if (e) return no(e);
    if (c.k === 'm' && !w && !free(S, p).length) return no('Your wall is full.');
    if (n === 'Bookmark' && !(mine && win === 'main')) return no('Only on your turn.');
    if (n === 'Bench Rest' && !free(S, p).length) return no('Your wall is full.');
    if (c.k === 'i' && n === 'Point Blank' && !mine) return no('Save it for your own turn.');
    if (['Whetstone', 'Lift Off', 'Maglev Step', 'Preheat'].includes(n) && !mine) return no('Save it for your own turn.');
    if ('drx'.includes(c.k)) {
      if (win !== 'react') return no(c.k === 'd' ? 'Play this after blocks, when you’re attacked. Or block with it.' : c.k === 'r' ? 'Play this after blocks, on an attack of yours.' : 'Play this to answer something.');
      if (S.ac?.kind === 'end' && !S.ac.stack.some((x) => x.by !== p && !x.out)) return no('Only Instants can be played as a turn ends.');
      if (c.k === 'd' && (!A || A.by === p)) return no('Only when you’re being attacked.');
      if (c.k === 'd' && A.tgt) return no('An attack on a minion can’t be blocked.');
      if (c.k === 'd' && A.noDR) return no('Defence Reactions can’t be played against this attack.');
      if (c.k === 'r' && (!A || A.by !== p)) return no('Only on an attack of yours.');
      if (c.k === 'x') {
        const arc = /^Arc/.test(c.t), l = targets(S, p, arc);
        if (arc ? !l.length : !l.length && !(free(S, p).length + (w ? 1 : 0) && q.hand.filter((i) => i !== a.c).length)) return no(arc ? 'There’s nothing here it can counter.' : 'There’s nothing to counter, and no card or space for the wall.');
        if (a.pick !== undefined && !(a.pick === 'wall' ? !arc && (free(S, p).length || w) && q.hand.includes(a.card) && a.card !== a.c : l.includes(a.pick))) return no('Pick something it can do.');
      }
    }
    if (c.k === 'i' && n === 'Phase Shift' && a.mode === 0 && !(A && A.by !== p)) return no('Nobody’s attacking you.');
    if (c.k === 'i' && n === 'Phase Shift' && a.mode === 1 && !mine) return no('Save that one for your own turn.');
    if (n === 'Magnetar Drop') { if (a.x !== undefined && !(Number.isInteger(a.x) && a.x >= 0 && a.x <= 9)) return no('Pick a number for X.'); }
    if (S.p[p].hero === 'drew' && c.r === 0 && q.mem.length - (out.link || 0) >= RAGE) return no('Blood Rage: you can’t play cards without Recovery.');
    out.pips = pipsOf(S, p, n, w !== null, 'drx'.includes(c.k) && A && A.by !== p && A.name === 'Shock Strike' ? 1 : 0);
    out.rec = c.r === 'X' ? a.x || 0 : c.r;
    if (a.tgt !== undefined && a.tgt !== null && !(c.k === 'a' && S.p[1 - p].wall[a.tgt]?.min)) return no('That isn’t a minion.');
    if (a.burn !== undefined && a.burn !== null && n !== 'Cinder Kick') return no('Only Cinder Kick burns.');
    if (a.mode !== undefined && ![0, 1].includes(a.mode)) return no('Pick one.');
  } else if (a.do === 'mem') {
    const n = S.name[a.c], m = MEMORY[n]; if (!q.mem.includes(a.c) || !m) return no('That has no ability to use from Memory.');
    if (m.k === 'i' && m.turn && !mine) return no('Save it for your own turn.');
    if (n === 'Storm Front' && !q.wall.some(isWallCard)) return no('There’s nothing in your wall to plant.');
    if (n === 'Lingering Cut' && !S.p[1 - p].mem.length) return no('Their Memory is empty.');
    if (n === 'Cloud Splitter' && tied(S, p)) return no('They’re already tethered.');
    if (m.k === 'd' && (win !== 'react' || !A || A.by === p)) return no('Only after blocks, when you’re being attacked.');
    if (m.k === 'r' && (win !== 'react' || !A || A.by !== p)) return no('Only after blocks, on an attack of yours.');
    if (n === 'Singularity' && !S.p[1 - p].mem.length) return no('Their Memory is empty.');
    if (m.k === 'x') { const l = win === 'react' ? targets(S, p, true) : []; if (!l.length) return no('There’s nothing here it can counter.'); if (a.pick !== undefined && !l.includes(a.pick)) return no('Pick something it can counter.'); }
    if (m.pip) out.pips = memPip(S, p, n, m.pip);
  } else if (a.do === 'hero') {
    const x = POWERS[q.hero].find((y) => y.a === a.a); if (!x) return no('Your hero can’t do that.');
    const react = x.re && win === 'react', once = () => (t.used[a.a] ? 'You’ve already done that this turn.' : null);
    if (x.re && !react && !x.use) return no('Only after blocks, when you’re being attacked.');
    if (!x.re && !x.inst && win !== 'main') return no('Only on your turn, with nothing else going on.');
    if (x.use && !react) { const e = action(0); if (e) return no(e); }
    if (x.sup) out.rec = SUPER;
    const slot = () => (a.at !== undefined && !isWallCard(q.wall[a.at]) && !q.wall[a.at]?.tat ? 'Pick a card in your wall.' : null), any = q.wall.some((w) => w && !w.min);
    const e = {
      step: () => { out.rec = 1; return once() || (rage(S, p) ? 'You can’t Shadowstep in Blood Rage.' : q.stood ? 'You’re already standing.' : t.noStand ? 'Your fighter can’t stand again this turn.' : !t.last ? 'Only right after your attack or Action card without Recovery.' : null); },
      edge: () => (q.mem.length - (out.link || 0) < RAGE ? 'Only in Blood Rage, with 4 or more cards in Memory.' : null),
      hook: () => { out.pips = ['AW']; return once() || (tied(S, p) ? 'They’re already tethered.' : null); },
      sanzu: () => null,
      fuse: () => { out.rec = has(S, p, 'Pilot Light') ? 0 : 1; const l = live(S, p); return once() || (early(S, p) ? 'Your bombs can’t go off on your first turn.' : !l.length ? 'You’ve no live bombs.' : a.b !== undefined && !l.some((b) => b.id === a.b) ? 'Pick one of your live bombs.' : null); },
      fire: () => (early(S, p) ? 'Your bombs can’t go off on your first turn.' : null),
      eye: () => (!A || A.by === p ? 'Only when you’re being attacked.' : null),
      latch: () => (q.stood ? 'You’re already standing.' : t.noStand ? 'Your fighter can’t stand again this turn.' : t.gale ? null : !any ? 'You need a card in your wall.' : slot()),
      blade: () => (q.blade ? 'You already have your blade.' : !any ? 'You need a card in your wall.' : slot()),
      refuel: () => (Array.isArray(a.set) && (a.set.length > Math.min(2, free(S, p).length) || !uniq(a.set) || !a.set.every((i) => q.hand.includes(i))) ? 'Pick up to 2 cards that fit in your wall.' : null),
      cyclone: () => (Array.isArray(a.vent) && !(uniq(a.vent) && a.vent.every((i) => q.wall[i] && !q.wall[i].min)) ? 'Pick cards in your wall.' : null),
      gale: () => null,
      case: () => once() || (!any ? 'You need a card in your wall.' : slot() || (a.el !== undefined && !['V', 'P'].includes(a.el) ? 'Void or Plasma.' : null)),
      charge: () => once() || (q.mem.length ? 'Only with no cards in Memory.' : null),
      scan: () => (q.deck.length + q.gr.length ? null : 'Your deck is empty.'),
      test: () => (!free(S, p).length ? 'Your wall is full.' : null),
      bite: () => { out.rec = 1; const l = minions(S, p).filter((i) => !q.wall[i].rest); return !l.length ? 'You’ve no minion standing.' : a.at !== undefined && !l.includes(a.at) ? 'Pick a standing minion.' : null; },
      rise: () => { out.rec = t.riseFree || q.wall.some((w) => w?.min && S.name[w.id] === 'Mother Dough') ? 0 : 1; const l = q.gr.filter((i) => card(S, i).k === 'm'); return t.rises < 1 ? 'You’ve no Rises left this turn.' : !l.length ? 'There’s no minion in your graveyard.' : !free(S, p).length ? 'Your wall is full.' : a.c !== undefined && !l.includes(a.c) ? 'Pick a minion in your graveyard.' : null; },
      batch: () => null,
      peace: () => (!A || A.by === p ? 'Only when you’re being attacked.' : !minions(S, p).length ? 'You’ve no minion to give up.' : a.at !== undefined && !minions(S, p).includes(a.at) ? 'Pick one of your minions.' : null),
      tidal: () => null,
    }[a.a](); if (e) return no(e);
    if (a.tgt !== undefined && a.tgt !== null && !S.p[1 - p].wall[a.tgt]?.min) return no('That isn’t a minion.');
  } else return no('That isn’t a move.');
  const self = a.do === 'mem' ? 1 : 0, hand = q.hand.length - (a.do === 'play' && q.hand.includes(a.c) ? 1 : 0), burn = a.burn !== undefined && a.burn !== null ? 1 : 0;
  if (hand < out.pips.length) return { ...out, err: 'You don’t have enough cards to pitch.' };
  if (q.mem.length - self + out.pips.length < out.rec + (out.link || 0) + burn || q.mem.length - self < (out.link || 0)) return { ...out, err: `You need ${out.rec + (out.link || 0) + burn} in Memory.` };
  return out;
}
export const early = (S, p) => S.who === p && S.turn <= 2;                                          // your own first turn, when your bombs' fuses don't burn
export const live = (S, p) => [0, 1].flatMap((h) => S.p[h].live.filter((b) => b.own === p).map((b) => ({ ...b, on: h })));
// Does this exact payment cover it?
export function checkPay(S, p, a, k) {
  const q = S.p[p], pitch = a.pitch || [], rec = a.rec || [], link = a.link || [], self = a.do === 'mem' || a.do === 'play' ? a.c : null;
  if (![pitch, rec, link].every((l) => Array.isArray(l) && uniq(l))) return 'That isn’t a payment.';
  if (!pitch.every((i) => q.hand.includes(i) && i !== self)) return 'Pitch cards from your hand.';
  if (a.pick === 'wall' && pitch.includes(a.card)) return 'You can’t pitch the card you’re setting.';
  if (!covers(S, pitch, k.pips)) return 'Those cards don’t pay for it.';
  if (link.length !== (k.link || 0) || !link.every((i) => q.mem.includes(i) && i !== self)) return 'Pick the Memory card for your Chain Link.';
  const burn = a.burn !== undefined && a.burn !== null ? [a.burn] : [], pool = [...q.mem, ...pitch];
  if (rec.length !== k.rec || ![...rec, ...burn].every((i) => pool.includes(i) && !link.includes(i) && i !== self) || (burn.length && rec.includes(burn[0]))) return 'Pick the Memory cards to pay with.';
  return null;
}
// A sensible payment. keep(id) scores how much you'd like to hold on to a card.
export function autopay(S, p, a, k, keep = () => 0, memKeep = keep) {
  const q = S.p[p], self = a.do === 'hero' ? null : a.c, not = new Set([self, a.card, ...(a.set || [])]), by = (f) => (x, y) => f(x) - f(y), hand = q.hand.filter((i) => !not.has(i)).sort(by(keep));
  let pitch = null; const n = k.pips.length, need = k.pips;
  const go = (i, got) => { if (got.length === n) { if (covers(S, got, need)) pitch = got; return; } for (let j = i; j < hand.length && !pitch; j++) go(j + 1, [...got, hand[j]]); };
  go(0, []); if (!pitch) return null;
  const mem = q.mem.filter((i) => i !== self && i !== a.burn).sort(by(memKeep)), link = mem.splice(0, k.link || 0), rec = [...mem, ...pitch.filter((i) => i !== a.burn)].sort(by(memKeep)).slice(0, k.rec);
  return rec.length < k.rec || link.length < (k.link || 0) ? null : { pitch, rec, link };
}

// ---------- the game
const blank = (hero) => ({ atks: 0, dealt: false, next: { atk: [], gc: null, und: false, draw: 0 }, free: false, linkDisc: 0, sting: false, stepIn: 0, grabDisc: 0, used: {}, booms: 0, noStand: false, noWall: false, gale: false, rises: hero === 'brie' ? 1 : 0, riseFree: false, last: null, linkable: false });
export class Game {
  // o = { seed, first, players: [{ name, hero, deck, secret }, ...] }. deck and secret are null for a player whose cards are hidden here.
  constructor(o) {
    if (o.state) { this.S = o.state; this.rng = [o.rnd, o.rnd]; this.dice = o.rnd; this.history = []; this.shown = {}; this.actor = null; this.S.mid = true; this.run = this.main(); this.step(); return; }   // a practice rival thinking ahead
    const S = this.S = { name: [], owner: [], pub: [], p: [], who: o.first, first: o.first, turn: 1, at: null, ac: null, now: null, win: null, how: '', log: [], ev: [], n: 0 };
    this.rng = o.players.map((q) => (q.secret ? stream(q.secret + '|' + o.seed) : null)); this.dice = stream('table|' + o.seed);
    this.history = []; this.shown = {}; this.actor = null;
    o.players.forEach((q, p) => {
      S.p.push({ name: q.name, hero: q.hero, grasp: HEROES[q.hero].grasp, mettle: o.mettle || METTLE, hand: [], deck: [], mem: [], gr: [], wall: [null, null, null, null], live: [], out: [], staff: null, stood: false, blade: q.hero === 'ari', tether: false, magnet: false, dark: false, roll: false, t: blank(q.hero) });
      S.p[p].deck = this.mix(p, q.deck ? q.deck.cards : Array(DECK).fill(null));
    });
    if (o.rig) o.rig(this); else for (const p of [0, 1]) this.draw(p, S.p[p].grasp);
    this.run = this.main(); this.step();
  }
  step(ans) { try { this.d = this.run.next(ans).value || null; } catch (e) { if (e !== DONE) throw e; } if (this.S.win !== null) this.d = null; }
  mint(p, name) { const e = this.early?.[this.S.name.length]; if (name === null && e && p === this.actor) name = e; this.S.name.push(name); this.S.owner.push(p); this.S.pub.push(false); return this.S.name.length - 1; }
  mix(p, names) { const l = this.rng[p] ? shuffle(names.slice().sort(), this.rng[p]) : names.map(() => null); return l.map((n) => this.mint(p, n)); }

  submit(ans, reveal) {
    const S = this.S, d = this.d; if (!d) return { error: 'The game is over.' };
    ans = JSON.parse(JSON.stringify(ans));
    this.early = {};                                     // cards a reshuffle inside this very move will bring in
    if (reveal) for (const k in reveal) {
      const id = Number(k), n = reveal[k];
      if (id >= S.name.length && id < S.name.length + 400 && Object.hasOwn(C, n)) { this.early[id] = n; continue; }
      if (!Object.hasOwn(C, n) || S.owner[id] !== d.who || (S.name[id] !== null && S.name[id] !== n)) return { error: 'That card can’t be what they say it is.' };
      S.name[id] = n;
    }
    let bad; try { bad = d.check(ans); } catch { bad = 'That isn’t a move.'; }
    if (bad) return { error: bad };
    this.actor = d.who; this.shown = {}; S.n++; S.ev = []; S.now = null;
    this.step(ans); this.history.push({ who: d.who, ans, r: this.shown });
    return { reveal: this.shown };
  }
  concede(p) { const S = this.S; if (S.win !== null) return; S.win = 1 - p; S.how = 'concede'; this.d = null; this.say(p, '{P} left the table.'); }

  // ---------- small moves
  say(p, t) { this.S.log.push({ p, t, turn: this.S.turn, who: this.S.who }); }
  ev(t, o = {}) { this.S.ev.push({ t, ...o }); }
  show(id) {
    const S = this.S; if (S.pub[id]) return S.name[id];
    if (S.name[id] === null || (this.actor !== null && S.owner[id] !== this.actor)) throw new Error('A hidden card turned face up without a name.');
    S.pub[id] = true; if (this.actor !== null) this.shown[id] = S.name[id]; return S.name[id];
  }
  *mine(p) { if (this.actor !== p) yield { k: 'auto', who: p, check: () => null }; }        // p's browser has to be the one to turn p's card up
  take(l, id) { const i = l.indexOf(id); if (i < 0) throw new Error('No such card'); l.splice(i, 1); return id; }
  refill(p) { const q = this.S.p[p]; if (q.deck.length || !q.gr.length) return; const l = q.gr.map((i) => this.S.name[i]); q.gr = []; q.deck = this.mix(p, l); this.say(p, '{P} shuffled {their} graveyard into a new deck.'); this.ev('shuffle', { p }); }
  draw(p, n = 1) { const q = this.S.p[p]; let got = 0; for (; n > 0; n--) { this.refill(p); if (!q.deck.length) break; q.hand.push(q.deck.shift()); got++; } return got; }
  // A card going to the bottom of a deck gets a new number, so nobody can follow it by its old one.
  bury(p, ids) { for (const id of ids) this.S.p[p].deck.push(this.mint(p, this.rng[p] || this.S.name[id] === null ? this.S.name[id] : null)); }
  toGr(id) { this.S.p[this.S.owner[id]].gr.push(id); }
  hurt(p, n, why) {
    const S = this.S, q = S.p[p]; if (n <= 0) return; q.mettle -= n; this.ev('hurt', { p, n }); if (why) this.say(p, `{P} took ${n} from ${why}.`);
    if (q.mettle <= 0) { S.win = 1 - p; S.how = 'ko'; this.say(1 - p, '{P} won the duel.'); throw DONE; }
  }
  heal(p, n) { this.S.p[p].mettle += n; this.ev('heal', { p, n }); }
  stand(p, why) { const q = this.S.p[p]; if (q.t.noStand || q.stood) return false; q.stood = true; this.ev('stand', { p, why }); this.say(p, `{P} stood back up${why ? ' with ' + why : ''}.`); return true; }
  *bank(p, n = 1) {
    const q = this.S.p[p]; let got = [];
    for (; n > 0; n--) { this.refill(p); if (!q.deck.length) break; yield* this.mine(p); const id = q.deck.shift(); got.push(this.show(id)); q.mem.push(id); }
    if (got.length) this.say(p, `{P} Banked ${got.join(' and ')}.`);
  }
  tether(p) { const r = this.S.p[1 - p]; if (r.tether) return; r.tether = true; this.ev('tether', { p: 1 - p }); this.say(p, '{P} tethered {theirs} fighter.'); }

  // ---------- asking for choices
  *pick(who, type, from, why, text, { min = 1, max = 1, may = false, loose = null, labels = null, order = false } = {}) {
    if (!from.length) return []; max = Math.min(max, from.length); min = may ? 0 : Math.min(min, max); if (!max) return [];
    const a = yield { k: 'pick', who, type, from, why, text, min, max, may, loose, labels, order, check: (a) => {
      if (!Array.isArray(a.v) || !uniq(a.v) || a.v.length > max || a.v.length < min) return 'Pick again.';
      return a.v.every((x) => from.includes(x) && (!loose || loose(x))) ? null : 'Pick one that’s lit up.';
    } };
    return a.v;
  }
  *nul(p, why) {
    const r = this.S.p[1 - p]; const [id] = yield* this.pick(p, 'theirmem', r.mem.slice(), why, 'Null: pick a card in their Memory to send to their graveyard.'); if (id === undefined) return;
    this.take(r.mem, id); r.gr.push(id); this.ev('null', { p: 1 - p, id }); this.say(p, `{P} Nulled ${this.S.name[id]}.`);
  }
  *swap(p, n, why) {
    const q = this.S.p[p], v = yield* this.pick(p, 'hand', q.hand.slice(), why, `Swap ${n}: pick up to ${n} from your hand to trade with your Memory.`, { max: Math.min(n, q.mem.length), may: true }); if (!v.length) return;
    const w = yield* this.pick(p, 'mem', q.mem.slice(), why, `Now take ${v.length === 1 ? 'one' : v.length} from your Memory.`, { min: v.length, max: v.length });
    yield* this.mine(p); for (const id of w) q.hand.push(this.take(q.mem, id)); for (const id of v) { this.show(id); q.mem.push(this.take(q.hand, id)); }
    this.say(p, `{P} Swapped ${v.length === 1 ? 'a card' : v.length + ' cards'}.`);
  }
  *place(p, n, why) {
    const S = this.S, q = S.p[p], isA = (id) => S.name[id] === null || C[S.name[id]].k === 'a';
    const v = yield* this.pick(p, 'hand', q.hand.slice(), why, `Place ${n}: put ${n === 1 ? 'an attack' : `up to ${n} attacks`} from your hand face up into your wall.`, { max: Math.min(n, free(S, p).length), may: true, loose: isA });
    yield* this.mine(p); for (const id of v) { this.show(id); q.wall[free(S, p)[0]] = { id: this.take(q.hand, id), up: true }; this.say(p, `{P} Placed ${S.name[id]}.`); }
  }
  setDown(p, id) { const S = this.S, q = S.p[p], i = free(S, p)[0]; if (i === undefined) return; q.wall[i] = { id: this.take(q.hand, id), up: false }; }
  *setOne(p, why, may = true, n = 1) {
    const S = this.S, q = S.p[p], v = yield* this.pick(p, 'hand', q.hand.slice(), why, `Put ${n === 1 ? 'a card' : `up to ${n} cards`} from your hand face down into your wall.`, { max: Math.min(n, free(S, p).length), may });
    for (const id of v) this.setDown(p, id); if (v.length) this.say(p, `{P} set ${v.length === 1 ? 'a card' : v.length + ' cards'}.`);
  }
  *reload(p, n, why) {
    const S = this.S, q = S.p[p], l = q.wall.map((w, i) => (w && !w.min && !w.tat ? i : -1)).filter((i) => i >= 0);
    const v = yield* this.pick(p, 'wall', l, why, `Reload ${n}: take ${n === 1 ? 'a card' : `up to ${n} cards`} from your wall into your hand.`, { max: n, may: true });
    for (const i of v) { q.hand.push(q.wall[i].id); q.wall[i] = null; } if (v.length) this.say(p, `{P} took ${v.length === 1 ? 'a card' : v.length + ' cards'} from {their} wall.`);
    yield* this.setOne(p, why, true, n);
  }
  *prep(p, n, why) { const q = this.S.p[p], v = yield* this.pick(p, 'hand', q.hand.slice(), why, 'Prep: you may put a card from your hand into your graveyard.', { max: n, may: true }); if (!v.length) return; yield* this.mine(p); for (const id of v) { this.show(id); q.gr.push(this.take(q.hand, id)); this.say(p, `{P} Prepped ${this.S.name[id]}.`); } }
  *ballast(p, why) { const q = this.S.p[p], v = yield* this.pick(p, 'gr', q.gr.slice(), why, 'Put up to 2 cards from your graveyard on the bottom of your deck.', { max: 2, may: true }); for (const id of v) this.take(q.gr, id); this.bury(p, v); if (v.length) this.say(p, `{P} put ${v.map((i) => this.S.name[i]).join(' and ')} on the bottom of {their} deck.`); }
  reel(p, n) { const S = this.S, r = S.p[1 - p]; let k = 0; for (; n > 0; n--) { const l = r.wall.map((w, i) => (w && !w.min ? i : -1)).filter((i) => i >= 0); if (!l.length) break; const i = l[this.dice(l.length)]; r.hand.push(r.wall[i].id); r.wall[i] = null; k++; } if (k) { this.ev('reel', { p: 1 - p }); this.say(p, `{P} Reeled ${k === 1 ? 'a card' : k + ' cards'} out of {theirs} wall.`); } }
  *plant(p, why) {
    const S = this.S, q = S.p[p], isB = (i) => { const n = S.name[q.wall[i].id]; return n === null || C[n].k === 'b'; }, l = q.wall.map((w, i) => (isWallCard(w) ? i : -1)).filter((i) => i >= 0);
    const [i] = yield* this.pick(p, 'wall', l, why, 'Plant: you may move a bomb from your wall to theirs.', { may: true, loose: isB }); if (i === undefined) return;
    yield* this.mine(p); const id = q.wall[i].id; q.wall[i] = null; this.arm(p, id, 'planted');
  }
  arm(p, id, how) { const S = this.S, n = this.show(id); S.p[1 - p].live.push({ id, own: p, fuse: FUSE(n) }); this.ev('bomb', { p: 1 - p, id }); this.say(p, `{P} ${how} ${n}.`); }
  tick(id) { for (const q of this.S.p) for (const b of q.live) if (b.id === id && b.fuse > 0 && !early(this.S, b.own)) { b.fuse--; this.ev('tick', { id }); } }
  *tickOne(p, why) { const l = live(this.S, p).filter((b) => b.fuse > 0).map((b) => b.id), [id] = l.length === 1 ? l : yield* this.pick(p, 'bomb', l, why, 'Which bomb loses a fuse counter?'); if (id !== undefined) this.tick(id); }
  vent(p, i) { const q = this.S.p[p], w = q.wall[i]; q.wall[i] = null; this.bury(p, [w.id]); }
  counter(x) { x.out = true; this.ev('counter', { name: x.name, by: 1 - x.by }); this.say(1 - x.by, `{P} countered ${x.name}.`); }
  *linked(p) { const t = this.S.p[p].t; t.free = false; this.S.p[p].stood = true; this.ev('link', { p }); this.say(p, '{P} Chain Linked.'); if (has(this.S, p, 'Queue Up')) yield* this.place(p, 1, 'Queue Up'); }

  // ---------- paying
  *pay(p, a) {                                           // the card itself has already left where it was
    const S = this.S, q = S.p[p], k = a.k, link = a.link || [], pitch = a.pitch || [], rec = a.rec || [];
    if (k.link !== null) { for (const i of link) this.take(q.mem, i); this.bury(p, link); }
    for (const i of pitch) { this.show(i); q.mem.push(this.take(q.hand, i)); }
    for (const i of rec) this.take(q.mem, i); this.bury(p, rec);
    if (a.burn !== undefined && a.burn !== null) q.gr.push(this.take(q.mem, a.burn));
    if (k.link !== null) yield* this.linked(p);
  }

  // ---------- the turn
  *main() { for (;;) { yield* this.turn(this.S.who); this.S.who = 1 - this.S.who; this.S.turn++; } }
  *turn(p) {
    const S = this.S, q = S.p[p], r = S.p[1 - p];
    if (!S.mid) {
      for (const x of S.p) x.t = blank(x.hero);
      q.stood = true; q.dark = false; r.tether = false; this.ev('turn', { p });
      for (const w of q.wall) if (w) { if (w.min) w.rest = false; w.side = false; }
      if (q.roll) { q.t.next.atk.push([2, 'Barrel Roll']); q.roll = false; }
      if (q.staff !== null) { q.mem.push(q.staff); q.staff = null; }
      if (rage(S, p)) { this.say(p, '{P} started the turn in Blood Rage.'); this.hurt(p, 2, 'Blood Rage'); }
      for (const b of live(S, p)) this.tick(b.id); yield* this.boom();
    }
    S.mid = false;
    for (;;) {
      const a = yield { k: 'main', who: p, check: (a) => (a.do === 'end' ? this.checkEnd(p, a) : this.checkMove(p, a, 'main')) };
      if (a.do === 'end') { yield* this.end(p, a); break; }
      yield* this.move(p, a, 'main'); yield* this.boom();
    }
  }
  checkEnd(p, a) {
    const S = this.S, q = S.p[p];
    if (a.set !== null && a.set !== undefined && !(q.hand.includes(a.set) && free(S, p).length)) return 'You can’t set that.';
    if (a.mag !== null && a.mag !== undefined && !(q.hero === 'paul' && !S.p[1 - p].magnet && q.mem.includes(a.mag))) return 'You can’t Magnetize right now.';
    return null;
  }
  *end(p, a) {
    const S = this.S, q = S.p[p], r = S.p[1 - p];
    if (a.set !== null && a.set !== undefined) { this.setDown(p, a.set); this.say(p, '{P} set a card.'); }
    if (a.mag !== null && a.mag !== undefined) {
      this.take(q.mem, a.mag); this.bury(p, [a.mag]); this.say(p, '{P} used Magnetize.');
      const ok = yield* this.action(p, { name: 'Magnetize', kind: 'action' }); if (ok) { r.magnet = true; this.ev('magnet', { p: 1 - p }); this.hurt(1 - p, 1, 'Magnetize'); }
    }
    if (rage(S, p)) { const v = yield* this.pick(p, 'mem', q.mem.slice(), 'Blood Rage', 'Put up to 2 Memory cards on the bottom of your deck to cool down.', { max: 2, may: true }); for (const i of v) this.take(q.mem, i); this.bury(p, v); }
    if (q.hero === 'brie') {
      let l = minions(S, p), keep; if (l.length && has(S, p, 'Yeast')) [keep] = yield* this.pick(p, 'wall', l, 'Yeast', 'Which minion stays fresh?');
      for (const i of l) if (i !== keep) this.crumb(p, i, 1);
    }
    const X = S.ac = { by: p, id: null, name: 'End of turn', kind: 'end', stack: [], out: false };      // the other player's last chance for an Instant
    yield* this.window(1 - p, 1); yield* this.unwind(X); S.ac = null; for (const x of X.stack) if (x.id !== null) this.toGr(x.id); yield* this.boom();
    for (const x of S.p) { x.hand.push(...x.out); x.out = []; }
    this.draw(p, Math.max(0, q.grasp - q.hand.length)); if (S.turn === 1) this.draw(1 - p, Math.max(0, r.grasp - r.hand.length));
    if (q.hero === 'cass' && !q.mem.length) { q.dark = true; this.ev('dark', { p }); this.say(p, '{P} ended the turn with no Memory: Blackout.'); }
  }
  crumb(p, i, n) { const q = this.S.p[p], w = q.wall[i]; w.crumbs += n; this.ev('crumb', { p, i, n }); if (w.crumbs >= LIFE) { q.wall[i] = null; q.gr.push(w.id); this.say(p, `${this.S.name[w.id]} went to {theirown} graveyard.`); } }
  *boom() {
    const S = this.S;
    for (;;) {
      const h = [0, 1].find((x) => S.p[x].live.some((b) => b.fuse <= 0)); if (h === undefined) return;
      const b = S.p[h].live.find((x) => x.fuse <= 0); S.p[h].live = S.p[h].live.filter((x) => x !== b); S.p[b.own].t.booms++;
      this.ev('boom', { p: h, id: b.id }); this.say(b.own, `${S.name[b.id]} went off.`); yield* this.attack(1 - h, { src: 'bomb', id: b.id, name: S.name[b.id] });
    }
  }

  // ---------- making a move
  checkMove(p, a, win) {
    const S = this.S; if (win === 'react' && a.do === 'pass') return null;
    if (win === 'block' && Array.isArray(a.blk)) return this.checkBlock(p, a);
    const k = quote(S, p, a, win); if (k.err) return k.err;
    if (win === 'block' && !((a.do === 'play' && 'it'.includes(card(S, a.c).k)) || (a.do === 'mem' && MEMORY[S.name[a.c]].k === 'i') || (a.do === 'hero' && power(S, p, a.a).inst))) return 'Block first.';
    if (a.do === 'play') {
      const n = S.name[a.c];
      if (['Long Slash', 'Door Kick', 'Phase Shift'].includes(n) && a.mode === undefined) return 'Pick one of the two.';
      if (card(S, a.c).k === 'x' && a.pick === undefined) return 'Pick what it does.';
    }
    if (a.do === 'mem' && MEMORY[S.name[a.c]].k === 'x' && a.pick === undefined) return 'Pick what it counters.';
    if (a.do === 'hero') {
      const q = S.p[p]; if ((a.a === 'blade' || a.a === 'case' || (a.a === 'latch' && !q.t.gale) || a.a === 'bite' || a.a === 'peace') && a.at === undefined) return 'Pick a card in your wall.';
      if (a.a === 'case' && !a.el) return 'Void or Plasma?'; if (a.a === 'rise' && a.c === undefined) return 'Pick a minion.'; if (a.a === 'fuse' && a.b === undefined) return 'Pick a bomb.'; if (a.a === 'refuel' && !Array.isArray(a.set)) return 'Pick cards to set.'; if (a.a === 'cyclone' && !Array.isArray(a.vent)) return 'Pick wall cards.';
    }
    return checkPay(S, p, a, k);
  }
  *move(p, a, win) {
    const S = this.S, q = S.p[p]; a.k = quote(S, p, a, win);
    if (a.do === 'play') return yield* this.play(p, a, win); if (a.do === 'mem') return yield* this.recallUse(p, a);
    return yield* this.hero(p, a, win); void q;
  }
  *play(p, a) {
    const S = this.S, q = S.p[p], at = where(S, p, a.c), n = this.show(a.c), c = C[n], wall = at !== 'hand';
    if (wall) q.wall[at] = null; else this.take(q.hand, a.c); S.now = { by: p, id: a.c, name: n }; this.ev('play', { p, id: a.c, name: n, wall });
    yield* this.pay(p, a); const how = wall ? ' from {their} wall' : '';
    if (wall && has(S, p, 'Autoload')) this.draw(p);
    if (wall && has(S, p, 'Capacitor')) this.hurt(1 - p, 1, 'Capacitor');
    if (c.k === 'a') { this.say(p, `{P} attacked with ${n}${how}.`); q.stood = false; q.t.last = null; q.t.linkable = false; return yield* this.attack(p, { src: 'card', id: a.c, name: n, wall, mode: a.mode, burn: a.burn, tgt: a.tgt }); }
    this.say(p, `{P} played ${n}${how}.`);
    if ('drx'.includes(c.k)) { const X = S.at || S.ac; X.stack.push({ by: p, id: a.c, name: n, wall, pick: a.pick, card: a.card, out: false, block: c.k === 'd' ? drBlock(S, p, n) : 0 }); if (c.k === 'd') X.stack.at(-1).b0 = 1; S.now = null; return; }
    if (c.k === 'i' || c.k === 't') { yield* this.instant(p, n, a, wall); if (c.k === 't') { if (q.staff !== null) q.mem.push(q.staff); q.staff = a.c; } else q.gr.push(a.c); S.now = null; return; }
    q.stood = false; q.t.last = null; q.t.linkable = false; S.now = null;
    const ok = yield* this.action(p, { id: a.c, name: n, kind: c.k === 'g' ? 'grab' : 'action', x: a.x || 0 });
    if (!ok) return;
    if (c.k === 'm') { const i = free(S, p)[0]; if (i === undefined) q.gr.push(a.c); else q.wall[i] = { id: a.c, up: true, min: true, rest: true, crumbs: 0 }; }
    else if (c.k === 'b') this.arm(p, a.c, 'threw');
    else { if (c.k === 'g') yield* this.grab(p, n, c.r === 'X' ? a.x || 0 : Number(/Grab (\d)/.exec(c.t)[1]), Number(/deal (\d)/.exec(c.t)[1])); else yield* this.doAction(p, n); q.gr.push(a.c); }
    q.t.linkable = true; if (c.r === 0) q.t.last = n;
  }
  // An Action waits for the other player to answer it. True if it goes ahead.
  *action(p, o) {
    const S = this.S, X = S.ac = { by: p, id: null, kind: 'action', ...o, stack: [], out: false };
    yield* this.window(1 - p, 1); yield* this.unwind(X); S.ac = null; for (const x of X.stack) if (x.id !== null) this.toGr(x.id);
    if (X.out) { if (X.id !== null) this.toGr(X.id); S.p[p].t.last = null; return false; } return true;
  }
  *grab(p, n, reach, dmg) {
    const S = this.S, d = range(S, p); S.p[p].t.grabDisc = 0;
    if (d > reach) { this.ev('miss', { p, name: n }); this.say(p, `${n} missed. Their wall is ${d} deep, and it reaches ${reach}.`); return; }
    this.ev('grab', { p, name: n, n: dmg }); this.hurt(1 - p, dmg, n); S.p[1 - p].magnet = false;
    if (n === 'Bite') { this.heal(p, 2); yield* this.bank(p); S.p[p].t.linkDisc++; S.p[p].t.sting = true; return; }
    if (n === 'Coil Slam') yield* this.bank(p); if (n === 'Whirlpool Throw') this.draw(p);
    this.reel(p, n === 'Maelstrom Suplex' ? 2 : 1);
  }
  *doAction(p, n) {
    const S = this.S, q = S.p[p];
    if (n === 'Wind Up') {
      this.draw(p, 2); const isB = (id) => S.name[id] === null || C[S.name[id]].k === 'b', l = [...q.hand, ...q.wall.filter(isWallCard).map((w) => w.id)];
      const [id] = yield* this.pick(p, 'any', l, n, 'You may throw a bomb from your hand or wall, free.', { may: true, loose: isB });
      if (id !== undefined) { const i = where(S, p, id); if (i === 'hand') this.take(q.hand, id); else q.wall[i] = null; yield* this.mine(p); this.arm(p, id, 'threw'); }
    }
    if (n === 'Batch Prep') {
      this.refill(p); const top = q.deck.slice(0, 3), v = yield* this.pick(p, 'peek', top, n, 'Your top cards. Put any of them into your graveyard. You’ll put the rest back in any order.', { max: 3, may: true });
      const rest = top.filter((i) => !v.includes(i)), back = rest.length > 1 ? yield* this.pick(p, 'peek', rest, n, 'Put the rest back, top card first. You’ll draw the top one.', { min: rest.length, max: rest.length, order: true }) : rest;
      yield* this.mine(p); for (const id of v) { this.take(q.deck, id); this.show(id); q.gr.push(id); } q.deck.splice(0, back.length, ...back); this.draw(p);
    }
  }
  *instant(p, n, a, wall) {
    const S = this.S, q = S.p[p], r = S.p[1 - p], t = q.t, next = (k, why = n) => t.next.atk.push([k, why]);
    switch (n) {
      case 'Hunger': { const v = yield* this.pick(p, 'hand', q.hand.slice(), n, 'Put up to 2 cards from your hand into your Memory.', { max: 2, may: true }); yield* this.mine(p); for (const id of v) { this.show(id); q.mem.push(this.take(q.hand, id)); } this.draw(p); break; }
      case 'Point Blank': next(2); t.next.und = true; break;
      case 'Pipe Smoke': this.draw(p, tied(S, p) ? 2 : 1); break;
      case 'Pilot Light': case 'Autoload': this.draw(p); break;
      case 'Resupply': this.draw(p, 1 + Math.min(2, r.live.filter((b) => b.own === p).length)); break;
      case 'Lift Off': this.draw(p); if (t.dealt) next(2); break;
      case 'Whetstone': next(3); t.next.draw++; break;
      case 'Scabbard Draw': this.draw(p, 2); yield* this.setOne(p, n, false); break;
      case 'Cold Storage': { const [id] = yield* this.pick(p, 'hand', q.hand.slice(), n, 'Put a card from your hand into your Memory.'); if (id !== undefined) { yield* this.mine(p); this.show(id); q.mem.push(this.take(q.hand, id)); } break; }
      case 'Queue Up': this.draw(p); yield* this.place(p, 2, n); break;
      case 'Bookmark': this.draw(p, Math.max(0, q.grasp - q.hand.length)); break;
      case 'Phase Shift': if (a.mode === 0) S.at?.mods.push([-3, n]); else t.next.gc = 1; break;
      case 'Bench Rest': { const isM = (id) => S.name[id] === null || C[S.name[id]].k === 'm', [id] = yield* this.pick(p, 'hand', q.hand.slice(), n, 'Put a minion from your hand into your wall, resting.', { may: true, loose: isM }); if (id !== undefined) { yield* this.mine(p); this.show(id); q.wall[free(S, p)[0]] = { id: this.take(q.hand, id), up: true, min: true, rest: true, crumbs: 0 }; } break; }
      case 'Preheat': t.rises++; break;
      case 'Yeast': yield* this.bank(p); break;
      case 'Sift': yield* this.prep(p, 1, n); this.draw(p); break;
      case 'Maglev Step': t.stepIn++; break;
      case 'Charge Cycle': this.draw(p); yield* this.bank(p); break;
      case 'Slack Water': yield* this.swap(p, 2, n); break;
    } void wall;
  }
  *recallUse(p, a) {
    const S = this.S, q = S.p[p], n = S.name[a.c], m = MEMORY[n]; this.take(q.mem, a.c); q.gr.push(a.c); this.ev('memory', { p, id: a.c, name: n }); yield* this.pay(p, a); this.say(p, `{P} used ${n} from Memory.`);
    if (m.k !== 'i') { (S.at || S.ac).stack.push({ by: p, id: null, art: n, name: n, mem: true, pick: a.pick, out: false, block: 0 }); return; }
    if (n === 'Heavy Slash') q.t.next.atk.push([2, n]); if (n === 'Lingering Cut') yield* this.nul(p, n); if (n === 'Cloud Splitter') this.tether(p); if (n === 'Storm Front') yield* this.plant(p, n); if (n === 'Deluge Drop') this.draw(p);
  }
  *hero(p, a, win) {
    const S = this.S, q = S.p[p], t = q.t, x = power(S, p, a.a); yield* this.pay(p, a); t.used[a.a] = true;
    if (x.sup) this.ev('super', { p, name: x.n }); if (a.a !== 'bite' && a.a !== 'rise') this.say(p, `{P} used ${x.n}.`);
    if (win === 'react' && x.re) { S.at || S.ac ? (S.at || S.ac).stack.push({ by: p, id: null, name: x.n, sup: true, at: a.at, out: false, block: 0 }) : 0; return; }
    if (x.use) { q.stood = false; t.last = null; t.linkable = false; }
    const go = () => this.action(p, { name: x.n, kind: 'super' });
    switch (a.a) {
      case 'step': this.stand(p, 'Shadowstep'); t.last = null; break;
      case 'edge': yield* this.attack(p, { src: 'super', name: x.n, tgt: a.tgt });
        if (q.mem.length > 1) { const [k] = yield* this.pick(p, 'mem', q.mem.slice(), x.n, 'Which Memory card do you keep?'), l = q.mem.filter((i) => i !== k); q.mem = [k]; this.bury(p, l); } break;
      case 'hook': if (yield* this.action(p, { name: x.n })) { this.tether(p); t.linkable = true; } break;
      case 'sanzu': yield* this.attack(p, { src: 'super', name: x.n, tgt: a.tgt }); break;
      case 'fuse': this.tick(a.b); break;
      case 'fire': if (yield* go()) {
        const isB = (id) => S.name[id] === null || C[S.name[id]].k === 'b', v = yield* this.pick(p, 'hand', q.hand.slice(), x.n, 'Throw up to 2 bombs from your hand.', { max: 2, may: true, loose: isB });
        yield* this.mine(p); for (const id of v) { this.take(q.hand, id); this.arm(p, id, 'threw'); } for (const b of S.p[1 - p].live) if (b.own === p) b.fuse = 0; } break;
      case 'latch': if (!t.gale) this.vent(p, a.at); this.stand(p, 'Latch'); break;
      case 'blade': this.vent(p, a.at); q.blade = true; break;
      case 'refuel': if (yield* this.action(p, { name: x.n })) { for (const id of a.set) if (q.hand.includes(id)) this.setDown(p, id); q.blade = true; t.linkable = true; } break;
      case 'cyclone': for (const i of a.vent) this.vent(p, i); yield* this.attack(p, { src: 'super', name: x.n, vents: a.vent.length, tgt: a.tgt }); break;
      case 'gale': t.gale = true; q.blade = true; break;
      case 'case': {
        this.vent(p, a.at); const seen = []; let got = null; yield* this.mine(p);
        while (q.deck.length && got === null) { const id = q.deck.shift(), c = C[this.show(id)]; if (c.e.includes(a.el)) got = id; else seen.push(id); }
        this.bury(p, seen); if (got !== null) { q.wall[free(S, p)[0]] = { id: got, up: true }; this.say(p, `{P} found ${S.name[got]}.`); } break;
      }
      case 'charge': this.hurt(p, 4, 'Recharge'); yield* this.bank(p); break;
      case 'scan': { if (q.deck.length < 5 && !q.deck.length) this.refill(p); const top = q.deck.slice(0, 5), [id] = yield* this.pick(p, 'peek', top, x.n, 'Put 1 into your Memory. The rest go on the bottom.'); yield* this.mine(p); q.deck.splice(0, top.length); if (id !== undefined) { this.show(id); q.mem.push(id); } this.bury(p, top.filter((i) => i !== id)); break; }
      case 'test': { const l = free(S, p).slice(0, 2); yield* this.mine(p); for (const i of l) { this.refill(p); if (!q.deck.length) break; const id = q.deck.shift(); this.show(id); q.wall[i] = { id, up: true }; this.say(p, `{P} loaded ${S.name[id]}.`); } break; }
      case 'bite': yield* this.minion(p, a.at, a.tgt); break;
      case 'rise': { t.rises--; const i = free(S, p)[0]; this.take(q.gr, a.c); q.wall[i] = { id: a.c, up: true, min: true, rest: false, crumbs: 0 }; this.ev('rise', { p, i }); this.say(p, `${S.name[a.c]} rose.`); yield* this.minion(p, i, a.tgt); break; }
      case 'batch': if (yield* go()) { t.rises += 2; t.riseFree = true; } break;
      case 'tidal': yield* this.action(p, { name: x.n, kind: 'grab' }); yield* this.grab(p, x.n, 0, 5); t.linkable = true; break;
    }
  }
  *minion(p, i, tgt) {
    const S = this.S, w = S.p[p].wall[i], n = S.name[w.id]; w.rest = true; this.say(p, `${n} attacked.`); yield* this.bank(p);
    if (n === 'Rye Roll') this.heal(p, 1); yield* this.attack(p, { src: 'minion', id: w.id, name: n, atk: minAtk(S, p, w), tgt });
  }

  // ---------- answering
  checkBlock(p, a) {
    const S = this.S, A = S.at, q = S.p[p], tat = a.tat || [];
    if (!uniq(a.blk) || !a.blk.every((i) => q.hand.includes(i))) return 'Block with cards from your hand.';
    if (A.gc !== null && a.blk.length > A.gc) return `Guard Crush ${A.gc}: you can block with ${A.gc} at most.`;
    return Array.isArray(tat) && uniq(tat) && tat.every((i) => q.wall[i]?.tat) ? null : 'That isn’t a Tatami.';
  }
  *window(first, passes = 0) {
    const S = this.S; let who = first;
    while (passes < 2) {
      const q = S.p[who], X = S.at || S.ac;
      const idle = !q.hand.length && !q.wall.some(isWallCard) && !q.mem.some((i) => MEMORY[S.name[i]]) && q.mem.length < SUPER;       // everyone can see they've nothing to answer with
      if (idle) { passes++; who = 1 - who; continue; }
      const a = yield { k: 'react', who, passes, check: (a) => this.checkMove(who, a, 'react') };
      if (a.do === 'pass') { passes++; who = 1 - who; continue; }
      const n = X.stack.length; yield* this.move(who, a, 'react'); passes = 0; if (X.stack.length > n) who = 1 - who;
    }
  }
  // The last thing played happens first.
  *unwind(X) {
    const S = this.S;
    for (let i = X.stack.length - 1; i >= 0; i--) {
      const x = X.stack[i], p = x.by, q = S.p[p], r = 1 - p, A = S.at; if (x.out) continue; const c = C[x.name];
      if (x.sup) {
        if (x.name === 'Sanzu Crossing') for (let k = tied(S, p) ? 5 : 3; k > 0; k--) this.hurt(r, 1, k === 1 ? x.name : null);
        if (x.name === 'Eye of the Storm') { A.mods.push([-4, x.name]); yield* this.plant(p, x.name); }
        if (x.name === 'Peace Offering') { const w = q.wall[x.at]; if (w?.min) { q.wall[x.at] = null; q.gr.push(w.id); A.mods.push([-4, x.name]); } }
        continue;
      }
      if (x.mem) {
        if (x.name === 'Crimson Cleave') A.mods.push([-2, x.name]); if (x.name === 'Singularity') yield* this.nul(p, x.name); if (x.name === 'Spiral Rend') A.mods.push([2, x.name]);
        if (x.pick !== undefined && MEMORY[x.name].k === 'x') this.counter(x.pick === -1 ? X : X.stack[x.pick]); continue;
      }
      if (c.k === 'x') {
        if (x.pick === 'wall') { if (q.hand.includes(x.card) && free(S, p).length) { this.setDown(p, x.card); this.say(p, '{P} set a card.'); } } else this.counter(x.pick === -1 ? X : X.stack[x.pick]);
        if (x.name === 'Flash Step') this.hurt(r, 1, x.name); if (x.name === 'Fade Out') yield* this.bank(p); if (x.name === 'Slip Wind') this.draw(p); if (x.name === 'Drop Ballast') yield* this.ballast(p, x.name); if (x.name === 'Surge Breaker') yield* this.swap(p, 1, x.name);
        continue;
      }
      const add = (n) => A.mods.push([n, x.name]);
      switch (x.name) {
        case 'Tailwind': add(3); break;
        case 'Pull Under': add(2); A.und = true; break;
        case 'Fan the Flames': add(2); if (A.src === 'bomb') yield* this.bank(p); break;
        case 'Thermal': add(2); A.thermal = (A.thermal || 0) + 1; break;
        case 'Swell': add(2); A.swell = (A.swell || 0) + 1; break;
        case 'Thorn Catch': this.hurt(r, 2, x.name); if (tied(S, p)) this.counter(A); break;
        case 'Taut Riposte': if (tied(S, p)) this.hurt(r, 2, x.name); break;
        case 'Capacitor': yield* this.reload(p, 1, x.name); if (x.wall) this.draw(p); break;
        case 'Stasis Field': yield* this.reload(p, 2, x.name); if (x.wall) { S.p[r].t.noStand = true; this.ev('stuck', { p: r }); } break;
      }
    }
  }

  // ---------- an attack
  *attack(p, o) {
    const S = this.S, df = 1 - p, q = S.p[p], r = S.p[df], c = C[o.name], tgt = o.tgt !== undefined && o.tgt !== null && r.wall[o.tgt]?.min ? r.wall[o.tgt] : null, fighter = o.src === 'card' || o.src === 'super';
    const A = S.at = { by: p, id: null, ...o, tgt, ...declared(S, p, o.name, { ...o, tgt }), blk: [], tat: [], stack: [], out: false, step: 'block' }; S.now = null;
    this.ev('attack', { p, name: o.name, id: A.id, src: o.src }); const draws = fighter ? q.t.next.draw : 0;
    if (fighter) { q.t.atks++; q.t.next = { atk: [], gc: null, und: false, draw: 0 }; }
    if (o.src === 'card') yield* this.onPlay(p, o);
    if (!tgt && (r.hand.length || r.wall.some((w) => w?.tat))) for (;;) {
      const a = yield { k: 'block', who: df, check: (a) => this.checkMove(df, a, 'block') };
      if (!Array.isArray(a.blk)) { yield* this.move(df, a, 'block'); continue; }
      for (const id of a.blk) { this.show(id); A.blk.push(this.take(r.hand, id)); }
      for (const i of a.tat || []) { A.tat.push(r.wall[i].id); r.wall[i] = null; }
      if (a.blk.length + A.tat.length) this.say(df, `{P} blocked with ${[...A.blk, ...A.tat].map((i) => S.name[i]).join(' and ')}.`); break;
    }
    if (o.name === 'Gust Strike' && A.blk.length + A.tat.length >= 2) A.mods.push([2, 'blocked by 2']);
    A.step = 'react'; yield* this.window(p); A.step = 'resolve'; yield* this.unwind(A);
    const done = (id, to) => { if (id !== null) (to || S.p[S.owner[id]].gr).push(id); };
    const tatami = (own, id) => { const i = free(S, own)[0]; if (i === undefined) done(id); else S.p[own].wall[i] = { id, up: true, tat: true }; };
    const clear = () => { for (const x of A.stack) if (x.id !== null) { if (x.name === 'Tatami Screen' && !x.out) tatami(x.by, x.id); else done(x.id); } for (const i of A.tat) done(i); S.at = null; };
    if (A.out) { r.hand.push(...A.blk); if (o.src !== 'minion') done(A.id); clear(); this.ev('result', { p, name: o.name, out: true }); return; }

    const T = tally(S), hit = T.dmg > 0, full = !hit;
    this.ev('result', { p, name: o.name, dmg: T.dmg, atk: T.total, blk: T.stopped, full, tgt: !!tgt, src: o.src, perfect: full && A.stack.some((x) => x.block && !x.out) });
    if (hit) q.t.dealt = true;
    if (tgt) { this.say(p, `${o.name} hit ${S.name[tgt.id]} for ${T.dmg}.`); const i = r.wall.indexOf(tgt); if (i >= 0 && hit) this.crumb(df, i, T.dmg); }
    else if (hit) { this.say(p, `${o.name} hit for ${T.dmg}.`); this.hurt(df, T.dmg); }
    else this.say(df, `{P} stopped all of ${o.name}.`);
    if (hit && !tgt && o.src !== 'bomb' && r.hero === 'paul' && q.magnet) { q.magnet = false; this.say(p, '{P} shook off the magnet.'); }

    yield* this.connect(p, o, A); if (A.blk.length) yield* this.onBlock(p, o, A);
    if (fighter && q.hero === 'art') yield* this.plant(p, 'Plant');
    if (hit) {
      yield* this.onHit(p, o, A, T); if (A.und) yield* this.bank(p);
      for (let i = 0; i < (A.thermal || 0); i++) yield* this.setOne(p, 'Thermal');
      if (o.src !== 'bomb' && q.live.length) {
        const [id] = yield* this.pick(p, 'bomb', q.live.filter((b) => b.own !== p && S.name[b.id] !== 'Sticky Bomb').map((b) => b.id), 'Pass it back', 'Your attack hit, so you may move one live bomb back to their wall.', { may: true });
        if (id !== undefined) { const b = q.live.find((x) => x.id === id); q.live = q.live.filter((x) => x !== b); r.live.push(b); this.ev('bomb', { p: df, id }); this.say(p, `{P} passed back ${S.name[id]}.`); }
      }
    } else {
      if (A.und) yield* this.bank(df); if (fighter && q.blade) { q.blade = false; this.ev('noblade', { p }); this.say(p, '{P} lost the blade.'); }
      if (o.name === 'Twin Edge') this.hurt(df, 1, o.name); if (draws) this.draw(p, draws);
      if (o.wall && q.staff !== null && S.name[q.staff] === 'Event Horizon') this.stand(p, 'Event Horizon');
      for (const x of A.stack.slice()) if (x.block !== undefined && x.b0 && !x.out) yield* this.perfect(df, x.name);
    }
    for (const i of A.blk) done(i);
    if (o.src === 'card') {
      if (o.name === 'Iron Strike') done(A.id, q.mem); else if (o.name === 'Tatami Flip') tatami(p, A.id);
      else if (o.name === 'Tesla Coil' && free(S, p).length) q.wall[free(S, p)[0]] = { id: A.id, up: true, side: true }; else done(A.id);
    } else if (o.src === 'bomb') done(A.id);
    clear(); if (fighter) { q.t.linkable = true; q.t.last = o.src === 'card' && c.r === 0 ? o.name : null; }
  }
  *onPlay(p, o) {
    const S = this.S;
    switch (o.name) {
      case 'Spark Strike': this.hurt(1 - p, 1, o.name); break;
      case 'Ripple Strike': yield* this.swap(p, 1, o.name); break;
      case 'Null Bolt': if (o.wall) yield* this.nul(p, o.name); break;
      case 'Grain Strike': yield* this.ballast(p, o.name); break;
      case 'Knead': yield* this.prep(p, 1, o.name); break;
    } void S;
  }
  *connect(p, o, A) {
    const S = this.S, q = S.p[p], r = S.p[1 - p];
    switch (o.name) {
      case 'Scorch Cut': yield* this.bank(p); break;
      case 'Tether Hook': this.tether(p); break;
      case 'Firecracker': this.draw(p); break;
      case 'Smoke Bomb': r.t.noWall = true; break;
      case 'Flyby': yield* this.setOne(p, o.name); break;
      case 'Hilt Bash': { this.refill(p); if (!q.deck.length) break; const [id] = yield* this.pick(p, 'peek', q.deck.slice(0, 1), o.name, 'Your top card. Pick it to put it on the bottom, or leave it.', { may: true }); if (id !== undefined) { this.take(q.deck, id); this.bury(p, [id]); } break; }
      case 'Charged Orb': case 'Ion Probe': case 'Null Bolt': case 'Gravity Well': case 'Singularity': yield* this.place(p, 1, o.name); break;
      case 'Static Cling': q.t.grabDisc = 1; break;
      case 'Breaker Lariat': q.t.stepIn++; break;
    } void A;
  }
  *onBlock(p, o, A) {
    if (o.name === 'Riptide Chop' || o.name === 'Polar Palm') this.reel(p, 1); if (o.name === 'Backwash Elbow') yield* this.bank(p);
    const q = this.S.p[p]; for (let i = 0; i < (A.swell || 0); i++) { const [id] = yield* this.pick(p, 'mem', q.mem.slice(), 'Swell', 'Recall: take a card from your Memory into your hand.', { may: true }); if (id !== undefined) q.hand.push(this.take(q.mem, id)); }
  }
  *onHit(p, o, A, T) {
    const S = this.S, q = S.p[p], r = S.p[1 - p], t = q.t;
    switch (o.name) {
      case 'Rushing Fang': case 'Charged Orb': case 'Null Bolt': case 'Downdraft': case 'Knead': this.stand(p, o.name); break;
      case 'Ion Probe': this.draw(p); this.stand(p, o.name); break;
      case 'Hollow Fang': case 'Dark Current': yield* this.nul(p, o.name); break;
      case 'Ashen Edge': case 'Plunge': yield* this.bank(p, 2); break;
      case 'Umbral Rend': { const l = r.wall.map((w, i) => (w ? i : -1)).filter((i) => i >= 0); if (l.length) { this.vent(1 - p, l[this.dice(l.length)]); this.say(p, '{P} tore a card out of {theirs} wall.'); } break; }
      case 'Long Slash': if (o.mode === 1) this.draw(p); break;
      case 'Low Slash': case 'Tatami Flip': t.free = true; break;
      case 'Frenzied Slash': yield* this.bank(p, T.landed); break;
      case 'Current Palm': case 'Tesla Coil': this.draw(p); break;
      case 'Sleeve Blade': t.next.atk.push([2, o.name]); break;
      case 'Swoop': t.next.atk.push([3, o.name]); break;
      case 'Long Sweep': t.next.gc = 1; break;
      case 'Claw Hook': { const [v] = yield* this.pick(p, 'opt', [0, 1], o.name, 'Claw: pick one.', { labels: ['Tether', 'Your next attack has Undertow'] }); if (v === 0) this.tether(p); else t.next.und = true; break; }
      case 'Cluster Bomb': for (const b of r.live) if (b.id !== A.id) this.tick(b.id); break;
      case 'Storm Front': for (const b of live(S, p)) this.tick(b.id); break;
      case 'Fade Strike': if (r.hand.length) { r.out.push(r.hand.splice(this.dice(r.hand.length), 1)[0]); this.say(p, '{P} made {theirs} fighter Flinch: a card is set aside this turn.'); } break;
      case 'Twist Roll': yield* this.prep(p, 1, o.name); break;
      case 'Twice-Baked': for (const w of q.wall) if (w?.min) w.rest = false; break;
      case 'Baker’s Dozen': t.rises++; break;
    }
  }
  *perfect(p, n) {
    const S = this.S, q = S.p[p], r = S.p[1 - p];
    switch (n) {
      case 'Nightfall Guard': this.hurt(1 - p, 1, n); break;
      case 'Feedback': this.hurt(1 - p, 2, n); break;
      case 'Hollow Guard': yield* this.nul(p, n); break;
      case 'Clotting Guard': yield* this.bank(p); break;
      case 'Sidestep': this.draw(p); break;
      case 'Backdraft': yield* this.plant(p, n); break;
      case 'Updraft': yield* this.tickOne(p, n); break;
      case 'Barrel Roll': q.roll = true; break;
      case 'Ground Brace': yield* this.setOne(p, n); break;
      case 'Oven Mitt': yield* this.prep(p, 1, n); break;
      case 'Hard Crust': { const [id] = yield* this.pick(p, 'gr', q.gr.filter((i) => card(S, i).k === 'm'), n, 'Take a minion back into your hand.'); if (id !== undefined) q.hand.push(this.take(q.gr, id)); break; }
      case 'Faraday Guard': r.t.noStand = true; this.ev('stuck', { p: 1 - p }); break;
      case 'Low Tide': yield* this.swap(p, 1, n); break;
    }
  }
}
// After the game both decks are opened, and each side plays the whole thing back to check nobody made a card up.
export function audit(opts, history, concededBy) {
  try {
    for (const q of opts.players) if (deckProblems(q.deck).length) return 'A deck breaks the deck rules.';
    const g = new Game(opts);
    for (const h of history) {
      if (!g.d || g.d.who !== h.who) return 'The moves don’t line up.';
      const x = g.submit(h.ans); if (x.error) return x.error;
      if (JSON.stringify(x.reveal) !== JSON.stringify(h.r)) return 'A card wasn’t what its owner said.';
    }
    return g.S.win === null && concededBy == null ? 'The game isn’t finished.' : null;
  } catch (e) { return String(e.message || e); }
}
