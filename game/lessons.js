// Learn by playing, in stages: Fundamentals, Basics, then any of three short advanced lessons. Real table, real rules. The hands are set up ahead of time.
// Each stage has about three ideas, and you use each one twice. The first time, the right card glows. The second time (solo) you get only the goal,
// and the glow comes after a wrong tap or 15 seconds. The rival's moves are written so that you can't lose.
//
// A step is one of these:
//   { say, next }     the coach talks, and waits for the button
//   { say, keys }     your move. keys(x) lists the buttons that glow, by data-k. test(x) is the answer they add up to.
//   { rival, say }    the rival's move, which waits for the button. With auto: true it just happens.
// and any of these:
//   solo   you're on your own: no glow until you need it. allow(x) lists everything that's a fine choice, and hint is what to say if you're stuck.
//   look   what a talking step is about: a selector
//   part   which line of the lesson's parts this belongs to
//   pick   you tap the cards you pitch yourself, instead of having them picked for you
//   with   the card a guided step pitches
//   hello  opens the lesson with a welcome in the middle of the table
//   card   holds this card up, big, so look can circle a part of it
//   hide   ending the turn asks which card to hide in your wall
// Reactions nobody is being taught are passed automatically. A step with react: true wants the window.
import { Game, autopay, covers, quote, rage, linkCost } from './engine.js';
import { HEROES, CARDS, ELEMENTS } from './cards.js';
const FILL = ['Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Spark Strike', 'Hollow Fang', 'Vaulting Kick', 'Umbral Rend', 'Nightfall Guard'];
const pays = (x) => (x.u.mode === 'move' ? (x.linking ? ['go'] : x.left.length ? x.left.map((i) => 'hd' + i) : ['go']) : null);
const play = (n, o = {}) => ({ keys: (x) => pays(x) || ['hd' + x.hand(n)], test: (x) => x.pay({ do: 'play', c: x.hand(n), ...o }) });
const foe = (n, o = {}) => (x) => x.pay({ do: 'play', c: x.hand(n, 1), ...o }, 1);
const tap = (tapIt, pitch = '', go = '', link = '') => (x) => (x.u.mode !== 'move' ? (typeof tapIt === 'function' ? tapIt(x) : tapIt) : x.linking ? link : x.left.length ? (typeof pitch === 'function' ? pitch(x) : pitch) : go);
const blocks = (names) => ({ keys: (x) => { const l = names.map((n) => x.hand(n)).filter((i) => !x.u.blk?.includes(i)); return l.length ? ['hd' + l[0]] : ['go']; }, test: (x) => ({ blk: names.map((n) => x.hand(n)), tat: [] }) });
const theirs = '.rv .mt', mem = '.mem.mine', table = '.mid .ex';
const ends = { auto: true, rival: () => ({ do: 'end', set: null, mag: null }) }, endTurn = { keys: () => ['end'], test: () => ({ do: 'end', set: null, mag: null }) };
const mineHand = (x) => x.S.p[0].hand, nm = (x, i) => x.S.name[i], hd = (l) => l.map((i) => 'hd' + i);
// Any attack you can pay for is a good answer.
const canPlay = (x, i) => { const a = { do: 'play', c: i }, k = quote(x.S, 0, a, x.k); return !k.err && !!autopay(x.S, 0, a, k); };
const attacks = (x) => mineHand(x).filter((i) => CARDS[nm(x, i)].k === 'a' && canPlay(x, i));
const colour = (x) => { const k = quote(x.S, 0, x.u.a, x.k).pips?.[0]; return !k || k === '*' ? 'any card' : `a **${ELEMENTS[k[0]]}** card, to match the [[${k[0]}]]`; };
const fits = (x) => { const k = quote(x.S, 0, x.u.a, x.k).pips || []; return mineHand(x).filter((i) => i !== x.u.a.c && (x.u.pitch.includes(i) || k.some((e) => covers(x.S, [i], [e])))); };
const freeAttack = (goal) => ({ solo: true, pick: true,
  say: tap(goal, 'Now pay for it with a card from your hand.', 'That’s paid for. Press **Attack**.', 'Pay for the Chain Link first.'), hint: (x) => tap(`Tap **${nm(x, attacks(x)[0])}**.`, () => `Pitch ${colour(x)}.`, 'Press the button to attack.', 'Press **Chain Link** to spend 1 Memory.')(x),
  keys: (x) => pays(x) || hd(attacks(x).slice(0, 1)), allow: (x) => (x.u.mode === 'move' ? (x.linking ? ['go'] : [...hd(fits(x)), ...(x.left.length ? [] : ['go'])]) : hd(attacks(x))), test: (x) => x.pay({ do: 'play', c: attacks(x)[0] }) });
