// Small sounds, made on the spot: no files. The browser only allows them after the first tap.
let ctx = null, on = true;
export const setSound = (v) => { on = v; };
globalThis.addEventListener?.('pointerdown', () => { if (!on) return; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no sound here */ } });
// a note: pitch, when it starts, how long, how loud, what shape, and where the pitch slides to
function note(f, at = 0, len = 0.15, vol = 0.12, type = 'triangle', to = f) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
}
const SOUNDS = {
  card: () => note(320, 0, 0.09, 0.09, 'triangle', 180),
  pick: () => note(660, 0, 0.04, 0.035, 'square'),
  attack: () => { note(140, 0, 0.25, 0.12, 'sawtooth', 70); },
  hit: () => { note(150, 0, 0.16, 0.24, 'triangle', 48); note(90, 0.02, 0.2, 0.12, 'sawtooth', 40); },
  block: () => { note(520, 0, 0.08, 0.08, 'square', 380); note(260, 0.02, 0.14, 0.08, 'triangle', 200); },
  link: () => { note(392, 0, 0.12, 0.08); note(587, 0.08, 0.18, 0.08); },
  super: () => [196, 294, 440].forEach((f, i) => note(f, i * 0.08, 0.3, 0.09, 'sawtooth', f * 1.3)),
  counter: () => [440, 330, 220].forEach((f, i) => note(f, i * 0.07, 0.14, 0.08, 'square')),
  boom: () => { note(110, 0, 0.5, 0.26, 'sawtooth', 32); },
  leave: () => [330, 294, 247].forEach((f, i) => note(f, i * 0.12, 0.18, 0.06, 'sine')),
  turn: () => { note(262, 0, 0.3, 0.06, 'sine'); note(392, 0.12, 0.35, 0.05, 'sine'); },
  victory: () => [392, 494, 587, 784].forEach((f, i) => note(f, i * 0.14, 0.4, 0.13)),
  defeat: () => [294, 262, 220, 165].forEach((f, i) => note(f, i * 0.2, 0.45, 0.12)),
};
export const play = (n, ms = 0) => { if (on && ctx?.state === 'running' && SOUNDS[n]) setTimeout(SOUNDS[n], ms); };
