// How a game ends. Win, and there are fireworks, and little cards come down like confetti. Lose, and your side of the table blows up.
// Nothing here touches the game: ui.js calls finale.play when the last clash has been shown, and opens the end screen when this is done.
//   finale.play({ won, word, tints, done })   word: what it says   tints: colours for the fireworks   done: runs once, at the end or when somebody taps to skip
import { play } from './sound.js';
import { motion } from './motion.js';
const LAST = { win: 3.9, lose: 3.3 }, GOLD = '#F0CF8A', PALE = '#FFF8E6';
const can = document.createElement('canvas'), g = can.getContext('2d'), word = document.createElement('div'); can.id = 'finale'; word.id = 'finword'; for (const e of [can, word]) e.setAttribute('aria-hidden', 'true');
let show = null, raf = 0, W = 0, H = 0;
const rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)], clamp = (x) => Math.max(0, Math.min(1, x)), out = (x) => 1 - (1 - clamp(x)) ** 3;
const rate = () => (motion.level === 'quick' ? 1.7 : 1);

// Soft round lights, drawn once per colour and then stamped, because making a gradient for every spark is slow on a phone.
const stamps = new Map();
function glow(c) {
  if (stamps.has(c)) return stamps.get(c); const e = document.createElement('canvas'), x = e.getContext('2d'); e.width = e.height = 64;
  const s = x.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, c); s.addColorStop(0.35, c + '99'); s.addColorStop(1, c + '00'); x.fillStyle = s; x.fillRect(0, 0, 64, 64); stamps.set(c, e); return e;
}
const stamp = (c, x, y, r, a) => { if (a <= 0.004 || r <= 0) return; g.globalAlpha = Math.min(1, a); g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); };
function size() { const d = Math.min(1.5, devicePixelRatio || 1); if (W === innerWidth && H === innerHeight) return; W = innerWidth; H = innerHeight; can.width = W * d; can.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
const unit = () => Math.min(1.25, Math.max(0.62, Math.hypot(W, H) / 1500));      // everything is a little smaller on a phone

// One thing in the air. kind: spark, card, smoke, fire or chip.
const add = (o) => show.bits.push({ vx: 0, vy: 0, drag: 0, fall: 0, age: 0, turn: 0, spin: 0, ...o });
function step(b, dt) { b.age += dt; const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy = b.vy * k + b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt; return b.age < b.life && b.y < H + 60; }
function paint(b) {
  if (b.age < 0) return; const p = b.age / b.life;
  if (b.kind === 'spark') { const a = (1 - p) ** 1.4, l = 0.045; g.globalAlpha = a; g.strokeStyle = p < 0.18 ? PALE : b.c; g.lineWidth = b.r * (1 - p * 0.5); g.beginPath(); g.moveTo(b.x - b.vx * l, b.y - b.vy * l); g.lineTo(b.x, b.y); g.stroke(); stamp(b.c, b.x, b.y, b.r * 3.4, a * 0.5); }
  else if (b.kind === 'fire') stamp(p < 0.16 ? '#FFF1C4' : p < 0.42 ? '#FFB347' : p < 0.7 ? '#FF6A2B' : '#B3261E', b.x, b.y, b.r * (0.35 + out(p * 1.6)), (1 - p) * 0.5);
  else if (b.kind === 'smoke') stamp(b.c, b.x, b.y, b.r * (0.5 + 1.1 * out(p)), Math.sin(Math.PI * clamp(p * 0.9 + 0.1)) * 0.5);
  else if (b.kind === 'chip') { g.save(); g.translate(b.x, b.y); g.rotate(b.turn); g.globalAlpha = 1 - p ** 3; g.fillStyle = b.c; g.beginPath(); b.pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); g.restore(); }
  else if (b.kind === 'card') {      // a tiny card, turning over as it falls
    const f = Math.cos(b.age * b.flip + b.at), w = b.r, h = b.r * 1.4, sway = Math.sin(b.age * 2.2 + b.at) * 9; g.save(); g.translate(b.x + sway, b.y); g.rotate(b.turn); g.scale(Math.max(0.07, Math.abs(f)) , 1); g.globalAlpha = Math.min(1, (1 - p) * 5);
    g.fillStyle = b.c; g.fillRect(-w / 2, -h / 2, w, h); if (f < 0) { g.fillStyle = '#17130F66'; g.fillRect(-w / 2, -h / 2, w, h); } g.strokeStyle = f > 0 ? PALE : GOLD; g.lineWidth = 1.2; g.strokeRect(-w / 2 + 1.6, -h / 2 + 1.6, w - 3.2, h - 3.2); g.restore();
  }
}

