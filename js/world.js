// Assembles the open world and owns its static physics.
import * as THREE from 'three';
import RAPIER from 'rapier';
import { WORLD, HALF, CELL, BOUND } from './config.js';
import { Terrain, Water } from './terrain.js';
import { Network, buildRoads } from './roads.js';
import { buildCity, Props } from './city.js';
import { Vegetation } from './vegetation.js';
import { G, M, GlowSet, putLayer } from './materials.js';
import { MAP } from './tr/active.js';
import { clamp, nextFrame, srgb } from './util.js';
import { showBanks, snowbanks } from './karyigin.js';
import { furnish } from './tr/model.js';

class StaticPhysics {
  constructor(w) { this.w = w; this.kinds = new Map(); }
  reg(c, kind) { this.kinds.set(c.handle, kind); return c; }
  box(x, y, z, w, h, d, yaw = 0, kind = 'wall') { return this.reg(this.w.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setFriction(0.45).setRestitution(0.12)), kind); }
  trimesh(p, i, kind) { return this.reg(this.w.createCollider(RAPIER.ColliderDesc.trimesh(p, i).setFriction(kind === 'wall' ? 0.3 : 0.9)), kind); }
  mesh(m, kind) { m.updateMatrixWorld(); const g = m.geometry, s = g.attributes.position, p = new Float32Array(s.count * 3), v = new THREE.Vector3(); for (let k = 0; k < s.count; k++) { v.fromBufferAttribute(s, k).applyMatrix4(m.matrixWorld); p.set([v.x, v.y, v.z], k * 3); } const i = g.index ? new Uint32Array(g.index.array) : new Uint32Array(s.count).map((_, k) => k); return this.trimesh(p, i, kind); }
  // An upright slab between two path points, `off` metres to the right of the path.
  wall(a, b, off, t, h) { const ax = a.x + a.nx * off, az = a.z + a.nz * off, bx = b.x + b.nx * off, bz = b.z + b.nz * off, l = Math.hypot(bx - ax, bz - az); this.box((ax + bx) / 2, (a.y + b.y) / 2 + h / 2, (az + bz) / 2, l + 0.1, h + Math.abs(a.y - b.y), t, Math.atan2(-(bz - az), bx - ax), 'rail'); }
}

