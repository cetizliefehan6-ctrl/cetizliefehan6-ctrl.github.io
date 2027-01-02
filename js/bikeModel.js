// Motorcycles on screen: a frame that leans, a fork that turns and dips, a swingarm, the side stand, live handlebar mirrors and the display between the grips.
import { loosen, shoeBike } from './lastik/motor.js';
import * as THREE from 'three';
import { SHAPE, UI3D } from './carData.js';
import { CarModel, Cockpit, panel, screenTex } from './carModel.js';
import { equip } from './elektronik.js';
import { DASH, dark } from './motoDash.js';
import { canvas, plateTexture2 } from './textures.js';
import { clamp, damp } from './util.js';

const V3 = (a) => new THREE.Vector3(...a), PARK = -0.155;
export class BikeModel extends CarModel {
  stand0() { const group = new THREE.Group(); return { group, paint() {}, dispose() { group.removeFromParent(); } }; }
  // Everything that leans hangs in `tilt`. The four stubs keep the places of the car's wheels for code that asks for them.
  mount() {
    const S = this.S, g = (to, at) => { const o = new THREE.Group(); o.position.set(...at); to.add(o); return o; }, H = S.head, P = S.pivot; this.tilt = g(this.group, [0, 0, 0]); this.tilt.add(this.body); this.fork = g(this.body, H); this.legs = g(this.fork, [0, 0, 0]); this.rimF = g(this.legs, [0, S.rF - H[1], -S.axF - H[2]]); this.swing = g(this.body, P); this.rimR = g(this.swing, [0, S.rR - P[1], -S.axR - P[2]]); this.prop = g(this.body, S.stand); this.prop.rotation.order = 'ZYX'; this.levL = g(this.fork, [0, 0, 0]); this.levR = g(this.fork, [0, 0, 0]); this.rho = ((S.wF + S.wR) / 4) * 1.05; this.axis = V3(S.axis); this.arm = Math.hypot(S.rR - P[1], -S.axR - P[2]);
    this.wheels = []; for (const f of [1, 0]) for (const sd of [-1, 1]) { const o = () => new THREE.Group(), pivot = o(), r = f ? S.rF : S.rR; pivot.position.set(0, r, -(f ? S.axF : S.axR)); this.wheels.push({ pivot, spin: o(), side: o(), cal: o(), sd, f, dy: r - this.s.wheelR }); } this.phi = this.park = S.park ?? PARK; this.parked = 1; this.posture();
  }
  posture() { const p = this.phi, T = this.tilt, k = this.parked; T.rotation.z = -p; T.position.set(-Math.sin(p) * this.rho, (1 - Math.cos(p)) * this.rho, 0); /* it rolls on the crown of the tyre */ if (this.S.standm) this.prop.rotation.set(-1.4 * (1 - k), 0, 0); /* some are modelled let down, the others folded away */ else this.prop.rotation.set(1.36 * k, 0, -0.3 * k); }
  // phi: lean to the right in radians. Without it the machine rests on its stand.
  lean(phi, dt = 1) { this.parked = damp(this.parked, phi === null ? 1 : 0, 7, dt); this.phi = phi === null ? damp(this.phi, this.park, 6, dt) : phi; this.posture(); }
  fill(d) {
    const S = this.S, at = { body: [this.body, [0, 0, 0]], fork: [this.fork, S.head], legs: [this.legs, S.head], rimF: [this.rimF, [0, S.rF, -S.axF]], rimR: [this.rimR, [0, S.rR, -S.axR]], swing: [this.swing, S.pivot], stand: [this.prop, S.stand] }; if (S.lev) for (const [k, q] of [['levL', S.lev.L], ['levR', S.lev.R]]) { at[k] = [this[k], q]; this[k].position.set(q[0] - S.head[0], q[1] - S.head[1], q[2] - S.head[2]); } this.mats = d.mats; this.hang = (n, m) => { this.body.add(m); return m; };
    loosen(d, this.id, S); this.rimM = []; for (const p of d.parts) { const [to, o] = at[p.part] || at.body, m = this.add(p, d.mats, to); m.position.set(-o[0], -o[1], -o[2]); if (p.part === 'rimF' || p.part === 'rimR') this.rimM.push([m, p]); } if (!d.parts.some((p) => p.part === 'stand')) this.leg(); this.still.dispose(); this.still = null; this.ready = true; const l = this.look; this.look = null; this.apply(l); this.setInside(this.inside); for (const q of this.dents) this.press(...q); for (const f of this.waiting) f(this); this.waiting.length = 0;
  }
  dispose() { if (this.legM) { for (const o of this.prop.children) o.geometry.dispose(); this.legM.dispose(); } super.dispose(); }
  // A plain side stand for machines whose model has none: long enough for the lean at rest.
  leg() { const l = (this.S.stand[1] - 0.02) / 0.878, m = (this.legM = new THREE.MeshStandardMaterial({ color: '#17191b', roughness: 0.5, metalness: 0.6 })), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.011, l, 10), m), foot = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.05, 0.008), m), hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 12), m); rod.rotation.x = Math.PI / 2; rod.position.z = l / 2; foot.position.z = l - 0.004; foot.rotation.y = 0.45; hub.rotation.z = Math.PI / 2; for (const o of [rod, foot, hub]) { o.castShadow = true; this.prop.add(o); } }
  // Fingers pull the levers towards the grips: the clutch on the left, the front brake on the right.
  hands(clutch, brake) { this.levL.quaternion.setFromAxisAngle(this.axis, 0.36 * clutch); this.levR.quaternion.setFromAxisAngle(this.axis, -0.33 * brake); }
  piece() { return null; } fitSteering() {} turn() {} press4() {}
  // Another kind of tyre, or the modelled one again.
  fitWheels() { const k = this.look.tireType; if (!this.rimM || (this.shod || 'road') === k) return; this.clearWheels(); this.shod = k; this.wm = shoeBike(this, this.rimM, k); }
  clearWheels() { for (const m of this.wm || []) { m.removeFromParent(); const i = this.list.indexOf(m); if (i >= 0) this.list.splice(i, 1); m.geometry.dispose(); } this.wm = []; }
  tintGlass() {}
  setInside(on) { this.inside = on; this.redraw(); }
  plates() {
    const l = this.look, t = plateTexture2(l.plateText, l.plate), q = this.S.plate.R; this.plateT?.dispose(); this.plateT = t; if (!this.plateM) { this.plateM = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1 }); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), this.plateM), o = new THREE.Group(); m.rotation.x = q[2]; m.position.set(0, q[0], q[1] + 0.002); o.add(m); this.body.add(o); this.plateO = [o]; } this.plateM.map = this.plateM.emissiveMap = t; this.plateM.emissive.set('#ffffff'); this.plateM.emissiveIntensity = 0; this.plateM.needsUpdate = true;
  }
  // The two wheels answer to the numbers of the left front and left rear wheel.
  wheel(i, y, steer, spin) {
    const S = this.S, d = y - this.s.wheelR; this.wheels[i].pivot.position.y = y + this.wheels[i].dy; if (i === 0) { this.steerA = steer; this.fork.quaternion.setFromAxisAngle(this.axis, -steer); this.legs.position.copy(this.axis).multiplyScalar(d / S.axis[1]); this.rimF.rotation.x = -spin; } else if (i === 2) { this.swing.rotation.x = -Math.asin(clamp(d / this.arm, -0.4, 0.4)); this.rimR.rotation.x = -spin; }
  }
  // The outline of each glass, in the space of the fork.
  glassOf(k) { const [c, n, a, b, poly] = this.S.mir[k], H = this.S.mirb ? [0, 0, 0] : this.S.head, N = V3(n), x = new THREE.Vector3(0, 1, 0).cross(N).normalize(), y = N.clone().cross(x), C = V3([c[0] - H[0], c[1] - H[1], c[2] - H[2]]).addScaledVector(N, 0.0035), P = [], e = 2 / 2.7, R = []; if (poly) { const m = poly.length / 2; for (let i = 0; i < m; i++) R.push(C.clone().addScaledVector(x, poly[i * 2]).addScaledVector(y, poly[i * 2 + 1])); for (let i = 0; i < m; i++) P.push(C.clone(), R[i].clone(), R[(i + 1) % m].clone()); return [C, N, P]; } for (let i = 0; i < 28; i++) { const u = (i / 28) * Math.PI * 2, cs = Math.cos(u), sn = Math.sin(u); R.push(C.clone().addScaledVector(x, Math.sign(cs) * Math.abs(cs) ** e * a * (1 + 0.1 * sn) * 0.95).addScaledVector(y, Math.sign(sn) * Math.abs(sn) ** e * b * 0.95)); } for (let i = 0; i < 28; i++) P.push(C.clone(), R[i].clone(), R[(i + 1) % 28].clone()); return [C, N, P]; }
}

