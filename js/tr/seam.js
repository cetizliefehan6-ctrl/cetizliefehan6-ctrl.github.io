// Where two maps meet. Every map is a square; the last strip of 96 metres belongs to the neighbour. Both maps draw the ground up to that line,
// so the ground and the road have to be the same on it. What a town looks like along its own edge is measured once and kept in maps/gecitler.json;
// the country road between two towns takes it over at both of its ends.
import { clamp, lerp } from '../util.js';

export const PLANE = 1440;
export const SIDE = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] };
export const sideOf = ([x, z]) => (Math.abs(x) >= Math.abs(z) ? (x > 0 ? 'e' : 'w') : z > 0 ? 's' : 'n');
// The right hand of somebody who drives out.
export const rightOf = (o) => [-o[1], o[0]];
// Where the heights along the edge are taken: every eight metres near the road, every forty further out.
export const LAT = []; for (let k = -100; k <= 100; k++) { const a = Math.abs(k); LAT.push(Math.sign(k) * (a <= 40 ? a * 8 : 320 + (a - 40) * 40)); }

// The point at which the road of an exit crosses the line: place, height, slant, kind of road.
export function crossing(net, x) {
  const n = net.nodes.get(x.node), q = n?.edges[0]; if (!q) return null; const e = q.e, o = SIDE[sideOf(x.at)], r = rightOf(o), out = (i) => e.x[i] * o[0] + e.z[i] * o[1], N = e.n, at = (i) => (q.end ? N - 1 - i : i);
  for (let i = 1; i < N; i++) { const a = at(i - 1), b = at(i), u = out(a), v = out(b); if (v > PLANE || u < PLANE) continue; const t = (u - PLANE) / (u - v || 1), px = lerp(e.x[a], e.x[b], t), pz = lerp(e.z[a], e.z[b], t), dx = e.x[a] - e.x[b], dz = e.z[a] - e.z[b], f = dx * o[0] + dz * o[1]; return { x: px, z: pz, y: lerp(e.y[a], e.y[b], t), l: px * r[0] + pz * r[1], tan: (dx * r[0] + dz * r[1]) / (f || 1), type: e.type, side: sideOf(x.at), o, r, e, q, d: (i - 1 + t) * e.ds }; }
  return null;
}
// The heights along the line, from left to right as seen on the way out.
export function edgeLine(land, c) { return LAT.map((l) => land(c.o[0] * PLANE + c.r[0] * (c.l + l), c.o[1] * PLANE + c.r[1] * (c.l + l))); }

/* ---------- the table ---------- */
const enc = (v) => { const n = clamp(Math.round((v + 40) * 9), 0, 8099); return String.fromCharCode(35 + Math.floor(n / 90), 35 + (n % 90)); };
export const pack = (a) => a.map(enc).join('').replace(/\\/g, '~');
const unpack = (s) => { const q = s.replace(/~/g, '\\'), a = new Float32Array(q.length / 2); for (let i = 0; i < a.length; i++) a[i] = ((q.charCodeAt(2 * i) - 35) * 90 + q.charCodeAt(2 * i + 1) - 35) / 9 - 40; return a; };
let known = null; export const gates = () => (known ||= fetch('./maps/gecitler.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { known = null; throw e; }));
// One end as the country road needs it. `mirror` turns it round, for a road that carries straight on from another one.
export function gateOf(row, mirror = false) {
  const h = unpack(row.h), n = LAT.length, H = (l) => { l = clamp(l, LAT[0], LAT[n - 1]); let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (LAT[m] <= l) lo = m; else hi = m; } return lerp(h[lo], h[hi], (l - LAT[lo]) / (LAT[hi] - LAT[lo])); }, f = mirror ? -1 : 1, at = (l) => H(l * f), sea = [];
  // Stretches of water along the line, as pairs of distances.
  let a = null; for (let i = 0; i < n; i++) { const l = f > 0 ? LAT[i] : -LAT[n - 1 - i], w = at(l) < -0.15; if (w && a === null) a = l; if (!w && a !== null) { if (l - a > 30) sea.push([a, l]); a = null; } } if (a !== null) sea.push([a, LAT[n - 1]]);
  return { y: row.y, tan: row.t * (mirror ? 1 : 1), type: row.k, h: at, sea };
}
export async function gate(town, to, mirror = false) { const G = await gates(), row = G[town]?.[to]; return row ? gateOf(row, mirror) : null; }

/* ---------- how one map lies beside the other ---------- */
// `c` is the crossing in the map one is in, `d` the crossing of the same road in the next one. Answers how a point of the next map is found in this one.
export function joint(c, d) {
  const vx = -d.o[0], vz = -d.o[1], cs = Math.round(vx * c.o[0] + vz * c.o[1]), sn = Math.round(vz * c.o[0] - vx * c.o[1]); // quarter turns only
  return turned(cs, sn, c.x - (d.x * cs + d.z * sn), c.z - (-d.x * sn + d.z * cs));
}
export function turned(cs, sn, x, z) { return { cs, sn, x, z, yaw: Math.atan2(sn, cs), to: (p) => [p[0] * cs + p[1] * sn + x, -p[0] * sn + p[1] * cs + z], dir: (p) => [p[0] * cs + p[1] * sn, -p[0] * sn + p[1] * cs] }; }
export const inverse = (T) => turned(T.cs, -T.sn, -(T.x * T.cs - T.z * T.sn), -(T.x * T.sn + T.z * T.cs));
