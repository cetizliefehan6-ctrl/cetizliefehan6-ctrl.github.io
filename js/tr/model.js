// Real famous places, taken from openly licensed 3D scans and models (ASSET_CREDITS.md) and made light: lm/<id>.json holds the shape, lm/<id>.webp the picture.
// A town only notes where one stands; the file arrives later, in the background, and the place appears when it is on the graphics card.
import * as THREE from 'three';
import { card } from '../carAssets.js';
import { patch } from '../materials.js';

const raw = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
// Scans that came out too blue or too dark.
const TINT = { selimiye: [1.62, 1.42, 1.14], dalyan: [1.18, 1.08, 0.92], celsus: [1.25, 1.18, 1.05], hierapolis: [1.2, 1.16, 1.08], sumela: [1.1, 1.06, 1] };
const cache = new Map(), lin = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
// Famous buildings are lit from below at night.
const LIT = 'totalEmissiveRadiance += diffuseColor.rgb * uNight * vec3(1., .74, .44) * .3 * (.55 + .45 * clamp(.6 - vFogW.y * .01, 0., 1.));';
async function picture(url) {
  const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true; t.own = true; return t;
}
// A list of { geo, mat }, the same objects for every copy of a place.
export function shapes(id, base = 'lm/') {
  let q = cache.get(id); if (q) return q;
  q = (async () => {
    const r = await fetch(`${base}${id}.json`); if (!r.ok) throw new Error(`${id} ${r.status}`); const J = await r.json(), out = [];
    for (const g of J.g) {
      const P = new Int16Array(raw(g.p)), n = P.length / 3, p = new Float32Array(n * 3), k = J.q / 32000, geo = new THREE.BufferGeometry(); for (let i = 0; i < p.length; i++) p[i] = P[i] * k; geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); const ix = raw(g.i); geo.setIndex(new THREE.BufferAttribute(g.w ? new Uint32Array(ix) : new Uint16Array(ix), 1));
      if (g.u) { const U = new Uint16Array(raw(g.u)), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[2 * i] = g.uv[0] + (U[2 * i] / 65535) * g.uv[2]; u[2 * i + 1] = g.uv[1] + (U[2 * i + 1] / 65535) * g.uv[3]; } geo.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
      if (g.v) { const V = new Uint8Array(raw(g.v)), c = new Float32Array(n * 3); for (let i = 0; i < c.length; i++) c[i] = lin[V[i]]; geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      // Scans carry their shading in the picture: smooth light over them. Drawn models keep their edges.
      geo.computeVertexNormals(); geo.computeBoundingSphere(); const map = g.t ? await picture(J.tx?.[g.t] ? `data:image/webp;base64,${J.tx[g.t]}` : base + g.t) : null, mat = new THREE.MeshStandardMaterial({ map, vertexColors: !!g.v, roughness: J.r ?? 0.92, metalness: 0, side: J.two ? THREE.DoubleSide : THREE.FrontSide, flatShading: !!J.flat }); patch(mat, { key: 'place', matte: 0.5, snow: 0.5, fEmissive: LIT }); if (!map && !g.v) mat.color.setRGB(...g.c); else if (TINT[id]) mat.color.setRGB(...TINT[id]); out.push({ geo, mat });
    }
    return { list: out, size: J.size };
  })(); cache.set(id, q); q.catch(() => cache.delete(id)); while (cache.size > 24) cache.delete(cache.keys().next().value); return q;
}
// Puts a place into a world. The empty holder goes in at once, so that it moves with its map when the player crosses a border.
export function stand(world, id, x, y, z, yaw = 0, k = 1, shadow = true) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = yaw; h.scale.setScalar(k); h.updateMatrix(); h.matrixAutoUpdate = false; world.scene.add(h); (world.stands ||= []).push({ id, h, shadow }); return h;
}
// Fetches everything a town asked for, one after the other.
export async function furnish(world) {
  const L = world.stands || []; world.stands = []; for (const s of L) {
    if (world.gone || !s.h.parent) continue; try { const m = await shapes(s.id); if (card.stage) await card.stage([...m.list.map((q) => q.mat.map).filter(Boolean), ...m.list.map((q) => q.geo)]); if (world.gone || !s.h.parent) continue; for (const q of m.list) { const o = new THREE.Mesh(q.geo, q.mat); o.castShadow = s.shadow; o.receiveShadow = true; o.matrixAutoUpdate = false; s.h.add(o); } s.h.updateMatrixWorld(true); const p = card.warm?.(s.h); if (p) { s.h.visible = false; void p.then(() => (s.h.visible = true)); } } catch (e) { console.warn('place', s.id, e?.message); }
  }
}
