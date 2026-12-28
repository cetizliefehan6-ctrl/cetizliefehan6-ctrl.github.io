// Hands things to the graphics card before they are needed. A shader, a picture or a shape that arrives in the middle of a drive stops the picture for as long
// as the card needs to take it in, so all of them go through this list: at once while the loading screen is up, and in small portions between frames afterwards.
import * as THREE from 'three';

const bytes = (t) => { const i = t.image; return (i?.width || 0) * (i?.height || 0) * (i?.depth || 1) * 5.4; };
const sizeOf = (g) => { let n = g.index?.array.byteLength || 0; const s = new Set(); for (const k in g.attributes) { const a = g.attributes[k].data || g.attributes[k]; if (!s.has(a)) { s.add(a); n += a.array?.byteLength || 0; } } return n; };
export function texturesOf(root, out = new Set()) {
  const add = (v) => { if (v?.isTexture && !v.isRenderTargetTexture && !v.isDepthTexture && v.image) out.add(v); };
  root.traverse((o) => { for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) { for (const k in m) if (m[k]?.isTexture) add(m[k]); const u = m.uniforms; if (u) for (const k in u) add(u[k]?.value); } }); return out;
}
export class Stager {
  constructor(r) { this.r = r; this.q = []; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.cam = new THREE.PerspectiveCamera(); this.sc = new THREE.Scene(); this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.sc.add(this.m); this.seen = new WeakSet(); }
  // One picture or one shape. Things that are already on the card cost nothing.
  put(x) {
    if (x.isTexture) { if (x.version > 0 && !x.isCubeTexture) this.r.initTexture(x); return; }
    if (this.seen.has(x)) return; this.seen.add(x); const { start, count } = x.drawRange, r = this.r, old = r.getRenderTarget(); x.setDrawRange(0, 3); this.m.geometry = x; const ac = r.autoClear, su = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.render(this.sc, this.cam); r.setRenderTarget(old); r.autoClear = ac; r.shadowMap.autoUpdate = su; r.shadowMap.needsUpdate = nu; x.setDrawRange(start, count);
  }
  // Puts jobs on the list: textures, geometries, or functions. Resolves when the last one is done.
  add(list, first = false) { if (!list.length) return Promise.resolve(); return new Promise((f) => { f.end = true; const l = [...list, f]; if (first) this.q.unshift(...l); else this.q.push(...l); }); }
  // Works on the list until the time or the number of bytes is used up. One job always runs, so the list never stands still.
  run(ms = 2.5, max = 2.2e6) {
    if (!this.q.length) return; const t = performance.now(); let n = 0; do { const x = this.q.shift(); if (typeof x === 'function') { try { x(); } catch (e) { console.warn('warm', e?.message); } } else { this.put(x); n += x.isTexture ? bytes(x) : sizeOf(x); } } while (this.q.length && performance.now() - t < ms && n < max);
  }
  // Gives up what is still waiting, for a map that goes away. Whoever waits for the end is told, or a car that was just being fetched would never appear.
  drop() { for (const x of this.q.splice(0)) if (x.end) x(); }
  // Everything below `root`: shaders first, then pictures and shapes. `like` is the scene whose lights apply, `target` what it will be drawn into.
  jobs(root, cam, like, target, { shaders = true, shapes = true } = {}) {
    const r = this.r, L = [], one = new Map(); if (shaders) { root.traverse((o) => { if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material, k = kind(o); let s = one.get(m); if (!s) one.set(m, (s = new Set())); if (s.has(k)) return; s.add(k); L.push(() => { const old = r.getRenderTarget(); r.setRenderTarget(target); const up = o.parent, ch = o.children; o.children = []; try { r.compile(o, cam, like); } finally { o.children = ch; o.parent = up; r.setRenderTarget(old); } }); }); }
    L.push(...texturesOf(root)); if (shapes) { const g = new Set(); root.traverse((o) => { if (o.geometry && o.isMesh) g.add(o.geometry); }); L.push(...g); } return L;
  }
}
const kind = (o) => `${o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') : ''}${o.isSkinnedMesh ? 's' : ''}${o.geometry?.attributes.color?.itemSize === 4 ? 'a' : ''}`;
// A material that serves two kinds of mesh (single and instanced, say) needs two shaders, and the renderer would work out which one before every draw call.
// Each further kind gets a stand-in that reads all its values from the original.
const seen = new WeakMap();
export function twins(root) {
  let n = 0; root.traverse((o) => { const m = o.material; if (!m || Array.isArray(m) || !o.isMesh) return; const src = m.twinOf || m, k = kind(o); let s = seen.get(src); if (!s) seen.set(src, (s = new Map())); let t = s.get(k); if (!t) { if (!s.size) t = src; else { t = Object.create(src); Object.defineProperty(t, 'twinOf', { value: src }); n++; } s.set(k, t); } if (o.material !== t) o.material = t; }); return n;
}

