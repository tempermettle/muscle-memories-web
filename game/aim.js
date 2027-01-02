// The magic line. While you're choosing what a card is for, a strand of light runs from it to your pointer, with a low hum under it.
// Nothing here touches the game: ui.js says what the line comes from and what it may end on, and this draws it on top of the table.
//   aim.set({ key, from: [selectors], to: 'selector', done: 'selector', tint }, how)
//   light  the table is in its light colours, so the line is ink instead of glow
//   from  what you picked        to  everything you could pick next      done  the thing you've picked, so the line rests on it, quietly
import { hum, play } from './sound.js';
import { motion } from './motion.js';
const can = document.createElement('canvas'), g = can.getContext('2d'); can.id = 'aim'; can.setAttribute('aria-hidden', 'true');
let spec = null, lines = [], motes = [], raf = 0, was = 0, tip = null, lag = null, near = 0, over = null, glow = 0, gone = [], box = '', still = '';
let ptr = null;                                               // where the mouse or a finger is; a lifted finger is nowhere
const $ = (q) => [...document.querySelectorAll(q)].find((e) => e.offsetWidth && !e.closest('.dragged'));
const all = (q) => (q ? [...document.querySelectorAll(q)].filter((e) => e.offsetWidth) : []);
let pale = false; const ink = () => pale, core = () => (pale ? '#FFFDF5' : '#FFF8E6');
const mid = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const mix = (a, b, t) => a + (b - a) * t, ease = (rate, dt) => 1 - Math.exp(-rate * dt);

addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) ptr = { x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
addEventListener('pointerdown', (e) => { ptr = { x: e.clientX, y: e.clientY }; }, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerType !== 'mouse') ptr = null; }, true);
addEventListener('keydown', (e) => { if (e.key === 'Tab') ptr = null; }, true);
document.documentElement.addEventListener('pointerleave', () => { ptr = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) hum.stop(); else if (spec && !raf) start(); });

// The edge of a card, on the side that faces p, so the line seems to come out of it.
function edge(r, p) {
  const c = mid(r), dx = p.x - c.x, dy = p.y - c.y; if (!dx && !dy) return c;
  const k = Math.min(1, (r.width / 2 - 5) / Math.abs(dx || 1e-6), (r.height / 2 - 5) / Math.abs(dy || 1e-6)); return { x: c.x + dx * k, y: c.y + dy * k };
}
// With no mouse, the line leans toward each thing you could tap, one after another.
function wander(t, from) {
  const e = document.activeElement; if (e?.matches?.(':focus-visible') && spec.to && e.matches(spec.to)) return mid(e.getBoundingClientRect());
  const l = all(spec.to).map((x) => mid(x.getBoundingClientRect())).filter((p) => p.x > 0 && p.y > 0 && p.x < innerWidth && p.y < innerHeight);
  if (!l.length) return { x: from.x + 26 * Math.sin(t * 1.3), y: from.y - 70 + 8 * Math.sin(t * 2.1) };
  const p = l[Math.floor(t / 1.7) % l.length]; return motion.off ? l[0] : { x: p.x + 7 * Math.sin(t * 1.9), y: p.y + 7 * Math.cos(t * 1.5) };
}
const point = (a, c, b, t) => { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; };

