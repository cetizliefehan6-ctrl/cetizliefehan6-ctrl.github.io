// Meridian Raceway: a flat estate north-west of the city with several circuits on shared tarmac, pits, stands, a drift arena,
// a training pad and a drag strip. All coordinates in LAYOUT are metres from the middle of the site: u to the east, v to the south.
import * as THREE from 'three';
import { keen } from './textures.js';
import { M, TX, G, patch } from './materials.js';
import { GeoBuilder, clamp, clamp01, lerp, smoothstep, srgb } from './util.js';
import { textSign } from './places.js';
import { RW } from './sites5.js';

const C = (h) => srgb(h), WHITE = C('#e6e4dd'), RED = C('#c4281c'), DARK = C('#23262a'), STEEL = C('#8d9296'), CONC = C('#a3a19a'), PALE = C('#d9d6cd'), BLUE = C('#1746a2'), YEL = C('#f0b41c');
export { RW };
const S1 = [[-170, 48], [0, 48], [170, 48], [238, 36], [270, 0]], S2 = [[-270, 6], [-238, 38]], MID = [[76, 20], [40, 4], [28, -30], [2, -58], [-36, -58], [-62, -34], [-74, 0], [-104, 20]];
export const LAYOUT = {
  pro:   { n: ['Grand Prix', 'Grand Prix'], half: 6, pts: [...S1, [262, -44], [226, -66], [180, -56], [146, -28], [112, 4], ...MID, [-140, 12], [-156, -20], [-174, -56], [-208, -78], [-248, -70], [-270, -40], ...S2] },
  tech:  { n: ['Technical', 'Teknik'], half: 6, pts: [[-150, 48], [0, 48], [70, 48], [116, 43], [152, 29], [166, 4], [158, -20], [138, -23], [112, 4], ...MID, [-150, 17], [-190, 14], [-212, 30], [-196, 46]] },
  speed: { n: ['High Speed', 'Yüksek Hız'], half: 6, pts: [...S1, [270, -46], [236, -80], [160, -88], [0, -88], [-160, -88], [-236, -80], [-270, -46], ...S2] },
};
export const PIT = { half: 4, v: 64, pts: [[-216, 44], [-186, 55], [-150, 63], [-100, 64], [100, 64], [146, 63], [184, 54], [216, 43]], from: -112, to: 112 };
export const ARENA = [-296, -132, 82, 121], PAD = [128, 296, 82, 121], PADDOCK = [-124, 122, 66, 125];
export const STRIP = { v: -112, half: 8, u0: 270, len: 201.17 };
export const RECTS = [ARENA, PAD, PADDOCK, [-136, -120, 100, 118], [118, 132, 100, 118], [296, 306, -121, 118], [-306, -296, -121, 118], [-306, 306, STRIP.v - 9, STRIP.v + 8]];
const GRAVEL = [[262, 40, 26, 12], [284, -20, 9, 40], [-262, 38, 24, 12], [-284, -20, 9, 40], [196, -36, 14, 9], [14, -76, 26, 6], [-88, -14, 7, 16], [60, 2, 8, 9], [-190, -40, 12, 14]]; // ellipses: centre and radii
const BRANDS = [['KAYA', '#8c3b2c', '#fff'], ['VELOX TYRES', '#16181b', '#ffd15c'], ['MERIDIAN', '#1f4a6b', '#fff'], ['APEX', '#ffd15c', '#1d2833'], ['ROUTE 66', '#c8102e', '#fff'], ['NOVA OIL', '#0f5f6e', '#fff'], ['KERVAN', '#3a2417', '#ffd15c'], ['LUMEN', '#e8ecef', '#16191c']];

/* ---------- lines ---------- */
// Evenly spaced points on a smooth curve through the control points. Closed curves return to their start without a gap.
export function curve(pts, closed, step) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0, p[1])), closed, 'centripetal'), raw = [], v = new THREE.Vector3(), m = pts.length * 40; for (let i = 0; i <= m; i++) { c.getPoint(i / m, v); raw.push([v.x, v.z]); }
  return even(raw, closed, step);
}
function even(raw, closed, step) {
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const len = cum[cum.length - 1], n = Math.round(len / step), ds = len / n, out = []; let j = 0; for (let i = 0; i < (closed ? n : n + 1); i++) { const s = Math.min(i * ds, len); while (j < raw.length - 2 && cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); out.push([lerp(raw[j][0], raw[j + 1][0], t), lerp(raw[j][1], raw[j + 1][1], t)]); } return { p: out, ds, len };
}
const bend = (p) => p.map((q, i) => { const n = p.length, a = p[(i - 2 + n) % n], b = p[(i + 2) % n], x1 = q[0] - a[0], z1 = q[1] - a[1], x2 = b[0] - q[0], z2 = b[1] - q[1], l1 = Math.hypot(x1, z1), l2 = Math.hypot(x2, z2); return Math.asin(clamp((x1 * z2 - z1 * x2) / (l1 * l2 || 1), -1, 1)) / ((l1 + l2) / 2 || 1); });
// The quickest way round: every point moves across the track towards the straight line between its neighbours.
function fastLine(p, room) {
  const n = p.length, nor = p.map((_, i) => { const a = p[(i - 1 + n) % n], b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [-dz / l, dx / l]; }), o = new Float32Array(n), P = (i) => { i = (i + n) % n; return [p[i][0] + nor[i][0] * o[i], p[i][1] + nor[i][1] * o[i]]; };
  for (const m of [8, 5, 3, 2]) for (let it = 0; it < 260; it++) for (let i = 0; i < n; i++) { const a = P(i - m), b = P(i + m), c = P(i), t = (((a[0] + b[0]) / 2 - c[0]) * nor[i][0] + ((a[1] + b[1]) / 2 - c[1]) * nor[i][1]) * 0.5; o[i] = clamp(o[i] + t, -room, room); }
  return { p: p.map((_, i) => P(i)), o };
}
// A lap in world coordinates for timing and for the drivers. `line.cu` tells how far round the middle of the track each point of the line is.
export function lapOf(key) {
  const L = LAYOUT[key], c = curve(L.pts, true, 4), w = (q) => [RW.x + q[0], RW.y + 0.01, RW.z + q[1]], f = fastLine(c.p, L.half - 1.5), ln = even([...f.p, f.p[0]], true, 4), k = bend(ln.p).map(Math.abs), n = ln.p.length, ks = k.map((_, i) => (k[(i - 1 + n) % n] + 2 * k[i] + k[(i + 1) % n]) / 4);
  let j = 0; const off = [], cu = ln.p.map((q) => { let b = j, bd = 1e9; for (let d = -2; d < 9; d++) { const i = (j + d + c.p.length) % c.p.length, e = (c.p[i][0] - q[0]) ** 2 + (c.p[i][1] - q[1]) ** 2; if (e < bd) { bd = e; b = j + d; } } j = b; const N = c.p.length, a = c.p[(b + N) % N], e = c.p[(b + 1 + N) % N], tx = (e[0] - a[0]) / c.ds, tz = (e[1] - a[1]) / c.ds; off.push((q[0] - a[0]) * -tz + (q[1] - a[1]) * tx); return (b + (q[0] - a[0]) * tx / c.ds + (q[1] - a[1]) * tz / c.ds) * c.ds; });
  return { key, half: L.half, p: c.p.map(w), ds: c.ds, len: c.len, k: bend(c.p), line: { p: ln.p.map(w), k: ks, ds: ln.ds, len: ln.len, cu, off, lim: L.half - 1.2, closed: true, half: 1.6 } };
}

