// The story: short scenes, one line at a time. A line is { who, mood, t }, plus any of these:
//   at      where we are, from PLACES in cast.js (it stays until the next one)
//   on      who's standing there, left then right (it stays too)
//   thing   something from THINGS to show in the middle, or null to put it away
//   ask     stops for the question about your hands
// t can be a function of what your hands did. A line with nobody speaking is the narrator.
// You're Drew. The others call you that, and the narrator calls you you.
export const HANDS = { F: 'Make a fist', E: 'Press down flat', A: 'Slip a punch', W: 'Catch somebody', V: 'Let go', P: 'Point' };
const SAID = {
  F: ['brie', 'glad', 'You made a fist and swung it. That must be a punch you threw last night, and your arm still remembers it.'],
  E: ['cass', 'calm', 'You pressed your hand down hard, as if you were holding something in place. You must have done that last night, but I don’t know why yet.'],
  A: ['cass', 'cross', 'You ducked just now, and nobody threw anything at you. Your body must be dodging a punch from last night.'],
  W: ['brie', 'sad', 'That’s how you’d catch a person who was falling. Somebody must have fallen last night, and you were there to catch them.'],
  V: ['cass', 'calm', 'You opened both hands, as if you’d been holding on to something and decided to let it go. I’d like to know what it was.'],
  P: ['brie', 'calm', 'You’re pointing across the room. There’s nothing there now, but last night there must have been something you wanted us to see.'],
};
const PHOTO = {
  F: 'You’re at the end of the table with one fist in the air. That’s what your hand was remembering this morning. You weren’t throwing a punch, you were cheering.',
  E: 'You’re at the end of the table, with one hand pressed flat on the wood. That’s what your hand was remembering this morning. You were laughing so hard that you had to hold yourself up.',
  A: 'You’re at the end of the table, ducking, because somebody has thrown a bread roll at you. That’s what your body was remembering this morning. It wasn’t a punch at all.',
  W: 'You’re at the end of the table, catching the champion’s chair just before it tips over. That’s what your hands were remembering this morning.',
  V: 'You’re at the end of the table with both hands open and empty. That’s what your hands were remembering this morning. You look like somebody who has put down something heavy.',
  P: 'You’re at the end of the table, pointing at the camera. That’s what your hand was remembering this morning. You were telling everybody where to look.',
};
export const SCENES = {
  short: { then: 0, last: 'Show me how', lines: [
    { at: 'wall', on: [], t: 'The champion had never lost a fight. Last night, you beat them.' },
    { at: 'gym', thing: 'belt', t: 'You woke up wearing their belt, and nobody in town can remember the fight. That includes you, Drew.' },
    { thing: null, on: ['brie', 'anne'], who: 'brie', mood: 'glad', t: 'Your body still remembers how it moved, though. Fight Anne, and some of it might come back. I’ll help you.' },
  ] },
  intro: { then: 0, next: 'two', last: 'Ring the bell', lines: [
    { at: 'road', on: [], t: 'On all three continents, fighters dream of beating the same person. That person is the champion, who has never lost a fight.' },
    { t: 'The champion fights in a gym in one small town. Every year, challengers travel there from all over the world, and every one of them has lost.' },
    { at: 'wall', t: 'After each fight, the gym takes a photo of the challenger with the champion. There are twenty-four on the wall. The champion moved in all of them, so there’s no clear picture of their face.' },
    { t: 'Your name is Drew Blood. Last night, you were the twenty-fifth challenger.' },
    { at: 'gym', t: 'Now it’s morning, and you’re waking up on the floor of the gym. Your knuckles are split from fighting, and somebody has put a coat over you to keep you warm.' },
    { thing: 'belt', t: 'You’re wearing the champion’s belt. That should mean you won, but you can’t remember anything about the fight.' },
    { thing: null, on: ['brie'], who: 'brie', mood: 'glad', t: 'Good morning, Drew. I’m Brie. I run the kitchen next door, and I look after the fighters when they get hurt. Take your time sitting up.' },
    { on: ['brie', 'cass'], who: 'cass', mood: 'calm', t: 'I’m Cass. I write down what happens in every fight at this gym. Can you tell us how yours ended? I’m asking because we don’t know either.' },
    { who: 'brie', mood: 'sad', t: 'Nobody in town can remember last night. We all woke up this morning with the whole evening missing. The champion has disappeared too, and nobody knows where they went.' },
    { who: 'cass', mood: 'calm', t: 'There may be a way to get it back. Your mind has forgotten last night, but your body was there too, and it still remembers how it moved. That’s called muscle memory.' },
    { on: [], t: 'You try to think about last night, and nothing comes. But when you stop trying, your hands begin to move by themselves, repeating something they did. What do they do?', ask: true },
    { on: ['brie', 'cass'], who: (h) => SAID[h][0], mood: (h) => SAID[h][1], t: (h) => SAID[h][2] },
    { who: 'cass', mood: 'calm', t: 'So your body does remember. That was only one small piece, though. If you want the rest, you’ll have to do what you were doing last night, and that means getting back in the ring and fighting.' },
    { who: 'cass', mood: 'cross', t: 'I want answers as much as you do. The page about your fight has been cut out of my notebook. The cut is so neat that I think I did it myself, and I can’t remember why I would.' },
    { who: 'brie', mood: 'calm', t: 'Something strange happened to me too. When I woke up, my table was set for eight people. I must have made supper for them after the fight, but I don’t remember who they were.' },
    { on: ['brie', 'anne'], thing: 'rope', who: 'anne', mood: 'glad', t: 'Good morning, Drew. My name is Anne Kerr, and I’m a fighter too. I woke up holding half of my own rope, and I don’t know what happened to the other half.' },
    { who: 'brie', mood: 'calm', t: 'Anne ties that rope to people in the ring so they can’t get away. It’s hard to fight somebody when they can pull you wherever they like, so be careful of it.' },
    { thing: null, who: 'anne', mood: 'calm', t: 'I only bring out my rope for a fight, so I must have been in the ring last night too. If you and I fight each other now, Drew, we might both remember what happened.' },
    { on: ['cass', 'anne'], who: 'cass', mood: 'calm', t: 'Then that’s our plan. The two of you will fight, and if any of last night comes back to you, tell me right away so I can write it down.' },
    { on: ['brie', 'anne'], who: 'brie', mood: 'glad', t: 'I’ll stand in your corner, Drew, and tell you what to do one step at a time. It’s all right if you’ve forgotten how to fight. I’ll start from the beginning.' },
  ] },
  two: { then: 1, next: 'three', last: 'Start round two', lines: [
    { at: 'flash', on: ['anne', 'champ'], t: 'It works. As the fight ends, two seconds of last night come back to you. You’re in this same ring, and Anne’s rope is pulled tight. Anne is holding one end, and the other end is tied to the champion.' },
    { t: 'The champion is falling backward. Anne is pulling on the rope to stop them from hitting the floor.' },
    { at: 'gym', on: ['cass', 'anne'], who: 'anne', mood: 'sad', t: 'I remember it too, and it isn’t what I expected. I thought I’d been fighting the champion. But I was using my rope to hold them up, so I must have been trying to help them.' },
    { who: 'cass', mood: 'calm', t: 'So the champion was in trouble last night, and Anne was trying to help. We didn’t know that before. But you’ve only remembered two seconds, and we need to know what happened next.' },
    { who: 'anne', mood: 'calm', t: 'Then let’s have another round. You attacked first last time, Drew, so this time I will.' },
    { on: ['brie', 'anne'], who: 'brie', mood: 'cross', t: 'Not until you’ve both eaten something. You’ve just had a hard fight, and there’s fresh bread next door.' },
    { on: ['cass', 'anne'], who: 'cass', mood: 'calm', t: 'I’ll coach you for this round, Drew. You’re both tired, so you’ll each start with only 9 Mettle. Brie taught you how to attack. I’m going to teach you how to defend yourself.' },
  ] },
  three: { then: 2, next: 'end', last: 'Fight for the parcel', lines: [
    { at: 'flash', on: ['champ'], t: 'The same memory comes back, and this time it lasts a moment longer. The champion is still leaning back on Anne’s rope. They look straight at you, and they speak.' },
    { t: '“Let me go,” the champion says. Then the rope breaks, and the memory ends.' },
    { at: 'gym', on: ['cass', 'anne'], thing: 'rope', who: 'anne', mood: 'cross', t: 'So that’s how my rope broke. Look closely at the end of it. If somebody had used a knife, the cut would be clean. These are tooth marks. Somebody bit through it.' },
    { who: 'cass', mood: 'calm', t: 'The champion was looking at you when they asked to be let go, Drew. I think you’re the one who bit through the rope. You were helping the champion leave.' },
    { on: ['ari'], thing: 'parcel', who: 'ari', mood: 'calm', t: 'Excuse me. My name is Arielle Salt, and I deliver parcels. I have one here with Drew Blood’s name on it, but I’ve been told that I’m not allowed to hand it over.' },
    { on: ['cass', 'ari'], who: 'ari', mood: 'calm', t: 'Somebody gave it to me last night, and I can’t remember who. They left a note on it that says, “Don’t let Drew have this, even if Drew asks for it.”' },
    { who: 'cass', mood: 'cross', t: 'I know that handwriting. It matches the form you signed before your fight, Drew. You wrote that note yourself. Last night, you didn’t want to find out what’s in that parcel.' },
    { who: 'ari', mood: 'glad', t: 'I always follow the note on a parcel, and this one couldn’t be clearer. If you’ve changed your mind and you want it now, Drew, you’ll have to beat me in a fight.' },
    { on: ['brie', 'ari'], thing: null, who: 'brie', mood: 'sad', t: 'Before you do, Drew, let me feel your forehead. You have a fever. Every time a memory comes back, you hit harder than before, but it’s also making you sick.' },
    { on: ['cass', 'ari'], who: 'cass', mood: 'calm', t: 'That fever is called Blood Rage. It makes you strong enough to use your most powerful attack, but it hurts you for as long as it lasts. I’ll show you how to use it and get out quickly.' },
  ] },
  end: { then: 'home', last: 'Go looking for the champion', lines: [
    { at: 'gym', on: ['ari'], thing: 'parcel', who: 'ari', mood: 'sad', t: 'You beat me fairly, so the parcel is yours. If anybody asks, I’ll tell them the truth, which is that I tried to stop you. Please sign here.' },
    { on: [], t: 'You open the parcel. Inside is a framed photo, the same size as the twenty-four on the gym wall. This must be the twenty-fifth, the one of you and the champion.' },
    { at: 'photo', thing: null, t: 'But it wasn’t taken in the ring. It was taken at Brie’s table, later that night. This is the supper for eight that Brie couldn’t remember, and everybody at the table is laughing.' },
    { t: (h) => PHOTO[h] },
    { t: 'The champion is sitting in the eighth chair. They held still for this photo, so you can finally see their face. They lost their belt that night, and they look happy about it.' },
    { at: 'back', t: 'There’s a message on the back of the photo, in your own handwriting. It says, “It was a good night. All eight of us agreed to forget it. Don’t go looking for the champion.”' },
    { at: 'gym', on: ['cass', 'anne'], who: 'anne', mood: 'cross', t: 'So nobody stole our memories. We agreed to give them up. But if it was such a good night, why would all eight of us want to forget it?' },
    { who: 'cass', mood: 'calm', t: 'Two other people in this photo might know. Their names are Art Tillery and Paul Ariety, and they both left town early this morning. If we find them, a fight might help them remember too.' },
    { at: 'table', on: ['brie'], who: 'brie', mood: 'calm', t: 'Then go and find them. I’ll set the table for eight again tonight. If they come back, or the champion does, there’ll be a hot supper waiting.' },
    { at: 'back', on: [], t: 'You read the message once more. Last night, you asked yourself not to look for the champion. This morning, you want to know why.' },
  ] },
};
// What each fighter woke up with. It's on their page.
export const WOKE = {
  drew: 'The morning after the fight, Drew woke up on the gym floor wearing the champion’s belt, with no memory of winning it.',
  anne: 'The morning after the fight, Anne woke up holding half a rope, with no memory of how it broke.',
  brie: 'The morning after the fight, Brie found the kitchen table set for eight, with no memory of who came to supper.',
  cass: 'The morning after the fight, Cass found a page cut out of the notebook that records every fight. Cass probably cut it out, and can’t remember why.',
  ari: 'The morning after the fight, Arielle had a parcel to look after, and a note saying not to let Drew have it.',
  art: 'Art packed six bombs for the trip and came home with seven. Art can’t remember who the extra one came from.',
  paul: 'Paul came to town to collect a debt. There’s a receipt that says it was paid, and Paul can’t remember who paid it.',
};
// What's on screen at line n: the last place, people and thing that were set.
export function frame(id, n, hands = 'F') {
  const l = SCENES[id].lines, now = l[n], val = (v) => (typeof v === 'function' ? v(hands) : v), last = (k) => { for (let i = n; i >= 0; i--) if (l[i][k] !== undefined) return l[i][k]; return null; };
  return { at: last('at'), on: last('on') || [], thing: last('thing'), who: val(now.who), mood: val(now.mood) || 'calm', t: val(now.t), ask: now.ask, end: n === l.length - 1 };
}
