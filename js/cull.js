// What nobody can see is not sent to the graphics card. Cars and people come in sets that are drawn with one command each, so the card cannot leave single ones out by itself; here they are sorted first.
import * as THREE from 'three';

// 1: behind the driver, only the mirrors (or a long shadow) show it. 2: ahead or beside, in the main picture. 0: nowhere to be seen.
export class Sight {
  constructor(g) { this.g = g; this.x = this.z = 0; this.vx = 0; this.vz = -1; this.k = 1.2; this.all = true; this.back = 0; this.d = new THREE.Vector3(); this.one = []; this.two = []; }
  look(cam) {
    const d = cam.getWorldDirection(this.d), l = Math.hypot(d.x, d.z), g = this.g, p = g.player, m = p?.mirrors; this.x = cam.position.x; this.z = cam.position.z; this.all = g.state === 'photo' || l < 0.45; this.vx = d.x / (l || 1); this.vz = d.z / (l || 1); this.k = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect * 1.12 + 0.12;
    this.back = m?.live ? m.level?.far || 0 : 0; if (this.back) { this.fx = p.fwd.x; this.fz = p.fwd.z; this.cx = p.pos.x; this.cz = p.pos.z; }
  }
  // `reach` is how far outside the picture something still matters: its own size and its shadow. `far` limits what the mirrors show.
  of(x, z, reach = 30, far = 1e9) {
    if (this.all) return 2; const dx = x - this.x, dz = z - this.z, f = dx * this.vx + dz * this.vz, s = Math.abs(dz * this.vx - dx * this.vz), seen = f > -reach && s < Math.max(0, f) * this.k + reach;
    if (this.back) { const bx = x - this.cx, bz = z - this.cz, b = -(bx * this.fx + bz * this.fz); /* the three glasses together open about so wide */ if (b > -0.6) return seen || (b < Math.min(far, this.back) && Math.abs(bz * this.fx - bx * this.fz) < 13 + b * 0.7) ? 1 : 0; } return seen ? 2 : 0;
  }
  // Those the mirrors need come first, so a mirror can stop after them. Answers how many that are.
  sort(list, out, reach, far) { const b = this.two; b.length = out.length = 0; for (const o of list) { const c = this.of(o.x, o.z, reach, far); if (c === 1) out.push(o); else if (c) b.push(o); } const n = out.length; for (const o of b) out.push(o); return n; }
}

// On phones and at the lower settings: what would be only a few points in the picture is left out. A house far down the road costs the card as much as the one next to the car.
// `near` is the smallest size an object may have in the picture (its radius over the distance), `far` the same from `at` metres on.
export class Reach {
  constructor() { this.l = []; this.i = 0; this.n = -1; this.t = 0; this.k = null; this.c = new THREE.Vector3(); }
  set(k) { this.k = k || null; if (!this.k) { for (const o of this.l) this.show(o, true); } this.t = 0; }
  show(o, on) { if (on === o.on) return; o.on = on; o.m.layers.mask = on ? o.mask : 0; }
  // The list is made anew now and then: maps come and go while somebody drives.
  gather(scene) {
    const old = new Map(); for (const o of this.l) old.set(o.m, o); const l = [], add = (m) => { if (!m.isMesh || !m.frustumCulled || m.children.length || m.userData.keep) return; let o = old.get(m); if (o) old.delete(m); else { const g = m.geometry, one = g?.boundingSphere || (g?.attributes?.position && !g.isInstancedBufferGeometry ? (g.computeBoundingSphere(), g.boundingSphere) : null); if (!one) return; if (m.isInstancedMesh && !m.boundingSphere) m.computeBoundingSphere(); m.updateWorldMatrix(true, false); const all = m.isInstancedMesh ? m.boundingSphere : one; o = { m, s: all, r: Math.min(one.radius, all.radius), R: all.radius, on: true, mask: m.layers.mask }; } l.push(o); };
    for (const a of scene.children) { if (a.isMesh) add(a); else if (a.isGroup && !a.userData.live) for (const b of a.children) { if (b.isMesh) add(b); else if (b.isGroup && b.children.length > 40) for (const c of b.children) add(c); } } for (const o of old.values()) this.show(o, true); this.l = l;
  }
  update(dt, scene, cam) {
    const k = this.k; if (!k) return; if ((this.t -= dt) <= 0) { this.t = 1.5; this.gather(scene); } const l = this.l, n = Math.min(l.length, Math.ceil(l.length / 10)), p = cam.position; for (let j = 0; j < n; j++) { if (this.i >= l.length) this.i = 0; const o = l[this.i++], c = this.c.copy(o.s.center).applyMatrix4(o.m.matrixWorld), d = Math.max(1, Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) - o.R), q = o.r / d; this.show(o, q > (d > k.at ? k.far : k.near) * (o.on ? 0.9 : 1)); }
  }
}

