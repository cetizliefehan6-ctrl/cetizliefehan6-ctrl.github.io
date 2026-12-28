// The country road at its real length. The real line between two towns is cut into stretches of 2880 metres (maps/yol-*.json); each one is a map of its own, and
// one drives from one into the next without noticing (akis.js). Bends, climbs, the hills and valleys on both sides, the shore, tunnels, rivers and villages are
// where they really are. Made from OpenStreetMap (ODbL, through Overture Maps) and open terrain tiles.
import { roadById, roadOf } from './atlas.js';
import { fbm, ridge, smoothstep } from './land.js';
import { smooth } from './kit.js';
import { gentle } from './viraj.js';
import { PLANE, gateOf } from './seam.js';
import { dress, legs, LOOK, seed, wetAt, square } from './corridor.js';
import { RNG, clamp, lerp } from '../util.js';

const SIGNS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== '\\' && c !== '"'), NC = SIGNS.length, VAL = new Map(SIGNS.map((c, i) => [c, i]));
const one = (s) => Array.from(s, (c) => VAL.get(c)), two = (s) => { const a = new Float32Array(s.length / 2); for (let i = 0; i < a.length; i++) a[i] = VAL.get(s[2 * i]) * NC + VAL.get(s[2 * i + 1]); return a; };
// How far to the side the ground was measured.
const LATS = [0, 60, 170, 380, 800, 1400, 2600, 5000], X0 = -PLANE, SPAN = 2 * PLANE;
const files = new Map(), fileOf = (r) => `./maps/yol-${r.f}.json`;
export function roadFile(r) { const u = fileOf(r); let p = files.get(u); if (!p) { p = fetch(u).then((q) => { if (!q.ok) throw new Error(`${u} ${q.status}`); return q.json(); }).catch((e) => { files.delete(u); throw e; }); files.set(u, p); if (files.size > 5) files.delete(files.keys().next().value); } return p; }
export const pieces = (r) => r.n || 1;
// Which way a map id points: `yol:<road>@<number>`.
export function readId(id) { const m = /^yol:([^@]+)(?:@(\d+))?$/.exec(id); if (!m) return null; const r = roadById(m[1]); return r ? { r, i: Math.min(+(m[2] || 0), pieces(r) - 1) } : null; }
export const pieceId = (r, i) => `yol:${r.id}@${i}`;
export const firstFrom = (r, town) => pieceId(r, r.a.id === town ? 0 : pieces(r) - 1);
// The edge of a town where a road leaves it, as measured beforehand.
export async function gate(town, to, mirror = false) { const r = roadOf(town, to); if (!r) return null; const D = (await roadFile(r))[r.id], row = D && (r.a.id === town ? D.ga : D.gb); return row ? { ...gateOf(row, mirror), town: true } : null; }

const at = (a, n) => (u) => { u = clamp(u, 0, 1) * (n - 1); const i = Math.min(n - 2, Math.floor(u)), f = u - i; return [i, f]; };
// A row of values along the stretch: soft between the samples, level at both ends.
const soft = (a) => { const n = a.length, q = at(a, n); return (x) => { const [i, f] = q((x - X0) / SPAN), p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(n - 1, i + 2)], m1 = i ? (p2 - p0) / 2 : 0, m2 = i < n - 2 ? (p3 - p1) / 2 : 0, f2 = f * f, f3 = f2 * f; return p1 * (2 * f3 - 3 * f2 + 1) + m1 * (f3 - 2 * f2 + f) + p2 * (3 * f2 - 2 * f3) + m2 * (f3 - f2); }; };
// The ground beside the road, relative to the road: real heights, pressed together a little so that a wall of 900 metres still fits into the picture.
function sides(s) {
  const v = one(s), L = LATS.length - 1, up = (h) => (h > 0 ? 250 * (1 - Math.exp(-h / 330)) : 46 * (Math.exp(h / 80) - 1)), T = [0, 1].map((sd) => Array.from({ length: 7 }, (_, k) => Float32Array.from([0, ...Array.from({ length: L }, (_, l) => up(14 * Math.sinh((v[(k * 2 + sd) * L + l] - NC / 2) / 8.6)))])));
  return (x, e) => { const t = T[e > 0 ? 0 : 1], d = Math.min(Math.abs(e), 4999), u = clamp((x - X0) / SPAN, 0, 1) * 6, i = Math.min(5, Math.floor(u)), f0 = u - i, f = f0 * f0 * (3 - 2 * f0); let l = 0; while (l < L - 1 && LATS[l + 1] <= d) l++; const g0 = (d - LATS[l]) / (LATS[l + 1] - LATS[l]), g = g0 * g0 * (3 - 2 * g0); return lerp(lerp(t[i][l], t[i][l + 1], g), lerp(t[i + 1][l], t[i + 1][l + 1], g), f); };
}
// One end of a stretch as the next one needs it: from left to right as somebody sees it who drives in there. `f` is 1 for the end where the numbers grow.
function inner(c, f, main) {
  const k = f > 0 ? 1 : 0, y = two(c.y)[k ? 12 : 0] / 20, S = sides(c.s), W = c.w ? one(c.w) : null, wet = (sd) => { const v = W ? W[(k ? 24 : 0) + sd] * 30 : 9999; return v < 2590 ? v : 9999; }, x = k ? PLANE : -PLANE, sea = [], r = wet(f > 0 ? 1 : 0), l = wet(f > 0 ? 0 : 1); if (r < 9000) sea.push([r, 2760]); if (l < 9000) sea.push([-2760, -l]);
  return { y, tan: 0, type: main, h: (q) => y + S(x, f > 0 ? -q : q), sea };
}