/* ---------- the rider's place ---------- */
// The display is lit whenever the ignition is on, also seen from behind. `eye` follows the rider's head.
export class BikeSeat {
  constructor(car) {
    this.car = car; this.eye = V3(car.S.eye); this.group = new THREE.Group(); this.group.visible = false; this.mm = { visible: false }; this.always = true; this.t = 0; this.kind = equip(car.id).dash || 'tft'; const D = (this.D = DASH[this.kind]), U = UI3D[car.id], p = panel(U.screen, null, 0.0025), [w, h] = p.userData.size, H = car.S.dashb ? [0, 0, 0] : car.S.head, W = U.round && D.round ? D.round : D.px; this.round = !!U.round; [this.c, this.x] = canvas(W, Math.round((W * h) / w)); this.tx = screenTex(this.c); this.m = new THREE.MeshBasicMaterial({ map: this.tx, transparent: this.round, alphaTest: this.round ? 0.5 : 0 }); p.material = this.m; p.position.set(-H[0], -H[1], -H[2]); this.face = p; p.geometry.computeBoundingBox(); this.mid = p.geometry.boundingBox.getCenter(new THREE.Vector3()); this.draw(null, {}); (car.S.dashb ? car.body : car.fork).add(p); car.group.add(this.group);
  }
  show(on) { this.group.visible = on; this.t = 0; this.car.setInside(on); }
  setMirror() {}
  // How far the eyes have to look down so that road and instruments both stay in the picture.
  get down() { const e = this.eye, m = this.mid, a = Math.atan2(e.y - m.y, Math.max(0.15, e.z - m.z)); return clamp(a - 0.47, 0.16, 0.5); }
  update(dt, ph, info) { this.t -= dt; if (this.t > 0) return; const near = this.group.visible; this.t = near ? 1 / 30 : 0.12; if (!near && this.face.getWorldPosition(this._p ||= new THREE.Vector3()).distanceToSquared(info.cam || this._p) > 64) return; this.draw(ph, info); }
  draw(ph, info) { const x = this.x, W = this.c.width, H = this.c.height, dial = this.kind === 'ana'; if (ph && (ph.running || dial)) { this.D.draw(x, W, H, ph, info, this, this.round); if (dial) { const l = clamp(0.42 + 0.58 * (info.day ?? 1), 0.42, 1); this.m.color.setScalar(l); } } else dark(x, W, H, this.kind, this.round); this.tx.needsUpdate = true; }
  dispose() { this.car.setInside(false); this.tx.dispose(); this.m.dispose(); this.face.geometry.dispose(); this.face.removeFromParent(); this.group.removeFromParent(); }
}
// A motorcycle has no windscreen: nothing to wipe, wash or defrost.
export class OpenAir {
  constructor() { this.tank = 1; this.fog = 0; this.wet = 0; this.jet = 0; this.ac = false; this.def = false; this.all = false; this.W = []; }
  update() {} next() {} fill() {} fit() {} dispose() {}
}
// The right kind of model, instruments and glass for any vehicle in the catalogue.
export const modelOf = (id, look, opt) => (SHAPE[id].bike ? new BikeModel(id, look, opt) : new CarModel(id, look, opt));
export const seatOf = (car) => (car.S.bike ? new BikeSeat(car) : new Cockpit(car, null));