export class World {
  constructor(scene, q, renderer) {
    this.scene = scene; this.q = q; this.renderer = renderer; this.R = RAPIER; this.physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); this.phys = new StaticPhysics(this.physics);
    // After every step the library walks through all bodies and colliders twice, looking for pieces that torn soft bodies have added. Nothing here can tear, and with
    // thousands of standing colliders that search made a megabyte of garbage per frame and took longer than the physics itself.
    this.physics.mapNewSoftBodies = () => {};
    this.treeSpots = []; this.lamps = []; this.lampHeads = []; this.parked = []; this.spots = []; this.footprints = []; this.hangouts = []; this.roofs = []; this.spinners = []; this.places = {}; this.bays = {}; this.beacons = []; this.beadLights = []; this.t = 0; this.poolT = 0;
  }
  // Loads the parts of the program that only some maps need, so that the building itself never has to wait.
  static async ready(def) { return def ? (await import('./tr/town.js')).buildTown : null; }
  // Builds everything in small pieces. A loading page takes many at a time; while somebody drives, each frame does one or two.
  async build(progress) { const town = await World.ready(MAP.cur); let t = performance.now(); for (const [p, k] of this.steps(town)) if (performance.now() - t > 24) { progress(p, k); await nextFrame(); t = performance.now(); } this.use(); progress(1, 'trees'); }
  *steps(town) {
    const part = function* (gen, a, b, k) { let r; for (;;) { const q = gen.next(); if (q.done) { r = q.value; break; } yield [a + (b - a) * (typeof q.value === 'number' ? q.value : 0), k]; } yield [b, k]; return r; };
    this.net = new Network(false); yield* part(this.net.steps(), 0, 0.01, 'land'); for (const r of this.net.zones.ramps) this.footprints.push(r); for (const q of this.net.zones.list) this.footprints.push([q.x, q.z, 0, 0]); yield [0.01, 'land']; this.terrain = new Terrain(); yield* part(this.terrain.generate(this.net), 0, 0.2, 'land');
    yield* part(this.terrain.buildMesh(this.scene, this.q.view), 0.2, 0.4, 'land'); yield* part(this.terrain.heightData(), 0.4, 0.42, 'land');
    this.water = new Water(this.scene, this.terrain); yield [0.42, 'roads']; this.roads = yield* part(buildRoads(this.net, this.scene, this.terrain, this.phys), 0.42, 0.55, 'roads');
    this.props = new Props(this.scene); if (MAP.cur) this.mapId = MAP.id; yield* part(town ? town(this, MAP.cur) : buildCity(this), 0.55, 0.86, 'city'); /* avenues use both lanes for driving, so nobody parks there */ this.parked = this.parked.filter((q) => { const n = this.net.nearest(q[0], q[2], 14); return !(n && n.e.type === 'avenue' && Math.abs(n.side) < n.e.spec.w / 2); }); yield* part(this.props.build(), 0.86, 0.87, 'city'); yield* part(this.lampMap(), 0.87, 0.89, 'city');
    this.veg = new Vegetation(this, this.q, this.renderer); yield* part(this.veg.scatter(), 0.89, 0.95, 'trees'); yield* part(this.veg.build(), 0.95, 0.98, 'trees');
    this.glow = new GlowSet(900, this.scene); this.signalMesh(); this.bounds(); yield [0.98, 'trees']; yield* part(snowbanks(this), 0.98, 0.99, 'trees'); this.polePool(); this.physics.step(); this.furnished = furnish(this); yield [1, 'trees'];
  }
  // Hands the two pictures of this map to the shaders. Each world has a layer of its own, so a second one can be made ready beside it.
  use(layer = 0) { this.layer = layer; putLayer('uHeight', layer, this.terrain.hd, WORLD / CELL + 1); putLayer('uLampMap', layer, this.lampD, this.lampS); this.terrain.hd = this.lampD = null; }
  // Paints every street lamp into one top-down map that all materials read at night.
  *lampMap() {
    const S = this.q.view < 2000 ? 1024 : 2048, d = new Uint8Array(S * S * 4), px = S / WORLD, T = this.terrain;
    const N1 = WORLD / CELL + 1; for (let j = 0; j < S; j++) { if (j % 64 === 63) yield j / S; for (let i = 0; i < S; i++) { const gi = Math.round((i / S) * (N1 - 1)), gj = Math.round((j / S) * (N1 - 1)); d[(j * S + i) * 4 + 2] = clamp(((T.h[gj * N1 + gi] + 12) / 320) * 255, 0, 255); d[(j * S + i) * 4 + 3] = 255; } }
    let nl = 0; for (const [x, , z, k, cool] of this.lamps) { if (++nl % 60 === 0) yield 1; const cx = (x + HALF) * px, cz = (z + HALF) * px, R = 17 * px; for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(S - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(S - 1, cx + R); i++) { const r = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / R; if (r >= 1) continue; const f = (1 - r * r) ** 2 * 0.62 * Math.min(k, 1.4), q = (j * S + i) * 4, a = d[q] / 255, n = Math.min(1, a + f); d[q] = n * 255; d[q + 1] = (d[q + 1] * a + 255 * (cool || 0) * f) / (a + f || 1); } }
    this.lampD = d; this.lampS = S;
  }
  signalMesh() {
    const g = new THREE.CircleGeometry(0.115, 12), n = this.signals.length; this.sigMesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide }), n * 3); const m = new THREE.Matrix4(); this.sigCol = new THREE.Color();
    this.signals.forEach((s, i) => { for (let k = 0; k < 3; k++) { m.makeRotationY(s.yaw); m.setPosition(s.x, s.y + 0.34 - k * 0.34, s.z); this.sigMesh.setMatrixAt(i * 3 + k, m); this.sigMesh.setColorAt(i * 3 + k, this.sigCol.set(0)); } s.state = -1; }); this.sigMesh.frustumCulled = false; this.sigMesh.userData.far = true; this.scene.add(this.sigMesh);
  }
  // 0 red, 1 amber, 2 green for one approach. Two phases of ten seconds with a safe all-red gap.
  signalState(n, phase) { const c = 26, t = (this.t + n.offset) % c, p = phase ? (t + 13) % c : t; return p < 9.2 ? 2 : p < 11.4 ? 1 : 0; }
  // Seconds of red left for one approach, or 0 while it may still move.
  redLeft(n, phase) { const c = 26, t = (this.t + n.offset) % c, p = phase ? (t + 13) % c : t; return p < 11.4 ? 0 : c - p; }
  // Height of whatever can be walked on below a point.
  walkY(x, z, ref) { const h = this.physics.castRay(new RAPIER.Ray({ x, y: ref + 1.3, z }, { x: 0, y: -1, z: 0 }), 6, true, RAPIER.QueryFilterFlags.ONLY_FIXED); return h ? ref + 1.3 - h.timeOfImpact : this.groundAt(x, z); }
  // Whether a point has a roof over it, inside the car park or the car wash.
  roofAt(x, y, z) { return this.roofs.some((r) => x > r[0] && x < r[1] && z > r[2] && z < r[3] && y > r[4] && y < r[5]); }
  // A place on the road where a car can stand when nothing else is asked for: beside the wanted point, or on the widest street.
  start(x = 0, z = 0) { let n = null; for (let r = 900; !n && r < 9000; r *= 2) n = this.net.nearest(x, z, r); const o = this.net.at(n.e, clamp(n.s, n.e.trimA + 8, n.e.len - n.e.trimB - 8), n.e.spec.w / 2 - 2, {}); return { x: o.x, y: o.y + 0.1, z: o.z, yaw: Math.atan2(-o.tx, -o.tz), nx: o.tx, nz: o.tz }; }
  bounds() {
    const b = BOUND + 12; if (MAP.cur) { for (const [x, z, w, d] of [[b, 0, 4, 3100], [-b, 0, 4, 3100], [0, -b, 3100, 4], [0, b, 3100, 4]]) this.phys.box(x, 60, z, w, 900, d); return; } for (const [x, z, w, d] of [[b, 0, 4, 3100], [-b, 0, 4, 3100], [0, -b, 3100, 4], [0, 1180, 3100, 4]]) this.phys.box(x, 60, z, w, 900, d);
  }
  // Poles and tree trunks only need colliders near the car, so a small pool follows it around.
  polePool() { this.poles = []; for (let i = 0; i < 56; i++) { const c = this.physics.createCollider(RAPIER.ColliderDesc.cylinder(2, 0.2).setTranslation(0, -500 - i * 5, 0).setFriction(0.3)); this.phys.reg(c, 'pole'); this.poles.push({ c, s: null }); } }
  updatePools(x, z) {
    this.terrain.updateColliders(RAPIER, this.physics, x, z); const want = []; this.props.solids.each(x, z, 30, (s) => { if (s.tree && s.tree.rank > this.q.trees) return; const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < 900) want.push([d, s]); }); want.sort((a, b) => a[0] - b[0]); want.length = Math.min(want.length, this.poles.length);
    const set = new Set(want.map((w) => w[1])), free = []; for (const p of this.poles) if (p.s && set.has(p.s)) set.delete(p.s); else free.push(p);
    for (const s of set) { const p = free.pop(); if (!p) break; p.s = s; p.c.setHalfHeight(s.h / 2 + 0.6); p.c.setRadius(s.r); p.c.setTranslation({ x: s.x, y: s.y + s.h / 2 - 0.3, z: s.z }); }
    for (const p of free) if (p.s) { p.s = null; p.c.setTranslation({ x: 0, y: -500, z: 0 }); }
  }
  groundAt(x, z) { const n = this.net.nearest(x, z, 24), h = this.terrain.height(x, z); return n && n.dist < n.e.spec.w / 2 + 2 ? Math.max(n.y, n.e.flag[Math.round(n.s / n.e.ds)] === 2 ? n.y : h) : h; }
  update(dt, cam, focus) {
    this.t += dt; const night = G.uNight.value; this.poolT -= dt; if (this.poolT <= 0) { this.poolT = 0.22; showBanks(this, cam); this.terrain.update(cam); this.props.update(cam, this.q.props / 380); this.veg.update(cam); }
    for (const s of this.spinners) s(this.t);
    if (this.sky) { const u = this.water.mat.uniforms, z = this.sky.u.uZen.value, h = this.sky.u.uHor.value; u.uSky.value.copy(z); u.uLight.value = clamp((h.r + h.g + h.b) * 0.3 + (z.r + z.g + z.b) * 0.25 + this.sky.sun.intensity * 0.05, 0.015, 1.1); }
    if (this.texts) { const e = 0.12 + night * 1; if (Math.abs(e - (this.txE ?? 9)) > 0.02) { this.txE = e; for (const m of this.texts) m.material.emissiveIntensity = e * m.userData.glow * 0.8; } }
    const g = this.glow; g.begin(); let ch = false;
    this.signals.forEach((s, i) => { const st = this.signalState(s.n, s.q.phase); if (st !== s.state) { s.state = st; ch = true; const on = [[4.5, 0.25, 0.12], [4.2, 2.2, 0.2], [0.35, 3.6, 1.1]], off = [[0.10, 0.015, 0.012], [0.09, 0.055, 0.01], [0.012, 0.075, 0.03]]; for (let k = 0; k < 3; k++) { const c = (st === 0 && k === 0) || (st === 1 && k === 1) || (st === 2 && k === 2) ? on[k] : off[k]; this.sigMesh.setColorAt(i * 3 + k, this.sigCol.setRGB(...c)); } } const dx = s.x - cam.x, dz = s.z - cam.z; if (dx * dx + dz * dz < 62500 && dx * s.nx + dz * s.nz < 0) { const c = st === 0 ? [1, 0.12, 0.06] : st === 1 ? [1, 0.55, 0.06] : [0.12, 1, 0.42], a = 0.22 + night * 0.4; g.add(s.x, s.y + 0.34 - (st === 0 ? 0 : st === 1 ? 1 : 2) * 0.34, s.z, 0.55, c[0] * a, c[1] * a, c[2] * a); } });
    if (ch) this.sigMesh.instanceColor.needsUpdate = true;
    if (night > 0.02) {
      const w = srgb('#ffc98a'), c = srgb('#dfe9ff'); for (const l of this.lampHeads) { const d = (l[0] - cam.x) ** 2 + (l[2] - cam.z) ** 2; if (d > 360000) continue; const k = night * 0.8, q = l[3] ? c : w; g.add(l[0], l[1], l[2], 1.5, q[0] * k, q[1] * k, q[2] * k); }
      const bl = Math.max(0, Math.sin(this.t * 2.4)) ** 3 * night * 1.6; if (bl > 0.02) for (const b of this.beacons) g.add(b[0], b[1], b[2], 3.2, bl, bl * 0.08, bl * 0.05); for (const b of this.beadLights) g.add(b[0], b[1], b[2], 1.5, 0.9 * night, 0.7 * night, 0.42 * night);
      if (this.lighthouse) { const lh = this.lighthouse, a = Math.sin(this.t * 0.9), f = Math.max(0, a) ** 14 * 9 * night; g.add(lh[0], lh[1], lh[2], 5 + f * 2, 1.2 * night + f, 1.05 * night + f * 0.9, 0.7 * night + f * 0.7); }
    }
    g.end(); void focus;
  }
}
export { M };