// ---------- you win
function burst(x, y, c, big = 1) {
  play('pop'); const u = unit(), n = Math.round(60 * big); show.rings.push({ x, y, c, age: 0, life: 0.55, r: 190 * u * big, w: 4 }); show.lights.push({ x, y, c, age: 0, life: 0.5, r: 230 * u * big });
  for (let i = 0; i < n; i++) { const q = (i / n) * Math.PI * 2 + rnd(-0.05, 0.05), v = (i % 3 ? rnd(330, 430) : rnd(140, 240)) * u * big; add({ kind: 'spark', x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, drag: 1.9, fall: 150, r: rnd(2.2, 4), c: i % 4 ? c : GOLD, life: rnd(1, 1.8) }); }
}
function toss(side) {      // a handful of cards thrown up from a bottom corner
  const u = unit(), n = W < 1000 ? 34 : 60; for (let i = 0; i < n; i++) { const v = rnd(0.75, 1.35) * Math.sqrt(H) * 46, q = rnd(0.95, 1.42); add({ kind: 'card', x: side < 0 ? -10 : W + 10, y: H * 0.92, vx: -side * Math.cos(q) * v * Math.min(1.3, W / H) , vy: -Math.sin(q) * v, drag: 1.25, fall: 560, r: rnd(11, 19) * u, c: any(show.tints), flip: rnd(4, 9), at: rnd(0, 6), turn: rnd(0, 6), spin: rnd(-2.5, 2.5), life: rnd(3.4, 5) }); }
}
const win = () => [
  [0, () => { play('victory'); show.say(); cheer(); }], [0.28, () => burst(W / 2, H * 0.36, GOLD, 1.5)], [0.35, () => { toss(-1); toss(1); }],
  ...[[0.95, 0.2, 0.27], [1.25, 0.81, 0.22], [1.65, 0.34, 0.6], [1.95, 0.7, 0.55], [2.35, 0.14, 0.45], [2.55, 0.88, 0.42], [2.95, 0.5, 0.2]].map(([t, x, y], i) => [t, () => burst(W * x, H * y, show.tints[i % show.tints.length], rnd(0.85, 1.15))]), [1.5, () => { toss(-1); toss(1); }],
];
function cheer() { all('.pt.me, .side.me .slot:has(.life), .hand .card').forEach((e, i) => move(e, [0, -20, 0, -11, 0].map((y) => ({ translate: `0 ${y}px` })), 620, { delay: 250 + i * 110, iterations: 3 })); }      // your fighter, your minions and your cards jump for joy
function rays(t) {      // slow beams of light behind the words
  const a = out(t / 0.7) * (1 - clamp((t - LAST.win + 0.5) / 0.5)) * 0.15, x = W / 2, y = H * 0.36, r = Math.hypot(W, H) * 0.75; if (a <= 0) return;
  const s = g.createRadialGradient(x, y, 30, x, y, r); s.addColorStop(0, GOLD); s.addColorStop(1, GOLD + '00'); g.fillStyle = s; g.globalAlpha = a; g.beginPath();
  for (let i = 0; i < 14; i++) { const q = t * 0.16 + (i * Math.PI * 2) / 14; g.moveTo(x, y); g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); g.lineTo(x + Math.cos(q + 0.2) * r, y + Math.sin(q + 0.2) * r); g.closePath(); } g.fill(); stamp(GOLD, x, y, 300 * unit(), a * 2.4);
}

