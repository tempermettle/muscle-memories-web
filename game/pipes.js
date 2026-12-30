// Ways to carry two lists of messages between two browsers. A pipe is { send(myWholeList), listen(fn) -> stop, close() }.
import { peerTable } from './peers.js'; import { botMove } from './bot.js'; import { Match } from './match.js';

// Both players in this page: the practice rival gets a match of its own, and never touches yours.
export function pair() {
  const logs = [[], []], subs = [null, null];
  const end = (i) => ({ send(l) { logs[i] = l.slice(); queueMicrotask(() => subs[1 - i]?.(logs[i])); }, listen(fn) { subs[i] = fn; queueMicrotask(() => fn(logs[1 - i])); return () => { subs[i] = null; }; } });
  return [end(0), end(1)];
}
export function practice(pipe, { name, deck, who, saved, wait = () => 900, ready = () => true, change }) {
  let timer = null, m = null;
  const go = () => { timer = null; if (!ready()) { timer = setTimeout(go, 300); return; } if (m.myTurn) { const bad = m.play(botMove(m.g, who)); if (bad) throw new Error(bad); } };
  const think = () => { change?.(); if (!timer && m?.myTurn) timer = setTimeout(go, wait(m)); };
  m = new Match({ seat: 0, name, deck, saved, pipe, change: think });
  think();
  return { m, close() { clearTimeout(timer); m.close(); } };
}

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => LETTERS[x % LETTERS.length]).join('');
export const cleanCode = (s) => String(s || '').toLowerCase().replace(/^.*join-/, '').replace(/[^a-z0-9]/g, '').slice(0, 6);

// Inside Claude: one small document per player, which the other one watches.
function claudeTable(db, uid) {
  const doc = (code, seat) => db.doc(`games/${code}/logs/${seat}`);
  return {
    kind: 'claude',
    async claim(code, seat) {                  // '' when the seat is yours
      const d = doc(code, seat);
      if (seat === 1 && !(await doc(code, 0).get()).exists) return 'There’s no game with that code.';
      const l = await d.acquire({ holder: uid + ':' + newCode(), ttlMs: 4000 }); if (!l.acquired) return 'Somebody else is sitting down right now. Try again in a few seconds.';
      const had = (await d.get()).data(); if (had?.by) return 'That game already has two players.';
      await d.set({ by: uid, log: '[]', at: Date.now() }); return '';
    },
    pipe(code, seat, status) {
      let next = null, busy = false, dead = false;
      const push = async () => { if (busy || dead) return; busy = true; while (next && !dead) { const l = next; next = null; try { await doc(code, seat).set({ by: uid, log: JSON.stringify(l), at: Date.now() }); status(''); } catch (e) { next = next || l; status(e.code === 'unavailable' || e.code === 'resource_exhausted' ? 'Your last move hasn’t gone through yet. Trying again.' : 'This page can’t save your moves. Ask the owner for editing access.'); await new Promise((r) => setTimeout(r, 2500)); } } busy = false; };
      return { send(l) { next = l.slice(); push(); }, close() { dead = true; },
        listen(fn) { return doc(code, 1 - seat).onSnapshot((s) => { try { fn(JSON.parse(s.data()?.log || '[]')); } catch { /* not a list yet */ } }, () => status('Lost the connection. Reload the page to pick the game back up.')); } };
    },
  };
}
// Which one this page can use, or null for practice only.
export async function findTable() {
  if (!window.claude?.use) return window.Peer ? peerTable() : null;
  const slow = new Promise((r) => setTimeout(() => r(null), 12000));
  const [db, user] = await Promise.race([Promise.all([window.claude.use('db'), window.claude.use('user')]), slow.then(() => [null, null])]);
  const uid = await user?.id?.(); return db && uid ? claudeTable(db, uid) : null;
}
