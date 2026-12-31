// Learn by playing: three short guided duels on the real table, with the real rules. The hands are set up ahead of time.
// One idea at a time, in as few words as it takes, shown on the table beside the thing it's about.
//
// A step is one of these:
//   { say, next }     the coach talks, and waits for the button
//   { say, keys }     your move. keys(x) lists the buttons that glow, by data-k. test(x) is the answer they add up to.
//   { rival, say }    the rival's move, which waits for the button. With auto: true it just happens.
// and any of these:
//   look   what a talking step is about: a selector
//   part   which line of the lesson's parts this belongs to
//   pick   you tap the cards you pitch yourself, instead of having them picked for you
// Reactions nobody is being taught are passed automatically. A step with react: true wants the window.
import { Game, autopay, quote, rage, linkCost } from './engine.js';
import { HEROES, CARDS } from './cards.js';
const FILL = ['Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Spark Strike', 'Hollow Fang', 'Vaulting Kick', 'Umbral Rend', 'Nightfall Guard'];
const pays = (x) => (x.u.mode === 'move' ? (x.linking ? ['go'] : x.left.length ? x.left.map((i) => 'hd' + i) : ['go']) : null);
const play = (n, o = {}) => ({ keys: (x) => pays(x) || ['hd' + x.hand(n)], test: (x) => x.pay({ do: 'play', c: x.hand(n), ...o }) });
const foe = (n, o = {}) => (x) => x.pay({ do: 'play', c: x.hand(n, 1), ...o }, 1);
const tap = (tapIt, pitch = '', go = '', link = '') => (x) => (x.u.mode !== 'move' ? tapIt : x.linking ? link : x.left.length ? (typeof pitch === 'function' ? pitch(x) : pitch) : go);
const blocks = (names) => ({ keys: (x) => { const l = names.map((n) => x.hand(n)).filter((i) => !x.u.blk?.includes(i)); return l.length ? ['hd' + l[0]] : ['go']; }, test: (x) => ({ blk: names.map((n) => x.hand(n)), tat: [] }) });
const theirs = '.rv .mt', mem = '.mem.mine', table = '.mid .ex';
const ends = { auto: true, rival: () => ({ do: 'end', set: null, mag: null }) };
// who is speaking stays the same until a step names somebody else.
export const LESSONS = [
{ id: 'fundamental', name: 'The basics', line: 'Attack, pay, attack again and block.', by: 'brie', parts: ['How you win', 'Attack', 'Pay for a card', 'Attack again', 'Block', 'Finish the fight'], done: 'That’s most of the game. In a full one you both start with 24 Mettle. New things get explained the first time they come up.',
  you: { hero: 'drew', hand: ['Spark Strike', 'Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Hollow Fang', 'Nightfall Guard'], deck: ['Clotting Guard', 'Vaulting Kick', 'Long Slash', 'Hunger', 'Lingering Cut'] }, turn: 1, rival: { hero: 'anne', mettle: 13, hand: ['Sidestep', 'Ripple Strike', 'Gust Strike'], deck: ['Current Palm', 'Tailwind', 'Long Sweep', 'Door Kick', 'Iron Fan', 'Sidestep'] },
  steps: [
    { who: 'brie', part: 0, look: theirs, say: 'This is Anne’s **Mettle**. Bring it to 0 and you win.', next: 'How?' },
    { part: (x) => (x.u.mode === 'move' ? 2 : 1), pick: true, say: tap('By attacking. Tap **Spark Strike**.', 'It costs 1, so give up 1 other card. That’s called **pitching**. Tap **Rushing Fang**.'), ...play('Spark Strike') },
    { part: 2, look: table, say: 'It’s coming in for 5 damage. Anne will **block** with a card to stop 3 of it.', next: 'Keep going', rival: (x) => ({ blk: [x.hand('Gust Strike', 1)], tat: [] }) },
    { part: 3, look: mem, say: 'The card you pitched is in your **Memory**. Spend it to attack again.', next: 'How?' },
    { part: 3, pick: true, look: (x) => (x.linking ? '.mem.mine .mc.on' : x.u.mode === 'move' && !x.left.length ? `[data-k="hd${x.u.a.c}"]` : ''), say: tap('An attack that gets through can **Chain Link** into another one. Tap **Scorch Cut**.', 'Now pay for Scorch Cut. The flame means you pitch a **Fire** card. Tap **Ashen Edge**.', 'The arrow puts 1 Memory card on the bottom of your deck. The card you just pitched covers it.', 'Pay for the Chain Link first. It costs 1 Memory.'), ...play('Scorch Cut') },
    { part: 3, look: table, say: '8 damage this time. Anne can only stop 3.', rival: (x) => ({ blk: [x.hand('Ripple Strike', 1)], tat: [] }) },
    { part: 3, say: 'You’re out of moves, so end your turn. You’ll draw back up to 6 cards.', keys: () => ['end'], test: () => ({ do: 'end', set: null, mag: null }) },
    { auto: true, rival: foe('Door Kick', { mode: 0 }) },
    { part: 4, say: (x) => (x.u.blk?.length === 2 ? 'Together they stop 6.' : x.u.blk?.length ? 'You can use more than one. Tap **Long Slash** too.' : 'Anne attacks for 8. The blue shield on a card is how much it blocks. Tap **Hunger**.'), ...blocks(['Hunger', 'Long Slash']) },
    ends,
    { part: 5, pick: true, say: tap('Anne has 5 Mettle left. Finish it with **Lingering Cut**.', (x) => (x.left.length > 1 ? 'Two Void symbols, so pitch 2 **Void** cards.' : 'One more.')), ...play('Lingering Cut') },
    { part: 5, look: table, say: '**Guard Crush 1** means Anne can only block this with 1 card. That isn’t enough.', next: 'Finish it', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
  ] },
{ id: 'basic', name: 'Hold the line', line: 'Reactions, supers and counters.', by: 'cass', parts: ['Block', 'React', 'Counter a super', 'Use your Memory', 'Win'], done: 'Block first, then react. And a card hidden in your wall can surprise your rival.',
  you: { hero: 'drew', mettle: 9, hand: ['Nightfall Guard', 'Rushing Fang', 'Hunger', 'Scorch Cut', 'Heavy Slash'], wall: ['Flash Step'], mem: ['Heavy Slash'], deck: ['Spark Strike', 'Ashen Edge', 'Vaulting Kick', 'Low Slash', 'Umbral Rend'] }, rival: { hero: 'anne', mettle: 9, hand: ['Ankle Cutter', 'Sidestep', 'Tether Hook', 'Ripple Strike', 'Current Palm'], mem: ['Iron Fan', 'Long Sweep'], deck: ['Gust Strike', 'Swell', 'Tailwind', 'Long Sweep', 'Iron Fan', 'Sleeve Blade'] }, first: 1,
  steps: [
    { auto: true, rival: foe('Tether Hook') },
    { who: 'cass', part: 0, say: (x) => (x.u.blk?.length ? 'That leaves 1. You’ll stop it in a second.' : 'Anne attacks for 4. Block with **Hunger**.'), ...blocks(['Hunger']) },
    { part: 1, say: tap('After blocks, you can play a **Reaction**. Tap **Nightfall Guard**. It stops 4 more.'), react: true, ...play('Nightfall Guard') },
    { part: 1, look: theirs, say: 'You stopped all of it. That’s a **Perfect Guard**, so Nightfall Guard did 1 damage to Anne.', next: 'Next' },
    { auto: true, rival: (x) => x.pay({ do: 'hero', a: 'sanzu', tgt: null }, 1) },
    { part: 2, look: table, say: 'This is Anne’s **super**, a fighter’s strongest move. It hits 5 times. Don’t block it, because you have something better.', keys: () => ['go'], test: () => ({ blk: [], tat: [] }) },
    { part: 2, say: (x) => (x.u.mode !== 'move' ? 'You have a card hidden in your **wall**. Anne can’t see what it is. Tap **Flash Step**.' : x.u.q ? 'It can **counter** the super, which cancels it. Pick that.' : ''), react: true, keys: (x) => (x.u.mode !== 'move' ? ['wl0'] : x.u.q ? ['opt:0'] : ['go']), test: (x) => x.pay({ do: 'play', c: x.S.p[0].wall[0].id, pick: -1 }) },
    ends,
    { part: 3, say: (x) => (x.u.mode === 'move' ? 'Your next attack gets +2 ATK, for free.' : 'Your turn. A ◆ means a card does something while it’s in your Memory. Tap **Heavy Slash**.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['mm' + x.S.p[0].mem[0]]), test: (x) => x.pay({ do: 'mem', c: x.S.p[0].mem[0] }) },
    { part: 4, say: tap('Now attack with **Scorch Cut**.', '', 'It does 10 damage now, and Anne has 7 Mettle left.'), ...play('Scorch Cut') },
    { part: 4, look: table, say: 'Anne can only stop 3 of it.', next: 'Finish it', rival: (x) => ({ blk: [x.S.p[1].hand.find((i) => x.S.name[i] !== 'Sidestep')], tat: [] }) },
  ] },
{ id: 'advanced', name: 'Blood Rage', line: 'Drew’s abilities and super.', by: 'brie', parts: ['What Memory does for you', 'Attack', 'Stand back up', 'Fill your Memory', 'Use your super', 'Finish it'], done: 'Don’t stay in Blood Rage for long, because it costs you 2 Mettle every turn. Each fighter has different abilities. Tap a fighter’s portrait to read theirs.',
  you: { hero: 'drew', mettle: 10, hand: ['Hunger', 'Hollow Fang', 'Rushing Fang', 'Vaulting Kick', 'Ashen Edge', 'Fade Strike'], mem: ['Low Slash'], deck: ['Clotting Guard', 'Scorch Cut', 'Long Slash', 'Bite'] }, rival: { hero: 'ari', mettle: 12, hand: ['Swoop', 'Hilt Bash', 'Plunge'], deck: ['Gale Strike', 'Flyby', 'Barrel Roll', 'Iron Strike', 'Freefall', 'Full Weight'] },
  steps: [
    { who: 'cass', part: 0, look: mem, say: 'With 4 cards in Memory, Drew goes into **Blood Rage** and can use a **super**. You have 1.', next: 'Get me to 4' },
    { part: 1, say: tap('Attack with **Rushing Fang**. The card you pitch goes to your Memory too.'), ...play('Rushing Fang') },
    { auto: true, rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 2), tat: [] }) },
    { part: 2, say: (x) => (x.u.mode === 'move' ? '' : 'Arielle blocked it all, so you can’t Chain Link. **Shadowstep** gets you standing again. Tap it.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpstep']), test: (x) => x.pay({ do: 'hero', a: 'step' }) },
    { part: 3, say: tap('That’s 2 in Memory. **Hunger** can put in 2 more. Tap it.'), ...play('Hunger') },
    { part: 3, say: (x) => (x.u.v?.length === 2 ? '' : x.u.v?.length ? 'One more.' : 'Pick 2 cards. Keep Fade Strike for later.'), keys: (x) => (x.u.v?.length === 2 ? ['go'] : x.S.p[0].hand.filter((i) => !x.u.v?.includes(i) && x.S.name[i] !== 'Fade Strike').map((i) => 'hd' + i)), test: (x) => ({ v: x.S.p[0].hand.filter((i) => x.S.name[i] !== 'Fade Strike').slice(0, 2) }) },
    { part: 4, say: (x) => (x.u.mode === 'move' ? 'It does 10 damage for 2 Memory.' : 'You’re in **Blood Rage**. Tap your super, **Remnant Edge**.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpedge']), test: (x) => x.pay({ do: 'hero', a: 'edge', tgt: null }) },
    { auto: true, rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
    { part: 5, say: 'It empties your Memory, but you keep 1 card. Pick one.', keys: (x) => x.S.p[0].mem.map((i) => 'mm' + i), test: (x) => ({ v: x.S.p[0].mem.slice(0, 1) }) },
    { part: 5, say: tap('Arielle has 5 Mettle left. That card pays for a Chain Link, so tap **Fade Strike**.', '', '', 'Chain Link first.'), ...play('Fade Strike') },
  ] },
];

