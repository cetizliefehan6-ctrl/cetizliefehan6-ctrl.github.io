// Trees, palms and grass. Near trees are real geometry from a pool; far trees are lit billboards rendered from the same models.
import * as THREE from 'three';
import { MAP, exitsNow } from './tr/active.js';
import { HALF } from './config.js';
import { PLANE, sideOf } from './tr/seam.js';
import { RNG, GeoBuilder, srgb, mat4, noise2, smoothstep, SpatialHash } from './util.js';
import { G, MAP_GLSL, had, patch, shared, TX } from './materials.js';
import { leafTexture, bladeTexture } from './textures.js';
import { cityDist, suburbDist, shoreDist } from './terrain.js';

const KINDS = ['oak', 'pine', 'palm'];
// Smaller versions of a leaf picture lose cover, which shows as holes and grain. This gives it back.
const SOLID = '{ vec2 tx = vMapUv * 512.; float lv = .5 * log2(max(1., max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.a *= 1. + lv * .4; }\n';
const SIZE = { oak: [9.6, 9.6], pine: [7.4, 14.5], palm: [8.4, 10.4] }; // billboard width and height in metres

function card(g, m, w, h, col, nFrom, bend = 0) {
  // A leaf card whose normals point away from the crown centre, so the crown shades like one soft volume.
  const seg = bend ? 3 : 1, P = [], v = new THREE.Vector3(), n = new THREE.Vector3(), s = g.count;
  for (let i = 0; i <= seg; i++) for (const a of [-0.5, 0.5]) P.push([a * w, i / seg]);
  for (const [a, t] of P) { v.set(a, t * h, bend ? bend * t * t * h : 0).applyMatrix4(m); n.copy(v).sub(nFrom).normalize(); n.y = n.y * 0.7 + 0.35; n.normalize(); const k = 0.62 + 0.42 * Math.min(1, v.distanceTo(nFrom) / 3.6); g.vert(v.x, v.y, v.z, n.x, n.y, n.z, a / w + 0.5, t, [col[0] * k, col[1] * k, col[2] * k], 1); }
  for (let i = 0; i < seg; i++) { const q = s + i * 2; g.i.push(q, q + 1, q + 3, q, q + 3, q + 2); }
}
function treeGeo(kind) {
  const leaf = new GeoBuilder(), wood = new GeoBuilder(), r = new RNG(kind.length * 7 + 3), bark = srgb(kind === 'palm' ? '#8a7458' : '#5a4632');
  if (kind === 'oak') {
    wood.cyl(0, -0.6, 0, 0.36, 0.2, 4.2, bark, 0, 7, false); const c = new THREE.Vector3(0, 5.7, 0);
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.3; wood.bar([0, 2.6 + k * 0.25, 0], [Math.cos(a) * 2.2, 5.2 + (k % 3) * 0.7, Math.sin(a) * 2.2], 0.16, 0.16, bark); }
    for (let k = 0; k < 34; k++) { const y = 1 - (k / 33) * 1.7, q = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4, R = r.range(0.62, 1), p = [Math.cos(a) * q * 2.9 * R, 5.7 + y * 2.5 * R, Math.sin(a) * q * 2.9 * R], s = r.range(3, 4.1); const m = mat4(p[0], p[1], p[2], r.range(0, 6.28), 1, r.range(-0.9, 0.9), r.range(-0.5, 0.5)).multiply(mat4(0, -s / 2, 0)); const v = r.range(0.82, 1.18); card(leaf, m, s, s, [v, v, v * 0.95], c); }
  } else if (kind === 'pine') {
    wood.cyl(0, -0.6, 0, 0.3, 0.05, 14, bark, 0, 6, false); const c = new THREE.Vector3(0, 5, 0);
    for (let l = 0; l < 14; l++) { const y = 1.7 + l * 0.92, L = 3.9 * (1 - l / 15.5) + 0.35, n = l > 10 ? 5 : 8; for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + l * 0.7, v = r.range(0.78, 1.15); card(leaf, mat4(0, y + 0.55, 0, a, 1, 0, 0).multiply(mat4(0, 0, 0, 0, 1, Math.PI * 0.5 + 0.4 + r.range(-0.3, 0.3))), L * 0.78, L, [v, v, v], c); } }
    for (let k = 0; k < 3; k++) card(leaf, mat4(0, 12.4, 0, k * 1.05), 1.1, 2, [1, 1, 1], c);
  } else {
    let p = [0, -0.5, 0]; for (let k = 0; k < 7; k++) { const q = [Math.sin(k * 0.16) * k * 0.19, 0.8 + k * 1.25, 0]; wood.bar(p, q, 0.36 - k * 0.022, 0.36 - k * 0.022, bark); p = q; } const c = new THREE.Vector3(p[0], p[1] - 1.6, 0);
    for (let k = 0; k < 15; k++) { const a = k * 2.4, up = 0.95 - (k / 15) * 1.15; const m = mat4(p[0], p[1], p[2], a, 1, Math.PI / 2 - up, 0); card(leaf, m, 1.7, 4.1, [1, 1, 0.95], c, 0.34); }
  }
  if (kind === 'palm') { const u = leaf.u; for (let i = 0; i < u.length; i += 2) { const a = u[i]; u[i] = u[i + 1]; u[i + 1] = a; } }
  if (kind === 'pine') { const u = leaf.u; for (let i = 0; i < u.length; i += 2) u[i + 1] = 1 - u[i + 1]; }
  return { leaf: leaf.build(), wood: wood.build() };
}

