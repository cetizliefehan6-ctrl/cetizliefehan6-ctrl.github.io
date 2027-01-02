// Ambulances, fire engines and police on an emergency run. They find their way like all traffic, but they may pass a red light, and everybody makes room: the left lane to the left, all others to the right.
// The player is asked to do the same. Who lets them through is thanked, who stays in the way for long gets a fine.
import * as THREE from 'three';
import { L } from '../config.js';
import { G } from '../materials.js';
import { laneOffset } from '../roads.js';
import { clamp, damp } from '../util.js';

const NAME = { ambulans: ['Ambulance', 'Ambulans'], itfaiye: ['Fire engine', 'İtfaiye'], passat: ['Police', 'Polis'], flat: ['Tow truck', 'Çekici'] }, COL = { ambulans: '#f6f6f2', itfaiye: '#c4281c', passat: '#ffffff', flat: '#e3ab14' };
// Where the blue lamps sit: height, distance from the middle towards the front, half their spacing.
const LAMP = { ambulans: [[2.98, 2.0, 0.72], [2.9, -3.2, 0.85]], itfaiye: [[3.02, 2.95, 0.82], [2.7, -3.55, 0.95]], flat: [[2.5, 2.3, 0.5]], yol: [[2.5, 1.6, 0.4]], kepce: [[3.3, 0.4, 0.3]], silindir: [[3.2, -0.3, 0]], eksk: [[2.9, -2, 0]] };

