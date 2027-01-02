// One player's side of a match: the handshake, the coin, and keeping the game in step with the rival.
//
// Each player has a single list of messages that only they add to. Both browsers read both lists through the same
// engine, so it doesn't matter how the lists travel or how late they are. See pipes.js for the ways they can travel.
//   hi    name, hero, a locked copy (hash) of a random number and of the deck and its shuffle, and the guest's coin call
//   salt  the random number. The two together decide the coin and both shuffles, so neither player can steer them.
//   m     a move, with the names of any of your cards it turned face up. Some are answered by the page itself: see 'auto' in engine.js
//   ask   may I take my last move back? at = how many moves of the game to keep. Whoever asks makes no more moves until the answer
//   ans   the answer. On a yes, both browsers play the kept moves out again. If both ask at once, seat 0's question stands
//   quit  leave the table
//   open  after the game: the deck and its shuffle, so the rival's browser can check every card
import { Game, audit, deckProblems } from './engine.js';
import { sha256, secret } from './rand.js';
import { HEROES } from './cards.js';

export const VERSION = 'v26-2.1';
const str = (x, n) => typeof x === 'string' && x.length <= n;
const lockOf = (sec, deck) => sha256('deck|' + sec + '|' + JSON.stringify([deck.hero, deck.cards]));
export const coinOf = (seed) => (parseInt(sha256('coin|' + seed).slice(0, 8), 16) % 2 ? 'tails' : 'heads');

export class Match {
  // o = { seat, name, deck, call, pipe, change, saved, rec }. Seat 1 is the guest, who calls the coin. rec: this player lets the game be recorded (record.js).
  constructor(o) {
    Object.assign(this, { seat: o.seat, name: o.name, deck: o.deck, call: o.call, pipe: o.pipe, change: o.change || (() => {}) });
    this.secret = secret(); this.salt = secret(); this.mine = []; this.theirs = []; this.autos = []; this.marks = []; this.pending = this.asked = this.refused = null; this.asks = 0;
    if (o.saved) for (const k of ['secret', 'salt', 'mine', 'name', 'deck', 'call', 'seat', 'autos']) if (o.saved[k] !== undefined) this[k] = o.saved[k];
    this.mi = 0; this.ti = 0; this.g = null; this.rival = null; this.coin = null; this.stuck = null; this.checked = null; this.fresh = !o.saved;
    if (!this.mine.length) this.post({ t: 'hi', v: VERSION, name: this.name, hero: this.deck.hero, salt: sha256('salt|' + this.salt), lock: lockOf(this.secret, this.deck), call: this.seat ? this.call : undefined, rec: o.rec || undefined }, true);
    this.stop = this.pipe.listen((log) => { if (Array.isArray(log) && log.length > this.theirs.length) { this.theirs = log; this.pump(); } });
    if (o.saved) this.pipe.send(this.mine);
    this.pump();
  }
  save() { return { seat: this.seat, name: this.name, deck: this.deck, call: this.call, secret: this.secret, salt: this.salt, mine: this.mine, autos: this.autos }; }
  post(m) { this.mine.push(JSON.parse(JSON.stringify(m))); this.pipe.send(this.mine); }
  get recorded() { return this.mine[0]?.rec === true && this.theirs[0]?.rec === true; }
  get over() { return !!this.g && this.g.S.win !== null; }
  get myTurn() { return !!this.g && !!this.g.d && this.g.d.who === this.seat && !this.stuck && !this.pending && !this.asked; }

