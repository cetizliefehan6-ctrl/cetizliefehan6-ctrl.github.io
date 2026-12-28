// The road service of the town. It looks at the ground and the clock, sends out ploughs, salt spreaders, sweepers and the other vehicles, and closes roads that cannot be kept open.
// The vehicles are ordinary members of the traffic with a job: main roads first, then side streets. What they clear is written into the grid that shader and tyres read.
import * as THREE from 'three';
import { M, G } from './materials.js';
import { MAP } from './tr/active.js';
import { ROADS, BY, shut } from './tr/atlas.js';
import { L } from './config.js';
import { GeoBuilder, clamp, damp, srgb } from './util.js';
import { laneOffset } from './roads.js';
import { age, cover, newGround } from './zemin.js';
import { leaves, roadSpot, sky, sunAt } from './iklim.js';
import { townPlace } from './tr/names.js';

// channel of the grid, width that is cleared, how far right of the lane, speed limit and name of each kind
export const CREW = {
  kar: { ch: 0, r: 3.1, off: 0.5, v: 8.5, n: ['Snow plough', 'Kar küreme aracı'], job: ['clearing snow', 'kar temizliyor'], c: '#ef7a10' },
  karm: { ch: 0, r: 2.6, off: 0.3, v: 7, n: ['Small snow plough', 'Küçük kar küreme aracı'], job: ['clearing side streets', 'ara sokakları açıyor'], c: '#ef7a10' },
  grey: { ch: 0, r: 3.2, off: 0.6, v: 6.5, n: ['Motor grader', 'Greyder'], job: ['scraping packed snow and ice', 'sıkışmış karı ve buzu kazıyor'], c: '#e8b51c' },
  tuz: { ch: 2, r: 4.4, off: 0, v: 10, n: ['Salt spreader', 'Tuzlama aracı'], job: ['spreading salt', 'tuz atıyor'], c: '#ef7a10' },
  supur: { ch: 1, r: 3.4, off: 1.7, v: 3.6, n: ['Street sweeper', 'Süpürge aracı'], job: ['sweeping the street', 'sokağı süpürüyor'], c: '#2f8f5a' },
  yika: { ch: 3, r: 3.6, off: 0.4, v: 6, n: ['Street washer', 'Yol yıkama aracı'], job: ['washing the road', 'yolu yıkıyor'], c: '#2b7fb8' },
  cop: { ch: -1, v: 7, n: ['Refuse lorry', 'Çöp kamyonu'], job: ['collecting rubbish', 'çöp topluyor'], c: '#3f8f4a' },
  yol: { ch: -1, v: 9, n: ['Road maintenance', 'Yol bakım aracı'], job: ['checking the road surface', 'yol yüzeyini denetliyor'], c: '#f08a12' },
  bahce: { ch: -1, v: 8, n: ['Tree and park care', 'Ağaç ve park bakım aracı'], job: ['caring for the trees', 'ağaçların bakımını yapıyor'], c: '#3f8f4a' },
};
// What pushes snow aside. The grader does it with the blade between its axles, the lorries with a board in front.
const PLOUGH = new Set(['kar', 'karm', 'grey']);
const MAIN = new Set(['highway', 'avenue', 'coast']), SALT = [0.92, 0.93, 0.95], SNOWY = [0.82, 0.85, 0.9], WATER = [0.7, 0.8, 0.88], DUST = [0.62, 0.56, 0.46];
export const isMain = (e) => MAIN.has(e.type) || (e.type === 'rural' && !!MAP.cur?.road);

