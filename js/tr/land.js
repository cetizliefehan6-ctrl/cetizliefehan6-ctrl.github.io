// Land shape of a map that is described by outlines: seas and lakes, rivers, hills. All functions reach beyond the map edge, because the horizon uses them too.
import { clamp01, lerp, smoothstep, noise2, SpatialHash } from '../util.js';
import { inside, lineDist, segDist, smooth } from './kit.js';

const grid = function* (f, R, C) { const n = Math.round((2 * R) / C) + 1, a = new Float32Array(n * n); for (let j = 0; j < n; j++) { if (j % 16 === 15) yield 0; for (let i = 0; i < n; i++) a[j * n + i] = f(i * C - R, j * C - R); } return (x, z) => { const u = (x + R) / C, v = (z + R) / C; if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return f(x, z); const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * n + i; return lerp(lerp(a[k], a[k + 1], s), lerp(a[k + n], a[k + n + 1], s), t); }; };
// The same grid for the distance to a set of lines: exact near them, stepped outwards from there. `q` cuts the lines from outlines or courses.
export function* reach(q, R, C, f, sub = null) {
  const n = Math.round((2 * R) / C) + 1, a = new Float32Array(n * n).fill(1e9), W = 6 * C; let c = 0; for (const [x0, z0, x1, z1, w] of q) { if (++c % 40 === 0) yield 0; const i0 = Math.max(0, Math.ceil((Math.min(x0, x1) - W + R) / C)), i1 = Math.min(n - 1, Math.floor((Math.max(x0, x1) + W + R) / C)), j0 = Math.max(0, Math.ceil((Math.min(z0, z1) - W + R) / C)), j1 = Math.min(n - 1, Math.floor((Math.max(z0, z1) + W + R) / C)), dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1; for (let j = j0; j <= j1; j++) for (let i = i0, k = j * n + i0; i <= i1; i++, k++) { const x = i * C - R - x0, z = j * C - R - z0, t = clamp01((x * dx + z * dz) / l), d = Math.hypot(x - dx * t, z - dz * t) - w; if (d < a[k]) a[k] = d; } }
  const D = C * Math.SQRT2; for (let j = 0; j < n; j++) { if (j % 24 === 23) yield 0; for (let i = 0; i < n; i++) { const k = j * n + i; let d = a[k]; if (i) d = Math.min(d, a[k - 1] + C); if (j) { d = Math.min(d, a[k - n] + C); if (i) d = Math.min(d, a[k - n - 1] + D); if (i < n - 1) d = Math.min(d, a[k - n + 1] + D); } a[k] = d; } } for (let j = n - 1; j >= 0; j--) { if (j % 24 === 23) yield 0; for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let d = a[k]; if (i < n - 1) d = Math.min(d, a[k + 1] + C); if (j < n - 1) { d = Math.min(d, a[k + n] + C); if (i < n - 1) d = Math.min(d, a[k + n + 1] + D); if (i) d = Math.min(d, a[k + n - 1] + D); } a[k] = d; } } yield 0;
  if (sub) sub(a, n); return (x, z) => { const u = (x + R) / C, v = (z + R) / C; if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return f(x, z); const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * n + i; return lerp(lerp(a[k], a[k + 1], s), lerp(a[k + n], a[k + n + 1], s), t); };
}
// All of it at once.
export function reachNow(...a) { const g = reach(...a); for (;;) { const q = g.next(); if (q.done) return q.value; } }
// Every grid point inside an outline, row by row.
function fill(poly, R, C, n, hit) { for (let j = 0; j < n; j++) { const z = j * C - R, X = []; for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const a = poly[i], b = poly[k]; if (a[1] > z !== b[1] > z) X.push(((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]); } X.sort((a, b) => a - b); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.ceil((X[q] + R) / C)), e = Math.min(n - 1, Math.floor((X[q + 1] + R) / C)); i <= e; i++) hit(j * n + i); } }
const edges = (P) => P.flatMap((p) => p.map((b, i) => { const a = p[(i || p.length) - 1]; return [a[0], a[1], b[0], b[1], 0]; }));
export const hill = (x, z, cx, cz, h, r, rz = r) => h * Math.exp(-(((x - cx) / r) ** 2 + ((z - cz) / rz) ** 2) / 2);
export { noise2, smoothstep, lerp, clamp01 };
// The layers are turned against each other and bent a little, otherwise the grid of the noise shows as square hills.
const turn = (x, y) => [0.8 * x - 0.6 * y, 0.6 * x + 0.8 * y], bend = (x, y) => turn(x + 0.42 * noise2(y * 0.9 + 7.1, x * 0.9 - 3.7), y + 0.42 * noise2(x * 0.9 - 11.3, y * 0.9 + 5.9));
export function fbm(x, y, oct = 4) { let [a, b] = bend(x, y), k = 0.5, s = 0; for (let i = 0; i < oct; i++) { s += k * noise2(a, b); k *= 0.5; const t = turn(a, b); a = t[0] * 2.03 + 17.3; b = t[1] * 2.03 - 9.7; } return s; }
export function ridge(x, y, oct = 4) { let [a, b] = bend(x, y), k = 0.5, s = 0, w = 1; for (let i = 0; i < oct; i++) { const n = (1 - Math.abs(noise2(a, b))) ** 2 * w; s += k * n; w = clamp01(n * 1.6); k *= 0.5; const t = turn(a, b); a = t[0] * 2.05 + 31.1; b = t[1] * 2.05 + 11.9; } return s; }

