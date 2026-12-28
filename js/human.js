// People: one jointed body used for the player's character and, drawn as instances, for everyone else in the city.
import * as THREE from 'three';
import { G, patch } from './materials.js';
import { RNG, lerp } from './util.js';

// Bones: 0 hips, 1 chest, 2 head, 3/4 left arm, 5/6 right arm, 7/8/11 left leg, 9/10/12 right leg.
export const J = { hips: [0, 0.95, 0], chest: [0, 1.06, 0], neck: [0, 1.5, 0.01], shL: [-0.19, 1.405, 0.005], elL: [-0.222, 1.13, 0.012], shR: [0.19, 1.405, 0.005], elR: [0.222, 1.13, 0.012], thL: [-0.093, 0.92, 0], knL: [-0.1, 0.5, 0], anL: [-0.1, 0.09, 0.012], thR: [0.093, 0.92, 0], knR: [0.1, 0.5, 0], anR: [0.1, 0.09, 0.012] };
// Parts: 0 skin, 1 hair, 2 top, 3 trousers, 4 shoes, 5 forearm, 6 shin, 7 eyes, 8 hat, 9 long hair, 10 glasses, 11 shirt front, 12 skirt, 13 bag, 14 umbrella, 15 phone.
export const PARTS_N = 16;
class Body {
  constructor() { this.p = []; this.n = []; this.b = []; this.i = []; }
  v(x, y, z, nx, ny, nz, a, b, w, part) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.b.push(a, b, w, part); return this.p.length / 3 - 1; }
  // Rows: [x, y, z, half-width, half-depth, bone a, bone b, share of b, part].
  tube(rows, seg = 10, cap = 3) {
    const at = []; rows.forEach((r, k) => { const p = rows[Math.max(0, k - 1)], q = rows[Math.min(rows.length - 1, k + 1)], dy = q[1] - p[1] || 1e-3, sl = -((q[3] - p[3]) / dy); const ring = []; for (let i = 0; i <= seg; i++) { const t = (i / seg) * 6.28319, c = Math.cos(t), s = Math.sin(t); ring.push(this.v(r[0] + c * r[3], r[1], r[2] + s * r[4], c / r[3] * 0.1, sl, s / r[4] * 0.1, r[5], r[6], r[7], r[8])); } at.push(ring); });
    const up = rows[rows.length - 1][1] > rows[0][1]; for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < seg; i++) { const a = at[k][i], b = at[k][i + 1], c = at[k + 1][i], d = at[k + 1][i + 1]; if (up) this.i.push(a, c, b, b, c, d); else this.i.push(a, b, c, b, d, c); }
    for (const [e, bit] of [[0, 1], [rows.length - 1, 2]]) if (cap & bit) { const r = rows[e], ny = (e ? 1 : -1) * (up ? 1 : -1), c = this.v(r[0], r[1] + ny * Math.min(r[3], r[4]) * 0.35, r[2], 0, ny, 0, r[5], r[6], r[7], r[8]); for (let i = 0; i < seg; i++) { const a = at[e][i], b = at[e][i + 1]; if (ny > 0) this.i.push(a, c, b); else this.i.push(a, b, c); } }
  }
  ball(x, y, z, rx, ry, rz, bone, part, { t0 = 0, t1 = 1, seg = 12, rows = 8, f = null, both = false } = {}) { const at = []; for (let j = 0; j <= rows; j++) { const v = lerp(t0, t1, j / rows) * Math.PI, ring = []; for (let i = 0; i <= seg; i++) { const u = (i / seg) * 6.28319; let X = Math.sin(v) * Math.cos(u), Y = Math.cos(v), Z = Math.sin(v) * Math.sin(u); const k = f ? f(X, Y, Z) : [1, 1, 1]; ring.push(this.v(x + X * rx * k[0], y + Y * ry * k[1], z + Z * rz * k[2], X / rx, Y / ry, Z / rz, bone, bone, 0, part)); } at.push(ring); } for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = at[j][i], b = at[j][i + 1], c = at[j + 1][i], d = at[j + 1][i + 1]; this.i.push(a, b, c, b, d, c); if (both) this.i.push(a, c, b, b, c, d); } }
  box(x, y, z, w, h, d, bone, part) { const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, N = g.attributes.normal, s = this.p.length / 3; for (let i = 0; i < P.count; i++) this.v(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z, N.getX(i), N.getY(i), N.getZ(i), bone, bone, 0, part); for (const q of g.index.array) this.i.push(s + q); }
  build(inst) { const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('bone', new THREE.Float32BufferAttribute(this.b, 4)); g.setIndex(this.i); return g; }
}
export function humanGeometry(hi = true, inst = false) {
  const b = new Body(), S = hi ? 14 : 8, T = hi ? 16 : 9;
  b.tube([[0, 0.8, 0, 0.12, 0.088, 0, 0, 0, 3], [0, 0.86, 0.004, 0.158, 0.112, 0, 0, 0, 3], [0, 0.93, 0.008, 0.168, 0.124, 0, 0, 0, 3], [0, 1.0, 0.004, 0.156, 0.113, 0, 1, 0.2, 3], [0, 1.035, 0, 0.15, 0.108, 0, 1, 0.45, 3]], T, 3);
  b.tube([[0, 0.955, 0.006, 0.176, 0.13, 0, 1, 0.08, 2], [0, 1.02, 0.002, 0.162, 0.12, 0, 1, 0.4, 2], [0, 1.1, -0.002, 0.158, 0.114, 1, 1, 0, 2], [0, 1.2, -0.006, 0.172, 0.122, 1, 1, 0, 2], [0, 1.31, -0.006, 0.19, 0.128, 1, 1, 0, 2], [0, 1.39, 0, 0.186, 0.114, 1, 1, 0, 2], [0, 1.445, 0.008, 0.132, 0.09, 1, 1, 0, 2], [0, 1.478, 0.012, 0.072, 0.064, 1, 1, 0, 2]], T, 3);
  b.tube([[0, 1.45, 0.012, 0.055, 0.055, 1, 1, 0, 0], [0, 1.51, 0.008, 0.05, 0.052, 1, 2, 0.6, 0], [0, 1.57, 0.004, 0.05, 0.055, 2, 2, 0, 0]], S, 0);
  // Head: narrower at the chin, flatter at the back, with a nose, ears and eyes.
  b.ball(0, 1.645, 0.0, 0.0775, 0.118, 0.096, 2, 0, { seg: T, rows: hi ? 12 : 7, f: (x, y, z) => [1 - Math.max(0, -y) * 0.26, 1, 1 - Math.max(0, -y) * (z > 0 ? 0.34 : 0.1)] }); b.ball(0, 1.628, -0.097, 0.013, 0.022, 0.017, 2, 0, { seg: 7, rows: 5 }); for (const s of [-1, 1]) { b.ball(s * 0.077, 1.64, 0.006, 0.011, 0.026, 0.018, 2, 0, { seg: 6, rows: 4 }); b.ball(s * 0.031, 1.658, -0.0875, 0.0105, 0.0085, 0.006, 2, 7, { seg: 7, rows: 4 }); }
  b.ball(0, 1.662, 0.008, 0.085, 0.117, 0.1, 2, 1, { t1: 0.6, seg: T, rows: 7, f: (x, y, z) => [1, z < -0.25 && y < 0.55 ? 0.62 + y * 0.6 : 1, z < 0 && y < 0.42 ? 0.86 : 1.02] }); b.ball(0, 1.6, 0.04, 0.088, 0.165, 0.074, 2, 9, { t0: 0.16, t1: 0.86, seg: T, rows: 6, f: (x, y, z) => [1, 1, z < -0.1 ? 0.3 : 1] });
  b.ball(0, 1.69, 0.004, 0.092, 0.1, 0.106, 2, 8, { t1: 0.52, seg: T, rows: 5 }); b.box(0, 1.69, -0.125, 0.135, 0.012, 0.085, 2, 8); for (const s of [-1, 1]) b.box(s * 0.034, 1.658, -0.099, 0.048, 0.032, 0.006, 2, 10); b.box(0, 1.664, -0.099, 0.03, 0.006, 0.006, 2, 10);
  b.box(0, 1.27, -0.128, 0.085, 0.3, 0.012, 1, 11);
  for (const s of [-1, 1]) {
    const A = s < 0 ? 3 : 5, F = A + 1, L = s < 0 ? 7 : 9, K = L + 1, O = s < 0 ? 11 : 12; b.tube([[s * 0.16, 1.435, 0.006, 0.04, 0.05, 1, A, 0.4, 2], [s * 0.196, 1.408, 0.006, 0.062, 0.064, 1, A, 0.75, 2], [s * 0.207, 1.33, 0.007, 0.056, 0.058, A, A, 0, 2], [s * 0.214, 1.23, 0.01, 0.049, 0.05, A, A, 0, 2], [s * 0.219, 1.175, 0.012, 0.046, 0.047, A, F, 0.15, 2]], S, 1); b.tube([[s * 0.219, 1.2, 0.011, 0.043, 0.044, A, F, 0.1, 5], [s * 0.222, 1.13, 0.012, 0.042, 0.044, A, F, 0.5, 5], [s * 0.225, 1.05, 0.006, 0.041, 0.042, F, F, 0, 5], [s * 0.229, 0.94, -0.004, 0.033, 0.034, F, F, 0, 5], [s * 0.23, 0.9, -0.008, 0.031, 0.032, F, F, 0, 5]], S, 2);
    b.tube([[s * 0.23, 0.91, -0.008, 0.025, 0.028, F, F, 0, 0], [s * 0.231, 0.875, -0.012, 0.024, 0.036, F, F, 0, 0], [s * 0.23, 0.82, -0.016, 0.02, 0.036, F, F, 0, 0], [s * 0.226, 0.765, -0.016, 0.013, 0.025, F, F, 0, 0]], hi ? 9 : 6, 2); b.ball(s * 0.222, 0.85, -0.05, 0.011, 0.03, 0.013, F, 0, { seg: 6, rows: 4 });
    b.tube([[s * 0.075, 0.95, 0.006, 0.08, 0.1, 0, L, 0.35, 3], [s * 0.09, 0.87, 0.004, 0.09, 0.1, 0, L, 0.8, 3], [s * 0.096, 0.75, 0, 0.079, 0.086, L, L, 0, 3], [s * 0.099, 0.62, -0.003, 0.064, 0.07, L, L, 0, 3], [s * 0.1, 0.55, -0.004, 0.058, 0.063, L, K, 0.2, 3]], S, 0); b.tube([[s * 0.1, 0.565, -0.003, 0.055, 0.06, L, K, 0.18, 6], [s * 0.1, 0.5, -0.002, 0.054, 0.059, L, K, 0.5, 6], [s * 0.1, 0.4, 0.008, 0.055, 0.058, K, K, 0, 6], [s * 0.1, 0.25, 0.012, 0.046, 0.048, K, K, 0, 6], [s * 0.1, 0.1, 0.014, 0.043, 0.046, K, O, 0.3, 6]], S, 0);
    b.ball(s * 0.102, 0.05, -0.035, 0.046, 0.056, 0.125, O, 4, { seg: S, rows: 7, f: (x, y, z) => [1, y < 0 ? 0.85 : z < -0.25 ? 0.72 : 1.25, 1] });
  }
  b.tube([[0, 0.5, 0.004, 0.215, 0.2, 0, 0, 0, 12], [0, 0.75, 0.004, 0.19, 0.165, 0, 0, 0, 12], [0, 0.94, 0.004, 0.172, 0.13, 0, 0, 0, 12], [0, 1.02, 0.004, 0.155, 0.114, 0, 1, 0.4, 12]], T, 0);
  b.box(0, 1.27, 0.165, 0.24, 0.34, 0.12, 1, 13); b.box(0, 1.2, 0.235, 0.18, 0.16, 0.04, 1, 13); b.box(0.231, 0.8, -0.05, 0.01, 0.075, 0.13, 6, 15);
  { const x = 0.23, y = 0.84, z = -0.02; b.box(x, y, z - 0.36, 0.014, 0.014, 0.8, 6, 14); const at = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 12; i++) { const a = (i / 12) * 6.28319, r = (j / 4) * 0.52; at.push(b.v(x + Math.cos(a) * r, y + Math.sin(a) * r, z - 0.76 + r * r * 0.72, Math.cos(a) * r, Math.sin(a) * r, -1, 6, 6, 0, 14)); } for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const a = j * 13 + i, c = a + 13; b.i.push(at[a], at[a + 1], at[c], at[a + 1], at[c + 1], at[c], at[a], at[c], at[a + 1], at[a + 1], at[c], at[c + 1]); } }
  return b.build(inst);
}
const SKINS = ['#f2cdb0', '#e0ac85', '#c68a60', '#a0673f', '#7a4a2c', '#52311f'], HAIRS = ['#17130f', '#3a2517', '#6b4423', '#b3844a', '#8d8d8d', '#7a2f1c'];

