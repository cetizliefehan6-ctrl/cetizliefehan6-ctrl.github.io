// Turns the recorded loops of an engine into the sound of one car with one exhaust. The recording stays what it is; only its tone is moved, by exactly the share
// by which the calculated pipe work (parts.js) of this car and these parts differs from what was recorded.
import { fft } from './fft.js';
import { respond, cleanEx, gainOf } from './parts.js';
import { TAKES, TAKE, FAMILY, LEN, EDGE, RATE, SHOTS } from './takes.js';
import { ENGINES } from './engines.js';

const G0 = 5, GN = 180, GS = 0.05, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; // a grid of a twentieth of an octave from 32 Hz up
// Level of an exhaust over the grid in dB, each point an average over a third of an octave, higher up over most of one: narrow gaps there would sound like a comb.
function level(E, ex) {
  const n = 1500, df = 8, H = respond(E, ex, n, df), cum = new Float64Array(n + 2), o = new Float64Array(GN); for (let i = 1; i <= n; i++) cum[i + 1] = cum[i] + H[2 * i] ** 2 + H[2 * i + 1] ** 2;
  for (let g = 0; g < GN; g++) { const f = 2 ** (G0 + g * GS), r = 1.12 + 0.24 * soft(500, 1600, f), a = clamp(Math.floor(f / r / df), 1, n - 1), b = clamp(Math.ceil((f * r) / df), a, n); o[g] = 10 * Math.log10((cum[b + 1] - cum[a]) / (b - a + 1) + 1e-12); } return o;
}
const kept = new Map(), stock = (k) => { let v = kept.get(k); if (!v) kept.set(k, (v = level(ENGINES[k], null))); return v; };
// How this car differs from the others that share its recording, and what the fitted parts do to it.
export function tone(key, ex) {
  const E = ENGINES[key], own = stock(key), fam = FAMILY(key), mean = new Float64Array(GN), now = level(E, ex), o = new Float64Array(GN); for (const k of fam) { const v = stock(k); for (let g = 0; g < GN; g++) mean[g] += v[g] / fam.length; }
  for (let g = 0; g < GN; g++) o[g] = clamp((own[g] - mean[g]) * 0.7, -9, 9) + clamp(now[g] - own[g], -24, 18); let m = 0, w = 0; for (let g = 20; g < 130; g++) { m += o[g]; w++; } m /= w; for (let g = 0; g < GN; g++) o[g] -= m; return o;
}
const curve = (T, n, df) => { const o = new Float64Array(n + 1); for (let i = 1; i <= n; i++) { const x = clamp((Math.log2(i * df) - G0) / GS, 0, GN - 1.001), j = Math.floor(x), f = x - j; o[i] = 10 ** ((T[j] + (T[j + 1] - T[j]) * f) / 20); } return o; };
// Equally loud for the ear and for a small speaker: `heard` is the share of the power above the deep bass.
const norm = (a, heard) => { let e = 0; for (let i = 0; i < a.length; i++) e += a[i] * a[i]; const r = Math.sqrt(e / a.length) || 1, k = Math.min(0.185 / (r * Math.sqrt(heard)), 0.3 / r); for (let i = 0; i < a.length; i++) { const v = a[i] * k, q = Math.abs(v); a[i] = q < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((q - 0.7) / 0.28)); } return a; };