// One line: a few thin strands that weave around the same curve, each drawn three times to make it glow.
function strand(l, t, lo = 0, hi = 1, alpha = 1) {
  const { a, c, b, tint } = l, len = Math.hypot(b.x - a.x, b.y - a.y); if (len < 6 || alpha < 0.01) return;
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, n = Math.max(10, Math.min(46, Math.round(len / 11))), flat = motion.off, sway = flat ? 0 : Math.min(9, len / 26);
  g.lineCap = g.lineJoin = 'round';
  for (let s = 0; s < (flat || l.thin ? 1 : 3); s++) {
    const path = new Path2D();
    for (let i = 0; i <= n; i++) {
      const u = mix(lo, hi, i / n), p = point(a, c, b, u), w = Math.sin(Math.PI * u) * sway * (Math.sin(u * len / 46 - t * 3.1 + s * 2.1) + 0.5 * Math.sin(u * len / 23 + t * 1.9 + s * 4));
      path[i ? 'lineTo' : 'moveTo'](p.x + nx * w, p.y + ny * w);
    }
    const at = (u) => point(a, c, b, u), p0 = at(lo), p1 = at(hi), fade = g.createLinearGradient(p0.x, p0.y, p1.x + 0.01, p1.y + 0.01); fade.addColorStop(0, tint + '30'); fade.addColorStop(0.35, tint + 'B0'); fade.addColorStop(1, tint);
    g.strokeStyle = fade; for (const [w, o] of [[15, 0.07], [6, 0.15], [1.9, s ? 0.42 : 0.7]]) { g.globalAlpha = alpha * o; g.lineWidth = w; g.stroke(path); }
    if (!s) { g.strokeStyle = core(); g.globalAlpha = alpha * 0.55; g.lineWidth = 0.9; g.stroke(path); }
  }
}
// The end of it: a soft light with a broken ring turning around it. The ring opens when you're on something you can choose.
function lamp(p, tint, t, alpha) {
  const r = 9 + 9 * glow, s = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4); s.addColorStop(0, core()); s.addColorStop(0.18, tint + 'C0'); s.addColorStop(1, tint + '00');
  g.globalAlpha = alpha * (0.5 + 0.3 * glow); g.fillStyle = s; g.beginPath(); g.arc(p.x, p.y, r * 2.4, 0, 7); g.fill();
  g.strokeStyle = tint; g.lineWidth = 1.6; g.globalAlpha = alpha * (0.55 + 0.45 * glow); const turn = motion.off ? 0 : t * (0.9 + glow);
  for (let i = 0; i < 3; i++) { const q = turn + (i * Math.PI * 2) / 3; g.beginPath(); g.arc(p.x, p.y, r, q, q + 1.25); g.stroke(); }
  if (glow > 0.05) for (let i = 0; i < 3; i++) { const q = -turn * 0.7 + (i * Math.PI * 2) / 3; g.globalAlpha = alpha * 0.6 * glow; g.beginPath(); g.arc(p.x, p.y, r + 5, q, q + 0.7); g.stroke(); }
}
function size() { const d = Math.min(2, devicePixelRatio || 1), k = `${innerWidth} ${innerHeight} ${d}`; if (k === box) return; box = k; can.width = innerWidth * d; can.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); }