const guard = (x, l) => l.reduce((n, i) => n + CARDS[nm(x, i)].b, 0), rest = (x) => mineHand(x).filter((i) => !x.u.blk?.includes(i));
// Any cards that stop this much will do.
const freeBlock = (need, goal, left, hint, spare = () => true) => ({ solo: true, say: (x) => (guard(x, x.u.blk || []) >= need ? 'That’s enough.' : x.u.blk?.length ? left : goal), hint: (x) => (guard(x, x.u.blk || []) >= need ? 'Press the button to block.' : hint),
  keys: (x) => (guard(x, x.u.blk || []) >= need ? ['go'] : hd(rest(x).filter((i) => spare(x, i)).slice(0, 1))), allow: (x) => [...hd(x.u.blk || []), ...(guard(x, x.u.blk || []) >= need ? ['go'] : hd(rest(x)))],
  test: (x) => { const l = []; for (const i of mineHand(x)) if (guard(x, l) < need && spare(x, i)) l.push(i); return { blk: l, tat: [] }; } });
// The rival blocks with this many cards, if that doesn't save them from the last hit. Named cards are kept back for later.
const atk = (x) => CARDS[x.S.at.name]?.a || 0, wall = (x, n, not = []) => x.S.p[1].hand.filter((i) => CARDS[nm(x, i)].b === 3 && !not.includes(nm(x, i))).slice(0, n);
const losing = (x) => { const l = wall(x, 1); return { blk: atk(x) - 3 >= x.S.p[1].mettle ? l : [], tat: [] }; };
const loses = (part) => ({ part, auto: true, rival: losing });
// who is speaking stays the same until a step names somebody else.
export const LESSONS = [
{ id: 'fundamental', stage: 1, name: 'Fundamentals', line: 'Attack, pay for cards and block.', by: 'brie', parts: ['How you win', 'Attack', 'Pay for a card', 'Block', 'Now you try'], done: 'You can attack, pay and block, and that’s enough to play. Next, you can learn how to attack twice in a turn.',
  you: { hero: 'drew', hand: ['Spark Strike', 'Rushing Fang', 'Scorch Cut', 'Ashen Edge', 'Hollow Fang', 'Nightfall Guard'], deck: ['Hunger', 'Long Slash', 'Ashen Edge', 'Vaulting Kick', 'Spark Strike', 'Scorch Cut'] }, turn: 1, rival: { hero: 'anne', mettle: 10, hand: ['Sidestep', 'Ripple Strike', 'Gust Strike', 'Door Kick', 'Iron Fan', 'Long Sweep'], deck: ['Current Palm', 'Tailwind', 'Long Sweep', 'Tether Hook', 'Iron Fan', 'Ripple Strike'] },
  steps: [
    { who: 'brie', part: 0, hello: 'Welcome to Muscle Memories', say: 'Last night you beat a champion who had never lost, and nobody remembers it. Your body still remembers how it moved, though. Fight Anne, and some of it might come back.\nYour side of the table is at the bottom. Take your time. You can’t lose this one.', next: 'Show me how' },
    { part: 0, look: theirs, say: 'This is Anne’s **Mettle**. Bring it to 0 and you win.', next: 'How?' },
    { part: 1, card: 'Spark Strike', look: '.show .atk', say: 'By attacking, with cards like this one. The number in the red corner is its **ATK**. That’s how much damage it does, so Spark Strike does 5.', next: 'Let me try' },
    { part: (x) => (x.u.mode === 'move' ? 2 : 1), pick: true, say: tap('Tap **Spark Strike** in your hand.', 'It costs [[1]], so give up 1 other card from your hand. That’s called **pitching**. Tap **Rushing Fang**.', 'That’s paid for. Now press **Attack**.'), with: 'Rushing Fang', ...play('Spark Strike') },
    { part: 1, look: table, say: 'It’s coming in for 5 damage. Anne will **block** with a card to stop 3 of it.', next: 'Keep going', rival: (x) => ({ blk: [x.hand('Gust Strike', 1)], tat: [] }) },
    { part: 1, say: 'That’s your attack, so end your turn. You draw back up to 6 cards.', ...endTurn },
    { auto: true, rival: foe('Door Kick', { mode: 0 }) },
    { part: 3, say: (x) => (x.u.blk?.length === 2 ? 'Together they stop 6.' : x.u.blk?.length ? 'You can use more than one. Tap **Long Slash** too.' : 'Anne attacks for 8. The blue shield on a card is how much it blocks. Tap **Hunger**.'), ...blocks(['Hunger', 'Long Slash']) },
    ends,
    { part: 4, ...freeAttack('Your turn. Attack Anne with any card you like.') },
    { part: 4, auto: true, rival: (x) => ({ blk: atk(x) > 5 ? wall(x, 1, ['Long Sweep']) : [], tat: [] }) },
    { part: 4, say: 'Nice. End your turn.', ...endTurn },
    { auto: true, rival: foe('Long Sweep') },
    { part: 4, ...freeBlock(5, 'Anne attacks for 5. Stop all of it.', 'That stops 3. You need 2 more.', 'Tap any card to block with it. Check the blue shields.') },
    ends,
    { part: 4, ...freeAttack((x) => `Anne has ${x.S.p[1].mettle} Mettle left. Finish it.`) },
    loses(4),
  ] },
{ id: 'basic', stage: 2, name: 'Basics', line: 'Attack twice, react, and set a card.', by: 'cass', parts: ['React', 'Chain Link', 'Set a card', 'Now you try'], done: 'Now you know the moves you’ll use in every game. The advanced lessons are short, and you can take them in any order, whenever you like.',
  you: { hero: 'drew', mettle: 9, hand: ['Hunger', 'Nightfall Guard', 'Vaulting Kick', 'Hollow Fang', 'Scorch Cut', 'Rushing Fang'], deck: ['Clotting Guard', 'Ashen Edge', 'Long Slash', 'Heavy Slash', 'Scorch Cut', 'Ashen Edge', 'Spark Strike', 'Heavy Slash', 'Spark Strike', 'Scorch Cut', 'Ashen Edge'] }, turn: 1, first: 1, rival: { hero: 'anne', mettle: 9, hand: ['Sleeve Blade', 'Gust Strike', 'Door Kick', 'Ripple Strike', 'Current Palm', 'Long Sweep'], deck: ['Iron Fan', 'Swell', 'Tailwind', 'Long Sweep', 'Iron Fan', 'Sleeve Blade', 'Gust Strike', 'Ripple Strike'] },
  steps: [
    { auto: true, rival: (x) => foe('Sleeve Blade')(x) },
    { who: 'cass', part: 0, say: (x) => (x.u.blk?.length ? 'That leaves 2. You’ll stop those in a second.' : 'Anne attacks for 5. Block with **Hunger**.'), ...blocks(['Hunger']) },
    { part: 0, say: tap('After blocks, you can still play a **Defence Reaction**. Tap **Nightfall Guard**. It stops 4 more.', '', 'It’s free.'), react: true, ...play('Nightfall Guard') },
    ends,
    { part: 1, say: tap('Your turn. Attack with **Vaulting Kick**.', '', 'You’re pitching **Hollow Fang** for it.'), with: 'Hollow Fang', ...play('Vaulting Kick') },
    { auto: true, rival: (x) => ({ blk: wall(x, 1, ['Door Kick']), tat: [] }) },
    { part: 1, look: mem, say: 'The card you pitched is in your **Memory**. When an attack gets through, you can spend 1 Memory to attack again. That’s a **Chain Link**.', next: 'Do it' },
    { part: 1, pick: true, with: 'Rushing Fang', look: (x) => (x.linking ? '.mem.mine .mc.on' : x.u.mode === 'move' && !x.left.length ? `[data-k="hd${x.u.a.c}"]` : ''), say: tap('Tap **Scorch Cut**.', 'Now pay for Scorch Cut as usual. The [[F]] means a **Fire** card. Tap **Rushing Fang**.', 'The [[R]] arrow puts 1 Memory card on the bottom of your deck. The card you just pitched covers it.', 'Pay for the Chain Link first. It costs 1 Memory.'), ...play('Scorch Cut') },
    { auto: true, rival: (x) => ({ blk: wall(x, 2, ['Door Kick']), tat: [] }) },
    { part: 2, hide: true, say: (x) => (x.u.mode !== 'end' ? 'You can **set** 1 card in your **wall** when you end your turn. It goes face down, so Anne can’t see what it is.' : x.u.set === null ? 'Tap **Clotting Guard** in your hand. It’s another Defence Reaction.' : 'You’ll still draw back up to 6.'), keys: (x) => (x.u.mode !== 'end' ? ['end'] : x.u.set === null ? ['hd' + x.hand('Clotting Guard')] : ['go']), test: (x) => ({ do: 'end', set: x.hand('Clotting Guard'), mag: null }) },
    { auto: true, rival: (x) => foe('Door Kick', { mode: 1 })(x) },
    { part: 3, solo: true, say: (x) => (x.u.blk?.length ? 'That leaves 3, and you have something for those.' : 'Anne attacks for 6, and you can only block this one with 1 card. Pick one.'), hint: (x) => (x.u.blk?.length ? 'Press the button to block.' : 'Tap any card in your hand.'), keys: (x) => (x.u.blk?.length ? ['go'] : hd(mineHand(x).slice(0, 1))), allow: (x) => [...hd(mineHand(x)), ...(x.u.blk?.length ? ['go'] : [])], test: (x) => ({ blk: mineHand(x).slice(0, 1), tat: [] }) },
    { part: 3, solo: true, react: true, say: (x) => (x.u.mode === 'move' ? 'It’s free.' : 'Stop the rest of it.'), hint: 'You set a **Defence Reaction** in your wall. Tap it.', keys: (x) => (x.u.mode === 'move' ? ['go'] : ['wl0']), test: (x) => x.pay({ do: 'play', c: x.S.p[0].wall[0].id }) },
    ends,
    { part: 3, ...freeAttack((x) => `Anne has ${x.S.p[1].mettle} Mettle left. Start with any attack.`) },
    { auto: true, rival: (x) => { const left = x.S.p[1].mettle; let n = 0; while (atk(x) - 3 * n >= left) n++; return { blk: wall(x, n), tat: [] }; } },
    { part: 3, ...freeAttack((x) => `It got through, and Anne has ${x.S.p[1].mettle} left. Attack again.`) },
    loses(3),
  ] },
{ id: 'advanced', stage: 3, name: 'Supers', line: 'Fill your Memory and use your strongest move.', by: 'brie', parts: ['What Memory does for you', 'Attack', 'Stand back up', 'Fill your Memory', 'Use your super', 'Finish it'], done: 'Don’t stay in Blood Rage for long, because it costs you 2 Mettle every turn. Each fighter has different abilities. Tap a fighter’s portrait to read theirs.',
  you: { hero: 'drew', mettle: 10, hand: ['Hunger', 'Hollow Fang', 'Rushing Fang', 'Vaulting Kick', 'Ashen Edge', 'Fade Strike'], mem: ['Low Slash', 'Umbral Rend'], deck: ['Clotting Guard', 'Scorch Cut', 'Long Slash', 'Bite'] }, rival: { hero: 'ari', mettle: 12, hand: ['Swoop', 'Hilt Bash', 'Plunge'], deck: ['Gale Strike', 'Flyby', 'Barrel Roll', 'Iron Strike', 'Freefall', 'Full Weight'] },
  steps: [
    { who: 'cass', part: 0, look: mem, say: 'With 4 cards in Memory, Drew goes into **Blood Rage** and can use a **super**. You have 2.', next: 'Get me to 4' },
    { part: 1, say: tap('Attack with **Rushing Fang**. The card you pitch goes to your Memory too.'), ...play('Rushing Fang') },
    { auto: true, rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 2), tat: [] }) },
    { part: 2, say: (x) => (x.u.mode === 'move' ? '' : 'Arielle blocked it all, so you can’t Chain Link. **Shadowstep** gets you standing again for 1 Memory. Tap it.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpstep']), test: (x) => x.pay({ do: 'hero', a: 'step' }) },
    { part: 3, say: tap('You have 2 in Memory. **Hunger** can put in 2 more. Tap it.'), ...play('Hunger') },
    { part: 3, say: (x) => (x.u.v?.length === 2 ? '' : x.u.v?.length ? 'One more.' : 'Pick 2 cards. Keep Fade Strike for later.'), keys: (x) => (x.u.v?.length === 2 ? ['go'] : x.S.p[0].hand.filter((i) => !x.u.v?.includes(i) && x.S.name[i] !== 'Fade Strike').map((i) => 'hd' + i)), test: (x) => ({ v: x.S.p[0].hand.filter((i) => x.S.name[i] !== 'Fade Strike').slice(0, 2) }) },
    { part: 4, say: (x) => (x.u.mode === 'move' ? 'It does 10 damage for 2 Memory.' : 'You’re in **Blood Rage**. Tap your super, **Remnant Edge**.'), keys: (x) => (x.u.mode === 'move' ? ['go'] : ['hpedge']), test: (x) => x.pay({ do: 'hero', a: 'edge', tgt: null }) },
    { auto: true, rival: (x) => ({ blk: x.S.p[1].hand.slice(0, 1), tat: [] }) },
    { part: 5, say: 'It empties your Memory, but you keep 1 card. Pick one.', keys: (x) => x.S.p[0].mem.map((i) => 'mm' + i), test: (x) => ({ v: x.S.p[0].mem.slice(0, 1) }) },
    { part: 5, say: tap('Arielle has 5 Mettle left. That card pays for a Chain Link, so tap **Fade Strike**.', '', '', 'Chain Link first.'), ...play('Fade Strike') },
  ] },
{ id: 'grab', stage: 3, name: 'Grabs', line: 'Attacks that can’t be blocked.', by: 'anne', parts: ['What a Grab needs', 'Grab', 'Make room', 'Now you try'], done: 'It works the other way too. If your rival has Grabs, keep cards in your wall so they can’t reach you.',
  you: { hero: 'drew', mettle: 12, hand: ['Bite', 'Hollow Fang', 'Umbral Rend', 'Vaulting Kick', 'Bite', 'Hollow Guard'], deck: ['Hollow Fang', 'Vaulting Kick', 'Hollow Guard'] }, rival: { hero: 'ari', mettle: 7, hand: ['Swoop', 'Hilt Bash', 'Plunge', 'Barrel Roll'], wall: ['Ground Brace'], deck: ['Gale Strike', 'Flyby', 'Iron Strike', 'Freefall', 'Full Weight'] },
  steps: [
    { who: 'anne', part: 0, look: '.side.rv .wall', say: 'A **Grab** can’t be blocked, but your rival’s wall can keep you too far away. Arielle has 1 card there.', next: 'Is that too many?' },
    { part: 1, say: tap('**Bite** is a Grab 1. It works if their wall has 1 card or fewer, so you’re close enough. Tap it.', '', 'It does 2 damage, and you gain 2 Mettle.'), keys: (x) => pays(x) || hd(mineHand(x).filter((i) => nm(x, i) === 'Bite').slice(0, 1)), with: 'Hollow Fang', test: (x) => x.pay({ do: 'play', c: x.hand('Bite') }) },
    { part: 1, say: 'It got through. End your turn.', ...endTurn },
    { auto: true, rival: (x) => ({ do: 'end', set: x.hand('Barrel Roll', 1), mag: null }) },
    { part: 2, look: '.side.rv .wall', say: 'Arielle hid another card. That makes 2, so Bite would miss.', next: 'What can I do?' },
    { part: 2, say: tap('Knock one out. Tap **Umbral Rend**. If it hits, it takes a card from their wall.', '', 'Arielle will block some of it, but it only has to hit.'), with: 'Vaulting Kick', ...play('Umbral Rend') },
    { auto: true, rival: (x) => ({ blk: wall(x, 1), tat: [] }) },
    { part: 3, solo: true, say: tap('There’s 1 card left in their wall, and Arielle has 2 Mettle. Finish it.', '', 'You’re close enough.', 'Pay for the Chain Link first.'), hint: tap('Grab them. Tap **Bite**.', '', 'Press the button to play it.', 'Press **Chain Link**.'), with: 'Hollow Guard', ...play('Bite') },
  ] },
{ id: 'counter', stage: 3, name: 'Counters and Instants', line: 'Cancel a super, and play cards for free.', by: 'cass', parts: ['Counter a super', 'Play an Instant', 'Now you try'], done: 'Reactions can cancel an Action or a super, but not a normal attack. Keep one hidden in your wall and nobody will see it coming.',
  you: { hero: 'drew', mettle: 12, hand: ['Flash Step', 'Flash Step', 'Hunger', 'Hunger', 'Scorch Cut', 'Ashen Edge'], deck: ['Vaulting Kick', 'Rushing Fang', 'Heavy Slash', 'Scorch Cut', 'Ashen Edge', 'Spark Strike', 'Heavy Slash', 'Spark Strike'] }, turn: 1, first: 1, rival: { hero: 'anne', mettle: 9, hand: ['Sidestep', 'Ripple Strike', 'Gust Strike', 'Current Palm'], mem: ['Iron Fan', 'Long Sweep', 'Iron Fan', 'Tatami Flip'], deck: ['Gust Strike', 'Swell', 'Tailwind', 'Long Sweep', 'Iron Fan', 'Sleeve Blade'] },
  steps: [
    { auto: true, rival: (x) => x.pay({ do: 'hero', a: 'sanzu', tgt: null }, 1) },
    { who: 'cass', part: 0, look: table, say: 'This is Anne’s **super**, a fighter’s strongest move. Don’t block it, because you have something better.', keys: () => ['go'], test: () => ({ blk: [], tat: [] }) },
    { part: 0, react: true, say: (x) => (x.u.mode !== 'move' ? 'Tap **Flash Step**.' : x.u.q ? 'It can **counter** the super, which cancels it. Pick that.' : 'It’s free.'), keys: (x) => (x.u.mode !== 'move' ? ['hd' + x.hand('Flash Step')] : x.u.q ? ['opt:0'] : ['go']), test: (x) => x.pay({ do: 'play', c: x.hand('Flash Step'), pick: -1 }) },
    ends,
    { part: 1, say: tap('Your turn. **Hunger** is an **Instant**. It doesn’t use up your fighter’s move, so play it before you attack.', '', 'It’s free.'), ...play('Hunger') },
    { part: 1, say: (x) => (x.u.v?.length ? 'You’ll draw a card for it.' : 'Put **Vaulting Kick** into your Memory.'), keys: (x) => (x.u.v?.length ? ['go'] : ['hd' + x.hand('Vaulting Kick')]), test: (x) => ({ v: [x.hand('Vaulting Kick')] }) },
    { part: 1, with: 'Ashen Edge', say: tap('You’re still standing, so attack with **Scorch Cut**.', '', 'That’s paid for.'), ...play('Scorch Cut') },
    { auto: true, rival: (x) => ({ blk: wall(x, 1), tat: [] }) },
    { part: 1, say: 'End your turn.', ...endTurn },
    { auto: true, rival: (x) => x.pay({ do: 'hero', a: 'sanzu', tgt: null }, 1) },
    { part: 2, solo: true, say: 'Here comes the super again. Don’t block.', hint: 'Press the button.', keys: () => ['go'], test: () => ({ blk: [], tat: [] }) },
    { part: 2, solo: true, react: true, say: (x) => (x.u.mode !== 'move' ? 'Cancel it.' : x.u.q ? 'Which one cancels it?' : 'It’s free.'), hint: (x) => (x.u.mode !== 'move' ? 'Tap your other **Flash Step**.' : x.u.q ? 'Pick the counter.' : 'Press the button to play it.'), keys: (x) => (x.u.mode !== 'move' ? ['hd' + x.hand('Flash Step')] : x.u.q ? ['opt:0'] : ['go']), test: (x) => x.pay({ do: 'play', c: x.hand('Flash Step'), pick: -1 }) },
    ends,
    { part: 2, solo: true, say: tap('Your turn. You have another Instant, so play it first.', '', 'It’s free.'), hint: tap('Tap **Hunger**.', '', 'Press the button to play it.'), ...play('Hunger') },
    { part: 2, solo: true, say: (x) => (x.u.v?.length ? 'You’ll draw a card.' : 'Put a card into your Memory.'), hint: 'Any card will do.', keys: (x) => (x.u.v?.length ? ['go'] : hd(mineHand(x).slice(0, 1))), allow: (x) => (x.u.v?.length ? [...hd(x.u.v), 'go'] : hd(mineHand(x))), test: (x) => ({ v: mineHand(x).slice(0, 1) }) },
    { part: 2, ...freeAttack((x) => `Anne has ${x.S.p[1].mettle} Mettle left. Finish it.`) },
    loses(2),
  ] },
];