// Where the extra pieces sit on each real model: blade in front, size of the blade, heap of salt [height, z, size], spreader, brushes, height and place of the lamps.
const FIT = { kar: { b: 0.95, w: [1, 1, 1], h: [2.1, 1.1, [1.9, 0.55, 4.0]], s: 3.3, t: 2.62, l: -2.5 }, karm: { b: 0.8, w: [0.8, 0.85, 0.9], h: [1.35, 1.0, [1.7, 0.45, 2.6]], s: 2.62, t: 2.45, l: -1.7 }, grey: { t: 3.42, l: 1.0 }, tuz: { h: [2.5, 1.0, [2.1, 0.6, 5.2]], s: 4.0, t: 2.75, l: -3.2 }, yol: { t: 2.45, l: -1.7 }, supur: { x: 0.75, z: -2.35, t: 2.75, l: -1.6 }, cop: { t: 2.6, l: -2.9 }, cop2: { t: 2.6, l: -3.2 }, yika: { t: 3.1, l: -3.0 }, bahce: { t: 2.0, l: -1.0 } }, d0 = {};
export class Belediye {
  constructor(game) { this.g = game; this.t = 0; this.jobs = []; this.want = {}; this.saved = null; this.n = 0; this.m = new THREE.Matrix4(); this.m2 = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.closedT = -99; this.fxT = 0; this.tools(); this.map = MAP.id; }
  get W() { return this.g.weather; }
  get S() { return this.g.weather.ground.S; }
  get duty() { return this.g.traffic.cars.filter((c) => c.duty); }
  get depot() { const l = this.g.world.net.lots.find((q) => q.kind === 'belediye'); return l || null; }
  // Blade and brushes are pieces of their own, so that they can move.
  tools() {
    // The blade: a curved board of sheet steel with ribs, cutting edge, rubber lip, springs, a push frame with two rams, warning stripes and marker poles.
    const O = srgb('#ee6d0c'), O2 = srgb('#c9560a'), D = srgb('#191a1c'), S = srgb('#8d9296'), Y = srgb('#e9e7df'), R0 = srgb('#cf2418'), b = new GeoBuilder(), n = 10, P = (k) => { const a = -0.5 + (k / n) * 1.75; return [0.6 - Math.cos(a) * 0.0 + Math.sin(a) * 0.6, 0.62 - Math.cos(a) * 0.62]; };
    for (let i = 0; i < n; i++) { const [y0, z0] = P(i), [y1, z1] = P(i + 1), w = 1.5; b.quad([w, y0, z0], [-w, y0, z0], [-w, y1, z1], [w, y1, z1], i < n - 1 ? O : O2); b.quad([-w, y0, z0 + 0.035], [w, y0, z0 + 0.035], [w, y1, z1 + 0.035], [-w, y1, z1 + 0.035], O2); for (const x of [-1.49, -1, -0.5, 0, 0.5, 1, 1.49]) b.bar([x, y0, z0 + 0.075], [x, y1, z1 + 0.075], 0.035, 0.09, O2); }
    { const [y0, z0] = P(0), [y1, z1] = P(n); b.box(0, y0 - 0.17, z0 + 0.02, 3.02, 0.2, 0.05, D); for (let x = -1.3; x < 1.4; x += 0.52) b.box(x, y0 - 0.06, z0 - 0.012, 0.09, 0.05, 0.03, S); b.quad([1.5, y1, z1], [-1.5, y1, z1], [-1.5, y1 + 0.16, z1 - 0.2], [1.5, y1 + 0.16, z1 - 0.2], D); b.quad([-1.5, y1, z1 + 0.01], [1.5, y1, z1 + 0.01], [1.5, y1 + 0.16, z1 - 0.19], [-1.5, y1 + 0.16, z1 - 0.19], D);
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const x = s * (1.44 - k * 0.075); b.box(x, 0.62 + 0.0, P(6)[1] - 0.012, 0.075, 0.3, 0.02, k % 2 ? R0 : Y, 0.25); } for (const s of [-1, 1]) { b.cyl(s * 1.47, y1 + 0.05, z1 + 0.05, 0.022, 0.022, 0.75, R0, 0.3, 8); b.box(s * 1.47, y1 + 0.55, z1 + 0.05, 0.06, 0.12, 0.06, Y, 0.3); }
      b.box(0, 0.3, 0.5, 2.0, 0.13, 0.13, D); for (const s of [-1, 1]) { b.bar([s * 0.8, 0.36, 0.5], [s * 0.26, 0.46, 1.5], 0.12, 0.13, D); b.bar([s * 0.95, 0.42, 0.28], [s * 0.4, 0.5, 1.16], 0.07, 0.07, S); b.cyl(s * 0.62, 0.42, 0.42, 0.05, 0.05, 0.42, S, 0, 10); } b.bar([0, 0.42, 0.62], [0, 0.98, 1.5], 0.1, 0.1, S); b.box(0, 0.3, 1.5, 0.78, 0.78, 0.12, D); }
    // Salt heaped up in the body of the lorry, and the spreader that hangs behind it.
    const h = new GeoBuilder(), N1 = 10, hy = (u, v) => (1 - (2 * u - 1) ** 4) * (1 - (2 * v - 1) ** 6) * (0.62 + 0.38 * Math.sin(u * 7 + v * 11) * Math.cos(v * 9)), Q = (i, j) => [i / N1 - 0.5, hy(i / N1, j / N1), j / N1 - 0.5]; for (let i = 0; i < N1; i++) for (let j = 0; j < N1; j++) h.quad(Q(i, j), Q(i, j + 1), Q(i + 1, j + 1), Q(i + 1, j), srgb((i * 7 + j * 3) % 4 ? '#dcdad5' : '#cfccc4'));
    const sp = new GeoBuilder(); sp.box(0, 0.35, 0, 0.62, 0.5, 0.5, O); sp.box(0, 0.12, 0.02, 0.4, 0.25, 0.36, D); sp.cyl(0, 0.02, 0.05, 0.34, 0.34, 0.04, S, 0, 18); for (let k = 0; k < 6; k++) { const a = k * 1.047; sp.bar([Math.cos(a) * 0.08, 0.08, 0.05 + Math.sin(a) * 0.08], [Math.cos(a) * 0.32, 0.08, 0.05 + Math.sin(a) * 0.32], 0.02, 0.05, S); }
    // Arrow board of the maintenance crew.
    const ab = new GeoBuilder(); ab.box(0, 0, 0, 1.5, 1.35, 0.07, D); ab.box(0, -0.75, 0, 0.09, 0.8, 0.09, S); for (let k = 0; k < 7; k++) { const x = -0.54 + k * 0.18; ab.box(x, 0.62 + (k > 3 ? (6 - k) * 0.1 : 0) - 0.04, 0.045, 0.1, 0.1, 0.03, srgb('#ffb02e'), -2.2); if (k > 3) ab.box(x, 0.62 - (6 - k) * 0.1 - 0.04, 0.045, 0.1, 0.1, 0.03, srgb('#ffb02e'), -2.2); }
    const r = new GeoBuilder(); for (let k = 0; k < 26; k++) { const a = (k / 26) * 6.2832, c = Math.cos(a), s = Math.sin(a); r.bar([c * 0.12, 0.22, s * 0.12], [c * 0.47, 0.02, s * 0.47], 0.045, 0.045, k % 2 ? srgb('#2f6f9f') : D); } r.cyl(0, 0.2, 0, 0.16, 0.13, 0.12, srgb('#8a8f93'), 0, 12);
    const inst = (geo, c) => { const m = new THREE.InstancedMesh(geo, M.prop, c); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.g.scene.add(m); return m; }; this.blade = inst(b.build(), 8); this.brush = inst(r.build(), 8); this.heap = inst(h.build(), 10); this.gear = inst(sp.build(), 10); this.sign = inst(ab.build(), 4); this.sets = [this.blade, this.brush, this.heap, this.gear, this.sign];
  }
  /* ---------- planning ---------- */
  plan() {
    const w = this.W, S = this.S, q = w.q0, h = w.hour, road = !!MAP.cur?.road, W = {}; if (!q) return; const lv = w.level; const max = { low: 2, medium: 4, high: 5, ultra: 6 }[this.g.quality] || 3;
    if (S.s > 1.2) W.karm = lv >= 4 && max > 3 ? 2 : 1; if (S.m > 0.35 || S.s > 1.3 || (q.snow > 0.9 && S.g > 0.6)) W.kar = lv >= 4 || q.s === 'blizzard' ? 2 + (max > 3 ? 1 : 0) : 1; if (max > 2 && (lv >= 3 || S.m > 1.2 || (road && S.s > 6))) { W.grey = 1; if (W.kar > 1) W.kar = max > 4 ? 2 : 1; if (W.karm) W.karm = 1; } if (q.T < 1.6 && (S.i > 0.08 || q.snow > 0 || S.m > 0.1 || q.s === 'frost')) W.tuz = max > 3 && S.i > 0.3 ? 2 : 1;
    if (!road && !W.kar && S.g < 0.3) { if ((h > 5 && h < 12) || (S.l > 0.25 && h < 19 && h > 5)) W.supur = S.l > 0.4 && max > 2 ? 2 : 1; if (q.T > 7 && !q.wet && (h > 21.5 || h < 6 || (q.T > 24 && h > 13 && h < 17))) W.yika = 1; } if (!road && ((h > 6 && h < 9) || h > 19.5 || h < 1.5)) W.cop = 1;
    if (h > 8 && h < 18 && w.day % 3 !== 2) W.yol = 1; if (!road && h > 7 && h < 17 && S.g < 0.5 && !q.wet && w.day % 2 === 0) W.bahce = 1;
    let n = 0; for (const k of road ? ['kar', 'grey', 'tuz', 'karm', 'yol'] : ['kar', 'karm', 'grey', 'tuz', 'supur', 'cop', 'yika', 'yol', 'bahce']) if (W[k]) { W[k] = Math.min(W[k], max - n); n += W[k]; if (!W[k]) delete W[k]; } this.want = W;
  }
  // Out of the yard of the depot when there is one, otherwise from a road the player cannot see.
  send(k, at = null) {
    const g = this.g, T = g.traffic, N = T.net, me = g.focus, l = at ? null : this.depot; let e, s, dir = 1, from = null;
    if (at) { const n = N.nearest(at.x, at.z, 120); if (!n) return false; e = n.e; s = clamp(n.s, e.trimA + 8, e.len - e.trimB - 8); dir = n.side >= 0 ? 1 : -1; }
    else if (l && !l.e.dead && !(this.kSent > 1 && Math.hypot(l.x - me.x, l.z - me.z) > 260)) { if (T.cars.some((c) => c.duty && c.duty.k === k && Math.hypot(c.x - l.x, c.z - l.z) < 150)) return false; e = l.e; s = clamp(l.s, e.trimA + 12, e.len - e.trimB - 24); dir = l.sd; from = [l.x + l.tx * (T.id % 2 ? 9 : -9) + l.nx * 3, l.y + 0.03, l.z + l.tz * (T.id % 2 ? 9 : -9) + l.nz * 3]; if (T.cars.some((c) => Math.hypot(c.x - from[0], c.z - from[2]) < 13)) return false; }
    else { const E = N.edges.filter((q) => !q.dead && !q.snowed && q.len > 60 && (k === 'supur' ? q.type !== 'highway' : true)); for (let i = 0; i < 12 && !e; i++) { const q = E[Math.floor(Math.random() * E.length)], o = N.at(q, q.len / 2, 0, {}); if (Math.hypot(o.x - me.x, o.z - me.z) > 190) { e = q; s = q.len / 2; dir = i % 2 ? 1 : -1; } } if (!e) return false; }
    const kind = k === 'cop' && T.id % 2 ? 'cop2' : k, lane = e.spec.lanes - 1, o = N.at(e, s, dir * laneOffset(e.spec, lane), {}); if (!from && T.cars.some((c) => Math.abs(c.x - o.x) < 14 && Math.abs(c.z - o.z) < 14)) return false; const t = T.type(kind), col = { karm: '#ef7a10', cop: '#3f8f4a', yol: '#f08a12', grey: '#e8b51c', kar: '#ef7a10', tuz: '#ef7a10', supur: '#f3f3ee', yika: '#2b7fb8', bahce: '#3f8f4a' }[k], yaw = Math.atan2(-o.tx * dir, -o.tz * dir);
    const c = { id: ++T.id, kind, duty: { k, t: 0, up: 1, m: at?.m || '', n: at?.n || 0 }, col: new THREE.Color(col), state: 'lane', e, dir, lane, s, off: laneOffset(e.spec, lane), v: 3, mood: 1, vcap: CREW[k].v, x: o.x, y: o.y, z: o.z, yaw, pitch: 0, roll: 0, spin: 0, steer: 0, wait: 0, br: 0, L: [0, 0, 0, 0], acc: 1.2, stuck: 0, len: t.len, wid: t.wid };
    if (from) { c.state = 'return'; c.rt = 0; c.rk = 0.45; [c.sx, c.sy, c.sz] = from; c.x = from[0]; c.y = from[1]; c.z = from[2]; c.syaw = c.yaw = Math.atan2(l.nx, l.nz); } T.plan(c); T.cars.push(c); return true;
  }
  // How much a road still needs this vehicle: read from the grid in the middle of the road and near both ends.
  need(k, e) {
    const G0 = this.W.ground.grid, C = CREW[k], S = this.S, o = {}; if (e.dead || e.snowed) return 0; if (C.ch < 0) return 0.5; let a = 0; for (const t of [0.2, 0.5, 0.8]) { const p = this.g.world.net.at(e, e.len * t, 0, o); a += p.flag === 2 ? 1 : G0.at(p.x, p.z, C.ch); } const main = isMain(e), left = 1 - a / 3;
    if (k === 'karm') return left * (main ? 0.12 : 0.3 + 1.6 * cover(S.s)); if (k === 'kar') return left * (main ? 0.35 + 2.4 * cover(S.m) : 0.12 + 0.9 * cover(S.s) * (S.m > 1.4 ? 0.25 : 1)); if (k === 'grey') return left * (e.type === 'highway' || e.type === 'rural' ? 0.5 + 2.2 * cover(S.s) : main ? 0.4 + 1.6 * cover(S.m) : 0.1); if (k === 'tuz') return left * (main ? 1.6 : 0.6); if (k === 'supur') return e.type === 'highway' || e.type === 'rural' ? 0.03 : left * (e.spec.walk ? 1.2 : 0.4); return left * (e.type === 'rural' ? 0.2 : 1);
  }
  // Called while a service vehicle chooses its next road.
  weigh(c, e, from) { let w = this.need(c.duty.k, e) + 0.02; const n = from === e.a ? e.b : e.a; if (n?.edges) { let b = 0; for (const q of n.edges) if (q.e !== e) b = Math.max(b, this.need(c.duty.k, q.e)); w += b * 0.35; } return w * w * 6; }
  update(dt) {
    const g = this.g, T = g.traffic; if (this.map !== MAP.id) { this.map = MAP.id; this.t = 0; this.saved = null; this.snowed = null; }
    if ((this.t -= dt) <= 0) {
      this.t = 1.1; this.plan(); if (this.saved) { for (const j of this.saved) if (CREW[j.k] && this.want[j.k]) this.send(j.k, j); this.saved = null; } const D = this.duty, have = {}; for (const c of D) have[c.duty.k] = (have[c.duty.k] || 0) + 1; for (const k in this.want) if ((have[k] || 0) < this.want[k]) { this.kSent = (have[k] || 0) + 1; if (this.send(k)) break; }
      for (const c of D) if ((have[c.duty.k] || 0) > (this.want[c.duty.k] || 0) && c.state === 'lane' && T.unseen(c, Math.hypot(c.x - g.focus.x, c.z - g.focus.z))) { c.dead = true; have[c.duty.k]--; }
      this.close(); const kn = D.filter((c) => PLOUGH.has(c.duty.k) && c.state === 'lane').length; this.W.help = 0.62 + 0.2 * kn;
    }
    this.fxT -= dt; const em = this.fxT <= 0, cam = g.camera.position; if (em) this.fxT = 0.05;
    for (const c of this.duty) this.work(c, dt, em && Math.abs(c.x - cam.x) < 75 && Math.abs(c.z - cam.z) < 75);
  }
  work(c, dt, near) {
    const d = c.duty, K = CREW[d.k], w = this.W, grid = w.ground.grid, on = c.state === 'lane' && !!this.want[d.k]; d.on = on; d.up = damp(d.up, on && c.v > 0.4 ? 0 : 1, 3, dt); d.spin = (d.spin || 0) + dt * (on ? 7 : 0); if (!on) return;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = -fz, rz = fx; if (K.ch >= 0 && c.v > 0.3) { d.t -= c.v * dt; if (d.t <= 0) { d.t = 2.4; const a = d.k === 'grey' ? 1 : PLOUGH.has(d.k) ? c.len / 2 + 0.4 : d.k === 'yika' ? c.len / 2 : -c.len / 2; grid.mark(c.x + fx * a + rx * K.off, c.z + fz * a + rz * K.off, K.r, K.ch); d.n += 2.4; if (PLOUGH.has(d.k)) this.S.p = Math.min(1.2, this.S.p + 0.00025); if (d.k === 'supur') this.S.l = Math.max(0, this.S.l - 0.00006); } }
    if (!near || c.v < 0.5) return; const F = this.g.fx, y = c.y, R = () => Math.random() - 0.5, P = (a, s, h) => [c.x + fx * a + rx * s, y + h, c.z + fz * a + rz * s]; const vx = fx * c.v, vz = fz * c.v;
    if (PLOUGH.has(d.k) && cover(isMain(c.e) ? this.S.m : this.S.s) > 0.06) for (let i = 0; i < 2; i++) { const gr = d.k === 'grey', p = P(gr ? 0.5 : c.len / 2 + 1.1, (gr ? 1.9 : 1.2) + Math.random() * 0.5, 0.35 + Math.random() * 0.4); F.emit(...p, vx * 0.5 + rx * (2.2 + Math.random() * 2), 1 + Math.random() * 1.3, vz * 0.5 + rz * (2.2 + Math.random() * 2), 0.3, 1.1, 0.75, SNOWY, 0.55, 0, y); }
    if (d.k === 'tuz') for (let i = 0; i < 2; i++) { const p = P(-c.len / 2 - 0.2, R() * 0.5, 0.45); F.emit(...p, vx * 0.3 - fx * 1.5 + rx * R() * 8, 0.3, vz * 0.3 - fz * 1.5 + rz * R() * 8, 0.09, 0.1, 0.5, SALT, 0.5, 0, y); }
    if (d.k === 'yika') for (const s of [-0.8, 0, 0.8]) { const p = P(c.len / 2 + 0.25, s, 0.3); F.emit(...p, vx + fx * 3 + rx * (s * 2 + R()), 0.1, vz + fz * 3 + rz * (s * 2 + R()), 0.14, 0.9, 0.4, WATER, 0.24, 0, y); }
    if (d.k === 'supur' && this.S.l > 0.05 && Math.random() < 0.4) { const p = P(c.len / 2 - 0.3, 1.1, 0.12); F.emit(...p, vx * 0.4 + rx * R(), 0.3, vz * 0.4 + rz * R(), 0.2, 0.7, 0.7, DUST, 0.12, 0, y); }
  }
  /* ---------- drawing ---------- */
  begin() { for (const m of this.sets) m.k = 0; }
  put(m, base, x, y, z, turn = 0, sc = null) { if (m.k >= m.instanceMatrix.count) return; this.m.makeRotationY(turn); if (sc) this.m.scale(this.v.set(sc[0], sc[1], sc[2])); this.m.setPosition(x, y, z); this.m.premultiply(base); m.setMatrixAt(m.k++, this.m); }
  // Blade, brushes, load and the amber lamps of one vehicle; called by the traffic with the matrix it has just drawn.
  draw(c, m, t) {
    const d = c.duty || (d0[c.kind] ||= { k: c.kind, up: 1, spin: 0 }), g = this.g, F = FIT[c.kind], up = d.up; if ((d.k === 'kar' || d.k === 'karm') && c.duty) this.put(this.blade, m, 0, 0.14 + up * 0.36 + (d.on ? Math.sin(g.time * 31 + c.id) * 0.004 * Math.min(8, c.v) * 0.3 : 0), -(t.len / 2 + (t.real ? F.b : 1.3)), -0.4 * (1 - up * 0.35), F.w);
    if (t.real && F?.h) this.put(this.heap, m, 0, F.h[0], F.h[1], 0, F.h[2]); if (t.real && F?.s) this.put(this.gear, m, 0, 0.42, F.s, 0); if (t.real && d.k === 'yol') this.put(this.sign, m, 0, 1.95, 1.2, 0);
    if (d.k === 'supur' && !t.real) for (const s of [1, -1]) this.put(this.brush, m, s * 0.66, 0.02 + up * 0.16, -(t.len / 2 - 0.12), s * d.spin); else if (d.k === 'supur') for (const s of [1, -1]) this.put(this.brush, m, s * F.x, 0.0 + up * 0.14, F.z, s * d.spin);
    if (!c.duty) return; const on = (g.time * 1.6 + c.id * 0.37) % 1 < 0.42; if (on) { const p = this.v.set(0.42 * (((g.time * 1.6) | 0) % 2 ? 1 : -1), t.real ? F?.t ?? t.h : t.h - 0.2, t.real ? F?.l ?? -(t.len / 2 - 1.1) : -(t.len / 2 - 1.3)).applyMatrix4(m), k = 0.35 + 0.65 * G.uNight.value; g.carGlow.add(p.x, p.y + 0.06, p.z, 1.3, 1.6 * k, 0.62 * k, 0.06 * k); }
  }
  end() { for (const m of this.sets) { m.count = m.k; if (m.k) m.instanceMatrix.needsUpdate = true; } }
  // Everything the crews have to be given room for: seen from another driver.
  behind(c) { for (const o of this.g.traffic.cars) if (o.duty && o !== c && o.e === c.e && o.dir === c.dir && !o.path && o.v > c.v - 1) { const d = (c.s - o.s) * c.dir; if (d > 0 && d < 34) return true; } return false; }
  /* ---------- closed roads ---------- */
  // Small steep roads close first; they open again when the snow is gone. Drivers and the navigation keep away from them.
  close() {
    const N = this.g.world.net, w = this.W, S = this.S, on = S.s > 12, off = S.s < 6; if (MAP.cur?.road) return; if (on && !this.snowed) {
      const steep = N.edges.filter((e) => (e.type === 'rural' || e.type === 'street') && !e.dead && e.len > 70 && e.a.edges.length > 1 && e.b.edges.length > 1).map((e) => [Math.abs(e.b.y - e.a.y) / e.len + (e.type === 'rural' ? 0.03 : 0), e]).sort((a, b) => b[0] - a[0]).slice(0, S.s > 22 ? 3 : 2).map((q) => q[1]).filter((e) => { const n = N.nearest(this.g.me.x, this.g.me.z, 60); return !n || n.e !== e; });
      this.snowed = steep; const o = {}; for (const e of steep) { e.snowed = true; const P = []; for (const s of [e.trimA + 9, e.len - e.trimB - 9]) for (let k = 0; k < 6; k++) { N.at(e, s, -e.spec.w / 2 + 0.7 + (k * (e.spec.w - 1.4)) / 5, o); P.push([o.x, o.y, o.z]); } this.g.cones.put(`kar${e.id}`, P); } if (steep.length) this.g.ui.notify(L('Roads closed by snow', 'Kar nedeniyle kapanan yollar'), steep.map((e) => this.street(e)).join(', '), 'bel');
    } else if (off && this.snowed) { for (const e of this.snowed) { e.snowed = false; this.g.cones.clear(`kar${e.id}`); } if (this.snowed.length) this.g.ui.notify(L('Roads are open again', 'Yollar yeniden açıldı'), this.snowed.map((e) => this.street(e)).join(', '), 'bel'); this.snowed = null; } void w;
  }
  street(e) { const N = this.g.world.net, p = N.at(e, e.len / 2, 0, {}), n = { e, y: p.y, x: p.x, z: p.z, s: e.len / 2, side: 0, dist: 0 }; return streetName(n, p, this.g); }
  // Roads between towns: the snow of the last five days decides. Worked out at most every three hours of the game.
  passes() {
    const w = this.W, k = Math.floor(w.t / 3) + w.date * 10, m = w.cal.m; if (this.closedT !== k) { this.closedT = k; this.passJob = { i: 0, out: [], t: w.t }; if (m > 3 && m < 10) { this.passJob = null; shut.clear(); return (this.pass = []); } }
    // There are more than a thousand roads: after the first time only a few of them are looked at in each step.
    const J = this.passJob; if (!J) return this.pass || []; const end = this.pass ? Math.min(ROADS.length, J.i + 24) : ROADS.length;
    for (; J.i < end; J.i++) { const r = ROADS[J.i], p = roadSpot(r); if (p.alt < 700) continue; const S = newGround(); for (let t = J.t - 120; t < J.t; t += 4) { const d = w.doy(t), h = ((t % 24) + 24) % 24; age(S, 4, sky(p, t, d, w.salt), h, sunAt(p, d, h)[1], 0.75, leaves(p, d).fallen); } if (S.m > 3.2 || (S.s > 26 && S.i > 0.45)) J.out.push({ r, cm: Math.round(S.s), n: `${r.a.n} – ${r.b.n}` }); else if (S.m > 1.1 || S.i > 0.4) J.out.push({ r, cm: Math.round(S.s), n: `${r.a.n} – ${r.b.n}`, soft: true }); }
    if (J.i < ROADS.length) return this.pass || []; this.passJob = null; shut.clear(); for (const q of J.out) if (!q.soft) shut.add(q.r); return (this.pass = J.out.sort((a, b) => (a.soft ? 1 : 0) - (b.soft ? 1 : 0) || b.cm - a.cm));
  }
  // May this car use a road that is closed because of snow?
  fit() { const ph = this.g.player?.ph; return !!this.g.rec.chain?.on || (!!ph && ph.tt.sn > 0.33 && ph.E.drive === 'awd'); }
  /* ---------- telephone and save file ---------- */
  store() { return this.duty.slice(0, 6).map((c) => ({ k: c.duty.k, x: Math.round(c.x), z: Math.round(c.z), n: Math.round(c.duty.n), m: '' })); }
  load(d) { this.saved = Array.isArray(d.sky?.jobs) ? d.sky.jobs : null; this.snowed = null; for (const e of this.g.world.net.edges) if (e.snowed) { e.snowed = false; this.g.cones.clear(`kar${e.id}`); } }
  page(li, go) {
    const w = this.W, S = this.S, lv = w.level, D = this.duty, q = w.q0 || {}, ice = S.i > 0.35 ? 2 : S.i > 0.08 || (q.T < 0.5 && S.sa < 0.3 && (S.m > 0.1 || S.s > 0.4)) ? 1 : 0, P = this.passes(), cl = this.snowed || [], wk = this.g.events.today.filter((e) => e.k === 'works' && this.g.events.is(e)), LV = [L('No snow', 'Kar yok'), L('Thin snow on roofs and grass', 'Çatılarda ve çimenlerde ince kar'), L('Snow on pavements and parked cars', 'Kaldırımlarda ve park etmiş araçlarda kar'), L('Heaps of snow along the roads', 'Yol kenarlarında kar yığınları'), L('Side streets covered with snow', 'Ara sokaklar karla kaplı'), L('Heavy snow, roads may close', 'Yoğun kar, yollar kapanabilir')];
    return `<p class="val2">${L('Level', 'Seviye')} ${lv} / 5</p><p>${LV[lv]}</p><ul class="plain">${li(L('Main roads', 'Ana yollar'), S.m > 0.15 ? `${S.m.toFixed(1)} cm ${L('snow', 'kar')}` : S.sa > 0.3 && q.T < 2 ? L('Clear and salted', 'Açık ve tuzlanmış') : L('Clear', 'Açık'), '', 'ok')}${li(L('Side streets', 'Ara sokaklar'), S.s > 0.3 ? `${S.s.toFixed(1)} cm ${L('snow', 'kar')}` : L('Clear', 'Açık'), '', 'ok')}${li(L('Ice warning', 'Buzlanma uyarısı'), [L('No ice expected', 'Buzlanma beklenmiyor'), L('Ice is possible on bridges and in the shade', 'Köprülerde ve gölgede buzlanma olabilir'), L('Icy roads. Drive slowly.', 'Yollar buzlu. Yavaş sür.')][ice], '', ice ? '' : 'ok')}</ul>
      <h3>${L('Crews at work', 'Görevdeki ekipler')} <small>${D.length}</small></h3><ul class="plain">${D.map((c) => li(L(...CREW[c.duty.k].n), `${this.street(c.e)} · ${c.duty.on ? L(...CREW[c.duty.k].job) : L('on the way', 'yolda')}`, go(c.x, c.z), 'ok')).join('') || li(L('All vehicles are at the depot', 'Bütün araçlar garajda'), L('They leave when they are needed', 'Gerekince göreve çıkarlar'), '', 'ok')}</ul>
      <h3>${L('Closed roads', 'Kapalı yollar')}</h3><ul class="plain">${cl.map((e) => li(this.street(e), L('Closed because of snow', 'Kar nedeniyle kapalı'))).join('')}${P.slice(0, 12).map((p) => li(p.n, p.soft ? L(`Open, snow ${p.cm} cm. Winter tyres.`, `Açık, kar ${p.cm} cm. Kış lastiği şart.`) : L(`Closed, snow ${p.cm} cm. Only with chains.`, `Kapalı, kar ${p.cm} cm. Yalnız zincirle geçilir.`), '', p.soft ? 'ok' : '')).join('')}${cl.length || P.length ? '' : li(L('All roads are open', 'Bütün yollar açık'), '', '', 'ok')}</ul>
      <h3>${L('Road works', 'Yol bakım çalışmaları')}</h3><ul class="plain">${wk.map((e) => li(L('Road works', 'Yol çalışması'), this.street(this.g.world.net.nearest(e.p.x, e.p.z, 60)?.e || this.g.world.net.edges[0]), go(e.p.x, e.p.z), 'ok')).join('') || li(L('No road works now', 'Şu an yol çalışması yok'), '', '', 'ok')}</ul>${this.depot ? go(this.depot.x, this.depot.z, L('Way to the depot', 'Belediye garajına git')) : ''}`;
  }
}
// The name of the road or quarter at a place.
export function streetName(n, p, g) { if (!n) return ''; if (MAP.cur) return townPlace(n, p, g.tr); return { highway: L('Ring Road', 'Çevre Yolu'), coast: L('Coast Road', 'Sahil Yolu'), avenue: L('Avenue Zero', 'Sıfır Bulvarı'), rural: n.y > 40 ? L('Summit Road', 'Zirve Yolu') : L('Country Road', 'Kır Yolu'), street: Math.abs(n.e.x[0]) < 400 ? L('City Centre', 'Şehir Merkezi') : L('Maple District', 'Akçaağaç Mah.') }[n.e.type]; }
export const roadName = (r) => `${BY.get(r.a.id)?.n || ''} – ${BY.get(r.b.id)?.n || ''}`;