// Things a real game brings up that the first lesson leaves out. Each is said once, the first time it matters.
const usable = (S, p, can) => [...S.p[p].hand.map((i) => ['hd' + i, i]), ...S.p[p].wall.map((w, n) => (w && !w.min && !w.tat ? ['wl' + n, w.id] : null)).filter(Boolean)].filter(([, i]) => can({ do: 'play', c: i }));
const inHand = (S, p, k, can) => S.p[p].hand.find((i) => k.includes(CARDS[S.name[i]].k) && (!can || can({ do: 'play', c: i })));
export const TIPS = [
  { id: 'block', on: 'block', at: () => '.hand', say: 'Block with cards you don’t need. You draw back up at the end of your turn, so spare cards cost you nothing.' },
  { id: 'react', on: 'react', if: (S, p, can) => usable(S, p, can).length, at: (S, p, can) => `[data-k="${usable(S, p, can)[0][0]}"]`, say: 'The lit cards can be played right now, as an answer. Use one, or press the button to let it go.' },
  { id: 'rage', on: 'main', if: (S, p) => rage(S, p), at: () => '.mem.mine', say: 'You’re in **Blood Rage**. You’ll lose 2 Mettle if your next turn starts like this, so spend some Memory first.' },
  { id: 'super', on: 'main', if: (S, p, can, sup) => sup, at: (S, p, can, sup) => `[data-k="hp${sup}"]`, say: 'You can afford your **super**, your fighter’s strongest move.' },
  { id: 'link', on: 'main', if: (S, p) => !S.p[p].stood && S.p[p].t.linkable && linkCost(S, p) && S.p[p].mem.length >= linkCost(S, p), at: () => '.mem.mine', say: 'Your attack got through, so you can **Chain Link**. Spend 1 Memory, then play another card for its usual cost.' },
  { id: 'rested', on: 'main', if: (S, p) => !S.p[p].stood && !S.p[p].t.linkable, at: () => '.who.me .ch', say: 'Your fighter is **rested**. An attack does that, and you can’t Chain Link after one that’s fully blocked. End your turn if nothing’s lit.' },
  { id: 'grab', on: 'main', if: (S, p, can) => S.p[p].stood && inHand(S, p, 'g', can) !== undefined, at: (S, p, can) => `[data-k="hd${inHand(S, p, 'g', can)}"]`, say: 'This card is a **Grab**. It can’t be blocked, but it only works if your rival’s wall has few enough cards. The number after Grab is the limit.' },
  { id: 'dia', on: 'main', if: (S, p, can) => S.p[p].mem.some((c) => can({ do: 'mem', c })), at: (S, p, can) => `[data-k="mm${S.p[p].mem.find((c) => can({ do: 'mem', c }))}"]`, say: 'This card has a ◆ ability, and you can use it from your Memory. Point at the card to read it, or hold it on a phone.' },
  { id: 'set', on: 'end', at: () => '.side.me .wall', say: 'You can hide 1 card in your **wall** before you end your turn. You’ll draw back up, so it’s an extra card for later.' },
];

