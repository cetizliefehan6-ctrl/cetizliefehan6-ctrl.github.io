// Land shape, terrain mesh with level of detail, water surface and terrain colliders.
import * as THREE from 'three';
import { HALF, GRID, CELL, CITY_Y } from './config.js';
import { clamp, clamp01, lerp, smoothstep, fbm, ridge, noise2 } from './util.js';
import { patch, G, TX, FOG_GLSL, MAP_GLSL, shared } from './materials.js';
import { MAP } from './tr/active.js';

const N1 = GRID + 1;
const SHORE = [[-1700, -900], [-1536, -420], [-1420, -60], [-1330, 130], [-1300, 300], [-1250, 450], [-1150, 585], [-1000, 672], [-820, 725], [-640, 800], [-450, 862], [1700, 862]];
function shoreRaw(x) {
  let i = 0; while (i < SHORE.length - 2 && x > SHORE[i + 1][0]) i++;
  const a = SHORE[i], b = SHORE[i + 1]; return lerp(a[1], b[1], clamp01((x - a[0]) / (b[0] - a[0])));
}
export function shoreZ(x) {
  const s = (shoreRaw(x - 40) + shoreRaw(x) + shoreRaw(x + 40)) / 3;
  return s + (x > -450 ? 1 : 0.35) * (20 * Math.sin(x / 190) + 8 * Math.sin(x / 71));
}
// Signed distance to the shoreline, positive inland.
export function shoreDist(x, z) {
  if (MAP.cur) return MAP.cur.L.shore(x, z);
  const s = shoreZ(x), k = (shoreZ(x + 20) - shoreZ(x - 20)) / 40;
  return (s - z) / Math.sqrt(1 + k * k);
}
const rectDist = (x, z, x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
export const cityDist = (x, z) => MAP.cur ? MAP.cur.L.cityDist(x, z) : rectDist(x, z, -385, 385, -385, 385);
export const suburbDist = (x, z) => MAP.cur ? 1e6 : rectDist(x, z, -1030, -575, -290, 290);
export const riverX = (z) => 622 + 34 * Math.sin(z / 250) * smoothstep(60, 220, Math.abs(z));
export const LAKE = { x: 1130, z: 225, r: 78, y: 17 };

// Land without rivers or tunnel spurs: roads take their height from this.
export function landHeight(x, z) {
  if (MAP.cur) return MAP.cur.L.land(x, z);
  const d = shoreDist(x, z);
  if (d < 0) return Math.max(-16, d * 0.075) + (d > -60 ? noise2(x / 14, z / 14) * 0.12 : 0);
  const west = smoothstep(-650, -1000, x);
  let plain = 12 + 8 * fbm(x / 420, z / 420, 3) + west * 8;
  const e = smoothstep(720, 1150, x) * smoothstep(780, 520, z);
  plain += e * (10 + 26 * Math.max(0, fbm(x / 300 + 5, z / 300, 4) + 0.2));
  const m = smoothstep(-500, -1250, z), rise = smoothstep(-470, -900, z);
  plain += rise * 24 + m * (46 + 150 * ridge(x / 560 + 3, z / 560, 4));
  plain += 78 * Math.exp(-((x + 10) ** 2 + (z + 1130) ** 2) / (2 * 235 ** 2));
  const edge = Math.max(smoothstep(1330, 1500, x) * smoothstep(80, 330, Math.abs(z)) /* the road to Antalya leaves here */, smoothstep(1330, 1500, -z), smoothstep(1300, 1500, -x) * smoothstep(-100, -400, z));
  plain += edge * (50 + 90 * ridge(x / 240, z / 240, 3));
  const lk = smoothstep(150, 95, Math.hypot(x - LAKE.x, z - LAKE.z)); plain = lerp(plain, LAKE.y + 1.6, lk);
  const sd = suburbDist(x, z); if (sd < 130) plain = lerp(13.5 + 2.2 * noise2(x / 260, z / 260), plain, smoothstep(10, 130, sd));
  const cd = cityDist(x, z); if (cd < 150) plain = lerp(CITY_Y, plain, smoothstep(14, 150, cd));
  const b0 = lerp(46, 22, west), b1 = lerp(118, 62, west);
  const beach = d * 0.055 + 0.25 * noise2(x / 9, z / 9) * smoothstep(4, 20, d) * smoothstep(70, 40, d);
  return lerp(beach, plain, smoothstep(b0, b1, d));
}
export function spur(x, z) { return MAP.cur ? MAP.cur.spur?.(x, z) || 0 : 44 * Math.exp(-(((x - 800) / 62) ** 2)) * smoothstep(-300, -400, z); }
export function baseHeight(x, z) {
  if (MAP.cur) return MAP.cur.L.base(x, z) + spur(x, z);
  let h = landHeight(x, z) + spur(x, z);
  if (x > 430 && x < 830 && z > -720) {
    const rz = Math.max(z, -590), dr = Math.hypot(x - riverX(rz), z - rz);
    const wob = 6 * noise2(x / 30, z / 30);
    h = Math.min(h, lerp(-3.6, h, smoothstep(17, 60, dr + wob)));
  }
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z); if (dl < LAKE.r + 24) h = Math.min(h, lerp(LAKE.y - 4, LAKE.y + 1.6, smoothstep(LAKE.r - 34, LAKE.r + 14, dl + 7 * noise2(x / 26, z / 26))));
  return h;
}

