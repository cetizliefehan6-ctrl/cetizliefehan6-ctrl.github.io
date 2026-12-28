// Turns a hand-drawn town plan into a road graph: smooth lines, junctions wherever two of them meet, no loose ends.
import { bends } from './viraj.js';
import { SpatialHash, lerp, clamp, clamp01 } from '../util.js';

const STEP = 3;
// Centripetal curve through all points, sampled every three metres.
export function smooth(P, hard = false) {
  if (P.length < 3 || hard) { const r = []; for (let i = 0; i < P.length - 1; i++) { const n = Math.max(1, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / STEP)); for (let k = 0; k < n; k++) r.push([lerp(P[i][0], P[i + 1][0], k / n), lerp(P[i][1], P[i + 1][1], k / n)]); } r.push([...P[P.length - 1]]); return r; }
  const r = [], g = (i) => (i < 0 ? [2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]] : i >= P.length ? [2 * P[P.length - 1][0] - P[P.length - 2][0], 2 * P[P.length - 1][1] - P[P.length - 2][1]] : P[i]);
  for (let i = 0; i < P.length - 1; i++) {
    const p = [g(i - 1), g(i), g(i + 1), g(i + 2)], t = [0]; for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.max(1e-3, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]))));
    const n = Math.max(1, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / STEP)), L = (a, b, ta, tb, u) => [lerp(a[0], b[0], (u - ta) / (tb - ta)), lerp(a[1], b[1], (u - ta) / (tb - ta))];
    for (let k = 0; k < n; k++) { const u = lerp(t[1], t[2], k / n), a = L(p[0], p[1], t[0], t[1], u), b = L(p[1], p[2], t[1], t[2], u), c = L(p[2], p[3], t[2], t[3], u), d = L(a, b, t[0], t[2], u), e = L(b, c, t[1], t[3], u); r.push(L(d, e, t[1], t[2], u)); }
  }
  r.push([...P[P.length - 1]]); return r;
}
export const inside = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export const lineDist = (x, z, l) => { let d = 1e9; for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(x, z, l[i - 1], l[i])); return d; };

// The streets of one quarter: two families of lines inside an outline. `bend` lets them drift like streets that grew over time.
export function quarter({ poly, at, yaw = 0, sx = 110, sz = 90, bend = 0, main = [], type = 'street', keep = () => true }) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), c = at || [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length], W = (u, v) => { const a = u + bend * Math.sin(v / 130 + c[0]), b = v + bend * Math.sin(u / 150 + c[1]); return [c[0] + a * cs + b * sn, c[1] - a * sn + b * cs]; };
  const R = Math.max(...poly.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) + 20, out = [], ok = (p) => inside(poly, p[0], p[1]) && keep(p[0], p[1]);
  const run = (f, k, ty) => { let l = []; const flush = () => { if (l.length > 9) out.push([ty, thin(l), { q: 1 }]); l = []; }; for (let t = -R; t <= R; t += 8) { const p = f(t); if (ok(p)) l.push(p); else flush(); } flush(); };
  for (let i = -Math.ceil(R / sx); i <= Math.ceil(R / sx); i++) run((t) => W(i * sx, t), i, main.includes(`u${i}`) ? 'avenue' : type); for (let j = -Math.ceil(R / sz); j <= Math.ceil(R / sz); j++) run((t) => W(t, j * sz), j, main.includes(`v${j}`) ? 'avenue' : type); return out;
}
const thin = (l) => { const r = l.filter((_, i) => i % 5 === 0); if ((l.length - 1) % 5) r.push(l[l.length - 1]); return r; };