/* ---------- a crowd: the walk cycle runs in the vertex shader ---------- */
const V = (a) => `vec3(${a.map((v) => v.toFixed(3)).join(', ')})`;
const CROWD_PARS = /* glsl */`attribute vec4 bone, iP, iA, iF; attribute vec3 iS, iH, iT, iB, iO; varying vec3 vCl; varying float vPt;
vec3 rx(vec3 p, vec3 o, float a) { float c = cos(a), s = sin(a); p -= o; return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c) + o; }
vec3 rz(vec3 p, vec3 o, float a) { float c = cos(a), s = sin(a); p -= o; return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + o; }
bool fl(float b) { return mod(floor(iF.x / b), 2.) > .5; }
// iA: phase, stride 0 to 1, run 0 to 1, pose (0 upright, 1 seated, 2 phone, 3 talking)
vec3 bn(float b, vec3 p, float o) { // o is 1 for points, 0 for directions
  float s = sin(iA.x), c = cos(iA.x), A = iA.y * mix(.46, .8, iA.z), sit = iA.w > .5 && iA.w < 1.5 ? 1. : 0.; vec3 z = vec3(0.);
  if (b > 6.5) { bool L = b < 8.5 || (b > 10.5 && b < 11.5); float sg = L ? 1. : -1., th = mix(s * A * sg + iA.z * .1, 1.5, sit), kn = mix(iA.y * (mix(.08, .3, iA.z) + max(0., c * sg) * mix(.95, 1.6, iA.z)), 1.45, sit); vec3 kp = L ? ${V(J.knL)} : ${V(J.knR)}, hp = L ? ${V(J.thL)} : ${V(J.thR)}; if (b != 7. && b != 9.) p = rx(p, kp * o, -kn); return rx(p, hp * o, th); }
  float lean = iA.w > 3.5 && iA.w < 4.5 ? -.22 : iA.w > 4.5 ? .1 : mix(-iA.z * .18 - iA.y * .03, .08, sit);
  if (b > 2.5) { bool L = b < 4.5; float sg = L ? -1. : 1., ar = s * iA.y * mix(.42, .8, iA.z) * sg, el = mix(.22, 1.45, iA.z), zz = .08; float up = 0.;
    if (iA.w > 1.5 && iA.w < 2.5 && !L) { ar = .62; el = 1.75; } if (iA.w > 4.5) { float tk = sin(iA.x * 2.3 + sg * 1.4); ar = 2.5 + tk * .14; el = .5 + tk * .3; } else if (iA.w > 3.5) { float tk = sin(iA.x * 2.1 + sg * 1.1); ar = .95 + tk * .16; el = .55 - tk * .28; } else if (iA.w > 2.5) { float tk = sin(iA.x * 1.7 + sg); ar = .28 + tk * .16; el = 1.05 + tk * .35; } if (sit > .5) { ar = .5; el = .7; } if (fl(64.) && !L) { ar = .34; el = 1.3; }
    vec3 ep = L ? ${V(J.elL)} : ${V(J.elR)}, sp = L ? ${V(J.shL)} : ${V(J.shR)}; if (b == 4. || b == 6.) p = rx(p, ep * o, el); p = rz(p, sp * o, zz * sg); p = rx(p, sp * o, ar); return rx(p, ${V(J.chest)} * o, lean); }
  if (b > 1.5) { p = rx(p, ${V(J.neck)} * o, iA.w > 1.5 && iA.w < 2.5 ? -.42 : iA.w > 4.5 ? .55 : iA.w > 3.5 ? -.3 : sin(iA.x * .5) * .04); return rx(p, ${V(J.chest)} * o, lean); }
  if (b > .5) return rx(p, ${V(J.chest)} * o, lean); return p;
}
vec3 crowd(vec3 p, float o) { vec3 q = mix(bn(bone.x, p, o), bn(bone.y, p, o), bone.z); if (o > .5) { q.y += iA.y * mix(.012, .04, iA.z) * abs(cos(iA.x)) - iA.y * .02; if (iA.w > .5 && iA.w < 1.5) q.y -= .47; q *= iF.y; } float c = cos(iP.w), s = sin(iP.w); return vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c); }
bool hidden() { float t = bone.w; if (t == 1.) return fl(1.); if (t == 8.) return !fl(1.); if (t == 9.) return !fl(2.); if (t == 10.) return !fl(32.); if (t == 11.) return !fl(4.); if (t == 12.) return !fl(8.) && !fl(128.); if (t == 13.) return !fl(16.); if (t == 14.) return !fl(64.); if (t == 15.) return !(iA.w > 1.5 && iA.w < 2.5); return false; }
`;
export class Crowd {
  constructor(scene, max) {
    this.max = max; this.own = []; const g = (this.geo = humanGeometry(false, true)), at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.iP = at('iP', 4); this.iA = at('iA', 4); this.iF = at('iF', 4); this.iS = at('iS', 3); this.iH = at('iH', 3); this.iT = at('iT', 3); this.iB = at('iB', 3); this.iO = at('iO', 3); g.instanceCount = 0;
    const vb = 'vPt = bone.w; if (fl(128.) && (bone.w == 2. || bone.w == 5. || bone.w == 12.)) transformed += normal * (bone.w == 12. ? .02 : .026); transformed = crowd(transformed, 1.) + iP.xyz; if (hidden()) transformed = iP.xyz; float cp = bone.w; vCl = cp == 0. ? iS : cp == 1. || cp == 9. ? iH : cp == 2. ? iT : cp == 12. && fl(128.) ? iT : cp == 3. || cp == 12. ? iB : cp == 4. ? iO : cp == 5. ? (iF.z > .5 ? iS : iT) : cp == 6. ? (iF.w > .5 ? iS : iB) : cp == 8. ? iO : cp == 11. ? vec3(.8) : cp == 13. ? iO * .6 : cp == 14. ? iO : vec3(.01);';
    this.mat = patch(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.8 }), { key: 'crowd', vPars: CROWD_PARS, vNormal: 'objectNormal = crowd(objectNormal, 0.);', vBegin: vb, fPars: 'varying vec3 vCl; varying float vPt;\n', fColor: 'diffuseColor.rgb = vCl;' }); this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); this.depth.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CROWD_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vb); };
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.customDepthMaterial = this.depth; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    // A soft contact shadow under every pair of feet, so nobody seems to float.
    const b = (this.bg = new THREE.InstancedBufferGeometry()), q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); b.index = q.index; b.setAttribute('position', q.attributes.position); b.setAttribute('normal', q.attributes.normal); b.setAttribute('uv', q.attributes.uv); b.setAttribute('iP', this.iP); b.setAttribute('iA', this.iA); b.instanceCount = 0; this.blob = new THREE.Mesh(b, patch(new THREE.MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { key: 'blob', matte: 1, lamp: false, vPars: 'attribute vec4 iP, iA; varying vec2 vBl;\n', vBegin: 'vBl = uv * 2. - 1.; { float c = cos(iP.w), s = sin(iP.w); vec3 q = transformed * vec3(.86, 0., iA.y > .3 ? 1.2 : .8); transformed = iA.w > .5 && iA.w < 1.5 ? iP.xyz : vec3(q.x * c + q.z * s, .06, -q.x * s + q.z * c) + iP.xyz; }', fPars: 'varying vec2 vBl;\n', fColor: 'diffuseColor.a = .5 * pow(max(0., 1. - dot(vBl, vBl)), 1.6);' })); this.blob.frustumCulled = false; this.blob.renderOrder = 1; scene.add(this.blob);
  }
  // Writes the look of one person into slot i.
  look(i, p) { const c = p.look; for (const [a, k] of [[this.iS, 'skin'], [this.iH, 'hair'], [this.iT, 'top'], [this.iB, 'bottom'], [this.iO, 'shoe']]) { a.setXYZ(i, c[k].r, c[k].g, c[k].b); a.needsUpdate = true; } }
  put(i, p, umb) { this.iP.setXYZW(i, p.x, p.y, p.z, p.yaw); this.iA.setXYZW(i, p.ph, p.stride, p.run, p.pose); this.iF.setXYZW(i, p.flags + (umb ? 64 : 0), p.h, p.short, p.bare); }
  end(n, back = n) { this.back = back; this.geo.instanceCount = this.bg.instanceCount = n; this.mesh.visible = this.blob.visible = n > 0; this.iP.needsUpdate = this.iA.needsUpdate = this.iF.needsUpdate = true; }
}
const TOPS = ['#b0342a', '#2d5a87', '#e6e2d6', '#2b2d31', '#5b7a4b', '#c79a3b', '#7d4a75', '#8fa3ad', '#d9733c', '#1f3d36', '#c9c4b8', '#33507a'], BOTS = ['#24344d', '#1d1f22', '#4d4a42', '#7a6a50', '#35415a', '#5c2f2f'], SHOES = ['#1a1a1b', '#e9e7e0', '#6b4a2f', '#9a2f27'];
// `cold` from 0 to 1: how likely it is that somebody wears a long coat, a woollen hat, long sleeves and trousers.
const COATS = ['#1d2026', '#2a3240', '#4a3427', '#5a1f24', '#3b4a3a', '#7d6a52', '#8a8f96', '#26364a', '#c9bfae'];
export function randomLook(r = new RNG(Math.floor(Math.random() * 1e9)), cold = 0) { const c = (h) => new THREE.Color(h), fem = r.chance(0.5), hat = !fem && r.chance(0.18), skirt = fem && r.chance(0.3 * (1 - cold)), warm = r.chance(cold), wool = warm && r.chance(0.55); let f = (warm ? 128 : 0) + (wool && !hat ? 1 : 0) + (hat ? 1 : 0) + (fem && !hat ? 2 : 0) + (r.chance(0.4) ? 4 : 0) + (skirt ? 8 : 0) + (r.chance(0.2) ? 16 : 0) + (r.chance(0.14) ? 32 : 0); return { fem, flags: f, h: (fem ? 0.93 : 1) * r.range(0.95, 1.05), short: !warm && r.chance(0.35 * (1 - cold)) ? 1 : 0, bare: skirt || (!warm && r.chance(0.1 * (1 - cold))) ? 1 : 0, look: { skin: c(r.pick(SKINS)), hair: c(r.pick(HAIRS)), top: c(r.pick(warm ? COATS : TOPS)), bottom: c(r.pick(BOTS)), shoe: c(r.pick(SHOES)) } }; }
void G;
