// Heaps of ploughed snow along the kerbs. One low ridge beside every road, raised by the shader as high as the road service has pushed it.
import * as THREE from 'three';
import { G, M, patch } from './materials.js';
import { RNG, clamp01, noise2 } from './util.js';

const PROF = [[-0.5, 0], [-0.12, 0.62], [0.34, 1], [0.86, 0.66], [1.35, 0]], STEP = 2.6;
export function* snowbanks(world) {
  const net = world.net, cells = new Map(), rng = new RNG(77), group = new THREE.Group(), o = {}, keep = world.spots, lots = net.lots;
  for (const e of net.edges) {
    const hw = e.spec.w / 2, s0 = e.trimA + 5, s1 = e.len - e.trimB - 5; if (s1 - s0 < 14) continue; if (e.id % 6 === 5) yield e.id / net.edges.length;
    for (const sd of [1, -1]) { let run = null; const off = hw + (e.spec.walk ? 0.12 : 0.42); for (let s = s0; s <= s1; s += STEP) {
      net.at(e, s, sd * off, o); const f = e.flag[Math.min(e.n - 1, Math.round(s / e.ds))], n = noise2(o.x * 0.06 + 40, o.z * 0.06), gap = f === 2 || n < -0.22 || keep.some((q) => Math.abs(q.x - o.x) < 13 && Math.abs(q.z - o.z) < 13) || lots.some((l) => { const dx = o.x - l.x, dz = o.z - l.z; return Math.abs(dx * l.tx + dz * l.tz) < l.w / 2 + 1 && Math.abs(dx * l.nx + dz * l.nz) < l.d / 2 + 6; }); if (gap) { run = null; continue; }
      const key = `${Math.floor(o.x / 380)},${Math.floor(o.z / 380)}`; let c = cells.get(key); if (!c) cells.set(key, (c = { p: [], n: [], a: [], m: [], i: [] })); if (run && run.c !== c) run = null; const b = c.p.length / 3, k = clamp01(0.55 + n * 0.8 + rng.range(-0.18, 0.18)) * (run ? 1 : 0), y = o.y - (f === 1 ? 0 : 0.02);
      const rx = (o.x - net.at(e, s, 0, {}).x) / off, rz = (o.z - net.at(e, s, 0, {}).z) / off; PROF.forEach(([q, h], j) => { const w = q + (j && j < 4 ? rng.range(-0.1, 0.1) : 0); c.p.push(o.x + rx * w, y, o.z + rz * w); c.m.push(o.x + rx * 0.3, o.z + rz * 0.3); c.a.push(h * k * (j && j < 4 ? rng.range(0.82, 1.1) : 1)); const t = (j - 2) * 0.55; c.n.push(rx * t, 1, rz * t); });
      if (run) for (let j = 0; j < 4; j++) { const A = run.b + j, B = b + j; const p = c.p, ux = p[B * 3] - p[A * 3], uz = p[B * 3 + 2] - p[A * 3 + 2], vx = p[A * 3 + 3] - p[A * 3], vz = p[A * 3 + 5] - p[A * 3 + 2]; if (uz * vx - ux * vz > 0) c.i.push(A, B, A + 1, B, B + 1, A + 1); else c.i.push(A, A + 1, B, B, A + 1, B + 1); } run = { b, c };
    } }
  }
  const mat = (M.mound ||= patch(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.92, side: THREE.DoubleSide }), { key: 'mound', snow: -1, vPars: 'attribute float aux; attribute vec2 mid; uniform vec4 uSnowR; uniform sampler2D uNoise; varying float vH;\n', vBegin: 'float bk = uSnowR.w * aux; transformed.xz = mix(mid, position.xz, .4 + .6 * min(1., uSnowR.w * 1.5)); float lump = texture2D(uNoise, position.xz * .083).r + texture2D(uNoise, position.xz * .31).g * .7; bk *= .45 + .75 * lump; transformed.xz += (vec2(lump) - .8) * .28 * step(.05, aux) * uSnowR.w; transformed.y += bk * .85 - .05; vH = aux;\n', fPars: 'varying float vH;\n',
    fColor: 'vec3 mw = vFogW + cameraPosition; float mn = texture2D(uNoise, mw.xz * .21 + mw.y * .3).g, mg = texture2D(uNoise, mw.xz * 1.1 + mw.y).b; diffuseColor.rgb = mix(vec3(.56, .6, .67) * (.84 + .3 * mn), vec3(.2, .19, .18), clamp((.42 - vH) * .6 + (mg - .55) * .55 + (mn - .5) * .5 + uIce.y * .22, 0., .7));', fNormal: '{ vec3 q = vFogW + cameraPosition; float a = texture2D(uNoise, q.xz * .55).g, b = texture2D(uNoise, q.xz * .55 + vec2(.013, 0.)).g, c = texture2D(uNoise, q.xz * .55 + vec2(0., .013)).g; vec3 g2 = texture2D(uGrainN, q.xz * .7 + q.y * .5).xyz * 2. - 1.; normal = normalize(normal + mat3(viewMatrix) * (vec3(a - b, 0., a - c) * 4.5 + vec3(g2.x, 0., g2.y) * .3)); }' }));
  for (const c of cells.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(c.a, 1)); g.setAttribute('mid', new THREE.Float32BufferAttribute(c.m, 2)); g.setIndex(c.i); g.normalizeNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); }
  group.visible = false; world.scene.add(group); world.banks = group; return group;
}
// Shown only while there is something to show, near the camera.
export function showBanks(world, cam) { const g = world.banks; if (!g) return; const on = G.uSnowR.value.w > 0.03; if (g.visible !== on) g.visible = on; if (on) for (const m of g.children) { const s = m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); m.visible = Math.hypot(s.center.x - cam.x, s.center.z - cam.z) < s.radius + 420; } }
