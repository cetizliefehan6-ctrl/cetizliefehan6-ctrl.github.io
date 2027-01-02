// How the other players look in this player's world: their vehicles go to the same painter as the traffic, riders and people on foot to the crowd, and a name hangs over each.
// They are guests: nothing bumps into them, so a slow line can never push anybody's car.
import * as THREE from 'three';
import { SHAPE } from '../carData.js';
import { Crowd, randomLook } from '../human.js';
import { RNG, damp, wrapAngle } from '../util.js';
import { Tag } from './tag.js';

const seed = (s) => { let h = 7; for (const c of String(s)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return Math.abs(h) + 1; };
export class Cast {
  constructor(live) { this.live = live; this.scene = null; this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); }
  // Another map has another scene full of things; what belonged to the old one is given back.
  home() { const g = this.live.g; if (this.world === g.world) return; this.world = g.world; for (const o of this.live.others.values()) { this.drop(o); o.q = null; o.seen = false; } if (this.crowd) { this.crowd.mesh.removeFromParent(); this.crowd.blob.removeFromParent(); this.crowd.geo.dispose(); this.crowd.bg.dispose(); this.crowd = null; } }
  drop(o) { o.tag?.dispose(); o.tag = null; o.car = null; o.man = null; }
  tag(o) { o.said = performance.now(); o.tag?.name(o.n, o.line); }
  update(dt) {
    const L = this.live, g = L.g; this.home(); L.cars.length = 0; if (!L.others.size) { if (this.crowd?.geo.instanceCount) this.crowd.end(0); return; } const cam = g.camera.position, now = performance.now(), shy = g.state === 'photo'; let n = 0; const P = (this.crowd ||= new Crowd(g.scene, 16)); for (const o of L.others.values()) {
      if (!o.seen) { if (o.tag) o.tag.s.visible = false; continue; } const S = SHAPE[o.v], T = (o.tag ||= new Tag(g.scene)); if (o.line && now - o.said > 6000) o.line = ''; T.name(o.n, o.line); const ride = !o.foot && S?.bike; let top = 2.05;
      if (!o.foot) { const c = (o.car ||= { id: `o${o.k}`, state: 'site', on: true, soft: true, kind: o.v, col: new THREE.Color(o.p), L: [0, 0, 0, 0], guest: true }); c.x = o.x; c.y = o.y; c.z = o.z; c.yaw = o.yaw; c.pitch = o.pitch; c.roll = o.roll; c.v = o.sp; c.spin = o.spin; c.steer = o.steer; c.br = o.q.f & 1 ? 1 : 0; c.L[2] = o.q.f & 2 ? 1 : 0; c.L[3] = o.q.f & 4 ? 1 : 0; L.cars.push(c); top = ride ? 2.15 : (S?.h || 1.45) + 0.5; }
      if ((o.foot || ride) && n < P.max) { let m = o.man; if (!m) { m = o.man = { ...randomLook(new RNG(seed(o.n))), ph: 0, stride: 0, run: 0, pose: 0, yaw: o.yaw }; m.fresh = true; } if (o.foot) { const v = Math.abs(o.sp), on = v > 0.3; m.x = o.x; m.y = o.y; m.z = o.z; m.yaw += wrapAngle(o.yaw - m.yaw) * Math.min(1, dt * 8); m.stride = damp(m.stride, on ? 1 : 0, 9, dt); m.run = damp(m.run, v > 2.6 ? Math.min(1, v / 5) : 0, 5, dt); m.ph += on ? (dt * v * 6.283) / (1.4 + m.run) : dt * 0.8; m.pose = 0; } else { this.v.set(0, S.eye[1] - 1.14, S.eye[2] + 0.1).applyQuaternion(this.q.setFromEuler(this.e.set(o.pitch, o.yaw, o.roll))); m.x = o.x + this.v.x; m.y = o.y + this.v.y; m.z = o.z + this.v.z; m.yaw = o.yaw; m.stride = m.run = 0; m.pose = 1; } if (m.fresh || P.own[n] !== m) { P.look(n, m); P.own[n] = m; m.fresh = false; } P.put(n++, m); }
      if (shy) T.s.visible = false; else T.at(o.x, o.y + top, o.z, cam);
    } P.end(n);
  }
}
