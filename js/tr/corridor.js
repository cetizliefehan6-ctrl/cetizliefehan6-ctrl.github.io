// What the country roads have in common: how the land looks in each region, and how a road grows out of the last street of a town. The stretches themselves are in parca.js.
import { smoothstep } from './land.js';
import { clamp, lerp } from '../util.js';
import { PLANE } from './seam.js';

export const LOOK = { // hills, how many trees, share of pines, dryness of the country
  marmara: [26, 0.42, 0.25], ege: [34, 0.34, 0.35], akdeniz: [46, 0.46, 0.7], ic: [16, 0.05, 0.3], karadeniz: [78, 0.85, 0.55], dogu: [84, 0.08, 0.6], guneydogu: [20, 0.05, 0.15],
};
export const seed = (s) => { let h = 11; for (const c of s) h = (Math.imul(h, 33) + c.charCodeAt(0)) | 0; return Math.abs(h) % 9973; };

// How much of the ground belongs to the town at the end of the road: all of it on the line, nothing four hundred metres further on.
const owned = (x) => 1 - smoothstep(24, 430, PLANE - Math.abs(x));
// The road leaves the line where, and in the direction in which, the road of the town arrives there.
export function square(line, E) {
  for (const [k, f] of [['a', 1], ['b', -1]]) { const g = E[k]; if (!g) continue; const L = f > 0 ? line : line.reverse(); while (L.length > 3 && L[1][0] * -f > 1130) L.splice(1, 1); while (L.length > 3 && Math.abs(L[0][0]) > 1130) L.shift(); const n = L[0], t = clamp(g.tan, -1.4, 1.4), z = clamp(n[1] - f * t * 190, -1050, 1050), X = (d) => -f * (PLANE - d), Z = (d) => z + f * t * d; L.unshift([X(-26), Z(-26)], [X(0), Z(0)], [X(60), Z(60)], [X(130), Z(118)]); if (f < 0) line.reverse(); }
}
// Lays the ground of both towns over the ends of the map, water included.
export function dress(def, E, roadZ, both) {
  const f = { a: 1, b: -1 }, at = (x) => (x < 0 ? 'a' : 'b'); for (const k of ['a', 'b']) { const g = E[k]; if (!g) continue; for (const [l0, l1] of g.sea) { const z0 = roadZ(-f[k] * PLANE), lo = Math.min(f[k] * l0, f[k] * l1), hi = Math.max(f[k] * l0, f[k] * l1); if (both[lo + hi > 0 ? 0 : 1]) continue; /* the shore of the road itself is led to the water there */ const far = (l) => (Math.abs(l) > 2690 ? Math.sign(l) * 6000 : l), X = (d) => -f[k] * (PLANE - d), m = Math.min(210, (hi - lo) * 0.7); def.sea.push([[X(-4600), z0 + far(lo)], [X(0), z0 + far(lo)], [X(m * 0.5), z0 + lerp(far(lo), far(hi), 0.12)], [X(m), z0 + lerp(lo, hi, 0.5)], [X(m * 0.5), z0 + lerp(far(lo), far(hi), 0.88)], [X(0), z0 + far(hi)], [X(-4600), z0 + far(hi)]]); } }
  def.ends = (x, z, raw) => { const w = owned(x), k = at(x), g = E[k]; if (w <= 0 || !g) return raw(x, z); const h = g.h(f[k] * (z - roadZ(x))); return w >= 1 ? h : lerp(raw(x, z), h, w); }; def.nodeY = (id) => (id === 'X_a' ? E.a?.y : id === 'X_b' ? E.b?.y : undefined); return def;
}
// Distance from the road to the water on one side of one end.
export const wetAt = (g, k, sg) => { const s = (k === 'a' ? 1 : -1) * sg; let d = 1400; for (const [a, b] of g.sea) { if (s > 0 && b > 0) d = Math.min(d, Math.max(a, 26)); if (s < 0 && a < 0) d = Math.min(d, Math.max(-b, 26)); } return d; };
// Mountain roads begin and end as the wide road that the town built.
// Only at a town: `first` and `last` say at which ends there is one.
export const legs = (type, P, o, first = true, last = true) => { if (type === 'highway' || (!first && !last)) return [[type, P, { ...o, hard: true }]]; const i = first ? P.findIndex((p) => p[0] > -1020) : 0, j = last ? P.findIndex((p) => p[0] > 1020) : P.length - 1, h = { ...o, free: true, hard: true }; return [...(first ? [['highway', P.slice(0, i + 1), { ...h, to: 'T_a' }]] : []), [type, P.slice(i, j + 1), { ...o, ...(first ? { from: 'T_a' } : {}), ...(last ? { to: 'T_b' } : {}), hard: true }], ...(last ? [['highway', P.slice(j), { ...h, from: 'T_b' }]] : [])]; };
