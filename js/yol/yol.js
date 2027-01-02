// What happens on the roads now and then: road works, accidents, traffic jams and emergency runs. This file decides what, when and where, and tells the traffic how to drive there.
// A place on a road is always an edge of the network, a direction of travel and a distance along it; what stands there is built in sahne.js, the emergency vehicles drive in acil.js.
import { MAP } from '../tr/active.js';
import { L } from '../config.js';
import { laneOffset } from '../roads.js';
import { clamp } from '../util.js';
import { Scenes } from './sahne.js';
import { Rescue } from './acil.js';
import { Passing } from './solla.js';

export const KIND = { works: { n: ['Road works', 'Yol çalışması'], ch: '▲', c: '#e8a51c' }, crash: { n: ['Accident', 'Trafik kazası'], ch: '✕', c: '#c8202a' }, jam: { n: ['Traffic jam', 'Yoğun trafik'], ch: '≡', c: '#d9731c' } };
const NEED = { works: 58, crash: 54, jam: 130 }, EVERY = { off: 1e9, low: 210, normal: 110, high: 50 };
const at = (N, e, s, dir, r, o = {}) => { N.at(e, s, dir * r, o); o.yaw = Math.atan2(-o.tx * dir, -o.tz * dir); return o; };

export class Roads {
  constructor(g) { this.g = g; this.list = []; this.more = 0; this.n = 0; this.t = 45 + Math.random() * 40; this.scenes = new Scenes(this); this.rescue = new Rescue(this); this.passing = new Passing(this); this.map = MAP.id; this.last = ''; }
  get N() { return this.g.world.net; }
  get mode() { return this.g.settings.roadEv || 'normal'; }
  // Distance that is still to go until `s` for a car that drives in direction `dir`.
  static to(s, c) { return (s - c.s) * c.dir; }

