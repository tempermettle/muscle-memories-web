/**
 * Draws the picture on every card: flat shapes, the element's colours, one
 * scene per card. Run it after adding or renaming a card.
 *
 *   node scripts/card-art.mjs
 *
 * Writes src/cards/art/<card id>.svg. The picture is 240 x 100. Small cards
 * crop it to the middle, so what matters sits between x 65 and x 175.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../src/cards/', import.meta.url);
const { cards } = JSON.parse(readFileSync(new URL('mm.json', root), 'utf8'));

// Colours: one, a darker and a lighter one for each element.
const K = '#1d1b16', W = '#f4f1ea', Y = '#e6a94e';
const TONE = {
  Fire: ['#c8402f', '#8c2a1e', '#e8856f'], Earth: ['#4d8a3a', '#2f5c22', '#98c07f'], Air: ['#2f6db5', '#1f4c80', '#a9cbe8'],
  Water: ['#7d8792', '#525c67', '#c3ccd4'], Void: ['#1f1f1f', '#3a352b', '#77705f'], Plasma: ['#7a4bb3', '#50307a', '#c0a4e2'],
};
const [F, Fd, Fl] = TONE.Fire, [, , El] = TONE.Earth, [A, , Al] = TONE.Air, [S, Sd, Sl] = TONE.Water, [V, Vd, Vl] = TONE.Void, [P, Pd, Pl] = TONE.Plasma;

// Plain shapes.
const f1 = (n) => +n.toFixed(1);
const path = (d, c) => `<path d="${d}" fill="${c}"/>`;
const line = (d, c, w = 4, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const ring = (x, y, r, c, w = 3, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"${more}/>`;
const oval = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const box = (x, y, w, h, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ''} fill="${c}"/>`;
const at = (x, y, inside, turn = 0, size = 1, flip = 1) => `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''}${size !== 1 || flip !== 1 ? ` scale(${f1(size * flip * 100) / 100} ${size})` : ''}">${inside}</g>`;
const faint = (inside, o = 0.4) => `<g opacity="${o}">${inside}</g>`;
const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const star = (x, y, r, c, n = 8, deep = 0.5, turn = 0) =>
  path(`M${many(n * 2, (i) => { const a = (Math.PI * i) / n + turn, q = i % 2 ? r * deep : r; return `${i ? 'L' : ''}${f1(x + q * Math.cos(a))} ${f1(y + q * Math.sin(a))}`; })}Z`, c);
const rays = (x, y, c, n = 9, o = 0.35) =>
  faint(many(n, (i) => { const a = (2 * Math.PI * i) / n + 0.2, b = a + Math.PI / n; return path(`M${x} ${y}L${f1(x + 260 * Math.cos(a))} ${f1(y + 260 * Math.sin(a))}L${f1(x + 260 * Math.cos(b))} ${f1(y + 260 * Math.sin(b))}Z`, c); }), o);
const floor = (c, y = 84) => box(0, y, 240, 100 - y, c);
const slant = (c, a = 150, b = 90) => path(`M${a} 0H240V100H${b}Z`, c);
const speed = (c, ys, o = 0.6) => faint(ys.map(([x, y, l]) => line(`M${x} ${y}h${l}`, c, 2.5)).join(''), o);
const sea = (y, c, tall = 5, long = 30) => path(`M-10 ${y}${many(Math.ceil(260 / long), () => `q${long / 4} ${-tall * 2} ${long / 2} 0t${long / 2} 0`)}V100H-10Z`, c);

// Things.
const sweep = (x, y, r, turn, c = W, fat = 0.45) => at(x, y, path(`M${-r} 0A${r} ${r} 0 0 1 ${r} 0A${f1(r * (1 + fat))} ${f1(r * (1 + fat))} 0 0 0 ${-r} 0Z`, c), turn);
const sword = (x, y, turn, long = 60, c = W, grip = K, w = 3) => at(x, y, path(`M0 ${-w}H${long - 9}L${long} ${w}H0Z`, c) + box(-3, -w - 3.5, 4, w * 2 + 7, Y, 1) + box(-16, -2.2, 13, 4.4, grip, 2), turn);
const flame = (x, y, s, c = Y, inner = W) => at(x, y, path('M0 0C-13 0-14-12-7-20C-6-15-3-15-3-15C-5-24 0-30 6-34C5-26 14-21 13-11C12-4 7 0 0 0Z', c) + (inner ? path('M0 0C-6 0-7-6-3-11C-2-8 0-8 0-8C0-13 2-15 4-17C4-12 8-10 7-5C6-2 3 0 0 0Z', inner) : ''), 0, s);
const bolt = (x, y, s, c = Y, turn = 0) => at(x, y, path('M4-22L-12 4H-1L-6 22L12-5H1L8-22Z', c), turn, s);
const gust = (x, y, s, c = W, flip = 1, w = 4) => at(x, y, line('M-34 0H8a8 8 0 1 0-8-8M-24 9H20a7 7 0 1 1-7 7M-30-10H-14', c, w), 0, s, flip);
const card = (x, y, s, turn = 0, c = W, mark = K, sign = '') => at(x, y, `<rect x="-11" y="-15.5" width="22" height="31" rx="2.5" fill="${c}" stroke="${K}" stroke-width="1.6"/>` + (sign || dot(0, 0, 4.5, mark)), turn, s);
const bomb = (x, y, r, c = K, lit = Y) => dot(x, y, r, c) + at(x + r * 0.62, y - r * 0.78, box(-r * 0.28, -r * 0.2, r * 0.56, r * 0.42, c), 38) + line(`M${f1(x + r * 0.72)} ${f1(y - r * 0.92)}q${f1(r * 0.35)} ${f1(-r * 0.6)} ${f1(r * 0.8)} ${f1(-r * 0.4)}`, W, 2.4) + (lit ? star(f1(x + r * 1.6), f1(y - r * 1.35), r * 0.45, lit, 6, 0.45) : '') + line(`M${f1(x - r * 0.62)} ${f1(y - r * 0.1)}a${f1(r * 0.62)} ${f1(r * 0.62)} 0 0 1 ${f1(r * 0.4)} ${f1(-r * 0.48)}`, W, 2.4);
const orb = (x, y, r, c = P, light = Pl) => dot(x, y, r, c) + ring(x, y, r, light, r * 0.16) + dot(f1(x - r * 0.3), f1(y - r * 0.32), f1(r * 0.22), W);
const magnet = (x, y, s, turn = 0, c = F) => at(x, y, `<path d="M-13 18V-2a13 13 0 0 1 26 0V18" fill="none" stroke="${c}" stroke-width="10"/>` + box(-18, 12, 10, 8, W) + box(8, 12, 10, 8, W), turn, s);
const hook = (x, y, s, turn = 0, c = W) => at(x, y, ring(0, -22, 5, c, 4) + line('M0-17V8a12 12 0 0 1-24 0', c, 6) + path('M-31 12L-24-4L-15 9Z', c), turn, s);
const rope = (d, c = Y) => line(d, c, 4) + line(d, K, 1.2, ' stroke-dasharray="2 5"');
const shield = (x, y, s, c = W, edge = K, sign = '') => at(x, y, `<path d="M0-30L26-22V2C26 18 12 27 0 33C-12 27-26 18-26 2V-22Z" fill="${c}" stroke="${edge}" stroke-width="4" stroke-linejoin="round"/>${sign}`, 0, s);
const anvil = (x, y, s, c = K) => at(x, y, path('M-34-18H30V-8C18-8 12-2 12 4L20 14V20H-16V14L-8 4C-8-4-22-4-34-18Z', c), 0, s);
const feather = (x, y, s, turn = 0, c = W, rib = A) => at(x, y, path('M0 30C-14 14-12-14 2-34C14-14 14 14 0 30Z', c) + line('M0 38V-22M0 12L-7 4M0 2L-7-6M0 12L8 4M0 2L8-6', rib, 2), turn, s);
const spool = (x, y, s, c = Pl) => at(x, y, box(-14, -20, 28, 5, W, 2) + box(-14, 15, 28, 5, W, 2) + many(5, (i) => line(`M-9 ${-11 + i * 5.5}H9`, c, 4)), 0, s);
const chest = (x, y, s, c = Vd, trim = W) => at(x, y, line('M-9-17v-7h18v7', trim, 4) + `<rect x="-30" y="-17" width="60" height="38" rx="4" fill="${c}" stroke="${trim}" stroke-width="3"/>` + line('M-30-1H30', trim, 2.5) + box(-5, -5, 10, 9, Y, 1.5), 0, s);
const hand = (x, y, s, turn = 0, c = W) => at(x, y, box(-15, -8, 30, 30, c, 9) + many(4, (i) => box(-15 + i * 7.7, [-28, -34, -33, -26][i], 6.8, 34, c, 3.4)) + at(14, 10, box(-3, -20, 7.5, 24, c, 3.7), 42), turn, s);
const fist = (x, y, s, turn = 0, c = W, mark = K) => at(x, y, box(-34, -9, 24, 20, c, 4) + box(-17, -16, 34, 33, c, 9) + line('M4-8H14M4 0H14M4 8H14M-10-3q8-4 11 3t-7 8', mark, 2.2), turn, s);
const eyes = (x, y, gap = 7, c = K, r = 1.9) => dot(x - gap / 2, y, r, c) + dot(x + gap / 2, y, r, c);

// Breads. Brie's minions have faces.
const crust = '#c98a3c', deep = '#8f5a20', cream = '#f0cf96';
const loaf = (x, y, s, face = true) => at(x, y, path('M-26 16V2C-34-4-30-18-14-18H14C30-18 34-4 26 2V16Z', crust) + line('M-12-12l6 8M0-13l6 8M12-12l6 8', cream, 3) + (face ? eyes(0, 5, 12) : ''), 0, s);
const bun = (x, y, s, face = true, top = '') => at(x, y, path('M-22 14C-28-8-14-18 0-18S28-8 22 14Q0 20-22 14Z', crust) + top + (face ? eyes(0, 6) : ''), 0, s);
const cross = line('M-19-1Q0-9 19-1M0-17V13', W, 5);
const twist = (x, y, s, face = true) => at(x, y, many(4, (i) => at(-21 + i * 14, 0, oval(0, 0, 9, 14, i % 2 ? deep : crust) + line('M-3-8Q2 0-3 8', cream, 2.2), 24)) + (face ? eyes(-7, 0, 6) : ''), 0, s);
const wheat = (x, y, s, turn = 0, c = Y) => at(x, y, line('M0 34V-14', c, 3) + many(4, (i) => at(-6, 4 - i * 10, oval(0, 0, 3.6, 7, c), -32) + at(6, 4 - i * 10, oval(0, 0, 3.6, 7, c), 32)) + oval(0, -34, 3.6, 7, c), turn, s);
const pin = (x, y, s, turn = 0) => at(x, y, box(-30, -8, 60, 16, crust, 5) + box(-44, -3.5, 14, 7, deep, 3.5) + box(30, -3.5, 14, 7, deep, 3.5) + line('M-22-3H14', cream, 2.4), turn, s);
const bowl = (x, y, s, c = W) => at(x, y, path('M-32-8H32C32 12 18 22 0 22S-32 12-32-8Z', c) + line('M-22 2q3 9 12 13', Sl, 3), 0, s);

/** A fighter from joints: head, neck, hips, then two joints for each arm and leg. Feet stand on y 0. */
const POSE = {
  stand: '0,-66 0,-56 0,-32 -8,-46 -7,-34 8,-46 7,-34 -5,-16 -7,0 5,-16 7,0',
  lunge: '6,-58 3,-49 -6,-28 14,-44 28,-46 -8,-40 -18,-36 -22,-16 -34,0 14,-22 16,0',
  raise: '0,-58 -1,-48 -4,-26 9,-58 5,-73 -10,-58 1,-74 -16,-14 -22,0 8,-14 10,0',
  kick: '-14,-60 -10,-51 -2,-32 -20,-42 -12,-34 0,-44 8,-52 -4,-16 -6,0 16,-42 38,-54',
  low: '-10,-40 -8,-31 -2,-16 -16,-20 -20,-4 2,-22 12,-18 -14,-6 -2,0 18,-8 40,-2',
  leap: '4,-74 1,-65 -5,-46 12,-68 20,-78 -10,-62 -18,-72 -18,-38 -26,-50 6,-34 -4,-24',
  dive: '16,-38 10,-45 -6,-60 20,-32 28,-18 12,-34 18,-20 -18,-68 -30,-72 -16,-74 -26,-84',
  punch: '4,-60 1,-51 -4,-30 14,-50 31,-52 -8,-42 0,-38 -16,-16 -24,0 8,-16 10,0',
  throw: '-2,-60 -3,-51 -4,-30 -16,-56 -15,-72 10,-46 20,-52 -14,-16 -20,0 8,-16 12,0',
  carry: '0,-52 0,-43 0,-24 -13,-50 -12,-67 13,-50 12,-67 -10,-14 -12,0 10,-14 12,0',
  guard: '0,-58 0,-49 -4,-28 10,-42 12,-56 8,-36 15,-46 -12,-14 -16,0 8,-14 8,0',
  lean: '-22,-54 -15,-47 -2,-28 -20,-36 -30,-28 -6,-38 4,-42 -2,-14 -10,0 12,-16 16,0',
  run: '12,-60 8,-51 -2,-30 18,-42 27,-50 -4,-42 -14,-44 -16,-22 -32,-18 12,-20 8,-2',
  flat: '-28,0 -18,0 8,0 -16,10 -23,18 -10,10 -6,19 20,6 33,2 22,-4 35,-10',
  sit: '-2,-40 -2,-31 -2,-10 -12,-20 -4,-14 9,-20 4,-14 -18,-4 2,0 14,-4 -4,0',
};
const man = (pose, x, y, c = K, s = 1, flip = 1, turn = 0) => {
  const [h, n, p, a1, a2, b1, b2, l1, l2, r1, r2] = POSE[pose].split(' ').map((q) => q.replace(',', ' '));
  const [hx, hy] = h.split(' ');
  return at(x, y, line(`M${n}L${a1}L${a2}M${n}L${b1}L${b2}`, c, 6) + line(`M${p}L${l1}L${l2}M${p}L${r1}L${r2}`, c, 7.5) + line(`M${n}L${p}`, c, 12) + dot(hx, hy, 7, c), turn, s, flip);
};

