// The state of the ground: how much snow lies on roofs, main roads, side streets, pavements and in heaps, how icy and how salted the roads are.
// Weather, picture, tyres, traffic and the town's road service all read this one record. `Grid` keeps what single vehicles have cleared.
import * as THREE from 'three';
import { G } from './materials.js';
import { HALF, WORLD } from './config.js';
import { clamp, clamp01, smoothstep } from './util.js';

export const newGround = () => ({ g: 0, m: 0, s: 0, w: 0, p: 0, i: 0, sa: 0, l: 0 });
const KEYS = Object.keys(newGround());
export const cleanGround = (r) => { const o = newGround(); for (const k of KEYS) o[k] = typeof r?.[k] === 'number' && isFinite(r[k]) ? clamp(r[k], 0, k === 'g' ? 120 : 60) : 0; return o; };
export const cover = (cm) => 1 - Math.exp(-cm / 2.4);
// Traffic wears snow off a road; it is heaviest by day.
const busy = (h) => 0.12 + 0.88 * smoothstep(5, 8, h) * (1 - 0.75 * smoothstep(20, 24, h));
// One piece of time of `dh` hours. `q` is the sky (iklim.js), `sun` how high it stands, `help` how strong the road service is, `f` how much of the leaves has fallen.
export function age(S, dh, q, h, sun, help, f = 0) {
  const T = q.T, stick = clamp01((1.6 - T) / 2), fall = q.snow * stick * dh, warm = Math.max(0, T + 0.4), melt = (warm * 0.2 * (1 + 1.8 * Math.max(0, sun) * q.clear) + q.rain * 0.13) * dh, B = busy(h) * dh;
  S.g = clamp(S.g + fall - melt, 0, 120); let plough = 0, side = 0; const m0 = S.m, s0 = S.s; if (help > 0) { if (S.m > 0.5) plough = Math.min(S.m, 1.5 * help * dh); if (S.m < 1.6 && S.s > 1) side = Math.min(S.s, 0.55 * help * dh); }
  S.m = clamp(S.m + fall * 0.6 - B * 0.45 * Math.min(1, S.m) - melt * 1.6 - S.sa * 0.5 * dh * (T > -9 ? 1 : 0.4) - plough, 0, 60); S.s = clamp(S.s + fall * 0.9 - B * 0.12 * Math.min(1, S.s) - melt * 1.25 - side, 0, 60); S.w = clamp(S.w + fall * 0.9 - melt * 1.05 - (h > 7 && h < 20 ? 0.16 : 0.02) * dh, 0, 60);
  S.p = clamp(S.p + (plough + side * 0.6) * 0.07 + Math.max(0, fall * 0.012) - Math.max(0, T) * 0.0035 * dh - q.rain * 0.002 * dh, 0, 1.2);
  const moist = clamp01(q.rain * 0.3 + (m0 > 0.15 || s0 > 0.4 ? 0.6 : 0) + (S.i > 0.05 ? 0.15 : 0) + (h > 21 || h < 9 ? 0.12 : 0)); if (T < -0.4) S.i = clamp01(S.i + moist * 0.34 * smoothstep(-0.4, -4.5, T) * (1 - S.sa * 0.8) * dh); else S.i = Math.max(0, S.i - (T + 0.6) * 0.2 * dh); S.i = Math.max(0, S.i - S.sa * 0.2 * (T > -11 ? 1 : 0.35) * dh);
  S.sa = help > 0 && T < 1.5 && (S.i > 0.06 || S.m > 0.15 || q.snow > 0) ? Math.min(1, S.sa + 0.14 * help * (h > 4 && h < 22 ? 1.3 : 0.45) * dh) : Math.max(0, S.sa - (0.09 + q.rain * 0.06) * dh); S.l = clamp01(S.l + ((f - S.l) * 0.12 - (help > 0 && h > 5 && h < 12 && !q.wet ? 0.02 : 0)) * dh); return S;
}
// Levels of the snow cover, 0 to 5: roofs, pavements and parked cars, heaps, side streets, roads that may have to be closed.
export const level = (S) => (S.m > 6 || S.s > 14 ? 5 : S.s > 3 ? 4 : S.p > 0.22 ? 3 : S.w > 1.4 ? 2 : S.g > 0.25 ? 1 : 0);