// The end of stretch `i` that lies towards a town, for the stretch of another road that goes on there instead.
export async function turnOff(r, i, town) { const D = (await roadFile(r))[r.id], b = r.b.id === town, e = inner(D.c[i], b ? 1 : -1, r.k !== 'd' ? 'highway' : 'rural'); return { ...e, h: (l) => e.h(-l), sea: e.sea.map(([u, v]) => [-v, -u]) }; }

export async function stretch(r, i, ends = {}) {
  const D = (await roadFile(r))[r.id]; if (!D) return null; const N = D.c.length; i = clamp(i, 0, N - 1); const c = D.c[i], motor = r.k !== 'd', main = motor ? 'highway' : 'rural', first = i === 0, last = i === N - 1, J = { a: ends.a || (first ? await gate(r.a.id, r.b.id) : inner(c, -1, main)), b: ends.b || (last ? await gate(r.b.id, r.a.id) : inner(c, 1, main)) }; const wide = (e) => !motor && e?.type === 'highway'; return build(r, i, N, D, c, J, { motor, main, first: first || !!ends.a, last: last || !!ends.b, start: first, stop: last, wide: [first || wide(J.a), last || wide(J.b)] });
}

// `first` and `last`: something else than the next stretch lies there, a town or another road; `start` and `stop`: it is a town.
function build(r, i, N, D, c, J, { motor, main, first, last, start, stop, wide }) {
  const s = (seed(r.id) + i * 389) % 9973, rng = new RNG(s + 3), g0 = (i + 0.5) / N, A = LOOK[g0 < 0.5 ? r.a.r : r.b.r], o1 = (seed(r.id) % 997) * 0.37 + i * 7.3, SH = sides(c.s);
  // The line. At a town the road takes over place and direction of the road that comes out of it.
  const z = two(c.z), line = [[-1466, z[0] / 3 - 1200], ...Array.from(z, (v, k) => [X0 + (SPAN * k) / 36, v / 3 - 1200]), [1466, z[36] / 3 - 1200]]; square(line, { a: first ? J.a : null, b: last ? J.b : null }); const P = gentle(smooth(line), motor ? [430, 260] : [150, 130], 74);
  const roadZ = (x) => { if (x <= P[0][0]) return P[0][1]; let lo = 0, hi = P.length - 1; if (x >= P[hi][0]) return P[hi][1]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= x) lo = m; else hi = m; } return lerp(P[lo][1], P[hi][1], clamp((x - P[lo][0]) / (P[hi][0] - P[lo][0] || 1), 0, 1)); };
  // Heights of the road; towards a town they lead to the height of its last street.
  const H0 = soft(two(c.y).map((v) => v / 20)), da = first && J.a ? J.a.y - H0(-PLANE) : 0, db = last && J.b ? J.b.y - H0(PLANE) : 0, H = (x) => H0(x) + da * smoothstep(420, -1420, x) + db * smoothstep(-420, 1420, x);
  // Water: a shore on one side or both, or a strait and a reservoir that is crossed on a bridge.
  const sea = [], W = c.w ? one(c.w).map((v) => v * 30) : null, cross = c.o && c.o[1] - c.o[0] > 260 ? [Math.max(-1330, c.o[0] + 60), Math.min(1330, c.o[1] - 60)] : null, edge = [0, 1].map((sd) => {
    if (!W || cross) return null; const v = Array.from({ length: 13 }, (_, k) => W[2 * k + sd]); if (Math.min(...v) > 2300) return null; const f0 = soft(v.map((q) => (q > 2580 ? 3300 : q))), sg = sd ? -1 : 1, calm = (x) => smoothstep(20, 300, PLANE - Math.abs(x)), wa = first && J.a ? wetAt(J.a, 'a', sg) : 0, wb = last && J.b ? wetAt(J.b, 'b', sg) : 0, f = (x) => { const e = x < 0 ? wa : wb, w = e ? 1 - smoothstep(24, 430, PLANE - Math.abs(x)) : 0; return Math.max(motor ? 40 : 30, w > 0 ? lerp(f0(x), e, w) : f0(x)); };
    const pts = []; for (let x = -6000; x <= 6000; x += x > -1700 && x < 1700 ? 60 : 700) pts.push([x, roadZ(x) + sg * (f(x) + calm(x) * (13 * Math.sin(x / 97 + s * 2) + 9 * Math.sin(x / 41 + s)))]); sea.push([...pts, [6000, sg * 7000], [-6000, sg * 7000]]); return f;
  });
  if (cross) { const l = [], q = [], far = (v, z2) => v + (22 * Math.sin(z2 / 210) + 14 * Math.sin(z2 / 83)) * smoothstep(60, 400, Math.abs(z2)); for (let z2 = -6000; z2 <= 6000; z2 += Math.abs(z2) < 1700 ? 80 : 700) { l.push([far(cross[0], z2), z2]); q.push([far(cross[1], z2 + 900), z2]); } sea.push([...l, ...q.reverse()]); }
  const room = (x, j) => (edge[j] ? Math.min(edge[j](x - 200), edge[j](x), edge[j](x + 200)) : 1e4), free = (x) => (room(x, 0) >= 470 ? (room(x, 1) >= 470 ? 0 : 1) : room(x, 1) >= 470 ? -1 : null);
  // Tunnels: a long one is driven as a gallery on each of its stretches, because a map cannot end inside a mountain.
  const tun = []; for (const [n, a, b] of c.t || []) { const x0 = Math.max(a, -1060), x1 = Math.min(b, 1060); if (x1 - x0 < 90 || (cross && x1 > cross[0] - 200 && x0 < cross[1] + 200)) continue; const half = Math.min((x1 - x0) / 2, 520), x = (x0 + x1) / 2; if (tun.some((q) => Math.abs(q.x - x) < q.half + half + 260)) continue; tun.push({ n, x, half }); }
  const rivers = [], rv = []; for (const [n, x, km] of c.r || []) { if (Math.abs(x) > 1130 || cross || tun.some((q) => Math.abs(q.x - x) < q.half + 200)) continue; const w = km > 500 ? 32 : km > 150 ? 22 : 13, a = roadZ(x), k = rng.range(-90, 90); rv.push({ n, x, w }); rivers.push({ w, pts: [[x + k * 2.4, -3000], [x + k * 1.7, a - 1100], [x - k * 0.7, a - 420], [x, a], [x + k * 0.8, a + 420], [x - k * 1.2, a + 1100], [x - k * 2, 3000]] }); }
  // Villages at their real place; the ones further away only have a sign.
  const far = (x) => tun.every((q) => Math.abs(q.x - x) > q.half + (motor ? 320 : 210)) && rv.every((q) => Math.abs(q.x - x) > (motor ? 260 : 210) + q.w) && (!cross || x < cross[0] - 330 || x > cross[1] + 330), V = [], names = [];
  for (const [n, x0, pop, lat] of c.p || []) { let ok = false; if (V.length < 2 && Math.abs(lat) < (pop > 3000 ? 1100 : 640)) for (const o of [0, 90, -90, 180, -180]) { const x = clamp(x0, -930, 930) + o, sd = free(x); if (Math.abs(x) > 1010 || !far(x) || sd === null || (!motor && sd !== 0) || V.some((q) => Math.abs(q.x - x) < 620) || Math.abs(roadZ(x)) > 1040) continue; V.push({ x, n, pop, sd: sd || Math.sign(lat) || 1 }); ok = true; break; } if (!ok) names.push([n, x0, lat]); }
  const Q = V.sort((a, b) => a.x - b.x).map((q, k) => { const sd = q.sd, x = q.x, zc = roadZ(x) + (motor ? sd * 235 : 0); return { id: `koy${k}`, n: [q.n, q.n], style: 'tasra', fl: q.pop > 30000 ? [2, 5] : q.pop > 6000 ? [2, 4] : [1, 2], pal: r.a.r === 'guneydogu' || r.a.r === 'dogu' ? 'mud' : 'white', trees: 0.5, rural: !motor, poly: [[x - 190, zc - 120], [x + 190, zc - 130], [x + 200, zc + 120], [x - 180, zc + 130]], c: [x, zc], sd }; });
  const inV = (x, z2) => { let d = 1e9; for (const v of Q) d = Math.min(d, Math.max(Math.abs(x - v.c[0]) - 200, Math.abs(z2 - v.c[1]) - 130)); return d; }, own = (x) => smoothstep(20, 380, PLANE - Math.abs(x)), wild = clamp((c.h - 300) / 1700, 0, 1);
  const relief = (x, z2) => { const e = z2 - roadZ(x), d = Math.abs(e), v = smoothstep(-10, 190, inV(x, z2)), k = own(x), h = SH(x, e); return Math.max(3.2, H(x) + h * smoothstep(motor ? 20 : 12, 130, d) * v + k * v * (5 * fbm(x / 300 + o1, z2 / 300, 3) * (0.25 + 0.75 * smoothstep(20, 160, d)) + smoothstep(60, 520, d) * (7 + 20 * wild + Math.min(26, Math.abs(h) * 0.16)) * fbm(x / 390 + o1 * 2, z2 / 390, 3))); };
  const km = (x) => ((i + clamp((x - X0) / SPAN, 0, 1)) / N) * r.km, deck = [], hang = {}; if (cross) { const big = cross[1] - cross[0] > 520 && !!c.o[2]; deck.push({ a: [cross[0] - 70, roadZ(cross[0] - 70)], b: [cross[1] + 70, roadZ(cross[1] + 70)], y: big ? 26 : 13, name: 'k0' }); if (big) hang.k0 = { tower: 50, half: Math.min(190, (cross[1] - cross[0]) * 0.32), col: [0.42, 0.028, 0.02] }; }
  // Boards: places, tunnels, rivers, the height of a pass, and every ten kilometres what is still ahead.
  const kind = r.k === 'o' ? 'motor' : 'state', board = []; for (const v of Q) board.push({ x: v.c[0], off: 330, lines: [v.n[1]], kind, big: true }); for (const q of tun) if (q.n) board.push({ x: q.x, off: q.half + 95, lines: [q.n], kind }); for (const q of rv) board.push({ x: q.x, off: q.w / 2 + 34, lines: [q.n], kind: 'state', small: true }); if (cross && c.o[2]) board.push({ x: (cross[0] + cross[1]) / 2, off: (cross[1] - cross[0]) / 2 + 150, lines: [c.o[2]], kind }); if (c.b && !cross) board.push({ x: (c.b[0][1] + c.b[0][2]) / 2, off: 120, lines: [c.b[0][0]], kind, small: true });
  { const hs = D.c.map((q) => q.h), top = Math.max(...hs); if (top > 1100 && c.h === top && hs.indexOf(top) === i && tun.length === 0) board.push({ x: 0, off: 0, lines: [`Rakım ${top.toLocaleString('tr-TR')} m`], kind: 'white', small: true }); }
  for (const [n, x, lat] of names) if (Math.abs(x) < 1150 && board.length < 5 && board.every((b) => Math.abs(b.x - x) > 260)) board.push({ x, off: 60, lines: [[n, `${Math.max(1, Math.round(Math.abs(lat) / 1000))} km`]], kind: 'state', small: true });
  if (i % 4 === 2 || N < 4) { const x = board.some((b) => Math.abs(b.x) < 300) ? 620 : 0, to = (t, k2) => { const l = [[t.n, `${Math.max(1, Math.round(k2))}`]]; return l; }; board.push({ x, off: 0, lines: to(r.b, r.km - km(x)), back: to(r.a, km(x)), kind }); }
  const spot = (m) => { for (let k = 0; k < 60; k++) { const x = rng.range(-1000, 1000); if (far(x) && Q.every((v) => Math.abs(v.c[0] - x) > m) && free(x) !== null) return x; } return null; }, lots = [], id0 = seed(r.id) % 7, main2 = [main]; if ((i + id0) % 8 === 4 || (N < 6 && i === N >> 1)) { const x = spot(330); if (x !== null) lots.push({ kind: 'gas', at: [x, roadZ(x) + (free(x) || 1) * 30], w: 40, d: 36, on: main2 }); } if (motor && (i + id0) % 13 === 9) { const x = spot(330); if (x !== null) lots.push({ kind: 'rest', at: [x, roadZ(x) + (free(x) || (s % 2 ? 1 : -1)) * 900], w: 92, d: 44, on: main2 }); }
  const ref = D.ref?.[0], opt = { free: motor, from: 'X_a', to: 'X_b', ...(deck.length ? { deck } : {}) }, near = (t) => (t === r.a ? start : stop), E = (t, n, l, back) => ({ at: l, node: n, from: back.id, to: [t.id], ...(near(t) ? { road: ref } : { sec: t === r.a ? i - 1 : i + 1 }), ...(near(t) && r.k === 'o' && N > 1 ? { toll: true } : {}) });
  return dress({
    id: pieceId(r, i), city: s, road: r, sec: i, secs: N, km: r.km, alt: c.h, main, n: [`${r.a.n} – ${r.b.n}`, `${r.a.n} – ${r.b.n}`], sea, rivers, beach: [6, 60, 0.13], rim: 0, quarters: Q, relief, palms: ['akdeniz', 'ege'].includes(r.a.r) && c.h < 300, solar: ['akdeniz', 'ege', 'guneydogu'].includes(r.a.r), pine: A[2], trees: 0.03, board, kmAt: (x) => Math.round(km(x)), ref,
    horizon: (x, z2) => (10 + 70 * wild) * smoothstep(1500, 3600, Math.max(Math.abs(x), Math.abs(z2))) * ridge(x / 1500 + o1, z2 / 1500, 4), forest: (x, z2) => A[1] * clamp(1.25 - Math.max(0, c.h - 1700) / 500, 0.05, 1) * (0.35 + 0.9 * smoothstep(-0.25, 0.35, fbm(x / 260 + 4, z2 / 260 + o1, 3))),
    spur: tun.length ? (x, z2) => { let h = 0; for (const q of tun) h = Math.max(h, 42 * smoothstep(q.half + 70, q.half - 52, Math.abs(x - q.x)) * smoothstep(300, 105, Math.abs(z2 - roadZ(x)))); if (h > 0 && edge.some(Boolean)) { const e = z2 - roadZ(x), f = edge[e > 0 ? 0 : 1]; if (f) h *= smoothstep(4, 50, f(x) - Math.abs(e)); } return h; } : null,
    exits: { [r.a.id]: E(r.a, 'X_a', [P[0][0], P[0][1]], r.b), [r.b.id]: E(r.b, 'X_b', [P[P.length - 1][0], P[P.length - 1][1]], r.a) },
    roads: () => [...legs(main, P, opt, ...wide), ...(motor ? Q : []).flatMap((v) => { const [x, zc] = v.c, zr = roadZ(x), a = v.sd; return [['rural', [[x, zr], [x + 14, zr + a * 70], [x + 4, zr + a * 150], [x, zc + a * 100]], { ramp: true }], ['street', [[x - 150, zc - a * 40], [x - 60, zc - a * 30], [x + 60, zc - a * 40], [x + 150, zc - a * 30]], { q: 1 }], ['street', [[x - 150, zc + a * 60], [x, zc + a * 66], [x + 150, zc + a * 60]], { q: 1 }], ['street', [[x - 120, zc - a * 60], [x - 118, zc + a * 90]], { q: 1 }], ['street', [[x + 122, zc - a * 60], [x + 120, zc + a * 90]], { q: 1 }]]; })],
    lots, landmarks: Q.map((v) => ({ k: 'mescit', at: [v.c[0] + 40, v.c[1] + v.sd * 14], yaw: 2.6, size: [16, 18] })), hang, climate: r,
  }, J, roadZ, [!!edge[0] || !!cross, !!edge[1] || !!cross]);
}