// One vehicle on a run. `way` is the list of roads it takes, `stop` the place where it ends.
class Run {
  constructor(R, kind, o) { this.R = R; this.kind = kind; this.way = o.way; this.i = 0; this.stop = o.stop || null; this.ev = o.ev || null; this.calm = !!o.calm; this.held = false; this.out = false; this.t = 0; this.block = 0; this.side = null; this.seen = false; this.done = false; this.v0 = o.v || 1.3; }
  // The next road, when it comes to a junction.
  next(c) { const q = this.way?.[this.i + 1]; return q && q.e !== c.e ? q : null; }
  arrive() { this.i++; }
  get left() { const c = this.c, s = this.stop; return s && c.e === s.e && c.dir === s.dir && !c.path ? (s.s - c.s) * c.dir : 1e9; }
  // The best way through: every place across the road is judged by the room it leaves beside the cars in front, and by how far it is from the usual lane.
  gap(c, sp) {
    const near = [], h = c.wid / 2, add = (s, off, w) => { const x = (s - c.s) * c.dir; if (x > -c.len * 0.5 && x < 75) near.push([off, w / 2, x]); }; for (const p of this.R.Y.g.traffic.cars) if (p !== c && p.state === 'lane' && !p.path && p.e === c.e && (p.dir === c.dir || sp.lanes === 1)) add(p.s, p.dir === c.dir ? p.off : -p.off, p.wid); const m = this.R.Y.mine, B = this.R.Y.g.player.model.B; if (m && m.e === c.e) add(m.s, m.side * c.dir, B.wid + 0.5);
    const l0 = laneOffset(sp, 0), home = sp.lanes > 1 ? l0 : l0 * 0.75, a = sp.lanes > 1 ? sp.median / 2 + h + 0.15 : -l0 - 0.1, b = Math.max(home, sp.w / 2 - h - 0.25); /* They go past on the left; only when nobody moves for some seconds do they try the right. */ const shut = near.some(([o, w, x]) => x > 0 && x < 24 && Math.abs(home - o) < h + w + 0.1); this.hold = shut ? (this.hold || 0) + 0.2 : Math.max(0, (this.hold || 0) - 0.1); const right = sp.lanes > 1 && this.hold < 3.2 ? 40 : 0; let best = home, top = -1e9; for (let y = a; y <= b + 0.01; y += 0.2) { let free = 0.7; for (const [o, w, x] of near) free = Math.min(free, Math.abs(y - o) - h - w + x * 0.006); const v = free * 10 - Math.abs(y - home) * 0.5 - Math.abs(y - c.off) * 0.25 - (y > home + 0.9 ? right : 0); if (v > top) { top = v; best = y; } } return best;
  }
  // How it drives: between the lanes when somebody is in front, and into its place at the end of the run.
  steer(c, q) {
    const sp = c.e.spec, l = this.left; if (this.merge !== undefined && c.e === this.way[0].e) { const k = this.merge, T = this.R.Y.g.traffic, m = this.R.Y.mine; if (T.room(c, k) && !(m && m.e === c.e && m.dir === c.dir && Math.abs(m.s - c.s) < 9 && Math.abs(m.side * m.dir - laneOffset(sp, k)) < 2.4)) { this.merge = undefined; c.lane = k; c.chg = 6; } else { q.stop = 0.01; q.v0 = 0.01; c.sh = this.at; return; } } if (this.held) { q.stop = 0.01; q.v0 = 0.01; if (this.ev) c.sh = laneOffset(sp, this.ev.lane) - laneOffset(sp, c.lane); return; } if (this.calm && c.v < 0.4 && !this.out) { if ((this.sl = (this.sl || 0) + 1) > 240) { this.sl = 0; this.rush = 900; } } if (this.calm && this.rush > 0) { /* stuck behind a queue that does not move: slowly past it */ this.rush--; this.calm = false; this.steer(c, q); this.calm = true; q.v0 = Math.min(q.v0, 5.5); return; } if (this.calm) { if (l < 60) { q.v0 = Math.min(q.v0, 6); q.stop = Math.min(q.stop, Math.max(0.01, l)); if (l < 26 && this.ev) c.sh = laneOffset(sp, this.ev.lane) - laneOffset(sp, c.lane); } const m = this.R.Y.mine, d = m && m.e === c.e && m.dir === c.dir ? (m.s - c.s) * m.dir : -99; if (d > -9 && d < 70 && Math.abs(this.R.Y.g.player.ph?.speed ?? 9) < 3 && l > d + 4) c.sh = (sp.lanes > 1 ? laneOffset(sp, 0) : -0.7) - laneOffset(sp, c.lane); return; }
    q.v0 = clamp(sp.speed * this.v0, 15, 31) * (0.7 + 0.3 * this.R.Y.g.traffic.pace(c.e)); if (q.rem < 46 && c.node?.ends?.length > 2) q.v0 = Math.min(q.v0, 8 + q.rem * 0.16); if (c.sh) { q.v0 = Math.min(q.v0, 12); if (l > 30) return; }
    if ((this.lt = (this.lt || 0) - 1) <= 0 || this.y === undefined) { this.lt = 12; this.y = this.gap(c, sp); } c.sh = this.y - laneOffset(sp, c.lane); { const m = this.R.Y.mine, d = m && m.e === c.e ? (m.s - c.s) * c.dir : -99; if (d > -6 && d < 26 && m.dir === c.dir) q.v0 = Math.min(q.v0, Math.max(6, this.R.Y.g.player.ph.speed + 8)); } if (l < 80) { q.v0 = Math.min(q.v0, Math.sqrt(2 * 2.6 * Math.max(0.05, l)) + 1); q.stop = Math.min(q.stop, Math.max(0.01, l)); if (l < 30 && this.ev) c.sh = laneOffset(sp, this.ev.lane) - laneOffset(sp, c.lane); }
  }
}
export class Rescue {
  constructor(Y) { this.Y = Y; this.list = []; this.v = new THREE.Vector3(); this.T = 0; this.told = 0; }
  get g() { return this.Y.g; }
  clear() { for (const r of this.list) if (r.c) r.c.dead = true; this.list = []; this.banner(''); this.g.audio?.siren(0.016, 0); }
  forget(ev) { for (const r of this.list) if (r.ev === ev) { r.ev = null; if (r.held) { r.held = false; r.stop = null; r.calm = true; r.c.dead = r.c.dead || this.g.traffic.unseen(r.c, Math.hypot(r.c.x - this.g.focus.x, r.c.z - this.g.focus.z)); } } }
  // Puts a vehicle on the road. Returns null when there is no room for it.
  send(kind, a, o) {
    const T = this.g.traffic, t = T.type(kind), e = a.e, lane = o.calm ? e.spec.lanes - 1 : 0, p = this.Y.N.at(e, a.s, a.dir * laneOffset(e.spec, lane), {}); if (T.cars.some((c) => Math.abs(c.x - p.x) < 9 && Math.abs(c.z - p.z) < 9)) return null; const r = new Run(this, kind, o);
    const c = (r.c = { id: ++T.id, kind, col: new THREE.Color(COL[kind]), state: 'lane', e, dir: a.dir, lane, s: a.s, off: laneOffset(e.spec, lane), v: o.calm ? 8 : Math.min(18, e.spec.speed), mood: 1, x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-p.tx * a.dir, -p.tz * a.dir), pitch: 0, roll: 0, spin: 0, steer: 0, wait: 0, br: 0, L: [0, 0, 0, 0], acc: o.calm ? 1.6 : 3.4, stuck: 0, len: t.len, wid: t.wid, sos: r, blue: o.calm ? 2 : 1 }); if (kind === 'passat') { c.police = true; c.siren = true; c.col.setRGB(2, 0.8, 0.8); } T.plan(c); T.cars.push(c); this.list.push(r); return r;
  }
  // A place on the road behind the player, with the roads from there to him.
  behind(min) { const m = this.Y.me(); if (!m) return null; let { e, dir, s } = m, run = 0; const way = [{ e, dir }]; for (let k = 0; k < 7; k++) { const left = dir > 0 ? s - e.trimA : e.len - e.trimB - s; if (left > min - run + 6) return { a: { e, dir, s: s - dir * (min - run) }, way }; run += Math.max(0, left); if (run > min + 160) return null; const n = this.Y.onward(e, dir, true); if (!n) return null; ({ e, dir } = n); if (way.some((q) => q.e === e)) return null; way.unshift({ e, dir }); s = dir > 0 ? e.len - e.trimB : e.trimA; } return null; }
  // An emergency somewhere else: the vehicle only comes past.
  pass(kind = Math.random() < 0.62 ? 'ambulans' : Math.random() < 0.7 ? 'itfaiye' : 'passat') { if (this.list.length) return false; const b = this.behind(185); if (!b) return false; let q = b.way[b.way.length - 1]; for (let i = 0; i < 6; i++) { const n = this.Y.onward(q.e, q.dir); if (!n || b.way.some((w) => w.e === n.e)) break; b.way.push((q = { e: n.e, dir: n.dir })); } return !!this.send(kind, b.a, { way: b.way }); }

  /* ---------- an accident, from the first call to the tow truck ---------- */
  crash(ev, dt) {
    const S = (ev.st ||= { k: 'wait', t: 7 }); if (this.g.onFoot && ev.dist > 250) return; if (ev.dist < 330) S.t -= dt; if (S.t > 0) return; const to = (f) => ({ e: ev.e, dir: ev.dir, s: ev.s0 + ev.dir * f }), run = (kind, f, o = {}) => this.call(ev, kind, to(f), o);
    if (S.k === 'wait') { S.a = run('ambulans', 14); if (S.a) { S.k = 'way'; S.t = 1; if (ev.fire) S.f2 = 9; } else S.t = 5; } else if (S.k === 'way') { S.t = 0.3; if (S.f2 && (S.f2 -= 0.3) <= 0) { S.f = run('itfaiye', 3); S.f2 = S.f ? 0 : 4; } if (S.a.held) { S.k = 'care'; S.t = 42; this.Y.scenes.care(ev, S.a.c); } else if (S.a.done) { S.k = 'wait'; S.t = 15; } }
    else if (S.k === 'care') { S.t = 14; S.k = 'tow'; this.Y.scenes.cared(ev); this.leave(S.a, ev); if (S.f) this.leave(S.f, ev, true); } else if (S.k === 'tow') { S.w = run('flat', 15, { calm: true }); S.k = S.w ? 'lift' : 'tow'; S.t = 1; } else if (S.k === 'lift') { S.t = 0.3; if (S.w.held && !S.up) { S.up = 1; S.t = 9; this.Y.scenes.lift(ev, S.w.c); } else if (S.up) { S.k = 'end'; this.leave(S.w, ev, true); } else if (S.w.done) { S.k = 'end'; } } else S.t = 1e9;
  }
  // From behind the player if he is on his way there, so that it has to come past him; otherwise from any side.
  call(ev, kind, stop, o) {
    const Y = this.Y, b = this.behind(o.calm ? 120 : 210), m = Y.me(); if (b && m) { const q = m.e === ev.e && m.dir === ev.dir && (stop.s - m.s) * m.dir > 20 ? [{ e: m.e, dir: m.dir }] : Y.path(m.e, m.dir, ev.e, ev.dir, 2600); if (q) { const way = [...b.way.slice(0, -1), ...q]; if (new Set(way.map((w) => w.e)).size === way.length) { const r = this.send(kind, b.a, { way, stop, ev, ...o }); if (r) return r; } } }
    let e = ev.e, dir = ev.dir, s = stop.s, run = 0; const way = [{ e, dir }]; for (let k = 0; k < 6; k++) { const left = dir > 0 ? s - e.trimA : e.len - e.trimB - s; for (let d = Math.max(150 - run, 20); d < left - 8; d += 15) { const p = Y.N.at(e, s - dir * d, 0, {}), pd = Math.hypot(p.x - this.g.focus.x, p.z - this.g.focus.z); if (this.g.traffic.unseen(p, pd) && pd > 60 && pd < 330) { const r = this.send(kind, { e, dir, s: s - dir * d }, { way, stop, ev, ...o }); if (r) return r; } } run += Math.max(0, left); const n = Y.onward(e, dir, true); if (!n || way.some((w) => w.e === n.e)) break; ({ e, dir } = n); way.unshift({ e, dir }); s = dir > 0 ? e.len - e.trimB : e.trimA; } return null;
  }
  leave(r, ev, calm = false) { if (!r?.held) return; r.held = false; r.out = true; r.stop = null; r.calm = calm; r.side = null; r.seen = true; const c = r.c; c.blue = calm ? (r.kind === 'flat' ? 2 : 0) : 1; c.sos = r; c.acc = calm ? 1.5 : 2.6; r.ev = null; r.way = [{ e: c.e, dir: c.dir }]; r.i = 0; if (r.kind === 'passat') c.siren = !calm; const sp = c.e.spec; if (sp.lanes > 1 && ev.lane !== undefined) { r.merge = ev.lane ? 0 : 1; r.at = c.sh || 0; } r.gate = ev.alt; }
  // Somebody waits to get back into the traffic: who comes from behind lets him in.
  letIn(c, q) { for (const r of this.list) if (r.merge !== undefined && r.c.e === c.e && r.c.dir === c.dir && c.lane === r.merge) { const d = (r.c.s - c.s) * c.dir - r.c.len / 2 - q.hl; if (d > -2 && d < 45) q.stop = Math.min(q.stop, Math.max(0.01, d - 4)); } }

  /* ---------- for the other drivers ---------- */
  get loud() { return this.list.filter((r) => !r.calm && !r.held && r.c.state === 'lane'); }
  // 1: make room, it comes from behind; 2: it comes towards me; 0: nothing to do.
  give(c) { for (const r of this.loud) { const q = r.c, dx = c.x - q.x, dz = c.z - q.z; if (dx * dx + dz * dz > 7800 || Math.abs(c.y - q.y) > 5) continue; const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), f = dx * fx + dz * fz, s = Math.abs(-dx * fz + dz * fx), k = -Math.sin(c.yaw) * fx - Math.cos(c.yaw) * fz; if (s > 13 + Math.max(0, f) * 0.25) continue; if (k > 0.5 && f > -3) return 1; if (k < -0.5 && f > -3 && c.e.spec.median < 1) return 2; } return 0; }
  near(c) { let b = null; for (const r of this.loud) { const q = r.c, f = Math.hypot(c.x - q.x, c.z - q.z); if (!b || f < b.f) b = { r, f }; } return b; }
  // Cross traffic waits while one of them comes up to the same junction.
  at(n, c) { for (const r of this.loud) { const q = r.c; if (q.node === n && q.from !== c.from && (q.path || Math.abs((q.dir > 0 ? q.e.len - q.e.trimB : q.e.trimA) - q.s) < 75)) return true; } return false; }

  /* ---------- every frame ---------- */
  update(dt) {
    const g = this.g, P = g.player, p = P.pos, cam = g.camera.position; let b = null, bd = 1e9, ask = null; for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i], c = r.c; r.t += dt; const d = Math.hypot(c.x - p.x, c.z - p.z); if (c.dead || c.state === 'free' || !g.traffic.cars.includes(c)) { r.done = true; r.held = false; if (c.state === 'free') c.blue = 0; this.list.splice(i, 1); continue; } if (!r.held && (d > 400 || (!r.stop && d > 300 && r.seen))) { c.dead = true; continue; }
      if (r.stop && !r.held && r.left < 1.4 && c.v < 0.8) { r.held = true; c.v = 0; r.seen = true; if (!r.calm && c.police) c.siren = true; } if (r.stop && !r.held && r.left < -6) r.stop = null; if (c.path && r.pth !== c.path) { r.pth = c.path; r.arrive(); } if (r.calm || r.held) continue; const q = Math.hypot(c.x - cam.x, c.z - cam.z); if (q < bd) { bd = q; b = r; }
      if (g.onFoot || g.missions.active) continue; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), dx = p.x - c.x, dz = p.z - c.z, f = dx * fx + dz * fz, s = -dx * fz + dz * fx, al = P.fwd.x * fx + P.fwd.z * fz; if (f > 0 && f < 130 && Math.abs(s) < 9 && al > 0.4 && Math.abs(c.y - p.y) < 5) { r.side = s; ask = { r, f }; const m = this.Y.mine; if (f < 75 && (!m || P.ph.speed < 4.5 || m.side * m.dir > (m.e.spec.lanes > 1 ? laneOffset(m.e.spec, 0) + 1.2 : laneOffset(m.e.spec, 0) + 0.3))) r.made = true; if (f < 24 && Math.abs(s) < 2.25 && c.v < Math.max(9, P.ph.speed + 3)) { r.block += dt; if (r.block > 9 && !r.fined) { r.fined = true; g.police.on && g.police.fine('sos'); g.audio.ui('no'); } } } else if (r.side !== null && f < -5 && f > -40 && !r.seen) { r.seen = true; if (r.made && r.block < 7 && !r.fined) { g.career.xp(25); g.earn(40, L('Made way', 'Yol verdin'), 'drive'); g.ui.pop(L('You made way', 'Yol verdin'), '+25 XP'); g.audio.ui('check'); } }
    }
    if (ask) { const n = L(...NAME[ask.r.kind]), lane = g.world.net && this.Y.mine?.e.spec.lanes > 1 && this.Y.mine.side * this.Y.mine.dir < laneOffset(this.Y.mine.e.spec, 0) + 1; this.banner(ask.f < 14 && Math.abs(ask.r.side) > 2.3 ? L(`${n} is passing`, `${n} geçiyor`) : L(`${n} behind you, ${Math.round(ask.f / 5) * 5} m. Keep right`, `Arkanda ${n.toLocaleLowerCase('tr')}, ${Math.round(ask.f / 5) * 5} m. Sağa yanaş`)); void lane; } else this.banner('');
    if (g.police.case) return; if (b && g.state === 'driving') { const c = b.c, dx = c.x - cam.x, dz = c.z - cam.z, k = clamp(1 - bd / 210, 0, 1) ** 1.5 * (g.rig.cockpit ? 0.62 : 0.9), pan = clamp((dx * -g.viewDir.z + dz * g.viewDir.x) / Math.max(8, bd), -1, 1) * 0.8; this.kS = damp(this.kS || 0, k, 4, dt); g.audio.siren(dt, this.kS, pan, bd < 32 && c.v < 8); this.on = true; } else if (this.on) { this.on = false; this.kS = 0; g.audio.siren(dt, 0); } else if (this.sil > 0) this.sil -= dt;
  }
  banner(t) { if (t === this.bt) return; this.bt = t; let e = document.querySelector('#sosb'); if (!e) { if (!t) return; e = Object.assign(document.createElement('div'), { id: 'sosb' }); document.querySelector('#hud').append(e); } e.hidden = !t; if (t) e.textContent = t; }
  // The blue (1) or amber (2) lamps, called by the traffic for everything that carries them.
  lamps(c, m) { const g = this.g, l = LAMP[c.kind]; if (!l) return; const amber = c.blue === 2, t = g.time * (amber ? 1.7 : 3.4) + c.id * 0.31, n = 0.45 + 0.55 * G.uNight.value; l.forEach(([y, z, w], i) => { for (const s of w ? [-1, 1] : [1]) { const p = (t + (s > 0 ? 0 : 0.5) + i * 0.25) % 1; if (amber ? p > 0.45 : p > 0.34 || (p > 0.12 && p < 0.2)) continue; const v = this.v.set(s * w, y, -z).applyMatrix4(m); if (amber) g.carGlow.add(v.x, v.y, v.z, 1.5, 1.9 * n, 0.75 * n, 0.07 * n); else g.carGlow.add(v.x, v.y, v.z, 2.3, 0.12 * n, 0.3 * n, 3.1 * n); } }); }
}
