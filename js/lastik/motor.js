// Motorcycle wheels: pieces that must not turn with them are hung elsewhere, and a tyre of any kind can take the place of the modelled one.
import * as THREE from 'three';
import { KIND, rubber } from './doku.js';
import { tyre } from './sekil.js';
import { chainPoints } from './zincir.js';

// Where the tyre begins, as a part of the radius: front, rear.
const SEAT = { mt07: [0.825, 0.74], duke: [0.75, 0.74], vino: [0.68, 0.68], bravo: [0.85, 0.855], cub: [0.85, 0.85], r3: [0.79, 0.77], v4: [0.72, 0.66], ds200: [0.69, 0.68], dt125: [0.8, 0.71], kx300: [0.73, 0.72], rod: [0.79, 0.71], glide: [0.73, 0.72], hyper: [0.68, 0.68], vsp: [0.64, 0.64], ybr: [0.75, 0.7], herald: [0.83, 0.81], cafe: [0.68, 0.68], nc7: [0.645, 0.645], cb11: [0.8, 0.81], tri9: [0.72, 0.7], fat: [0.63, 0.63], izh: [0.75, 0.75] }, PLANE = { v4: [-0.0455, -0.0285] };
const axle = (S, f) => [0, f ? S.rF : S.rR, -(f ? S.axF : S.axR)];
// Splits the triangles of every level in two by a test; the piece keeps what passes, the rest comes back as { ix, lod }.
function part(p, test) { const I = p.geo.index.array, keep = new I.constructor(I.length), rest = new I.constructor(I.length), a = [], b = []; let n = 0, m = 0; for (const [o, len] of p.lod) { const s = n, t = m; for (let i = o; i < o + len; i += 3) { if (test(I[i], I[i + 1], I[i + 2])) { keep[n++] = I[i]; keep[n++] = I[i + 1]; keep[n++] = I[i + 2]; } else { rest[m++] = I[i]; rest[m++] = I[i + 1]; rest[m++] = I[i + 2]; } } a.push([s, n - s]); b.push([t, m - t]); } return [{ ix: new THREE.BufferAttribute(keep.slice(0, n), 1), lod: a }, { ix: new THREE.BufferAttribute(rest.slice(0, m), 1), lod: b }]; }
const like = (p, q) => { const g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(q.ix); g.boundingSphere = p.geo.boundingSphere; return g; };
// Chains and brackets that were modelled as a piece of the wheel go to the swing arm and the fork. Done once for each file.
export function loosen(d, id, S) {
  if (d.loose) return; d.loose = true; for (const p of [...d.parts]) { const f = p.part === 'rimF'; if (!f && p.part !== 'rimR') continue; const c = axle(S, f), q = chainPoints(p.geo.attributes.position.array, p.geo.index.array.subarray(p.lod[0][0]), p.lod[0][1], c, c[1], f ? S.wF : S.wR, f ? null : PLANE[id] || null); if (!q || !q.m) continue; const [a, b] = part(p, (i) => !q.f[i]); p.geo.index = a.ix; p.lod = a.lod; d.parts.push({ part: f ? 'legs' : 'swing', grp: p.grp, geo: like(p, b), lod: b.lod }); }
}
// The wheel without its rubber, kept with the piece.
function naked(p, id, S) {
  if (p.bare) return p.bare; const f = p.part === 'rimF', c = axle(S, f), R = c[1], b = SEAT[id][f ? 0 : 1] * R, w = f ? S.wF : S.wR, P = p.geo.attributes.position.array, r = (i) => Math.hypot(P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]), x = (i) => Math.abs(P[i * 3]) < w * 0.62; const D = p.geo.attributes.vdat.array, C = p.geo.attributes.vcol.array, soft = p.geo.attributes.uv ? () => false : (i) => D[i * 4 + 2] < 4 && D[i * 4] < 77 && C[i * 4] + C[i * 4 + 1] + C[i * 4 + 2] < 160, [a] = part(p, (i, j, k) => !(x(i) && x(j) && x(k) && Math.min(r(i), r(j), r(k)) > b * (soft(i) ? 0.93 : 0.985))); return (p.bare = a);
}
// `rims` lists [mesh, piece]. Puts a tyre of a kind on both wheels, or brings the modelled one back for 'road'. Returns what has been added.
export function shoeBike(car, rims, kind) {
  const K = kind === 'road' ? null : KIND[kind], S = car.S, out = []; for (const [m, p] of rims) { const old = m.geometry, q = K ? naked(p, car.id, S) : p, g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(K ? q.ix : p.geo.index); g.boundingSphere = p.geo.boundingSphere; g.src = q; g.own = true; g.keep = !!K; g.setDrawRange(...q.lod[car.lod]); m.geometry = g; if (old.own) old.dispose(); else old.src.pool.push(old); }
  if (K) for (const f of [1, 0]) { const c = axle(S, f), R = c[1], w = f ? S.wF : S.wR, M = rubber(kind, car.level > 0), T = tyre({ R, b: SEAT[car.id][f ? 0 : 1] * R, x0: -w * 0.47, x1: w * 0.47, K, crown: w * 0.26 }); for (const k of ['tread', 'wall']) { const m = new THREE.Mesh(T[k], car.texOf(M[k])); m.name = `${f ? 'rimF' : 'rimR'}/tyre-${k}`; m.renderOrder = -20; m.castShadow = k === 'tread'; m.receiveShadow = true; T[k].setDrawRange(...T[k].src.lod[car.lod]); (f ? car.rimF : car.rimR).add(m); car.list.push(m); out.push(m); } }
  return out;
}