  fail(why) { this.stuck = why; }
  pump() {
    if (this.stuck) return;
    try { this.step(); } catch (e) { this.fail('This game has come apart: ' + e.message); }
    this.change();
  }
  step() {
    const [hi, salt] = this.theirs;
    if (hi && !this.rival) {
      if (hi.v !== VERSION) return this.fail('Your rival has a different version of the game. Reload the page, both of you.');
      if (!str(hi.name, 40) || !str(hi.hero, 10) || !Object.hasOwn(HEROES, hi.hero) || !str(hi.salt, 64) || !str(hi.lock, 64)) return this.fail('That isn’t a Muscle Memories player.');
      this.rival = { name: hi.name.trim() || 'Rival', hero: hi.hero, salt: hi.salt, lock: hi.lock };
      if (this.seat === 0) this.call = hi.call === 'heads' ? 'heads' : 'tails';
    }
    if (this.rival && this.mine.length < 2) this.post({ t: 'salt', salt: this.salt });
    if (salt && !this.g && this.mine.length > 1) {
      if (!str(salt.salt, 64) || sha256('salt|' + salt.salt) !== this.rival.salt) return this.fail('Your rival changed their half of the coin flip.');
      const seed = sha256('seed|' + (this.seat ? salt.salt + '|' + this.salt : this.salt + '|' + salt.salt));
      this.coin = coinOf(seed); this.first = this.coin === this.call ? 1 : 0;
      const me = { name: this.name, hero: this.deck.hero, deck: this.deck, secret: this.secret }, them = { name: this.rival.name, hero: this.rival.hero, deck: null, secret: null };
      this.setup = { seed, first: this.first, players: this.seat ? [them, me] : [me, them] };
      this.g = new Game(this.setup); this.mi = 2; this.ti = 2;
    }
    if (!this.g) return;
    for (;;) {                                  // play out whatever has arrived
      const d = this.g.d, a = this.mine[this.mi], b = this.theirs[this.ti];
      if (this.over) break;
      if (a?.t === 'quit') { this.g.concede(this.seat); this.mi++; this.quit = this.seat; }
      else if (b?.t === 'quit') { this.g.concede(1 - this.seat); this.ti++; this.quit = 1 - this.seat; }
      else if (a?.t === 'ask' && !this.pending) { this.mi++; if (!this.asked || this.seat === 0) { this.asked = null; this.pending = { at: a.at }; } this.asks++; }
      else if (b?.t === 'ask' && !this.asked) { this.ti++; this.fair(b.at, 1 - this.seat); if (!this.pending || this.seat === 1) { this.pending = null; this.asked = { at: b.at }; } this.asks++; }
      else if (a?.t === 'ans' && this.asked) { this.mi++; this.settle(this.asked.at, a.ok); }
      else if (b?.t === 'ans' && this.pending) { this.ti++; if (!b.ok) this.refused = this.pending.at; this.settle(this.pending.at, b.ok); }
      else if (d.who === this.seat && a?.t === 'm' && !this.pending) { if (!this.autos.includes(this.mi)) this.marks.push(this.g.history.length); this.need(this.g.submit(a.a)); this.mi++; }
      else if (d.who !== this.seat && b?.t === 'm' && !this.asked) { this.need(this.g.submit(b.a, b.r || {})); this.ti++; }
      else if (d.who === this.seat && d.k === 'auto' && !this.quiet && !this.pending && !this.asked) { const x = this.g.submit({}); this.need(x); this.mi++; this.autos.push(this.mine.length); this.post({ t: 'm', a: {}, r: x.reveal }); }
      else break;
    }
    if (this.over) {
      if (!this.mine.some((m) => m.t === 'open')) this.post({ t: 'open', secret: this.secret, deck: this.deck });
      const o = this.theirs.find((m) => m.t === 'open');
      if (o && this.checked === null) this.checked = this.check(o);
    }
  }
  // Taking a move back, with the other player's say so. Only a move of the asker's own, still on the table.
  fair(at, who) { if (!Number.isInteger(at) || this.g.history[at]?.who !== who) throw new Error('that move can’t be taken back.'); }
  settle(at, ok) {
    this.pending = this.asked = null; this.asks++; if (!ok) return;
    const h = this.g.history.slice(0, at); this.g = new Game(this.setup); for (const x of h) this.need(this.g.submit(x.ans, x.who === this.seat ? undefined : x.r));
    this.g.S.ev = []; this.marks = this.marks.filter((n) => n < at); this.refused = null;
  }
  get canAsk() { return !!this.g && !this.over && !this.stuck && !this.pending && !this.asked && this.marks.length > 0 && this.marks.at(-1) !== this.refused; }
  ask() { if (!this.canAsk) return; this.post({ t: 'ask', at: this.marks.at(-1) }); this.pump(); }
  answer(ok) { if (!this.asked || this.over) return; this.post({ t: 'ans', ok: !!ok }); this.pump(); }
  need(x) { if (x.error) throw new Error(x.error); }
  check(o) {
    if (!str(o.secret, 64) || deckProblems(o.deck).length) return 'Your rival’s deck breaks the deck rules.';
    if (lockOf(o.secret, o.deck) !== this.rival.lock || o.deck.hero !== this.rival.hero) return 'Your rival’s deck isn’t the one they started with.';
    const players = this.setup.players.map((q, i) => (i === this.seat ? q : { ...q, deck: o.deck, secret: o.secret }));
    const bad = audit({ ...this.setup, players }, this.g.history, this.quit); return bad || '';
  }
  // Your move. Returns a sentence if the rules don't allow it.
  // auto: the page answered for you, so it isn't a move you'd take back. That stays in this browser.
  play(ans, auto) {
    if (!this.myTurn) return 'It isn’t your turn.';
    const x = this.g.submit(ans); if (x.error) return x.error;
    if (auto) this.autos.push(this.mine.length); else this.marks.push(this.g.history.length - 1); this.mi++; this.post({ t: 'm', a: ans, r: x.reveal }); this.pump(); return null;
  }
  leave() { if (this.g && !this.over) { this.post({ t: 'quit' }); this.pump(); } }
  close() { this.stop?.(); this.pipe.close?.(); }
}
