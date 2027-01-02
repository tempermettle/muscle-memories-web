// Small sounds, made on the spot: no files. The browser only allows them after the first tap.
let ctx = null, on = true;
export const setSound = (v) => { on = v; if (!v) hum.stop(); };
globalThis.addEventListener?.('pointerdown', () => { if (!on) return; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no sound here */ } });
// a note: pitch, when it starts, how long, how loud, what shape, and where the pitch slides to
function note(f, at = 0, len = 0.15, vol = 0.12, type = 'triangle', to = f) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
}
// a rush of air, for fireworks and explosions: where its tone starts and ends, and how long it takes to swell
function rush(at, len, vol, from, to, rise = 0.01) {
  const t = ctx.currentTime + at, n = Math.ceil(ctx.sampleRate * len), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; low.type = 'lowpass'; low.frequency.setValueAtTime(from, t); low.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(low).connect(g).connect(ctx.destination); s.start(t);
}
const SOUNDS = {
  card: () => note(320, 0, 0.09, 0.09, 'triangle', 180),
  pick: () => note(660, 0, 0.04, 0.035, 'square'),
  brush: () => note(1245, 0, 0.16, 0.022, 'sine', 1319),
  settle: () => { note(740, 0, 0.22, 0.05, 'sine'); note(1109, 0.06, 0.34, 0.035, 'sine'); },
  unaim: () => note(330, 0, 0.24, 0.035, 'sine', 196),
  attack: () => { note(140, 0, 0.25, 0.12, 'sawtooth', 70); },
  hit: () => { note(150, 0, 0.16, 0.24, 'triangle', 48); note(90, 0.02, 0.2, 0.12, 'sawtooth', 40); },
  block: () => { note(520, 0, 0.08, 0.08, 'square', 380); note(260, 0.02, 0.14, 0.08, 'triangle', 200); },
  link: () => { note(392, 0, 0.12, 0.08); note(587, 0.08, 0.18, 0.08); },
  super: () => [196, 294, 440].forEach((f, i) => note(f, i * 0.08, 0.3, 0.09, 'sawtooth', f * 1.3)),
  counter: () => [440, 330, 220].forEach((f, i) => note(f, i * 0.07, 0.14, 0.08, 'square')),
  boom: () => { note(110, 0, 0.5, 0.26, 'sawtooth', 32); },
  leave: () => [330, 294, 247].forEach((f, i) => note(f, i * 0.12, 0.18, 0.06, 'sine')),
  turn: () => { note(262, 0, 0.3, 0.06, 'sine'); note(392, 0.12, 0.35, 0.05, 'sine'); },
  victory: () => { [392, 494, 587, 784].forEach((f, i) => note(f, i * 0.13, 0.4, 0.12)); [392, 494, 587, 784].forEach((f) => note(f, 0.62, 1.5, 0.05)); [1568, 1976, 2349, 3136].forEach((f, i) => note(f, 0.7 + i * 0.09, 0.5, 0.018, 'sine')); },
  pop: () => { rush(0, 0.32, 0.09, 2600, 300); note(190, 0, 0.16, 0.07, 'sine', 70); },                      // a firework
  fuse: () => { rush(0, 0.62, 0.1, 200, 3200, 0.58); note(70, 0, 0.62, 0.07, 'sawtooth', 320); },           // the breath before the bang
  defeat: () => { rush(0, 1.9, 0.5, 5200, 60); rush(0.1, 0.7, 0.2, 900, 90); note(120, 0, 1.3, 0.4, 'sine', 28); [220, 175, 147].forEach((f, i) => note(f, 0.75 + i * 0.24, 0.6, 0.07)); },
};
export const play = (n, ms = 0) => { if (on && ctx?.state === 'running' && SOUNDS[n]) setTimeout(SOUNDS[n], ms); };

// The hum under the magic line (aim.js). It starts when you pick a card and lasts until you choose one or change your mind.
// Four soft voices a hair out of tune, so they beat against each other, and a breath of noise that rises when the line moves fast.
let h = null;
const glide = (p, v, s) => p.setTargetAtTime(v, ctx.currentTime, s);
export const hum = {
  get on() { return !!h; },
  start() {
    if (h || !on || ctx?.state !== 'running' || document.hidden) return; const t = ctx.currentTime, out = ctx.createGain(), trem = ctx.createGain(), low = ctx.createBiquadFilter(), stop = [];
    out.gain.setValueAtTime(0, t); out.gain.setTargetAtTime(1, t, 0.16); low.type = 'lowpass'; low.frequency.value = 1100; low.Q.value = 0.8; low.connect(trem).connect(out).connect(ctx.destination);
    const osc = (f, v, type = 'sine', to = low) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(to); o.start(t); stop.push(o); return g; };
    osc(185, 0.05); osc(186.1, 0.035, 'triangle'); osc(277.5, 0.03); osc(369.3, 0.016, 'triangle');
    const high = osc(554.9, 0), top = osc(740.7, 0);                                          // these two come in when you're on something you can choose
    osc(0.37, 260, 'sine', low.frequency); osc(4.6, 0.13, 'sine', trem.gain);      // a slow swell, and a flutter
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(), band = ctx.createBiquadFilter(), air = ctx.createGain(); n.buffer = buf; n.loop = true; band.type = 'bandpass'; band.frequency.value = 2100; band.Q.value = 5; air.gain.value = 0.012; n.connect(band).connect(air).connect(out); n.start(t); stop.push(n); osc(0.23, 700, 'sine', band.frequency);
    h = { out, low, high, top, air, stop, quiet: false };
  },
  set(speed, near) { if (!h) return; glide(h.air.gain, 0.012 + 0.05 * speed, 0.08); glide(h.low.frequency, 1100 + 900 * speed + 700 * near, 0.1); glide(h.high.gain, 0.022 * near, 0.07); glide(h.top.gain, 0.012 * near, 0.07); },
  hush(v) { if (h && h.quiet !== v) { h.quiet = v; glide(h.out.gain, v ? 0 : 1, 0.1); } },       // a window is open over the table
  stop() { if (!h) return; const x = h; h = null; x.out.gain.cancelScheduledValues(ctx.currentTime); glide(x.out.gain, 0, 0.09); for (const o of x.stop) o.stop(ctx.currentTime + 0.7); setTimeout(() => x.out.disconnect(), 900); },
};