  /* ---------- where ---------- */
  // The road goes on over a junction: along the route that is set, or else as straight as possible.
  onward(e, dir, back = false) {
    const n = dir > 0 === !back ? e.b : e.a; if (!n.ends) return null; const A = n.ends.find((x) => x.q.e === e && x.q.end === (dir > 0 === !back ? 1 : 0)); if (!A) return null; let b = null, bv = -0.3; const R = back ? [] : this.g.nav.route || [];
    for (const B of n.ends) { if (B === A || B.q.e.dead || B.q.e.snowed) continue; let v = -(A.dx * B.dx + A.dz * B.dz); if (R.length > 2) { const x = B.x + B.dx * 34, z = B.z + B.dz * 34; for (let i = 0; i < Math.min(R.length, 90); i++) if ((R[i][0] - x) ** 2 + (R[i][2] - z) ** 2 < 190) { v += 3; break; } } if (v > bv) { bv = v; b = B; } }
    if (!b) return null; const d = b.q.end ? -1 : 1; return { e: b.q.e, dir: back ? -d : d, straight: bv > 0.5 };
  }
  // The car of the player on the network, or null when he is off the road.
  me() { const g = this.g, p = g.player.pos, n = this.N.nearest(p.x, p.z, 30); if (!n || n.dist > 13 || Math.abs(n.y - p.y) > 4) return null; const o = this.N.at(n.e, n.s, 0, (this.mo ||= {})), f = g.player.fwd; return { e: n.e, s: n.s, side: n.side, dir: f.x * o.tx + f.z * o.tz >= 0 ? 1 : -1 }; }
  free(e, dir, s, need) {
    const a = Math.min(s, s + dir * need) - 24, b = Math.max(s, s + dir * need) + 16; if (e.dead || e.snowed || a < e.trimA + 4 || b > e.len - e.trimB - 4) return false; const long = need > 70; /* a queue may stand in a bend, a closed lane may not */ if (!long) for (let k = Math.floor(a / e.ds); k <= Math.ceil(b / e.ds); k++) if (e.flag[clamp(k, 0, e.n - 1)]) return false; const i = clamp(Math.round(a / e.ds), 0, e.n - 1), j = clamp(Math.round(b / e.ds), 0, e.n - 1); if (!long && e.tx[i] * e.tx[j] + e.tz[i] * e.tz[j] < 0.955) return false;
    for (const q of this.list) if (q.e === e) return false; const o = at(this.N, e, s, dir, 0, {}); return !this.g.world.raceway?.inside?.(o.x, o.z);
  }
  // The first good place on the way the player is driving, between `min` and `max` metres ahead.
  ahead(min, max, need, ok = () => true) {
    const m = this.me(); if (!m) return null; let { e, s, dir } = m, run = 0; const way = [{ e, dir }]; for (let k = 0; k < 9 && run < max; k++) { const left = dir > 0 ? e.len - e.trimB - s : s - e.trimA; if (ok(e)) for (let d = Math.max(min - run, 20); run + d < max && d + need < left; d += 10) if (this.free(e, dir, s + dir * d, need)) return { e, dir, s: s + dir * d, d: run + d, way }; run += Math.max(0, left) + e.trimA; const n = this.onward(e, dir); if (!n) return null; ({ e, dir } = n); if (way.some((q) => q.e === e)) return null; way.push({ e, dir }); s = dir > 0 ? e.trimA : e.len - e.trimB; } return null;
  }
  // The shortest way for a vehicle from one place to another, as a list of roads. Turning round on the road is not allowed.
  path(e0, d0, e1, d1, max = 4000) {
    const K = (e, d) => e.id * 2 + (d > 0 ? 1 : 0), D = new Map([[K(e0, d0), 0]]), from = new Map(), Q = [[0, e0, d0]], goal = K(e1, d1); while (Q.length) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i; const [d, e, dir] = Q.splice(b, 1)[0], k = K(e, dir); if (k === goal && d > 0 || (k === goal && e0 === e1)) { const r = []; for (let q = k; q !== undefined; q = from.get(q)?.[0]) r.unshift(from.get(q)?.[1] || { e: e0, dir: d0 }); return r; } if (d > (D.get(k) ?? 1e9) || d > max) continue; const n = dir > 0 ? e.b : e.a; if (!n.ends) continue;
      for (const B of n.ends) { const q = B.q.e; if (q.dead || q.snowed || q === e) continue; const nd = B.q.end ? -1 : 1, c = d + q.len, kk = K(q, nd); if (c < (D.get(kk) ?? 1e9)) { D.set(kk, c); from.set(kk, [k, { e: q, dir: nd }]); Q.push([c, q, nd]); } } } return null;
  }

  /* ---------- opening and closing ---------- */
  open(k, a, o = {}) {
    const e = a.e, sp = e.spec, need = o.need || NEED[k], ev = { id: o.id || `yol${++this.n}`, k, e, dir: a.dir, lane: sp.lanes - 1, s0: a.s, s1: a.s + a.dir * need, need, way: a.way || null, alt: k !== 'jam' && sp.lanes < 2, green: 1, pt: 12, turn: 1, shut: k !== 'jam', t: 0, near: 1e9, daily: !!o.daily, told: false, seed: o.seed ?? Math.floor(Math.random() * 1e6), cars: o.cars };
    const c = at(this.N, e, a.s + a.dir * need * 0.5, a.dir, laneOffset(sp, ev.lane)); ev.x = c.x; ev.y = c.y; ev.z = c.z; ev.yaw = c.yaw; this.list.push(ev); e.jam = true; if (k !== 'jam') this.scenes.build(ev); this.fill(ev); return ev;
  }
  close(ev) { const i = this.list.indexOf(ev); if (i < 0) return; this.list.splice(i, 1); ev.e.jam = this.list.some((q) => q.e === ev.e); ev.gone = true; this.scenes.clear(ev); this.rescue.forget(ev); this.scenes.dirty = true; }
  clear() { for (const ev of [...this.list]) this.close(ev); this.rescue.clear(); this.more = 0; }
  // A place along the scene: `f` metres on from its beginning, `r` metres right of the middle of the road.
  spot(ev, f, r, o = {}) { return at(this.N, ev.e, clamp(ev.s0 + ev.dir * f, 0, ev.e.len), ev.dir, r, o); }
  // The queue that has already formed when the player gets there.
  fill(ev) {
    const T = this.g.traffic, q = this.g.q.traffic, n = Math.round(ev.k === 'jam' ? clamp(q * 0.95, 7, 20) : clamp(q * 0.3, 2, 7)), sp = ev.e.spec, f0 = ev.k === 'jam' ? 6 : -22; ev.more = n; let k = 0; if (this.g.admin?.c.notraf || T.density === 'off') { ev.more = 0; return; }
    for (let i = 0; i < 24 && k < n; i++) { const lane = sp.lanes > 1 ? i % sp.lanes : 0, row = Math.floor(i / sp.lanes), f = ev.k === 'jam' ? f0 + row * 9.5 + (lane ? 3 : 0) : f0 - row * 9 - (lane ? 2 : 0), s = ev.s0 + ev.dir * f; if (T.place(ev.e, ev.dir, lane, s, ev.k === 'jam' ? 1.5 : 0)) k++; }
  }

  // A queue stays long until the player is in it; when he has crept along for a while it dissolves.
  queue(ev, dt) {
    const m = this.mine, x = m && m.e === ev.e && m.dir === ev.dir ? (m.s - ev.s0) * ev.dir : -99; if (x > -12 && x < ev.need) { ev.in = (ev.in || 0) + dt; if (ev.in > 20) ev.op = Math.min(12, (ev.in - 20) * 0.55); } if (ev.in || (ev.qt = (ev.qt || 0) - dt) > 0) return; ev.qt = 1.2;
    const T = this.g.traffic; let n = 0; for (const c of T.cars) if (c.state === 'lane' && c.e === ev.e && c.dir === ev.dir) { const f = (c.s - ev.s0) * ev.dir; if (f > -40 && f < ev.need) n++; } if (n < ev.more * 0.9) T.place(ev.e, ev.dir, Math.floor(Math.random() * ev.e.spec.lanes), ev.s0 + ev.dir * (Math.random() * 50 - 30), 2);
  }

  /* ---------- rules for the traffic ---------- */
  shut(e, dir, lane, s, d) { for (const z of this.list) if (z.shut && z.e === e && z.dir === dir && z.lane === lane && (z.s1 - s) * dir > 0 && (z.s0 - s) * dir < d) return true; return false; }
  blocks(e, s, lane, dir) { for (const z of this.list) if (z.shut && z.e === e && Math.min(z.s0, z.s1) - 26 < s && Math.max(z.s0, z.s1) + 20 > s && (z.alt || (z.dir === dir && z.lane === lane))) return true; return false; }
  // Called by every car on its way. `q` holds its wished speed, the place where it has to stop and the gap in front; `c.sh` is how far it keeps to the right of the middle of its lane.
  rule(T, c, q, dt) {
    const sp = c.e.spec, S = c.sos; c.sh = 0; for (const z of this.list) {
      if (z.e !== c.e) continue; const same = z.dir === c.dir, a = same ? z.s0 : z.s1, b = same ? z.s1 : z.s0, d = (a - c.s) * c.dir - q.hl, out = (c.s - b) * c.dir - q.hl; if (out > 0 || d > 170) continue;
      if (z.k === 'jam') { if (same && !S && d < 20) q.v0 = Math.min(q.v0, 0.8 + 3.2 * Math.max(0, Math.sin(z.t * 0.55 + c.s * c.dir * 0.055)) ** 1.5 + (z.op || 0)); continue; }
      if (!S && d < 85 && (same || z.k === 'crash' || z.alt)) q.v0 = Math.min(q.v0, z.alt ? 7.5 : 9.5); if (S?.ev === z && !S.out) continue;
      if (!z.alt) { if (!same || c.lane !== z.lane) continue; if (S) { if (d < 30) c.sh = laneOffset(sp, 0) - laneOffset(sp, c.lane); continue; } if (d < -2) continue; /* the lane ends: into the other one, like a zip */ c.mw = d < 60 ? (c.mw || 0) + dt : 0; const o = c.lane - 1, slow = c.mw > 2.5; let ok = d < 150; for (const p of T.cars) if (p !== c && p.state === 'lane' && !p.path && p.e === c.e && p.dir === c.dir && p.lane === o) { const x = (p.s - c.s) * c.dir; if (Math.abs(x) < (p.len + c.len) / 2 + (slow ? 1.2 : 6) + (x < 0 ? Math.max(0, p.v - c.v) * (slow ? 0.7 : 2) : 0)) { ok = false; break; } } if (ok) { c.lane = o; c.chg = 6; c.mw = 0; T.plan(c); } else q.stop = Math.min(q.stop, Math.max(0.01, d - 15)); continue; }
      // One lane each way: both directions share the free half, by turns.
      const mine = same ? 1 : -1; if (S) { if (same && S.gate) { if (z.green === 1 && z.pt > 2) S.gate = false; else { S.steer(c, q); q.stop = q.v0 = 0.01; c.sh = 0; return; } } if (same && d < 14) c.sh = -2 * laneOffset(sp, 0); continue; } if (d > 0) { if (d < 70 && d > (same ? 14.5 : 1.5) && z.green !== mine) { q.stop = Math.min(q.stop, Math.max(0.01, d - (same ? 17 : 4))); continue; } if (same && d < 15) c.sh = -2 * laneOffset(sp, 0); } else { q.v0 = Math.min(q.v0, 7); if (same && out < -2) c.sh = -2 * laneOffset(sp, 0); }
    }
    if (S) { S.steer(c, q); return; } this.rescue.letIn(c, q);
    if (c.give) { const s = this.rescue.near(c), side = clamp(sp.w / 2 - laneOffset(sp, c.lane) - c.wid / 2 - 0.25, 0.7, 1.7); /* as far to the right as the road allows */ if (s && c.give === 1) { if (sp.lanes > 1 && c.lane === 0 && T.room(c, 1)) { c.lane = 1; c.chg = 5; T.plan(c); } c.sh += sp.lanes > 1 && c.lane === 0 ? -0.75 : side; q.v0 = Math.min(q.v0, s.f < 48 ? 1.3 : 6); } else if (s) { c.sh += side; q.v0 = Math.min(q.v0, 6); } return; }
    if (sp.lanes === 1) this.passing.rule(T, c, q, dt);
  }
  // Who may drive through the single lane: green changes when the last car of the other side is out.
  lights(z, dt) {
    z.pt -= dt; const a = Math.min(z.s0, z.s1) - (z.dir > 0 ? 14 : 3), b = Math.max(z.s0, z.s1) + (z.dir > 0 ? 3 : 14), IN = { 1: 0, [-1]: 0 }, W = { 1: 0, [-1]: 0 }; for (const c of this.g.traffic.cars) if (c.state === 'lane' && !c.path && c.e === z.e) { const k = c.dir === z.dir ? 1 : -1; if (c.s > a && c.s < b) { if (c.sos?.gate) W[k]++; else if (!c.sos?.held) IN[k]++; } else if (c.v < 1.2 && (c.dir > 0 ? a - c.s : c.s - b) < 60 && (c.dir > 0 ? a - c.s : c.s - b) > -2) W[k]++; }
    const m = this.mine; const still = this.g.player.ph.speed < 1; z.ms = still ? (z.ms || 0) + dt : 0; if (m && m.e === z.e && Math.abs(m.side) < z.e.spec.w / 2 && z.ms < 12) { const k = m.dir === z.dir ? 1 : -1; if (m.s > a && m.s < b) IN[k]++; else if (this.g.player.ph.speed < 3) W[k]++; } if (z.green) { if (z.pt <= 0 && (W[-z.green] || z.pt < -8)) { z.turn = -z.green; z.green = 0; z.pt = 2.2; } } else if (z.pt <= 0 && !IN[-z.turn]) { z.green = z.turn; z.pt = 10; }
  }

  /* ---------- every frame ---------- */
  update(dt) {
    const g = this.g; if (this.map !== MAP.id || this.w !== g.world) { if (this.w) { this.list = []; this.rescue.clear(); } this.map = MAP.id; this.w = g.world; this.more = 0; this.scenes.fresh(); this.t = Math.max(this.t, 25); } const p = g.player.pos; this.mT = (this.mT || 0) - dt; if (this.mT <= 0) { this.mT = 0.2; this.mine = g.onFoot ? null : this.me(); } this.more = 0; const off = !!g.missions.active || this.mode === 'off';
    for (const ev of [...this.list]) { ev.t += dt; const d = (ev.dist = Math.hypot(ev.x - p.x, ev.z - p.z)); ev.near = Math.min(ev.near, d); if (d < 420) this.more += ev.more || 0; if (ev.alt) this.lights(ev, dt); if (ev.k === 'jam') this.queue(ev, dt); if (!ev.daily && ((off && d > 130) || d > 560 || (ev.near < 90 && d > 300) || (ev.k === 'jam' && ev.near < 60 && d > 170))) { this.close(ev); continue; } if (!ev.told && d < 235 && this.mine && this.comes(ev)) this.tell(ev); if (ev.k === 'crash') this.rescue.crash(ev, dt); }
    this.scenes.update(dt); this.rescue.update(dt); this.passing.update(dt); if (off || g.state !== 'driving' || g.onFoot || g.player.ph.speed < 4 || g.tr.busy || g.show.td) return; if ((this.t -= dt) > 0) return; this.t = 4; if (this.next()) this.t = (EVERY[this.mode] || 110) * (0.65 + Math.random() * 0.7);
  }
  comes(ev) { const m = this.mine; return m.e === ev.e ? (ev.s1 - m.s) * m.dir > 0 : !!ev.way?.some((q) => q.e === m.e); }
  tell(ev) { ev.told = true; const g = this.g, K = KIND[ev.k], m = Math.round(ev.dist / 50) * 50, same = this.mine.dir === ev.dir || this.mine.e !== ev.e; if (!same && !ev.alt) return; g.ui.pop(`${L(...K.n)} · ${m} m`, ev.k === 'jam' ? L('slow down', 'yavaşla') : ev.alt ? L('one lane, by turns', 'tek şerit, sırayla') : L('right lane closed', 'sağ şerit kapalı')); g.audio.ui('tick'); }
  // Picks the next event. The same thing does not happen twice in a row; what finds no place on the way ahead gives its turn to another.
  next() {
    if (this.list.some((e) => !e.daily)) return this.rescue.list.length ? true : this.rescue.pass(); const m = this.mine, W = { works: 3, crash: this.list.some((e) => e.k === 'crash') ? 0 : 2.6, jam: MAP.cur?.road ? 1 : 1.8, sos: 2.8, slow: m?.e.spec.lanes === 1 && m.e.type !== 'street' ? 3 : 0 }; if (this.last) W[this.last] *= 0.25;
    for (let n = 0; n < 4; n++) { let t = Math.random() * Object.values(W).reduce((a, b) => a + b, 0), k = ''; for (const q in W) if (W[q] && (t -= W[q]) <= 0) { k = q; break; } if (!k) return false; if (this.start(k)) { this.last = k; return true; } W[k] = 0; } return false;
  }
  start(k) {
    if (k === 'sos') return this.rescue.pass(); if (k === 'slow') { const q = this.ahead(150, 330, 20), c = q && this.g.traffic.place(q.e, q.dir, 0, q.s, 6, Math.random() < 0.75 ? 'traktor' : 'truck'); if (c) { c.mood = 0.46; c.keep = 1e9; } return !!c; }
    const a = this.ahead(k === 'jam' ? 170 : 235, k === 'jam' ? 330 : 520, NEED[k], (e) => k !== 'jam' || e.type !== 'rural' || !!MAP.cur?.road); if (!a) return false; this.open(k, a); return true;
  }
  icons() { return this.list.filter((e) => e.dist < 900 && !e.daily).map((e) => ({ x: e.x, z: e.z, ch: KIND[e.k].ch, color: KIND[e.k].c, name: L(...KIND[e.k].n), edge: false })); }
}