// Things a real game brings up. Each is said once, the first time it matters, unless you've had the lesson it's in (by).
const usable = (S, p, can) => [...S.p[p].hand.map((i) => ['hd' + i, i]), ...S.p[p].wall.map((w, n) => (w && !w.min && !w.tat ? ['wl' + n, w.id] : null)).filter(Boolean)].filter(([, i]) => can({ do: 'play', c: i }));
const inHand = (S, p, k, can) => S.p[p].hand.find((i) => k.includes(CARDS[S.name[i]].k) && (!can || can({ do: 'play', c: i })));
export const TIPS = [
  { id: 'block', by: 'fundamental', on: 'block', at: () => '.hand', say: 'Block with cards you don’t need. You draw back up at the end of your turn, so spare cards cost you nothing.' },
  { id: 'react', by: 'basic', on: 'react', if: (S, p, can) => usable(S, p, can).length, at: (S, p, can) => `[data-k="${usable(S, p, can)[0][0]}"]`, say: 'The lit cards can be played right now, as an answer. Use one, or press the button to let it go.' },
  { id: 'inst', by: 'counter', on: 'main', if: (S, p, can) => S.p[p].stood && inHand(S, p, 'i', can) !== undefined, at: (S, p, can) => `[data-k="hd${inHand(S, p, 'i', can)}"]`, say: 'This card is an **Instant**. Playing it doesn’t use up your fighter’s move, so you can still attack after it.' },
  { id: 'rage', by: 'advanced', on: 'main', if: (S, p) => rage(S, p), at: () => '.mem.mine', say: 'You’re in **Blood Rage**. You’ll lose 2 Mettle if your next turn starts like this, so spend some Memory first.' },
  { id: 'super', by: 'advanced', on: 'main', if: (S, p, can, sup) => sup, at: (S, p, can, sup) => `[data-k="hp${sup}"]`, say: 'You can afford your **super**, your fighter’s strongest move.' },
  { id: 'link', by: 'basic', on: 'main', if: (S, p) => !S.p[p].stood && S.p[p].t.linkable && linkCost(S, p) && S.p[p].mem.length >= linkCost(S, p), at: () => '.mem.mine', say: 'Your attack got through, so you can **Chain Link**. Spend 1 Memory, then play another card for its usual cost.' },
  { id: 'rested', on: 'main', if: (S, p) => !S.p[p].stood && !S.p[p].t.linkable, at: () => '.who.me .ch', say: 'Your fighter is **rested**. An attack does that, and you can’t Chain Link after one that’s fully blocked. End your turn if nothing’s lit.' },
  { id: 'grab', by: 'grab', on: 'main', if: (S, p, can) => S.p[p].stood && inHand(S, p, 'g', can) !== undefined, at: (S, p, can) => `[data-k="hd${inHand(S, p, 'g', can)}"]`, say: 'This card is a **Grab**. It can’t be blocked, but it only works if your rival’s wall has few enough cards. The number after Grab is the limit.' },
  { id: 'dia', on: 'main', if: (S, p, can) => S.p[p].mem.some((c) => can({ do: 'mem', c })), at: (S, p, can) => `[data-k="mm${S.p[p].mem.find((c) => can({ do: 'mem', c }))}"]`, say: 'This card has a ◆ ability, and you can use it from your Memory. Point at the card to read it, or hold it on a phone.' },
  { id: 'set', by: 'basic', on: 'end', at: () => '.side.me .wall', say: 'You can set 1 card face down in your **wall** before you end your turn. You’ll draw back up, so it’s an extra card for later.' },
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
  get card() { return !this.busy && !this.done ? this.step?.card : undefined; }
  get button() { return this.step?.next || 'Next'; }
  get look() { const v = this.step?.look; return (typeof v === 'function' ? v(this.x) : v) || ''; }
  get part() { const v = this.step?.part; return typeof v === 'function' ? v(this.x) : v ?? this.L.parts.length; }
  get x() {
    const S = this.g.S, u = this.u(), find = (n, p = 0) => must(S.p[p].hand.find((i) => S.name[i] === n), n);
    return { S, u, linking: u.mode === 'move' && !u.q && u.linked === false, k: this.g.d?.k, left: (u.want?.pitch || []).length > u.pitch?.length ? u.want.pitch.filter((i) => !u.pitch.includes(i)).slice(0, u.want.pitch.length - u.pitch.length) : [], hand: find, pay: (a, p = 0) => { const w = this.g.d.k, k = quote(S, p, a, w), pay = !k.err && autopay(S, p, a, k, p ? undefined : this.keep); return pay ? { ...a, ...pay } : must(undefined, k.err || 'a payment'); } };
  }
  get solo() { return !!this.step?.solo && !this.busy; }
  get shown() { return !this.solo || this.hinted === this.i; }
  hint() { if (!this.shown) { this.hinted = this.i; this.change(); } }
  get allow() { return this.step?.allow && !this.busy ? this.step.allow(this.x) : this.keys; }
  get keep() { const w = this.step?.with; return w ? (i) => (this.g.S.name[i] === w ? 0 : 1) : undefined; }      // the card a guided step pitches
  get say() { const s = this.solo && this.shown ? this.step.hint : this.step?.say; return typeof s === 'function' ? s(this.x) : s || ''; }
  get keys() { const s = this.step; return !s || this.busy ? [] : this.talking ? ['next'] : s.keys ? s.keys(this.x) : []; }
  sub(a, me) { const i = this.i, x = this.g.submit(a); if (x.error) { if (!me) this.stuck = x.error; return x.error; } this.did.push({ i, a, me }); return null; }
  settle() { while (this.g.d && (this.g.d.k === 'auto' || (this.g.d.k === 'react' && !(this.step?.react && this.g.d.who === 0)))) if (this.sub(this.g.d.k === 'auto' ? {} : { do: 'pass' })) return; }
  flow() {
    if (this.over) this.i = this.L.steps.length;      // the fight can end a step early
    // moves nobody has to press a button for wait until the last one has been shown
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