const N = 768, C = WORLD / N;
export class Grid {
  constructor() { this.a = new Uint8Array(N * N * 4); this.t = new THREE.DataTexture(this.a, N, N, THREE.RGBAFormat); this.t.minFilter = this.t.magFilter = THREE.LinearFilter; this.t.needsUpdate = true; G.uPlow.value = this.t; this.live = new Set(); this.wait = 0; this.old = 0; this.sn = this.ra = 0; this.r0 = N; this.r1 = -1; }
  get any() { return this.live.size > 0; }
  reset() { if (!this.any) return; this.a.fill(0); this.live.clear(); this.r0 = 0; this.r1 = N - 1; }
  // k: 0 ploughed, 1 swept, 2 salted, 3 washed. Marks everything within `r` metres; only the rows that changed go to the graphics card.
  mark(x, z, r, k, v = 255) { const u = (x + HALF) / C - 0.5, w = (z + HALF) / C - 0.5, q = Math.ceil(r / C) + 1, j0 = Math.max(0, Math.round(w) - q), j1 = Math.min(N - 1, Math.round(w) + q); for (let j = j0; j <= j1; j++) for (let i = Math.max(0, Math.round(u) - q); i <= Math.min(N - 1, Math.round(u) + q); i++) { const d = Math.hypot(i - u, j - w) * C, m = Math.round(v * clamp01((r - d) / C + 0.8)), n = (j * N + i) * 4 + k; if (m > this.a[n]) { this.a[n] = m; this.live.add(n); this.r0 = Math.min(this.r0, j); this.r1 = Math.max(this.r1, j); } } }
  at(x, z, k) { if (!this.any) return 0; const i = clamp(Math.floor((x + HALF) / C), 0, N - 1), j = clamp(Math.floor((z + HALF) / C), 0, N - 1); return this.a[(j * N + i) * 4 + k] / 255; }
  // New snow covers what was cleared, new leaves fall, salt wears off. Done in steps of a tenth of an hour.
  fade(dh, snow, rain) { if (!this.any) { this.old = this.sn = this.ra = 0; return; } this.old += dh; this.sn += snow * dh; this.ra += rain * dh; if (this.old < 0.1) return; const h = this.old, f = [1 - Math.min(1, this.sn * 0.5), 1 - Math.min(1, 0.05 * h), 1 - Math.min(1, 0.06 * h + this.ra * 0.08), 1 - Math.min(1, 0.7 * h)], a = this.a; this.old = this.sn = this.ra = 0; for (const n of this.live) { const q = f[n & 3]; if (q >= 1) continue; a[n] = Math.floor(a[n] * q); if (!a[n]) this.live.delete(n); const j = Math.floor(n / 4 / N); if (j < this.r0) this.r0 = j; if (j > this.r1) this.r1 = j; } }
  flush(dt) { this.wait -= dt; if (this.r1 < this.r0 || this.wait > 0) return; this.wait = 0.35; this.t.clearUpdateRanges(); if (this.r1 - this.r0 < 40) for (let j = this.r0; j <= this.r1; j++) this.t.addUpdateRange(j * N * 4, N * 4); /* a range may not reach over the end of a row */ this.t.needsUpdate = true; this.r0 = N; this.r1 = -1; }
}
// What the shaders see, eased so that nothing jumps.
export class Ground {
  constructor() { this.S = newGround(); this.grid = new Grid(); this.fadeT = 0; }
  show(dt, now = false) {
    const S = this.S, R = G.uSnowR.value, k = now ? 1 : 1 - Math.exp(-dt * 0.5), to = (o, f, v) => { o[f] += (v - o[f]) * k; }; to(G.uSnow, 'value', Math.min(1, cover(S.g) * 1.04)); to(R, 'x', cover(S.m)); to(R, 'y', cover(S.s)); to(R, 'z', cover(S.w)); to(R, 'w', S.p); const I = G.uIce.value; to(I, 'x', S.i); to(I, 'y', clamp01((S.p > 0.04 || S.g > 0.2 ? 1 : 0) * smoothstep(-0.5, 2.5, this.T ?? 5))); to(I, 'z', S.l); to(I, 'w', cover(S.w) * 0.9); this.grid.flush(dt);
  }
  // Snow, ice and salt under one wheel. `kind`: main or side road, else open ground.
  under(x, z, kind) { const S = this.S, c = 1 - this.grid.at(x, z, 0) * 0.95, sa = Math.max(S.sa * (kind === 'main' ? 1 : 0.5), this.grid.at(x, z, 2)); return kind === 'main' ? { snow: cover(S.m) * c, ice: S.i * (1 - sa * 0.85) } : kind === 'side' ? { snow: cover(S.s) * c, ice: Math.min(1, S.i * 1.15) * (1 - sa * 0.85) } : { snow: cover(S.g), ice: S.i * 0.5 }; }
}