// Things that were built as one piece for the whole map are cut up by map cell. Only the pieces in view are drawn then, in the picture, in its shadows and in the mirrors.
export function splitWide(scene) { for (const _ of splitting(scene)) void _; }
export function* splitting(scene, cell = 210, min = 2400, reach = 240) {
  let n = 0; for (const m of [...scene.children]) {
    const g = m.geometry; if (!m.isMesh || m.isInstancedMesh || !g?.attributes?.position || g.isInstancedBufferGeometry || Array.isArray(m.material) || m.children.length || g.groups.length || g.morphAttributes.position || !m.frustumCulled || m.customDepthMaterial) continue;
    const ni = g.index ? g.index.count : g.attributes.position.count; if (ni / 3 < min) continue; g.boundingSphere || g.computeBoundingSphere(); if (g.boundingSphere.radius < reach) continue; for (const k in g.attributes) if (g.attributes[k].isInterleavedBufferAttribute) { n = -1; break; } if (n < 0) { n = 0; continue; }
    m.updateMatrixWorld(true); const P = g.attributes.position, ix = g.index?.array, at = (i) => (ix ? ix[i] : i), sets = new Map(), v = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < ni; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(P, at(i + k))); c.multiplyScalar(1 / 3).applyMatrix4(m.matrixWorld); const key = `${Math.floor(c.x / cell)},${Math.floor(c.z / cell)}`; let a = sets.get(key); if (!a) sets.set(key, (a = [])); a.push(at(i), at(i + 1), at(i + 2)); }
    if (sets.size < 2) continue; yield 0; const par = m.parent; for (const a of sets.values()) {
      const map = new Map(), idx = new Uint32Array(a.length), from = []; a.forEach((i, j) => { let k = map.get(i); if (k === undefined) { k = from.length; map.set(i, k); from.push(i); } idx[j] = k; }); const q = new THREE.BufferGeometry(); for (const k in g.attributes) { const s = g.attributes[k], w = s.itemSize, o = new s.array.constructor(from.length * w); from.forEach((i, j) => { for (let t = 0; t < w; t++) o[j * w + t] = s.array[i * w + t]; }); q.setAttribute(k, new THREE.BufferAttribute(o, w, s.normalized)); }
      q.setIndex(new THREE.BufferAttribute(from.length > 65535 ? idx : new Uint16Array(idx), 1)); q.computeBoundingSphere(); const o = new THREE.Mesh(q, m.material); o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale); o.updateMatrix(); o.matrixAutoUpdate = false; o.castShadow = m.castShadow; o.receiveShadow = m.receiveShadow; o.renderOrder = m.renderOrder; o.layers.mask = m.layers.mask; o.visible = m.visible; o.name = m.name; par.add(o); n++;
    }
    par.remove(m); g.dispose();
  } return n;
}
// The same for a set of equal posts.
export function splitPosts(m, cell = 210) {
  const sets = new Map(), M = new THREE.Matrix4(), par = m.parent; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); const k = `${Math.floor(M.elements[12] / cell)},${Math.floor(M.elements[14] / cell)}`; let a = sets.get(k); if (!a) sets.set(k, (a = [])); a.push(i); } for (const a of sets.values()) { const q = new THREE.InstancedMesh(m.geometry, m.material, a.length); a.forEach((i, j) => { m.getMatrixAt(i, M); q.setMatrixAt(j, M); }); q.castShadow = m.castShadow; q.receiveShadow = m.receiveShadow; q.renderOrder = m.renderOrder; q.userData = { ...m.userData }; q.computeBoundingSphere(); par.add(q); } par.remove(m); m.dispose();
}