// ---------- you lose
const FUSE = 0.62;      // the light is pulled in for this long, and then it goes
const heart = () => ({ x: W / 2, y: H * 0.6 });
function gather() { play('fuse'); const c = heart(), u = unit(); for (let i = 0; i < 70; i++) { const q = rnd(0, 7), d = rnd(170, 430) * u, l = rnd(0.28, FUSE); add({ kind: 'spark', x: c.x + Math.cos(q) * d, y: c.y + Math.sin(q) * d, vx: (-Math.cos(q) * d) / l, vy: (-Math.sin(q) * d) / l, r: rnd(1.4, 2.6), c: '#FF8A3D', life: l, age: -rnd(0, FUSE - l) }); } move(table(), [0, 1, -1, 2, -2, 3, -3, 4, -4, 0].map((x) => ({ translate: `${x}px ${-x / 2}px` })), FUSE * 1000); }
function blast() {
  play('defeat'); const c = heart(), u = unit(), small = W < 1000; show.lights.push({ x: c.x, y: c.y, c: '#FFD08A', age: 0, life: 0.7, r: Math.hypot(W, H) * 0.62 });
  show.rings.push({ ...c, c: '#FFD9A0', age: 0, life: 0.75, r: Math.hypot(W, H) * 0.62, w: 16 }, { ...c, c: '#FF5F3A', age: -0.09, life: 0.95, r: Math.hypot(W, H) * 0.5, w: 8 });
  const fling = (n, lo, hi, f) => { for (let i = 0; i < n; i++) { const q = rnd(0, Math.PI * 2), v = rnd(lo, hi) * u; add({ x: c.x, y: c.y, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.85, ...f() }); } };
  fling(small ? 20 : 30, 60, 420, () => ({ kind: 'smoke', drag: 1.7, fall: -60, r: rnd(90, 170) * u, c: any(['#1A1719', '#2C2423', '#3A2A25']), life: rnd(1.6, 2.9) }));
  fling(small ? 40 : 64, 120, 1350, () => ({ kind: 'fire', drag: 3.1, fall: -70, r: rnd(34, 125) * u, life: rnd(0.5, 1.25) }));
  fling(small ? 60 : 110, 260, 1250, () => ({ kind: 'spark', drag: 1.5, fall: 420, r: rnd(1.5, 3.6), c: any(['#FF8A3D', '#FFC15A', '#FF5F3A']), life: rnd(0.7, 2) }));
  fling(small ? 26 : 46, 300, 1150, () => { const r = rnd(5, 17) * u; return { kind: 'chip', drag: 0.7, fall: 900, c: any(['#59606C', '#2B3038', '#A8946A', '#3A2A25', '#6CB8FF']), turn: rnd(0, 6), spin: rnd(-12, 12), life: rnd(1.3, 2.4), pts: [0, 1, 2, 3].map((k) => [Math.cos(k * 1.57 + rnd(-0.5, 0.5)) * r * rnd(0.5, 1), Math.sin(k * 1.57 + rnd(-0.5, 0.5)) * r * rnd(0.5, 1)]) }; });
  table()?.classList.add('blown');      // so cards can leave the boxes that usually cut them off
  // Everything on the table is thrown outward: your side all the way off, your rival's only knocked about.
  for (const e of all('#app :is(.card, .slot, .mc, .pile, .pt, .bomb, .xm, .xc, .rhand, .who, .tm, .do, .low)')) {
    const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - c.x, dy = b.top + b.height / 2 - c.y, d = Math.hypot(dx, dy) || 1, mine = !e.closest('.rv, .rhand') && (!!e.closest('.side.me, .hand, .who, .do') || b.top + b.height / 2 > H * 0.46), wait = (d / Math.hypot(W, H)) * 260;
    if (mine) { const far = Math.hypot(W, H) * rnd(0.55, 0.85); move(e, [{ translate: '0 0', rotate: '0deg', scale: 1, opacity: 1, easing: 'cubic-bezier(.1,.75,.35,1)' }, { translate: `${(dx / d) * far}px ${(dy / d) * far - 60}px`, rotate: rnd(-540, 540) + 'deg', scale: rnd(0.6, 1.5), opacity: 1, offset: 0.9 }, { translate: `${(dx / d) * far}px ${(dy / d) * far}px`, rotate: '0deg', scale: 0.6, opacity: 0 }], 1150, { delay: wait, fill: 'forwards' }); }
    else move(e, [{ translate: '0 0', rotate: '0deg' }, { translate: `${(dx / d) * 34}px ${(dy / d) * 34}px`, rotate: rnd(-13, 13) + 'deg', offset: 0.3 }, { translate: `${(dx / d) * 14}px ${(dy / d) * 14}px`, rotate: rnd(-5, 5) + 'deg' }], 700, { delay: wait, fill: 'forwards' });
  }
  move(table(), [0, 22, -19, 16, -13, 10, -7, 5, -3, 0].map((x, i) => ({ translate: `${x * u}px ${(i % 2 ? -x : x) * 0.7 * u}px` })), 800);
}
function embers() { for (let i = 0; i < (W < 1000 ? 10 : 20); i++) add({ kind: 'spark', x: rnd(0, W), y: H * rnd(0.6, 1), vx: rnd(-20, 20), vy: rnd(-130, -50), r: rnd(1, 2.3), c: '#FF8A3D', life: rnd(1.2, 2.4) }); }
const lose = () => [[0, gather], [FUSE, blast], [FUSE + 0.5, () => show.say()], ...[1.2, 1.6, 2, 2.4, 2.8].map((t) => [t, embers])];

