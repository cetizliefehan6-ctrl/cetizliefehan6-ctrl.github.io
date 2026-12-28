// Buildings, kerbs, fences and ground come in some hundred pieces, so that what lies behind the driver need not be drawn. But every single piece is an order of its own to the
// graphics driver, and a phone spends more time giving orders than drawing. Here all pieces with the same surface lie in one buffer, and one order draws just those in view.
// The pieces themselves stay as they were, outside the scene: whoever hides one or gives it a new shape still finds it (see `check`).
import * as THREE from 'three';

const sign = (g) => { let s = ''; for (const k of Object.keys(g.attributes).sort()) { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute) return null; s += `${k}${a.itemSize}${a.array.constructor.name}${a.normalized ? 'n' : ''} `; } return s; };
const still = (m) => { const p = m.position, q = m.quaternion, s = m.scale; return !p.x && !p.y && !p.z && !q.x && !q.y && !q.z && s.x === 1 && s.y === 1 && s.z === 1; };
const fits = (m) => { const g = m.geometry; return m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !m.isBundle && g?.attributes?.position && !g.isInstancedBufferGeometry && !Array.isArray(m.material) && !m.material.transparent && !m.children.length && m.frustumCulled && !g.groups.length && !g.morphAttributes.position && !m.customDepthMaterial && !Object.hasOwn(m, 'onBeforeRender') && !Object.hasOwn(m, 'onBeforeShadow') && !m.userData.alone && g.drawRange.count === Infinity && still(m); };

const LIVE = new Set(), ver = (g) => { let v = 0; for (const k in g.attributes) v += g.attributes[k].version; return v; };

export class Bundle extends THREE.Mesh {
  constructor(geo, mat, parts) { super(geo, mat); this.isBundle = true; this.frustumCulled = false; this.matrixAutoUpdate = false; this.parts = parts; this.S = new Int32Array(parts.length); this.C = new Int32Array(parts.length); this.f = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.eye = new THREE.Vector3(); this.im = new THREE.Matrix4(); this.age = 0; this.tris = 0; this.reach = null; LIVE.add(this); geo.addEventListener('dispose', () => LIVE.delete(this)); }
  // The pieces this camera sees, nearest first now and then: what is hidden behind a wall costs less that way.
  pick(cam) {
    this.f.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(this.matrixWorld), cam.coordinateSystem, cam.reversedDepth); const P = this.parts, e = this.eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this.im.copy(this.matrixWorld).invert()), k = cam.isPerspectiveCamera ? this.reach : null; let n = 0, t = 0; if (cam.isPerspectiveCamera && --this.age < 0) { this.age = 40; for (const p of P) p.d = p.s.center.distanceToSquared(e) - p.s.radius * p.s.radius; P.sort((a, b) => a.d - b.d); }
    for (const p of P) { if (p.loose || !p.m.visible || (p.home && !p.home.visible) || !this.f.intersectsSphere(p.s)) continue; if (k) { const d = Math.max(1, p.s.center.distanceTo(e) - p.s.radius); if (p.s.radius < (d > k.at ? k.far : k.near) * d) continue; } if (n && this.S[n - 1] + this.C[n - 1] === p.a) this.C[n - 1] += p.n; else { this.S[n] = p.a; this.C[n++] = p.n; } t += p.n; } this.tris = t / 3; return n;
  }
  // A piece that was given another shape or surface since is drawn by itself, until it is as it was. New colours are passed on.
  check() { for (const p of this.parts) { if (p.n0 !== (p.w = ver(p.g))) { p.n0 = p.w; for (const k in this.geometry.attributes) this.geometry.attributes[k].needsUpdate = true; } const own = p.m.geometry !== p.g || p.m.material !== p.k, to = this.parent; if (own === p.loose || !to) continue; p.loose = own; if (own) { p.m.parent = to; to.children.push(p.m); p.m.updateMatrixWorld(true); } else { const i = to.children.indexOf(p.m); if (i >= 0) to.children.splice(i, 1); } } }
  raycast() { /* nobody asks for these */ }
}

// Some of them in every picture: a change shows within a tenth of a second.
let turn = 0; export function checkBundles(reach) { let i = turn++ % 6; for (const b of LIVE) { b.reach = reach || null; if (i++ % 6 === 0 && b.parent) b.check(); } }

