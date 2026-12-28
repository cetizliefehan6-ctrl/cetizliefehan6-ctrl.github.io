// City life on foot: people walk the pavements, wait for the signal, cross, chat, sit, and step aside for cars.
import * as THREE from 'three';
import { CITY_Y, L } from './config.js';
import { GX, SPEC } from './roads.js';
import { MAP } from './tr/active.js';
import { G } from './materials.js';
import { Crowd, randomLook } from './human.js';
import { SpatialHash, clamp, damp, lerp, wrapAngle } from './util.js';

const Y = CITY_Y + 0.17, IN = 3.55;
const LINES = [
  ['Nice car. Is it yours?', 'Güzel araba. Senin mi?'], ['They say the summit road is best at sunrise.', 'Zirve yolu en güzel gün doğumunda diyorlar.'], ['The runway is open for drag races at the airport.', 'Havalimanında pist drag yarışlarına açık.'], ['My tyres never last. I drift too much.', 'Lastiklerim hiç dayanmıyor. Çok drift yapıyorum.'],
  ['The harbour pays well for deliveries.', 'Liman teslimat işlerine iyi para veriyor.'], ['Wash the mud off before it eats the paint.', 'Çamuru yıkat, boyayı yemesin.'], ['There is a warehouse for sale by the docks.', 'Rıhtımda satılık bir depo varmış.'], ['Watch the red light at Avenue Zero.', 'Sıfır Bulvarı’ndaki kırmızı ışığa dikkat et.'],
  ['The mall has new jackets in.', 'AVM’ye yeni ceketler gelmiş.'], ['Looks like the weather is turning.', 'Hava değişecek gibi duruyor.'], ['I photograph the red bridge every evening.', 'Her akşam kızıl köprünün fotoğrafını çekiyorum.'], ['Winter tyres. Trust me.', 'Kış lastiği tak. Güven bana.'], ['Good morning!', 'Merhaba!'], ['The hotel by the avenue does a fine breakfast.', 'Bulvardaki otelin kahvaltısı çok iyi.'],
];
export class Pedestrians {
  constructor(game) {
    this.g = game; this.w = game.world; this.crowd = new Crowd(game.scene, 60); this.a = []; this.nodes = []; this.hash = new SpatialHash(60); this.t = 0; this.crossing = []; this.graph(); this.spots = this.w.hangouts || []; this.density = 1;
  }
  node(x, z, y = Y) { const n = { x, z, y, e: [] }; this.nodes.push(n); this.hash.add(x, z, n); return n; }
  link(a, b, o = {}) { const l = Math.hypot(a.x - b.x, a.z - b.z), e = { a, b, l, ...o }; a.e.push(e); b.e.push(e); return e; }
  // Pavement loops round every city block, joined by the crossings at each junction, plus suburb pavements.
  graph() {
    if (MAP.cur) { this.town(); return; }
    const hw = (g) => (g === 0 ? SPEC.avenue.w : SPEC.street.w) / 2, C = {}; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x0 = GX[i] + hw(GX[i]) + IN, x1 = GX[i + 1] - hw(GX[i + 1]) - IN, z0 = GX[j] + hw(GX[j]) + IN, z1 = GX[j + 1] - hw(GX[j + 1]) - IN, q = [this.node(x0, z0), this.node(x1, z0), this.node(x1, z1), this.node(x0, z1)]; for (let k = 0; k < 4; k++) this.link(q[k], q[(k + 1) % 4]); C[`${i}_${j}`] = q; }
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const n = this.w.net.nodes.get(`c_${i}_${j}`); for (const a of n.ends) { const px = -a.dz, pz = a.dx, cx = a.x + a.dx * 1.9, cz = a.z + a.dz * 1.9, E = []; for (const s of [-1, 1]) { const x = cx + px * s * (a.hw + 0.9), z = cz + pz * s * (a.hw + 0.9), bi = Math.round((n.x + 360) / 120) + (x > n.x ? 0 : -1), bj = Math.round((n.z + 360) / 120) + (z > n.z ? 0 : -1), blk = C[`${bi}_${bj}`]; if (!blk) continue; const c = blk.reduce((m, q) => (Math.hypot(q.x - n.x, q.z - n.z) < Math.hypot(m.x - n.x, m.z - n.z) ? q : m)); const m = this.node(x, z); this.link(m, c); E.push(m); } if (E.length === 2) this.link(E[0], E[1], { cross: true, n, ph: a.q.phase, hw: a.hw }); } }
    for (const { e, s0, s1 } of this.w.roads.walkPaths) for (const sd of [-1, 1]) { let p = null; for (let s = s0 + 3; s < s1 - 2; s += 24) { const o = this.w.net.at(e, Math.min(s, s1 - 3), sd * (e.spec.w / 2 + 1.8), {}); const m = this.node(o.x, o.z, o.y + 0.17); if (p) this.link(p, m); p = m; } }
  }
  // In a drawn town the walks run along both sides of each street, round the corners and over the crossings.
  town() {
    const E = new Map(), key = (e, sd, k) => `${e.id}|${sd}|${k}`; for (const { e, s0, s1 } of this.w.roads.walkPaths) for (const sd of [-1, 1]) { let p = null; const n = Math.max(1, Math.round((s1 - s0 - 4) / 24)); for (let k = 0; k <= n; k++) { const o = this.w.net.at(e, s0 + 2 + ((s1 - s0 - 4) * k) / n, sd * (e.spec.w / 2 + 1.8), {}), m = this.node(o.x, o.z, o.y + 0.17); if (p) this.link(p, m); else if (s0 < e.trimA + 3) E.set(key(e, sd, 0), m); p = m; } if (s1 > e.len - e.trimB - 3) E.set(key(e, sd, 1), p); }
    for (const n of this.w.net.nodes.values()) if (n.ends) n.ends.forEach((a, i) => { const b = n.ends[(i + 1) % n.ends.length], side = (q, r) => E.get(key(q.q.e, (q.q.end ? -1 : 1) * r, q.q.end)), u = side(a, 1), v = side(b, -1), w = side(a, -1); if (u && v && u !== v) this.link(u, v); if (u && w && n.ends.length > 2) this.link(u, w, { cross: true, n, ph: a.q.phase, hw: a.hw }); });
  }
  target() { if (this.g.admin?.c.noped) return 0; const h = this.g.weather.hour, night = h < 6 ? 0.25 : h < 8 ? 0.7 : h > 22 ? 0.45 : 1; const w = this.g.weather, bad = 1 - 0.3 * clamp(w.cur.wind - 1, 0, 1), snow = 1 - 0.25 * Math.min(1, w.ground.S.w / 8), sum = w.air > 20 && w.season === 'summer' ? 1.18 : 1; return Math.round(this.g.q.peds * night * (1 - 0.4 * G.uRain.value) * (1 - 0.38 * this.cold) * bad * snow * sum * this.density); }
  // The point of an edge, `side` metres to the right of the walking direction.
  spawn(near) {
    const f = this.g.focus, d = near ? 12 + Math.random() * 90 : 55 + Math.random() * 60, a = Math.random() * 6.28, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    if (this.spots.length && Math.random() < 0.52 * (1 - 0.85 * this.cold) * (1 - G.uRain.value)) { const c = this.spots.filter((s) => { const q = Math.hypot(s[0] - f.x, s[2] - f.z); return q < 115 && (near || q > 40) && !this.a.some((p) => p.spot === s); }); if (c.length) { const s = c[Math.floor(Math.random() * c.length)]; return this.add({ x: s[0], y: s[1], z: s[2], yaw: s[3], pose: s[4], spot: s }); } }
    let best = null, bd = 60 * 60; this.hash.each(x, z, 60, (n) => { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < bd && n.e.some((e) => !e.cross)) { bd = q; best = n; } }); if (!best) return false; const e = best.e.filter((q) => !q.cross)[Math.floor(Math.random() * best.e.filter((q) => !q.cross).length)], o = e.a === best ? e.b : e.a, u = Math.random(), px = lerp(best.x, o.x, u), pz = lerp(best.z, o.z, u), dd = Math.hypot(px - f.x, pz - f.z); if (dd < (near ? 9 : 45) || dd > 125) return false; if (!near && dd < 80) { const v = this.g.viewDir; if (((px - f.x) * v.x + (pz - f.z) * v.z) / dd > 0.55) return false; } return this.add({ x: px, z: pz, y: lerp(best.y, o.y, u), yaw: 0, pose: 0, e, from: best, to: o, u: u * e.l });
  }
  // How cold it feels, 0 to 1; decides about coats, about sitting outside and about how many people are out.
  get cold() { return clamp((13 - this.g.weather.air) / 11, 0, 1); }
  add(o) { const r = randomLook(undefined, this.cold), p = { ...r, ph: Math.random() * 6.28, stride: 0, run: 0, v: 0, vt: (0.95 + Math.random() * 0.65) * (r.fem ? 0.97 : 1), off: (Math.random() - 0.5) * 0.7, wait: 0, dx: 0, dz: 0, talk: 0, phone: Math.random() < 0.12, fresh: true, ...o }; if (p.phone && !p.pose) { p.vt *= 0.8; } this.a.push(p); return true; }
  clear() { this.a.length = 0; }
  update(dt) {
    const g = this.g, f = g.focus, n = this.target(); this.t += dt; if (this.a.length < n) for (let i = 0; i < 2; i++) this.spawn(this.first !== false); if (this.a.length >= n) this.first = false; const pl = g.player, onFoot = g.walker?.on, cp = pl.pos, cv = pl.vel, sp = pl.ph.speed; this.crossing.length = 0;
    for (let i = this.a.length - 1; i >= 0; i--) { const p = this.a[i], d = Math.hypot(p.x - f.x, p.z - f.z); if (d > 135 || (this.a.length > n + 3 && d > 60)) { this.a.splice(i, 1); this.redo = true; continue; } this.step(p, dt, cp, cv, sp, onFoot); }
  }
  // Called once the camera stands: who is out of sight is left out, and those behind the driver come first for the mirrors.
  write() {
    const g = this.g, C = this.crowd, L = (this.vis ||= []); this.a.length = Math.min(this.a.length, C.max); if (this.redo) { this.redo = false; for (const p of this.a) p.fresh = true; } const umb = G.uRain.value > 0.25 && g.weather.snowing < 0.5; const nb = g.sight.sort(this.a, L, 22, 26); L.forEach((p, i) => { if (p.fresh || C.own[i] !== p) { C.look(i, p); p.fresh = false; C.own[i] = p; } C.put(i, p, umb && !p.spot && p.run < 0.3 && p.pose === 0 && p.h * 1000 % 3 > 0.8); }); C.end(L.length, nb);
  }
  step(p, dt, cp, cv, sp, onFoot) {
    const g = this.g; p.talk = Math.max(0, p.talk - dt); p.scare = Math.max(0, (p.scare || 0) - dt); let v = p.vt;
    // Step out of the path of the player's car well before it arrives.
    const rx = p.x - cp.x, rz = p.z - cp.z, r2 = rx * rx + rz * rz; if (r2 < 900 && (sp > 2.2 || r2 < 9) && Math.abs(p.y - cp.y) < 3) { const s = Math.max(sp, 0.1), ux = cv.x / s, uz = cv.z / s, al = rx * ux + rz * uz, la = -rx * uz + rz * ux, tt = al / s; if (sp > 2.2 && al > -1.5 && tt < 1.35 && Math.abs(la) < 1.85) { const k = (la >= 0 ? 1 : -1) * dt * clamp(9 - tt * 3.4, 4, 9.5); p.dx += -uz * k; p.dz += ux * k; p.scare = 1.4; p.run = 1; if (!p.yelled) { p.yelled = true; const near = clamp(1 - Math.sqrt(r2) / 30, 0, 1); g.audio.voice(0, near, p.fem, 2); } } if (r2 < 6.5 && !onFoot || (onFoot && Math.abs(rx) < 2.6 && Math.abs(rz) < 2.6 && this.inCar(p))) { const l = Math.sqrt(r2) || 1; p.dx += (rx / l) * dt * 5; p.dz += (rz / l) * dt * 5; } } if (p.scare <= 0) p.yelled = false;
    if (onFoot) { const w = g.walker.pos, qx = p.x - w.x, qz = p.z - w.z, d = Math.hypot(qx, qz); if (d < 0.75 && d > 0.01) { p.dx += (qx / d) * dt * 2.4; p.dz += (qz / d) * dt * 2.4; } if (p.talk > 0) { v = 0; p.yaw += wrapAngle(Math.atan2(qx, qz) - p.yaw) * Math.min(1, dt * 6); } }
    p.dx *= 1 - Math.min(1, dt * (p.scare > 0 ? 0.15 : 0.9)); p.dz *= 1 - Math.min(1, dt * (p.scare > 0 ? 0.15 : 0.9)); const dl = Math.hypot(p.dx, p.dz); if (dl > 3.2) { p.dx *= 3.2 / dl; p.dz *= 3.2 / dl; }
    if (p.spot) { p.x = p.spot[0] + p.dx; p.z = p.spot[2] + p.dz; p.ph += dt * (p.pose === 3 ? 1.5 : 0.8); p.stride = p.scare > 0 ? 1 : 0; p.run = damp(p.run, 0, 4, dt); if (p.pose === 3 && Math.random() < dt * 0.05) this.chat(p); return; }
    const e = p.e; let tx = p.to.x - p.from.x, tz = p.to.z - p.from.z; const l = e.l || 1; tx /= l; tz /= l; if (p.wait > 0) { p.wait -= dt; v = 0; if (p.wait <= 0 && p.nxt?.cross && !this.clear2(p.nxt)) p.wait = 0.5 + Math.random() * 0.5; if (p.wait <= 0 && p.nxt) this.go(p, p.nxt); }
    if (e.cross) { v = Math.max(v, 1.35) * (p.u > 0 && this.hurry(e) ? 1.6 : 1); this.crossing.push(p); } p.v = damp(p.v, p.talk > 0 ? 0 : v, 5, dt); p.u += p.v * dt; if (p.u >= l && p.wait <= 0) this.arrive(p);
    const k = clamp(p.u / l, 0, 1), o = p.off * (e.cross ? 1.6 : 1); p.x = lerp(p.from.x, p.to.x, k) - tz * o + p.dx; p.z = lerp(p.from.z, p.to.z, k) + tx * o + p.dz; const gy = lerp(p.from.y, p.to.y, k) - (e.cross ? 0.17 * smooth(k, l) : 0); p.y = damp(p.y, gy, 12, dt); const mv = p.scare > 0 ? 2.6 : p.v; if (p.talk <= 0 && p.v > 0.15) { const yw = p.scare > 0 ? Math.atan2(-p.dx, -p.dz) : Math.atan2(-tx, -tz); p.yaw += wrapAngle(yw - p.yaw) * Math.min(1, dt * 6); } p.stride = damp(p.stride, clamp(mv / 1.3, 0, 1), 8, dt); p.run = damp(p.run, p.scare > 0 ? 1 : clamp((p.v - 1.9) / 1.5, 0, 1), 6, dt); p.ph += (dt * mv * 6.283) / (1.32 + p.run) + dt * 0.4; p.pose = p.talk > 0 ? 3 : p.phone ? 2 : 0;
  }
  inCar(p) { const c = this.g.player, l = (this._v ||= new THREE.Vector3()).set(p.x, 0, p.z).sub(c.pos).applyQuaternion((this._q ||= new THREE.Quaternion()).copy(c.quat).invert()); return Math.abs(l.x) < c.model.B.wid / 2 + 0.3 && Math.abs(l.z) < c.model.B.len / 2 + 0.3; }
  hurry(e) { return e.n.signal && this.w.signalState(e.n, e.ph) !== 0; }
  // A crossing is safe while its own approach is held at red for long enough, or when nothing is coming.
  clear2(e) { const n = e.n, need = (e.hw * 2 + 2) / 1.35; if (n.signal) return this.w.redLeft(n, e.ph) > need; const mx = (e.a.x + e.b.x) / 2, mz = (e.a.z + e.b.z) / 2, near = (x, z, vx, vz) => { const dx = mx - x, dz = mz - z, d = Math.hypot(dx, dz); return d < 9 || (d < 42 && vx * dx + vz * dz > 0 && d / Math.max(1, Math.hypot(vx, vz)) < 4.5); }; for (const c of this.g.traffic.cars) if (near(c.x, c.z, -Math.sin(c.yaw) * c.v, -Math.cos(c.yaw) * c.v) && c.v > 0.8) return false; const p = this.g.player; return !(p.ph.speed > 2 && near(p.pos.x, p.pos.z, p.vel.x, p.vel.z)); }
  arrive(p) { const n = p.to, op = n.e.filter((q) => q !== p.e); if (!op.length) { this.go(p, p.e); return; } const nx = op[Math.floor(Math.random() * op.length)]; if (nx.cross && !this.clear2(nx)) { p.nxt = nx; p.wait = 0.4; p.v = 0; return; } this.go(p, nx); }
  go(p, e) { p.from = p.to; p.to = e.a === p.from ? e.b : e.a; p.e = e; p.u = 0; p.wait = 0; p.nxt = null; }
  chat(p) { const g = this.g, c = g.camera.position, d = Math.hypot(p.x - c.x, p.z - c.z); if (d < 22) g.audio.voice(0, clamp(1 - d / 24, 0, 1), p.fem, 3 + Math.floor(Math.random() * 3)); }
  nearest(x, z, r = 2.3) { let b = null, bd = r; for (const p of this.a) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd && p.talk <= 0) { bd = d; b = p; } } return b; }
  greet(p) { const g = this.g; p.talk = 4.2; p.wait = Math.max(p.wait, 0); const i = Math.floor(Math.random() * LINES.length); g.audio.voice(0, 1, p.fem, 5); g.ui.say(p, L(...LINES[i])); g.walker.say('wave', 1.1); const d = g.save.data.stats; d.talks = (d.talks || 0) + 1; if (d.talks % 5 === 0) g.career?.xp(25, L('Sociable', 'Sohbet')); }
}
const smooth = (k, l) => { const a = Math.min(1, (k * l) / 0.9), b = Math.min(1, ((1 - k) * l) / 0.9); return Math.min(a, b); };
