// Road network: a graph of nodes and splines that drives the road mesh, the terrain cut, traffic lanes and route finding.
import * as THREE from 'three';
import { CITY_Y } from './config.js';
import { splitPosts } from './cull.js';
import { clamp, joinStill, lerp, SpatialHash } from './util.js';
import { landHeight, spur, baseHeight, cityDist, shoreDist } from './terrain.js';
import { zoneDefs } from './places.js';
import { patch, M, TX, shared } from './materials.js';
import { roadTexture } from './textures.js';
import { MAP, HOME, exitsNow } from './tr/active.js';
import { crossing } from './tr/seam.js';

export const SPEC = {
  avenue:  { w: 16,   lanes: 2, laneW: 3.5, median: 0.6, speed: 15, grade: 0.06, walk: true },
  street:  { w: 12.4, lanes: 1, laneW: 3.5, median: 0,   speed: 12, grade: 0.06, walk: true },
  highway: { w: 22,   lanes: 2, laneW: 3.8, median: 2.4, speed: 28, grade: 0.05 },
  rural:   { w: 9.4,  lanes: 1, laneW: 3.7, median: 0,   speed: 17, grade: 0.12 },
  coast:   { w: 10.4, lanes: 1, laneW: 3.9, median: 0,   speed: 19, grade: 0.06 },
};
export const laneOffset = (spec, i) => spec.median / 2 + spec.laneW * (i + 0.5);
const STEP = 4;

export const GX = [-360, -240, -120, 0, 120, 240, 360];
export const RX = [-980, -860, -740, -620], RZ = [-240, -120, 0, 120, 240];

const NODES = {
  CW: [-430, 764], HA: [-505, 240], HW: [-500, 0], HR: [-470, -390], HM: [-260, -520], HN: [0, -535], HF: [980, -250], HE: [975, 0], HL: [955, 330], CE: [800, 755],
  CP: [360, 782], CI: [240, 780], CS: [0, 772], CJ: [-240, 772], CR: [-700, 695], SUM: [-10, -1080], MF: [700, -810], FN: [1090, -560], FE: [1130, 0],
};
const ROUTES = [
  ['highway', ['CW', [-505, 620], [-520, 430], 'HA', [-500, 120], 'HW', [-500, -130], [-505, -270], 'HR', [-385, -480], 'HM', [-130, -533], 'HN', [200, -535], [420, -522], [620, -500], [800, -455], [925, -375], 'HF', [992, -120], 'HE', [965, 165], 'HL', [930, 500], [875, 645], 'CE']],
  ['coast', ['CE', [700, 763], [600, 766], [480, 777], 'CP', 'CI', [120, 776], 'CS', [-120, 775], 'CJ', [-340, 770], 'CW', [-560, 748], 'CR', [-850, 638], [-1000, 585], [-1120, 490], [-1200, 355], [-1232, 200], [-1200, 70], [-1110, 6], 'r_0_2']],
  ['avenue', ['r_3_2', 'HW', 'c_0_3', 'c_1_3', 'c_2_3', 'c_3_3', 'c_4_3', 'c_5_3', 'c_6_3', [500, 0], [620, 0], [760, 0], 'HE']],
  ['avenue', ['HN', 'c_3_0', 'c_3_1', 'c_3_2', 'c_3_3', 'c_3_4', 'c_3_5', 'c_3_6', [0, 560], 'CS']],
  ['street', ['c_1_6', [-240, 560], 'CJ']], ['street', ['c_5_6', [240, 570], 'CI']], ['street', ['c_0_5', 'HA']], ['street', ['c_1_0', 'HM']],
  ['rural', ['r_2_0', [-735, -320], [-630, -385], 'HR']], ['rural', ['r_2_4', [-750, 360], [-745, 520], [-712, 620], 'CR']],
  ['rural', ['HM', [-292, -610], [-385, -688], [-440, -760], [-370, -822], [-240, -800], [-120, -775], [-52, -822], [-100, -888], [-225, -905], [-330, -932], [-352, -1002], [-262, -1050], [-140, -1040], 'SUM', [120, -1092], [240, -1046], [272, -960], [246, -882], [330, -828], [460, -850], [580, -850], 'MF', [820, -765], [970, -690], 'FN', [1112, -430], [1075, -315], 'HF']],
  ['rural', ['FN', [1205, -490], [1290, -370], [1302, -210], [1235, -70], 'FE', 'HE']],
  ['rural', ['FE', [1215, 70], [1290, 190], [1290, 330], [1200, 420], [1080, 405], 'HL']],
];
for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) NODES[`c_${i}_${j}`] = [GX[i], GX[j]];
for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) NODES[`r_${i}_${j}`] = [RX[i], RZ[j]];
for (let j = 0; j < 7; j++) if (j !== 3) ROUTES.push(['street', GX.map((_, i) => `c_${i}_${j}`)]);
for (let i = 0; i < 7; i++) if (i !== 3) ROUTES.push(['street', GX.map((_, j) => `c_${i}_${j}`)]);
for (let j = 0; j < 5; j++) ROUTES.push(['street', RX.map((_, i) => `r_${i}_${j}`)]);
for (let i = 0; i < 4; i++) ROUTES.push(['street', RZ.map((_, j) => `r_${i}_${j}`)]);
// The way out to the rest of the country. It comes last, so that the numbers of the other roads stay what they were.
NODES.X_antalya = HOME.exits.antalya_serik.at; ROUTES.push(['highway', ['FE', [1240, -6], [1350, -2], 'X_antalya']]);