/* ---------- ground ---------- */
const PX = 0.36;
class Ground {
  constructor() { this.W = Math.round(RW.w / PX); this.H = Math.round(RW.d / PX); this.d = new Uint8Array(this.W * this.H * 4); for (let i = 0; i < this.W * this.H; i++) this.d.set([255, 255, 255, 0], i * 4); }
  static enc(m) { return clamp(Math.round((m + 4) * 31.875), 0, 255); } static dec(b) { return b / 31.875 - 4; }
  // Lowers one channel to the distance from a run of points with the given half width.
  run(pts, half, ch, closed) {
    const R = half + 4, n = pts.length, D = this.d, W = this.W, H = this.H; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R + RW.w / 2) / PX)), i1 = Math.min(W - 1, Math.ceil((Math.max(a[0], b[0]) + R + RW.w / 2) / PX)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R + RW.d / 2) / PX)), j1 = Math.min(H - 1, Math.ceil((Math.max(a[1], b[1]) + R + RW.d / 2) / PX)); for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) { const u = (x + 0.5) * PX - RW.w / 2, v = (y + 0.5) * PX - RW.d / 2, t = clamp01(((u - a[0]) * dx + (v - a[1]) * dz) / L), d = Math.hypot(u - a[0] - dx * t, v - a[1] - dz * t) - half, q = (y * W + x) * 4 + ch, e = Ground.enc(d); if (e < D[q]) D[q] = e; } }
  }
  each(u0, u1, v0, v1, f) { for (let y = Math.max(0, Math.floor((v0 + RW.d / 2) / PX)); y < Math.min(this.H, (v1 + RW.d / 2) / PX); y++) for (let x = Math.max(0, Math.floor((u0 + RW.w / 2) / PX)); x < Math.min(this.W, (u1 + RW.w / 2) / PX); x++) f((x + 0.5) * PX - RW.w / 2, (y + 0.5) * PX - RW.d / 2, (y * this.W + x) * 4); }
  rect([a, b, c, e]) { this.each(a - 4, b + 4, c - 4, e + 4, (u, v, q) => { const dx = Math.max(a - u, u - b), dz = Math.max(c - v, v - e), d = dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz), k = Ground.enc(d); if (k < this.d[q + 1]) this.d[q + 1] = k; }); }
  gravel([a, b, r, s]) { this.each(a - r - 4, a + r + 4, b - s - 4, b + s + 4, (u, v, q) => { const k = Ground.enc((Math.hypot((u - a) / r, (v - b) / s) - 1) * Math.min(r, s)); if (k < this.d[q + 2]) this.d[q + 2] = k; }); }
  // Rubber left on the way the cars take.
  rubber(pts, w, a) { const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], h = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(h / 0.6)); for (let k = 0; k < m; k++) { const c = [lerp(p[0], q[0], k / m), lerp(p[1], q[1], k / m)]; this.each(c[0] - w, c[0] + w, c[1] - w, c[1] + w, (u, v, o) => { const f = a * 255 * (1 - smoothstep(0.2, 1, Math.hypot(u - c[0], v - c[1]) / w)); if (f > this.d[o + 3]) this.d[o + 3] = f; }); } } }
  read(u, v, ch) { const x = clamp((u + RW.w / 2) / PX - 0.5, 0, this.W - 1.001), y = clamp((v + RW.d / 2) / PX - 0.5, 0, this.H - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, D = this.d, q = (j * this.W + i) * 4 + ch, w = this.W * 4; return Ground.dec(lerp(lerp(D[q], D[q + 4], a), lerp(D[q + w], D[q + w + 4], a), b)); }
  texture() { const t = new THREE.DataTexture(this.d, this.W, this.H, THREE.RGBAFormat); t.own = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; keen(t); t.needsUpdate = true; return t; }
}
// Tarmac, white edge lines, gravel and rubber, all from one distance map. Everything else is left to the grass of the land below.
function groundMaterial(map) {
  const R = M.roadPatch, m = new THREE.MeshStandardMaterial({ roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -14 });
  return patch(m, { ...R, key: 'raceway', lampK: 10.5, uniforms: { tTrk: { value: map }, tAsp: { value: TX.asphalt }, tGrv: { value: TX.sand } }, vPars: 'varying vec2 vTk;\n', vBegin: 'vTk = uv;\n', fPars: `${R.fPars}varying vec2 vTk; uniform sampler2D tTrk, tAsp, tGrv; float gGrv = 0.;\n`,
    fColor: /* glsl */`
      vec4 tk = texture2D(tTrk, vTk); vec3 td3 = tk.rgb * 8. - 4.; vec2 tw = (vFogW + cameraPosition).xz; float fw = max(length(fwidth(tw)), .01), dA = min(td3.r, td3.g);
      float asp = 1. - smoothstep(-fw, fw, dA); gGrv = (1. - asp) * (1. - smoothstep(-.6, .8, td3.b + (texture2D(uNoise, tw * .09).g - .5) * 2.6)); if (asp + gGrv < .5) discard;
      vec3 ca = texture2D(tAsp, tw * .13).rgb * (.86 + .28 * texture2D(uNoise, tw * .011).r) * (1. - .46 * tk.a); ca = mix(ca, ca * vec3(1.16, 1.14, 1.1), step(td3.g, td3.r) * .6);
      float lw = .15, l1 = abs(td3.r + .32), ln = (1. - smoothstep(lw * .5 - fw * .5, lw * .5 + fw * .5 + .02, l1)) * min(1., lw / fw + .25) * step(td3.r, .5); ca = mix(ca, vec3(.78, .78, .75) * (.7 + .4 * texture2D(uNoise, tw * .31).g), ln * .92);
      vec3 cv = texture2D(tGrv, tw * .3).rgb * vec3(1.02, .96, .84) * (.8 + .4 * texture2D(uNoise, tw * .6).b); diffuseColor.rgb = mix(cv, ca, smoothstep(.3, .7, asp / (asp + gGrv)));`,
    fRough: `${R.fRough} if (gGrv > .5) { gReflect = 0.; roughnessFactor = .95; }`, fNormal: `if (gGrv < .5) ${R.fNormal} else { vec3 gn2 = texture2D(uGrainN, (vFogW + cameraPosition).xz * .55).xyz * 2. - 1.; normal = normalize(normal + mat3(viewMatrix) * vec3(gn2.x, 0., gn2.y) * .7); }` });
}

