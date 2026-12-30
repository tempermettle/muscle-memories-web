// Learn by playing: three short guided duels on the real table, with the real rules. The hands are set up ahead of time.
//
// A step is one of these:
//   { say, next }     the coach talks, and waits for the button
//   { say, keys }     your move. keys(x) lists the buttons that glow, by data-k. test(x) is the answer they add up to.
//   { rival, say }    the rival's move, which waits for Next so there's time to read
// Reactions nobody is being taught are passed automatically. A step with react: true wants the window.
import { Game, autopay, quote } from './engine.js';
import { HEROES } from './cards.js';
const FILL = ['Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Spark Strike', 'Hollow Fang', 'Vaulting Kick', 'Umbral Rend', 'Nightfall Guard'];
const play = (n, o = {}) => ({ keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hd' + x.hand(n)]), test: (x) => x.pay({ do: 'play', c: x.hand(n), ...o }) });
const foe = (n, o = {}) => (x) => x.pay({ do: 'play', c: x.hand(n, 1), ...o }, 1);
export const LESSONS = [
{ id: 'fundamental', name: 'Your first turn', line: 'Pitch, attack and Chain Link.', done: 'You pitched to attack, Chain Linked to keep going, and blocked on the way back. That’s most of the game.',
  you: { hero: 'drew', hand: ['Spark Strike', 'Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Hollow Fang', 'Nightfall Guard'], deck: ['Clotting Guard', 'Vaulting Kick', 'Long Slash', 'Hunger', 'Lingering Cut'] }, turn: 1, rival: { hero: 'anne', mettle: 13, hand: ['Sidestep', 'Ripple Strike', 'Gust Strike'], deck: ['Current Palm', 'Tailwind', 'Long Sweep', 'Door Kick', 'Iron Fan', 'Sidestep'] },
  steps: [
    { say: 'You’re **Drew**, along the bottom. **Anne** is across from you with 13 Mettle left. Get it to 0 and you win.', next: 'Let’s go' },
    { say: (x) => (x.u.mode === 'move' ? 'It costs 1, so you pitch any one card from your hand. I’ve picked one. You could tap another to swap. Now play it.' : 'Your fighter is standing, so you can attack. Tap **Spark Strike**.'), ...play('Spark Strike') },
    { say: 'Spark Strike dealt 1 straight away. The attack itself is 5 ATK, and Anne blocks with one card. Most cards stop 3.', rival: (x) => ({ blk: [x.hand('Gust Strike', 1)], tat: [] }) },
    { say: '2 got through. Look at your **Memory**, on the right of your wall. The card you pitched landed there. It isn’t gone, it’s fuel.', next: 'Fuel for what?' },
    { say: (x) => (x.u.mode === 'move' ? 'Two things to pay. One Fire card to pitch, then your Memory covers the **Chain Link** and the **Recovery** on the card. It’s all picked for you.' : 'Your fighter is rested now. But an attack that connects can **Chain Link**: put 1 Memory card on the bottom of your deck and go again. Tap **Scorch Cut**.'), ...play('Scorch Cut') },
    { say: 'It’s an 8. Anne blocks with one more card.', rival: (x) => ({ blk: [x.hand('Ripple Strike', 1)], tat: [] }) },
    { say: '5 more. When you’re out of moves, end your turn. You always draw back up to 6, so spend freely.', next: 'Got it' },
    { say: (x) => (x.u.mode !== 'end' ? 'Tap **End turn**.' : x.u.set === null ? 'Before you go, you can set one card face down into your **wall**. It’s one more card for later. Tap **Hollow Fang**.' : 'Now end your turn. You’ll draw back up.'), keys: (x) => (x.u.mode !== 'end' ? ['end'] : x.u.set === null ? ['hd' + x.hand('Hollow Fang')] : ['go']), test: (x) => ({ do: 'end', set: x.hand('Hollow Fang'), mag: null }) },
    { say: 'Anne’s turn. Here comes an attack.', rival: foe('Door Kick', { mode: 0 }) },
    { say: (x) => (x.u.blk?.length === 2 ? 'That’s 6 stopped. Block with those.' : 'Door Kick for 8. Tap two cards to block with: **Hunger** and **Long Slash**. Each stops 3.'), keys: (x) => (x.u.blk?.length === 2 ? ['go'] : ['Hunger', 'Long Slash'].map((n) => x.hand(n)).filter((i) => !x.u.blk?.includes(i)).map((i) => 'hd' + i)), test: (x) => ({ blk: [x.hand('Hunger'), x.hand('Long Slash')], tat: [] }) },
    { say: 'You took 2. Those cards are gone, but you kept the one that matters. Anne ends the turn.', rival: () => ({ do: 'end', set: null, mag: null }) },
    { say: (x) => (x.u.mode === 'move' ? 'It has two Void symbols, so it takes two Void cards. Swing.' : 'Anne has 5 Mettle left. Finish it with **Lingering Cut**. It’s 8 ATK with **Guard Crush 1**, so Anne can only block with one card.'), ...play('Lingering Cut') },
    { say: 'One card is all Anne gets. 8 minus 3 is 5.', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
  ] },
{ id: 'basic', name: 'Hold the line', line: 'Defence Reactions, Instants and counters.', done: 'Blocks come first, Reactions after. And a Reaction in your wall is one they can’t see coming.',
  you: { hero: 'drew', mettle: 9, hand: ['Nightfall Guard', 'Rushing Fang', 'Hunger', 'Scorch Cut', 'Heavy Slash'], wall: ['Flash Step'], mem: ['Heavy Slash'], deck: ['Spark Strike', 'Ashen Edge', 'Vaulting Kick', 'Low Slash', 'Umbral Rend'] }, rival: { hero: 'anne', mettle: 9, hand: ['Ankle Cutter', 'Sidestep', 'Tether Hook', 'Ripple Strike', 'Current Palm'], mem: ['Iron Fan', 'Long Sweep'], deck: ['Gust Strike', 'Swell', 'Tailwind', 'Long Sweep', 'Iron Fan', 'Sleeve Blade'] }, first: 1,
  steps: [
    { say: 'You’re on 9 Mettle and it’s Anne’s turn. Time to defend.', rival: foe('Tether Hook') },
    { say: (x) => (x.u.blk?.length ? 'That stops 3 of the 4. We’ll get the rest in a second.' : 'Tether Hook for 4. If it connects you’re tethered, but you can still stop the damage. Block with **Hunger**.'), keys: (x) => (x.u.blk?.length ? ['go'] : ['hd' + x.hand('Hunger')]), test: (x) => ({ blk: [x.hand('Hunger')], tat: [] }) },
    { say: (x) => (x.u.mode === 'move' ? 'It’s free. Play it.' : 'After blocks, you can each play Reactions. **Nightfall Guard** is a Defence Reaction. It stops 4 more, and if nothing gets through, that’s a **Perfect Guard**: Anne takes 1.'), react: true, ...play('Nightfall Guard') },
    { say: 'Perfect Guard. Anne took 1 for trying. Now Anne Chain Links into a super, **Sanzu Crossing**. It hits 5 times because you’re tethered.', rival: (x) => x.pay({ do: 'hero', a: 'sanzu', tgt: null }, 1) },
    { say: (x) => (x.u.blk?.length ? 'Go ahead.' : 'Each hit is only 1, and you have something better than blocking. Don’t block this one.'), keys: () => ['go'], test: () => ({ blk: [], tat: [] }) },
    { say: (x) => (x.u.mode !== 'move' ? 'There’s a **Flash Step** face down in your wall. It’s a Reaction, and it can counter a super. Tap it.' : x.u.q ? 'Choose to counter it.' : 'Do it.'), react: true, keys: (x) => (x.u.mode !== 'move' ? ['wl0'] : x.u.q ? ['opt:0'] : ['go']), test: (x) => x.pay({ do: 'play', c: x.S.p[0].wall[0].id, pick: -1 }) },
    { say: 'Countered. It does nothing, Anne’s Memory stays spent, and a countered attack can’t Chain Link.', rival: () => ({ do: 'end', set: null, mag: null }) },
    { say: (x) => (x.u.mode === 'move' ? 'It costs nothing. Use it.' : 'Your turn. That **Heavy Slash** in your Memory has a ◆ ability: your next attack gets +2 ATK. Tap it.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['mm' + x.S.p[0].mem[0], 'ma' + x.S.p[0].mem[0]]), test: (x) => x.pay({ do: 'mem', c: x.S.p[0].mem[0] }) },
    { say: (x) => (x.u.mode === 'move' ? 'Pitch, pay, swing.' : 'Now **Scorch Cut** hits for 10 instead of 8.'), ...play('Scorch Cut') },
    { say: 'Anne has 7 left and one card up. 10 minus 3 is 7.', rival: (x) => ({ blk: [x.S.p[1].hand.find((i) => x.S.name[i] !== 'Sidestep')], tat: [] }) },
  ] },
{ id: 'advanced', name: 'Blood Rage', line: 'Hero abilities and supers.', done: 'Every fighter bends the rules in their own way. Tap a portrait any time to see how.',
  you: { hero: 'drew', mettle: 10, hand: ['Hunger', 'Hollow Fang', 'Rushing Fang', 'Vaulting Kick', 'Spark Strike', 'Ashen Edge'], mem: ['Low Slash'], deck: ['Clotting Guard', 'Scorch Cut', 'Long Slash', 'Bite'] }, rival: { hero: 'ari', mettle: 14, hand: ['Swoop', 'Hilt Bash', 'Plunge'], deck: ['Gale Strike', 'Flyby', 'Barrel Roll', 'Iron Strike', 'Freefall', 'Full Weight'] },
  steps: [
    { say: 'Drew gets stronger as their Memory fills. At 4 or more they go into **Blood Rage**. It hurts, but it unlocks a super.', next: 'Show me' },
    { say: (x) => (x.u.mode === 'move' ? 'Pitch one and go.' : 'Start small. **Rushing Fang** has no Recovery, which matters in a second.'), ...play('Rushing Fang') },
    { say: 'Arielle blocks it with two cards. No damage, so your fighter stays rested.', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 2), tat: [] }) },
    { say: (x) => (x.u.mode === 'move' ? 'It’s free, once a turn.' : 'But it had no Recovery, so Drew can **Shadowstep**: stand up for free. It’s in the list under your turn.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpstep']), test: (x) => x.pay({ do: 'hero', a: 'step' }) },
    { say: (x) => (x.u.mode === 'move' ? 'Instants don’t use your action. Play it.' : 'Standing again. Now fill your Memory. **Hunger** puts 2 cards from your hand into it.'), ...play('Hunger') },
    { say: (x) => (x.u.v?.length === 2 ? 'That makes 4.' : 'Pick any two.'), keys: (x) => (x.u.v?.length === 2 ? ['go'] : x.S.p[0].hand.filter((i) => !x.u.v?.includes(i)).flatMap((i) => ['hd' + i, 'pick:' + i])), test: (x) => ({ v: x.S.p[0].hand.slice(0, 2) }) },
    { say: (x) => (x.u.mode === 'move' ? 'It costs 2 Memory, and it’s 10 ATK. **Guard Crush 2** means Arielle can block with 2 cards at most.' : '4 in Memory. That’s Blood Rage. Now use **Remnant Edge**.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpedge']), test: (x) => x.pay({ do: 'hero', a: 'edge', tgt: null }) },
    { say: 'Arielle has one card left to block with.', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
    { say: '7 got through. Afterwards Drew’s Memory burns down to one card. Pick the one you’d keep.', keys: (x) => x.S.p[0].mem.flatMap((i) => ['mm' + i, 'pick:' + i]), test: (x) => ({ v: x.S.p[0].mem.slice(0, 1) }) },
    { say: 'That’s what a super looks like, so pick your moment. If you stay in Blood Rage you lose 2 Mettle at the start of every turn.', next: 'Finish the lesson' },
  ] },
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
  constructor(n, { change = () => {}, u = () => ({}) } = {}) { Object.assign(this, { n, L: LESSONS[n], g: build(LESSONS[n]), seat: 0, stuck: null, checked: '', i: 0, change, u }); this.settle(); }
  get step() { return this.L.steps[this.i]; }
  get done() { return this.i >= this.L.steps.length; }
  get over() { return this.g.S.win !== null; }
  get talking() { return !!(this.step?.next || this.step?.rival); }
  get x() {
    const S = this.g.S, find = (n, p = 0) => must(S.p[p].hand.find((i) => S.name[i] === n), n);
    return { S, u: this.u(), hand: find, pay: (a, p = 0) => { const w = this.g.d.k, k = quote(S, p, a, w), pay = !k.err && autopay(S, p, a, k); return pay ? { ...a, ...pay } : must(undefined, k.err || 'a payment'); } };
  }
  get say() { const s = this.step?.say; return typeof s === 'function' ? s(this.x) : s || ''; }
  get keys() { const s = this.step; return !s ? [] : this.talking ? ['next'] : s.keys ? s.keys(this.x) : []; }
  settle() { while (this.g.d && (this.g.d.k === 'auto' || (this.g.d.k === 'react' && !(this.step?.react && this.g.d.who === 0)))) { const x = this.g.submit(this.g.d.k === 'auto' ? {} : { do: 'pass' }); if (x.error) { this.stuck = x.error; return; } } }
  forward() { this.i++; this.settle(); this.change(); }
  next() { if (!this.talking) return; if (this.step.rival) { const x = this.g.submit(this.step.rival(this.x)); if (x.error) this.stuck = x.error; } this.forward(); }
  play(ans) { if (!this.step?.keys) return 'Hold on a second.'; const x = this.g.submit(ans); if (x.error) return x.error; this.forward(); return null; }
  leave() {} close() {}
}
