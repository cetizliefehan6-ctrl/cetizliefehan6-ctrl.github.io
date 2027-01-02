// The skin a new bumper is built on: a smooth surface measured on each car (cars/tampon.json, made by tampon/yap.py), and the tools that cut openings into it and lay parts along it.
// Everything is described on the right half of the car in two numbers: a, the way along the bumper from its middle, and y, the height above the road, both in metres.
import * as THREE from 'three';
import { clamp, lerp } from '../util.js';

const RAD = Math.PI / 180, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const s5 = (x) => { const t = clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const at = (A, f) => { const i = clamp(Math.floor(f), 0, A.length - 2), t = clamp(f - i, 0, 1); return A[i] + (A[i + 1] - A[i]) * t; };
const cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export { ss, lerp, clamp };

export class Surf {
  // d: the measured numbers of one end; sg: -1 front, 1 rear.
  constructor(d, sg) {
    this.d = d; this.sg = sg; this.ax = d.ax; [this.y0, this.y1] = d.y; this.nt = d.r[0].length; this.ny = d.r.length; this.dt = 72 / (this.nt - 1);
    // how far the coarse surface is from the exact edges
    this.top = d.rt.map((r, t) => r - this.grid(t, d.t[t])); this.side = d.re.map((r, j) => { const y = lerp(this.y0, this.y1, j / (this.ny - 1)), t = d.e[j]; return r - this.grid(t, y) - this.topOff(t, y); });
    const ym = (d.b + d.t[0]) / 2, N = 144, A = (this.A = new Float32Array(N + 1)); let px = 0, pz = 0; for (let i = 0; i <= N; i++) { const t = (i / N) * 72 * RAD, r = this.rho((i / N) * 72, clamp(ym, d.b, this.yt((i / N) * 72))), x = r * Math.sin(t), z = r * Math.cos(t); if (i) A[i] = A[i - 1] + Math.hypot(x - px, z - pz); px = x; pz = z; }
  }
  grid(t, y) { const R = this.d.r, u = clamp(t / this.dt, 0, this.nt - 1), v = clamp(((y - this.y0) / (this.y1 - this.y0)) * (this.ny - 1), 0, this.ny - 1), i = Math.min(this.nt - 2, u | 0), j = Math.min(this.ny - 2, v | 0), f = u - i, g = v - j, row = (q) => { const r = R[clamp(q, 0, this.ny - 1)]; return cub(r[i ? i - 1 : 1], r[i], r[i + 1], r[Math.min(this.nt - 1, i + 2)], f); }; return cub(row(j - 1), row(j), row(j + 1), row(j + 2), g); }
  topOff(t, y) { return at(this.top, t) * (1 - s5((this.yt(t) - y) / 0.13)); }
  rho(t, y) { const e = at(this.d.e, ((y - this.y0) / (this.y1 - this.y0)) * (this.ny - 1)), s = at(this.side, ((y - this.y0) / (this.y1 - this.y0)) * (this.ny - 1)); return (this.grid(t, y) + this.topOff(t, y) + s * s5((t - e + 14) / 14)) / 1000; }
  yt(t) { return at(this.d.t, t); }
  edge(y) { return at(this.d.e, clamp((y - this.y0) / (this.y1 - this.y0), 0, 1) * (this.ny - 1)); }
  // between way and angle
  th(a) { const A = this.A, n = A.length - 1; let lo = 0, hi = n; a = clamp(a, 0, A[n]); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= a) lo = m; else hi = m; } return ((lo + (a - A[lo]) / (A[hi] - A[lo] || 1)) / n) * 72; }
  way(t) { return at(this.A, (clamp(t, 0, 72) / 72) * (this.A.length - 1)); }
  // a point of the surface, moved outwards by o along the normal
  base(a, y, q = []) { const t = this.th(Math.abs(a)), r = this.rho(t, y), x = r * Math.sin(t * RAD); q[0] = a < 0 ? -x : x; q[1] = y; q[2] = this.ax + this.sg * r * Math.cos(t * RAD); return q; }
  // Outward normal, and the two directions along the surface: sideways (ta) and up (tu).
  frame(a, y) { const h = 0.006, p = this.base(a + h, y), q = this.base(a - h, y), u = this.base(a, y + h), v = this.base(a, y - h), X = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], U = [u[0] - v[0], u[1] - v[1], u[2] - v[2]], lx = Math.hypot(...X) || 1, lu = Math.hypot(...U) || 1; for (let i = 0; i < 3; i++) { X[i] /= lx; U[i] /= lu; } let n = [X[1] * U[2] - X[2] * U[1], X[2] * U[0] - X[0] * U[2], X[0] * U[1] - X[1] * U[0]]; const l = Math.hypot(...n) || 1, t = this.th(Math.abs(a)) * RAD, s = (n[0] * Math.sin(t) * Math.sign(a || 1) + n[2] * this.sg * Math.cos(t) < 0 ? -1 : 1) / l; n = [n[0] * s, n[1] * s, n[2] * s]; return { n, ta: X, tu: U }; }
  normal(a, y) { return this.frame(a, y).n; }
  // where the surface has turned this many degrees away from straight ahead, at half height
  turned(deg) { const ym = (this.d.b + this.yt(0)) / 2, N = 60, L = this.way(this.edge(ym)); for (let i = 1; i <= N; i++) { const a = (i / N) * L, n = this.normal(a, clamp(ym, this.d.b, this.yt(this.th(a)))); if (Math.atan2(Math.abs(n[0]), n[2] * this.sg) / RAD >= deg) return a; } return L; }
}

