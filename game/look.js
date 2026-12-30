// The card frame, drawn once per kind of card and kept as a picture. Text and numbers go on top as real text (style.css).
// Four layouts in a 180 x 252 box: B zoomed in, S in your hand, L in your hand on a phone (cards overlap there, so the cost sits on the left), M on the table.
import { CARDS as C } from './cards.js'; import { S, T } from './sym.js';
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
// frame colour goes by the card's type: attacks, Defence Reactions, Attack Reactions, Reactions, Instants, Actions
const KIND = { a: '#BF6D2A', d: '#2C8A57', r: '#BC3A84', x: '#6B4699', i: '#2A6FBE', t: '#2A6FBE', c: '#1F7F86', g: '#1F7F86', m: '#1F7F86', b: '#1F7F86' };
const EC = { F: '#C8402F', E: '#4D8A3A', A: '#75848F', W: '#2F6DB5', V: '#3B3056', P: '#7A4BB3' };
const seed = (k) => () => (k = (k * 16807) % 2147483647) / 2147483647, f1 = (x) => +x.toFixed(1);
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
export const costs = (c) => [...(c.c === 'G' || !c.s ? ['n'] : Array.from({ length: c.s }, (_, i) => (c.e.length === 2 && c.s === 1 ? c.e : c.e[i % c.e.length]))), ...(c.r === 'X' ? ['x'] : Array(c.r).fill('r'))];

