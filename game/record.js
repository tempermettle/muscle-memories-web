// Records games so we can see how they go: the moves, when they were made, and who won. No names, and no id for the player.
//
// One recording is one object, sent whole each turn, at the end, and when the page is hidden, always under the same random id.
// So a game somebody walks away from is still there, up to the last thing they did. test/record.mjs checks that a recording plays out again to the same end.
// It's built to go to a Firestore database that anybody can add to and only the owner can read.
// IT IS SWITCHED OFF: DB names no project, so nothing is kept, nothing is sent and the page doesn't mention it. Turning it on is the owner's decision.
import { VERSION } from './match.js';

// An empty project switches recording off. The key only says which project it is. It isn't a secret: the database's own rules decide who can do what.
export const DB = { project: '', key: '' };
// Only the real site records, and only real people: not a copy on somebody's computer, and not the checks in test/. They can set MM_DB to try it.
const real = () => globalThis.location?.hostname === 'tempermettle.github.io' && !globalThis.navigator?.webdriver;
const where = () => globalThis.MM_DB || (real() ? DB : { project: '' });
const MAX = 300000, KEEP = 3;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
const same = (a, b) => a && b && a.who === b.who && JSON.stringify(a.ans) === JSON.stringify(b.ans);

// What a Match knows. An open game between two people has a hidden half, which shows up when the decks open.
function setupOf(m, bot) {
  const s = m.setup, them = bot?.save() || m.theirs.find((x) => x.t === 'open') || {};
  return { seed: s.seed, first: s.first, players: s.players.map((q, i) => { const o = i === m.seat ? m : them; return { hero: q.hero, deck: o.deck ? { hero: o.deck.hero, cards: o.deck.cards } : null, secret: o.secret || null }; }) };
}

// store is the page's own (get, set). facts() adds what the page knows: how hard the computer plays, the size of the screen.
export function recorder({ store, facts = () => ({}), now = Date.now, post = (...a) => fetch(...a) }) {
  let r = null, of = null, line = Promise.resolve();
  const can = () => !!where().project && !globalThis.claude;      // inside Claude a page can't reach the database
  const on = () => can() && store.get('record', true) && store.get('told', false);      // never before they've been shown the notice
  const secs = () => Math.max(0, Math.round((now() - r.at) / 1000));
  const begin = (kind, more) => { const n = store.get('count', {}); n[kind] = (n[kind] || 0) + 1; store.set('count', n); return { id: newId(), n: 0, kind, rules: VERSION, at: now(), nth: n[kind], ...facts(), ...more }; };

  function send() {
    if (!r || !on() || !r.dirty) return; r.dirty = false; r.n++;
    const { dirty, n, id, ...data } = r, body = { id, n, kind: r.kind, rules: r.rules, done: !!r.done, data: JSON.stringify({ ...data, now: now() }) };
    if (r.seed) store.set('rec', r);
    if (body.data.length > MAX) return;
    const left = store.get('unsent', []).filter((x) => x.id !== id); store.set('unsent', [...left, body].slice(-KEEP)); deliver(body);
  }
  function deliver(b) {
    const { project, key } = where(), v = { n: { integerValue: String(b.n) }, kind: { stringValue: b.kind }, rules: { stringValue: b.rules }, done: { booleanValue: b.done }, data: { stringValue: b.data } };
    const body = JSON.stringify({ writes: [{ update: { name: `projects/${project}/databases/(default)/documents/games/${b.id}`, fields: v } }] });
    // Plain text saves the browser asking permission first, which it has no time for while a page closes. keepalive takes 64 KB at most.
    const go = async () => {
      try {
        const x = await post(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:commit?key=${key}`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body, keepalive: new Blob([body]).size < 60000 });
        if (x.ok || (x.status >= 400 && x.status < 500 && x.status !== 429)) store.set('unsent', store.get('unsent', []).filter((u) => u.id !== b.id || u.n > b.n));      // it arrived, or it never will
      } catch { /* offline: it goes next time */ }
    };
    return (line = Promise.race([line, new Promise((ok) => setTimeout(ok, 5000))]).then(go));
  }

  return {
    get can() { return can(); }, get on() { return on(); },
    get wanted() { return store.get('record', true); },
    set(v) { store.set('record', v); if (!v) { r = of = null; store.set('rec', null); store.set('unsent', []); } },
    told() { if (can() && !store.get('told', false)) store.set('told', true); },
    // Whatever didn't get out last time.
    start() { if (on()) for (const b of store.get('unsent', [])) deliver(b); },

    // After every change to a game against the computer or a person. bot is the computer's own Match.
    game(m, kind, bot) {
      if (!on() || !m.g) return;
      if (kind !== 'bot' && !m.recorded) return;      // both people have to have it on
      if (r?.seed !== m.setup.seed) {
        const s = store.get('rec', null); send();
        if (s?.seed === m.setup.seed) r = s;
        else if (m.over) return;      // finished before recording began
        else r = { ...begin(kind, { seed: m.setup.seed, seat: m.seat }), h: [], t: [], undone: [], no: [], late: m.g.history.length > 4 };      // late: recording began partway, so the first times mean nothing
      }
      of = m; const h = m.g.history, S = m.g.S; let k = 0; while (k < r.h.length && same(r.h[k], h[k])) k++;
      const was = [r.h.length, r.round, r.done, r.open].join();
      if (k < r.h.length) { r.undone.push({ at: secs(), to: k, h: r.h.slice(k) }); r.h.length = r.t.length = k; }
      for (; k < h.length; k++) { r.h.push(JSON.parse(JSON.stringify(h[k]))); r.t.push(secs()); }
      const round = r.round; r.round = S.turn; r.done = m.over; r.setup = setupOf(m, bot); r.open = r.setup.players.every((q) => q.deck);
      r.end = m.over ? { win: S.win, how: S.how, quit: m.quit ?? null, checked: m.checked === null ? null : m.checked === '' } : null; r.stuck = !!m.stuck;
      if ([r.h.length, r.round, r.done, r.open].join() !== was) { r.dirty = true; if (r.round !== round || r.done) send(); }
    },
    // A move the rules didn't allow.
    refused(m, why) { if (r && of === m && r.no) { r.no.push([r.h.length, String(why).slice(0, 120)]); r.dirty = true; } },

    // Lessons: how long each step took, and how often they tapped something else or needed the hint.
    lesson(m) {
      if (!on()) return;
      if (of !== m) { send(); of = m; r = begin('lesson', { lesson: m.L.id, of: m.L.steps.length, steps: [], miss: {}, help: [], undone: 0 }); r.step = -1; }
      if (r.step === m.i) return; if (m.i < r.step) r.undone++;
      r.step = m.i; r.steps.push([m.i, secs()]); r.done = m.done; r.dirty = true; if (m.done || r.steps.length % 8 === 1) send();
    },
    miss(m) { if (r && of === m && r.miss) { r.miss[m.i] = (r.miss[m.i] || 0) + 1; r.dirty = true; } },
    help(m) { if (r && of === m && r.help && !r.help.includes(m.i)) { r.help.push(m.i); r.dirty = true; } },
    flush: send,
  };
}
