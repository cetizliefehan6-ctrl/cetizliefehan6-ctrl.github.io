// Traffic cones that can be set out anywhere and knocked over: exams, road works and event areas all use this one set.
import * as THREE from 'three';
import { M } from './materials.js';
import { GeoBuilder, srgb } from './util.js';

const MAX = 160;
export class Cones {
  constructor(game) {
    this.g = game; const b = new GeoBuilder(), O = srgb('#f0561c'), W = srgb('#f1efe8'); b.box(0, 0, 0, 0.4, 0.035, 0.4, srgb('#2b2d30')); b.cyl(0, 0.035, 0, 0.145, 0.105, 0.2, O, 0, 14, false); b.cyl(0, 0.235, 0, 0.106, 0.078, 0.14, W, 0.25, 14, false); b.cyl(0, 0.375, 0, 0.079, 0.052, 0.14, O, 0, 14, false); b.cyl(0, 0.515, 0, 0.053, 0.03, 0.16, W, 0.25, 14);
    this.mesh = new THREE.InstancedMesh(b.build(), M.prop, MAX); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0; game.scene.add(this.mesh); this.list = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1);
  }
  // Puts out a group of cones. `key` takes the whole group away again.
  put(key, pts) { this.clear(key); for (const p of pts) if (this.list.length < MAX) this.list.push({ key, x: p[0], y: p[1], z: p[2], h: 0, vx: 0, vz: 0, vy: 0, a: 0, w: 0, d: 0, hit: false, t: 0 }); this.dirty = true; return this.list.filter((c) => c.key === key); }
  clear(key) { const n = this.list.length; this.list = this.list.filter((c) => c.key !== key); if (n !== this.list.length) this.dirty = true; }
  reset(key) { for (const c of this.list) if (c.key === key && c.home) { [c.x, c.z] = c.home; c.h = c.a = 0; c.hit = false; } this.dirty = true; }
  update(dt) {
    const pl = this.g.player, p = pl.pos, B = pl.model.B, sn = Math.sin(pl.ph.yaw), cs = Math.cos(pl.ph.yaw), v = pl.vel; let ch = this.dirty; this.dirty = false;
    for (const c of this.list) {
      const dx = c.x - p.x, dz = c.z - p.z; if (!c.hit && dx * dx + dz * dz < 20 && Math.abs(c.y - p.y) < 1.5) { const f = -dx * sn - dz * cs, s = dx * cs - dz * sn; if (Math.abs(s) < B.wid / 2 + 0.13 && Math.abs(f) < B.len / 2 + 0.13) { c.home = [c.x, c.z]; c.hit = true; c.fresh = true; const sp = Math.hypot(v.x, v.z); c.vx = v.x * 0.8 + cs * Math.sign(s) * sp * 0.16; c.vz = v.z * 0.8 - sn * Math.sign(s) * sp * 0.16; c.vy = 1 + sp * 0.1; c.w = 4 + sp * 0.5; c.d = Math.atan2(c.vx, c.vz); c.t = 0; this.g.audio.impact?.(Math.min(2.4, 0.6 + sp * 0.05), false); } }
      if (c.hit && c.t < 4) { c.t += dt; c.vy -= 9.81 * dt; c.h += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt; if (c.h < 0.12) { c.h = 0.12; if (c.vy < -1) c.vy *= -0.3; else c.vy = 0; const k = Math.max(0, 1 - 3.5 * dt); c.vx *= k; c.vz *= k; c.w *= k; } c.a += c.w * dt; if (c.vy === 0 && Math.abs(c.w) < 0.6) c.a = Math.round((c.a - 1.45) / Math.PI) * Math.PI + 1.45; ch = true; }
    }
    if (!ch) return; this.list.forEach((c, i) => { this.q.setFromEuler(this.e.set(c.a, c.hit ? c.d : 0, 0, 'YXZ')); this.m.compose(this.v.set(c.x, c.y + (c.hit ? c.h : 0), c.z), this.q, this.s); this.mesh.setMatrixAt(i, this.m); }); this.mesh.count = this.list.length; this.mesh.instanceMatrix.needsUpdate = true;
  }
  // Cones of a group that fell since the last look.
  fallen(key) { let n = 0; for (const c of this.list) if (c.key === key && c.fresh) { c.fresh = false; n++; } return n; }
}
