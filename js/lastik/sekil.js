// The body of a tyre: side walls and tread as rings round the x axis, outer side towards -x.
import * as THREE from 'three';
const { PI, cos, sin, round, max, min } = Math;

// Turns a cut through the tyre ([x, r, v] from the outer to the inner side) into a surface. `rep` repeats the picture round the tyre, `dip` lowers the radius between lugs.
function spin(line, seg, rep, turn, dip) {
  const n = line.length, N = (seg + 1) * n, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2), ix = []; const nr = line.map((_, i) => { const a = line[max(0, i - 1)], b = line[min(n - 1, i + 1)], dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr) || 1; return [-dr / l, dx / l]; });
  for (let i = 0; i <= seg; i++) { const t = (i / seg) * PI * 2, c = cos(t), s = sin(t); for (let j = 0; j < n; j++) { const k = i * n + j, [x, r0, v] = line[j], r = r0 - (dip ? dip(i, j) : 0); pos.set([x, r * c, r * s], k * 3); nor.set([nr[j][0], nr[j][1] * c, nr[j][1] * s], k * 3); uv.set([((turn ? -i : i) / seg) * rep, v], k * 2); if (i < seg && j < n - 1) { const a = k, b = k + n; ix.push(a, b, a + 1, b, b + 1, a + 1); } } }
  return { pos, nor, uv, ix, N };
}
function geo(list) {
  let N = 0, I = 0; for (const s of list) { N += s.N; I += s.ix.length; } const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2), ix = N > 65535 ? new Uint32Array(I) : new Uint16Array(I); let n = 0, i = 0; for (const s of list) { pos.set(s.pos, n * 3); nor.set(s.nor, n * 3); uv.set(s.uv, n * 2); for (const q of s.ix) ix[i++] = q + n; n += s.N; }
  const g = new THREE.BufferGeometry(), b = (a, k, z) => g.setAttribute(k, new THREE.BufferAttribute(a, z)); b(pos, 'position', 3); b(nor, 'normal', 3); b(uv, 'uv', 2); g.setAttribute('vcol', new THREE.BufferAttribute(new Uint8Array(N * 4).fill(255), 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g;
}
const tag = (g, rough) => { const n = g.attributes.position.count, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) d[i * 4 + 1] = round(rough * 255); g.setAttribute('vdat', new THREE.BufferAttribute(d, 4, true)); g.setAttribute('whl', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(1), 4)); return g; };
// R outer radius, b radius of the seat on the rim, x0 and x1 the sides of the tyre, K the kind; `flip` for the wheels of the other side, `crown` rounds the tread as on motorcycles.
function shape({ R, b, x0, x1, K, flip = false, coarse = false, crown = 0 }) {
  const c = (x0 + x1) / 2, a = (x1 - x0) / 2, h = R - b, tiles = max(8, round((2 * PI * R) / K.tile)), seg = K.lugs ? tiles * (coarse ? 2 : 4) : coarse ? 56 : 84, line = [];
  const rs = crown ? h * 0.18 : min(h * 0.62, max(h * K.round, 0.008)), tilt = crown ? 0.25 : 0.35, xe = a - rs * 0.55, n = coarse ? 3 : 5, m = coarse ? 2 : 4, drop = crown ? min(crown, h * 0.5) : min(0.005, h * 0.07), neck = crown ? 0.26 : 0.085;
  for (let i = 0; i <= m; i++) { const t = PI * (1 - i / m / 2) - tilt * (1 - i / m); line.push([-xe + rs * 0.55 * cos(t) * 1.0, R - drop - rs + rs * sin(t)]); } for (let i = 1; i < n; i++) { const t = -1 + (2 * i) / n; line.push([xe * t, R - drop * Math.pow(Math.abs(t), crown ? 2 : 2.6)]); } for (let i = m; i >= 0; i--) { const q = line[i]; line.push([-q[0], q[1]]); }
  let L = 0; const s = [0]; for (let i = 1; i < line.length; i++) s.push((L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))); const T = line.map(([x, r], i) => [x + c, r, s[i] / L]);
  const per = K.lugs ? seg / tiles : 0, lug = K.lugs ? (i, j) => { const d = Math.min(j, T.length - 1 - j), q = (((flip ? -i : i) % per) + per) % per; return q === 0 && d <= m + 1 ? 0.011 * (d <= m ? 1 : 0.5) : 0; } : null;
  const [xs, r1] = line[0], side = [[xs, r1, 1]], k = coarse ? 3 : 6; for (let i = 1; i <= k; i++) { const t = i / k, r = r1 + (b + h * 0.05 - r1) * t; side.push([-a * (0.985 + 0.02 * sin(PI * min(1, t * 1.15)) - neck * t * t * t), r, 1 - t * 0.96]); } side.push([-a * (0.925 - neck), b * 0.994, 0.01], [0, b * 0.99, 0]);
  const out = side.slice().reverse().map(([x, r, v]) => [x + c, r, v]), inn = side.map(([x, r, v]) => [-x + c, r, v]); return { tread: [spin(T, seg, tiles, flip, lug)], wall: [spin(out, coarse ? 40 : 72, 2, false), spin(inn, coarse ? 40 : 72, 2, true)] };
}
// Both levels of detail in one body; `src.lod` says which stretch of triangles belongs to which, in the same way as for the parts of a car.
export function tyre(o) {
  const a = shape({ ...o, coarse: false }), z = shape({ ...o, coarse: true }), make = (k, rough) => { const g = tag(geo([...a[k], ...z[k]]), rough), n = a[k].reduce((s, q) => s + q.ix.length, 0), c = g.index.count - n; g.src = { lod: [[0, n], [n, c], [n, c]] }; g.own = g.keep = true; return g; }; return { tread: make('tread', o.K.rough), wall: make('wall', 0.8) };
}