// The light of the sky, filtered for every roughness. The library does this in one go, which costs as much as a good part of a frame every few seconds.
// Here one small piece is done per frame, into the same picture, so nothing is allocated and no material has to look for its shader again.
export class SkyLight {
  constructor(r, scene, size = 256) { this.r = r; this.scene = scene; this.size = size; this.P = new THREE.PMREMGenerator(r); this.rt = null; this.list = []; this.sigma = 0.015; }
  full() { this.list.length = 0; const rt = this.P.fromScene(this.scene, this.sigma, 0.1, 10, { size: this.size }); this.rt?.dispose(); this.rt = rt; return rt.texture; }
  lost() { this.rt = null; this.P = new THREE.PMREMGenerator(this.r); this.list.length = 0; }
  // Plans a new round. A round that is still running is finished first.
  plan() {
    if (this.list.length || !this.rt) return; const P = this.P, r = this.r, src = P._getSourceTarget(true), dst = this.rt, cc = P._cubeCamera, box = P._boxMesh, L = this.list; if (!this.eye) { this.eye = new THREE.CubeCamera(0.1, 10, src); this.eye.coordinateSystem = r.coordinateSystem; this.eye.updateCoordinateSystem(); this.eye.updateMatrixWorld(true); }
    const face = (t, i, lod, mat, mip) => L.push(() => { const old = r.getRenderTarget(), auto = t.texture.mipmapsAutoUpdate; t.texture.mipmapsAutoUpdate = !!mip; const s = t.width >> lod; t.viewport.set(0, 0, s, s); if (mat) { mat(); box.material = this.mat; } r.setRenderTarget(t, i, lod); if (!mat) r.clear(); r.render(mat ? box : this.scene, mat ? cc.children[i] : this.eye.children[i]); t.viewport.set(0, 0, t.width, t.height); t.texture.mipmapsAutoUpdate = auto; r.setRenderTarget(old); });
    for (let i = 0; i < 6; i++) face(src, i, 0, null, false); const bl = (t, from) => () => { const m = (this.mat = P._blurMaterial); m.uniforms.sigma.value = this.sigma / Math.SQRT2; m.uniforms.envMap.value = from.texture; void t; }; for (let i = 0; i < 6; i++) face(dst, i, 0, bl(dst, src), false); for (let i = 0; i < 6; i++) face(src, i, 0, bl(src, dst), i === 5);
    const top = dst.texture.mipmaps.length - 1; for (let lod = 0; lod <= top; lod++) for (let i = 0; i < 6; i++) face(dst, i, lod, () => { const q = THREE.PMREMGenerator.lodToRoughness(lod, top), soft = lod > top - 3, m = (this.mat = soft ? P._integrationMaterial : P._ggxMaterial), u = m.uniforms; u.envMap.value = src.texture; u.roughness.value = q; if (soft) u.sourceLod.value = Math.log2(this.size / 16); else u.lodBias.value = q > 0 ? Math.log2(this.size) + 0.5 * Math.log2(6 / (256 * q ** 4)) + 0.5 : 0; }, false);
  }
  step(n = 2) { while (n-- > 0 && this.list.length) this.list.shift()(); }
}
