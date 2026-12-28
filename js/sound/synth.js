// Builds the sound of one engine with one exhaust: a set of loops, each recorded at a fixed engine speed, on the throttle and off it.
// Every cylinder sends its real pulse at its real moment: the burst when the exhaust valve opens, then the push of the piston. The pulses run through the header
// pipes, steepen on the way like all loud sound does, pick up the noise of the gas, and leave through the calculated exhaust (parts.js).
import { fft } from './fft.js';
import { respond, cleanEx, gainOf } from './parts.js';
import { solve } from './duct.js';
import { CAN, PIPE } from './room.js';

const PI2 = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
class Dice { constructor(s) { this.s = (s >>> 0) || 1; } next() { let x = this.s; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.s = x >>> 0; return this.s / 4294967296; } bell() { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.73; } }

// The grain of a real pipe: its response with the broad shape taken out, so that only the fine structure is left.
const grains = new Map();
function grain(src, N, depth) {
  const key = src.length + '|' + N + '|' + depth; let g = grains.get(key); if (g) return g; const s = atob(src), n = s.length >> 1, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < n; i++) { let v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); if (v > 32767) v -= 65536; re[i] = v / 32768; } fft(re, im);
  const h = N >> 1, cum = new Float64Array(h + 2); for (let i = 0; i <= h; i++) cum[i + 1] = cum[i] + re[i] * re[i] + im[i] * im[i]; g = new Float64Array(2 * h + 2);
  for (let i = 1; i <= h; i++) { const a = Math.max(1, Math.floor(i * 0.84)), b = Math.min(h, Math.ceil(i * 1.19) + 1), m = Math.sqrt((cum[b + 1] - cum[a]) / (b - a + 1)) || 1, q = Math.hypot(re[i], im[i]) || 1e-9, k = clamp(q / m, 0.05, 3) ** depth / q; g[2 * i] = re[i] * k; g[2 * i + 1] = im[i] * k; } grains.set(key, g); return g;
}
// Multiplies a spectrum of two real signals (one in the real, one in the imaginary part) by a filter.
function through(re, im, H, add = null) { const N = re.length, h = N >> 1; const R = add ? add[0] : re, I = add ? add[1] : im; for (let i = 0; i < N; i++) { const k = i <= h ? i : N - i, a = H[2 * k], b = i <= h ? H[2 * k + 1] : -H[2 * k + 1], x = re[i] * a - im[i] * b, y = re[i] * b + im[i] * a; if (add) { R[i] += x; I[i] += y; } else { re[i] = x; im[i] = y; } } }
const mul = (H, G, g = 1) => { const o = new Float64Array(H.length); for (let i = 0; i < H.length; i += 2) { o[i] = (H[i] * G[i] - H[i + 1] * G[i + 1]) * g; o[i + 1] = (H[i] * G[i + 1] + H[i + 1] * G[i]) * g; } return o; };
const shift = (H, df, sec, g) => { const o = new Float64Array(H.length); for (let i = 0; i < H.length; i += 2) { const a = -PI2 * (i / 2) * df * sec, c = Math.cos(a) * g, s = Math.sin(a) * g; o[i] = H[i] * c - H[i + 1] * s; o[i + 1] = H[i] * s + H[i + 1] * c; } return o; };
const shape = (n, df, f) => { const H = new Float64Array(2 * n + 2); for (let i = 1; i <= n; i++) H[2 * i] = f(i * df); return H; };
const rmsOf = (a) => { let e = 0; for (let i = 0; i < a.length; i++) e += a[i] * a[i]; return Math.sqrt(e / a.length); };

/* Header pipes: one resonance per length. The closed valve sends the wave back, the collector turns it over. */
function header(n, df, L, d, rc) { const H = new Float64Array(2 * n + 2), c = 580; for (let i = 0; i <= n; i++) { const w = PI2 * i * df, x = (w * L) / c, al = Math.exp(-(0.12 + 0.22 * Math.sqrt((i * df) / 1000)) * L), r = 0.8 * rc * al * al, dr = 1 + r * Math.cos(2 * x), di = -r * Math.sin(2 * x), g = dr * dr + di * di, a = Math.cos(x) * al, b = -Math.sin(x) * al; H[2 * i] = (a * dr + b * di) / g; H[2 * i + 1] = (b * dr - a * di) / g; } return H; }
const LENS = { cast: [1, 1.09, 1.09, 1, 1.05, 0.96], tube: [1, 1.03, 1.03, 1], long: [1], uneq: [1, 1.55, 0.72, 1.3], siam: [0.7, 1.1, 1.1, 0.7], exp: [1] };