const RANK = { street: 0, rural: 1, coast: 2, avenue: 3, highway: 4 };
// roads: [type, points, { free, from, to, deck, hard, open }]. `free` roads only meet others that say `ramp`; everything else is cut back beside them.
export function graph(roads, log = null, bend = undefined, room = null) { const g = graphing(roads, log, bend, room); for (;;) { const q = g.next(); if (q.done) return q.value; } }
export function* graphing(roads, log = null, bend = undefined, room = null) {
  const R = roads.map(([type, pts, o = {}], id) => { const p = smooth(pts, o.hard), s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { id, type, o, p, s, len: s[s.length - 1], cuts: [], hits: [] }; });
  const may = (r, q) => (r.o.free && q.o.free ? r.o.ramp || q.o.ramp : q.o.free ? r.o.ramp : r.o.free ? q.o.ramp : true), nodes = [];
  const mk = (x, z, k, o = {}) => { const n = { id: o.id || `n${nodes.length}`, x, z, y: o.y, k: 1, rank: k, name: !!o.id, up: null }; nodes.push(n); return n; }, top = (n) => { while (n.up) n = n.up; return n; };
  // The part of a road that runs over a bridge meets nothing.
  for (const r of R) r.decks = (r.o.deck || []).map((d) => { const at = (c) => { let b = 0, bd = 1e9; r.p.forEach((p, i) => { const q = Math.hypot(p[0] - c[0], p[1] - c[1]); if (q < bd) { bd = q; b = i; } }); return r.s[b]; }; const a = at(d.a), b = at(d.b); return { ...d, s0: Math.min(a, b), s1: Math.max(a, b) }; });
  const over = (r, s) => r.decks.some((d) => s > d.s0 && s < d.s1), H = new SpatialHash(24); for (const r of R) for (let i = 0; i < r.p.length; i++) H.add(r.p[i][0], r.p[i][1], { r, i });
  // Ends that stop just short of another road are led into it.
  yield 0; for (const r of R) for (const e of [0, 1]) {
    if (!e && r.id % 30 === 29) yield 0;
    if (r.o[e ? 'to' : 'from'] || (r.o.open && e)) continue; const p = e ? r.p[r.p.length - 1] : r.p[0]; let b = null, bd = r.o.q ? 74 : 34; H.each(p[0], p[1], 76, (q) => { if (q.r === r || !may(r, q.r) || (q.r.o.q && !r.o.q) || over(q.r, q.r.s[q.i])) return; const d = Math.hypot(q.r.p[q.i][0] - p[0], q.r.p[q.i][1] - p[1]) + (q.r.o.q ? 14 : 0); if (d < bd) { bd = d; b = q; } }); if (!b) continue;
    const t = b.r.p[b.i], node = mk(t[0], t[1], Math.max(RANK[r.type], RANK[b.r.type]) + (b.r.o.q ? 0 : 3)); b.r.hits.push([0, node, t]); r.ends = r.ends || []; r.ends.push([e, node]); if (Math.hypot(t[0] - p[0], t[1] - p[1]) < 1) continue; const n = Math.max(1, Math.round(bd / STEP)), add = []; for (let k = 1; k <= n; k++) add.push([lerp(p[0], t[0], k / n), lerp(p[1], t[1], k / n)]); if (e) r.p.push(...add); else r.p.unshift(...add.reverse());
    r.s = [0]; for (let i = 1; i < r.p.length; i++) r.s.push(r.s[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); r.len = r.s[r.s.length - 1];
  }
  yield 0; const H2 = new SpatialHash(12); for (const r of R) for (let i = 0; i < r.p.length - 1; i++) H2.add(r.p[i][0], r.p[i][1], { r, i });
  // An end that joined another road is a meeting for both: its place is looked up again, because leading ends together moved the lengths.
  for (const r of R) { r.decks.forEach((d) => { const at = (c) => { let b = 0, bd = 1e9; r.p.forEach((p, i) => { const q = Math.hypot(p[0] - c[0], p[1] - c[1]); if (q < bd) { bd = q; b = i; } }); return r.s[b]; }, a = at(d.a), b = at(d.b); d.s0 = Math.min(a, b); d.s1 = Math.max(a, b); }); for (const h of r.hits) if (h[2]) { let bd = 1e9; r.p.forEach((p, i) => { const q = Math.hypot(p[0] - h[2][0], p[1] - h[2][1]); if (q < bd) { bd = q; h[0] = r.s[i]; } }); } for (const [e, n] of r.ends || []) r.hits.push([e ? r.len : 0, n]); }
  yield 0; for (const r of R) for (let i = 0; i < r.p.length - 1; i++) { if (!i && r.id % 20 === 19) yield 0; const a = r.p[i], b = r.p[i + 1]; H2.each(a[0], a[1], 9, (q) => { if (q.r.id <= r.id) return; const c = q.r.p[q.i], d = q.r.p[q.i + 1], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], D = ux * vz - uz * vx; if (Math.abs(D) < 1e-6) return; const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / D, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / D; if (t < 0 || t >= 1 || u < 0 || u >= 1) return;
    const s1 = r.s[i] + t * (r.s[i + 1] - r.s[i]), s2 = q.r.s[q.i] + u * (q.r.s[q.i + 1] - q.r.s[q.i]), F = r.o.free, G = q.r.o.free; if (over(r, s1) || over(q.r, s2)) return; if (F && G && !may(r, q.r)) { log?.(`two main roads cross at ${a.map(Math.round)}`); return; } if (!may(r, q.r)) { (F ? q.r : r).cuts.push(F ? s2 : s1); return; } const n = mk(a[0] + ux * t, a[1] + uz * t, Math.max(RANK[r.type], RANK[q.r.type]) + (r.o.q && q.r.o.q ? 0 : r.o.q || q.r.o.q ? 1 : 3)); r.hits.push([s1, n]); q.r.hits.push([s2, n]); }); }
  const named = new Map(), call = (id, p) => { if (!named.has(id)) named.set(id, mk(...p, 9, { id })); return named.get(id); }; for (const r of R) { if (r.o.from) r.hits.push([0, call(r.o.from, r.p[0])]); if (r.o.to) r.hits.push([r.len, call(r.o.to, r.p[r.p.length - 1])]); }
  for (const r of R) if (r.o.open) r.hits.push([r.len, mk(...r.p[r.p.length - 1], 9)]); // a mountain road that ends at its viewpoint
  // Junctions that would touch each other become one.
  yield 0; const near = new SpatialHash(40); for (const n of nodes) near.add(n.x, n.z, n);
  for (const n of nodes) near.each(n.x, n.z, 34, (m) => { const a = top(n), b = top(m); if (a === b || Math.hypot(n.x - m.x, n.z - m.z) > 34) return; const [p, q] = a.name || (!b.name && a.rank >= b.rank) ? [a, b] : [b, a]; if (p.name && q.name) return; if (!p.name && p.rank === q.rank) { p.x = (p.x * p.k + q.x * q.k) / (p.k + q.k); p.z = (p.z * p.k + q.z * q.k) / (p.k + q.k); } p.k += q.k; q.up = p; });
  let edges = [];
  // Sorts out what makes no sense. It runs twice, because relaxing the bends moves the roads.
  function* tidy() {
    yield 0;
    // Two lines between the same junctions that run side by side are one road.
    edges = edges.filter((e, i) => !edges.some((f, j) => f !== e && ((f.a === e.a && f.b === e.b) || (f.a === e.b && f.b === e.a)) && Math.hypot(f.raw[f.raw.length >> 1][0] - e.raw[e.raw.length >> 1][0], f.raw[f.raw.length >> 1][1] - e.raw[e.raw.length >> 1][1]) < 40 && (RANK[f.type] > RANK[e.type] || (f.type === e.type && j < i))));
    yield 0;
    // A side street that only runs along a bigger road is left out.
    { const B = new SpatialHash(40); for (const e of edges) if (!e.o.q) for (let i = 0; i < e.raw.length; i += 3) B.add(e.raw[i][0], e.raw[i][1], e.raw[i]); edges = edges.filter((e) => { if (!e.o.q) return true; let n = 0, m = 0; for (let i = 0; i < e.raw.length; i += 3) { m++; let hit = false; B.each(e.raw[i][0], e.raw[i][1], 33, (p) => { if (!hit && Math.hypot(p[0] - e.raw[i][0], p[1] - e.raw[i][1]) < 33) hit = true; }); if (hit) n++; } return n / m < 0.72; }); }
    yield 0;
    // No side street leaves a junction almost alongside another road.
    { const at = new Map(), dir = (e, n) => { const r = e.raw, l = r.length, a = e.a === n ? r[0] : r[l - 1], b = e.a === n ? r[Math.min(8, l - 1)] : r[Math.max(0, l - 9)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }; for (const e of edges) for (const n of [e.a, e.b]) { if (!at.has(n)) at.set(n, []); at.get(n).push(e); } const bad = new Set(); for (const [n, l] of at) for (const e of l) for (const f of l) { if (e === f || bad.has(e) || bad.has(f)) continue; let d = Math.abs(dir(e, n) - dir(f, n)); d = Math.min(d, Math.PI * 2 - d); if (d > 0.6) continue; if (e.o.q && (!f.o.q || e.len <= f.len)) bad.add(e); } edges = edges.filter((e) => !bad.has(e)); }
    yield 0;
    // Loose ends and anything that is cut off from the main net are dropped.
    for (let again = true; again;) { again = false; const deg = new Map(); for (const e of edges) for (const n of [e.a, e.b]) deg.set(n, (deg.get(n) || 0) + 1); const l = edges.filter((e) => e.o.open || ((deg.get(e.a) > 1 || e.a.name) && (deg.get(e.b) > 1 || e.b.name))); if (l.length < edges.length) { again = true; edges = l; } }
    { const adj = new Map(); for (const e of edges) for (const [n, m] of [[e.a, e.b], [e.b, e.a]]) { if (!adj.has(n)) adj.set(n, []); adj.get(n).push(m); } let best = new Set(); const seen = new Set(); for (const n of adj.keys()) { if (seen.has(n)) continue; const s = new Set([n]), st = [n]; while (st.length) for (const m of adj.get(st.pop())) if (!s.has(m)) { s.add(m); st.push(m); } for (const m of s) seen.add(m); if (s.size > best.size) best = s; } const n0 = edges.length; edges = edges.filter((e) => best.has(e.a)); if (log && edges.length < n0) log(`${n0 - edges.length} roads without a connection dropped`); }
    yield 0;
    // A junction with only two arms of the same road is no junction.
    for (let again = true; again;) { again = false; const at = new Map(); for (const e of edges) for (const n of [e.a, e.b]) { if (!at.has(n)) at.set(n, []); at.get(n).push(e); } for (const [n, l] of at) { if (l.length !== 2 || n.name || l[0] === l[1] || l[0].type !== l[1].type || l[0].deck || l[1].deck) continue; const [e, f] = l, A = e.b === n ? e.raw : [...e.raw].reverse(), a = e.b === n ? e.a : e.b, B = f.a === n ? f.raw : [...f.raw].reverse(), b = f.a === n ? f.b : f.a; if (a === b) continue; edges = edges.filter((q) => q !== e && q !== f); edges.push({ type: e.type, a, b, raw: [...A, ...B.slice(1)], len: e.len + f.len, s0: 0, o: e.o }); again = true; break; } }
  }
  yield 0;
  for (const r of R) {
    r.hits.sort((a, b) => a[0] - b[0]); for (let i = 0; i < r.hits.length - 1; i++) {
      const [s0, m0] = r.hits[i], [s1, m1] = r.hits[i + 1], a = top(m0), b = top(m1); if (a === b || r.cuts.some((c) => c > s0 && c < s1)) continue; const raw = [], L = s1 - s0, w = Math.min(60, L * 0.45), pt = (s) => { let i2 = 0; { let lo = 0, hi = r.s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.s[m] <= s) lo = m; else hi = m; } i2 = lo; } const t = clamp01((s - r.s[i2]) / (r.s[i2 + 1] - r.s[i2] || 1)); return [lerp(r.p[i2][0], r.p[i2 + 1][0], t), lerp(r.p[i2][1], r.p[i2 + 1][1], t)]; };
      const A = pt(s0), B = pt(s1), n = Math.max(2, Math.round(L / STEP)); for (let k = 0; k <= n; k++) { const s = s0 + (L * k) / n, p = pt(s), ka = clamp(1 - (s - s0) / w, 0, 1), kb = clamp(1 - (s1 - s) / w, 0, 1), fa = ka * ka * (3 - 2 * ka), fb = kb * kb * (3 - 2 * kb); raw.push([p[0] + (a.x - A[0]) * fa + (b.x - B[0]) * fb, p[1] + (a.z - A[1]) * fa + (b.z - B[1]) * fb]); }
      const deck = r.decks.filter((d) => d.s0 >= s0 - 1 && d.s1 <= s1 + 1).map((d) => ({ y: d.y, name: d.name, t0: (d.s0 - s0) / L, t1: (d.s1 - s0) / L })); edges.push({ type: r.type, a, b, raw, len: L, s0, o: r.o, deck: deck.length ? deck : null });
    }
  }
  yield* tidy();
  yield 0; bends(edges, bend, room); yield 0;
  // A side street that a wide road now runs over is left out; its neighbours stay.
  { const B = new SpatialHash(24); for (const e of edges) if (!e.o.q) for (let i = 1; i < e.raw.length; i++) B.add(e.raw[i][0], e.raw[i][1], [e, i]); const cut = (a, b, c, d) => { const D = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!D) return false; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / D; return t > 0 && t < 1 && u > 0 && u < 1; }; edges = edges.filter((e) => { if (!e.o.q) return true; for (let i = 1; i < e.raw.length; i++) { let bad = false; B.each(e.raw[i][0], e.raw[i][1], 22, ([f, j]) => { if (!bad && f.a !== e.a && f.a !== e.b && f.b !== e.a && f.b !== e.b && cut(e.raw[i - 1], e.raw[i], f.raw[j - 1], f.raw[j])) bad = true; }); if (bad) return false; } return true; }); }
  yield* tidy();
  const used = new Set(edges.flatMap((e) => [e.a, e.b])); return { nodes: [...used], edges, roads: R };
}
export const check = (g) => { const w = [], at = new Map(); for (const e of g.edges) { if (e.len < 38) w.push(`short ${Math.round(e.len)} m at ${Math.round(e.a.x)},${Math.round(e.a.z)}`); const r = e.raw, n = r.length; for (const [q, a, b] of [[e.a, r[0], r[Math.min(4, n - 1)]], [e.b, r[n - 1], r[Math.max(0, n - 5)]]]) { if (!at.has(q)) at.set(q, []); at.get(q).push([Math.atan2(b[1] - a[1], b[0] - a[0]), e.type]); } } for (const [n, l] of at) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { let d = Math.abs(l[i][0] - l[j][0]); d = Math.min(d, Math.PI * 2 - d); if (d < 0.6) w.push(`sharp ${Math.round(d * 57)}° ${l[i][1]}/${l[j][1]} at ${Math.round(n.x)},${Math.round(n.z)}`); } return w; };
