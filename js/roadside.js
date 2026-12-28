// Roadside assistance: a recovery truck or a service car really drives up to you, then helps on the spot or takes the car away.
import * as THREE from 'three';
import { L } from './config.js';
import { fmtMoney, lerp } from './util.js';

export const HELP = {
  tow: { n: ['Tow to the workshop', 'Tamirhaneye çek'], kind: 'flat', c: '#e3ab14', cost: 180, km: 40, free: 'tow' }, home: { n: ['Tow to my garage', 'Garajıma çek'], kind: 'flat', c: '#e3ab14', cost: 200, km: 40, free: 'tow' },
  fuel: { n: ['Bring fuel', 'Yakıt getir'], kind: 'passat', c: '#e0621a', cost: 80, km: 0, free: 'cover' }, tyre: { n: ['Change the tyre', 'Lastik değiştir'], kind: 'passat', c: '#e0621a', cost: 60, km: 0, free: 'cover' }, fix: { n: ['Get it running here', 'Yerinde çalıştır'], kind: 'passat', c: '#e0621a', cost: 260, km: 0, free: 'cover' },
};
export class Roadside {
  constructor(game) { this.g = game; this.job = null; }
  price(k) { const g = this.g, H = HELP[k], P = g.ins.plan(g.rec), free = H.free === 'tow' ? P?.tow : P?.cover; if (free) return 0; const q = this.goal(k), d = q ? Math.hypot(q.x - g.player.pos.x, q.z - g.player.pos.z) / 1000 : 0; return Math.round((H.cost + d * H.km) / 10) * 10; }
  goal(k) { const g = this.g, p = g.player.pos; if (k === 'home') return g.world.home; if (k !== 'tow') return null; let b = null, bd = 1e9; for (const s of g.world.spots) if (s.kind === 'repair' || s.kind === 'bservice') { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } } return b; }
  can(k) { const g = this.g, ph = g.player.ph; if (this.job || g.missions.active) return false; return k === 'fuel' ? ph.fuel < ph.s.tank * 0.9 : k === 'tyre' ? ph.tyres.hurt : k === 'fix' ? ph.cond < 0.35 : true; }
  // Orders help. Money goes when the crew has arrived, never before.
  call(k) {
    const g = this.g, H = HELP[k], net = g.world.net, p = g.player.pos, cost = this.price(k); if (!this.can(k)) return false; if (cost && !g.bank.can(cost)) { g.bank.spend(cost, ''); return false; } const n = net.nearest(p.x, p.z, 400); if (!n) return false;
    const o = net.at(n.e, n.s, 0, {}), f = g.player.fwd, d = f.x * o.tx + f.z * o.tz >= 0 ? 1 : -1, pts = [], off = n.e.spec.median / 2 + n.e.spec.laneW * 0.5, far = 190, side = Math.hypot(p.x - o.x, p.z - o.z) < n.e.spec.w; let s = Math.max(n.e.trimA + 2, Math.min(n.e.len - n.e.trimB - 2, n.s + d * (side ? 10 : -4))); const a = Math.max(n.e.trimA, Math.min(n.e.len - n.e.trimB, n.s - d * far)); for (let u = a; d > 0 ? u < s : u > s; u += d * 4) { const w = side ? Math.max(0, 1 - Math.max(0, Math.abs(u - n.s) - 5) / 14) : 0, q = net.at(n.e, u, d * (off - 3.5 * w * w * (3 - 2 * w)), {}); /* round the car, then in front of it */ pts.push([q.x, q.y, q.z]); } const E = net.at(n.e, s, d * off, {}), away = Math.hypot(E.x - p.x, E.z - p.z); if (away > 30) { const m = Math.ceil(away / 4), y1 = p.y - 0.02; for (let i = 1; i < m - 2; i++) pts.push([lerp(E.x, p.x, i / m), g.world.walkY(lerp(E.x, p.x, i / m), lerp(E.z, p.z, i / m), lerp(E.y, y1, i / m) + 1), lerp(E.z, p.z, i / m)]); } else pts.push([E.x, E.y, E.z]);
    if (pts.length < 6) { const q = net.at(n.e, Math.max(2, Math.min(n.e.len - 2, n.s + d * 60)), d * off, {}); pts.length = 0; for (let i = 0; i <= 14; i++) pts.push([lerp(q.x, E.x, i / 14), lerp(q.y, E.y, i / 14), lerp(q.z, E.z, i / 14)]); }
    const c = { state: 'site', kind: H.kind, col: new THREE.Color(H.c), x: pts[0][0], y: pts[0][1], z: pts[0][2], yaw: 0, pitch: 0, roll: 0, v: 0, spin: 0, steer: 0, br: 0, L: [0, 0, 1, 1], on: true, id: 'help', soft: false }; let len = 0; const cum = [0]; for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]); cum.push(len); } this.job = { k, c, pts, cum, len, u: 0, v: 0, st: 'come', t: 0, cost, at: [p.x, p.z], eta: 5 }; g.ui.toast(L(...H.n), L('Help is on the way. Stay with the car', 'Yardım yolda. Aracın yanında kal')); g.audio.ui('ok'); return true;
  }
  cancel(t) { this.job = null; if (t) this.g.ui.toast(L('Assistance cancelled', 'Yardım iptal edildi'), t); }
  get cars() { return this.job && this.job.st !== 'wait0' ? [this.job.c] : []; }
  update(dt) {
    const J = this.job, g = this.g; if (!J) return; const p = g.player.pos, c = J.c; if (g.missions.active) { this.cancel(''); return; } if (Math.hypot(p.x - J.at[0], p.z - J.at[1]) > 45 && J.st !== 'go') { this.cancel(L('You drove away', 'Oradan ayrıldın')); return; }
    if (J.st === 'come') { if (J.eta > 0) { J.eta -= dt; c.x = J.pts[0][0]; return; } const left = J.len - J.u, vt = Math.min(15, Math.sqrt(Math.max(0, left - 0.4) * 2 * 2.6)); J.v += Math.max(-6 * dt, Math.min(2.6 * dt, vt - J.v)); J.u = Math.min(J.len, J.u + J.v * dt); c.v = J.v; c.spin += J.v * dt; c.br = vt < J.v ? 1 : 0; let i = 0; while (i < J.cum.length - 2 && J.cum[i + 1] < J.u) i++; const a = J.pts[i], b = J.pts[i + 1], k = (J.u - J.cum[i]) / (J.cum[i + 1] - J.cum[i] || 1); c.x = lerp(a[0], b[0], k); c.y = lerp(a[1], b[1], k); c.z = lerp(a[2], b[2], k); const y = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])); c.yaw = J.u < 1 ? y : c.yaw + Math.atan2(Math.sin(y - c.yaw), Math.cos(y - c.yaw)) * Math.min(1, dt * 5); g.ui.warn(`${L('Help arrives', 'Yardım geliyor')} ${Math.round(left)} m`); if (left < 0.6) { J.st = 'work'; J.t = 0; c.br = 1; g.ui.warn(''); g.audio.ui('wrench'); } return; }
    if (J.st === 'work') { J.t += dt; g.ui.warn(L('The crew is at work', 'Ekip çalışıyor')); if (Math.random() < dt * 1.6) g.audio.ui('tick'); if (J.t > 3.2) { g.ui.warn(''); this.done(); } }
  }
  done() {
    const g = this.g, J = this.job, k = J.k, ph = g.player.ph, H = HELP[k]; if (J.cost && !g.bank.spend(J.cost, L(...H.n), { cat: 'care' })) { this.cancel(''); return; } g.maint.log(g.rec, k === 'tyre' ? 'air' : 'tow', J.cost);
    if (k === 'fuel') { ph.fuel = Math.min(ph.s.tank, ph.fuel + ph.s.tank * 0.35); g.audio.ui('fuel'); if (!g.player.engineOn && !g.onFoot) g.toggleEngine(true); } else if (k === 'tyre') { g.maint.fix('air', g.rec); } else if (k === 'fix') { ph.cond = Math.max(ph.cond, 0.45); if (!g.player.engineOn && !g.onFoot) g.toggleEngine(true); }
    else { const q = this.goal(k), n = g.world.net.nearest(q.x, q.z, 60); g.ui.fade(); ph.cond = Math.max(ph.cond, 0.3); g.passTime(0.4); this.job = null; if (k === 'home') g.teleport(q.x, 10.25, q.z, q.yaw); else g.teleport(q.x, q.y + 0.2, q.z, q.yaw ?? (n ? Math.atan2(q.x - n.e.x[0], q.z - n.e.z[0]) : 0)); g.ui.toast(L(...H.n), k === 'home' ? L('Repair the car inside', 'Aracı içeride tamir et') : L('The workshop is right here', 'Tamirhane tam burada')); g.persist(); return; }
    g.ui.toast(L('Done', 'Tamamlandı'), J.cost ? fmtMoney(J.cost) : L('Covered by your insurance', 'Sigortan karşıladı')); this.job = null; g.persist();
  }
}