/** Yields between the heavy steps; returns { sr, layers: [{ r, on, off, air, mech, gx, ga }], pops, db }. */
export function* build(E, ex, { idle, red, sr = 32000, N = 65536, ratio = 1.32, seed = 7, only = 0 } = {}) {
  const x = cleanEx(ex), n = N >> 1, df = sr / N, cyl = E.seq.length, deg = E.two2 ? 360 : 720, at = E.at || E.seq.map((_, i) => (i * deg) / cyl), rnd = new Dice(seed * 7919 + cyl * 131 + Math.round(E.d * 1000));
  const Hs = respond(E, x, n, df); yield 0.02; const gp = grain(PIPE, N, 0.75), Hx = mul(Hs, gp); yield 0.04;
  const banks = Math.max(...E.seq) + 1, mix = x.mid === 2 ? 0.08 : x.mid === 3 ? 0.45 : 1, gap = (E.gap * (x.hd === 2 ? 1.7 : x.hd === 1 ? 0.55 : 1) * mix) / 470, Hb = [Hx]; if (banks > 1) Hb.push(shift(Hx, df, gap, 1 - 0.22 * Math.min(1, (E.gap * mix) / 0.3)));
  // Which header pipe each cylinder uses, in groups of the same length.
  const head = x.hd === 1 ? 'long' : x.hd === 2 ? 'uneq' : E.head, spread = LENS[head], seat = [0, 0], cls = E.seq.map((b) => spread[seat[b]++ % spread.length]), pl = E.pl * (x.hd === 1 ? 1.25 : 1), groups = new Map(); E.seq.forEach((b, i) => { const k = b + '|' + cls[i]; if (!groups.has(k)) groups.set(k, { b, L: cls[i] * pl, c: [] }); groups.get(k).c.push(i); });
  const rc = -(E.head === 'exp' ? 0.75 : head === 'cast' ? 0.42 : 0.55), Hp = [...groups.values()].map((g) => header(n, df, g.L, E.pipe * 0.7, rc)); yield 0.05;
  const open = [0.55, 0.8, 1][x.cat], quiet = [0.55, 0.9, 1.25, 1.1][x.sil] * (1 - 0.35 * x.dbk), steep = (1 - 0.55 * E.tb) * open * (E.bike ? 0.8 : 1) * (0.9 + 0.12 * x.hd), noisy = quiet * (0.8 + 0.2 * open) * (1 + (E.rasp || 0) * 0.35);
  // The way in: runner, air box and the open end of the snorkel, or bare trumpets.
  const NA = N >> 1, nA = NA >> 1, dA = sr / NA, An = area2(E.d), Hi = new Float64Array(2 * nA + 2); solve(E.air === 'itb' || E.air === 'carb' ? [{ p: 0.3 - 0.05 * Math.min(2, E.d), d: An, c: 345, a: 0.35 }, { v: E.air === 'itb' ? 9 : 5, l: 0.22, c: 343, a: 0.6 }] : [{ p: 0.36, d: An, c: 345, a: 0.3 }, { v: 3 + E.d * 2, l: 0.2, c: 343, a: 0.5 }, { p: 0.35, d: An * 1.5, c: 343, a: 0.4 }, { v: 8, l: 0.25, c: 343, pack: E.air === 'tb' ? 16 : 8 }], E.air === 'itb' || E.air === 'carb' ? An * 1.7 : An * 1.6, nA, dA, Hi, 1.2);
  for (let i = 1; i <= nA; i++) { const f = i * dA, k = (1 + (150 / f) ** 2) ** -0.5 / (1 + (f / 2300) ** 2.4); Hi[2 * i] *= k; Hi[2 * i + 1] *= k; }
  const HiG = mul(Hi, grain(PIPE, NA, 0.5)), Hm = mul(shape(nA, dA, E.mech === 'diesel' ? (f) => (f / 900) ** 0.8 / (1 + (f / 2600) ** 2.4) : E.mech === 'di' ? (f) => (f / 2600) ** 0.6 / (1 + (f / 4600) ** 4) : E.mech === 'air' ? (f) => (f / 1100) ** 0.45 / (1 + (f / 2500) ** 3) : (f) => (f / 1300) ** 0.5 / (1 + (f / 3000) ** 3)), grain(CAN, NA, 0.9)); yield 0.07;
  const lo = only || idle * 0.96, K = only ? 1 : Math.max(4, Math.ceil(Math.log((red * 1.0) / lo) / Math.log(ratio)) + 1), out = [], turn = deg / 6, fix = E.seq.map(() => 1 + rnd.bell() * 0.045 * (0.5 + E.ro)), late = E.seq.map(() => rnd.bell() * 0.5 * E.ro);
  const re = new Float64Array(N), im = new Float64Array(N), B = Array.from({ length: banks }, () => [new Float64Array(N), new Float64Array(N)]), zr = new Float64Array(N), zi = new Float64Array(N), ar = new Float64Array(NA), ai = new Float64Array(NA);
  for (let L = 0; L < K; L++) {
    const want = only || lo * (red / lo) ** (L / (K - 1)), cyc = Math.max(4, Math.round((N / sr) * (want / turn))), rpm = (cyc * turn * sr) / N, T = N / cyc, dt = 1 / (6 * rpm) /* seconds per degree */, u = clamp((rpm - lo) / (red - lo), 0, 1), idling = 1 - soft(1.12, 2.1, rpm / idle), jit = lerp(0.022, 0.12 * (0.35 + E.ro), idling), jt = lerp(0.35, 1.3 * (0.3 + E.ro), idling);
    // One pulse, drawn once: [on the throttle, off it], a sample every half step.
    const rise = Math.max(0.00007, (E.two2 ? 4 : 5.5) * dt), tau = 0.0006 * Math.cbrt(E.d / 0.5) + (E.two2 ? 8 : 11) * dt, len = Math.min(T * 1.5, (260 * dt + 6 * tau) * sr), M = Math.ceil(len * 2) + 2, pOn = new Float64Array(M), pOff = new Float64Array(M), unit = 0.0011 / tau, wOff = lerp(-0.16, 0.42, idling), push = 0.1 + 0.3 * u;
    for (let i = 0; i < M; i++) { const t = i / 2 / sr, a = t / dt, g = (1 - Math.exp(-t / rise)) ** 1.6 * Math.exp(-t / tau) * unit, h = a > 40 && a < 240 ? Math.sin(((a - 40) / 200) * Math.PI) ** 2 : 0; pOn[i] = g + h * push * 0.4; pOff[i] = g * wOff + h * (0.14 + 0.26 * u) * 0.5; }
    for (const b of B) { b[0].fill(0); b[1].fill(0); }
    let gi = 0; const amp = E.seq.map((_, i) => { const a = new Float64Array(cyc), o = new Float64Array(cyc), t = new Float64Array(cyc); let w = 0; for (let c = 0; c < cyc; c++) { w = w * 0.55 + rnd.bell() * 0.8; a[c] = fix[i] * (1 + w * jit); o[c] = fix[i] * (1 + rnd.bell() * (0.1 + 0.16 * idling + 0.1 * E.hot)) * (idling < 0.4 && rnd.next() < 0.035 * E.hot ? -4.5 : 1); t[c] = (c * deg + at[i] + late[i] + rnd.bell() * jt) * dt * sr; } return { a, o, t }; });
    for (const g of groups.values()) {
      re.fill(0); im.fill(0);
      for (const i of g.c) for (let c = 0; c < cyc; c++) { const t0 = amp[i].t[c], s = Math.ceil(t0), fr = (s - t0) * 2, a = amp[i].a[c], o = amp[i].o[c]; for (let k = 0, q = fr; q < M - 1; k++, q += 2) { const j = q | 0, f = q - j, w = (((s + k) % N) + N) % N; re[w] += (pOn[j] + (pOn[j + 1] - pOn[j]) * f) * a; im[w] += (pOff[j] + (pOff[j + 1] - pOff[j]) * f) * o; } }
      fft(re, im); through(re, im, Hp[gi++], B[g.b]); yield 0;
    }
    zr.fill(0); zi.fill(0);
    for (let b = 0; b < banks; b++) {
      const [p, q] = B[b]; fft(p, q, true); let m = 0; for (let i = 0; i < N; i++) m += p[i]; m /= N; let s2 = 0; for (let i = 0; i < N; i += 7) s2 += (p[i] - m) ** 2; const sd = Math.sqrt(s2 / (N / 7)) || 1, st = steep * (0.25 + 0.75 * u) * 0.00016 * sr; // loud crests run ahead: up to a third of a millisecond
      const nz = 0.36 * noisy * (0.55 + 0.6 * u), nq = 0.3 * noisy; let f1 = 0, f2 = 0; re.fill(0);
      for (let i = 0; i < N; i++) { let v = (p[i] - m) / sd; for (let k = 0; k < 2; k++) { const y = i + st * clamp(v, -2.5, 5), j = Math.floor(y), f = y - j, a = p[(j + N) % N], c = p[(j + 1 + N) % N]; v = (a + (c - a) * f - m) / sd; } const w = rnd.next() * 2 - 1, w2 = rnd.next() * 2 - 1; f1 += (w - f1) * 0.62; f2 += (w2 - f2) * 0.62; const e = Math.abs(p[i]), eo = Math.abs(q[i]); re[i] = v * sd + f1 * nz * (e * 1.25 + 0.12 * sd); im[i] = q[i] + f2 * nq * (eo * 1.4 + 0.05 * sd); }
      fft(re, im); through(re, im, Hb[b], [zr, zi]); yield 0;
    }
    fft(zr, zi, true); const on = new Float32Array(N), off = new Float32Array(N); for (let i = 0; i < N; i++) { on[i] = zr[i]; off[i] = zi[i]; } const rOn = rmsOf(on) || 1, rOff = rmsOf(off) || 1; yield 0;
    // The engine bay: gulps of air in one part, valve gear, injectors and fan in the other.
    ar.fill(0); ai.fill(0); const TA = sr * dt, iv = Math.max(8, 210 * TA), hit = Math.max(3, 0.0011 * sr), two = E.two2 ? 1 : 2;
    const cA = Math.max(2, Math.round((NA / sr) * (rpm / turn))), sc = NA / (cA * deg * TA); // half the length: whole cycles again
    for (let c = 0; c < cA; c++) for (let i = 0; i < cyl; i++) {
      const s0 = (c * deg + at[i] + 215) * TA * sc, a = -(1 + rnd.bell() * 0.05); for (let k = 0; k < iv; k++) { const j = (Math.floor(s0) + k) % NA, y = k / iv, e = Math.sin(Math.PI * y) ** 2 * (1 - 0.35 * y); ar[j] += a * e * (1 + (rnd.next() - 0.5) * 0.7) - (k > iv - 6 ? a * 0.16 : 0); }
      const tick = (ang, g, d2 = hit) => { const s1 = Math.floor((c * deg + at[i] + ang + rnd.bell() * 1.5) * TA * sc + NA) % NA, q = g * (0.75 + 0.5 * rnd.next()), l = d2 * 5; for (let k = 0; k < l; k++) ai[(s1 + k) % NA] += q * (rnd.next() * 2 - 1) * Math.exp(-k / d2); };
      if (E.mech === 'diesel') tick(-140, 3.2, hit * 1.7); else if (E.mech === 'di') { tick(-150, 1.25, hit * 0.5); tick(-60, 0.7, hit * 0.5); } if (!E.two2) { tick(100, E.mech === 'push' || E.mech === 'air' ? 1.5 : 0.7); tick(330, E.mech === 'push' || E.mech === 'air' ? 1.3 : 0.6); } else tick(-120, 1.1);
    }
    { const f = E.mech === 'air' ? 0.5 : E.mech === 'old' ? 0.26 : 0.16, or = E.mech === 'air' ? Math.round(cA * two * 0.5 * 28) : 0, ch = Math.round(cA * (two / 2) * 21); let a = 0; for (let i = 0; i < NA; i++) { a += (rnd.next() * 2 - 1 - a) * 0.8; ai[i] += a * f + (or ? 0.16 * Math.sin((PI2 * or * i) / NA) : 0) + 0.05 * Math.sin((PI2 * ch * i) / NA + 0.6 * Math.sin((PI2 * cA * i) / NA)); } }
    fft(ar, ai); { const R = new Float64Array(NA), I = new Float64Array(NA); for (let i = 0; i <= nA; i++) { const j = (NA - i) % NA, xr = (ar[i] + ar[j]) / 2, xi = (ai[i] - ai[j]) / 2, yr = (ai[i] + ai[j]) / 2, yi = (ar[j] - ar[i]) / 2; const a = xr * HiG[2 * i] - xi * HiG[2 * i + 1], b = xr * HiG[2 * i + 1] + xi * HiG[2 * i], c = yr * Hm[2 * i] - yi * Hm[2 * i + 1], d = yr * Hm[2 * i + 1] + yi * Hm[2 * i]; R[i] = a - d; I[i] = b + c; if (i && i < nA) { R[j] = a + d; I[j] = c - b; } } fft(R, I, true); const air = new Float32Array(NA), mech = new Float32Array(NA), rA = rmsOf(R) || 1, rM = rmsOf(I) || 1; for (let i = 0; i < NA; i++) { air[i] = (R[i] / rA) * 0.2; mech[i] = (I[i] / rM) * 0.2; }
      const kOn = 0.2 / rOn, kOff = 0.2 / rOff; for (let i = 0; i < N; i++) { on[i] = tame(on[i] * kOn); off[i] = tame(off[i] * kOff); } out.push({ r: rpm, ra: (cA * turn * sr) / NA, on, off, air, mech, gx: rOn, gf: rOff }); }
    yield 0.07 + (0.83 * (L + 1)) / K;
  }
  // Loudness from layer to layer follows the physics, but gentler, so that a phone speaker can carry it.
  const ref = out[Math.round((K - 1) * 0.75)].gx; for (const l of out) { l.gf = clamp((l.gf / l.gx) ** 0.75, 0.16, 0.8); l.gx = clamp((l.gx / ref) ** 0.5, 0.3, 1.5); }
  // Shots: unburnt fuel that lights in the hot pipe, heard through this very exhaust.
  const P = N >> 2, dP = sr / P, Hs2 = mul(respond(E, x, P >> 1, dP), grain(PIPE, P, 0.6)), pops = [];
  for (let q = 0; q < 6; q++) { const a = new Float64Array(P), b = new Float64Array(P); for (const z of [a, b]) { const m = 1 + Math.floor(rnd.next() * 3); let s = 40; for (let k = 0; k < m; k++) { const g = 0.6 + 0.6 * rnd.next(), w = 9 + rnd.next() * 14, d = 90 + rnd.next() * 260; for (let i = 0; i < w * 3; i++) z[s + i] += g * 9 * (Math.exp(-((i - w * 0.4) ** 2) / (w * 0.9)) - 0.5 * Math.exp(-((i - w * 1.6) ** 2) / (w * 5))); for (let i = 0; i < d * 5; i++) z[s + i] += g * 0.9 * (rnd.next() * 2 - 1) * Math.exp(-i / d); s += 160 + Math.floor(rnd.next() * 900); } } fft(a, b); through(a, b, Hs2); fft(a, b, true); for (const z of [a, b]) { let m = 0; for (let i = 0; i < P; i++) m = Math.max(m, Math.abs(z[i])); const o = new Float32Array(P); for (let i = 0; i < P; i++) o[i] = (z[i] / (m || 1)) * 0.9 * (i > P * 0.8 ? (P - i) / (P * 0.2) : 1); pops.push(o); } yield 0.9 + 0.1 * ((q + 1) / 6); if (only) break; }
  return { sr, layers: out, pops, db: gainOf(E, x) };
}
const area2 = (d) => 34 + 26 * Math.min(1, d); // intake bore, mm
// Crests stay crests; only the very highest are rounded off.
const tame = (v) => { const a = Math.abs(v); return a < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); };
