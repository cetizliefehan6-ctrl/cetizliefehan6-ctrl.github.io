// A complex Fourier transform of any power of two, in place. Tables are made once per length.
const TABLES = new Map();
function table(n) {
  let t = TABLES.get(n); if (t) return t; const h = n >> 1, c = new Float64Array(h), s = new Float64Array(h), r = new Uint32Array(n), b = Math.log2(n);
  for (let i = 0; i < h; i++) { const a = (-2 * Math.PI * i) / n; c[i] = Math.cos(a); s[i] = Math.sin(a); }
  for (let i = 0; i < n; i++) r[i] = (r[i >> 1] >> 1) | ((i & 1) << (b - 1));
  t = { c, s, r }; TABLES.set(n, t); return t;
}
export function fft(re, im, inverse = false) {
  const n = re.length, { c, s, r } = table(n);
  for (let i = 0; i < n; i++) { const j = r[i]; if (j > i) { let q = re[i]; re[i] = re[j]; re[j] = q; q = im[i]; im[i] = im[j]; im[j] = q; } }
  const g = inverse ? -1 : 1;
  for (let i = 0; i < n; i += 2) { const a = re[i], b = im[i], x = re[i + 1], y = im[i + 1]; re[i] = a + x; im[i] = b + y; re[i + 1] = a - x; im[i + 1] = b - y; }
  for (let len = 4; len <= n; len <<= 1) {
    const h = len >> 1, st = n / len;
    for (let k = 0, w = 0; k < h; k++, w += st) { const wr = c[w], wi = g * s[w]; for (let i = k; i < n; i += len) { const j = i + h, x = re[j] * wr - im[j] * wi, y = re[j] * wi + im[j] * wr; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
  }
  if (inverse) { const k = 1 / n; for (let i = 0; i < n; i++) { re[i] *= k; im[i] *= k; } }
}
