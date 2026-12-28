// Drives on public roads with company: street duels, club convoys and taking a stranded car to the workshop.
import { L } from './config.js';
import { clamp, clamp01, fmtMoney, fmtTime, lerp } from './util.js';

// A smooth line for drivers along the shortest road between points, kept to the right-hand side by `side` metres when they follow it.
export function pathRoute(net, stops) {
  let raw = []; for (let i = 1; i < stops.length; i++) { const r = net.route(stops[i - 1][0], stops[i - 1][1], stops[i][0], stops[i][1]); raw.push(...(raw.length ? r.slice(1) : r)); } raw = raw.filter((p, i) => !i || Math.hypot(p[0] - raw[i - 1][0], p[2] - raw[i - 1][2]) > 0.5); if (raw.length < 4) return null;
  const ds = 4, p0 = [raw[0]]; let acc = 0; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]); let t = ds - acc; while (t <= l) { p0.push([0, 1, 2].map((k) => lerp(a[k], b[k], t / l))); t += ds; } acc = l - (t - ds); }
  let p = p0; for (let it = 0; it < 7; it++) p = p.map((q, i) => (i && i < p.length - 1 ? [0, 1, 2].map((c) => (p[i - 1][c] + 2 * q[c] + p[i + 1][c]) / 4) : q)); const k0 = p.map((q, i) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], x1 = q[0] - a[0], z1 = q[2] - a[2], x2 = b[0] - q[0], z2 = b[2] - q[2], l = Math.hypot(x1, z1) * Math.hypot(x2, z2); return l ? Math.abs(Math.asin(clamp((x1 * z2 - z1 * x2) / l, -1, 1))) / (2 * ds) : 0; }), k = k0.map((_, i) => { let s = 0, n = 0; for (let q = -2; q <= 2; q++) if (k0[i + q] !== undefined) { s += k0[i + q]; n++; } return s / n; }); return { p, k, ds, half: 4.2, len: (p.length - 1) * ds };
}
// Follows the player along such a line.
class RoadRun {
  constructor(g, a, m) { this.g = g; this.a = a; this.m = m; this.i = 0; this.u = 0; this.lost = 0; }
  spot(u) { const R = this.R, i = clamp(Math.round(u / R.ds), 1, R.p.length - 2), a = R.p[i - 1], b = R.p[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / l, tz = (b[2] - a[2]) / l, p = R.p[i]; return { x: p[0] - tz * 1.9, y: p[1], z: p[2] + tx * 1.9, yaw: Math.atan2(-tx, -tz) }; }
  start(u) { const q = this.spot(u); this.g.teleport(q.x, q.y + 0.15, q.z, q.yaw); this.i = Math.round(u / this.R.ds); this.u = u; }
  track(dt) { const R = this.R, p = this.g.player.pos; let b = this.i, bd = 1e9; for (let i = Math.max(0, this.i - 12); i < Math.min(R.p.length, this.i + 45); i++) { const d = (R.p[i][0] - p.x) ** 2 + (R.p[i][2] - p.z) ** 2 + (Math.abs(R.p[i][1] - p.y) > 9 ? 4000 : 0); if (d < bd) { bd = d; b = i; } } this.d = Math.sqrt(bd); if (this.d < 42) { this.i = b; this.u = b * R.ds; this.lost = 0; } else this.lost += dt; }
  point() { return this.spot(Math.max(4, this.u - 6)); }
  thin() { const T = this.g.traffic; T.density0 = T.density; if (T.density !== 'off') T.density = 'low'; for (const c of [...T.cars]) if (c.state !== 'race' && Math.hypot(c.x - this.g.player.pos.x, c.z - this.g.player.pos.z) < 70) c.dead = true; }
}
/* ---------- one against one ---------- */
export class Duel extends RoadRun {
  begin() { const g = this.g, m = this.m; this.R = m.route; this.start(26); this.thin(); const r = m.rival, sk = [{ top: 36, acc: 4.6, grip: 0.62 }, { top: 43, acc: 5.4, grip: 0.7 }, { top: 52, acc: 6.4, grip: 0.8 }][m.level], c = g.traffic.addRacer(r.car, r.col, this.R, 26, -1.9, sk); c.home = 0; c.name = r.n; this.c = c; this.a.racers.push(c); this.a.lock = true; this.t = 3.4; g.nav.fixed = this.R.p.filter((_, i) => i % 2 === 0); this.a.gates = [this.R.len - 8]; this.a.gate = 0; g.missions.placeGates(); }
  update(dt) {
    const g = this.g, a = this.a, c = this.c; if (a.lock) { this.t -= dt; const n = Math.ceil(this.t); if (n !== this.n && n > 0 && n < 4) { g.ui.count(String(n)); g.audio.ui('count'); } this.n = n; if (this.t <= 0) { a.lock = false; c.hold = false; g.ui.count(L('GO', 'BAŞLA')); g.audio.ui('go'); } return; }
    a.time += dt; this.track(dt); c.band = clamp(1 + (this.u - c.u) * 0.0012, 0.86, 1.12); if (!c.fin && c.u >= this.R.len - 8) c.fin = a.time; g.ui.warn(this.lost > 2 ? L('Off route. Press R to return', 'Rota dışındasın. Dönmek için R') : ''); if (this.u >= this.R.len - 10) return this.finish(!c.fin); if ((c.fin && a.time > c.fin + 12) || g.player.ph.cond <= 0.02) this.finish(false);
  }
  finish(won) { const g = this.g, s = this.m.stake; let cash = 0; if (won) { cash = s * 2; g.earn(cash, L('Street duel', 'Sokak düellosu'), 'race'); } g.career.xp(won ? 50 + this.m.level * 40 : 12); this.m.done?.(won); g.missions.endEvent({ m: this.m, title: won ? L('You win', 'Kazandın') : L('Beaten', 'Kaybettin'), good: won, medal: won ? 3 : 0, cash, note: won ? '' : L(`Stake lost: ${fmtMoney(s)}`, `Kaybedilen bahis: ${fmtMoney(s)}`) }); }
  hud() { const c = this.c, d = this.u - c.u; return { title: c.name, big: d >= 0 ? '1/2' : '2/2', sub: `${fmtTime(this.a.time)} · ${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(0)} m`, prog: clamp01(this.u / this.R.len) }; }
}
/* ---------- convoy ---------- */
export class Convoy extends RoadRun {
  begin() {
    const g = this.g, m = this.m; this.R = m.route; this.start(70); this.thin(); this.a.type = 'convoy'; m.crew.forEach((q, i) => { const front = i < Math.ceil(m.crew.length / 2), u = front ? 88 + (Math.ceil(m.crew.length / 2) - 1 - i) * 16 : 54 - (i - Math.ceil(m.crew.length / 2)) * 16, c = g.traffic.addRacer(q.car, q.col, this.R, u, 1.9, { top: 23, acc: 2.4, grip: 0.4 }); c.home = c.want = 1.9; c.name = q.n; c.front = front; c.gapTo = u - 70; c.hold = false; this.a.racers.push(c); }); this.coh = 1; this.sum = 0; this.n = 0; g.nav.fixed = this.R.p.filter((_, i) => i % 2 === 0); this.a.gates = [this.R.len - 8]; this.a.gate = 0; g.missions.placeGates(); g.ui.toast(L('Convoy', 'Konvoy'), L('Stay close to the car ahead and do not overtake', 'Öndeki araca yakın kal ve sollama'));
  }
  update(dt) {
    const g = this.g, a = this.a; a.time += dt; this.track(dt); let ahead = 1e9; for (const c of a.racers) { if (c.state !== 'race') continue; const want = this.u + c.gapTo, e = want - c.u; c.vmax = c.front ? clamp(15 + e * 0.35 + (c.u < want + 60 ? 4 : 0), 5, 24) : clamp(g.player.ph.speed + e * 0.4, 0, 32); if (c.front) ahead = Math.min(ahead, c.u - this.u); }
    const good = ahead > 5 && ahead < 45 && this.d < 14, x = good ? 1 : ahead < 0 ? 0 : clamp01(1 - (ahead - 45) / 70); this.coh += (x - this.coh) * Math.min(1, dt * 0.6); this.sum += this.coh * dt; this.n += dt; g.ui.warn(this.lost > 3 ? L('You lost the convoy. Press R', 'Konvoyu kaybettin. R’ye bas') : ahead < 0 ? L('Fall in behind the leader', 'Öncünün arkasına geç') : ahead > 60 ? L('Close the gap', 'Mesafeyi kapat') : ''); if (this.u >= this.R.len - 10) this.finish(); else if (g.player.ph.cond <= 0.02 || a.time > this.R.len / 5) this.finish(true);
  }
  finish(bad) { const g = this.g, k = bad ? 0 : this.sum / Math.max(1, this.n), md = k > 0.85 ? 3 : k > 0.65 ? 2 : k > 0.4 ? 1 : 0, cash = Math.round((this.R.len * 0.35 * k * (md ? 1 : 0)) / 10) * 10; if (cash) g.earn(cash, L('Convoy', 'Konvoy'), 'drive'); g.career.xp(20 + md * 30); this.m.done?.(md); g.missions.endEvent({ m: this.m, title: md ? L('Arrived together', 'Birlikte vardınız') : L('The convoy broke up', 'Konvoy dağıldı'), medal: md, good: md > 0, cash, note: `${L('Cohesion', 'Uyum')} ${Math.round(k * 100)}% · ${(this.R.len / 1000).toFixed(1)} km` }); }
  hud() { return { title: L('Convoy', 'Konvoy'), big: `${Math.round(this.coh * 100)}%`, sub: `${L('Cohesion', 'Uyum')} · ${((this.R.len - this.u) / 1000).toFixed(1)} km`, prog: clamp01(this.u / this.R.len) }; }
}
// The stranded driver's car goes on your trailer: the normal trailer job with its own reward.
export const rescueJob = (g, at, car, col) => { const to = g.help.goal('tow'), r = g.world.net.route(at[0], at[2], to.x, to.z); let len = 0; for (let i = 1; i < r.length; i++) len += Math.hypot(r[i][0] - r[i - 1][0], r[i][2] - r[i - 1][2]); len = Math.max(500, len); const m = { id: 'rescue', type: 'haul', lv: 1, rescue: true, load: [car, col], name: ['Recovery job', 'Kurtarma işi'], reward: [Math.round(260 + len * 0.12), Math.round(420 + len * 0.2), Math.round(650 + len * 0.32)], len, stops: [[at[0], at[1], at[2]], [to.x, to.y, to.z]], x: at[0], y: at[1], z: at[2] }; g.missions.haulTimes(m); m.target = m.target.map((t) => t + 40); return m; };
