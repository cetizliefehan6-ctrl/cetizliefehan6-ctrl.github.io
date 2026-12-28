// Small shared helpers: maths, seeded randomness, noise and a geometry builder.
import { MONEY } from './tr/prices.js';
import * as THREE from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapAngle = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
// Lira on screen, rounded to five; the books keep the game's own unit.
export const fmtMoney = (n) => { const v = n * MONEY.rate, r = Math.abs(v) < 100 ? Math.round(v) : Math.round(v / MONEY.step) * MONEY.step; return (r < 0 ? '-' : '') + MONEY.sign + Math.abs(r).toLocaleString('tr-TR'); };
export const fmtTime = (s) => {
  if (!isFinite(s)) return '--:--.--';
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
};
export const nextFrame = () => new Promise((r) => setTimeout(r, 0));

export class RNG {
  constructor(seed = 1) { this.s = seed >>> 0; }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Value noise in [-1, 1] with quintic interpolation.
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function fbm(x, y, oct = 4) {
  let a = 0.5, f = 1, s = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f + i * 17.3, y * f - i * 9.7); a *= 0.5; f *= 2.03; }
  return s;
}
export function ridge(x, y, oct = 4) {
  let a = 0.5, f = 1, s = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x * f + i * 31.1, y * f + i * 11.9));
    n *= n * w; w = clamp01(n * 1.6);
    s += a * n; a *= 0.5; f *= 2.07;
  }
  return s;
}

// Uniform grid used for "what is near this point" queries.
export class SpatialHash {
  constructor(cell = 32) { this.cell = cell; this.map = new Map(); }
  key(x, z) { return (Math.floor(x / this.cell) + 4096) * 8192 + Math.floor(z / this.cell) + 4096; }
  add(x, z, item) {
    const k = this.key(x, z); let a = this.map.get(k);
    if (!a) this.map.set(k, (a = []));
    a.push(item);
  }
  each(x, z, r, fn) {
    const c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const a = this.map.get((i + 4096) * 8192 + j + 4096);
        if (a) for (let k = 0; k < a.length; k++) fn(a[k]);
      }
  }
}

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
export const srgb = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };

