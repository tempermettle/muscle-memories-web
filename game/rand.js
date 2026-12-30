// Hashing and shuffling. Everything here gives the same answer in every browser.
const K = [], H0 = [];
{ let n = 2; const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
  while (K.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) p = false; if (p) { if (H0.length < 8) H0.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); } n++; } }

export function sha256(text) {
  const src = new TextEncoder().encode(text), len = src.length, size = ((len + 8) >> 6) + 1 << 6;
  const b = new Uint8Array(size); b.set(src); b[len] = 128;
  const v = new DataView(b.buffer); v.setUint32(size - 4, len * 8); v.setUint32(size - 8, Math.floor(len / 536870912));
  const h = H0.slice(), w = new Int32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < size; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], c = w[i - 2];
      w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0;
    }
    let [a, b2, c, d, e, f, g, x] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (x + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
      x = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
    }
    [a, b2, c, d, e, f, g, x].forEach((n, i) => { h[i] = (h[i] + n) | 0; });
  }
  return h.map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

// A stream of numbers from a seed. Each one is a fresh hash, so seeing some doesn't give away the rest.
export function stream(seed) {
  let n = 0;
  return (max) => parseInt(sha256(seed + ':' + n++).slice(0, 12), 16) % max;
}
export function shuffle(list, next) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = next(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
}