/* ---------- shapes ---------- */
// Signed distances in metres, negative inside. Openings are made of these.
export const circle = (x, y, r) => (a, b) => Math.hypot(a - x, b - y) - r;
export const pill = (x0, y0, x1, y1, r) => (a, b) => { const dx = x1 - x0, dy = y1 - y0, t = clamp(((a - x0) * dx + (b - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(a - x0 - dx * t, b - y0 - dy * t) - r; };
export function poly(P, r = 0.02) { // corners rounded by r: the outline is drawn in by r and let out again
  let A = 0; const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; } const V = A < 0 ? [...P].reverse() : P, L = V.map((p, i) => { const q = V[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l, (p[0] * dy - p[1] * dx) / l]; });
  const I = V.map((p, i) => { const u = L[(i + n - 1) % n], v = L[i], D = u[0] * v[1] - u[1] * v[0], c0 = u[2] - r, c1 = v[2] - r; return Math.abs(D) < 1e-6 ? [p[0] - v[0] * r, p[1] - v[1] * r] : [(c0 * v[1] - c1 * u[1]) / D, (u[0] * c1 - v[0] * c0) / D]; });
  return (a, b) => { let d = 1e9, ins = false; for (let i = 0, j = n - 1; i < n; j = i++) { const p = I[i], q = I[j], ex = q[0] - p[0], ey = q[1] - p[1], wx = a - p[0], wy = b - p[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), x = wx - ex * t, y = wy - ey * t; d = Math.min(d, x * x + y * y); if (p[1] > b !== q[1] > b && a < ((q[0] - p[0]) * (b - p[1])) / (q[1] - p[1]) + p[0]) ins = !ins; } return (ins ? -1 : 1) * Math.sqrt(d) - r; };
}
// The same shape on both sides of the middle counts as one when it crosses it.
export const both = (f) => (a, b) => Math.min(f(a, b), f(-a, b));
export const any = (...F) => (a, b) => { let d = 1e9; for (const f of F) { const v = f(a, b); if (v < d) d = v; } return d; };
export const and = (f, g) => (a, b) => Math.max(f(a, b), g(a, b));
export const not = (f) => (a, b) => -f(a, b);

/* ---------- collecting triangles ---------- */
// What a surface looks like: colour 0-255, light it gets, metal, roughness, surface code (carAssets CODE), pattern.
export const MAT = {
  paint: { p: 1, c: [255, 255, 255], ao: 1, m: 0.3, r: 0.3 }, black: { c: [30, 31, 33], ao: 1, m: 0, r: 0.52 }, gloss: { c: [14, 15, 17], ao: 1, m: 0.05, r: 0.13 }, dark: { c: [9, 9, 10], ao: 0.3, m: 0, r: 0.9 }, carbon: { c: [6, 6, 7], ao: 1, m: 0.24, r: 0.24, code: 17 },
  mesh: { c: [44, 45, 48], ao: 0.5, m: 0.2, r: 0.5, code: 19, w: 0 }, diamond: { c: [44, 45, 48], ao: 0.5, m: 0.2, r: 0.5, code: 19, w: 1 }, cooler: { c: [150, 154, 160], ao: 0.72, m: 0.85, r: 0.42, code: 19, w: 2 }, slats: { c: [40, 41, 44], ao: 0.5, m: 0.1, r: 0.5, code: 19, w: 3 },
  chrome: { c: [236, 238, 240], ao: 1, m: 1, r: 0.09 }, alu: { c: [176, 180, 184], ao: 1, m: 0.95, r: 0.36 }, rubber: { c: [22, 22, 23], ao: 1, m: 0, r: 0.8 }, red: { c: [214, 22, 26], ao: 1, m: 0.05, r: 0.35 }, amber: { c: [255, 150, 30], ao: 1, m: 0.1, r: 0.2, code: 7 }, drl: { c: [236, 240, 246], ao: 1, m: 0.1, r: 0.15, code: 4 }, lamp: { c: [226, 230, 236], ao: 1, m: 0.35, r: 0.1, code: 3 }, yellow: { c: [255, 214, 92], ao: 1, m: 0.3, r: 0.1, code: 3 }, refl: { c: [150, 12, 16], ao: 1, m: 0.1, r: 0.18 }, rain: { c: [210, 20, 22], ao: 1, m: 0.1, r: 0.2, code: 5 }, work: { c: [232, 236, 240], ao: 1, m: 0.3, r: 0.12, code: 8 }, strap: { c: [205, 24, 30], ao: 1, m: 0, r: 0.8 },
};
export class Heap {
  constructor() { this.P = []; this.N = []; this.C = []; this.D = []; this.I = []; this.n = 0; }
  vert(p, n, m, k = 1) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(m.c[0], m.c[1], m.c[2], Math.round(255 * clamp(m.ao * k, 0, 1))); this.D.push(Math.round(255 * m.m), Math.round(255 * m.r), (m.code || 0) * 8, 128 + (m.w || 0)); /* 128: part of a new bumper, so the shader keeps it */ return this.n++; }
  tri(a, b, c) { this.I.push(a, b, c); }
  // Turns a triangle so that it faces the way its corners' normals say.
  face(a, b, c) { const P = this.P, N = this.N, x = (i) => P[i * 3], y = (i) => P[i * 3 + 1], z = (i) => P[i * 3 + 2], ux = x(b) - x(a), uy = y(b) - y(a), uz = z(b) - z(a), vx = x(c) - x(a), vy = y(c) - y(a), vz = z(c) - z(a), nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, s = nx * (N[a * 3] + N[b * 3] + N[c * 3]) + ny * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + nz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]); if (s < 0) this.I.push(a, c, b); else this.I.push(a, b, c); }
  quad(p, n, m, k) { const q = p.map((v, i) => this.vert(v, Array.isArray(n[0]) ? n[i] : n, m, Array.isArray(k) ? k[i] : k)); this.face(q[0], q[1], q[2]); this.face(q[0], q[2], q[3]); }
  // The other side of the car.
  mirror() { const n = this.n, m = this.I.length; for (let i = 0; i < n; i++) { this.P.push(-this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]); this.N.push(-this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]); for (let k = 0; k < 4; k++) { this.C.push(this.C[i * 4 + k]); this.D.push(this.D[i * 4 + k]); } } for (let i = 0; i < m; i += 3) this.I.push(this.I[i] + n, this.I[i + 2] + n, this.I[i + 1] + n); this.n += n; }
  flip() { for (let i = 0; i < this.n; i++) { this.P[i * 3] *= -1; this.N[i * 3] *= -1; } for (let i = 0; i < this.I.length; i += 3) { const t = this.I[i + 1]; this.I[i + 1] = this.I[i + 2]; this.I[i + 2] = t; } }
  join(h) { const o = this.n; for (const k of ['P', 'N', 'C', 'D']) for (const v of h[k]) this[k].push(v); for (const i of h.I) this.I.push(i + o); this.n += h.n; }
}
// One geometry out of the same bumper in three finenesses, in the form the car files have.
export function pack(H) {
  const P = [], N = [], C = [], D = [], I = [], lod = []; let n = 0; for (const h of H) { for (const v of h.P) P.push(v); for (const v of h.N) N.push(v); for (const v of h.C) C.push(v); for (const v of h.D) D.push(v); lod.push([I.length, h.I.length]); for (const i of h.I) I.push(i + n); n += h.n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('vcol', new THREE.BufferAttribute(new Uint8Array(C), 4, true)); g.setAttribute('vdat', new THREE.BufferAttribute(new Uint8Array(D), 4, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); g.computeBoundingSphere(); return { geo: g, lod, pool: [] };
}
