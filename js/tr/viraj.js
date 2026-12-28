// Bends that a road can really have. The lines of the plans have corners in them, because a whole town is squeezed into three kilometres and a whole journey
// into one map. Here every wide road is relaxed until no bend is tighter than it may be, also where two pieces of it meet at a junction.
import { clamp, lerp } from '../util.js';

const H = 9;
// [smallest radius, how far the line may move]
export const TOWN = { highway: [190, 105], coast: [80, 30], avenue: [70, 28], rural: [62, 26], street: [24, 9] }, LAND = { highway: [420, 260], rural: [150, 130] };
const order = ['highway', 'coast', 'avenue', 'rural', 'street'];

// The place where a road leaves the map.
const door = (n) => n.name && n.id.startsWith('X_');
function along(P) { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s; }
// The same line with points at equal distances.
export function even(P, h = H) { const s = along(P), L = s[s.length - 1], n = Math.max(2, Math.round(L / h)), r = []; let j = 0; for (let k = 0; k <= n; k++) { const q = (L * k) / n; while (j < P.length - 2 && s[j + 1] < q) j++; const t = clamp((q - s[j]) / (s[j + 1] - s[j] || 1), 0, 1); r.push([lerp(P[j][0], P[j + 1][0], t), lerp(P[j][1], P[j + 1][1], t)]); } return r; }
// Relaxes a line of evenly placed points in place. `hold[i]` says that a point stays where it is.
// `R` and `caps`: the smallest radius and the free play of every single point.
function relax(p, R, caps, hold, room) {
  const n = p.length, o = p.map((q) => [q[0], q[1]]); if (n < 4) return; let h = 0; for (let i = 1; i < n; i++) h += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / (n - 1);
  const need = room ? o.map((q) => Math.min(4, room(q[0], q[1]))) : null;
  // Coarse to fine: a corner is first opened over a long way, with few points, and then smoothed out in smaller and smaller steps.
  for (const m of [12, 8, 5, 3, 2, 1]) {
    const N = Math.round((n - 1) / m); if (N < 3 && m > 1) continue; const id = Array.from({ length: N + 1 }, (_, k) => Math.round((k * (n - 1)) / N)), q = id.map((i) => [p[i][0], p[i][1]]), fix = id.map((i) => { for (let k = -(m >> 1); k <= m >> 1; k++) if (hold[i + k]) return true; return false; }), lims = id.map((i) => (((n - 1) / N) * h) / R[i]), stay = (k) => { const i = id[k], cap0 = caps[i], dx = q[k][0] - o[i][0], dz = q[k][1] - o[i][1], d = Math.hypot(dx, dz); if (d > cap0) { q[k][0] = o[i][0] + (dx * cap0) / d; q[k][1] = o[i][1] + (dz * cap0) / d; } }, legal = (k) => { const i = id[k], dx = q[k][0] - o[i][0], dz = q[k][1] - o[i][1]; for (let t = 1; t > 0; t -= 0.125) { const x = o[i][0] + dx * t, z = o[i][1] + dz * t; if (room(x, z) >= need[i]) { q[k][0] = x; q[k][1] = z; return; } } q[k][0] = o[i][0]; q[k][1] = o[i][1]; };
    for (let it = 0; it < 160; it++) { let bad = 0; for (let k = 1; k < N; k++) { const a = q[k - 1], b = q[k], c = q[k + 1], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], t = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)); const lim = lims[k]; if (t <= lim) continue; bad++; const f = Math.min(1, (t - lim * 0.92) / t), dx = ((a[0] + c[0]) / 2 - b[0]) * f, dz = ((a[1] + c[1]) / 2 - b[1]) * f; if (!fix[k]) { b[0] += dx * 0.5; b[1] += dz * 0.5; stay(k); } for (const e of [k - 1, k + 1]) if (!fix[e]) { q[e][0] -= dx * 0.25; q[e][1] -= dz * 0.25; stay(e); } } if (room && it % 20 === 19) for (let k = 0; k <= N; k++) if (!fix[k]) legal(k); if (!bad) break; } if (room) for (let k = 0; k <= N; k++) if (!fix[k]) legal(k);
    const D = id.map((i, k) => [q[k][0] - p[i][0], q[k][1] - p[i][1]]), g = (k) => D[clamp(k, 0, N)]; for (let k = 0; k < N; k++) for (let i = id[k]; i < id[k + 1]; i++) { if (hold[i]) continue; const t = (i - id[k]) / (id[k + 1] - id[k]); for (const c of [0, 1]) { const a = g(k - 1)[c], b = g(k)[c], d = g(k + 1)[c], e = g(k + 2)[c]; p[i][c] += b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); } } if (!hold[n - 1]) { p[n - 1][0] += D[N][0]; p[n - 1][1] += D[N][1]; }
  }
  for (let it = 0; it < 6; it++) for (let i = 1; i < n - 1; i++) if (!hold[i]) { p[i][0] = p[i][0] * 0.5 + (p[i - 1][0] + p[i + 1][0]) * 0.25; p[i][1] = p[i][1] * 0.5 + (p[i - 1][1] + p[i + 1][1]) * 0.25; }
}
// One line on its own. Its first and last `ends` metres keep their place and direction.
export function gentle(P, [R, cap], ends = 0) { const p = even(P), n = p.length, k = Math.max(1, Math.round(ends / H)); relax(p, p.map(() => R), p.map(() => cap), p.map((_, i) => i < k || i >= n - k)); return p; }