function build(L) {
  return new Game({ seed: 'lesson' + L.id, first: L.first || 0, players: [L.you, L.rival].map((q, p) => ({ name: p ? HEROES[q.hero].n.split(' ')[0] : 'You', hero: q.hero, deck: { hero: q.hero, cards: [] }, secret: 'lesson' })), rig(g) {
    [L.you, L.rival].forEach((q, p) => {
      const s = g.S.p[p], mk = (l) => (l || []).map((n) => g.mint(p, n)); s.hand = mk(q.hand); s.deck = mk([...(q.deck || []), ...(p ? HEROES[q.hero].deck : FILL)]); s.mem = mk(q.mem); for (const i of s.mem) g.S.pub[i] = true; mk(q.wall).forEach((id, i) => { s.wall[i] = { id, up: false }; }); if (q.mettle) s.mettle = q.mettle;
    }); g.S.turn = L.turn || 2;
  } });
}
const must = (v, n) => { if (v === undefined) throw new Error('The lesson can’t find ' + n); return v; };
// Stands in for a Match, so the table can't tell the difference.
export class Lesson {
  constructor(n, { change = () => {}, u = () => ({}), later = (f) => f() } = {}) { Object.assign(this, { n, L: LESSONS[n], g: build(LESSONS[n]), seat: 0, stuck: null, checked: '', i: 0, did: [], busy: false, change, u, later }); this.flow(); }
  get who() { return this.L.steps.findLast((s, i) => i <= this.i && s.who)?.who || this.L.by; }
  get mood() { return this.step?.mood || 'calm'; }
  get step() { return this.L.steps[this.i]; }
  get done() { return this.i >= this.L.steps.length; }
  get over() { return this.g.S.win !== null; }
  get talking() { return !this.busy && !!(this.step?.next || this.step?.rival); }
  get button() { return this.step?.next || 'Next'; }
  get look() { const v = this.step?.look; return (typeof v === 'function' ? v(this.x) : v) || ''; }
  get part() { const v = this.step?.part; return typeof v === 'function' ? v(this.x) : v ?? this.L.parts.length; }
  get x() {
    const S = this.g.S, u = this.u(), find = (n, p = 0) => must(S.p[p].hand.find((i) => S.name[i] === n), n);
    return { S, u, linking: u.mode === 'move' && !u.q && u.linked === false, left: (u.want?.pitch || []).filter((i) => !u.pitch.includes(i)), hand: find, pay: (a, p = 0) => { const w = this.g.d.k, k = quote(S, p, a, w), pay = !k.err && autopay(S, p, a, k); return pay ? { ...a, ...pay } : must(undefined, k.err || 'a payment'); } };
  }
  get say() { const s = this.step?.say; return typeof s === 'function' ? s(this.x) : s || ''; }
  get keys() { const s = this.step; return !s || this.busy ? [] : this.talking ? ['next'] : s.keys ? s.keys(this.x) : []; }
  sub(a, me) { const i = this.i, x = this.g.submit(a); if (x.error) { if (!me) this.stuck = x.error; return x.error; } this.did.push({ i, a, me }); return null; }
  settle() { while (this.g.d && (this.g.d.k === 'auto' || (this.g.d.k === 'react' && !(this.step?.react && this.g.d.who === 0)))) if (this.sub(this.g.d.k === 'auto' ? {} : { do: 'pass' })) return; }
  flow() {      // moves nobody has to press a button for wait until the last one has been shown
    this.settle(); if (!this.step?.auto || this.stuck) return; const g = this.g; this.busy = true;
    this.later(() => { if (this.g !== g || !this.busy) return; this.busy = false; this.sub(this.step.rival(this.x)); this.i++; this.flow(); this.change(); });
  }
  forward() { this.i++; this.flow(); this.change(); }
  next() { if (!this.talking) return; if (this.step.rival) this.sub(this.step.rival(this.x)); this.forward(); }
  play(ans) { if (!this.step?.keys) return 'Hold on a second.'; const bad = this.sub(ans, true); if (bad) return bad; this.forward(); return null; }
  get canUndo() { return this.did.some((d) => d.me); }
  undo() {      // back to just before your last move
    const n = this.did.findLastIndex((d) => d.me); if (n < 0) return; this.i = this.did[n].i; this.did.length = n; this.busy = false;
    this.g = build(this.L); for (const d of this.did) this.g.submit(d.a); this.g.S.ev = []; this.change();
  }
  leave() {} close() {}
}