export class Terrain {
  constructor() { this.h = new Float32Array(N1 * N1); this.roadD = new Float32Array(N1 * N1).fill(999); this.hole = new Uint8Array(GRID * GRID); this.tiles = new Map(); }
  *generate(net) {
    const h = this.h;
    for (let j = 0; j < N1; j++) {
      for (let i = 0; i < N1; i++) h[j * N1 + i] = baseHeight(i * CELL - HALF, j * CELL - HALF);
      if (j % 3 === 0) yield j / N1 * 0.8;
    }
    yield* this.carve(net); yield 0.98;
    this.cutHoles(net);
  }
  // Presses the road network into the land: cuttings, embankments and flat verges.
  *carve(net) {
    this.zones = net.zones.list;
    const h = this.h, n = N1 * N1, sw = new Float32Array(n), swy = new Float32Array(n), dE = new Float32Array(n), sE = new Int32Array(n), stamp = new Int32Array(n).fill(-1);
    let ne = 0; for (const e of net.edges) {
      if (++ne % 10 === 0) yield 0.8 + (0.1 * ne) / net.edges.length; const hw = e.spec.w / 2, R = hw + 44, touched = [];
      for (let k = 0; k < e.n; k++) { if (k % 50 === 49) yield 0.8 + (0.1 * ne) / net.edges.length;
        const x = e.x[k], z = e.z[k], i0 = Math.max(0, Math.ceil((x - R + HALF) / CELL)), i1 = Math.min(GRID, Math.floor((x + R + HALF) / CELL));
        const j0 = Math.max(0, Math.ceil((z - R + HALF) / CELL)), j1 = Math.min(GRID, Math.floor((z + R + HALF) / CELL));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const v = j * N1 + i, dx = i * CELL - HALF - x, dz = j * CELL - HALF - z, d = dx * dx + dz * dz; if (d > R * R) continue;
          if (stamp[v] !== e.id) { stamp[v] = e.id; dE[v] = d; sE[v] = k; touched.push(v); } else if (d < dE[v]) { dE[v] = d; sE[v] = k; }
        }
      }
      if (touched.length > 3000) yield 0.8 + (0.1 * ne) / net.edges.length; for (const v of touched) {
        const k = sE[v], d = Math.max(0, Math.sqrt(dE[v]) - hw), f = e.flag[k]; if (f === 2) continue;
        if (f === 1) { if (d < 7) { h[v] = Math.min(h[v], e.y[k] - 2.2); } this.roadD[v] = Math.min(this.roadD[v], d); continue; }
        const w = 1 / (d + 1) ** 3; sw[v] += w; swy[v] += w * e.y[k]; if (d < this.roadD[v]) this.roadD[v] = d;
      }
    }
    for (const q of net.zones.drives) {
      const dx = q.x1 - q.x0, dz = q.z1 - q.z0, L2 = dx * dx + dz * dz, R = q.w / 2 + 44; for (let j = Math.max(0, Math.floor((Math.min(q.z0, q.z1) - R + HALF) / CELL)); j <= Math.min(GRID, (Math.max(q.z0, q.z1) + R + HALF) / CELL); j++) for (let i = Math.max(0, Math.floor((Math.min(q.x0, q.x1) - R + HALF) / CELL)); i <= Math.min(GRID, (Math.max(q.x0, q.x1) + R + HALF) / CELL); i++) {
        const x = i * CELL - HALF, z = j * CELL - HALF, t = clamp01(((x - q.x0) * dx + (z - q.z0) * dz) / L2), d = Math.max(0, Math.hypot(x - q.x0 - dx * t, z - q.z0 - dz * t) - q.w / 2); if (d > 42) continue; const v = j * N1 + i, w = 1 / (d + 1) ** 3; sw[v] += w; swy[v] += w * lerp(q.y0, q.y1, t); if (d < this.roadD[v]) this.roadD[v] = d;
      }
    }
    for (const l of [...net.lots, ...net.zones.list]) { yield 0.905;
      const R = Math.hypot(l.w, l.d) / 2 + 44, up = l.kind === 'zone' ? l.up ?? 0.24 : 0; for (let j = Math.max(0, Math.floor((l.z - R + HALF) / CELL)); j <= Math.min(GRID, (l.z + R + HALF) / CELL); j++) for (let i = Math.max(0, Math.floor((l.x - R + HALF) / CELL)); i <= Math.min(GRID, (l.x + R + HALF) / CELL); i++) {
        const dx = i * CELL - HALF - l.x, dz = j * CELL - HALF - l.z, a = Math.max(0, Math.abs(dx * l.tx + dz * l.tz) - l.w / 2), b = Math.max(0, Math.abs(dx * l.nx + dz * l.nz) - l.d / 2), d = Math.hypot(a, b); if (d > 42) continue;
        const v = j * N1 + i, w = 1 / (d + 1) ** 3; sw[v] += w; swy[v] += w * (l.y + up); const rd = up ? Math.max(d, 5.8) : d; if (rd < this.roadD[v]) this.roadD[v] = rd;
      }
    }
    for (let v = 0; v < n; v++) { if (v % 12000 === 0) yield 0.91; if (sw[v] <= 0) continue;
      const y = swy[v] / sw[v] - 0.35, d = this.roadD[v], bl = clamp(Math.abs(h[v] - y) * 1.9, 12, 35); h[v] = lerp(y, h[v], smoothstep(7.4, 7.4 + bl, d));
    }
    // Keep the land below the ramp that leads down to the harbour.
    if (net.zones.harbour) { const H = net.zones.harbour, z0 = H.gate.z0, z1 = H.z - H.d / 2 - 1; for (let j = Math.floor((z0 - 4 + HALF) / CELL); j <= Math.ceil((z1 + HALF) / CELL); j++) for (let i = Math.floor((H.gx - 10 + HALF) / CELL); i <= Math.ceil((H.gx + 10 + HALF) / CELL); i++) { const z = j * CELL - HALF, k = clamp((z - z0) / (z1 - z0), 0, 1), v = j * N1 + i; h[v] = Math.min(h[v], lerp(H.gate.y, H.y, k) - 0.5); } }
    // The basin in front of the marina quay is dredged.
    if (net.zones.marina) { const M = net.zones.marina, z0 = M.z + M.d / 2; for (let j = Math.ceil((z0 + HALF) / CELL); j <= (z0 + 110 + HALF) / CELL; j++) for (let i = Math.floor((M.x - M.w / 2 - 34 + HALF) / CELL); i <= (M.x + M.w / 2 + 34 + HALF) / CELL; i++) { const x = i * CELL - HALF, e = Math.max(0, Math.abs(x - M.x) - M.w / 2) / 34, v = j * N1 + i; h[v] = Math.min(h[v], lerp(-4.2, h[v], smoothstep(0, 1, e))); } }
    // Where a hairpin runs just below itself, averaging can leave soil on the lower road. Cap the land beside every sample.
    for (const e of net.edges) for (let k = 0; k < e.n; k++) {
      if (k % 60 === 0 && (e.n > 60 || e.id % 6 === 0)) yield 0.92 + (0.06 * e.id) / net.edges.length; if (e.flag[k]) continue; const R = e.spec.w / 2 + 9, x = e.x[k], z = e.z[k], R1 = e.spec.w / 2 + 6; for (let j = Math.max(0, Math.ceil((z - R + HALF) / CELL)); j <= Math.min(GRID, (z + R + HALF) / CELL); j++) for (let i = Math.max(0, Math.ceil((x - R + HALF) / CELL)); i <= Math.min(GRID, (x + R + HALF) / CELL); i++) { const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z); if (d > R) continue; const v = j * N1 + i, lim = e.y[k] - 0.24 + Math.max(0, d - R1) * 0.6; if (h[v] > lim) h[v] = lim; }
    }
  }
  // Removes every ground cell whose surface would cross the clear space of a tunnel.
  cutHoles(net) {
    const o = {}; for (const t of net.tunnels) { const e = t.edge, w = e.spec.w / 2 + 1.7; for (let s = t.i0 * e.ds - 16; s <= t.i1 * e.ds + 16; s += 1.4) for (let f = -w; f <= w; f += 1.4) { net.at(e, s, f, o); const h = this.height(o.x, o.z); if (h > o.y - 0.06 && h < o.y + 8.2) this.hole[Math.floor((o.z + HALF) / CELL) * GRID + Math.floor((o.x + HALF) / CELL)] = 1; } }
  }
  // True beside the mouth of a tunnel, where the ground was cut away.
  open(x, z) { const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && i + a < GRID && this.hole[(j + b) * GRID + i + a]) return true; return false; }
  height(x, z) {
    const fx = clamp((x + HALF) / CELL, 0, GRID - 0.001), fz = clamp((z + HALF) / CELL, 0, GRID - 0.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N1 + i, h = this.h;
    // Matches the triangle split used by the mesh and the colliders.
    return u + v < 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + N1] - h[k]) * v : h[k + N1 + 1] + (h[k + N1] - h[k + N1 + 1]) * (1 - u) + (h[k + 1] - h[k + N1 + 1]) * (1 - v);
  }
  roadDist(x, z) { const i = clamp(Math.round((x + HALF) / CELL), 0, GRID), j = clamp(Math.round((z + HALF) / CELL), 0, GRID); return this.roadD[j * N1 + i]; }
  slope(x, z) { const a = this.height(x + 3, z) - this.height(x - 3, z), b = this.height(x, z + 3) - this.height(x, z - 3); return Math.hypot(a, b) / 6; }
  // Loose-surface grip and drag for wheels that leave the tarmac.
  surface(x, z) {
    const s = this.special?.(x, z); if (s) return s; const y = this.height(x, z), d = shoreDist(x, z);
    if (y < 5 && d < 75) return { grip: 0.62, drag: 0.055, kind: 'sand' };
    if (this.slope(x, z) > 0.6) return { grip: 0.72, drag: 0.02, kind: 'rock' };
    return { grip: 0.68, drag: 0.028, kind: 'grass' };
  }
  *buildMesh(scene, view) {
    this.group = new THREE.Group(); this.chunks = []; scene.add(this.group);
    const h = this.h, nor = new Float32Array(N1 * N1 * 3), wt = new Uint8Array(N1 * N1 * 4);
    for (let j = 0; j < N1; j++) { if (j % 6 === 5) yield (0.2 * j) / N1; for (let i = 0; i < N1; i++) {
      const v = j * N1 + i, l = h[j * N1 + Math.max(0, i - 1)], r = h[j * N1 + Math.min(GRID, i + 1)], u = h[Math.max(0, j - 1) * N1 + i], d = h[Math.min(GRID, j + 1) * N1 + i];
      let nx = l - r, ny = 2 * CELL, nz = u - d; const s = 1 / Math.hypot(nx, ny, nz); nx *= s; ny *= s; nz *= s; nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
      const x = i * CELL - HALF, z = j * CELL - HALF, y = h[v], sd = shoreDist(x, z), rd = this.roadD[v], nn = noise2(x / 40, z / 40);
      const beach = MAP.cur?.sand ?? 1, rock = Math.max(smoothstep(0.86, 0.72, ny + nn * 0.03), (1 - beach) * smoothstep(3.4, 1.8, y + nn * 0.5)), sand = beach * Math.max(smoothstep(78, 52, sd + nn * 9) * smoothstep(7, 5, y), smoothstep(2.6, 0.8, y + nn * 0.4));
      const paved = MAP.cur ? MAP.cur.L.paved(x, z) * (0.72 + nn * 0.4) : 0, dirt = Math.max(paved * 0.85, smoothstep(5.5, 2, rd) * 0.75, clamp01(noise2(x / 90 + 7, z / 90) * 1.4 - 0.25) * 0.7), snow = smoothstep(222, 262, y + nn * 14) * smoothstep(0.62, 0.8, ny);
      const rk = Math.min(1, rock + paved * 0.5); wt[v * 4] = 255 * rk * (1 - snow); wt[v * 4 + 1] = 255 * sand * (1 - rock); wt[v * 4 + 2] = 255 * dirt * (1 - rock) * (1 - sand) * (1 - snow); wt[v * 4 + 3] = 255 * snow;
    } }
    this.wt = wt; yield 0.2;
    this.material = shared('terrain', () => this.makeMaterial());
    const C = 32, nC = GRID / C;
    for (let cj = 0; cj < nC; cj++) {
      for (let ci = 0; ci < nC; ci++) {
        const cx = (ci + 0.5) * C * CELL - HALF, cz = (cj + 0.5) * C * CELL - HALF, lods = [];
        for (const step of [1, 2, 4]) { const m = new THREE.Mesh(this.chunkGeo(ci * C, cj * C, C, C, step, nor, wt), this.material); m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 1; /* after the buildings that stand on it */ this.group.add(m); lods.push(m); if (step === 1) yield 0.2 + 0.8 * (cj + ci / nC) / nC; }
        this.chunks.push({ x: cx, z: cz, i: ci, j: cj, lods, cur: -1 }); if (ci % 2 === 1) yield 0.2 + 0.8 * (cj + ci / nC) / nC;
      }
      yield 0.2 + 0.8 * (cj + 1) / nC;
    }
    this.view = view; this.nor = nor;
  }
  // The last strip on one side (e, w, s or n) can be left to the map that lies there. `trim` works out the shorter pieces, `trimmed` puts them in, or takes the strip back.
  trimmed(cut) { for (const c of this.cut || []) { c.lods.forEach((m, k) => { m.geometry.dispose(); m.geometry = c.full[k]; }); c.full = null; } this.cut = []; for (const [c, g] of cut || []) { c.full = c.lods.map((m) => m.geometry); c.lods.forEach((m, k) => { m.geometry = g[k]; }); this.cut.push(c); } }
  *trim(side) {
    const C = 32, H = C / 2, last = GRID / C - 1, out = [];
    for (const c of this.chunks) { if (!(side === 'e' ? c.i === last : side === 'w' ? c.i === 0 : side === 's' ? c.j === last : c.j === 0)) continue; const wide = side === 's' || side === 'n', g = [1, 2, 4].map((step) => this.chunkGeo(c.i * C + (side === 'w' ? H : 0), c.j * C + (side === 'n' ? H : 0), wide ? C : H, wide ? H : C, step, this.nor, this.wt)); out.push([c, g]); yield 0; } return out;
  }
  chunkGeo(i0, j0, Cx, Cz, step, nor, wt) {
    const n = Cx / step + 1, nz = Cz / step + 1, rows = n + 2, P = [], N = [], W = [], I = [];
    // One extra ring drops down as a skirt and hides cracks between detail levels.
    for (let b = -1; b <= nz; b++) for (let a = -1; a <= n; a++) {
      const aa = clamp(a, 0, n - 1), bb = clamp(b, 0, nz - 1), i = i0 + aa * step, j = j0 + bb * step, v = j * N1 + i, sk = a !== aa || b !== bb;
      P.push(i * CELL - HALF, this.h[v] - (sk ? 3 + step * 2 : 0), j * CELL - HALF); N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); W.push(wt[v * 4], wt[v * 4 + 1], wt[v * 4 + 2], wt[v * 4 + 3]);
    }
    for (let b = 0; b < nz + 1; b++) for (let a = 0; a < rows - 1; a++) {
      const inner = a > 0 && b > 0 && a < rows - 2 && b < nz;
      if (inner) { let hole = false; for (let q = 0; q < step && !hole; q++) for (let p = 0; p < step; p++) if (this.hole[(j0 + (b - 1) * step + q) * GRID + i0 + (a - 1) * step + p]) { hole = true; break; } if (hole) continue; }
      const k = b * rows + a; I.push(k, k + rows, k + 1, k + 1, k + rows, k + rows + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('wt', new THREE.BufferAttribute(new Uint8Array(W), 4, true)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
  makeMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    return patch(m, {
      key: 'terrain', wet: true, matte: 0.7, snow: 0.66, uniforms: { tG: { value: TX.grass }, tR: { value: TX.rock }, tS: { value: TX.sand }, tD: { value: TX.dirt }, tN: { value: TX.groundN } },
      vPars: 'attribute vec4 wt; varying vec4 vWt;\n', vBegin: 'vWt = wt;\n',
      fPars: 'varying vec4 vWt; uniform sampler2D tG, tR, tS, tD, tN;\n',
      fColor: /* glsl */`
        vec3 tp = vFogW + cameraPosition, rw = vFogW; float td = length(vFogW); tp.xz = steady(tp.xz); rw.xz = steadyDir(rw.xz);
        float mac = texture2D(uNoise, tp.xz * .0031).r, mac2 = texture2D(uNoise, tp.xz * .017).g;
        vec3 an = normalize(cross(dFdx(rw), dFdy(rw))); an = abs(an);
        vec3 cg = mix(texture2D(tG, tp.xz * .21).rgb, texture2D(tG, tp.xz * .037).rgb, smoothstep(10., 90., td) * .75 + .15);
        cg *= mix(vec3(.74, .74, .66), vec3(1.2, 1.04, .84), smoothstep(.35, .65, mac)) * (.8 + .4 * mac2);
        vec3 cr = mix(texture2D(tR, tp.xz * .033).rgb, an.x > an.z ? texture2D(tR, tp.zy * .033).rgb : texture2D(tR, tp.xy * .033).rgb, smoothstep(.85, .6, an.y)) * (.6 + .8 * texture2D(tR, tp.zx * .0061 + tp.y * .004).g + .3 * (mac2 - .5)) * 1.25;
        vec3 cs = texture2D(tS, tp.xz * .16).rgb * (.88 + .24 * mac2), cd = texture2D(tD, tp.xz * .14).rgb * (.8 + .4 * mac);
        cs *= mix(.62, 1., smoothstep(.35, 1.5, tp.y));
        float brk = texture2D(uNoise, tp.xz * .06).g - .5;
        vec4 w = clamp(vWt + brk * .55 * step(.02, vWt) * step(vWt, vec4(.98)), 0., 1.); w = smoothstep(.2, .8, w);
        cg *= mix(vec3(1.), vec3(1.55, 1.08, .62), uSeason.x) * mix(vec3(1.), vec3(1.3, 1.12, .95), uSeason.y) * mix(vec3(1.), vec3(.9, 1.12, .8), uSeason.z);
        cg = mix(cg, vec3(dot(cg, vec3(.42, .5, .08))) * vec3(1.42, 1.2, .8), uDry * .85 * (1. - .5 * uSeason.z) * smoothstep(.05, .55, mac + uDry * .3));
        vec3 col = mix(cg, cd, w.z); col = mix(col, cs, w.y); col = mix(col, cr, w.x); col = mix(col, vec3(.82, .86, .92), w.w);
        diffuseColor.rgb = col * (1. + (texture2D(uNoise, tp.xz * .83).b - .5) * .7 * (1. - w.w)); // blades and grains, seen from close by`,
      fNormal: '{ vec3 gn = texture2D(tN, tp.xz * .21).xyz * 2. - 1.; normal = normalize(normal + mat3(viewMatrix) * vec3(gn.x, 0., gn.y) * .55 * smoothstep(80., 6., td)); }',
    });
  }
  update(cam) {
    const near = this.view < 2000 ? 190 : 330, far = this.view < 2000 ? 480 : 820;
    for (const c of this.chunks) {
      const d = Math.max(Math.abs(cam.x - c.x), Math.abs(cam.z - c.z)) - 96 + Math.max(0, cam.y - 60) * 0.4, l = d > this.view ? -1 : d < near ? 0 : d < far ? 1 : 2;
      if (l !== c.cur) { if (c.cur >= 0) c.lods[c.cur].visible = false; if (l >= 0) c.lods[l].visible = true; c.cur = l; }
    }
  }
  // Ground colliders exist only around the car: tiles are created and dropped as it moves.
  updateColliders(R, world, x, z) {
    const C = 16, s = C * CELL, a0 = Math.floor((x - 60 + HALF) / s), a1 = Math.floor((x + 60 + HALF) / s), b0 = Math.floor((z - 60 + HALF) / s), b1 = Math.floor((z + 60 + HALF) / s), want = new Set();
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { if (a < 0 || b < 0 || a >= GRID / C || b >= GRID / C) continue; want.add(b * 1000 + a); }
    for (const [k, c] of this.tiles) if (!want.has(k)) { const cx = ((k % 1000) + 0.5) * s - HALF, cz = (Math.floor(k / 1000) + 0.5) * s - HALF; if (Math.abs(cx - x) > 150 || Math.abs(cz - z) > 150) { world.removeCollider(c, false); this.tiles.delete(k); } }
    for (const k of want) if (!this.tiles.has(k)) {
      const a = k % 1000, b = Math.floor(k / 1000), P = new Float32Array((C + 1) * (C + 1) * 3), I = []; let q = 0;
      for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) { const gi = a * C + i, gj = b * C + j; P[q++] = gi * CELL - HALF; P[q++] = this.h[gj * N1 + gi]; P[q++] = gj * CELL - HALF; }
      for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { if (this.hole[(b * C + j) * GRID + a * C + i]) continue; const v = j * (C + 1) + i; I.push(v, v + C + 1, v + 1, v + 1, v + C + 1, v + C + 2); }
      const cd = R.ColliderDesc.trimesh(P, new Uint32Array(I)).setFriction(0.9); const c = world.createCollider(cd); c.kind = 'ground'; this.tiles.set(k, c);
    }
  }
  *heightData() {
    const d = new Uint16Array(N1 * N1 * 4), toH = THREE.DataUtils.toHalfFloat, pitch = (x, z) => MAP.cur?.arenas?.some((a) => { const c = Math.cos(a.yaw), s = Math.sin(a.yaw), p = x - a.at[0], q = z - a.at[1]; return Math.abs(p * c - q * s) < a.w / 2 + 12 && Math.abs(p * s + q * c) < a.d / 2 + 12; });
    for (let v = 0; v < N1 * N1; v++) { if (v % (N1 * 6) === 0) yield v / N1 / N1; const i = v % N1, j = Math.floor(v / N1), x = i * CELL - HALF, z = j * CELL - HALF, w = this.wt; const g = (1 - w[v * 4] / 255) * (1 - w[v * 4 + 1] / 255) * (1 - w[v * 4 + 3] / 255) * smoothstep(2.5, 6, this.roadD[v]) * (cityDist(x, z) < 6 ? 0 : 1) * (this.h[v] > 1.2 ? 1 : 0) * (this.zones.some((q) => Math.abs(x - q.x) < q.w / 2 + 3 && Math.abs(z - q.z) < q.d / 2 + 6) ? 0 : 1) * (pitch(x, z) || this.open(x, z) ? 0 : 1); d[v * 4] = toH(this.h[v]); d[v * 4 + 1] = toH(g); d[v * 4 + 3] = toH(1); }
    this.hd = d;
  }
}