// ---------- running it
const table = () => document.querySelector('#app.v-table'), all = (q) => [...document.querySelectorAll(q)].filter((e) => e.offsetWidth);
function move(e, frames, ms, o = {}) { if (!e) return; const k = 1 / rate(); show.moves.push(e.animate(frames, { duration: ms * k, easing: 'ease-out', ...o, delay: (o.delay || 0) * k })); }
function frame(now) {
  raf = 0; const s = show; if (!s) return; const dt = Math.max(0, Math.min(0.05, (now - s.was) / 1000)) * rate(); s.was = now; s.t += dt; const t = s.t; size();
  if (!s.ended) while (s.plan.length && s.plan[0][0] <= t) s.plan.shift()[1]();
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  const dim = s.ended ? 0 : s.won ? 0.5 * out(t / 0.4) : t < FUSE ? 0.55 * out(t / FUSE) : 0.3 + 0.35 * clamp((t - FUSE) / 1.2); g.globalAlpha = dim; g.fillStyle = s.won ? '#0B1020' : '#0C0606'; g.fillRect(0, 0, W, H);
  s.bits = s.bits.filter((b) => step(b, dt)); const draw = (...k) => { for (const b of s.bits) if (k.includes(b.kind)) paint(b); };
  draw('smoke'); g.globalCompositeOperation = 'lighter'; if (s.won) rays(t); else if (t < FUSE) { const c = heart(), p = t / FUSE; stamp('#FF8A3D', c.x, c.y, (26 + 90 * p * p) * unit(), p); stamp(PALE, c.x, c.y, 46 * p * p * unit(), p); }
  for (const l of s.lights) { l.age += dt; stamp(l.c, l.x, l.y, l.r, (1 - clamp(l.age / l.life)) ** 2 * 0.6); } s.lights = s.lights.filter((l) => l.age < l.life);
  draw('fire');
  for (const r of s.rings) { r.age += dt; if (r.age < 0) continue; const p = clamp(r.age / r.life); g.globalAlpha = (1 - p) ** 1.5 * 0.8; g.strokeStyle = r.c; g.lineWidth = r.w * (1 - p * 0.7); g.beginPath(); g.arc(r.x, r.y, r.r * out(p), 0, 7); g.stroke(); } s.rings = s.rings.filter((r) => r.age < r.life);
  draw('spark'); g.globalCompositeOperation = 'source-over'; draw('chip', 'card');
  if (!s.ended || s.bits.length || s.rings.length) raf = requestAnimationFrame(frame); else stop();      // what's still falling finishes behind the end screen
}
function stop() { table()?.classList.remove('blown'); if (!show) return; clearTimeout(show.timer); show.moves.forEach((a) => a.cancel()); cancelAnimationFrame(raf); raf = 0; show = null; can.remove(); word.remove(); W = H = 0; }
function end(now) {
  const s = show; if (!s || s.ended) return; s.ended = true; clearTimeout(s.timer); word.classList.add('go'); can.style.pointerEvents = 'none'; s.moves.forEach((a) => a.cancel()); table()?.classList.remove('blown'); setTimeout(() => show === s && word.remove(), 260); if (now) s.bits = s.bits.slice(0, 60); s.done();
}
// A tap or a key skips to the end screen. The first moment doesn't count, in case you were still tapping.
const skip = (e) => { if (!show || show.ended || (e.type === 'keydown' && ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return; e.preventDefault(); e.stopPropagation(); if (show.t > 0.5) end(true); };
can.addEventListener('click', skip); addEventListener('keydown', skip, true);

export const finale = {
  get on() { return !!show && !show.ended; },
  stop,
  play({ won, word: text, tints = [], done }) {
    stop(); if (motion.off) { play(won ? 'victory' : 'defeat'); return done(); }      // with motion off, just the sound
    show = { won, done, tints: [...tints, GOLD, '#6CB8FF', '#E36AAE', '#A687DE'], t: 0, was: performance.now(), bits: [], rings: [], lights: [], moves: [], say() { word.className = won ? 'win' : 'lose'; word.textContent = text; document.body.append(word); } };
    show.plan = (won ? win() : lose()).sort((a, b) => a[0] - b[0]); show.timer = setTimeout(end, (LAST[won ? 'win' : 'lose'] * 1000) / rate());      // a clock, not frames, so it still ends in a tab nobody's looking at
    can.style.pointerEvents = ''; size(); document.body.append(can); raf = requestAnimationFrame(frame);
  },
};