export class Network {
  // `whole` builds the net at once; without it the steps are taken one by one.
  constructor(whole = true) { if (whole) for (const _ of this.steps()) void _; }
  *steps() {
    this.nodes = new Map(); this.edges = []; this.hash = new SpatialHash(24); this.tunnels = []; this.bridges = [];
    if (MAP.cur) this.drawn(MAP.cur); else { for (const [id, [x, z]] of Object.entries(NODES)) this.nodes.set(id, { id, x, z, y: cityDist(x, z) < 1 ? CITY_Y : landHeight(x, z) + 0.5, edges: [], trim: 0, city: id[0] === 'c', idx: this.nodes.size });
    for (const [type, pts] of ROUTES) this.addRoute(type, pts); }
    yield 0.2; for (const n of this.nodes.values()) n.edges.sort((a, b) => a.ang - b.ang);
    this.computeTrims(); if (MAP.cur) this.level(); yield 0.4;
    for (const e of this.edges) { this.profile(e); if (e.id % 24 === 23) yield 0.5; } yield 0.6;
    for (const e of this.edges) { this.classify(e); if (e.id % 24 === 23) yield 0.7; } yield 0.8;
    this.placeLots(); yield 0.9;
    for (const e of this.edges) for (let k = 0; k < e.n; k++) this.hash.add(e.x[k], e.z[k], { e, k });
    for (const n of this.nodes.values()) {
      const ty = n.edges.map((q) => q.e.type);
      n.signal = MAP.cur ? n.edges.length >= 3 && (ty.filter((t) => t === 'avenue').length > 1 || (n.edges.length > 3 && ty.includes('coast') || ty.includes('highway') && ty.includes('avenue')) || (n.edges.length === 4 && n.idx % 3 === 0)) : n.edges.length >= 3 && (ty.includes('highway') || ty.filter((t) => t === 'avenue').length > 0 || (n.city && (GX.indexOf(n.x) + GX.indexOf(n.z)) % 2 === 0 && n.edges.length === 4));
      n.busy = new Map();
      if (n.signal) { // Opposite approaches share a phase.
        const a0 = n.edges[0].ang; for (const q of n.edges) { let d = Math.abs(((q.ang - a0) % Math.PI + Math.PI) % Math.PI); d = Math.min(d, Math.PI - d); q.phase = d < 0.7 ? 0 : 1; }
        if (!n.edges.some((q) => q.phase === 1)) n.edges[n.edges.length - 1].phase = 1;
        n.offset = (n.idx * 7.3) % 24;
      }
    }
  }
  // A drawn map brings its own junctions and lines.
  drawn(m) {
    for (const n of m.G.nodes) this.nodes.set(n.id, { id: n.id, x: n.x, z: n.z, y: m.nodeY?.(n.id) ?? n.y ?? Math.max(landHeight(n.x, n.z), 1.6) + 0.5, pin: m.nodeY?.(n.id) !== undefined, edges: [], trim: 0, city: false, exit: n.name, idx: this.nodes.size });
    for (const e of m.G.edges) { this.addEdge(e.type, e.a.id, e.b.id, e.raw); const q = this.edges[this.edges.length - 1]; q.deck = e.deck; q.o = e.o; } for (const e of this.edges) e.dead = !!e.o?.open && [e.a, e.b].some((n) => n.edges.length < 2 && !n.exit);
  }
  edgeBetween(a, b) { return this.edges.find((e) => (e.a.id === a && e.b.id === b) || (e.a.id === b && e.b.id === a)); }
  // Flat roadside plots for fuel stations and car parks. They are cut into the land together with the roads.
  placeLots() {
    this.lots = []; if (MAP.cur) { this.zones = { list: [], drives: [], gates: [], ramps: [] }; for (const l of MAP.cur.lots || []) this.lotNear(l); if (!MAP.cur.road && MAP.cur.quarters?.length) { const Q = MAP.cur.quarters, q = Q.find((x) => x.style === 'sanayi' || x.st === 'sanayi') || Q[Q.length - 1], p = q.poly || [q.p], n = this.lots.length; this.lotNear({ kind: 'belediye', at: [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length], w: 48, d: 34 }); if (!this.lots[n]) this.lotNear({ kind: 'belediye', at: [0, 0], w: 40, d: 30, on: ['street', 'avenue', 'coast', 'rural'] }); } return; }
    const def = [['gas', 'HL', 'CE', 0.45, 38, 36], ['gas', 'HW', 'HR', 0.5, 38, 36], ['gas', 'CR', 'CW', 0.5, 38, 36], ['gas', 'MF', 'FN', 0.42, 38, 36], ['gas', 'r_2_4', 'CR', 0.4, 38, 36],
      ['view', 'SUM', 'MF', 0.075, 34, 20], ['beach', 'CP', 'CI', 0.5, 40, 22], ['cape', 'CR', 'r_0_2', 0.655, 34, 20], ['lake', 'FE', 'HL', 0.33, 34, 20], ['forest', 'FN', 'FE', 0.45, 30, 20], ['villa', 'CR', 'r_0_2', 0.36, 52, 34], ['gate', 'HN', 'HF', 0.3, 60, 24], ['belediye', 'HR', 'HM', 0.5, 48, 34]];
    for (const [kind, a, b, t, w, d] of def) {
      const e = this.edgeBetween(a, b), s = e.len * t, hw = e.spec.w / 2; let best = null;
      for (const sd of [1, -1]) { const o = this.at(e, s, sd * (hw + d / 2 + 2), {}), h = landHeight(o.x, o.z), pref = kind === 'beach' ? o.z : kind === 'cape' ? -o.x : kind === 'villa' ? -Math.abs(shoreDist(o.x, o.z)) : kind === 'lake' ? -Math.hypot(o.x - 1130, o.z - 225) : -Math.abs(h - o.y); if (!best || pref > best.pref) best = { pref, o, sd }; }
      const { o, sd } = best; this.lots.push({ kind, e, s, sd, w, d, x: o.x, y: o.y, z: o.z, tx: o.tx * sd, tz: o.tz * sd, nx: -o.tz * sd, nz: o.tx * sd, yaw: Math.atan2(-o.tz * sd, o.tx * sd) });
    }
    this.zones = zoneDefs(this);
  }
  // Junctions on a hillside are pulled towards each other until every road between them can be driven: streets up to 10 percent, motorways far less.
  level() {
    const G = { street: 0.1, avenue: 0.075, coast: 0.06, rural: 0.1, highway: 0.045 }; for (let it = 0; it < 240; it++) { let worst = 0; for (const e of this.edges) { if (e.deck) continue; const run = Math.max(8, e.len - e.trimA - e.trimB - 12), max = run * G[e.type], d = e.b.y - e.a.y; if (Math.abs(d) <= max) continue; const m = (Math.abs(d) - max) * 0.5 * Math.sign(d); worst = Math.max(worst, Math.abs(m)); /* the ends that another map continues do not move */ if (e.a.pin) e.b.y -= e.b.pin ? 0 : m * 2; else if (e.b.pin) e.a.y += m * 2; else { e.a.y += m; e.b.y -= m; } } if (worst < 0.05) break; }
    for (const n of this.nodes.values()) if (!n.pin) n.y = Math.max(n.y, 1.8);
  }
  // A plot beside the nearest road of the wanted kinds, on the side where the point lies.
  lotNear({ kind, at, w = 40, d = 34, on = null, ...more }) {
    // Ground that a stadium, a castle, a big mosque or another plot needs stays free when there is another place.
    const R = Math.hypot(w, d) / 2, full = [...(MAP.cur.landmarks || []).filter((l) => ['stadium', 'castle', 'mosque'].includes(l.k)).map((l) => [l.at[0], l.at[1], Math.hypot(...(l.size || [36, 36])) / 2]), ...this.lots.map((l) => [l.x, l.z, Math.hypot(l.w, l.d) / 2])];
    let b = null, bd = 1e9; for (const e of this.edges) { if (on ? !on.includes(e.type) : e.type === 'street') continue; for (let k = 0; k < e.n; k++) { const s = k * e.ds; if (s < e.trimA + w / 2 + 6 || e.len - s < e.trimB + w / 2 + 6 || e.flag[k]) continue; const q = Math.hypot(e.x[k] - at[0], e.z[k] - at[1]); if (q >= bd) continue; const want = (at[0] - e.x[k]) * -e.tz[k] + (at[1] - e.z[k]) * e.tx[k] >= 0 ? 1 : -1, off = e.spec.w / 2 + d / 2 + 2; for (const sd of [want, -want]) { const x = e.x[k] - e.tz[k] * sd * off, z = e.z[k] + e.tx[k] * sd * off, c = q + (sd === want ? 0 : 45) + (full.some((f) => Math.hypot(f[0] - x, f[1] - z) < (f[2] + R) * 0.9) ? 4000 : 0); if (c < bd) { bd = c; b = { e, k, s, sd }; } } } } if (!b) return;
    const { e, s, sd } = b, o = this.at(e, s, sd * (e.spec.w / 2 + d / 2 + 2), {});
    this.lots.push({ kind, e, s, sd, w, d, x: o.x, y: o.y, z: o.z, tx: o.tx * sd, tz: o.tz * sd, nx: -o.tz * sd, nz: o.tx * sd, yaw: Math.atan2(-o.tz * sd, o.tx * sd), ...more });
  }
  addRoute(type, pts) {
    const P = pts.map((p) => (typeof p === 'string' ? NODES[p] : p)), curve = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'), m = P.length - 1;
    let raw = [[P[0][0], P[0][1]]], from = pts[0]; const v = new THREE.Vector3();
    for (let i = 0; i < m; i++) {
      const steps = Math.max(8, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 2));
      for (let k = 1; k <= steps; k++) { curve.getPoint((i + k / steps) / m, v); raw.push([v.x, v.z]); }
      if (typeof pts[i + 1] === 'string') { this.addEdge(type, from, pts[i + 1], raw); from = pts[i + 1]; raw = [raw[raw.length - 1]]; }
    }
  }
  addEdge(type, a, b, raw) {
    let len = 0; const cum = [0]; for (let i = 1; i < raw.length; i++) { len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]); cum.push(len); }
    const n = Math.max(4, Math.round(len / STEP) + 1), ds = len / (n - 1), e = { id: this.edges.length, type, spec: SPEC[type], a: this.nodes.get(a), b: this.nodes.get(b), n, ds, len, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), tx: new Float32Array(n), tz: new Float32Array(n), flag: new Uint8Array(n), trimA: 0, trimB: 0 };
    let j = 0;
    for (let k = 0; k < n; k++) { const s = Math.min(k * ds, len); while (j < raw.length - 2 && cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); e.x[k] = lerp(raw[j][0], raw[j + 1][0], t); e.z[k] = lerp(raw[j][1], raw[j + 1][1], t); }
    for (let k = 0; k < n; k++) { const p = Math.max(0, k - 1), q = Math.min(n - 1, k + 1), dx = e.x[q] - e.x[p], dz = e.z[q] - e.z[p], l = Math.hypot(dx, dz); e.tx[k] = dx / l; e.tz[k] = dz / l; }
    this.edges.push(e);
    e.a.edges.push({ e, end: 0, dx: e.tx[0], dz: e.tz[0], ang: Math.atan2(e.tz[0], e.tx[0]) });
    e.b.edges.push({ e, end: 1, dx: -e.tx[n - 1], dz: -e.tz[n - 1], ang: Math.atan2(-e.tz[n - 1], -e.tx[n - 1]) });
  }
  computeTrims() {
    for (const n of this.nodes.values()) for (const p of n.edges) {
      let t = 0; const hi = p.e.spec.w / 2;
      for (const q of n.edges) if (q !== p) { const hj = q.e.spec.w / 2, c = p.dx * q.dx + p.dz * q.dz, s = Math.sqrt(Math.max(0, 1 - c * c)); if (c < -0.96 && s < 0.3) continue; t = Math.max(t, (hj + hi * Math.max(c, -0.2)) / Math.max(s, 0.42)); }
      t = n.edges.length > 1 ? t + (n.city ? 5 : 7) : 0; t = Math.min(t, p.e.len * 0.42); if (p.end) p.e.trimB = t; else p.e.trimA = t;
    }
  }
  profile(e) {
    const n = e.n, y = e.y, inCity = e.a.city && e.b.city;
    if (inCity) { y.fill(CITY_Y); return; }
    for (let k = 0; k < n; k++) y[k] = Math.max(landHeight(e.x[k], e.z[k]), MAP.cur ? 1.6 : -99) + 0.5; if (e.deck) for (const d of e.deck) for (let k = Math.ceil(d.t0 * (n - 1)); k <= d.t1 * (n - 1); k++) y[k] = Math.max(y[k], d.y);
    const R = e.type === 'highway' ? 16 : e.type === 'rural' ? 7 : 11, tmp = new Float32Array(n);
    for (let it = 0; it < 3; it++) { for (let k = 0; k < n; k++) { let s = 0, w = 0; for (let q = -R; q <= R; q++) { const i = clamp(k + q, 0, n - 1), g = R + 1 - Math.abs(q); s += y[i] * g; w += g; } tmp[k] = s / w; } y.set(tmp); }
    // Keep the profile within the allowed grade: clamp it from both ends, then round it off with vertical curves.
    // The road stays flat for `w` metres beyond each junction so the smoothing never disturbs the junction itself.
    const inner = e.len - e.trimA - e.trimB, w = Math.min(e.type === 'highway' ? 34 : 24, inner * 0.2), sA = e.trimA + w + (e.a.exit ? 45 : 3), sB = e.len - e.trimB - w - (e.b.exit ? 45 : 3) /* level where the next map takes over */, kA = Math.ceil(sA / e.ds), kB = Math.floor(sB / e.ds), span = Math.max(1, (kB - kA) * e.ds), g = Math.max(e.spec.grade, (Math.abs(e.a.y - e.b.y) / span) * 1.02) * e.ds;
    for (let k = 0; k <= kA; k++) y[k] = e.a.y; for (let k = kB; k < n; k++) y[k] = e.b.y;
    for (let k = kA + 1; k < kB; k++) { const da = (k - kA) * g, db = (kB - k) * g; y[k] = clamp(y[k], Math.max(e.a.y - da, e.b.y - db), Math.min(e.a.y + da, e.b.y + db)); }
    const f = Float32Array.from(y), r = Float32Array.from(y), fwd = (q) => { for (let k = kA + 1; k < kB; k++) q[k] = clamp(q[k], q[k - 1] - g, q[k - 1] + g); }, bwd = (q) => { for (let k = kB - 1; k > kA; k--) q[k] = clamp(q[k], q[k + 1] - g, q[k + 1] + g); }; fwd(f); bwd(f); bwd(r); fwd(r); for (let k = kA + 1; k < kB; k++) y[k] = (f[k] + r[k]) / 2;
    const m = Math.max(1, Math.floor(w / e.ds / 2)); for (let it = 0; it < 2; it++) { for (let k = 0; k < n; k++) { let t = 0; for (let q = -m; q <= m; q++) t += y[clamp(k + q, 0, n - 1)]; tmp[k] = t / (2 * m + 1); } y.set(tmp); }
    for (let k = 0; k < n; k++) { const q = k * e.ds; if (q <= e.trimA + 2) y[k] = e.a.y; if (e.len - q <= e.trimB + 2) y[k] = e.b.y; }
  }
  classify(e) {
    if (e.a.city && e.b.city) return; const n = e.n, raw = new Uint8Array(n);
    for (let k = 0; k < n; k++) { const s = k * e.ds, b = baseHeight(e.x[k], e.z[k]); if (s < e.trimA + 14 || e.len - s < e.trimB + 14) continue; if (spur(e.x[k], e.z[k]) > 6 && b - e.y[k] > 9.4) raw[k] = 2; else if (e.y[k] - b > (MAP.cur && !e.deck && MAP.cur.L.river(e.x[k], e.z[k]) > 26 && MAP.cur.L.shore(e.x[k], e.z[k]) > 4 ? 12 : 4.2)) raw[k] = 1; }
    for (let k = 0; k < n;) {
      if (!raw[k]) { k++; continue; } const t = raw[k]; let q = k, gap = 0, end = k; while (q < n && gap < 5) { if (raw[q] === t) { end = q; gap = 0; } else gap++; q++; }
      if ((end - k) * e.ds > (t === 2 ? 40 : 26)) { for (let i = k; i <= end; i++) e.flag[i] = t; const sec = { edge: e, i0: k, i1: end }; if (t === 2) { sec.portals = [this.portal(e, k, 1), this.portal(e, end, -1)]; this.tunnels.push(sec); } else this.bridges.push(sec); }
      k = end + 1;
    }
  }
  portal(e, k, s) { return { x: e.x[k], y: e.y[k], z: e.z[k], dx: e.tx[k] * s, dz: e.tz[k] * s }; } // direction points into the hill
  // Position on an edge at distance s, `off` metres to the right of travel from a to b.
  at(e, s, off, o) {
    const f = clamp(s / e.ds, 0, e.n - 1.0001), i = Math.floor(f), t = f - i, j = i + 1;
    const tx = lerp(e.tx[i], e.tx[j], t), tz = lerp(e.tz[i], e.tz[j], t), l = Math.hypot(tx, tz) || 1;
    o.tx = tx / l; o.tz = tz / l; o.x = lerp(e.x[i], e.x[j], t) - o.tz * off; o.z = lerp(e.z[i], e.z[j], t) + o.tx * off; o.y = lerp(e.y[i], e.y[j], t); o.ty = (e.y[j] - e.y[i]) / e.ds; o.flag = e.flag[i]; return o;
  }
  nearest(x, z, r = 40) {
    let b = null, bd = r * r; this.hash.each(x, z, r, (q) => { const dx = q.e.x[q.k] - x, dz = q.e.z[q.k] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = q; } });
    if (!b) return r < 1200 ? this.nearest(x, z, r * 2.5) : null;
    const { e, k } = b, al = (x - e.x[k]) * e.tx[k] + (z - e.z[k]) * e.tz[k], s = clamp(k * e.ds + al, 0, e.len), side = -(x - e.x[k]) * e.tz[k] + (z - e.z[k]) * e.tx[k];
    return { e, s, side, dist: Math.sqrt(bd), y: e.y[k] };
  }
  // Shortest path between two points on the network; returns a list of [x, y, z].
  route(x0, z0, x1, z1) {
    const A = this.nearest(x0, z0), B = this.nearest(x1, z1); if (!A || !B) return [];
    const pts = [], push = (e, s0, s1) => { const d = Math.sign(s1 - s0) || 1, o = {}; for (let s = s0; d > 0 ? s < s1 : s > s1; s += d * 8) { this.at(e, s, 0, o); pts.push([o.x, o.y, o.z]); } this.at(e, s1, 0, o); pts.push([o.x, o.y, o.z]); };
    if (A.e === B.e) { push(A.e, A.s, B.s); return pts; }
    const dist = new Map(), prev = new Map(), open = []; const relax = (n, d, p) => { if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); prev.set(n, p); open.push([d, n]); } };
    relax(A.e.a, A.s, { e: A.e, s0: A.s, s1: 0, from: null }); relax(A.e.b, A.e.len - A.s, { e: A.e, s0: A.s, s1: A.e.len, from: null });
    let best = Infinity, end = null;
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i; const [d, n] = open.splice(m, 1)[0]; if (d > dist.get(n) || d >= best) continue;
      if (n === B.e.a && d + B.s < best) { best = d + B.s; end = { n, s0: 0 }; } if (n === B.e.b && d + B.e.len - B.s < best) { best = d + B.e.len - B.s; end = { n, s0: B.e.len }; }
      for (const q of n.edges) { const e = q.e, o = q.end ? e.a : e.b, c = (e.len * (20 / e.spec.speed + 0.5) / 1.5) * (e.snowed ? 9 : e.jam ? 2.6 : 1); /* works and accidents are avoided when another way is near */ relax(o, d + c, { e, s0: q.end ? e.len : 0, s1: q.end ? 0 : e.len, from: n }); }
    }
    if (!end) return []; const segs = []; for (let n = end.n; n;) { const p = prev.get(n); segs.unshift(p); n = p.from; } for (const s of segs) push(s.e, s.s0, s.s1); push(B.e, end.s0, B.s); return pts;
  }
}

