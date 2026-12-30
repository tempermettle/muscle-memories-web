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
// who is speaking stays the same until a step names somebody else. The rival only speaks on their own moves.
export const LESSONS = [
{ id: 'fundamental', name: 'Your first turn', line: 'Pitch, attack and Chain Link.', by: 'brie', done: 'You pitched cards to pay for attacks, you used Chain Link to attack twice in a turn, and you blocked when Anne attacked you. That’s most of the game. Now sit down for a minute, Drew, because your hands are shaking. I think you’re remembering something.',
  you: { hero: 'drew', hand: ['Spark Strike', 'Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Hollow Fang', 'Nightfall Guard'], deck: ['Clotting Guard', 'Vaulting Kick', 'Long Slash', 'Hunger', 'Lingering Cut'] }, turn: 1, rival: { hero: 'anne', mettle: 13, hand: ['Sidestep', 'Ripple Strike', 'Gust Strike'], deck: ['Current Palm', 'Tailwind', 'Long Sweep', 'Door Kick', 'Iron Fan', 'Sidestep'] },
  steps: [
    { who: 'brie', say: 'Your cards are along the bottom, and Anne’s are across from you. The big number beside each of you is **Mettle**, which is how much fight you have left. Anne has 13. When it reaches 0, you win.', next: 'Let’s go' },
    { say: (x) => (x.u.mode === 'move' ? 'This card costs 1. To pay for it, you **pitch** another card from your hand, which means you give that card up. I’ve picked one for you, so go ahead and play it.' : 'You get to attack first. You do that by playing an attack card from your hand, so tap **Spark Strike**.'), ...play('Spark Strike') },
    { who: 'anne', say: 'Spark Strike did 1 damage to me as soon as you played it, and it’s about to hit me for 5 more. I’m going to **block** by using up a card from my hand. Most cards stop 3 damage.', rival: (x) => ({ blk: [x.hand('Gust Strike', 1)], tat: [] }) },
    { who: 'brie', say: 'Anne blocked 3 of the 5, so 2 got through. Now look to the right of your wall. The card you pitched is sitting there face up. That pile is your **Memory**, and it grows whenever you pitch a card.', next: 'What is Memory for?' },
    { say: (x) => (x.u.mode === 'move' ? 'Here’s how you’re paying for it. You pitch a Fire card from your hand, then spend 1 Memory on the **Chain Link** and 1 on the **Recovery** cost printed on the card. I’ve picked them all for you.' : 'You spend it to attack again. Normally you’re too tired to attack twice in a row. But if your last attack got through, you can pay 1 Memory to **Chain Link** into another one. Tap **Scorch Cut**.'), ...play('Scorch Cut') },
    { who: 'anne', say: 'That attack is worth 8 damage. I’ll block with one card to stop 3 of it, but I’ll have to take the other 5.', rival: (x) => ({ blk: [x.hand('Ripple Strike', 1)], tat: [] }) },
    { who: 'brie', say: 'That’s another 5 damage. The Memory you spent went to the bottom of your deck, so you’ll draw those cards again later. You also draw back up to 6 cards when your turn ends, so it’s safe to use up your hand.', next: 'Got it' },
    { say: (x) => (x.u.mode !== 'end' ? 'You’ve done everything you can this turn, so tap **End turn**.' : x.u.set === null ? 'Before your turn ends, you can put one card face down in your **wall**. It stays there until you need it on a later turn. Tap **Hollow Fang**.' : 'Now end your turn, and you’ll draw new cards.'), keys: (x) => (x.u.mode !== 'end' ? ['end'] : x.u.set === null ? ['hd' + x.hand('Hollow Fang')] : ['go']), test: (x) => ({ do: 'end', set: x.hand('Hollow Fang'), mag: null }) },
    { who: 'anne', say: 'It’s my turn now, so I’m going to attack you. This card is called Door Kick.', rival: foe('Door Kick', { mode: 0 }) },
    { who: 'brie', say: (x) => (x.u.blk?.length === 2 ? 'Those two cards stop 6 of the 8 damage. Now confirm your block.' : 'Door Kick does 8 damage, so let’s stop most of it. You can block with more than one card, and each of these stops 3. Tap **Hunger** and **Long Slash**.'), keys: (x) => (x.u.blk?.length === 2 ? ['go'] : ['Hunger', 'Long Slash'].map((n) => x.hand(n)).filter((i) => !x.u.blk?.includes(i)).map((i) => 'hd' + i)), test: (x) => ({ blk: [x.hand('Hunger'), x.hand('Long Slash')], tat: [] }) },
    { who: 'anne', say: 'Only 2 damage got through. You block like somebody who has fought me before, and I wish I could remember it. That’s the end of my turn.', rival: () => ({ do: 'end', set: null, mag: null }) },
    { who: 'brie', say: (x) => (x.u.mode === 'move' ? 'The two Void symbols on this card mean that you pay for it by pitching two Void cards. I’ve picked them for you, so play it.' : 'Anne has 5 Mettle left, so you can win this turn. **Lingering Cut** does 8 damage, and it has **Guard Crush 1**, which means Anne can only block it with one card. Tap it.'), ...play('Lingering Cut') },
    { who: 'anne', say: 'I can only block with one card, and that stops 3 of the 8 damage. The other 5 will get through, and I only have 5 Mettle left. You’ve won this one, Drew.', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
  ] },
{ id: 'basic', name: 'Hold the line', line: 'Defence Reactions, Instants and counters.', by: 'cass', done: 'You defended yourself well. Remember that you block first and play Reactions afterward, and that a Reaction hidden in your wall can surprise your rival. You’re shaking again, so tell me what you remember and I’ll write it down.',
  you: { hero: 'drew', mettle: 9, hand: ['Nightfall Guard', 'Rushing Fang', 'Hunger', 'Scorch Cut', 'Heavy Slash'], wall: ['Flash Step'], mem: ['Heavy Slash'], deck: ['Spark Strike', 'Ashen Edge', 'Vaulting Kick', 'Low Slash', 'Umbral Rend'] }, rival: { hero: 'anne', mettle: 9, hand: ['Ankle Cutter', 'Sidestep', 'Tether Hook', 'Ripple Strike', 'Current Palm'], mem: ['Iron Fan', 'Long Sweep'], deck: ['Gust Strike', 'Swell', 'Tailwind', 'Long Sweep', 'Iron Fan', 'Sleeve Blade'] }, first: 1,
  steps: [
    { who: 'anne', say: 'I’ve tied a knot in the broken end of my rope, so I can still use it. I’m going to try to hook you with it.', rival: foe('Tether Hook') },
    { who: 'cass', say: (x) => (x.u.blk?.length ? 'That stops 3 of the 4 damage and leaves 1. Confirm your block, and I’ll show you how to stop the last 1.' : 'Tether Hook does 4 damage, and it ties Anne’s rope to you. That’s called being **tethered**, and it happens even if you block. You can still stop the damage, so block with **Hunger**.'), keys: (x) => (x.u.blk?.length ? ['go'] : ['hd' + x.hand('Hunger')]), test: (x) => ({ blk: [x.hand('Hunger')], tat: [] }) },
    { say: (x) => (x.u.mode === 'move' ? 'This card is free to play, so play it now.' : 'After you block, there’s a moment when you can both play cards called **Reactions**. Tap **Nightfall Guard** to stop up to 4 more damage. If you stop all of it, that’s a **Perfect Guard**, and Anne takes 1 damage.'), react: true, ...play('Nightfall Guard') },
    { who: 'anne', say: 'My rope is tied to you now, so I can use my strongest attack. It’s called a super, and mine is **Sanzu Crossing**. I pay 2 Memory, and it hits a tethered fighter 5 times.', rival: (x) => x.pay({ do: 'hero', a: 'sanzu', tgt: null }, 1) },
    { who: 'cass', say: 'That’s five hits of 1 damage each. You could use up your cards to block them, but you have a card that can stop the whole attack. Choose **not to block** this time, and I’ll show you.', keys: () => ['go'], test: () => ({ blk: [], tat: [] }) },
    { say: (x) => (x.u.mode !== 'move' ? 'You have a card face down in your wall, and it’s a Reaction called **Flash Step**. Anne can see that a card is there, but can’t see which one it is. Tap it.' : x.u.q ? 'Flash Step can **counter** a super, which means it cancels the whole attack. Choose that.' : 'Now play it, and Anne’s super will be cancelled.'), react: true, keys: (x) => (x.u.mode !== 'move' ? ['wl0'] : x.u.q ? ['opt:0'] : ['go']), test: (x) => x.pay({ do: 'play', c: x.S.p[0].wall[0].id, pick: -1 }) },
    { who: 'anne', say: 'You cancelled my super, and I never saw it coming. I can only Chain Link if my attack gets through, so I can’t attack again. That’s the end of my turn.', rival: () => ({ do: 'end', set: null, mag: null }) },
    { who: 'cass', say: (x) => (x.u.mode === 'move' ? 'This doesn’t cost anything, so use it.' : 'It’s your turn. Some cards have a second ability, marked with a ◆, that you can use while the card is in your Memory. **Heavy Slash** in your Memory can make your next attack do 2 more damage. Tap it.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['mm' + x.S.p[0].mem[0], 'ma' + x.S.p[0].mem[0]]), test: (x) => x.pay({ do: 'mem', c: x.S.p[0].mem[0] }) },
    { say: (x) => (x.u.mode === 'move' ? 'I’ve picked the cards that pay for it, so go ahead and attack.' : 'Anne has 7 Mettle left. **Scorch Cut** normally does 8 damage, but this time it will do 10 because of Heavy Slash. Tap it.'), ...play('Scorch Cut') },
    { who: 'anne', say: 'I’ll block, but it won’t be enough. My card stops 3 of the 10 damage, so 7 will get through, and 7 is all the Mettle I have left. You’ve won again.', rival: (x) => ({ blk: [x.S.p[1].hand.find((i) => x.S.name[i] !== 'Sidestep')], tat: [] }) },
  ] },
{ id: 'advanced', name: 'Blood Rage', line: 'Hero abilities and supers.', by: 'brie', done: 'You filled your Memory to reach Blood Rage, used your super, and got out again before the fever could hurt you. Every fighter has different abilities like these. You can tap a fighter’s portrait during a game to read about theirs.',
  you: { hero: 'drew', mettle: 10, hand: ['Hunger', 'Hollow Fang', 'Rushing Fang', 'Vaulting Kick', 'Ashen Edge', 'Fade Strike'], mem: ['Low Slash'], deck: ['Clotting Guard', 'Scorch Cut', 'Long Slash', 'Bite'] }, rival: { hero: 'ari', mettle: 12, hand: ['Swoop', 'Hilt Bash', 'Plunge'], deck: ['Gale Strike', 'Flyby', 'Barrel Roll', 'Iron Strike', 'Freefall', 'Full Weight'] },
  steps: [
    { who: 'cass', say: 'Every fighter has special abilities, and yours use Memory. When you have 4 or more cards in Memory, you’re in **Blood Rage**, and you can use your **super**. You have 1 card there now. Let’s get to 4 and beat Arielle in one turn.', next: 'Show me' },
    { say: (x) => (x.u.mode === 'move' ? 'I’ve picked a card for you to pitch, so go ahead and attack.' : 'Start by attacking with **Rushing Fang**. Notice that this card has no Recovery symbol on it. I’ll explain why that helps you in a moment.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hd' + x.hand('Rushing Fang')]), test: (x) => x.pay({ do: 'play', c: x.hand('Rushing Fang') }) },
    { who: 'ari', say: 'I’m using two cards to block that, so none of the damage will get through. I’ve carried parcels through storms that hit harder than you do.', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 2), tat: [] }) },
    { who: 'cass', say: (x) => (x.u.mode === 'move' ? 'Shadowstep is free, and you can use it once every turn.' : 'Arielle blocked everything, so you can’t Chain Link. But after an attack with no Recovery symbol, you can use an ability called **Shadowstep**, which gets you ready to attack again. It’s in the list of moves for your turn.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpstep']), test: (x) => x.pay({ do: 'hero', a: 'step' }) },
    { say: (x) => (x.u.mode === 'move' ? 'Hunger is an **Instant**, which means that playing it doesn’t use up your attack. Go ahead and play it.' : 'You pitched a card for that attack, so you now have 2 cards in Memory. You need 4. Tap **Hunger**, which lets you put two more there.'), ...play('Hunger') },
    { who: 'brie', say: (x) => (x.u.v?.length === 2 ? 'That will make 4 cards in your Memory. Your fever is getting worse, Drew, so let’s not take long over this.' : 'Choose two cards from your hand to put into your Memory. Keep **Fade Strike** in your hand, because you’ll need it to finish the fight.'), keys: (x) => (x.u.v?.length === 2 ? ['go'] : x.S.p[0].hand.filter((i) => !x.u.v?.includes(i) && x.S.name[i] !== 'Fade Strike').flatMap((i) => ['hd' + i, 'pick:' + i])), test: (x) => ({ v: x.S.p[0].hand.filter((i) => x.S.name[i] !== 'Fade Strike').slice(0, 2) }) },
    { who: 'cass', say: (x) => (x.u.mode === 'move' ? 'It costs 2 Memory and does 10 damage. It also has **Guard Crush 2**, which means Arielle can block it with two cards at most.' : 'You’re in Blood Rage now. If you’re still in it when your next turn starts, you’ll lose 2 Mettle, so use your super right away. It’s called **Remnant Edge**.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpedge']), test: (x) => x.pay({ do: 'hero', a: 'edge', tgt: null }) },
    { who: 'ari', say: 'You say I can block with two cards, but I only have one left. It will stop 3 of the 10 damage, and I’ll have to take the rest.', rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
    { who: 'brie', say: 'That did 7 damage. After your super, the cards in your Memory go to the bottom of your deck, which ends your Blood Rage. You get to keep one of them, so choose one.', keys: (x) => x.S.p[0].mem.flatMap((i) => ['mm' + i, 'pick:' + i]), test: (x) => ({ v: x.S.p[0].mem.slice(0, 1) }) },
    { say: (x) => (x.u.mode === 'move' ? 'The Memory card you kept pays for the Chain Link. Play this, and the parcel is yours.' : 'Your super got through, so you can Chain Link into one more attack. Arielle has 5 Mettle left and no cards to block with, and **Fade Strike** does 5 damage. Tap it.'), ...play('Fade Strike') },
    { who: 'ari', say: 'I have no Mettle left and no cards to stop you, so you’ve won. I’ll keep my word, Drew. You can have the parcel.', next: 'Help Arielle up' },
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
  get who() { return this.step?.who || this.L.steps.findLast((s, i) => i <= this.i && s.who && !s.rival)?.who || this.L.by; }      // whoever spoke last, unless it was the rival's move
  get mood() { return this.step?.mood || 'calm'; }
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