// Accumulates coloured primitives into one geometry, so a whole city block costs one draw call.
// `aux` is a free per-vertex number: glow strength, facade seed or car part id, depending on the material.
export class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.a = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v, c, a) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v);
    this.c.push(c[0], c[1], c[2]); this.a.push(a); return this.p.length / 3 - 1;
  }
  // Four corners in counter-clockwise order seen from outside.
  quad(a, b, c, d, col, aux = 0, uv = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const q = uv || [0, 0, 1, 0, 1, 1, 0, 1];
    const s = this.count;
    this.vert(...a, nx, ny, nz, q[0], q[1], col, aux); this.vert(...b, nx, ny, nz, q[2], q[3], col, aux);
    this.vert(...c, nx, ny, nz, q[4], q[5], col, aux); this.vert(...d, nx, ny, nz, q[6], q[7], col, aux);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    return this;
  }
  tri(a, b, c, col, aux = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const s = this.count;
    this.vert(...a, nx, ny, nz, 0, 0, col, aux); this.vert(...b, nx, ny, nz, 1, 0, col, aux); this.vert(...c, nx, ny, nz, 0, 1, col, aux);
    this.i.push(s, s + 1, s + 2);
    return this;
  }
  // Axis-aligned box centred on x/z, standing on y. `rot` turns it about its own vertical axis.
  box(x, y, z, w, h, d, col, aux = 0, rot = 0, opt = {}) {
    const cs = Math.cos(rot), sn = Math.sin(rot), hw = w / 2, hd = d / 2;
    const P = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    const A = P(-hw, 0, hd), B = P(hw, 0, hd), C = P(hw, h, hd), D = P(-hw, h, hd);
    const E = P(-hw, 0, -hd), F = P(hw, 0, -hd), G = P(hw, h, -hd), H = P(-hw, h, -hd);
    const U = opt.uv; // [unitsPerMetreHorizontal, unitsPerMetreVertical, vOffset]
    const uv = (len) => (U ? [0, U[2], len * U[0], U[2], len * U[0], U[2] + h * U[1], 0, U[2] + h * U[1]] : null);
    this.quad(A, B, C, D, col, aux, uv(w)); this.quad(B, F, G, C, col, aux, uv(d));
    this.quad(F, E, H, G, col, aux, uv(w)); this.quad(E, A, D, H, col, aux, uv(d));
    if (!opt.noTop) this.quad(D, C, G, H, opt.top || col, opt.topAux ?? aux);
    if (opt.bottom) this.quad(E, F, B, A, col, aux);
    return this;
  }
  cyl(x, y, z, r0, r1, h, col, aux = 0, seg = 8, cap = true) {
    const s = this.count, sl = (r0 - r1) / h;
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), l = Math.hypot(1, sl);
      this.vert(x + cs * r0, y, z + sn * r0, cs / l, sl / l, sn / l, i / seg, 0, col, aux);
      this.vert(x + cs * r1, y + h, z + sn * r1, cs / l, sl / l, sn / l, i / seg, 1, col, aux);
    }
    for (let i = 0; i < seg; i++) { const a = s + i * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    if (cap && r1 > 0.001) {
      const c = this.vert(x, y + h, z, 0, 1, 0, 0.5, 0.5, col, aux), b = this.count;
      for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2; this.vert(x + Math.cos(t) * r1, y + h, z + Math.sin(t) * r1, 0, 1, 0, 0, 0, col, aux); }
      for (let i = 0; i < seg; i++) this.i.push(c, b + i + 1, b + i);
    }
    return this;
  }
  // A rectangular bar between two points.
  bar(a, b, w, h, col, aux = 0) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1;
    d[0] /= L; d[1] /= L; d[2] /= L;
    let s = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [-d[2], 0, d[0]];
    const sl = Math.hypot(...s); s = s.map((v) => v / sl);
    const u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const P = (q, i, j) => [q[0] + s[0] * w * i + u[0] * h * j, q[1] + s[1] * w * i + u[1] * h * j, q[2] + s[2] * w * i + u[2] * h * j];
    const A = [P(a, -0.5, -0.5), P(a, 0.5, -0.5), P(a, 0.5, 0.5), P(a, -0.5, 0.5)], B = [P(b, -0.5, -0.5), P(b, 0.5, -0.5), P(b, 0.5, 0.5), P(b, -0.5, 0.5)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[j], A[i], B[i], B[j], col, aux); }
    this.quad(A[0], A[1], A[2], A[3], col, aux); this.quad(B[3], B[2], B[1], B[0], col, aux);
    return this;
  }
  geo(g, m, col, aux = 0) {
    const s = this.count, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
    if (m) _nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i);
      if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      this.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0, col || (C ? [C.getX(i), C.getY(i), C.getZ(i)] : [1, 1, 1]), aux);
    }
    const flip = m && m.determinant() < 0;
    if (g.index) for (let i = 0; i < g.index.count; i += 3) {
      const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2);
      if (flip) this.i.push(s + a, s + c, s + b); else this.i.push(s + a, s + b, s + c);
    } else for (let i = 0; i < P.count; i += 3) { if (flip) this.i.push(s + i, s + i + 2, s + i + 1); else this.i.push(s + i, s + i + 1, s + i + 2); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

export const mat4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

// Joins still meshes that share a material into larger pieces, so the card gets fewer commands. Pieces stay inside a cell of the map, which keeps the ones out of view cheap.
export function* joinStill(group, cell = 320) {
  const sets = new Map(), c = new THREE.Vector3(); for (const m of [...group.children]) { if (!m.isMesh || m.isInstancedMesh || m.children.length || Array.isArray(m.material)) continue; m.updateMatrix(); m.updateMatrixWorld(true); const q = m.geometry; q.computeBoundingSphere(); c.copy(q.boundingSphere.center).applyMatrix4(m.matrixWorld); const k = [m.material.uuid, m.renderOrder, m.castShadow, m.receiveShadow, Object.keys(q.attributes).sort().map((n) => n + q.attributes[n].itemSize + q.attributes[n].array.constructor.name + q.attributes[n].normalized).join(), Math.floor(c.x / cell), Math.floor(c.z / cell)].join('|'); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m); }
  for (const l of sets.values()) {
    yield 0; if (l.length < 2) continue; let nv = 0, ni = 0; for (const m of l) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; } const g = new THREE.BufferGeometry(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const n in l[0].geometry.attributes) { const a0 = l[0].geometry.attributes[n], out = new a0.array.constructor(nv * a0.itemSize); let o = 0; for (const m of l) { const a = m.geometry.attributes[n]; out.set(a.array.subarray(0, a.count * a.itemSize), o); if (n === 'position' || n === 'normal') { if (n === 'normal') nm.getNormalMatrix(m.matrixWorld); for (let i = 0; i < a.count; i++) { const j = o + i * 3; v.set(out[j], out[j + 1], out[j + 2]); if (n === 'position') v.applyMatrix4(m.matrixWorld); else v.applyMatrix3(nm).normalize(); out[j] = v.x; out[j + 1] = v.y; out[j + 2] = v.z; } } o += a.count * a.itemSize; } g.setAttribute(n, new THREE.BufferAttribute(out, a0.itemSize, a0.normalized)); }
    let o = 0, b = 0; for (const m of l) { const q = m.geometry, n = q.attributes.position.count, x = q.index; if (x) for (let i = 0; i < x.count; i++) idx[o++] = x.array[i] + b; else for (let i = 0; i < n; i++) idx[o++] = i + b; b += n; } g.setIndex(new THREE.BufferAttribute(idx, 1));
    const r = l[0], q = new THREE.Mesh(g, r.material); q.renderOrder = r.renderOrder; q.castShadow = r.castShadow; q.receiveShadow = r.receiveShadow; q.matrixAutoUpdate = false; for (const m of l) { group.remove(m); m.geometry.dispose(); } group.add(q);
  }
}
// Text that goes into markup.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Shapes that are the same on every map (street furniture) are made once and kept.
const MADE = new Map();
export const once = (n, f) => { let g = MADE.get(n); if (!g) MADE.set(n, (g = f())); return g; };