export function* landing(def) {
  const sea = def.sea || [], B = def.beach || [6, 60, 0.13], out = {};
  const wet = (x, z) => { let d = 1e9, w = false; for (const p of sea) { for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segDist(x, z, p[j], p[i])); if (inside(p, x, z)) w = !p.isle; } return w ? -d : d; };
  const shore = sea.length ? yield* reach(edges(sea), 1560, 12, wet, (a, n) => { const m = new Uint8Array(n * n); for (const p of sea) fill(p, 1560, 12, n, (k) => { m[k] = p.isle ? 0 : 1; }); for (let k = 0; k < m.length; k++) if (m[k]) a[k] = -a[k]; }) : () => 9999;
  const rivers = (def.rivers || []).map((r) => ({ ...r, l: smooth(r.pts).filter((_, i, a) => i % 6 === 0 || i === a.length - 1) })), rv = rivers.length ? yield* reach(rivers.flatMap((r) => r.l.slice(1).map((b, i) => [r.l[i][0], r.l[i][1], b[0], b[1], r.w / 2])), 1560, 12, (x, z) => { let d = 1e9; for (const r of rivers) d = Math.min(d, lineDist(x, z, r.l) - r.w / 2); return d; }) : () => 9999;
  // Gentle rim: beyond the drivable square the land rises, except where a motorway leaves and where there is water.
  const exits = Object.values(def.exits || {}), rim = def.rim ?? 60, gate = (x, z) => { let g = 1; for (const e of exits) g = Math.min(g, smoothstep(70, 330, segDist(x, z, e.at, [e.at[0] * 3, e.at[1] * 3]))); return g; };
  const raw = (x, z) => {
    const d = shore(x, z); if (d < 0) return Math.max(-16, d * 0.12) + (d > -60 ? noise2(x / 14, z / 14) * 0.1 : 0);
    let h = def.relief(x, z); const m = Math.max(Math.abs(x), Math.abs(z)); if (m > 1300 && rim) h += smoothstep(1300, 1620, m) * rim * (0.5 + 1.1 * ridge(x / 520 + 1, z / 520, 3)) * gate(x, z); if (m > 1500 && def.horizon) h += def.horizon(x, z) * smoothstep(1500, 1900, m) * (0.35 + 1.15 * ridge(x / 1150 + 5, z / 1150 - 3, 3)); // peaks and saddles, not one long wall
    return d > B[1] ? h : lerp(d * B[2] + 0.4, h, smoothstep(B[0], B[1], d));
  };
  // A country road takes over the ground of the towns at both of its ends.
  const land = def.ends ? (x, z) => def.ends(x, z, raw) : raw;
  const depth = def.riverBed ?? -3.4, base = (x, z) => { const h = land(x, z), d = rv(x, z); return d > 30 ? h : Math.min(h, lerp(depth, h, smoothstep(-6, 26, d + 3 * noise2(x / 22, z / 22)))); };
  const quarters = def.quarters || [], shut = quarters.filter((q) => !q.open), town = shut.length ? yield* reach(edges(shut.map((q) => q.poly)), 1560, 24, (x, z) => { let d = 1e9; for (const q of shut) { if (inside(q.poly, x, z)) return 0; for (let i = 0, j = q.poly.length - 1; i < q.poly.length; j = i++) d = Math.min(d, segDist(x, z, q.poly[j], q.poly[i])); } return d; }, (a, n) => { for (const q of shut) fill(q.poly, 1560, 24, n, (k) => { a[k] = 0; }); }) : () => 1e9;
  for (const q of quarters) { const X = q.poly.map((p) => p[0]), Z = q.poly.map((p) => p[1]); q.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; } const find = (x, z) => { for (const q of quarters) if (x >= q.box[0] && x <= q.box[2] && z >= q.box[1] && z <= q.box[3] && inside(q.poly, x, z)) return q; return null; };
  // Built-up ground is trodden earth and gravel, not meadow; estates with gardens stay green.
  const HARD = { eski: 1, apart: 0.8, tas: 1, is: 0.95, sanayi: 0.9, bazalt: 1, beyaz: 0.7, kule: 0.35, site: 0.2 }, paved = yield* grid((x, z) => { const q = find(x, z); return q ? HARD[q.style] || 0 : 0; }, 1560, 12);
  return Object.assign(out, { paved, land, base, shore, river: rv, cityDist: town, quarterAt: find });
}
// Oriented footprints that must not overlap.
export class Plots {
  constructor() { this.h = new SpatialHash(40); this.big = []; /* wide ones are looked at every time, their middle may be far away */ }
  static box(x, z, w, d, yaw, pad = 0) { const c = Math.cos(yaw), s = Math.sin(yaw), a = w / 2 + pad, b = d / 2 + pad; return { x, z, ax: c, az: -s, bx: s, bz: c, a, b, r: Math.hypot(a, b) }; }
  free(q) { let ok = true; const look = (p) => { if (!ok) return; const dx = p.x - q.x, dz = p.z - q.z; if (dx * dx + dz * dz > (p.r + q.r) ** 2) return; for (const [ux, uz] of [[q.ax, q.az], [q.bx, q.bz], [p.ax, p.az], [p.bx, p.bz]]) { const e = (o) => Math.abs(o.ax * ux + o.az * uz) * o.a + Math.abs(o.bx * ux + o.bz * uz) * o.b; if (Math.abs(dx * ux + dz * uz) > e(p) + e(q)) return; } ok = false; }; for (const p of this.big) look(p); if (ok) this.h.each(q.x, q.z, q.r + 48, look); return ok; }
  add(q) { if (q.r > 48) this.big.push(q); else this.h.add(q.x, q.z, q); return q; }
}