function frame(now) {
  raf = 0; const dt = Math.max(0, Math.min(0.05, (now - was) / 1000 || 0.016)), t = now / 1000; was = now; size(); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = ink() ? 'source-over' : 'lighter';
  const shut = !document.querySelector('#sheet')?.hidden, live = spec && !shut;
  if (live) {
    const src = spec.from.map($).filter(Boolean), end = spec.done ? $(spec.done) : null;
    if (src.length && (!spec.done || end)) {
      const r0 = src[0].getBoundingClientRect(), hit = !end && ptr ? document.elementFromPoint(ptr.x, ptr.y) : null, held = ptr && !hit?.closest?.('.b,.panel') ? ptr : null,      // it never points at a button: over one, it turns back to the cards and zones
        goal = end ? mid(end.getBoundingClientRect()) : held || wander(t, { x: mid(r0).x, y: r0.top });
      if (!tip) { tip = edge(r0, goal); lag = { ...tip }; }
      const e1 = motion.off ? 1 : ease(held && !end ? 26 : 7, dt), px = tip.x, py = tip.y; tip.x = mix(tip.x, goal.x, e1); tip.y = mix(tip.y, goal.y, e1); const e2 = motion.off ? 1 : ease(8, dt); lag.x = mix(lag.x, tip.x, e2); lag.y = mix(lag.y, tip.y, e2);
      const u = held ? hit?.closest?.(spec.to || '#none') : null; if (u && u !== over && !(over && !over.isConnected)) play('brush'); over = u || null;
      glow = mix(glow, over ? 1 : 0, ease(12, dt)); near = mix(near, Math.min(1, Math.hypot(tip.x - px, tip.y - py) / Math.max(dt, 0.004) / 1400), ease(6, dt));
      lines = src.map((s, i) => {
        const r = s.getBoundingClientRect(), a = edge(r, { x: mix(mid(r).x, lag.x, 0.45), y: lag.y }), b = end ? edge(end.getBoundingClientRect(), a) : { ...tip }, d = Math.hypot(b.x - a.x, b.y - a.y);
        return { a, b, c: { x: mix(a.x, lag.x, 0.22), y: mix(a.y, lag.y, 0.68) - d * 0.1 }, tint: spec.tint, thin: !!end || i > 0 };
      });
      spec.age = Math.min(1, (spec.age || 0) + dt / 0.22); const k = spec.age * (end ? 0.6 : 1); lines.forEach((l) => strand(l, t, 0, motion.off ? 1 : spec.age, k)); if (!end) lamp(tip, spec.tint, t, k);
      if (!end && !motion.off && Math.hypot(tip.x - lines[0].a.x, tip.y - lines[0].a.y) > 30) for (const l of lines) if (Math.random() < dt * (16 + 30 * near)) motes.push({ l, u: Math.random() * 0.3, v: 0.35 + Math.random() * 0.5, o: (Math.random() - 0.5) * 20, s: 0.8 + Math.random() * 1.5, i: lines.indexOf(l) });
      if (!end) hum.set(near, glow);
    } else lines = [];
  }
  // sparks drift along the line, toward the end
  motes = live && !spec.done ? motes.filter((m) => (m.u += m.v * dt) < 1 && lines[m.i]) : [];
  for (const m of motes) { const l = lines[m.i], p = point(l.a, l.c, l.b, m.u), f = Math.sin(Math.PI * m.u); g.globalAlpha = f * 0.9; g.fillStyle = m.s > 1.6 ? core() : l.tint; g.beginPath(); g.arc(p.x + m.o * f * Math.sin(t * 2 + m.o), p.y + m.o * f, m.s, 0, 7); g.fill(); }
  // a line that's over runs on into what you picked, or back into the card if you changed your mind
  gone = gone.filter((x) => (x.p += dt / 0.24) < 1); for (const x of gone) { const q = x.p * x.p; for (const l of x.lines) strand(l, t, x.hit ? q : 0, x.hit ? 1 : 1 - q, 1 - x.p * 0.6); }
  if (live && motion.off && !gone.length) { const k = JSON.stringify([lines, glow.toFixed(2)]); if (k === still && spec.done) return; still = k; }      // nothing moves, so nothing to draw again until something changes
  if (spec || gone.length) raf = requestAnimationFrame(frame); else { can.remove(); box = ''; }
  if (shut && spec) hum.hush(true); else if (spec && !spec.done) hum.hush(false);
}
function start() { if (!can.isConnected) { document.body.append(can); box = ''; } if (spec && !spec.done) hum.start(); else hum.stop(); was = performance.now(); raf ||= requestAnimationFrame(frame); }

export const aim = {
  get on() { return !!spec && !spec.done; },
  // how: 'hit' when a choice was made, anything else when it was dropped
  set(s, how) {
    if (s) pale = !!s.light;
    if (!s && !spec) return; const same = s && spec && s.key === spec.key;
    if (same) { spec = { ...s, age: spec.age }; return start(); }                  // the table was drawn again, but it's the same choice
    if (spec && !spec.done) { if (s?.done) play('settle'); else if (how !== 'hit' && !s) play('unaim'); }
    if (spec && !(s?.done && !spec.done) && lines.length && !motion.off) gone.push({ lines, hit: how === 'hit', p: 0 });
    const keep = s?.done && spec && !spec.done; spec = s && { ...s, age: keep ? 1 : 0 }; motes = []; if (!keep) { tip = null; lines = []; } over = null; glow = 0; near = 0; still = ''; start();
  },
};