// Renders the near model once into a small texture, which every distant tree of that kind uses, in every map.
function portrait(k, g, map, renderer, rt = new THREE.WebGLRenderTarget(512, 512, { samples: 4, anisotropy: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })) {
    const [w, h] = SIZE[k];
    const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.1, 60); cam.position.set(0, 0, 30);
    const a = new THREE.Mesh(g.leaf, new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.35 })), b = new THREE.Mesh(g.wood, new THREE.MeshBasicMaterial({ vertexColors: true })); sc.add(a, b); if (k === 'palm') { a.position.x = b.position.x = -0.4; }
    const r = renderer, col = new THREE.Color(); r.getClearColor(col); const al = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(k === 'pine' ? 0x101c0e : 0x1d290e, 0); r.clear(); r.render(sc, cam); r.setRenderTarget(null); r.setClearColor(col, al); a.material.dispose(); b.material.dispose();
    return rt;
}
// The pictures were on the card that went away.
export const repaintTrees = (renderer) => { for (const k of KINDS) { const rt = had('far ' + k); if (rt) portrait(k, had('tree ' + k), had('leaf ' + k), renderer, rt); } };
export class Vegetation {
  constructor(world, q, renderer) {
    this.world = world; this.q = q; this.scene = world.scene; this.hash = new SpatialHash(48); this.items = { oak: [], pine: [], palm: [] }; this.near = {}; this.last = new THREE.Vector3(1e9, 0, 0);
    this.uNear = { value: q.treeNear }; this.renderer = renderer;
  }
  *scatter() {
    const { terrain, treeSpots, footprints } = this.world, rng = new RNG(77), foot = new SpatialHash(40); for (const f of footprints) foot.add(f[0], f[1], f);
    const free = (x, z, m) => { let ok = true; foot.each(x, z, 50, (f) => { if (Math.abs(x - f[0]) < f[2] / 2 + m && Math.abs(z - f[1]) < f[3] / 2 + m) ok = false; }); return ok; };
    let fixed = true; const put = (kind, x, y, z, s, solid = true) => { const t = { kind, x, y, z, s, r: rng.range(0, 6.28), tint: rng.range(0.78, 1.16), rank: fixed ? 0 : rng.next() }; this.items[kind].push(t); this.hash.add(x, z, t); if (solid) this.world.props.solids.add(x, z, { x, y, z, r: kind === 'pine' ? 0.28 * s : 0.3 * s, h: 4 * s, tree: t }); };
    let ns = 0; for (const [x, y, z, k, s] of treeSpots) { put(k, x, y, z, s); if (++ns % 900 === 0) yield 0; } yield 0;
    fixed = false; const step = 11, shut = new Set(Object.values(exitsNow()).map((x) => sideOf(x.at))), strip = (x, z) => (x > PLANE - 5 && shut.has('e')) || (x < 5 - PLANE && shut.has('w')) || (z > PLANE - 5 && shut.has('s')) || (z < 5 - PLANE && shut.has('n')); // the last strip belongs to the neighbour
    const T = MAP.cur; for (let gz = -HALF + 20; gz < (T ? HALF - 20 : 900); gz += step) { yield (gz + HALF) / HALF / 2; for (let gx = -HALF + 20; gx < HALF - 20; gx += step) {
      const x = gx + rng.range(-0.48, 0.48) * step, z = gz + rng.range(-0.48, 0.48) * step, chance = rng.next(); if (strip(x, z) || cityDist(x, z) < 8 || suburbDist(x, z) < -1 || (!T && x > -985 && x < -615 && z > -245 && z < 245)) continue;
      if (T?.arenas && T.arenas.some((a) => Math.hypot(x - a.at[0], z - a.at[1]) < a.R + 16)) continue; const sd = shoreDist(x, z); if (sd < (T ? 14 : 34)) continue; const rd = terrain.roadDist(x, z); if (rd < 6.2 || terrain.open(x, z)) continue; const y = terrain.height(x, z); if (y < 2 || y > 236) continue; if (terrain.slope(x, z) > 0.78) continue;
      const clump = noise2(x / 130, z / 130) * 0.5 + noise2(x / 37 + 9, z / 37) * 0.3, forest = T ? T.forest?.(x, z) ?? 0.3 : Math.max(smoothstep(-540, -760, z), smoothstep(820, 1080, x) * smoothstep(620, 420, z)), west = T ? 0 : smoothstep(-1020, -1120, x) * 0.3;
      let d = (T ? T.trees ?? 0.05 : 0.07) + forest * 0.62 + west + clump * (0.25 + forest * 0.4); if (sd < 130) d *= 0.35; if (rd < 11) d *= 0.6; if (y > 195) d *= 0.25; if (chance > d || !free(x, z, 3)) continue;
      const pine = forest * 0.85 + smoothstep(30, 90, y) * 0.5; put(sd < 100 && T?.palms !== false ? 'palm' : rng.next() < pine ? 'pine' : 'oak', x, y - 0.12, z, rng.range(0.72, 1.3));
    } }
    fixed = true;
    // Palms in a row along the coast road and the seafront.
    for (const e of this.world.net.edges) if (e.type === 'coast' && T?.palms !== false) for (const sd of [-1, 1]) for (let s = e.trimA + 12; s < e.len - e.trimB - 10; s += 17) { const o = this.world.net.at(e, s, sd * (e.spec.w / 2 + 6.4), {}); if (o.flag || !free(o.x, o.z, 2) || this.world.net.zones.drives.some((q) => { const dx = q.x1 - q.x0, dz = q.z1 - q.z0, t = Math.max(0, Math.min(1, ((o.x - q.x0) * dx + (o.z - q.z0) * dz) / (dx * dx + dz * dz))); return Math.hypot(o.x - q.x0 - dx * t, o.z - q.z0 - dz * t) < q.w / 2 + 1.6; })) continue; let lot = false; for (const l of this.world.net.lots) if (Math.hypot(o.x - l.x, o.z - l.z) < l.w / 2 + 13) lot = true; if (lot || this.world.net.nearest(o.x, o.z).dist < e.spec.w / 2 + 4) continue; const y = terrain.height(o.x, o.z); if (y > 1.5) put('palm', o.x, y - 0.1, o.z, rng.range(0.8, 1.15)); }
    for (const k of KINDS) this.items[k].sort((a, b) => a.rank - b.rank); // the first part of each list is what lower settings draw
  }
  *build() {
    const wind = 'uniform vec4 uWind; uniform float uTime; attribute float aux;\n', sway = (amt) => `{ vec3 ro = instanceMatrix[3].xyz; float ph = uTime * (1.1 + uWind.z * 1.7) + ro.x * .13 + ro.z * .17; float k = position.y * position.y * ${amt} * uWind.z; transformed.x += (sin(ph) + .6) * k * uWind.x; transformed.z += (sin(ph * .87) + .6) * k * uWind.y; transformed += aux * uWind.z * .05 * vec3(sin(ph * 3.1 + position.x * 4.), cos(ph * 2.7 + position.z * 4.), sin(ph * 3.7 + position.y * 3.)); }`;
    const cap = 1100;
    this.barkMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { key: 'bark', snow: 0.3, vPars: wind, vBegin: sway('.0011') });
    for (const k of KINDS) {
      const g = shared('tree ' + k, () => treeGeo(k)), map = shared('leaf ' + k, () => leafTexture(k)), mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.42 });
            const isOak = k === 'oak' ? '1.' : '0.'; patch(mat, { key: 'leaf' + k, lampK: 2.4, matte: 0.9, snow: k === 'palm' ? -1 : 0.5, vPars: wind + 'varying vec2 vSd;\n', vBegin: sway('.0011') + 'vSd = instanceMatrix[3].xz;', fNormal: 'normal = normalize(vNormal);', fPars: 'uniform vec3 uSunCol; varying vec2 vSd;\n', fColor: SOLID + `{ float lk = fract(sin(dot(floor(vSd), vec2(12.98, 78.23))) * 437.58); vec3 au = mix(vec3(2.5, .95, .22), vec3(2.3, 1.75, .3), lk); if (lk > .78) au = vec3(1.9, .5, .24); diffuseColor.rgb *= mix(vec3(1.), au, uSeason.x * ${isOak}) * mix(vec3(1.), vec3(1.9, .92, .42), uSeason.y * ${isOak}) * mix(vec3(1.), lk > .72 ? vec3(1.9, 1.05, 1.5) : vec3(1.05, 1.18, .8), uSeason.z * ${isOak}); } if (${isOak} > .5 && uSeason.y > .02) { vec2 lp = vMapUv * 7. + vSd; diffuseColor.a *= step(uSeason.y * 1.03, fract(sin(dot(floor(lp), vec2(41.3, 289.1))) * 951.1)); }` + 'diffuseColor.a *= smoothstep(.06, .34, abs(dot(normalize(cross(dFdx(vFogW), dFdy(vFogW))), normalize(vFogW))));', fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * uSunCol * pow(max(dot(normalize(vFogW), uSunDir), 0.), 3.) * .16;' });
      const L = new THREE.InstancedMesh(g.leaf, mat, cap), W = new THREE.InstancedMesh(g.wood, this.barkMat, cap); for (const m of [L, W]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); }
      L.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.near[k] = { L, W, cap }; yield 0.2; this.far(k, g, map); yield 0.4;
    }
    this.grass(); this.setQuality(this.q);
  }
  // Distant trees are pictures of the near ones.
  far(k, g, map) {
    const [w, h] = SIZE[k], rt = shared('far ' + k, () => portrait(k, g, map, this.renderer));
    const it = this.items[k], q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const ip = new Float32Array(it.length * 4), ic = new Float32Array(it.length); it.forEach((t, i) => { ip.set([t.x, t.y, t.z, t.s], i * 4); ic[i] = t.tint; }); q.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 4)); q.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 1)); q.instanceCount = it.length;
    const m = patch(new THREE.MeshStandardMaterial({ map: rt.texture, roughness: 0.9, alphaTest: 0.4, side: THREE.DoubleSide }), {
      key: 'farTree' + k, lampK: 2.4, matte: 0.9, snow: k === 'palm' ? -1 : 0.42, uniforms: { uNear: this.uNear }, vPars: `attribute vec4 ip; attribute float ic; uniform float uNear; varying float vT; varying vec3 vNW; varying vec2 vSd;\n`,
      vBegin: `vec3 toC = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz) - ip.xyz; float dC = length(toC.xz); vec2 fw = toC.xz / max(dC, .01); vec2 rt = vec2(fw.y, -fw.x); float hide = step(uNear, dC);
        transformed = ip.xyz + vec3(rt.x * position.x * ${w.toFixed(1)}, position.y * ${h.toFixed(1)}, rt.y * position.x * ${w.toFixed(1)}) * ip.w * hide; vT = ic; vSd = ip.xz; vNW = mat3(modelMatrix) * normalize(vec3(rt.x * position.x * 1.5 + fw.x * .7, position.y * 1.1, rt.y * position.x * 1.5 + fw.y * .7));`,
      fPars: 'varying float vT; varying vec3 vNW; varying vec2 vSd;\n', fColor: SOLID + `diffuseColor.rgb *= vT; float lfy = step(diffuseColor.r * 1.04, diffuseColor.g); { float lk = fract(sin(dot(floor(vSd), vec2(12.98, 78.23))) * 437.58); vec3 au = mix(vec3(2.5, .95, .22), vec3(2.3, 1.75, .3), lk); if (lk > .78) au = vec3(1.9, .5, .24); diffuseColor.rgb *= mix(vec3(1.), au, uSeason.x * ${k === 'oak' ? '1.' : '0.'}) * mix(vec3(1.), vec3(1.9, .92, .42), lfy * uSeason.y * ${k === 'oak' ? '1.' : '0.'}) * mix(vec3(1.), lk > .72 ? vec3(1.9, 1.05, 1.5) : vec3(1.05, 1.18, .8), uSeason.z * ${k === 'oak' ? '1.' : '0.'}); } if (${k === 'oak' ? '1.' : '0.'} > .5 && uSeason.y > .02) { diffuseColor.a *= step(uSeason.y * 1.03 * lfy, fract(sin(dot(floor(vMapUv * 38. + vSd), vec2(41.3, 289.1))) * 951.1)); }`, fNormal: 'normal = normalize(mat3(viewMatrix) * vNW);' });
    const mesh = new THREE.Mesh(q, m); mesh.frustumCulled = false; mesh.receiveShadow = false; this.scene.add(mesh); (this.farMesh ||= {})[k] = mesh;
  }
  grass() {
    const n = 22000, R = 52, g = new THREE.InstancedBufferGeometry(), P = [], N = [], U = [], I = [];
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = P.length / 3; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); for (let i = 0; i < 4; i++) N.push(0, 1, 0); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const o = new Float32Array(n * 4), r = new RNG(12); for (let i = 0; i < n; i++) o.set([r.range(0, 2 * R), r.range(0, 2 * R), r.next(), r.next()], i * 4); g.setAttribute('io', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.MeshStandardMaterial({ map: shared('blade', bladeTexture), roughness: 0.9, alphaTest: 0.38, side: THREE.DoubleSide }); 
    patch(m, { key: 'grass', matte: 0.85, snow: 0.3, vPars: MAP_GLSL + 'attribute vec4 io; uniform sampler2D uNoise; uniform vec4 uWind; uniform float uTime; varying float vS;\n',
      vBegin: `vec2 gp = mod(io.xy - cameraPosition.xz, vec2(${(2 * R).toFixed(1)})) - ${R.toFixed(1)}; float gd = length(gp); gp += cameraPosition.xz;
        vec4 hh = heightAt(gp); float mk = hh.g * smoothstep(.3, .55, texture2D(uNoise, steady(gp) * .011).r + io.z * .25) * smoothstep(${R.toFixed(1)}, ${(R * 0.62).toFixed(1)}, gd);
        float sz = mk * (.42 + .5 * io.w); float ca = cos(io.z * 6.28), sa = sin(io.z * 6.28); vec3 bp = position * vec3(1.25, 1., 1.25) * sz; bp.xz = mat2(ca, sa, -sa, ca) * bp.xz; float ph = uTime * (1.5 + uWind.z * 2.) + gp.x * .35 + gp.y * .3; bp.xz += uWind.xy * (sin(ph) + .7) * position.y * sz * .28 * uWind.z;
        transformed = vec3(gp.x, hh.r - .04, gp.y) + bp; if (mk < .12) transformed = vec3(0., -900., 0.); vS = io.w;`,
      fPars: 'varying float vS;\n', fColor: 'diffuseColor.rgb *= (.55 + .55 * vMapUv.y) * mix(vec3(.86, .92, .8), vec3(1.2, 1.08, .8), vS) * mix(vec3(1.), vec3(1.6, 1.1, .6), uSeason.x) * mix(vec3(1.), vec3(1.35, 1.15, .95), uSeason.y) ; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.42, .5, .08))) * vec3(1.5, 1.24, .8), uDry * .85 * (1. - .5 * uSeason.z));', fNormal: 'normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));' });
    this.grassMesh = new THREE.Mesh(g, m); this.grassMesh.frustumCulled = false; this.grassMesh.receiveShadow = true; this.scene.add(this.grassMesh);
  }
  // The surfaces whose edges are smoothed by the multisampling, if there is any.
  cover() { return [...KINDS.flatMap((k) => [this.near[k].L.material, this.farMesh[k].material]), ...(this.grassMesh ? [this.grassMesh.material] : [])]; }
  // Applies a graphics preset without rebuilding the forest.
  setQuality(q) {
    this.q = q; for (const k of KINDS) { const it = this.items[k]; let n = 0; while (n < it.length && it[n].rank <= q.trees) n++; this.farMesh[k].geometry.instanceCount = n; for (const m of [this.near[k].L.material, this.farMesh[k].material]) if (m.alphaToCoverage !== !!q.msaa) { m.alphaToCoverage = !!q.msaa; m.needsUpdate = true; } }
    if (this.grassMesh) { this.grassMesh.visible = q.grass > 0; this.grassMesh.geometry.instanceCount = Math.min(q.grass, 22000); const m = this.grassMesh.material; if (m.alphaToCoverage !== !!q.msaa) { m.alphaToCoverage = !!q.msaa; m.needsUpdate = true; } } this.last.set(1e9, 0, 0);
  }
  update(cam) {
    if (this.last.distanceToSquared(cam) < 16) return; this.last.copy(cam); const R = this.q.treeNear, n = { oak: 0, pine: 0, palm: 0 }, m = new THREE.Matrix4(), list = [];
    this.hash.each(cam.x, cam.z, R, (t) => { if (t.rank > this.q.trees) return; const d = (t.x - cam.x) ** 2 + (t.z - cam.z) ** 2; if (d < (R + 4) * (R + 4)) list.push([d, t]); }); list.sort((a, b) => a[0] - b[0]); let lim = R;
    for (const [d, t] of list) { const e = this.near[t.kind]; if (n[t.kind] >= e.cap) { lim = Math.min(lim, Math.sqrt(d) - 4); continue; } const i = n[t.kind]++; m.copy(mat4(t.x, t.y, t.z, t.r, t.s)); e.L.setMatrixAt(i, m); e.W.setMatrixAt(i, m); e.L.instanceColor.setXYZ(i, t.tint, t.tint, t.tint * 0.95); }
    this.uNear.value = lim; for (const k of KINDS) { const e = this.near[k]; e.L.count = e.W.count = n[k]; e.L.instanceMatrix.needsUpdate = e.W.instanceMatrix.needsUpdate = e.L.instanceColor.needsUpdate = true; }
  }
}
void G; void TX;