/** `raw` is the whole decoded file, `bangs` the decoded shots. Yields between the heavy steps; returns the same as synth.js. */
export function* dressUp(key, ex, { idle, red, raw, bangs, only = 0 }) {
  const E = ENGINES[key], x = cleanEx(ex), T = tone(key, x), all = TAKES[TAKE[key]], cyl = E.seq.length, V = Math.max(...E.seq) > 0, N = LEN, n = N >> 1, df = RATE / N, H = curve(T, n, df), step = N + 2 * EDGE; yield 0.05;
  // Loops outside of what this engine ever does are left out.
  let rows = all.map((r, i) => [i, ...r]); if (only) { rows.sort((a, b) => Math.abs(Math.log(a[1] / only)) - Math.abs(Math.log(b[1] / only))); rows = rows.slice(0, 1); } else rows = rows.filter((r, i) => (i === rows.length - 1 || rows[i + 1][1] > idle * 1.02) && (!i || rows[i - 1][1] < red * 0.98));
  // Even pipes and a crossing of the banks bring the firing notes forward, uneven pipes make every other pulse weaker: that is the burble.
  const pure = (x.hd === 1 ? 3 : 0) + (V ? [0, -0.6, 1.4, 3.2][x.mid] : 0), rumble = x.hd === 2 && cyl > 1 ? 0.3 : 0, out = [], re = new Float64Array(N), im = new Float64Array(N);
  for (const [i, r, ro, c, co] of rows) {
    const a = 2 * i * step + EDGE, b = a + step; for (let k = 0; k < N; k++) { re[k] = raw[a + k] || 0; im[k] = raw[b + k] || 0; }
    if (rumble) for (const [z, cc] of [[re, c], [im, co]]) for (let k = 0; k < N; k++) { const p = ((k * cc * cyl) / N) % 4, w = Math.cos(Math.PI * p) * 0.75 + Math.cos((Math.PI * p) / 2 + 0.6) * 0.5; z[k] *= 1 + rumble * w; }
    fft(re, im); re[0] = im[0] = 0; const F = c * cyl;
    for (let k = 1; k < N; k++) { const j = k <= n ? k : N - k; let g = H[j]; if (pure) { const q = j / F, d = (q - Math.round(q)) / 0.13, w = q < 0.5 ? 0 : Math.exp(-d * d); g *= 10 ** ((pure * (1.2 * w - 0.8)) / 20); } re[k] *= g; im[k] *= g; }
    let s1 = 0, s2 = 0, h1 = 0, h2 = 0; for (let k = 1; k < n; k++) { const j = N - k, f = k * df, w = (f * f) / (f * f + 26000), p = (re[k] + re[j]) ** 2 + (im[k] - im[j]) ** 2, q = (im[k] + im[j]) ** 2 + (re[j] - re[k]) ** 2; s1 += p; s2 += q; h1 += p * w; h2 += q * w; }
    // Deep idles would be silent on a phone: what lies above the bass comes up a little.
    const u = clamp((r - idle) / (red - idle), 0, 1), up = clamp(Math.sqrt((0.16 - 0.06 * u) / ((h1 + h2) / (s1 + s2))), 1, 2.6) - 1; if (up > 0.02) { for (let k = 1; k < N; k++) { const f = (k <= n ? k : N - k) * df, g = 1 + (up * f * f) / (f * f + 40000); re[k] *= g; im[k] *= g; } h1 *= (1 + up) ** 2 * 0.9; h2 *= (1 + up) ** 2 * 0.9; h1 = Math.min(h1, s1); h2 = Math.min(h2, s2); }
    yield 0.1; fft(re, im, true);
    out.push({ r, ro, on: norm(Float32Array.from(re), h1 / s1), off: norm(Float32Array.from(im), h2 / s2), gx: 0.42 + 0.68 * u ** 0.75, gf: 0.86 - 0.42 * soft(0, 0.3, u) }); yield 0.1 + (0.85 * out.length) / rows.length;
  }
  const pops = [], P = 16384, Hp = curve(T, P >> 1, RATE / P);
  if (bangs && !only) for (let q = 0; q < SHOTS.n; q += 2) {
    const A = new Float64Array(P), B = new Float64Array(P), S = SHOTS.len, at = (m) => m * (S + EDGE) + EDGE; for (let k = 0; k < S; k++) { A[k] = bangs[at(q) + k] || 0; B[k] = bangs[at(q + 1) + k] || 0; }
    fft(A, B); for (let k = 0; k < P; k++) { const g = Hp[k <= P >> 1 ? k : P - k]; A[k] *= g; B[k] *= g; } fft(A, B, true);
    for (const z of [A, B]) { let pk = 0; for (const v of z) pk = Math.max(pk, Math.abs(v)); let s = 0; while (s < S && Math.abs(z[s]) < pk * 0.04) s++; s = Math.max(0, s - 20); let e = S - 1; while (e > s && Math.abs(z[e]) < pk * 0.004) e--; const o = new Float32Array(Math.max(64, e - s)); for (let k = 0; k < o.length; k++) o[k] = (z[s + k] / pk) * 0.95 * Math.min(1, (o.length - k) / 200); pops.push(o); } yield 0.97;
  }
  return { sr: RATE, layers: out, pops, db: gainOf(E, x), real: true };
}