export class Water {
  constructor(scene, terrain, hi) {
    // Shore foam reads the terrain height texture, so the surf follows the real coastline.
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...G, uSky: { value: new THREE.Color() }, uDeep: { value: new THREE.Color('#0b3440') }, uShallow: { value: new THREE.Color('#2f7f86') }, uLight: { value: 1 } },
      transparent: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: FOG_GLSL + MAP_GLSL + /* glsl */`
        uniform float uTime, uRain, uNight, uLight; uniform vec3 uSunCol, uSky, uDeep, uShallow; uniform vec4 uWind; uniform sampler2D uGrainN, uNoise; varying vec3 vW;
        vec3 wn(vec2 p, float s, vec2 v) { return texture2D(uGrainN, p * s + v * uTime).xyz * 2. - 1.; }
        void main() {
          vec3 ray = vW - cameraPosition; float d = length(ray); vec3 V = -ray / d; vec2 p = steady(vW.xz);
          float chop = .5 + .8 * uWind.z;
          vec3 n1 = wn(p, .013, vec2(.006, .004)), n2 = wn(p.yx, .037, vec2(-.011, .008)), n3 = wn(p, .11, vec2(.03, -.021));
          float swell = sin(p.x * .021 + p.y * .055 + uTime * .8) * .5 + sin(p.y * .09 - p.x * .017 + uTime * 1.15) * .3;
          float fw = 1. / (1. + d * .0028); vec2 sl = (n1.xy * 1.1 * smoothstep(2600., 500., d) + n2.xy * .8 * smoothstep(1200., 200., d) + n3.xy * .5 * smoothstep(400., 30., d)) * .2 * chop * mix(.35, 1., fw) + vec2(.02, .05) * cos(p.y * .055 + uTime * .8) * fw * smoothstep(1500., 200., d);
          sl = vec2(sl.x * uFrame.x - sl.y * uFrame.y, sl.y * uFrame.x + sl.x * uFrame.y); vec3 N = normalize(vec3(sl.x, 1., sl.y));
          float F = .02 + .98 * pow(1. - clamp(dot(N, V), 0., 1.), 5.);
          vec3 R = reflect(-V, N); R.y = abs(R.y);
          vec3 sky = mix(uFogCol, uSky, pow(clamp(R.y, 0., 1.), .42)); sky = mix(sky, uFogSun, pow(max(dot(R, uSunDir), 0.), 7.) * .5);
          vec2 q = inMap(vW.xz); float gh = heightAt(vW.xz).r, depth = max(vW.y - gh, 0.);
          if (abs(q.x) > ${HALF.toFixed(1)} || abs(q.y) > ${HALF.toFixed(1)}) depth = 16.;
          vec3 body = mix(uShallow, uDeep, 1. - exp(-depth * .42)) * uLight; body += uShallow * uLight * max(swell, 0.) * .06;
          vec3 col = mix(body, sky, F);
          float sp = pow(max(dot(R, uSunDir), 0.), 420.) * 14. + pow(max(dot(R, uSunDir), 0.), 60.) * .35; col += uSunCol * sp * .5;
          float fn = texture2D(uNoise, p * .035 + vec2(uTime * .012, 0.)).g, fn2 = texture2D(uNoise, p * .11 - vec2(0., uTime * .02)).g;
          float surf = smoothstep(1.5, .0, depth + (fn - .5) * 1.4 + sin(uTime * .55 + p.x * .02 + fn * 6.) * .35) * smoothstep(.35, .6, fn2 + .16);
          surf += smoothstep(.985, 1.12, swell + fn * .55) * .3 * uWind.z;
          col = mix(col, vec3(.82, .88, .9) * uLight, clamp(surf, 0., .85));
          vec3 dir = ray / d; col = mix(col, fogColor3(dir), fogAmount(ray));
          gl_FragColor = vec4(col, 1.);
        }`,
    });
    const g = new THREE.PlaneGeometry(14000, 14000); g.rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(g, this.mat); this.sea.position.y = 0; this.sea.renderOrder = 2; scene.add(this.sea);
    const l = new THREE.CircleGeometry(LAKE.r + 16, 40); l.rotateX(-Math.PI / 2); this.lake = new THREE.Mesh(l, this.mat); this.lake.position.set(LAKE.x, LAKE.y, LAKE.z); this.lake.visible = !MAP.cur; scene.add(this.lake);
  }
}
