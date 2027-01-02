// Tyres of every kind, fitted to any wheel: the car's own rubber is taken out of the wheel and a tyre with its own tread, shoulder and side wall takes its place.
import * as THREE from 'three';
import { KIND, rubber } from './doku.js';
import { tyre } from './sekil.js';
export { KIND, rubber, tyre };

// Splits a wheel piece into rim and rubber. `c` centre, `b` rim radius, `w` width, all in the measures of the file. Returns { ix, lod, took } with the sides x0 and x1 of the rubber, `rim`, how far the metal reaches, and `low`, where a separate tyre begins. Kept with the piece.
export function bare(p, c, b, w) {
  if (p.bare) return p.bare; const P = p.geo.attributes.position.array, I = p.geo.index.array, D = p.geo.attributes.vdat.array, C = p.geo.attributes.vcol.array, tex = !!p.geo.attributes.uv, own = p.grp === 't:tyre', out = new I.constructor(I.length), lod = [], metal = [], low = []; let n = 0, x0 = 1, x1 = -1, took = 0;
  const N = P.length / 3, rr = new Float32Array(N); for (let i = 0; i < N; i++) rr[i] = Math.hypot(P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]);
  p.lod.forEach(([o, len], L) => {
    const s = n; for (let i = o; i < o + len; i += 3) {
      const a = I[i], e = I[i + 1], f = I[i + 2], mn = Math.min(rr[a], rr[e], rr[f]), mx = Math.max(rr[a], rr[e], rr[f]), x = (P[a * 3] + P[e * 3] + P[f * 3]) / 3 - c[0], code = Math.floor(D[a * 4 + 2] / 8 + 0.5), hard = D[a * 4] > 90; let go = false;
      if (Math.abs(x) < w * 0.6 && code === 0) { if (own) go = mx > b * 0.9; else if (tex) go = mn > b * 0.985; else if (!hard) go = mn > b * 0.985 || (mx > b * 1.03 && mn > b * 0.9 && C[a * 4] + C[a * 4 + 1] + C[a * 4 + 2] < 200); }
      if (go) { took++; if (mn > b * 1.05) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } if (own && !L && x < -w * 0.25) low.push(mn); } else { out[n++] = a; out[n++] = e; out[n++] = f; if (!L && (code === 1 || (hard && !tex)) && mx > b * 0.95 && Math.abs(x) < w * 0.56) metal.push(mx); }
    } lod.push([s, n - s]);
  });
  const at = (l, q) => (l.length > 12 ? l.sort((u, v) => u - v)[Math.floor((l.length - 1) * q)] : 0); return (p.bare = { ix: new THREE.BufferAttribute(out.slice(0, n), 1), lod, x0, x1, took, rim: at(metal, 0.97), low: at(low, 0.02) });
}
// Where a new tyre has to sit, from all pieces of a wheel: { seat, x0, x1 }.
export function seat(list, b, R, w) {
  const t = list.filter((q) => q.took), rim = Math.max(0, ...list.map((q) => q.rim)), low = Math.max(0, ...list.map((q) => q.low)), x0 = Math.min(1, ...t.map((q) => q.x0)), x1 = Math.max(-1, ...t.map((q) => q.x1)), ok = x0 < -w * 0.2 && x1 > w * 0.2; return { seat: Math.min(R * 0.92, rim || low || b), x0: ok ? x0 : -w / 2, x1: ok ? x1 : w / 2 };
}