/* ---------- geometry ---------- */
class Strip {
  constructor() { this.p = []; this.u = []; this.i = []; }
  // Sweeps a cross-section ([offset, height] pairs, offset to the right) along a path of {x,y,z,nx,nz,s}.
  sweep(path, prof, { us = null, vScale = 1 / 24, flip = false } = {}) {
    const b = this.p.length / 3, m = prof.length;
    for (const q of path) for (let j = 0; j < m; j++) { this.p.push(q.x + q.nx * prof[j][0], q.y + prof[j][1], q.z + q.nz * prof[j][0]); this.u.push(us ? us[j] : j / (m - 1), q.s * vScale); }
    for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = b + i * m + j, c = a + m; if (flip) this.i.push(a, c, a + 1, a + 1, c, c + 1); else this.i.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  get empty() { return this.i.length === 0; }
}
const pathOf = (net, e, s0, s1, step = STEP) => { const n = Math.max(1, Math.ceil((s1 - s0) / step)), r = []; for (let i = 0; i <= n; i++) { const o = {}, s = s0 + ((s1 - s0) * i) / n; net.at(e, s, 0, o); r.push({ x: o.x, y: o.y, z: o.z, nx: -o.tz, nz: o.tx, s, tx: o.tx, tz: o.tz }); } return r; };

export function* buildRoads(net, scene, terrain, phys) {
  const g = new THREE.Group(); scene.add(g); const mats = {}; for (const k in SPEC) { const road = k === 'street' || (k === 'rural' && !MAP.cur?.road) ? 'side' : 'main'; mats[k] = shared(`road ${k} ${road}`, () => patch(new THREE.MeshStandardMaterial({ map: roadTexture(k, SPEC[k]), roughness: 0.93 }), { key: 'road', ...M.roadPatch, road, lanes: [SPEC[k].w, SPEC[k].median / 2, SPEC[k].laneW, SPEC[k].laneW * SPEC[k].lanes] })); }
  const verge = shared('verge', () => patch(new THREE.MeshStandardMaterial({ map: TX.dirt, color: '#c4beb2', roughness: 1 }), { key: 'verge', wet: true }));
  const steel = shared('steel', () => patch(new THREE.MeshStandardMaterial({ color: '#a9adb0', metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide }), { key: 'steel', wet: true }));
  const concr = shared('concr', () => patch(new THREE.MeshStandardMaterial({ map: TX.concrete, roughness: 0.9, side: THREE.DoubleSide }), { key: 'conc2', wet: true }));
  const add = (s, m, o = {}) => { if (s.empty) return null; const q = new THREE.Mesh(s.geometry(), m); q.receiveShadow = true; q.castShadow = !!o.cast; q.matrixAutoUpdate = false; if (o.order) q.renderOrder = o.order; g.add(q); return q; };
  // A long road is given to the physics in stretches: one piece of several kilometres would hold everything up.
  const firm = function* (s, kind, w) { const n = 2400; for (let i = 0; i < s.i.length; i += n) { const I = s.i.slice(i, i + n); let lo = 1e9, hi = 0; for (const v of I) { if (v < lo) lo = v; if (v > hi) hi = v; } phys.trimesh(new Float32Array(s.p.slice(lo * 3, hi * 3 + 3)), Uint32Array.from(I, (v) => v - lo), kind); yield w; } };
  const solid = (s, kind) => { if (!s.empty) phys.trimesh(new Float32Array(s.p), new Uint32Array(s.i), kind); };
  const posts = [], walkPaths = [];
  // Behind the line where the next map takes over, the road is there for the wheels but not for the eye.
  for (const x of Object.values(exitsNow())) { const c = crossing(net, x); if (c) c.e[c.q.end ? 'cutB' : 'cutA'] = c.d; }

  for (const e of net.edges) {
    const hw = e.spec.w / 2, s0 = Math.max(e.trimA, e.cutA || 0), s1 = e.len - Math.max(e.trimB, e.cutB || 0), path = pathOf(net, e, s0, s1), inCity = e.a.city && e.b.city;
    const deck = new Strip(); deck.sweep(path, [[-hw, 0], [-hw / 2, 0], [0, 0], [hw / 2, 0], [hw, 0]], { flip: false }); const W = (e.id / net.edges.length) * 0.8; add(deck, mats[e.type]); if (deck.i.length > 2400) { yield W; yield* firm(deck, 'road', W); } else solid(deck, 'road');
    for (const t of [e.cutA && [0, s0 + 1], e.cutB && [s1 - 1, e.len]]) if (t) { const [a, b] = t; const q = pathOf(net, e, a, b), k = new Strip(); k.sweep(q, [[-hw - 4.6, -1.1], [-hw - 1.6, -0.05], [-hw, 0], [0, 0], [hw, 0], [hw + 1.6, -0.05], [hw + 4.6, -1.1]]); solid(k, 'road'); }
    // Verges fall away beside the tarmac; pavements stand proud of it.
    const runs = sections(e, s0, s1);
    for (const r of runs) {
      const p = pathOf(net, e, r.s0, r.s1);
      if (r.flag === 0) {
        if (!inCity) { const v = new Strip(); v.sweep(p, [[hw - 0.02, -0.01], [hw + 1.6, -0.05], [hw + 4.6, -1.1]], { vScale: 0.12, us: [0, 0.2, 0.6] }); v.sweep(p, [[-hw - 4.6, -1.1], [-hw - 1.6, -0.05], [-hw + 0.02, -0.01]], { vScale: 0.12, us: [0.6, 0.2, 0] }); add(v, verge); if (v.i.length > 2400) { yield W; yield* firm(v, 'verge', W); } else solid(v, 'verge'); }
        if (inCity) { // The outer edge of the city grid borders open land instead of a block.
          const o = net.at(e, e.len / 2, 20, {}), sd = Math.max(Math.abs(o.x), Math.abs(o.z)) > 362 ? 1 : (net.at(e, e.len / 2, -20, o), Math.max(Math.abs(o.x), Math.abs(o.z)) > 362 ? -1 : 0);
          if (sd) { const w = new Strip(), v = new Strip(); walk(w, p, hw, sd); add(w, M.paving); solid(w, 'walk'); if (sd > 0) v.sweep(p, [[hw + 1.6, -0.05], [hw + 4.6, -1.1]], { vScale: 0.12 }); else v.sweep(p, [[-hw - 4.6, -1.1], [-hw - 1.6, -0.05]], { vScale: 0.12 }); add(v, verge); solid(v, 'verge'); }
        }
        if (e.spec.walk && !inCity) { const w = new Strip(); for (const sd of [1, -1]) walk(w, p, hw, sd); add(w, M.paving); solid(w, 'walk'); walkPaths.push({ e, s0: r.s0, s1: r.s1 }); if (p.length > 60) yield W; }
      }
      if (r.flag === 1) { bridge(e, p, hw); yield W; }
      if (r.flag === 2) { tunnel(e, p, hw); yield W; }
    }
    if (e.type === 'highway') { // Median barrier.
      const m = new Strip(), prof = [[-0.32, 0], [-0.3, 0.12], [-0.13, 0.42], [-0.1, 0.88], [0.1, 0.88], [0.13, 0.42], [0.3, 0.12], [0.32, 0]], p = pathOf(net, e, s0 + 5, s1 - 5); m.sweep(p, prof, { flip: false }); add(m, concr, { cast: true });
      for (let i = 0; i < p.length - 1; i++) phys.wall(p[i], p[i + 1], 0, 0.3, 0.9);
    }
    if (e.len > 400) yield W; guard(e, hw, s0, s1); yield W;
  }

  function sections(e, s0, s1) { const r = []; let a = s0, f = e.flag[Math.ceil(s0 / e.ds)]; for (let k = Math.ceil(s0 / e.ds); k < e.n; k++) { const s = k * e.ds; if (s >= s1) break; if (e.flag[k] !== f) { r.push({ s0: a, s1: s, flag: f }); a = s; f = e.flag[k]; } } r.push({ s0: a, s1, flag: f }); return r.filter((q) => q.s1 - q.s0 > 0.5); }
  function walk(st, p, hw, sd) {
    const pr = [[hw, -0.05], [hw, 0.16], [hw + 0.3, 0.17], [hw + 3.2, 0.17], [hw + 3.2, -0.9]], us = [0, 0.02, 0.08, 0.8, 1.05];
    if (sd > 0) st.sweep(p, pr, { us, vScale: 0.25 }); else st.sweep(p, pr.map(([a, b]) => [-a, b]).reverse(), { us: [...us].reverse(), vScale: 0.25 });
  }
  function rail(st, p, off, sd) { st.sweep(p, [[off, 0.42], [off + 0.05 * sd, 0.5], [off, 0.58], [off + 0.05 * sd, 0.66], [off, 0.76]], { vScale: 0.25 }); for (let i = 0; i < p.length; i++) posts.push([p[i].x + p[i].nx * (off + 0.1 * sd), p[i].y, p[i].z + p[i].nz * (off + 0.1 * sd), Math.atan2(p[i].tx, p[i].tz)]); for (let i = 0; i < p.length - 1; i++) phys.wall(p[i], p[i + 1], off, 0.16, 1.7); }
  // Guard rails appear wherever the ground outside the road drops away or the road bends hard over a slope.
  function guard(e, hw, s0, s1) {
    if (e.type === 'street' || e.type === 'avenue') return; const st = new Strip(), o = {};
    for (const sd of [1, -1]) { let run = null; const flush = (s) => { if (run !== null && s - run > 10) rail(st, pathOf(net, e, run, s), sd * (hw + 0.95), sd); run = null; };
      for (let s = s0 + 2; s < s1 - 2; s += 4) { net.at(e, s, sd * (hw + 14), o); const drop = o.y - terrain.height(o.x, o.z), need = o.flag === 0 && !net.zones.gates.some((q) => Math.hypot(q[0] - o.x, q[1] - o.z) < q[2] + 14 && Math.abs(q[0] - o.x) < q[2]) && (e.type === 'highway' ? drop > 1.2 : drop > 2.4); if (need) { if (run === null) run = s; } else flush(s); } flush(s1 - 2); }
    add(st, steel, { cast: true });
  }
  function bridge(e, p, hw) {
    const d = new Strip(); d.sweep(p, [[hw, 0], [hw + 1.5, 0.18], [hw + 1.5, -1.2], [hw - 2, -2], [-hw + 2, -2], [-hw - 1.5, -1.2], [-hw - 1.5, 0.18], [-hw, 0]], { vScale: 0.12 }); add(d, concr, { cast: true }); solid(d, 'road');
    const r = new Strip(); for (const sd of [1, -1]) { r.sweep(p, [[sd * (hw + 1.2), 0.15], [sd * (hw + 1.2), 0.6], [sd * (hw + 1.5), 0.6], [sd * (hw + 1.5), 0.15]], { vScale: 0.2 }); for (let i = 0; i < p.length - 1; i++) phys.wall(p[i], p[i + 1], sd * (hw + 1.35), 0.3, 1.25); } add(r, concr, { cast: true });
    const t = new Strip(); for (const sd of [1, -1]) { t.sweep(p, [[sd * (hw + 1.35), 1.02], [sd * (hw + 1.42), 1.1], [sd * (hw + 1.35), 1.18], [sd * (hw + 1.28), 1.1], [sd * (hw + 1.35), 1.02]]); for (const q of p) posts.push([q.x + q.nx * sd * (hw + 1.35), q.y + 0.45, q.z + q.nz * sd * (hw + 1.35), 0]); } add(t, steel);
  }
  function tunnel(e, p, hw) {
    const H = 6.6, W = hw + 1.4, prof = [], us = [];
    prof.push([W, -0.3]); us.push(0); prof.push([W, 3.4]); us.push(0.2);
    for (let i = 1; i < 10; i++) { const a = (i / 10) * Math.PI; prof.push([Math.cos(a) * W, 3.4 + Math.sin(a) * (H - 3.4)]); us.push(0.2 + 0.6 * (i / 10)); } prof.push([-W, 3.4]); us.push(0.8); prof.push([-W, -0.3]); us.push(1);
    const t = new Strip(); t.sweep(p, prof, { us, vScale: 1 / 16 }); add(t, M.tunnel, { cast: true }); solid(t, 'wall');
    const f = new Strip(); f.sweep(p, [[-W, 0.2], [-hw - 0.05, 0.2], [-hw - 0.05, -0.05]], { vScale: 0.12 }); f.sweep(p, [[hw + 0.05, -0.05], [hw + 0.05, 0.2], [W, 0.2]], { vScale: 0.12 }); add(f, concr);
    for (const [q, dir] of [[p[0], 1], [p[p.length - 1], -1]]) {
      // Portal: a deep concrete frame that also closes the gap where the hillside was cut.
      let T = 11; if (MAP.cur) for (let a = 0; a <= 12; a += 3) for (let b = -hw - 5; b <= hw + 5; b += 3) T = Math.max(T, Math.min(18, baseHeight(q.x + q.tx * dir * a - q.tz * b, q.z + q.tz * dir * a + q.tx * b) - q.y + 0.6)); const O = W + 5, sh = new THREE.Shape([[-O, -3], [O, -3], [O, T - 2.5], [O - 3, T], [-O + 3, T], [-O, T - 2.5]].map((a) => new THREE.Vector2(...a))), hole = new THREE.Path(); hole.moveTo(W, -3); hole.lineTo(W, 3.4); for (let i = 1; i < 14; i++) { const a = (i / 14) * Math.PI; hole.lineTo(Math.cos(a) * W, 3.4 + Math.sin(a) * (H - 3.4)); } hole.lineTo(-W, 3.4); hole.lineTo(-W, -3); sh.holes.push(hole);
      const eg = new THREE.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: false, curveSegments: 4 }), uv = eg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12, uv.getY(i) * 0.12);
      const m = new THREE.Mesh(eg, concr); m.position.set(q.x - q.tx * dir * 1.5, q.y, q.z - q.tz * dir * 1.5); m.rotation.y = Math.atan2(q.tx * dir, q.tz * dir); m.castShadow = m.receiveShadow = true; g.add(m); m.updateMatrixWorld(); phys.mesh(m, 'wall');
    }
  }

  // Junctions: a fan between the trimmed road ends with curved kerbs.
  const jn = new Strip(), jw = new Strip(), jv = new Strip(), mk = { p: [], i: [], s: [], k: 0 }, small = (e) => (e.type === 'street' || (e.type === 'rural' && !MAP.cur?.road) ? 1 : 0), sides = [], markQuad = (a, b, c, d) => { mk.s.push(mk.k, mk.k, mk.k, mk.k); if ((b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) < 0) [b, d] = [d, b]; const k = mk.p.length / 3; mk.p.push(...a, ...b, ...c, ...d); mk.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  let nn = 0; for (const n of net.nodes.values()) {
    if (++nn % 12 === 0) yield 0.8 + 0.2 * (nn / net.nodes.size); if (n.edges.length < 2) continue; const ring = [], o = {}, ends = n.edges.map((q) => { const e = q.e, s = q.end ? e.len - e.trimB : e.trimA; net.at(e, s, 0, o); const f = q.end ? -1 : 1, dx = o.tx * f, dz = o.tz * f; return { q, x: o.x, z: o.z, dx, dz, hw: e.spec.w / 2, walk: !!e.spec.walk }; });
    n.ends = ends;
    ends.forEach((a, i) => {
      const b = ends[(i + 1) % ends.length], pl = [a.x - a.dz * a.hw, a.z + a.dx * a.hw], mi = [b.x + b.dz * b.hw, b.z - b.dx * b.hw]; ring.push([a.x + a.dz * a.hw, a.z - a.dx * a.hw], pl);
      const det = -a.dx * -b.dz - -a.dz * -b.dx, wx = mi[0] - pl[0], wz = mi[1] - pl[1]; let Q = [(pl[0] + mi[0]) / 2, (pl[1] + mi[1]) / 2], straight = true;
      if (Math.abs(det) > 0.12) { const t = (wx * -b.dz - wz * -b.dx) / det, u = (wx * -a.dz - wz * -a.dx) / det; if (t > 0 && u > 0 && t < 90 && u < 90) { Q = [pl[0] - a.dx * t, pl[1] - a.dz * t]; straight = false; } }
      const inner = ((b.q.ang - a.q.ang + Math.PI * 2) % (Math.PI * 2)) < Math.PI * 0.95, curve = [];
      if (n.city && !straight) { if (!inner || !cityBlockAt(n, a, b)) { ring.push(Q); curve.push(pl, Q, mi); } }
      else { const k = straight ? 1 : 9, w = straight || inner ? 0 : 0.58, A = [lerp(pl[0], Q[0], w), lerp(pl[1], Q[1], w)], B = [lerp(mi[0], Q[0], w), lerp(mi[1], Q[1], w)]; if (w) curve.push(pl); for (let j = 0; j <= k; j++) { const t = j / k, x = (1 - t) ** 2 * A[0] + 2 * t * (1 - t) * Q[0] + t * t * B[0], z = (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * Q[1] + t * t * B[1]; curve.push([x, z]); if (w || (j && j < k)) ring.push([x, z]); } if (w) curve.push(mi); }
      if (curve.length > 1) {
        const path = curve.map(([x, z], j) => { const p = curve[Math.max(0, j - 1)], r = curve[Math.min(curve.length - 1, j + 1)], tx = r[0] - p[0], tz = r[1] - p[1], l = Math.hypot(tx, tz) || 1; let nx = -tz / l, nz = tx / l; if (nx * (x - n.x) + nz * (z - n.z) < 0) { nx = -nx; nz = -nz; } return { x, y: n.y, z, nx, nz, s: j * 3 }; });
        const fl = (path[1].x - path[0].x) * path[0].nz - (path[1].z - path[0].z) * path[0].nx > 0;
        jv.sweep(path, [[-0.02, -0.01], [1.6, -0.05], [4.6, -1.1]], { flip: !fl, vScale: 0.12, us: [0, 0.2, 0.6] });
        if (a.walk && b.walk) jw.sweep(path, [[0, -0.05], [0, 0.16], [0.3, 0.17], [3.2, 0.17], [3.2, -0.9]], { flip: !fl, us: [0, 0.02, 0.08, 0.8, 1.05], vScale: 0.25 });
      }
    });
    const c = jn.p.length / 3, sk = n.edges.every((q) => small(q.e)) ? 1 : 0; for (let k = 0; k <= ring.length; k++) sides.push(sk); jn.p.push(n.x, n.y, n.z); jn.u.push(n.x * 0.09, n.z * 0.09); for (const [x, z] of ring) { jn.p.push(x, n.y, z); jn.u.push(x * 0.09, z * 0.09); }
    for (let i = 0; i < ring.length; i++) jn.i.push(c, c + 1 + ((i + 1) % ring.length), c + 1 + i);
    // Crossings and stop lines.
    for (const a of ends) {
      mk.k = small(a.q.e); const e = a.q.e, rx = -a.dz, rz = a.dx, Y = n.y + 0.012, P = (al, sd) => [a.x + a.dx * al + rx * sd, Y, a.z + a.dz * al + rz * sd];
      if (n.city || (e.spec.walk && n.edges.length > 2)) for (let s = -a.hw + 0.7; s < a.hw - 0.6; s += 1.05) markQuad(P(0.4, s), P(3.4, s), P(3.4, s + 0.52), P(0.4, s + 0.52));
      if (n.edges.length > 2 && (n.signal || e.type !== 'highway')) { const m0 = e.spec.median / 2 + 0.2, m1 = laneOffset(e.spec, e.spec.lanes - 1) + e.spec.laneW / 2 - 0.1; markQuad(P(4.6, -m1), P(5.05, -m1), P(5.05, -m0), P(4.6, -m0)); if (e.type === 'avenue') for (let l = 0; l < 2; l++) { const m = -laneOffset(e.spec, l); markQuad(P(10, m - 0.07), P(13, m - 0.07), P(13, m + 0.07), P(10, m + 0.07)); const k = mk.p.length / 3; mk.p.push(...P(8.6, m), ...P(10, m + 0.32), ...P(10, m - 0.32)); mk.i.push(k, k + 1, k + 2); } }
    }
  }
  function cityBlockAt(n, a, b) { const x = n.x + (a.dx + b.dx) * 30, z = n.z + (a.dz + b.dz) * 30; return Math.abs(x) < 360 && Math.abs(z) < 360; }
  { const q = add(jn, M.junction); if (q) q.geometry.setAttribute('side', new THREE.Float32BufferAttribute(sides, 1)); } solid(jn, 'road'); add(jw, M.paving); solid(jw, 'walk'); add(jv, verge); solid(jv, 'verge');
  { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(mk.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(mk.p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); q.setAttribute('side', new THREE.Float32BufferAttribute(mk.s, 1)); q.setIndex(mk.i); const m = new THREE.Mesh(q, M.mark); m.receiveShadow = true; m.renderOrder = 1; g.add(m); }
  { const q = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.8, 0.14).translate(0, 0.4, 0), steel, posts.length), m = new THREE.Matrix4(); posts.forEach((p, i) => { m.makeRotationY(p[3]); m.setPosition(p[0], p[1] - 0.05, p[2]); q.setMatrixAt(i, m); }); q.userData.far = true; g.add(q); splitPosts(q); }
  yield 0.99; for (const _ of joinStill(g)) { void _; yield 0.99; }
  return { group: g, walkPaths, mats };
}