function frame(c, L) {
  const lft = L === 'L', fr = KIND[c.k], dk = mix(fr, '#050304', .72), md = mix(fr, '#0A0608', .2), br = mix(fr, '#FFFFFF', .16), pale = mix(fr, '#F3E3B8', .55), MG = 'url(#m)', B = L === 'B', M = L === 'M'; let n = 0;
  let defs = '<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#FFF6D8"/><stop offset=".28" stop-color="#C9A968"/><stop offset=".5" stop-color="#F7E7B6"/><stop offset=".74" stop-color="#8E6F3A"/><stop offset="1" stop-color="#E9D29A"/></linearGradient><linearGradient id="s"><stop stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' + [...c.e].map((e) => `<radialGradient id="${e}" cx=".38" cy=".3" r=".8"><stop stop-color="${mix(EC[e], '#ffffff', .35)}"/><stop offset=".6" stop-color="${EC[e]}"/><stop offset="1" stop-color="${mix(EC[e], '#000000', .5)}"/></radialGradient>`).join('');
  const edge = (d, fill, a = 3.2, b = 1.2) => `<path d="${d}" fill="${fill}" stroke="${dk}" stroke-width="${a}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${MG}" stroke-width="${b}" stroke-linejoin="round"/>`;
  const grad = {}, G = (f) => grad[f] ??= (defs += `<linearGradient id="b${++n}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${mix(f, '#FFF6DC', .55)}"/><stop offset=".45" stop-color="${f}"/><stop offset="1" stop-color="${mix(f, '#050304', .55)}"/></linearGradient>`, `url(#b${n})`), bev = (d, f, w = 1) => `<path d="${d}" fill="${G(f)}" stroke="${dk}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const boxY = B ? 157.5 : M ? 236 : 146, nh = B ? 19 : M ? 56 : 24, nameC = 11.2 + nh / 2, y0 = 11.2 + nh + 14, y1 = boxY - (M ? 44 : 4);
  const rod = (d, w = 2) => `<path d="${d}" fill="none" stroke="${dk}" stroke-width="${w + 1.8}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${pale}" stroke-width="${w}" stroke-linecap="round"/>`;
  // what runs up the sides, one kind per element
  const side = { F() { const r = seed(77); let o = '', y = y1, k = 0; while (y > y0 + 13) { const s = k % 2 ? 1 : -1, h = 15 + r() * 5; o += bev(`M${-2.2 * s} ${f1(y)}C${-5.5 * s} ${f1(y - h * .4)} ${2.2 * s} ${f1(y - h * .5)} ${1.2 * s} ${f1(y - h)}C${6.2 * s} ${f1(y - h * .62)} ${5.2 * s} ${f1(y - h * .2)} ${2.4 * s} ${f1(y)}Z`, k % 2 ? pale : mix(fr, '#FF9A3C', .55), .9); y -= h * .56; k++; } return o; },
    W() { let o = ''; for (let y = y1, k = 0; y > y0 + 8; y -= 9.4, k++) o += `<g transform="translate(0 ${f1(y)})">${bev('M-4.600 0C-5.500 -8 -1 -13 3.600 -11.500C6 -10.500 5.600 -6.500 3 -7C3.400 -9 1.200 -9.500 .4 -7.500C-.6 -5 1 -2 4.600 0Z', k % 2 ? pale : mix(fr, '#8CC4F4', .6), .9)}</g>`; return o; },
    V() { let d = `M0 ${y0}`, s = 1, o = ''; for (let y = y0; y < y1 - 11; y += 12, s = -s) { d += `C${4.6 * s} ${y + 3} ${4.6 * s} ${y + 9} 0 ${y + 12}`; o += `<path transform="translate(${-2.8 * s} ${y + 6})" d="M0 -3L.7 -.7L3 0L.7 .7L0 3L-.7 .7L-3 0L-.7 -.7Z" fill="#FFF6DC" stroke="${dk}" stroke-width=".5"/>`; } return rod(d) + o; },
    A() { let o = ''; for (let y = y0 + 10, k = 0; y < y1; y += 9.5, k++) { const s = k % 2 ? 1 : -1; o += `<g transform="translate(0 ${f1(y)}) scale(${s} 1)">${bev('M0 1C2 -4 6 -6 5.600 -11C1 -10 -2.600 -6 -1.600 1Z', k % 2 ? pale : mix(fr, '#D3E4EA', .6), .8)}<path d="M-.4 0C1 -4 3 -7 4.600 -9.500" stroke="${dk}" stroke-width=".6" fill="none"/></g>`; } return rod(`M0 ${y0}V${y1}`, 1) + o; },
    E() { let o = ''; for (let y = y0 + 9, k = 0; y < y1 - 1; y += 9, k++) { const s = k % 2 ? 1 : -1; o += `<g transform="translate(0 ${f1(y)}) scale(${s} 1)">${bev('M0 0C1 -4.500 4 -6.500 6.200 -5.500C6.500 -2 4 1.500 0 0Z', k % 2 ? pale : mix(fr, '#8CCB5E', .6), .8)}</g>`; } let d = `M0 ${y0}`; for (let y = y0, s = 1; y < y1 - 8; y += 9, s = -s) d += `Q${2 * s} ${y + 4.5} 0 ${y + 9}`; return rod(d, 1.6) + o; },
    P() { let o = ''; for (let y = y0; y < y1 - 13; y += 15) o += `<g transform="translate(0 ${f1(y)})">${bev('M2 0L-4.500 8.600H-.6L-2.400 16L4.600 6.400H.6L3.800 0Z', Math.round((y - y0) / 15) % 2 ? pale : mix(fr, '#F0B0FF', .6), .9)}</g>`; return o; } };
  const used = new Set(), sym = (x, y, s, k) => { used.add(k); return `<use href="#y${k}" transform="translate(${f1(x - s / 2)} ${f1(y - s / 2)}) scale(${+(s / 100).toFixed(4)})"/>`; };
  const disc = (x, y, r, e) => (e.length === 2 ? sym(x + r * .34, y + r * .34, r * 1.6, e[1]) + sym(x - r * .34, y - r * .34, r * 1.6, e[0]) : sym(x, y, r * 2.24, e));
  const l = costs(c), th = B ? 15 : M ? 32 : 19, tb = 11.2 + nh + th, cr = B ? 5.6 : M ? 12.4 : 7.4, step = B ? 13.6 : M ? 29 : 17.6, cy = f1(11.2 + nh + th / 2 + .6), cw = l.length * step + (B ? 9.5 : 11);
  const coin = (k, i) => { const x = f1((lft ? 11.6 + (cw - 5) / 2 : 168.4 - (cw - 5) / 2) + (i - (l.length - 1) / 2) * step); return k === 'r' || k === 'x' ? sym(x, cy, cr * 2.4, k) : disc(x, cy, cr, k); };
  const ph = B ? 21.4 : M ? 46 : 29, pw = B ? 45 : M ? 66 : 50, py = 236.8 - ph, mid = py + ph / 2, t = M ? 11 : 6;
  const pl = pw + (M ? 0 : 5), left = `M11 ${py}H${11 + pl - t}L${11 + pl} ${mid}L${11 + pl - t} 236.800H14.600A3.600 3.600 0 0 1 11 233.200Z`, right = `M${169.4 - pw + t} ${py}H169.400V233.200A3.600 3.600 0 0 1 165.800 236.800H${169.4 - pw + t}L${169.4 - pw} ${mid}Z`, sx = 169.4 - pw / 2 + t / 3, ss = B ? 19 : M ? 41 : 27, o1 = side[c.e[0]](), o2 = side[c.e.at(-1)](), cover = M ? 0 : boxY;
  const body = `<path fill-rule="evenodd" d="${rr(0, 0, 180, 252, 8)}${rr(6.6, 6.6, 166.8, 232, 6)}" fill="#070506"/><rect x="6.600" y="26" width="19" height="${(cover || 238) - 26}" fill="url(#s)"/><rect x="6.600" y="26" width="19" height="${(cover || 238) - 26}" fill="url(#s)" transform="translate(180 0) scale(-1 1)"/>`
    + `<path d="${rr(8.6, 8.6, 162.8, 228, 4.6)}" fill="none" stroke="${dk}" stroke-width="5.600"/><path d="${rr(8.6, 8.6, 162.8, 228, 4.6)}" fill="none" stroke="${fr}" stroke-width="4"/><path d="${rr(6.8, 6.8, 166.4, 231.6, 6)}" fill="none" stroke="${MG}" stroke-width=".8"/><path d="${rr(10.7, 10.7, 158.6, 223.8, 3)}" fill="none" stroke="${MG}" stroke-width=".7"/>`
    + (M ? `<g transform="translate(13.500 0) scale(1.500 1)">${o1}</g><g transform="translate(166.500 0) scale(-1.500 1)">${o2}</g>` : `<g transform="translate(12.600 0)">${o1}</g><g transform="translate(167.400 0) scale(-1 1)">${o2}</g>`)
    + edge(lft ? `M11.600 ${nameC}H${11.6 + cw}L${5.6 + cw} ${tb}H11.600Z` : `M${168.4 - cw} ${nameC}H168.400V${tb}H${168.4 - cw + 6}Z`, md) + edge(rr(11.6, 11.2, 156.8, nh, 3.2), mix('#F1ECDF', fr, .035)) + l.map(coin).join('')
    + (M ? '' : disc(21, nameC, B ? 14 : 15, c.e))
    + (M ? '' : edge(rr(11.6, boxY, 156.8, 234.7 - boxY, 3.6), '#FFFAECd9') + [12, 168].map((x) => bev(`M${x - 5} ${boxY}L${x} ${boxY - 5}L${x + 5} ${boxY}L${x} ${boxY + 5}Z`, br, 1.4)).join(''))
    + (c.a !== undefined ? edge(left, '#F1ECDF') : '') + edge(right, '#F1ECDF') + sym(sx, mid, ss * 1.16, 's') + (c.a !== undefined ? sym(B ? 26.5 : M ? 44 : 27, mid, ss * (M ? 1.3 : 1.42), 'a') : '') + (M ? disc(c.a !== undefined ? 90 : 34, 222, 13, c.e) : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 252" width="360" height="504" preserveAspectRatio="none"><defs>${defs}${[...used].map((k) => `<image id="y${k}" width="100" height="100" href="${(B ? S : T)[k]}"/>`).join('')}</defs>${body}</svg>`;
}
const seen = new Map(), url = (t) => `url("data:image/svg+xml,${t.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
let sheet = null;
// the class that puts the right frame on a card
export function frameOf(n) {
  const c = C[n], key = 'k' + [KIND[c.k].slice(1), c.e, costs(c).join('-') || 'z', c.a !== undefined ? 'a' : ''].join('_');
  if (!seen.has(key)) { seen.set(key, 1); sheet ??= document.head.appendChild(document.createElement('style')).sheet; sheet.insertRule(`.${key}{${['B', 'S', 'L', 'M'].map((L) => `--f${L}:${url(frame(c, L))}`).join(';')}}`); }
  return key;
}
