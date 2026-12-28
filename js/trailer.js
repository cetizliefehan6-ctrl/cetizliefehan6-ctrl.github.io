// A single-axle-group car trailer behind the player's car: a real rigid body on a ball hitch, with sprung wheels that grip sideways and roll freely.
import RAPIER from 'rapier';
import * as THREE from 'three';
import { trafficType } from './trafficModels.js';
import { VEHICLES } from './config.js';
import { clamp, clamp01, lerp, smoothstep } from './util.js';

const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export class Trailer {
  constructor(game) {
    this.g = game; const pl = game.player, T = (this.T = trafficType('dolly')), B = pl.model.B; this.load = null; this.k = 0; this.sway = 0; this.hit = 0; this.car = { state: 'site', soft: true, kind: 'dolly', col: new THREE.Color('#c33a22'), x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, v: 0, spin: 0, steer: 0, br: 0, L: [0, 0, 0, 0], dark: false }; this.top = null; this.world = game.world.physics; this.hy = 0.45; this.hz = B.zc + B.len / 2 + 0.16;
    const w = this.world, q = pl.quat, o = new THREE.Vector3(0, 0, this.hz + T.hitch).applyQuaternion(q).add(pl.pos); this.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.x, o.y + 0.03, o.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setCanSleep(false).setAngularDamping(0.5).setLinearDamping(0.02)); this.cld = w.createCollider(RAPIER.ColliderDesc.roundCuboid(T.wid / 2 - 0.1, 0.1, 2.3, 0.06).setTranslation(0, 0.56, 0.35).setDensity(0).setFriction(0.3).setRestitution(0.05), this.body); this.mass(0); const v = pl.ph.body.linvel(); this.body.setLinvel(v, true);
    this.joint = w.createImpulseJoint(RAPIER.JointData.spherical(V(0, this.hy, this.hz), V(0, this.hy, -T.hitch)), pl.ph.body, this.body, true); this.joint.setContactsEnabled?.(false); this.wh = [[-1, T.axF], [1, T.axF], [-1, T.axR], [1, T.axR]].map(([s, f]) => ({ s, f, y: 0, spin: 0 })); this.v0 = null; this.sync();
  }
  // Weight and balance, empty or with a car tied down. The load's weight is softened so that every car can pull it.
  mass(k) { const m = lerp(420, 900, k), y = lerp(0.5, 0.72, k); this.m = m; this.body.setAdditionalMassProperties(m, V(0, y, 0.55), V(m * 1.9, m * 2.1, m * 0.7), { x: 0, y: 0, z: 0, w: 1 }, true); }
  attachLoad(id, c) { this.load = { id, c }; this.top = { state: 'site', soft: true, air: true, dark: true, kind: id, col: new THREE.Color(c), x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, v: 0, spin: 0, steer: 0, br: 0, L: [0, 0, 0, 0] }; this.k = 0; }
  // Called with every physics step, before the world moves on.
  step(dt) {
    const b = this.body, T = this.T, w = this.world, p = b.translation(), q = b.rotation(), Q = (this._q ||= new THREE.Quaternion()).set(q.x, q.y, q.z, q.w), u = (this._u ||= new THREE.Vector3()).set(0, 1, 0).applyQuaternion(Q), r = (this._r ||= new THREE.Vector3()).set(1, 0, 0).applyQuaternion(Q), f = (this._f ||= new THREE.Vector3()).set(0, 0, -1).applyQuaternion(Q), lv = b.linvel(), av = b.angvel(), cm = b.worldCom(), up = 0.45, reach = 0.16, k = this.m * 62, c = this.m * 5.2, O = (this._o ||= new THREE.Vector3());
    for (const h of this.wh) {
      O.set((h.s * T.trF) / 2, T.r + up, -h.f).applyQuaternion(Q); const ray = (this.ray ||= new RAPIER.Ray(V(), V())); ray.origin = V(p.x + O.x, p.y + O.y, p.z + O.z); ray.dir = V(-u.x, -u.y, -u.z); const max = up + T.r + reach, hit = w.castRayAndGetNormal(ray, max, true, RAPIER.QueryFilterFlags.ONLY_FIXED, undefined, undefined, b); const len = hit ? hit.timeOfImpact : max; h.y = up + T.r - len; if (!hit || hit.normal.y < 0.3) continue;
      const x = ray.origin.x - u.x * len, y = ray.origin.y - u.y * len, z = ray.origin.z - u.z * len, rx = x - cm.x, ry = y - cm.y, rz = z - cm.z, vx = lv.x + av.y * rz - av.z * ry, vy = lv.y + av.z * rx - av.x * rz, vz = lv.z + av.x * ry - av.y * rx, vn = -(vx * u.x + vy * u.y + vz * u.z), F = clamp((this.m * 9.81) / 4.6 + k * h.y * 0.25 + c * vn * 0.25 + Math.max(0, h.y - 0.1) * k * 1.5, 0, this.m * 40), vs = vx * r.x + vy * r.y + vz * r.z, vl = vx * f.x + vy * f.y + vz * f.z; h.spin += vl * dt; const lat = clamp((-vs * this.m) / 4 / dt * 0.5, -F * 0.95, F * 0.95), roll = -clamp(vl, -1, 1) * F * 0.014, s = dt; b.applyImpulseAtPoint(V((u.x * F + r.x * lat + f.x * roll) * s, (u.y * F + r.y * lat + f.y * roll) * s, (u.z * F + r.z * lat + f.z * roll) * s), V(x + u.x * 0.12, y + u.y * 0.12, z + u.z * 0.12), true);
    }
    const a = av.x * u.x + av.y * u.y + av.z * u.z, py = this.g.player.ph.body.angvel(), d = (a - (py.x * u.x + py.y * u.y + py.z * u.z)) * -this.m * 0.55 * dt; b.applyTorqueImpulse(V(u.x * d, u.y * d, u.z * d), true); /* a damper on the ball calms snaking */
  }
  after(dt) { const v = this.body.linvel(); if (this.v0) { const j = Math.hypot(v.x - this.v0.x, v.y - this.v0.y - 0, v.z - this.v0.z); if (j > 1.1) this.hit += j - 1.1; const lat = Math.hypot(v.x - this.v0.x, v.z - this.v0.z) / dt; if (lat > 8.5) this.sway += Math.min(10, lat - 8.5) * dt; } this.v0 = { x: v.x, y: v.y, z: v.z }; }
  sync() {
    const p = this.body.translation(), q = this.body.rotation(), c = this.car, L = this.g.player.model; c.x = p.x; c.y = p.y; c.z = p.z; c.quat = q; c.spin = this.wh[0].spin; c.br = this.g.player.ph.brake > 0.05 ? 1 : 0; const Q = (this._q2 ||= new THREE.Quaternion()).set(q.x, q.y, q.z, q.w), f = (this._f2 ||= new THREE.Vector3()).set(0, 0, -1).applyQuaternion(Q); c.yaw = Math.atan2(-f.x, -f.z); c.on = this.g.player.lampsOn; const pl = this.g.player; c.L[2] = pl.hazard || pl.ind < 0 ? 1 : 0; c.L[3] = pl.hazard || pl.ind > 0 ? 1 : 0; void L;
    if (this.top) { const D = this.T.decks[0], k = smoothstep(0, 1, this.k), S = this.T, back = (1 - k) * 7.2, h = D[0] * clamp01(1 - (back - 1.6) / 2.6), o = (this._t ||= new THREE.Vector3()).set(0, h, -D[1] + back).applyQuaternion(Q); this.top.x = p.x + o.x; this.top.y = p.y + o.y; this.top.z = p.z + o.z; this.top.quat = q; this.top.yaw = c.yaw; this.top.spin = -back; void S; }
  }
  get items() { return this.top ? [this.car, this.top] : [this.car]; }
  // The body follows when the car is put somewhere else.
  jump() { const pl = this.g.player, q = pl.ph.cur.q, p = pl.ph.cur.p, o = new THREE.Vector3(0, 0, this.hz + this.T.hitch).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)); this.body.setTranslation(V(p.x + o.x, p.y + o.y + 0.05, p.z + o.z), true); this.body.setRotation(q, true); this.body.setLinvel(V(), true); this.body.setAngvel(V(), true); this.v0 = null; this.sync(); }
  dispose() { this.world.removeRigidBody(this.body); }
}
void VEHICLES;
