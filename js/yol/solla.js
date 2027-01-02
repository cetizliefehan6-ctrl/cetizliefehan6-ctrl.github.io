// Overtaking: slow vehicles are passed by the other drivers when the road ahead is clear, and the player is rewarded for a clean pass.
import { L } from '../config.js';
import { laneOffset } from '../roads.js';
import { clamp, fmtMoney } from '../util.js';

export class Passing {
  constructor(Y) { this.Y = Y; this.run = 0; this.runT = 0; this.seen = new Map(); this.t = 0; this.parked = 0; }
  // Free road for oncoming traffic: distance to the next vehicle that comes towards this car, and its speed.
  oncoming(T, c) { let d = 1e9, v = 0; for (const q of T.cars) if (q !== c && q.state === 'lane' && !q.path && q.e === c.e && q.dir !== c.dir) { const x = (q.s - c.s) * c.dir; if (x > 0 && x < d) { d = x; v = q.v; } } const m = this.Y.mine; if (m && m.e === c.e && m.dir !== c.dir) { const x = (m.s - c.s) * c.dir; if (x > 0 && x < d) { d = x; v = this.Y.g.player.ph.speed; } } return { d, v }; }
  // The vehicle in front on the same road: another car, or the player.
  leader(T, c) { let b = null, d = 1e9; for (const q of T.cars) if (q !== c && q.state === 'lane' && !q.path && q.e === c.e && q.dir === c.dir) { const x = (q.s - c.s) * c.dir; if (x > 0 && x < d) { d = x; b = q; } } const m = this.Y.mine, P = this.Y.g.player; if (m && m.e === c.e && m.dir === c.dir) { const x = (m.s - c.s) * c.dir; if (x > 0 && x < d && m.side * c.dir > 0.6) { d = x; b = { me: true, s: m.s, v: P.ph.speed, len: P.model.B.len, e: m.e, dir: m.dir, state: 'lane' }; } } return b && { q: b, d }; }
  rule(T, c, q, dt) {
    const sp = c.e.spec, o = c.ov; if (o) {
      const l = o.q; if (l.me) { const m = this.Y.mine; if (!m || m.e !== c.e) { c.ov = null; return; } l.s = m.s; l.v = this.Y.g.player.ph.speed; } const ah = (c.s - l.s) * c.dir, need = (l.len + c.len) / 2; o.t += dt; if (l.state !== 'lane' || l.path || l.e !== c.e || l.dir !== c.dir || o.t > 24 || ah > need + 6 || (o.back && ah < -need - 5)) { c.ov = null; c.slow = -6; return; }
      const on = this.oncoming(T, c), tm = (need + 7 - ah) / Math.max(1.5, c.v - l.v); if (!o.back && ah < need * 0.4 && (on.d < (c.v + on.v) * tm + 14 || q.rem < c.v * tm + 24)) o.back = true; c.sh = -2 * laneOffset(sp, 0); if (o.back) { q.v0 = Math.max(1, l.v - 4); } else q.v0 = Math.max(q.v0, Math.min(sp.speed * 1.35, l.v + 8)); return;
    }
    // Somebody who overtakes comes towards me: brake and keep right.
    for (const p of T.cars) if (p.ov && p.e === c.e && p.dir !== c.dir && !p.path) { const x = (p.s - c.s) * c.dir; if (x > 0 && x < 80 && p.off < 0) { q.v0 = Math.min(q.v0, 7); c.sh = 0.8; } }
    if (c.e.type === 'street' || q.gap > 30 || q.lv > q.v0 * 0.64 || (q.lv < 1.2 && this.parked < 5) || c.kind === 'tir' || c.kind === 'traktor' || c.duty) { c.slow = Math.min(0, (c.slow || 0) + dt * 0.5); return; } c.slow = (c.slow || 0) + dt; if (c.slow < 1.6 + (c.id % 5) * 0.5 || q.rem < 190 || this.Y.list.some((z) => z.e === c.e)) return; const l = this.leader(T, c); if (!l || l.d > 34) return;
    const on = this.oncoming(T, c), vr = Math.max(4, Math.min(sp.speed * 1.3, l.q.v + 8) - l.q.v), tm = (l.d + l.q.len / 2 + c.len / 2 + 8) / vr + 1; if (on.d < (l.q.v + 8 + on.v) * tm + 30 || (l.q.v + 8) * tm > q.rem - 40) return; for (const p of T.cars) if (p !== c && p !== l.q && p.state === 'lane' && !p.path && p.e === c.e && p.dir === c.dir) { const x = (p.s - l.q.s) * c.dir; if (x > 0 && x < 24 + c.len) return; if (p.ov && Math.abs((p.s - c.s) * c.dir) < 40) return; }
    const k = Math.round(c.s / c.e.ds), k2 = clamp(k + Math.round((c.dir * 110) / c.e.ds), 0, c.e.n - 1); if (c.e.tx[k] * c.e.tx[k2] + c.e.tz[k] * c.e.tz[k2] < 0.93) return; for (let i = Math.min(k, k2); i <= Math.max(k, k2); i++) if (c.e.flag[i] === 2) return; c.ov = { q: l.q, t: 0, back: false }; c.slow = 0;
  }
  /* ---------- the player ---------- */
  update(dt) {
    const g = this.Y.g, P = g.player, p = P.pos, S = this.seen; this.runT -= dt; this.parked = !g.onFoot && P.ph.speed < 0.6 ? this.parked + dt : 0; if (this.runT <= 0) this.run = 0; if (g.onFoot || g.state !== 'driving' || P.ph.speed < 7) { S.clear(); return; } const fx = P.fwd.x, fz = P.fwd.z, m = this.Y.mine; for (const c of g.traffic.cars) {
      if (c.state !== 'lane' || c.v < 2.2) { S.delete(c.id); continue; } const dx = c.x - p.x, dz = c.z - p.z, d2 = dx * dx + dz * dz; if (d2 > 2500) { S.delete(c.id); continue; } const f = dx * fx + dz * fz, s = -dx * fz + dz * fx, al = -Math.sin(c.yaw) * fx - Math.cos(c.yaw) * fz; if (al < 0.8) continue; let q = S.get(c.id); if (f > c.len / 2 + 1 && Math.abs(s) < 5.5) { if (!q) S.set(c.id, (q = { hot: false, t: 0 })); q.t = 0; q.w = 0; } if (!q) continue; if (Math.abs(f) < 7) { q.w = Math.max(q.w, Math.abs(s)); const on = m && this.risk(g.traffic, m, c); if (on) q.hot = true; }
      if (f < -(c.len / 2 + 3)) { S.delete(c.id); if (q.w > 1.5 && q.w < 7 && P.ph.speed > c.v + 1) this.done(c, q, m); }
    }
  }
  // Somebody comes towards the player while he is on the other side of the road.
  risk(T, m, c) { if (m.e.spec.lanes > 1 || m.side * m.dir > 0.4) return false; for (const q of T.cars) if (q !== c && q.state === 'lane' && !q.path && q.e === m.e && q.dir !== m.dir) { const x = (q.s - m.s) * m.dir; if (x > 0 && x < 42) return true; } return false; }
  done(c, q, m) {
    const g = this.Y.g; if (g.missions.active) return; if (q.hot) { this.run = 0; g.ui.pop(L('Dangerous pass', 'Tehlikeli sollama'), L('wait for a clear road', 'karşıdan gelen vardı')); return; } const two = m && m.e.spec.lanes === 1; if (!two && g.player.ph.speed < c.v + 2.5) return; this.run = Math.min(5, this.run + 1); this.runT = 14; const a = (two ? 20 : 6) * this.run; g.earn(a, L('Overtaking', 'Sollama'), 'drive'); g.career.xp(two ? 4 : 1); if (two || this.run > 1) g.ui.pop(this.run > 1 ? `${L('Overtaken', 'Sollama')} ×${this.run}` : L('Clean pass', 'Temiz sollama'), `+${fmtMoney(a)}`);
  }
}