// All roads of a town. `edges` as they come out of the junction finder: { type, a, b, raw, len, deck, o }.
// `room(x, z)` tells how far a road may move from there without running into water, a stadium or a monument.
export function bends(edges, lim = TOWN, room = null) {
  const at = new Map(), done = new Set(), from = new Map(), link = new Map(); for (const e of edges) { e.raw = even(e.raw); for (const n of [e.a, e.b]) { if (!at.has(n)) at.set(n, []); at.get(n).push(e); from.set(n, [n.x, n.z]); } }
  const dir = (e, n) => { const r = e.a === n ? e.raw : [...e.raw].reverse(), q = r[Math.min(4, r.length - 1)]; return Math.atan2(q[1] - r[0][1], q[0] - r[0][0]); }, key = (e, n) => `${edges.indexOf(e)}|${n.id}`;
  // At every junction the pair of arms that carry on into each other.
  for (const [n, l] of at) { if (door(n)) continue; const c = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { if (l[i] === l[j] || !!l[i].o.q !== !!l[j].o.q) continue; let d = Math.abs(dir(l[i], n) - dir(l[j], n)); d = Math.PI - Math.min(d, 2 * Math.PI - d); const same = l[i].type === l[j].type, wide = same && l[i].type === 'highway' && l.filter((e) => e.type === 'highway').length === 2; if (d < (wide ? 2.2 : same ? 1.75 : 0.9) && (l.length === 2 || wide || d < 1.25)) c.push([order.indexOf(l[i].type) + order.indexOf(l[j].type) + (same ? 0 : 1.5) + d, l[i], l[j]]); } c.sort((a, b) => a[0] - b[0]); const used = new Set(); for (const [, e, f] of c) { if (used.size || e.a === e.b || f.a === f.b) break; used.add(e); link.set(key(e, n), f); link.set(key(f, n), e); } }
  const chains = []; for (const t of order) for (const e0 of edges) {
    if (e0.type !== t || done.has(e0) || e0.a === e0.b) continue; let l = [[e0, false]]; done.add(e0); for (const side of [1, 0]) { let [e, turn] = side ? l[l.length - 1] : l[0], n = side ? (turn ? e.a : e.b) : turn ? e.b : e.a; for (;;) { const f = link.get(key(e, n)); if (!f || done.has(f)) break; done.add(f); const rev = side ? f.b === n : f.a === n; if (side) l.push([f, rev]); else l.unshift([f, rev]); n = f.a === n ? f.b : f.a; e = f; } } chains.push(l);
  }
  for (const l of chains) {
    const p = [], mark = [], hold = [], R = [], cap = [];
    l.forEach(([e, rev], i) => { const r = rev ? [...e.raw].reverse() : e.raw, L = r.length - 1, a = p.length ? p.length - 1 : 0; r.forEach((q, k) => { if (p.length && !k) return; p.push([q[0], q[1]]); const [r0, c0] = lim[e.type] || TOWN[e.type]; R.push(r0); cap.push(c0); const t = rev ? 1 - k / L : k / L; hold.push((e.deck || []).some((d) => t > d.t0 - 0.02 && t < d.t1 + 0.02)); }); mark.push([a, p.length - 1]); void i; });
    // A named end meets the road of the next map: it keeps its place and its direction.
    const n = p.length, first = l[0][1] ? l[0][0].b : l[0][0].a, last = l[l.length - 1][1] ? l[l.length - 1][0].a : l[l.length - 1][0].b; for (const [q, i, s] of [[first, 0, 1], [last, n - 1, -1]]) for (let k = 0; k <= (door(q) ? 6 : 0); k++) if (i + s * k >= 0 && i + s * k < n) hold[i + s * k] = true;
    relax(p, R, cap, hold, room); l.forEach(([e, rev], i) => { const [a, b] = mark[i], r = p.slice(a, b + 1).map((q) => [q[0], q[1]]); e.raw = rev ? r.reverse() : r; const m = rev ? e.a : e.b; if (i < l.length - 1) { m.x = p[b][0]; m.z = p[b][1]; } });
  }
  // The other arms of a junction that moved come along with it.
  for (const e of edges) { const L = e.raw.length - 1; for (const [n, i0, s] of [[e.a, 0, 1], [e.b, L, -1]]) { const q = e.raw[i0], dx = n.x - q[0], dz = n.z - q[1]; if (Math.abs(dx) + Math.abs(dz) < 0.01) continue; const m = Math.max(1, Math.min(L, Math.round(Math.max(60, Math.hypot(dx, dz) * 2.2) / H))); for (let k = 0; k <= m; k++) { const f = 1 - k / m, w = f * f * (3 - 2 * f), r = e.raw[i0 + s * k]; if (k === L) continue; r[0] += dx * w; r[1] += dz * w; } } const s = along(e.raw); e.len = s[s.length - 1]; }
  return edges;
}