/* ---------- the site ---------- */
export class Raceway {
  constructor(world) { this.w = world; }
  // Built in steps, because somebody may be driving towards it at that moment.
  *steps() {
    const world = this.w; this.laps = {}; for (const k in LAYOUT) { this.laps[k] = lapOf(k); yield 0; } const g = (this.ground = new Ground()), L = Object.values(LAYOUT).map((l) => curve(l.pts, true, 1.2)); this.mid = L;
    for (const c of L) { yield 0; g.run(c.p, 6, 0, true); } this.pit = curve(PIT.pts, false, 1.2); yield 0; g.run(this.pit.p, PIT.half, 0, false); for (const r of RECTS) { yield 0; g.rect(r); } for (const e of GRAVEL) { yield 0; g.gravel(e); } for (const k of ['speed', 'pro', 'tech']) { yield 0; g.rubber(this.laps[k].line.p.map((q) => [q[0] - RW.x, q[2] - RW.z]), 2, 0.8); } yield 0; g.rubber([[STRIP.u0 + 4, STRIP.v - 3.6], [30, STRIP.v - 3.6]].flatMap((q) => [q]), 1.1, 0.7);
    const geo = new THREE.PlaneGeometry(RW.w, RW.d).rotateX(-Math.PI / 2), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); const m = new THREE.Mesh(geo, groundMaterial(g.texture())); m.position.set(RW.x, RW.y, RW.z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); world.scene.add(m); world.phys.box(RW.x, RW.y - 0.5, RW.z, RW.w - 1, 1, RW.d - 1, 0, 'ground');
    const b = new GeoBuilder(); for (const k of ['kerbs', 'rails', 'pits', 'stands', 'strip', 'marks', 'boards', 'lights', 'gantry']) { yield 0; this[k](b); } yield 0; const mesh = new THREE.Mesh(b.build(), M.prop); mesh.castShadow = mesh.receiveShadow = true; world.scene.add(mesh); yield 0; this.people(); yield 0;
    const a = this.at(-10, 104); world.spots.push({ kind: 'raceway', x: a[0], y: RW.y, z: a[1], yaw: 0 }); const s = this.at(74, 104); world.spots.push({ kind: 'school', x: s[0], y: RW.y, z: s[1], yaw: 0 }); world.raceway = this;
  }
  at(u, v) { return [RW.x + u, RW.z + v]; }
  inside(x, z, m = 0) { return Math.abs(x - RW.x) < RW.w / 2 - m && Math.abs(z - RW.z) < RW.d / 2 - m; }
  // What a tyre stands on, or null off the site.
  surface(x, z) { if (!this.inside(x, z, 1)) return null; const u = x - RW.x, v = z - RW.z, g = this.ground, d = Math.min(g.read(u, v, 0), g.read(u, v, 1)); if (d < 0.1) return ROADS; if (d < 1.4 && this.kerbAt(u, v)) return KERB; if (g.read(u, v, 2) < 0) return GRAV; return null; }
  // Metres outside the white line of the circuits: negative on the track.
  off(x, z) { return this.ground.read(x - RW.x, z - RW.z, 0); }
  kerbAt(u, v) { return this.kh.has(`${Math.round(u / 2)},${Math.round(v / 2)}`); }
  box(b, u, h, v, w, hh, d, col, aux = 0, rot = 0, o = {}) { b.box(RW.x + u, RW.y + h, RW.z + v, w, hh, d, col, aux, rot, o); }
  solid(u, h, v, w, hh, d, rot = 0, kind = 'wall') { return this.w.phys.box(RW.x + u, RW.y + h + hh / 2, RW.z + v, w, hh, d, rot, kind); }
  // Red and white kerbs on the inside of each corner and where cars run wide after it.
  kerbs(b) {
    this.kh = new Set(); const seen = new Set(), y = RW.y; for (const k of ['pro', 'tech', 'speed']) {
      const c = curve(LAYOUT[k].pts, true, 1.5), n = c.p.length, kr = bend(c.p), sm = kr.map((_, i) => { let s = 0; for (let q = -5; q <= 5; q++) s += kr[(i + q + n) % n]; return s / 11; }), on = [new Uint8Array(n), new Uint8Array(n)];
      for (let i = 0; i < n; i++) if (Math.abs(sm[i]) > 1 / 75) { const s = sm[i] > 0 ? 1 : 0; for (let q = -3; q <= 3; q++) on[s][(i + q + n) % n] = 1; if (Math.abs(sm[(i + 6) % n]) <= 1 / 75) for (let q = 0; q < 16; q++) on[1 - s][(i + q) % n] = 1; }
      const edge = (i, s, o) => { const a = c.p[(i - 1 + n) % n], e = c.p[(i + 1) % n], dx = e[0] - a[0], dz = e[1] - a[1], l = Math.hypot(dx, dz), q = c.p[i % n], sd = s ? 1 : -1; return [q[0] - (dz / l) * sd * o, q[1] + (dx / l) * sd * o]; };
      for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { if (!on[s][i]) continue; const m = edge(i, s, 6.9), key = `${Math.round(m[0] / 1.4)},${Math.round(m[1] / 1.4)}`; if (seen.has(key) || this.ground.read(m[0], m[1], 0) < 0.45) continue; seen.add(key); this.kh.add(`${Math.round(m[0] / 2)},${Math.round(m[1] / 2)}`); const j = (i + 1) % n, V = (i2, o, h) => { const q = edge(i2, s, o); return [RW.x + q[0], y + h, RW.z + q[1]]; }, col = Math.floor(i / 1) % 2 ? RED : WHITE, A = [V(i, 5.95, 0.012), V(j, 5.95, 0.012), V(j, 6.5, 0.05), V(i, 6.5, 0.05), V(j, 7.2, 0.03), V(i, 7.2, 0.03)]; if (s) { b.quad(A[0], A[3], A[2], A[1], col); b.quad(A[3], A[5], A[4], A[2], col); } else { b.quad(A[0], A[1], A[2], A[3], col); b.quad(A[3], A[2], A[4], A[5], col); } }
    }
  }
  // Crash barriers round the outside, the pit wall and stacks of tyres.
  rails(b) {
    const run = (pts, h = 0.85) => { for (let i = 0; i < pts.length - 1; i++) { const [u0, v0] = pts[i], [u1, v1] = pts[i + 1], l = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(l / 4)); for (let k = 0; k < n; k++) { const t = k / n; this.box(b, lerp(u0, u1, t), 0, lerp(v0, v1, t), 0.12, h, 0.12, STEEL); } for (const e of [0.42, 0.72]) b.bar([RW.x + u0, RW.y + e, RW.z + v0], [RW.x + u1, RW.y + e, RW.z + v1], 0.09, 0.24, C('#c2c6c8')); this.solid((u0 + u1) / 2, 0, (v0 + v1) / 2, l + 0.2, 1.3, 0.16, Math.atan2(-(v1 - v0), u1 - u0), 'rail'); } };
    run([[-118, 69.2], [-164, 68.6], [-214, 60], [-262, 56], [-286, 34], [-292, 0], [-292, -60], [-282, -86], [-262, -98.5], [262, -98.5], [282, -86], [292, -60], [292, 0], [286, 34], [262, 56], [214, 60], [164, 68.6], [118, 69.2]]);
    for (const [a, c] of [[-108, -4], [4, 108]]) { this.box(b, (a + c) / 2, 0, 57.2, c - a, 0.95, 0.42, CONC, 0, 0, { top: WHITE }); this.solid((a + c) / 2, 0, 57.2, c - a, 1.1, 0.42); for (let u = a + 6; u < c; u += 12) this.box(b, u, 0.95, 57.2, 0.07, 1.5, 0.07, STEEL); this.box(b, (a + c) / 2, 2.3, 57.2, c - a, 0.06, 0.06, STEEL); }
    const stack = (u, v, n, dx, dz) => { for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) b.cyl(RW.x + u + dx * i, RW.y + k * 0.27, RW.z + v + dz * i, 0.42, 0.42, 0.26, (i >> 1) % 2 ? (k === 1 ? WHITE : DARK) : k === 1 ? RED : DARK, 0, 9); this.solid(u + (dx * (n - 1)) / 2, 0, v + (dz * (n - 1)) / 2, Math.abs(dx) * n + 0.4, 0.9, Math.abs(dz) * n + 0.4); };
    stack(289.6, -34, 26, 0, 0.9); stack(-289.6, -34, 26, 0, 0.9); stack(204, -28, 8, 0.86, 0); stack(-196, -26, 7, 0.9, 0); stack(56, -6, 6, 0.86, 0);
    // Walls of the drift arena and the training pad, open towards the paddock.
    const wall = (u0, v0, u1, v1) => { const al = Math.abs(u1 - u0) > Math.abs(v1 - v0), l = Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)), n = Math.round(l / 4); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; this.box(b, lerp(u0, u1, t), 0, lerp(v0, v1, t), al ? l / n - 0.12 : 0.6, 0.8, al ? 0.6 : l / n - 0.12, k % 2 ? CONC : C('#c86a2e')); } this.solid((u0 + u1) / 2, 0, (v0 + v1) / 2, al ? l : 0.6, 1.1, al ? 0.6 : l); };
    wall(ARENA[0] + 1, ARENA[2], ARENA[1], ARENA[2]); wall(ARENA[1], ARENA[2], ARENA[1], 98); wall(ARENA[0], ARENA[3] + 1.6, -124, ARENA[3] + 1.6); wall(PAD[0], PAD[2], PAD[1] - 1, PAD[2]); wall(PAD[0], PAD[2], PAD[0], 98); wall(122, PAD[3] + 1.6, PAD[1] + 8, PAD[3] + 1.6);
  }
  // Pit building with ten garages, race control and a terrace. The back looks onto the paddock.
  pits(b) {
    const W = 190, v0 = 72, v1 = 86, h = 4.6, n = 10, bw = W / n; this.box(b, 0, h, (v0 + v1) / 2, W + 2, 0.5, v1 - v0 + 4, PALE, 0, 0, { bottom: true, top: C('#6b6c6a') }); this.box(b, 0, 0, v1, W, h, 0.3, C('#c9c6bd')); for (let k = 0; k <= n; k++) { this.box(b, -W / 2 + k * bw, 0, (v0 + v1) / 2, 0.35, h, v1 - v0, k % 2 ? C('#b9b6ad') : C('#c9c6bd')); this.solid(-W / 2 + k * bw, 0, (v0 + v1) / 2, 0.4, h, v1 - v0); } this.solid(0, 0, v1, W, h, 0.4); this.solid(0, h, (v0 + v1) / 2, W + 2, 0.5, v1 - v0 + 4);
    for (let k = 0; k < n; k++) { const u = -W / 2 + (k + 0.5) * bw, col = C(BRANDS[k % 8][1]); this.box(b, u, h - 0.72, v0 - 0.05, bw - 0.5, 0.7, 0.25, col, 0.4); this.box(b, u, 0.02, (v0 + v1) / 2, bw - 0.4, 0.03, v1 - v0 - 0.4, C('#7e8184')); this.box(b, u, 0, v1 - 0.9, bw - 3, 0.95, 0.8, k % 2 ? RED : BLUE); this.box(b, u - 5.6, 0, v1 - 2.6, 1.2, 1.5, 0.8, DARK); for (const s of [-1, 1]) this.box(b, u + s * 4, h - 0.1, (v0 + v1) / 2, 0.3, 0.08, 8, [1, 0.97, 0.9], -2.2, 0, { bottom: true }); for (const e of [66.2, 69.2]) this.box(b, u, 0.03, e, 7.2, 0.01, 0.16, YEL); for (const e of [-3.6, 3.6]) this.box(b, u + e, 0.03, 67.7, 0.16, 0.01, 3.1, YEL); for (let q = -3; q <= 3; q++) b.bar([RW.x + u + q - 0.45, RW.y + 0.035, RW.z + 66.3], [RW.x + u + q + 0.45, RW.y + 0.035, RW.z + 69.1], 0.12, 0.01, YEL); }
    this.box(b, 0, h + 0.5, v0 - 1.6, W + 2, 1.05, 0.08, C('#b9d2da'), 0.1); this.box(b, 0, h + 0.5, v1 + 1.6, W + 2, 1.05, 0.08, C('#b9d2da'), 0.1); this.box(b, -50, h + 0.5, 80, 56, 3.4, 9, C('#4a5a63'), 0.35, 0, { top: C('#5d5f61') }); this.box(b, -50, h + 1.1, 75.4, 55, 2.2, 0.1, C('#ffe2b0'), 0.7);
    // Control tower.
    this.box(b, 22, h + 0.5, 79, 13, 9, 10, PALE); for (let k = 0; k < 2; k++) this.box(b, 22, h + 2 + k * 3.6, 79, 13.3, 2, 10.3, C('#2c3f49'), 0.5); this.box(b, 22, h + 9.5, 78, 15.4, 3, 12.4, C('#20333d'), 0.8); this.box(b, 22, h + 12.5, 78, 16.4, 0.5, 13.4, WHITE); b.cyl(RW.x + 25, RW.y + h + 13, RW.z + 80, 0.14, 0.05, 9, STEEL, 0, 6); this.w.beacons.push([RW.x + 25, RW.y + h + 22, RW.z + 80]);
    this.sign('MERIDIAN RACEWAY', 22, h + 8.2, 86.1, 0, 12.6, 1.3, { back: '#16181b' }); this.sign('MERIDIAN RACEWAY', -52, h + 3.1, 75.2, Math.PI, 40, 1.6, { back: '#c4281c' }); this.sign('PIT LANE', -112, 2.6, 70.4, Math.PI, 5, 0.9, { back: '#1746a2' }); this.w.footprints.push([RW.x, RW.z + 79, W, 14]);
    for (let k = 0; k < 9; k++) { const u = -106 + k * 5.2; this.w.parked.push([RW.x + u, RW.y + 0.02, RW.z + 121 - 3.6, k % 3 ? 0 : Math.PI, k % 2]); this.box(b, u - 2.6, 0.03, 117.4, 0.12, 0.01, 5, WHITE); }
    for (const [u, c] of [[36, '#c8102e'], [52, '#1746a2'], [92, '#16181b']]) { this.box(b, u, 0.9, 92.4, 13, 3, 2.6, C(c), 0, 0, { top: WHITE }); this.box(b, u + 8, 0.6, 92.4, 2.4, 2.9, 2.5, C('#e8e6e0')); this.box(b, u + 9.22, 1.9, 92.4, 0.05, 1.1, 2.1, C('#1b262c'), 0.2); for (const x of [-5, -3.8, 4, 8]) for (const s of [-1, 1]) this.wheel(b, u + x, 0.5, 92.4 + s * 1.15); this.solid(u + 1.5, 0, 92.4, 16, 4, 2.7); }
    for (const u of [-90, -40, 60]) for (const v of [98, 116]) this.w.lamps.push([RW.x + u, RW.y, RW.z + v, 1, 0.4]);
  }
  wheel(b, u, h, v) { const y = RW.y + h, n = 12, r = 0.5, X = RW.x + u, Z = RW.z + v; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832, P = (t, z, q = r) => [X + Math.cos(t) * q, y + Math.sin(t) * q, Z + z]; b.quad(P(a, 0.14), P(a, -0.14), P(c, -0.14), P(c, 0.14), DARK); b.tri([X, y, Z + 0.14], P(a, 0.14), P(c, 0.14), i % 2 ? DARK : C('#2e3236')); b.tri([X, y, Z - 0.14], P(c, -0.14), P(a, -0.14), DARK); } }
  sign(t, u, h, v, yaw, w, hh, o) { return textSign(this.w, t, RW.x + u, RW.y + h, RW.z + v, yaw, w, hh, o); }
  // Two roofed grandstands beside the main straight, each with a back row over the drift arena or the training pad.
  stands(b) {
    this.seats = []; const make = (u, v, w, rows, dir, roof = true) => { const col = [BLUE, C('#c4281c'), C('#e8e6e0')]; for (let r = 0; r < rows; r++) { const vv = v + dir * r * 0.95, h = 0.9 + r * 0.5; this.box(b, u, 0, vv, w, h, 0.96, CONC); this.box(b, u, h, vv + dir * 0.12, w - 2, 0.1, 0.42, col[r % 3]); this.box(b, u, h, vv + dir * 0.36, w - 2, 0.42, 0.07, col[r % 3]); for (let k = 0; k < (w - 2) / 0.62; k++) this.seats.push([u - (w - 2) / 2 + (k + 0.5) * 0.62, h + 0.1, vv + dir * 0.08, dir > 0 ? Math.PI : 0]); }
      const top = 0.9 + rows * 0.5, back = v + dir * rows * 0.95; this.solid(u, 0, v + (dir * (rows - 1) * 0.95) / 2, w, top, rows * 0.95 + 0.3); this.box(b, u, 0, back, w, top + 1.2, 0.2, C('#5c656b')); if (roof) { for (let k = 0; k <= 5; k++) { const uu = u - w / 2 + (k * w) / 5; this.box(b, uu, 0, back - dir * 0.3, 0.35, top + 4.2, 0.35, WHITE); b.bar([RW.x + uu, RW.y + top + 3.9, RW.z + back], [RW.x + uu, RW.y + top + 4.7, RW.z + v - dir * 1.5], 0.24, 0.3, WHITE); } const A = [RW.x + u - w / 2 - 1, RW.y + top + 4.1, RW.z + back + dir * 0.5], B = [RW.x + u + w / 2 + 1, RW.y + top + 4.1, RW.z + back + dir * 0.5], D = [B[0], RW.y + top + 4.95, RW.z + v - dir * 2], E = [A[0], D[1], D[2]]; if (dir > 0) { b.quad(A, B, D, E, C('#d9dde0')); b.quad(E, D, B, A, C('#b9bec2')); } else { b.quad(B, A, E, D, C('#d9dde0')); b.quad(A, B, D, E, C('#b9bec2')); } } };
    make(-208, 71.4, 80, 9, 1); make(208, 71.4, 80, 9, 1); make(214, -96.4 - 1.2, 60, 1, -1, false); this.boardsAt = []; for (const s of [-1, 1]) this.sign(s < 0 ? 'VELOX STAND' : 'KAYA STAND', s * 208, 1.7, 80.6, 0, 22, 1.3, { back: s < 0 ? '#ffd15c' : '#8c3b2c', color: s < 0 ? '#16181b' : '#ffffff' });
  }
  // Start boxes, timing lights and distance boards of the short drag strip.
  strip(b) {
    const { u0, v, len } = STRIP, line = (u, w, col = WHITE) => this.box(b, u, 0.02, v, w, 0.01, 15.6, col); line(u0 - 0.2, 0.16); line(u0 + 0.4, 0.08); for (let k = 0; k < 2; k++) for (let i = 0; i < 15; i++) this.box(b, u0 - len - k, 0.02, v - 7 + i, 1, 0.01, 1, (i + k) % 2 ? WHITE : DARK); for (let u = u0 - 8; u > u0 - len; u -= 9) this.box(b, u, 0.02, v, 5, 0.01, 0.14, WHITE); for (const s of [-1, 1]) { this.box(b, u0 - len / 2, 0.02, v + s * 7.6, len, 0.01, 0.14, WHITE); }
    this.box(b, 0, 0, v - 9.8, 600, 0.95, 0.4, CONC); this.solid(0, 0, v - 9.8, 612, 1.2, 0.4); this.tree = []; const tu = u0 - 11; this.box(b, tu, 0, v, 0.3, 3.4, 0.3, DARK); this.solid(tu, 0, v, 0.4, 3.4, 0.4); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) this.tree.push([RW.x + tu + 0.2, RW.y + 3 - k * 0.42, RW.z + v + s * 0.42, k]); this.box(b, tu, 1.1, v, 0.12, 2.2, 1.3, DARK);
    for (const u of [u0 - 60, u0 - len]) { for (const s of [-1, 1]) this.box(b, u, 0, v + s * 8.6, 0.4, 6.2, 0.4, STEEL); this.box(b, u, 6, v, 0.6, 1.3, 17.6, DARK); } this.sign(`${Math.round(len)} m`, u0 - len + 0.35, 6.65, v, Math.PI / 2, 9, 1, { back: '#c4281c' }); for (let u = u0 + 6; u > -290; u -= 34) this.w.lamps.push([RW.x + u, RW.y, RW.z + v, 1, 1]);
  }
  marks(b) {
    // Grid slots: eight, two by two, behind the start line.
    this.line = 24; for (const k of [0, 1]) for (let i = 0; i < 12; i++) this.box(b, this.line + k * 0.8, 0.015, 48 - 5.5 + i, 0.8, 0.01, 1, (i + k) % 2 ? WHITE : DARK); this.grid = []; for (let i = 0; i < 8; i++) { const u = this.line - 7 - i * 8, v = 48 + (i % 2 ? -2.6 : 2.6); this.grid.push([u, v]); this.box(b, u + 3.1, 0.015, v, 0.16, 0.01, 2.4, WHITE); for (const s of [-1, 1]) this.box(b, u + 2.2, 0.015, v + s * 1.2, 1.8, 0.01, 0.14, WHITE); }
    // Pit exit line, arrows and speed limit.
    for (const u of [PIT.from, PIT.to]) this.box(b, u, 0.016, 64, 0.3, 0.01, 7.4, WHITE); for (const u of [-118, 118]) this.sign('80', u, 2.2, 60.2, -Math.PI / 2, 1.1, 1.1, { back: '#c4281c' }); for (const u of [-118, 118]) this.box(b, u + 0.04, 0, 60.2, 0.1, 1.7, 0.1, STEEL);
    const [a0, a1, c0, c1] = ARENA, mu = (a0 + a1) / 2, mv = (c0 + c1) / 2; for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { const t = (i / 40) * 6.2832, t2 = ((i + 0.55) / 40) * 6.2832; b.bar([RW.x + mu + s * 38 + Math.cos(t) * 9, RW.y + 0.016, RW.z + mv + Math.sin(t) * 9], [RW.x + mu + s * 38 + Math.cos(t2) * 9, RW.y + 0.016, RW.z + mv + Math.sin(t2) * 9], 0.16, 0.01, YEL); } this.clips = [[-38, 0], [38, 0], [0, -13], [0, 13], [-70, 0], [70, 0]].map(([u, v]) => [RW.x + mu + u, RW.z + mv + v]); for (const c of this.clips) { b.cyl(c[0], RW.y, c[1], 0.5, 0.5, 0.75, RED, 0, 14); b.cyl(c[0], RW.y + 0.3, c[1], 0.52, 0.52, 0.18, WHITE, 0, 14); this.w.phys.box(c[0], RW.y + 0.4, c[1], 0.8, 0.9, 0.8); }
    this.sign('DRIFT ARENA', -120, 3.4, 109, Math.PI / 2, 9, 1.4, { back: '#6a2c70' }); this.sign('TRAINING CENTRE', 118.4, 3.4, 109, -Math.PI / 2, 9, 1.2, { back: '#1f7a4c' }); for (const [u, vv] of [[-120.1, 104.6], [-120.1, 113.4], [118.5, 104.6], [118.5, 113.4]]) this.box(b, u, 0, vv, 0.2, 4.2, 0.2, STEEL);
    this.sign('MERIDIAN RACEWAY', 112, 5.2, 125.4, 0, 15, 1.7, { back: '#16181b' }); this.sign('MERIDIAN RACEWAY', 112, 5.2, 124.8, Math.PI, 15, 1.7, { back: '#16181b' }); for (const s of [-1, 1]) this.box(b, 112 + s * 8, 0, 125.1, 0.6, 6.6, 0.6, WHITE); this.box(b, 112, 4.2, 125.1, 16, 2, 0.5, DARK, 0, 0, { bottom: true });
    { // Driving school hut and its classroom window.
      this.box(b, 74, 0, 96, 16, 3.6, 7, C('#e6e1d3')); this.box(b, 74, 3.6, 96, 17, 0.35, 8, C('#1f7a4c')); this.box(b, 74, 0.8, 99.56, 13, 2, 0.08, C('#ffe2b0'), 0.9); this.box(b, 66.6, 0, 99.58, 1.3, 2.4, 0.1, DARK); this.solid(74, 0, 96, 16, 3.8, 7); this.sign('MERIDIAN DRIVING SCHOOL', 74, 3.1, 99.7, 0, 12, 0.8, { back: '#1f7a4c' }); }
  }
  // Advertising boards share one picture, so all of them are drawn at once.
  boards() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'); BRANDS.forEach((q, i) => { x.fillStyle = q[1]; x.fillRect(0, i * 128, 512, 128); x.fillStyle = q[2]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 92px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(q[0], 256, i * 128 + 68, 480); }); const t = new THREE.CanvasTexture(c); t.own = true; t.colorSpace = THREE.SRGBColorSpace; keen(t);
    const P = [], N = [], U = [], I = [], add = (u, v, w, yaw, i) => { const cs = Math.cos(yaw), sn = Math.sin(yaw), b = P.length / 3; for (const [a, h] of [[-w / 2, 0.1], [w / 2, 0.1], [w / 2, 1.3], [-w / 2, 1.3]]) { P.push(RW.x + u + a * cs, RW.y + h, RW.z + v - a * sn); N.push(sn, 0, cs); } U.push(0, 1 - (i + 1) / 8, 1, 1 - (i + 1) / 8, 1, 1 - i / 8, 0, 1 - i / 8); I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    let i = 0; for (let u = -240; u <= 240; u += 8.6) add(u, -98.2, 8, 0, i++ % 8); for (let u = -152; u <= 152; u += 8.6) if (Math.abs(u) > 118) add(u, 68.4, 8, Math.PI, i++ % 8); for (const s of [-1, 1]) for (let v = -56; v <= 0; v += 8.6) add(s * 291.6, v, 8, s > 0 ? -Math.PI / 2 : Math.PI / 2, i++ % 8); for (const s of [-1, 1]) for (const [u, v, r] of [[274, 45, 0.75], [238, 58.2, 0.1]]) add(s * u, v - 0.6, 8, s > 0 ? Math.PI + r : Math.PI - r, i++ % 8);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, side: THREE.DoubleSide }), { key: 'adboard', wet: true, fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * uNight * .16;' })); m.receiveShadow = true; this.w.scene.add(m);
  }
  lights(b) {
    const mast = (u, v, h = 17) => { b.cyl(RW.x + u, RW.y, RW.z + v, 0.3, 0.16, h, STEEL, 0, 8); this.box(b, u, h, v, 3.4, 1.3, 0.35, DARK); for (let k = 0; k < 8; k++) this.box(b, u - 1.25 + (k % 4) * 0.83, h + 0.15 + (k > 3 ? 0.58 : 0), v, 0.6, 0.44, 0.42, [1, 0.97, 0.9], 5); this.solid(u, 0, v, 0.6, 4, 0.6); };
    for (const u of [-250, -90, 80, 250]) mast(u, -100.6, 19); for (const [u, v] of [[-284, 62], [284, 62], [-130, -8], [56, 34], [192, -8], [-20, -12], [-222, -30], [226, -30]]) mast(u, v); const c = curve(LAYOUT.speed.pts, true, 16), d = curve(LAYOUT.pro.pts, true, 16), done = []; for (const q of [...c.p, ...d.p, ...curve(PIT.pts, false, 24).p]) { if (done.some((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < 15)) continue; done.push(q); this.w.lamps.push([RW.x + q[0], RW.y, RW.z + q[1], 1, 1]); } for (const r of [ARENA, PAD]) for (let u = r[0] + 14; u < r[1]; u += 24) this.w.lamps.push([RW.x + u, RW.y, RW.z + 101, 1.2, 1]);
  }
  // Start gantry with five red lights and the big screen on the infield side.
  gantry(b) {
    const u = this.line + 1; for (const v of [40.6, 56.2]) this.box(b, u, 0, v, 0.5, 7, 0.5, DARK); this.solid(u, 0, 40.6, 0.6, 4, 0.6); this.box(b, u, 6.4, 48.4, 0.9, 1.5, 16.4, DARK, 0, 0, { bottom: true }); this.box(b, u - 0.5, 5.7, 48.4, 0.3, 0.75, 6.4, C('#101214')); this.red = []; for (let k = 0; k < 5; k++) this.red.push([RW.x + u - 0.68, RW.y + 6.08, RW.z + 48.4 - 2.4 + k * 1.2]); this.sign('START / FINISH', u + 0.47, 7.15, 48.4, Math.PI / 2, 11, 1, { back: '#c4281c' }); this.sign('MERIDIAN RACEWAY', u - 0.47, 7.35, 48.4, -Math.PI / 2, 12, 0.8, { back: '#16181b' });
    const g = new THREE.CircleGeometry(0.34, 18).rotateY(-Math.PI / 2); this.lampM = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 5 + this.tree.length); const m = new THREE.Matrix4(), q = new THREE.Matrix4().makeRotationY(Math.PI); this.red.forEach((r, i) => { m.setPosition(...r); this.lampM.setMatrixAt(i, m); }); this.tree.forEach((r, i) => { m.copy(q).multiply(new THREE.Matrix4().makeScale(0.42, 0.42, 0.42)); m.setPosition(r[0], r[1], r[2]); this.lampM.setMatrixAt(5 + i, m); }); this.lampM.frustumCulled = false; this.w.scene.add(this.lampM); this.lamp(0, 0); this.treeSet(-1);
    this.box(b, 6, 0, 33.4, 0.5, 4.2, 0.5, STEEL); this.box(b, -4, 0, 33.4, 0.5, 4.2, 0.5, STEEL); this.box(b, 1, 4, 33.3, 14, 7.6, 0.6, DARK, 0, 0, { bottom: true }); this.solid(1, 0, 33.4, 11, 4, 0.8); const c = (this.cv = document.createElement('canvas')); c.width = 512; c.height = 272; this.tx = new THREE.CanvasTexture(c); this.tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(13.4, 7.1), new THREE.MeshBasicMaterial({ map: this.tx, color: '#d8d8d8' })); s.position.set(RW.x + 1, RW.y + 7.8, RW.z + 33.65); s.matrixAutoUpdate = false; s.updateMatrix(); this.w.scene.add(s); this.screen('MERIDIAN RACEWAY', []);
  }
  // Number of red lights that burn, or all green.
  lamp(n, green) { const c = (this.col ||= new THREE.Color()); for (let i = 0; i < 5; i++) this.lampM.setColorAt(i, green ? c.setRGB(0.1, 3, 0.6) : i < n ? c.setRGB(4.2, 0.12, 0.05) : c.setRGB(0.09, 0.015, 0.012)); this.lampM.instanceColor.needsUpdate = true; }
  // The drag tree: 0 to 2 the ambers, 3 green, 4 red for a jump start.
  treeSet(k, side = 0) { const c = this.col; this.tree.forEach((t, i) => { const s = i < 5 ? -1 : 1, on = t[3] === k && (!side || side === s), A = [[3.4, 1.9, 0.2], [3.4, 1.9, 0.2], [3.4, 1.9, 0.2], [0.1, 3, 0.6], [4.2, 0.12, 0.05]][t[3]]; this.lampM.setColorAt(5 + i, on ? c.setRGB(...A) : c.setRGB(A[0] * 0.03, A[1] * 0.03, A[2] * 0.03)); }); this.lampM.instanceColor.needsUpdate = true; }
  screen(title, rows) { const x = this.cv.getContext('2d'); x.fillStyle = '#0c1013'; x.fillRect(0, 0, 512, 272); x.fillStyle = '#c4281c'; x.fillRect(0, 0, 512, 44); x.fillStyle = '#fff'; x.font = 'italic 800 32px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(title, 14, 24, 484); if (!rows.length) { x.textAlign = 'center'; x.font = 'italic 800 84px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText('MR', 256, 166); } rows.slice(0, 7).forEach((r, i) => { const y = 62 + i * 30; if (r[2]) { x.fillStyle = '#26343c'; x.fillRect(6, y - 14, 500, 28); } x.fillStyle = r[2] ? '#ffd15c' : '#e8ecee'; x.font = '700 25px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'left'; x.fillText(`${i + 1}  ${r[0]}`, 16, y, 300); x.textAlign = 'right'; x.fillText(r[1], 496, y, 190); }); this.tx.needsUpdate = true; }
  // Spectators: one small seated figure drawn many times. They come for races and events.
  people() {
    const b = new GeoBuilder(), one = [1, 1, 1], skin = [0.72, 0.52, 0.4], leg = [0.1, 0.12, 0.16]; b.box(0, 0.12, 0, 0.36, 0.5, 0.22, one); b.box(0, 0.02, 0.22, 0.34, 0.14, 0.42, leg); b.box(0, -0.4, 0.4, 0.32, 0.44, 0.14, leg); b.cyl(0, 0.62, 0, 0.09, 0.09, 0.06, skin, 0, 6); b.cyl(0, 0.67, 0, 0.09, 0.115, 0.12, skin, 0, 8, false); b.cyl(0, 0.79, 0, 0.115, 0.05, 0.11, [0.09, 0.06, 0.05], 0, 8); for (const s of [-1, 1]) b.box(s * 0.23, 0.16, 0.06, 0.09, 0.42, 0.14, one);
    const n = this.seats.length, m = (this.fans = new THREE.InstancedMesh(b.build(), M.prop, n)), q = new THREE.Matrix4(), col = new THREE.Color(), r = new Float32Array(n).map((_, i) => ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1), ord = [...r.keys()].sort((a, c) => r[a] - r[c]); ord.forEach((i, k) => { const s = this.seats[i]; q.makeRotationY(s[3] + (r[(i * 7) % n] - 0.5) * 0.5); q.setPosition(RW.x + s[0], RW.y + s[1], RW.z + s[2]); m.setMatrixAt(k, q); m.setColorAt(k, col.set(['#c8102e', '#1746a2', '#e8e6e0', '#2b2f33', '#f0b41c', '#2f7a4c', '#8a9199', '#6a2c70'][(i * 5 + (i >> 3)) % 8])); }); m.castShadow = false; m.frustumCulled = false; m.count = 0; this.w.scene.add(m);
  }
  crowd(k) { this.fans.count = Math.round(this.fans.instanceMatrix.count * clamp01(k)); this.fans.visible = this.fans.count > 0; }
}
const ROADS = { grip: 1.05, drag: 0, kind: 'road', road: true }, KERB = { grip: 0.96, drag: 0.004, kind: 'road', road: true, kerb: true }, GRAV = { grip: 0.52, drag: 0.13, kind: 'sand' };
void G;