/* ---------- the depot ---------- */
// Yard with a vehicle hall, a salt store, a filling point and a line of waiting vehicles.
export function depot(world, q, l, sign) {
  const Y = l.y + 0.03, C = srgb, back = l.d / 2, P = (a, c, h = 0) => [l.x + l.tx * a + l.nx * c, Y + h, l.z + l.tz * a + l.nz * c], yaw = l.yaw, box = (a, c, h, w, t, d, col, aux = 0, o = {}) => q.box(...P(a, c, h), w, t, d, col, aux, yaw, o), wall = C('#c9c4b6'), roof = C('#5b6468'), door = C('#3d6f8f'), W = l.w - 16, hz = back - 6.5;
  box(-5, hz, 0, W, 5.6, 11, wall); box(-5, hz, 5.6, W + 0.7, 0.5, 11.7, roof, 0, { bottom: true }); const n = Math.max(3, Math.floor(W / 5.4)); for (let k = 0; k < n; k++) { const a = -5 - W / 2 + (k + 0.5) * (W / n); box(a, hz - 5.53, 0, 4, 4.4, 0.08, k === 1 ? C('#14171a') : door); for (let j = 0; j < 4 && k !== 1; j++) box(a, hz - 5.6, 0.75 + j * 0.95, 3.9, 0.05, 0.05, C('#2b5068')); box(a, hz - 5.6, 4.75, 0.8, 0.12, 0.25, C('#fff1cc'), 2.4); }
  box(-5, hz - 5.62, 4.95, W * 0.62, 0.0, 0.0, wall); world.phys.box(...P(-5, hz, 2.8), W, 5.6, 11, yaw); // Salt store: three walls, a roof and a white heap.
  const sx = l.w / 2 - 5.6, sz = back - 5.5; box(sx, sz + 4.6, 0, 9, 3.4, 0.4, C('#8d8a82')); for (const s of [-1, 1]) box(sx + s * 4.4, sz + 0.4, 0, 0.4, 3.4, 8.6, C('#8d8a82')); box(sx, sz + 0.2, 4.4, 9.8, 0.22, 10, roof, 0, { bottom: true }); for (const s of [-1, 1]) box(sx + s * 4.4, sz - 4, 0, 0.3, 4.4, 0.3, C('#6b7276')); { const c = P(sx, sz + 1.2); q.cyl(c[0], c[1], c[2], 3.7, 0.3, 2.5, C('#e9e7e2'), 0, 18); } world.phys.box(...P(sx, sz + 0.6, 1.4), 9, 2.8, 8.4, yaw);
  box(l.w / 2 - 3, -back + 9, 0, 1.1, 1.7, 0.7, C('#2b7fb8')); box(l.w / 2 - 3, -back + 9, 0.95, 0.8, 0.4, 0.74, C('#e9f1f4'), 1.2); for (const s of [-1, 1]) box(s * (l.w / 2 - 0.3), 1, 0, 0.12, 1.7, l.d - 6, C('#7d858a')); { const a = P(-5, hz - 5.66, 4.78); sign?.(a[0], a[1], a[2], yaw + Math.PI, Math.min(W * 0.62, 11), 0.86); }
  world.depotStand = []; const kinds = ['cop', 'bahce', 'cop2', 'tuz', 'yika']; for (let k = 0; k < 3; k++) { const p = P(-l.w / 2 + 5 + k * 4.4, -back + 8.5); world.depotStand.push({ kind: kinds[(k + l.e.id) % 5], x: p[0], y: p[1], z: p[2], yaw: yaw + (k % 2 ? 0 : Math.PI) }); }
  world.lamps.push([...P(-l.w / 4, -3), 1.2, 1], [...P(l.w / 4, -3), 1.2, 1]); }
