// Two browsers talking straight to each other, for the version on the open web. PeerJS introduces them; after that nothing sits in between.
// Each side keeps its whole list. When a line opens, each says how many of the other's messages it has, and the rest follow in order.
const ID = 'mm-online-', PING = 4000, LOST = 20000, GUEST = 'mmo.guest.';
const keep = (code, v) => { try { if (v) { Object.keys(localStorage).filter((k) => k.startsWith(GUEST)).forEach((k) => localStorage.removeItem(k)); localStorage.setItem(GUEST + code, v); } return localStorage.getItem(GUEST + code); } catch { return v || null; } };

class Line {
  constructor(code, seat, key) { Object.assign(this, { code, seat, key, mine: [], theirs: [], fn: null, status: () => {}, met: false, dead: false, peer: null, conn: null, heard: 0, tries: 0, timers: new Set() }); this.guest = seat ? null : keep(code); this.beat = setInterval(() => this.pulse(), PING); }
  later(f, ms) { const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) f(); }, ms); this.timers.add(t); }
  // '' once this seat is ready, or why not
  open() { return new Promise((done) => { this.done = (x) => { this.done = null; done(x); }; this.start(); this.later(() => this.done?.('Couldn’t get through. Check your connection and try again.'), 20000); }); }
  start() {
    this.peer?.destroy(); const p = this.peer = this.seat ? new window.Peer(window.PEER_OPTIONS) : new window.Peer(ID + this.code, window.PEER_OPTIONS);
    p.on('open', () => { if (p !== this.peer) return; this.tries = 0; if (this.seat) this.dial(); else this.done?.(''); });
    p.on('connection', (c) => { if (p === this.peer && !this.seat) this.wire(c); });
    p.on('disconnected', () => { if (p === this.peer && !this.dead && !p.destroyed) this.later(() => p === this.peer && !p.destroyed && p.disconnected && p.reconnect(), 1500); });
    p.on('error', (e) => { if (p !== this.peer || this.dead) return;
      if (e.type === 'peer-unavailable') { if (this.done) this.done('There’s no game with that code. Check it with them, and make sure their page is still open.'); else this.again(); }
      else if (e.type === 'unavailable-id' && this.done && !this.guest) this.done('That code is taken. Try again.');
      else if (p.destroyed || p.disconnected) this.retry(); });
  }
  wait() { return Math.min(12000, 1500 * 1.5 ** this.tries++); }
  retry() { if (this.redo) return; this.redo = true; this.later(() => { this.redo = false; this.start(); }, this.wait()); }
  again() { if (this.redo) return; this.redo = true; this.later(() => { this.redo = false; if (!this.peer.destroyed && !this.peer.disconnected) this.dial(); else this.start(); }, this.wait()); }
  dial() { if (this.conn?.open) return; this.wire(this.peer.connect(ID + this.code, { reliable: true, serialization: 'json' })); }
  wire(c) {
    if (this.seat) this.conn = c; let ok = !!this.seat; const say = (m) => { try { if (c.open) c.send(m); } catch { /* it closes itself */ } };
    c.on('open', () => { if (this.seat) { this.heard = Date.now(); say({ t: 'hi', k: this.key }); } });
    c.on('data', (m) => { if (this.dead || !m || typeof m !== 'object') return;
      if (!ok) {                                             // the first guest to arrive keeps the seat, even after a reload
        if (m.t !== 'hi' || typeof m.k !== 'string' || m.k.length < 16 || m.k.length > 128) return c.close();
        if (this.guest && this.guest !== m.k) { say({ t: 'full' }); this.later(() => c.close(), 800); return; }
        this.guest = keep(this.code, m.k) || m.k; ok = true; const old = this.conn; this.conn = c; if (old && old !== c) old.close(); say({ t: 'ok' });
      }
      if (c !== this.conn) return; this.heard = Date.now();
      if (m.t === 'full') { this.dead = !this.met; this.done?.('That game already has two players.'); return; }
      if (m.t === 'ok' || m.t === 'hi') { this.met = true; this.tries = 0; this.status(''); this.done?.(''); say({ t: 'have', n: this.theirs.length }); }
      else if (m.t === 'have') { if (Number.isInteger(m.n) && m.n >= 0) for (let i = m.n; i < this.mine.length; i++) say({ t: 'm', i, m: this.mine[i] }); }
      else if (m.t === 'm') { if (m.i === this.theirs.length) { this.theirs.push(m.m); this.fn?.(this.theirs.slice()); } else if (m.i > this.theirs.length) say({ t: 'have', n: this.theirs.length }); }
    });
    c.on('close', () => this.lost(c)); c.on('error', () => this.lost(c));
  }
  lost(c) { if (c !== this.conn || this.dead) return; this.conn = null; if (this.met) this.status('Lost the connection to your rival. Trying to get it back.'); if (this.seat && !this.done) this.again(); }
  pulse() {
    const c = this.conn; if (this.dead || !c) return; if (this.heard && Date.now() - this.heard > LOST) { this.lost(c); c.close(); return; }
    if (c.open) try { c.send({ t: 'have', n: this.theirs.length }); } catch { /* the next beat notices */ }      // doubles as "did you get that?"
  }
  send(l) { const from = this.mine.length; this.mine = l.slice(); if (this.conn?.open) for (let i = from; i < l.length; i++) try { this.conn.send({ t: 'm', i, m: l[i] }); } catch { /* the next beat sends it */ } }
  listen(fn) { this.fn = fn; queueMicrotask(() => this.fn === fn && fn(this.theirs.slice())); return () => { this.fn = null; }; }
  close() { this.dead = true; clearInterval(this.beat); this.timers.forEach(clearTimeout); this.peer?.destroy(); }
}
export function peerTable() {
  let line = null;
  return { kind: 'peer',
    async claim(code, seat, key) { line?.close(); line = new Line(code, seat, key); const bad = await line.open(); if (bad) { line.close(); line = null; } return bad; },
    pipe(code, seat, status, key) { let l = line; line = null; if (!l || l.code !== code || l.seat !== seat || l.dead) { l?.close(); l = new Line(code, seat, key); l.start(); if (seat || l.guest) l.met = true; } l.status = status; return l; } };
}