/** One scene per card: background, then what happens in front of it. */
const ART = {
  // Drew Blood
  'spark-strike': () => rays(150, 46, Fl) + floor(Fd) + man('punch', 104, 86) + star(148, 34, 24, Y, 9, 0.45) + star(148, 34, 12, W, 7, 0.5),
  'fade-strike': () => dot(152, 40, 34, Vd) + faint(man('lunge', 76, 86, W), 0.18) + faint(man('lunge', 92, 86, W), 0.4) + man('lunge', 110, 86, W) + sweep(150, 46, 26, 80, Vl),
  'rushing-fang': () => slant(Fd, 190, 130) + speed(W, [[14, 30, 40], [4, 48, 52], [20, 66, 36]]) + man('run', 100, 88) + sword(126, 39, -8, 62),
  'phantom-clone': () => dot(120, 46, 40, Vd) + faint(man('guard', 78, 88, W), 0.25) + faint(man('guard', 162, 88, W, 1, -1), 0.25) + man('stand', 120, 88, W) + eyes(120, 21, 6, F, 1.6),
  'vaulting-kick': () => box(134, 48, 14, 52, Vl) + box(151, 48, 14, 52, Vl) + box(168, 48, 14, 52, Vl) + faint(line('M58 92Q84 20 128 24', W, 3, ' stroke-dasharray="3 8"'), 0.7) + man('kick', 122, 74, W, 0.95, 1, -8),
  'ashen-edge': () => floor(Vd, 78) + sword(74, 74, -32, 108, Sl) + many(9, (i) => dot(96 + i * 11, 20 + ((i * 29) % 44), 1.6 + (i % 3), i % 2 ? Vd : W)) + flame(168, 80, 0.9),
  'umbral-rend': () => path('M120 2L152 34L134 50L172 100H68L106 50L88 34Z', Vl) + path('M120 10L142 34L124 50L156 100H84L116 50L98 34Z', '#000') + eyes(120, 33, 12, F, 3) + many(3, (i) => path(`M${84 + i * 18} 100L${134 + i * 18} 46L${92 + i * 18} 100Z`, W)),
  'scorch-cut': () => sweep(120, 74, 62, -18, Y, 0.6) + sweep(122, 78, 54, -18, W, 0.3) + sword(74, 84, -30, 74) + flame(164, 56, 0.8) + flame(182, 74, 0.6),
  'long-slash': () => box(0, 44, 240, 14, Fd) + path('M10 54L230 40L236 46L10 60Z', W) + man('lunge', 78, 92) + dot(196, 26, 13, Y),
  'heavy-slash': () => rays(120, 86, Fd, 8, 0.6) + floor(Fd, 86) + man('raise', 104, 88) + sword(110, 14, 18, 84, W, K, 7),
  'crimson-cleave': () => dot(120, 44, 36, W) + path('M0 100L0 82L240 8V24Z', Fd) + path('M6 92L214 14L234 10L222 28L10 96Z', K) + man('raise', 84, 94, K, 0.9) + path('M168 62q7 11 0 17q-8-5 0-17ZM184 48q5 8 0 13q-6-4 0-13Z', F),
  'low-slash': () => floor(Vd, 82) + sweep(140, 84, 46, 8, W, 0.2) + man('low', 100, 86, W) + sword(112, 68, 12, 56, Sl, W),
  'flash-step': () => faint(man('run', 62, 88, K), 0.2) + faint(man('run', 88, 88, K), 0.4) + line('M30 90L74 74L66 84L132 58', Y, 4) + man('run', 128, 88, W) + star(166, 28, 12, Y, 6, 0.4),
  'frenzied-slash': () => slant(Fd, 130, 70) + many(5, (i) => at(120, 50, path('M-62 0Q0-9 62 0Q0 5-62 0Z', i === 2 ? Y : W), [-62, -28, 6, 38, 72][i])) + star(120, 50, 15, K, 9, 0.45),
  'lingering-cut': () => faint(sweep(108, 62, 54, -24, W, 0.18), 0.25) + faint(sweep(120, 62, 54, -24, W, 0.2), 0.5) + sweep(132, 62, 54, -24, W, 0.24) + man('lunge', 84, 90, Vl, 0.8),
  hunger: () => path('M58 50Q120-14 182 50Q120 114 58 50Z', Vl) + path('M68 50L80 34L88 48L100 25L110 44L120 20L130 44L140 25L152 48L160 34L172 50L160 66L152 52L140 75L130 56L120 80L110 56L100 75L88 52L80 66Z', '#000') + card(120, 51, 0.85, -10, W, F),
  'fade-out': () => man('stand', 112, 90, W) + path('M117 0H240V100H113Z', V) + many(34, (i) => { const x = (i * 37) % 60, q = 7 - x / 11; return box(110 + x, 14 + ((i * 53) % 74), f1(q), f1(q), W); }),
  'nightfall-guard': () => dot(156, 30, 19, W) + dot(164, 25, 17, V) + many(7, (i) => dot(34 + i * 29, 10 + ((i * 31) % 30), 1.3, W)) + floor(Vd, 82) + man('guard', 108, 86, W) + sword(125, 60, -70, 56, Sl, F),
  'hollow-guard': () => shield(120, 48, 1.3, V, W) + shield(120, 48, 0.85, '#000', Vl) + ring(120, 48, 10, W, 2.5, ' stroke-dasharray="4 4"'),
  'clotting-guard': () => shield(120, 48, 1.25, Fd, K) + path('M120 20C120 20 100 44 100 58a20 20 0 0 0 40 0C140 44 120 20 120 20Z', W) + path('M120 34C120 34 109 49 109 58a11 11 0 0 0 22 0C131 49 120 34 120 34Z', F),

  // Anne Kerr
  'gust-strike': () => gust(76, 34, 1.1, Al) + gust(70, 74, 0.9, Al) + fist(140, 50, 1.5) + gust(196, 40, 0.8, W),
  'ripple-strike': () => floor(Sd, 72) + many(4, (i) => `<ellipse cx="146" cy="76" rx="${14 + i * 17}" ry="${3.5 + i * 4.5}" fill="none" stroke="${W}" stroke-width="2.5" opacity="${1 - i * 0.2}"/>`) + man('punch', 112, 78, K, 0.95) + dot(156, 56, 3, W) + dot(164, 48, 2, W),
  'current-palm': () => sea(66, Sd, 6, 40) + sea(80, Sl, 5, 34) + hand(120, 52, 1.25, 0, W) + line('M106 60q7-9 14 0t14 0', Sd, 3),
  'sleeve-blade': () => path('M36 24H104L128 38V66L104 80H36Z', Al) + path('M104 24L128 38V66L104 80Z', W) + fist(142, 52, 0.95, 0, W) + sword(146, 70, 4, 56, W, K),
  'ankle-cutter': () => floor(Sd, 84) + line('M150 0V62Q150 78 166 80H184', K, 15) + sweep(136, 86, 34, -10, W, 0.3) + sword(74, 86, -7, 66) + hook(92, 26, 0.55, 0, Sl),
  'long-sweep': () => floor(Sd, 82) + sweep(128, 92, 66, 0, Sl, 0.25) + man('low', 104, 86, K, 1.15) + speed(W, [[160, 72, 30], [168, 64, 20]]),
  'door-kick': () => box(0, 0, 118, 100, TONE.Air[1]) + path('M122 6L172 18V98L122 92Z', Y) + path('M130 18L162 26V50L130 45ZM130 56L162 60V84L130 80Z', deep) + star(128, 42, 16, W, 8, 0.45) + man('kick', 88, 90, W),
  'full-draw': () => dot(120, 50, 40, Al) + line('M150 8Q184 50 150 92', K, 6) + line('M150 8L88 50L150 92', W, 2.2) + line('M84 50H184', K, 3.6) + path('M182 43L200 50L182 57Z', K) + path('M84 50L74 42H88L96 50L88 58H74Z', F),
  'iron-fan': () => at(120, 90, many(7, (i) => at(0, 0, path('M0 0L-10-70Q0-78 10-70Z', i % 2 ? Sl : W), -66 + i * 22)) + dot(0, 0, 6, K)) + sea(92, TONE.Air[1], 4, 26),
  'tether-hook': () => rope('M0 22Q60 6 98 34T150 28') + hook(150, 58, 1.35, -14, W) + sea(90, Sd, 4, 30),
  'claw-hook': () => rays(120, 50, Sd, 7) + many(3, (i) => at(92 + i * 26, 46, path('M-6-40H6C10-10 4 22-14 46C-10 20-8-10-6-40Z', W) + box(-8, -48, 16, 12, K, 2))),
  'tatami-flip': () => floor('#b7b57c', 78) + at(136, 78, path('M0 0L18-66L62-50L44 14Z', '#b7b57c') + line('M0 0L18-66L62-50L44 14ZM9-33L53-18', TONE.Earth[1], 4)) + man('low', 104, 82, W, 0.95) + speed(W, [[96, 20, 30], [104, 30, 20]]),
  'thorn-catch': () => line('M24 88C70 20 170 96 218 14', TONE.Earth[1], 7) + many(6, (i) => at(48 + i * 29, [66, 52, 52, 55, 52, 34][i], path('M-5 4L2-14L7 4Z', TONE.Earth[1]), i % 2 ? 170 : -10)) + hand(120, 54, 1.05, 0, W) + sword(76, 34, 14, 82, Sl),
  'tatami-screen': () => box(76, 8, 88, 84, '#b7b57c') + line('M76 8H164V92H76ZM120 8V92', TONE.Earth[1], 5) + many(8, (i) => line(`M82 ${17 + i * 10}H114M126 ${17 + i * 10}H158`, '#9c9a62', 1.6)) + star(186, 40, 10, W, 6, 0.4) + star(54, 62, 8, W, 6, 0.4),
  sidestep: () => faint(man('stand', 142, 90, W), 0.3) + man('lean', 114, 90, W) + sword(238, 44, 180, 92, Sl) + line('M150 94Q132 86 116 94', Al, 3),
  'hidden-blade': () => box(74, 6, 92, 88, TONE.Air[1], 4) + line('M120 6V94', K, 3) + sword(104, 54, -4, 88, W) + eyes(98, 30, 10, Y, 2),
  'point-blank': () => rays(156, 50, Sd, 10, 0.6) + ring(156, 50, 32, W, 4) + ring(156, 50, 18, W, 4) + dot(156, 50, 6, F) + fist(104, 50, 1.2, 0, K, W),
  'pull-taut': () => line('M0 50H240', Y, 5) + line('M0 50H240', K, 1.4, ' stroke-dasharray="3 6"') + fist(88, 50, 0.95, 0, W) + at(152, 50, fist(0, 0, 0.95, 0, W), 0, 1, -1) + star(120, 50, 13, W, 8, 0.4),
  'slip-wind': () => gust(70, 26, 1, Al) + gust(178, 76, 0.9, Al, -1) + man('lean', 122, 90, W) + card(168, 32, 0.8, 18),
  'wash-out': () => sea(28, Sl, 12, 80) + sea(46, S, 10, 64) + sea(62, Sd, 9, 52) + card(96, 52, 0.85, -28) + card(150, 60, 0.85, 34) + sea(82, Sl, 5, 34),

  // Art Tillery
  'cherry-bomb': () => rays(120, 50, Fl) + line('M100 56Q108 14 142 12Q142 34 146 54', TONE.Earth[1], 4) + path('M142 12q22-8 32 6q-18 10-32-6Z', TONE.Earth[0]) + dot(98, 66, 21, Fd) + dot(146, 66, 21, K) + line('M85 62a14 14 0 0 1 8-9M133 62a14 14 0 0 1 8-9', W, 3) + star(180, 24, 9, Y, 6, 0.4),
  'powder-keg': () => floor(Fd, 82) + path('M88 18H152Q164 52 152 88H88Q76 52 88 18Z', deep) + line('M84 32H156M84 74H156', K, 6) + line('M108 20Q100 52 108 86M132 20Q140 52 132 86', K, 1.6) + bomb(120, 54, 11, K, null) + line('M120 18Q124 4 140 8', W, 3) + star(146, 9, 9, Y, 7, 0.4),
  firecracker: () => many(3, (i) => at(92 + i * 28, 56, box(-9, -24, 18, 48, i % 2 ? W : Fd, 3) + line('M-9-10H9M-9 12H9', i % 2 ? F : Y, 3) + line('M0-24Q2-34 10-36', W, 2.4) + star(12, -37, 7, Y, 6, 0.4), -14 + i * 14)),
  'cluster-bomb': () => rays(120, 50, Fd, 8, 0.5) + bomb(120, 50, 20) + bomb(82, 70, 10) + bomb(160, 74, 10) + bomb(76, 30, 9) + bomb(168, 34, 9),
  pinwheel: () => line('M120 50V100', K, 5) + at(120, 46, many(4, (i) => at(0, 0, path('M0 0L0-38L24-24Z', i % 2 ? W : Y), i * 90)) + dot(0, 0, 6, F), 12) + ring(120, 46, 43, Al, 2.5, ' stroke-dasharray="26 42"'),
  flashbang: () => star(120, 48, 110, Al, 14, 0.4) + star(120, 48, 62, W, 12, 0.45) + box(109, 26, 22, 46, K, 4) + box(113, 18, 14, 10, K) + line('M109 38H131M109 60H131', Al, 3) + line('M127 20Q140 20 138 34', K, 3),
  thunderclap: () => at(94, 52, hand(0, 0, 1.05, 18, W), 0) + at(146, 52, hand(0, 0, 1.05, 18, W), 0, 1, -1) + bolt(120, 28, 1.1) + line('M58 24L46 14M182 24L194 14M52 50H36M188 50H204', Y, 4),
  'smoke-bomb': () => many(9, (i) => dot(46 + i * 19, 72 - ((i * 13) % 26), 18 + (i % 3) * 4, i % 2 ? Al : Sl)) + bomb(120, 60, 19) + dot(88, 82, 14, W) + dot(152, 84, 14, W),
  'sticky-bomb': () => box(0, 0, 240, 12, El) + path('M70 10Q78 40 90 12Q98 58 112 14Q120 40 130 12Q142 64 152 14Q160 36 170 10Z', El) + bomb(120, 58, 22) + path('M98 52Q104 34 122 36Q142 38 142 54Q136 50 132 60Q126 50 120 64Q112 50 106 58Q102 50 98 52Z', El) + eyes(120, 70, 13, W, 2.6),
  'flare-strike': () => dot(120, 100, 66, Y) + dot(120, 100, 46, W) + floor(Fd, 90) + man('leap', 118, 92, K, 0.95) + flame(146, 26, 0.7),
  'squall-strike': () => faint(many(9, (i) => line(`M${20 + i * 26} ${4 + ((i * 17) % 30)}l-10 26`, W, 2.5)), 0.6) + gust(74, 70, 1.1, Al) + man('punch', 122, 90, K) + star(162, 38, 14, W, 8, 0.4),
  'cinder-toss': () => floor(Fd) + man('throw', 94, 86) + faint(line('M84 14Q128-8 164 34', W, 3, ' stroke-dasharray="2 8"'), 0.9) + star(168, 42, 15, Y, 7, 0.55) + star(168, 42, 7, W, 6, 0.5) + dot(140, 16, 3, Y) + dot(152, 22, 2.4, Y),
  downdraft: () => many(4, (i) => line(`M${84 + i * 24} ${6 + (i % 2) * 8}V${54 + (i % 2) * 8}`, i % 2 ? W : Al, 6) + path(`M${75 + i * 24} ${52 + (i % 2) * 8}h18l-9 14Z`, i % 2 ? W : Al)) + floor(TONE.Air[1], 84) + man('low', 118, 90, K, 0.6),
  'blast-radius': () => [58, 44, 30].map((r, i) => ring(120, 54, r, [Fl, Y, W][i], 7)).join('') + star(120, 54, 20, K, 10, 0.6) + star(120, 54, 10, Y, 8, 0.5),
  'storm-front': () => path('M0 0H240V34Q214 56 190 40Q166 62 140 44Q112 64 88 44Q62 60 40 40Q16 54 0 36Z', K) + bolt(96, 66, 1.2) + bolt(150, 70, 1, W, 8) + faint(many(8, (i) => line(`M${18 + i * 29} 62l-8 24`, Al, 2.5)), 0.8),
  'wind-up': () => slant(TONE.Air[1]) + man('throw', 122, 94, W, 0.85) + bomb(107, 26, 12) + line('M80 66Q62 36 82 16', Al, 4) + path('M74 14L94 6L90 26Z', Al),
  'pilot-light': () => box(84, 74, 72, 14, K, 3) + many(4, (i) => box(92 + i * 16, 68, 8, 8, Vd)) + flame(120, 70, 1.5, '#6aa7e0', W) + ring(120, 46, 40, Fl, 2),
  resupply: () => floor(Fd, 86) + `<rect x="76" y="46" width="88" height="42" rx="3" fill="${deep}"/>` + line('M76 60H164M98 46V88M142 46V88', K, 3) + bomb(98, 36, 13) + bomb(136, 34, 14) + box(108, 64, 24, 14, W, 2) + line('M120 66v10M115 71h10', F, 3),
  'fan-the-flames': () => at(84, 74, many(5, (i) => at(0, 0, path('M0 0L-8-46Q0-52 8-46Z', i % 2 ? Al : W), -40 + i * 24)) + dot(0, 0, 5, K), -8) + gust(118, 28, 0.7, Al) + flame(158, 90, 2, F, Y),
  backdraft: () => box(86, 8, 68, 84, K) + box(94, 16, 52, 76, Y) + flame(120, 92, 2, F, W) + path('M94 16L62 4V98L94 92Z', Fd) + dot(70, 54, 3, Y),
  updraft: () => many(3, (i) => line(`M${90 + i * 30} 96Q${76 + i * 30} 66 ${92 + i * 30} 46T${90 + i * 30} 12`, i === 1 ? W : Al, 5) + path(`M${81 + i * 30} 16L${92 + i * 30} 0L${100 + i * 30} 17Z`, i === 1 ? W : Al)) + bomb(120, 58, 14),

  // Arielle Salt
  'gale-strike': () => gust(80, 30, 1.25, Al) + gust(66, 72, 1, Al) + man('lunge', 118, 90, W) + feather(162, 44, 0.75, 78) + feather(158, 60, 0.6, 96),
  swoop: () => dot(184, 22, 12, Y) + line('M44 12Q92 100 178 62', Al, 5) + at(124, 58, path('M-46-6Q-18 14 4 10Q22-2 44-34Q46-4 28 14L40 20L26 24Q6 34-14 20Q-36 12-46-6Z', W) + path('M-4 12Q-26-10-24-40Q6-30 18 4Z', Al) + dot(29, 18, 1.8, K)),
  flyby: () => faint(path('M0 70H240V100H0Z', Al), 0.7) + many(5, (i) => box(18 + i * 46, 62 + (i % 2) * 10, 24, 40, TONE.Air[1])) + speed(W, [[20, 26, 44], [30, 40, 30]]) + man('leap', 122, 90, W, 0.95, 1, 28) + card(172, 70, 0.6, 20),
  'whirl-cut': () => [44, 32, 20].map((r, i) => sweep(120, 50, r, i * 70 - 20, i === 1 ? Al : W, 0.35) + sweep(120, 50, r, i * 70 + 160, i === 1 ? W : Al, 0.35)).join('') + man('stand', 120, 78, K, 0.8),
  freefall: () => many(6, (i) => line(`M${72 + i * 20} ${2 + ((i * 11) % 14)}v${16 + (i % 3) * 8}`, Al, 3)) + path('M0 92L40 80L70 90L110 78L150 90L190 80L240 92V100H0Z', TONE.Air[1]) + man('dive', 118, 98, W, 1.05),
  'spiral-rend': () => line('M120 50a6 6 0 0 1 12 0a14 14 0 0 1-28 0a23 23 0 0 1 46 0a32 32 0 0 1-64 0a42 42 0 0 1 84 0', W, 5) + feather(160, 30, 0.8, 40, Al, A) + feather(80, 72, 0.8, 220, Al, A),
  thermal: () => dot(120, 98, 34, Y) + many(3, (i) => line(`M${84 + i * 36} 78q-10-12 0-24t0-24`, W, 4)) + path('M94 30Q108 18 120 32Q132 18 146 30Q132 30 120 42Q108 30 94 30Z', K),
  'lift-off': () => dot(120, 96, 26, Al) + dot(88, 98, 18, Al) + dot(152, 98, 18, Al) + man('leap', 118, 84, W, 0.95) + line('M86 66V44M154 66V40', W, 4) + path('M79 46L86 32L93 46ZM147 42L154 28L161 42Z', W),
  tailspin: () => line('M58 8Q140 6 142 34Q142 56 106 54Q86 52 90 70Q96 92 170 90', Al, 4, ' stroke-dasharray="9 8"') + man('flat', 128, 40, W, 0.95, 1, 48) + feather(82, 28, 0.6, -40),
  'iron-strike': () => anvil(120, 78, 1.2) + at(118, 36, box(-22, -12, 44, 22, Sl, 3) + box(-3, -40, 7, 34, deep), 0) + star(120, 54, 20, Y, 9, 0.35),
  'hilt-bash': () => at(118, 50, box(-60, -6, 62, 12, deep, 4) + many(4, (i) => line(`M${-52 + i * 13}-6l6 12`, Y, 2)) + box(-6, -18, 10, 36, Y, 3) + box(4, -7, 80, 14, W), 180) + star(188, 50, 20, W, 8, 0.45),
  'twin-edge': () => sword(82, 88, -48, 98) + at(240, 0, sword(82, 88, -48, 98), 0, 1, -1) + star(120, 45, 11, Y, 8, 0.4),
  plunge: () => floor(TONE.Earth[1], 80) + sword(120, 14, 90, 72, W, K, 5) + star(120, 84, 20, Y, 9, 0.35) + line('M84 80L66 64M156 80L174 64M92 74L84 56M148 74L156 56', El, 4),
  'full-weight': () => floor(TONE.Earth[1], 84) + man('low', 120, 88, K, 0.7) + at(120, 28, box(-46, -24, 92, 40, K, 4) + line('M-18-24a18 16 0 0 1 36 0', K, 7) + line('M-24-4H24M-14 6H14', El, 4)) + line('M66 58v10M174 58v10M56 50v8M184 50v8', W, 4),
  whetstone: () => at(120, 74, box(-56, -10, 112, 22, S, 3) + box(-56, -10, 112, 7, Sl, 3), 0) + sword(74, 62, -12, 100) + many(5, (i) => line(`M${120 + i * 7} ${56 - i}l${6 + i * 3} ${-12 - i * 4}`, Y, 2.6)),
  'dead-weight': () => ring(120, 12, 11, K, 6) + ring(120, 26, 8, K, 5) + path('M94 38H146L164 92H76Z', K) + line('M104 58l10 10M114 58l-10 10M128 58l10 10M138 58l-10 10', El, 4),
  'scabbard-draw': () => at(112, 58, box(-70, -8, 76, 16, K, 7) + box(-46, -10, 8, 20, Y, 2) + box(4, -10, 6, 20, Y, 2), -14) + sword(196, 36, 166, 72, W, K) + star(132, 52, 11, W, 6, 0.35) + card(84, 24, 0.55, -16) + card(100, 20, 0.55, 6),
  'ground-brace': () => path('M0 100V76L58 62L88 78L120 66L156 80L190 64L240 78V100Z', TONE.Earth[1]) + man('guard', 114, 78, K) + line('M134 14Q152 42 134 74', W, 5) + line('M146 20Q160 42 146 68', El, 4),
  'anvil-guard': () => rays(120, 50, TONE.Earth[1], 8, 0.55) + shield(120, 48, 1.35, Sl, K) + anvil(121, 48, 0.72),

  // Brie Auche
  'mother-dough': () => bowl(120, 70, 1.3) + path('M82 58Q80 26 104 28Q112 10 130 22Q160 18 158 58Z', cream) + eyes(120, 46, 13, K, 2.6) + line('M114 54q6 5 12 0', K, 2.4) + dot(98, 38, 3, W) + dot(144, 34, 4, W),
  'crown-loaf': () => rays(120, 56, Fl) + loaf(120, 68, 1.4) + path('M92 40L88 14L104 26L120 8L136 26L152 14L148 40Z', Y) + dot(120, 30, 4, Fd) + dot(104, 33, 2.6, Fd) + dot(136, 33, 2.6, Fd),
  'hot-cross-bun': () => bun(120, 62, 1.7, false, cross) + eyes(120, 72, 26, K, 3) + line('M96 24q-6-8 0-14M120 20q-6-8 0-14M144 24q-6-8 0-14', W, 3.4),
  'twist-roll': () => floor(Fd, 80) + twist(120, 56, 1.65) + star(182, 26, 8, Y, 5, 0.4) + star(56, 34, 6, Y, 5, 0.4),
  'rye-roll': () => floor(TONE.Earth[1], 82) + at(120, 58, oval(0, 0, 44, 25, deep) + line('M-24-10l8 14M-6-14l8 14M12-13l8 14', cream, 4) + eyes(0, 12, 14, W, 2.6)) + path('M176 26c-8-10-20 0-10 10l10 10l10-10c10-10-2-20-10-10Z', F),
  'hearth-strike': () => box(66, 6, 108, 88, S) + path('M80 94V50a40 38 0 0 1 80 0V94Z', K) + flame(120, 94, 2.3, Y, null) + fist(122, 62, 1.05, -90, W),
  'grain-strike': () => many(7, (i) => wheat(24 + i * 32, 74, 0.8, -8 + (i % 3) * 8, i % 2 ? Y : cream)) + sweep(120, 74, 60, -14, W, 0.16) + man('lunge', 104, 94, K, 0.85),
  knead: () => floor(cream, 80) + path('M78 82Q80 54 104 58Q120 48 136 58Q160 54 162 82Z', W) + at(98, 50, hand(0, 0, 0.95, 168, crust)) + at(142, 50, hand(0, 0, 0.95, 168, crust), 0, 1, -1),
  'rolling-pin': () => path('M40 78Q120 62 200 78V92H40Z', cream) + pin(120, 48, 1.45, -14) + line('M56 24Q84 4 112 10', El, 4) + path('M110 2l14 8l-14 8Z', El),
  'twice-baked': () => faint(loaf(98, 44, 1.05, false), 0.5) + loaf(134, 62, 1.3) + line('M80 80a48 34 0 0 1-12-40', W, 4) + path('M60 44L68 28L77 44Z', W) + flame(190, 92, 1, Y),
  'bakers-dozen': () => many(13, (i) => bun([84, 108, 132, 156, 72, 96, 120, 144, 168, 84, 108, 132, 156][i], [24, 24, 24, 24, 50, 50, 50, 50, 50, 76, 76, 76, 76][i], 0.52, false, line('M-10-6l6 8M4-8l6 8', cream, 3.5))),
  'bench-rest': () => box(56, 66, 128, 9, deep, 2) + box(70, 75, 9, 25, deep) + box(161, 75, 9, 25, deep) + bun(120, 48, 1.15, false) + line('M110 54h7M124 54h7', K, 2.4) + `<text x="150" y="32" font-family="Georgia,serif" font-style="italic" font-size="22" fill="${W}">z</text><text x="166" y="20" font-family="Georgia,serif" font-style="italic" font-size="15" fill="${W}">z</text>`,
  preheat: () => box(66, 6, 108, 90, K, 6) + box(78, 34, 84, 52, Fd, 4) + `<rect x="78" y="34" width="84" height="52" rx="4" fill="none" stroke="${Y}" stroke-width="3"/>` + flame(104, 84, 0.85) + flame(136, 84, 0.85) + many(3, (i) => dot(92 + i * 20, 19, 5.5, i === 2 ? Y : W)) + line('M152 15v8', W, 3),
  'batch-prep': () => box(56, 28, 128, 60, S, 5) + box(62, 34, 116, 48, Sl, 3) + many(3, (i) => bun(86 + i * 34, 60, 0.62, false, cross)),
  yeast: () => path('M86 26H154L160 92H80Z', W) + box(82, 14, 76, 14, K, 4) + path('M84 60H156L160 92H80Z', cream) + many(7, (i) => dot(94 + i * 9, 78 - ((i * 13) % 30), 2.5 + (i % 3) * 1.4, W)) + box(102, 34, 36, 16, F, 2),
  sift: () => `<path d="M84 20H156L148 44H92Z" fill="${Sl}" stroke="${K}" stroke-width="3"/>` + line('M156 24H196', K, 6) + line('M100 27v12M112 27v12M124 27v12M136 27v12M94 33H146', Sd, 1.4) + many(24, (i) => dot(97 + (i % 6) * 9 + (Math.floor(i / 6) % 2) * 4, 53 + Math.floor(i / 6) * 7, 1.7, W)) + path('M78 96Q120 64 162 96Z', W),
  'oven-mitt': () => at(120, 52, path('M-22 38V0C-24-30-4-40 8-38C24-36 28-20 26-2V38Z', W) + path('M-20 14C-44 6-44-20-28-20C-20-18-20-8-16-4Z', W) + box(-25, 28, 54, 12, Y, 3) + path('M3-20c-8-10-20 0-10 10l10 10l10-10c10-10-2-20-10-10Z', F), 0, 1.1),
  'hard-crust': () => at(120, 50, loaf(0, 0, 1.75, false)) + eyes(116, 62, 16, K, 3) + line('M108 53l5 3M124 53l-5 3', K, 2.6) + sword(230, 20, 158, 52, Sl) + star(172, 38, 11, W, 7, 0.4),

  // Paul Ariety
  'shock-strike': () => rays(150, 48, Pd, 9, 0.7) + fist(122, 52, 1.6, 0, W) + bolt(174, 38, 1.1, Y, 24) + bolt(176, 70, 0.8, Y, 80) + bolt(78, 24, 0.7, Y, -20),
  'static-cling': () => hand(120, 56, 1.15, 0, W) + many(7, (i) => bolt(120 + 56 * Math.cos((Math.PI * i) / 6 + Math.PI) | 0, 62 + 50 * Math.sin((Math.PI * i) / 6 + Math.PI) | 0, 0.42, Y, i * 30 - 90)),
  'polar-palm': () => path('M120 0H240V100H120Z', S) + hand(120, 54, 1.4, 0, W) + line('M113 70V54L126 70V54', F, 3.6) + line('M62 30a50 50 0 0 0 0 44M178 30a50 50 0 0 1 0 44', W, 3.5),
  'breaker-lariat': () => floor(Pd, 86) + man('punch', 96, 88, W, 1.05) + man('lean', 164, 88, K, 1) + star(140, 34, 13, Y, 8, 0.45) + line('M58 24Q78 6 104 12', Pl, 4),
  'coil-slam': () => floor(Pd, 86) + many(5, (i) => `<ellipse cx="120" cy="${20 + i * 14}" rx="38" ry="9" fill="none" stroke="${Pl}" stroke-width="5"/>`) + man('dive', 120, 98, K, 0.95) + star(142, 86, 13, Y, 8, 0.4),
  'magnetar-drop': () => dot(120, 36, 56, Pd) + many(3, (i) => `<ellipse cx="120" cy="36" rx="${36 + i * 18}" ry="${12 + i * 7}" fill="none" stroke="${Pl}" stroke-width="2"/>`) + man('carry', 120, 98, W, 1) + man('flat', 118, 22, K, 1.05),
  'surge-breaker': () => bolt(98, 46, 2.1) + shield(148, 52, 0.95, W, K, line('M-12 0H12M0-12V12', P, 5)) + star(122, 46, 10, W, 8, 0.4),
  'faraday-guard': () => path('M76 92V46a44 40 0 0 1 88 0V92Z', Pd) + line('M76 92V46a44 40 0 0 1 88 0V92ZM98 92V14M120 92V6M142 92V14M76 46H164M76 68H164', W, 3.2) + man('guard', 118, 90, Pl, 0.85) + bolt(188, 28, 0.9) + bolt(52, 34, 0.8, Y, 14),
  'charge-field': () => many(4, (i) => ring(120, 56, 14 + i * 14, i % 2 ? Pl : Pd, 4)) + magnet(120, 56, 1.25, 180) + bolt(98, 22, 0.55) + bolt(142, 22, 0.55),
  'charge-cycle': () => ring(120, 50, 36, Pl, 7, ' stroke-dasharray="88 25"') + path('M150 14L168 24L150 36Z', Pl) + path('M90 64L72 74L90 87Z', Pl) + box(106, 30, 28, 44, W, 4) + box(113, 23, 14, 8, W, 2) + bolt(120, 52, 0.75, P),
  'rip-current': () => sea(24, Sl, 7, 60) + sea(42, S, 7, 52) + path('M96 100Q104 60 140 38L130 28L170 26L164 60L154 50Q132 70 130 100Z', W) + man('run', 94, 80, K, 0.75) + sea(84, Sd, 5, 40),
  'riptide-hold': () => sea(72, Sd, 6, 44) + fist(92, 48, 1.15, 14, W) + at(152, 52, fist(0, 0, 1.15, 14, K, W), 0, 1, -1) + line('M66 82Q120 100 176 80', Sl, 4),
  breakwater: () => path('M134 100V36L150 26L166 38L184 28L240 40V100Z', K) + path('M0 34Q70 4 112 26Q138 42 122 60Q116 44 96 48Q124 70 134 100H0Z', W) + path('M0 52Q60 28 94 48Q116 70 122 100H0Z', Sd) + dot(140, 22, 4, W) + dot(152, 12, 3, W) + dot(128, 10, 2.6, W),
  'whirlpool-throw': () => many(5, (i) => `<ellipse cx="120" cy="72" rx="${14 + i * 18}" ry="${4 + i * 6}" fill="none" stroke="${i % 2 ? W : Sl}" stroke-width="4" stroke-dasharray="${40 + i * 22} 16"/>`) + man('flat', 124, 30, K, 1.1, 1, -24) + line('M86 46Q76 26 92 12', W, 3.5),
  'deluge-drop': () => faint(many(12, (i) => line(`M${10 + i * 20} ${2 + ((i * 17) % 20)}v${24 + (i % 3) * 12}`, W, 3)), 0.55) + sea(82, Sd, 6, 40) + man('carry', 120, 94, K, 1) + man('flat', 118, 18, W, 1),
  'low-tide': () => dot(120, 30, 16, W) + sea(52, Sd, 3, 40) + path('M0 72Q70 56 120 70T240 68V100H0Z', '#d9c9a0') + path('M108 84l6-10l6 10l11 0l-9 7l4 10l-12-6l-11 6l4-10l-9-7Z', F) + oval(164, 84, 8, 4.5, W),
  tidewall: () => path('M70 100V22Q70 6 88 8Q98 10 96 22Q114-2 134 10Q144 18 136 28Q158 16 170 34V100Z', Sd) + path('M82 100V34Q92 24 104 36Q120 18 136 38Q150 30 158 46V100Z', Sl) + man('guard', 118, 96, K, 0.78),
  'drag-under': () => sea(34, Sd, 5, 44) + sea(46, K, 4, 38) + hand(120, 30, 0.72, 0, W) + hook(148, 78, 0.8, 30, Sl) + rope('M144 62Q138 44 124 48'),
  'slack-water': () => dot(120, 40, 20, W) + box(0, 50, 240, 50, Sd) + faint(line('M98 60H142M104 68H136M110 76H130', W, 3), 0.85) + path('M150 52h34l-7 9h-20Z', K) + line('M166 52V30l12 16h-12', K, 2.4),

  // Cass Cade
  'null-bolt': () => orb(132, 50, 24, '#000', W) + line('M116 66L148 34', W, 5) + speed(Vl, [[30, 38, 62], [16, 50, 76], [34, 62, 58]], 1),
  'ion-probe': () => ['0', '60', '120'].map((a) => at(120, 50, `<ellipse rx="54" ry="17" fill="none" stroke="${Pl}" stroke-width="3"/>`, +a)).join('') + orb(120, 50, 15, W, Pd) + dot(172, 44, 5, Y) + dot(94, 6, 4, Y) + dot(98, 92, 4, Y),
  'gravity-well': () => many(5, (i) => `<ellipse cx="120" cy="${30 + i * 13}" rx="${84 - i * 18}" ry="${20 - i * 4}" fill="none" stroke="${i % 2 ? Vl : W}" stroke-width="2.6"/>`) + orb(120, 24, 13) + dot(178, 26, 4, W) + dot(64, 34, 3, W),
  'charged-orb': () => rays(120, 50, Pd, 8, 0.7) + orb(120, 50, 27, Pd, W) + bolt(120, 51, 1.1) + bolt(70, 34, 0.6, W, 30) + bolt(172, 66, 0.6, W, 30),
  'tesla-barrage': () => floor(Pd, 88) + [78, 120, 162].map((x, i) => box(x - 4, 44, 8, 46, K) + many(3, (j) => line(`M${x - 8} ${58 + j * 9}h16`, Y, 3.4)) + orb(x, 34, i === 1 ? 14 : 11, W, Pl)).join('') + line('M89 32l8-6l4 9l7-5M134 30l7-5l4 9l8-5M78 22l-8-14M162 22l10-14M120 18l4-14', Y, 3),
  singularity: () => at(120, 50, `<ellipse rx="86" ry="20" fill="none" stroke="${P}" stroke-width="8"/><ellipse rx="66" ry="14" fill="none" stroke="${Y}" stroke-width="4"/>`, -16) + dot(120, 50, 27, W) + dot(120, 50, 24, '#000') + at(120, 50, line('M-62 11Q0 34 64 9', Y, 4), -16),
  'dark-current': () => many(4, (i) => line(`M0 ${22 + i * 18}q30-16 60 0t60 0t60 0t60 0`, i % 2 ? P : Vl, 5)) + man('lunge', 114, 92, W) + bolt(156, 42, 0.9, Pl, 60),
  autoload: () => box(56, 56, 128, 26, K, 13) + many(4, (i) => dot(74 + i * 31, 69, 7, S)) + many(3, (i) => card(84 + i * 36, 34, 0.95, 0, W, P)) + path('M186 26l16 9l-16 9Z', W),
  'cold-storage': () => box(78, 6, 84, 90, Sl, 6) + line('M78 40H162', Sd, 4) + line('M88 18v12M88 52v18', K, 5) + at(126, 68, line('M0-17V17M-15-8L15 8M-15 8L15-8', W, 4)) + card(124, 23, 0.6, 90, W, P),
  'heavy-payload': () => chest(120, 58, 1.4, Vd, W) + line('M62 90l-12 6M178 90l12 6M60 80H44M180 80H196', Vl, 4) ,
  'queue-up': () => many(4, (i) => orb(60 + i * 40, 46, 12 + i * 1.5, i === 3 ? Pd : P, i === 3 ? Y : Pl)) + line('M36 74H196', W, 3) + path('M194 66l14 8l-14 8Z', W),
  capacitor: () => line('M20 50H102M138 50H220', W, 6) + box(98, 14, 11, 72, W, 2) + box(131, 14, 11, 72, W, 2) + bolt(120, 50, 0.85) + line('M82 24v12M76 30h12M152 30h12', Y, 3.4),
  'static-field': () => many(5, (i) => line(`M${44 + i * 38} 2l-10 22l14 6l-12 24l14 6l-10 38`, i % 2 ? Y : Pl, 3.6)) + man('stand', 120, 92, K, 1.05),
  bookmark: () => path('M52 82V22Q88 10 120 26Q152 10 188 22V82Q152 72 120 88Q88 72 52 82Z', W) + line('M120 26V88', Sd, 3) + line('M66 36Q86 30 106 38M66 50Q86 44 106 52M66 64Q86 58 106 66', Sl, 3) + path('M142 18H160V62L151 53L142 62Z', F),
  afterimage: () => faint(man('guard', 78, 90, W), 0.2) + faint(man('guard', 98, 90, W), 0.45) + man('guard', 120, 90, W) + sweep(150, 46, 26, 84, P, 0.3),
  feedback: () => line('M60 50a34 34 0 1 1 34 34H168', Pl, 6) + path('M164 72L186 84L164 96Z', Pl) + star(94, 50, 16, Y, 8, 0.45) + line('M136 50q6-22 12 0t12 0t12 0', W, 4),
  'short-circuit': () => line('M0 32H90V50H104M240 68H150V50H138', W, 6) + star(121, 50, 26, Y, 9, 0.4) + star(121, 50, 12, W, 7, 0.5) + dot(90, 32, 5, K) + dot(150, 68, 5, K) + line('M96 14l-6-10M146 88l8 10', Y, 3.4),
};

const missing = cards.filter((c) => !ART[c.id]).map((c) => c.id);
const extra = Object.keys(ART).filter((id) => !cards.some((c) => c.id === id));
if (missing.length || extra.length) throw new Error(`No picture for: ${missing}. No card for: ${extra}.`);
mkdirSync(new URL('art/', root), { recursive: true });
for (const c of cards) {
  writeFileSync(new URL(`art/${c.id}.svg`, root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100"><rect width="240" height="100" fill="${TONE[c.element][0]}"/>${ART[c.id]()}</svg>\n`);
}
console.log(`${cards.length} pictures`);