// Puts the pieces below `root` together. Works in small steps for a map that is built while somebody drives; `cap` limits the corners of one bundle, which goes to the card in one go.
export function* bundling(root, cap = 4e5, least = 3) {
  const sets = new Map(), look = (box, home) => { for (const m of box.children) { if (m.isGroup && still(m) && box === root && m.children.length > 8 && !m.userData.live) { look(m, m); continue; } if (!fits(m)) continue; const s = sign(m.geometry); if (!s) continue; const k = `${m.material.uuid}|${s}|${+m.castShadow}${+m.receiveShadow}|${m.renderOrder}|${m.layers.mask}|${+!!m.userData.far}|${m.name}`; let l = sets.get(k); if (!l) sets.set(k, (l = [])); l.push([m, home, box]); } }; look(root, null); let made = 0, taken = 0;
  const lists = []; for (const all of sets.values()) { let l = [], n = 0; for (const x of all) { const c = x[0].geometry.attributes.position.count; if (l.length && n + c > cap) { lists.push(l); l = []; n = 0; } l.push(x); n += c; } lists.push(l); }
  for (const l of lists) {
    if (l.length < least) continue; let nv = 0, ni = 0; for (const [m] of l) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; } const g0 = l[0][0].geometry, G = new THREE.BufferGeometry(), A = {}; for (const k in g0.attributes) { const a = g0.attributes[k]; A[k] = new a.array.constructor(nv * a.itemSize); } const I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), parts = []; let v = 0, i = 0, w = 0;
    for (const [m, home] of l) {
      const g = m.geometry, n = g.attributes.position.count, ix = g.index?.array, c = ix ? ix.length : n; g.boundingSphere || g.computeBoundingSphere(); for (const k in A) { const a = g.attributes[k], z = a.itemSize; A[k].set(a.array.length === n * z ? a.array : a.array.subarray(0, n * z), v * z); /* the piece looks into the common buffer from now on: nothing is kept twice */ a.array = A[k].subarray(v * z, (v + n) * z); }
      if (ix) for (let j = 0; j < c; j++) I[i + j] = ix[j] + v; else for (let j = 0; j < c; j++) I[i + j] = v + j; parts.push({ m, g, k: m.material, home, s: g.boundingSphere.clone(), a: i, n: c, loose: false, d: 0, n0: ver(g), w: 0 }); v += n; i += c; if ((w += n) > 9000) { w = 0; yield 0; }
    }
    for (const k in A) { const a = g0.attributes[k]; G.setAttribute(k, new THREE.BufferAttribute(A[k], a.itemSize, a.normalized)); } G.setIndex(new THREE.BufferAttribute(I, 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); const f = l[0][0], b = new Bundle(G, f.material, parts); b.castShadow = f.castShadow; b.receiveShadow = f.receiveShadow; b.renderOrder = f.renderOrder; b.layers.mask = f.layers.mask; b.name = f.name; if (f.userData.far) b.userData.far = true;
    const gone = new Map(); for (const [m, , box] of l) { let s = gone.get(box); if (!s) gone.set(box, (s = new Set())); s.add(m); } for (const [box, s] of gone) box.children = box.children.filter((m) => !s.has(m)); root.add(b); made++; taken += l.length; yield 0;
  }
  return [made, taken];
}
export function bundle(root) { const g = bundling(root); for (;;) { const q = g.next(); if (q.done) return q.value; } }

// Teaches the renderer to draw a bundle: the first run of pieces the usual way, which sets everything up, the others straight after it.
export function useBundles(r) {
  const gl = r.getContext(), ext = gl.getExtension('WEBGL_multi_draw'), f = r.renderBufferDirect; r.renderBufferDirect = function (cam, sc, geo, mat, o, grp) {
    if (!o.isBundle) { f.call(r, cam, sc, geo, mat, o, grp); return; } const n = o.pick(cam); if (!n) return; const g = o.geometry, S = o.S, C = o.C, wide = g.index.array.BYTES_PER_ELEMENT, T = wide === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; g.drawRange.start = S[0]; g.drawRange.count = C[0]; if (f.call(r, cam, sc, geo, mat, o, grp) === false /* its shader is still being built */ || n === 1) return;
    for (let i = 1; i < n; i++) S[i] *= wide; if (ext) ext.multiDrawElementsWEBGL(gl.TRIANGLES, C, 1, T, S, 1, n - 1); else for (let i = 1; i < n; i++) gl.drawElements(gl.TRIANGLES, C[i], T, S[i]); r.info.render.calls++; r.info.render.triangles += o.tris - C[0] / 3;
  };
}
