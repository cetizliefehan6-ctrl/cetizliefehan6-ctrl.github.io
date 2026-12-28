// The car's computer: trip figures, tyre pressures and temperatures, self-diagnosis, sprint times. One set of pages for the dashboard screen, the display on top of the road, and the phone.
import { L, lang } from './config.js';
import { SERVICE_KM } from './maintenance.js';
import { FLAT, NAMES } from './tyres.js';
import { live } from './surusekrani.js';
import { clamp, clamp01, damp } from './util.js';

const F = (p, w = 600) => `${w} ${p}px "Barlow Condensed", "Arial Narrow", sans-serif`;
export const PAGES = ['map', 'trip', 'tyres', 'health', 'perf', 'live'];
export const heat = (t, win) => (t < win[0] ? '#6fb8ff' : t > win[1] + 25 ? '#ff4a36' : t > win[1] ? '#ffb02e' : '#7ddc8a');
export class Trip {
  constructor(game) { this.g = game; this.page = 0; this.hud = 0; this.inst = 0; this.run = null; this.best = {}; this.last = {}; this.f0 = null; this.gx = this.gz = 0; this.peakG = 0; }
  get rec() { return this.g.rec.trip; }
  get mph() { return this.g.settings.units === 'mph'; }
  // A new car, or the same one rebuilt: nothing measured so far may leak into it.
  reset(all = false) { this.f0 = null; this.run = null; this.inst = 0; if (all) { this.best = {}; this.last = {}; this.peakG = 0; } }
  clear() { Object.assign(this.rec, { d: 0, t: 0, f: 0 }); this.g.save.save(); }
  update(dt) {
    const p = this.g.player, ph = p.ph, r = this.rec, sp = ph.speed; if (this.g.onFoot) { this.f0 = null; return; } if (this.id !== p) { this.reset(this.car !== this.g.rec); this.id = p; this.car = this.g.rec; } r.d += sp * dt; if (sp > 0.5) r.t += dt; if (this.f0 !== null && ph.fuel < this.f0) { const u = this.f0 - ph.fuel; r.f += u; this.inst = damp(this.inst, sp > 2 ? Math.min(99, (u / (sp * dt)) * 1e5) : 0, 1.6, dt); } this.f0 = ph.fuel;
    const a = ph.accel; this.gx = damp(this.gx, a.x / 9.81, 8, dt); this.gz = damp(this.gz, a.z / 9.81, 8, dt); this.peakG = Math.max(this.peakG, Math.min(3, Math.hypot(this.gx, this.gz)));
    // Sprints time themselves from every standing start.
    if (sp < 0.4) this.run = { t: 0, d: 0 }; else if (this.run) { const q = this.run, v = sp * 3.6; q.t += dt; q.d += sp * dt; if (ph.throttle < 0.2 && q.t > 0.6) this.run = null; const hit = (k) => { if (q[k]) return; q[k] = this.last[k] = q.t; if (!this.best[k] || q.t < this.best[k]) this.best[k] = q.t; }; if (v >= 100) hit('a'); if (v >= 200) hit('b'); if (q.d >= 402.3) { hit('q'); this.run = null; } if (q.t > 60) this.run = null; }
  }
  // Average use in litres per 100 km, and how far the tank will go.
  get avg() { const r = this.rec; return r.d > 300 ? (r.f / r.d) * 1e5 : 0; }
  get range() { const ph = this.g.player.ph, a = this.avg || 18 * ph.D.fuelK; return (ph.fuel / a) * 100; }
  dist(km, n = 1) { return this.mph ? `${(km / 1.609).toFixed(n)} mi` : `${km.toFixed(n)} km`; }
  use(l) { return l < 0.1 ? '–' : this.mph ? `${(235.2 / l).toFixed(1)} mpg` : `${l.toFixed(1)} L`; }
  // What the car would write into its fault memory: 2 stop, 1 soon.
  faults() {
    const g = this.g, ph = g.player.ph, r = g.rec, m = g.maint, o = [], add = (k, t) => o.push({ k, t }); ph.tyres.st.p.forEach((p, i) => { if (p < FLAT) add(2, L(`Flat tyre, ${NAMES[i][0]}`, `Lastik inik, ${NAMES[i][1]}`)); else if (ph.tyres.st.l[i] > 0) add(2, L(`Losing air, ${NAMES[i][0]}`, `Hava kaçırıyor, ${NAMES[i][1]}`)); }); if (ph.temp > 112) add(2, L('Engine too hot', 'Motor hararet yaptı')); if (ph.eng < 0.4) add(ph.eng < 0.2 ? 2 : 1, L('Engine worn', 'Motor yıprandı')); if (ph.cond < 0.35) add(2, L('Heavy body damage', 'Kaporta ağır hasarlı')); else if (ph.cond < 0.7) add(1, L('Body damage', 'Kaporta hasarlı')); if (m.due(r)) add(1, L('Service due', 'Bakım zamanı geldi')); if (ph.tread < 0.22) add(ph.tread < 0.08 ? 2 : 1, L('Tyres worn', 'Lastikler aşındı')); if (ph.fuel < ph.s.tank * 0.12) add(1, L('Low fuel', 'Yakıt azaldı')); if (ph.wheels.some((w) => w.temp > ph.tt.win[1] + 25)) add(1, L('Tyres overheating', 'Lastikler aşırı ısındı')); return o.sort((a, b) => b.k - a.k);
  }
  next(inCar) { if (inCar) this.page = (this.page + 1) % PAGES.length; else this.hud = (this.hud + 1) % PAGES.length; }
  /* ---------- drawing: x is any 2D context, the page fills X, Y, W, H ---------- */
  draw(x, k, X, Y, W, H) {
    const g = this.g, ph = g.player.ph, r = g.rec, u = Math.min(H / 176, W / 236); x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.translate(X, Y); x.textBaseline = 'alphabetic'; const tx = (t, a, b, s, c = '#f3f5f6', w = 600, al = 'left') => { x.font = F(s * u, w); x.fillStyle = c; x.textAlign = al; x.fillText(t, a, b); }, soft = '#9aa3a9', M = 14 * u, title = (t) => tx(t, M, 24 * u, 16, soft, 600), row = (i, t, v, c) => { const y = (i * 21 + 76) * u; tx(t, M, y, 15, soft, 500); tx(v, W - M, y, 17, c || '#f3f5f6', 600, 'right'); };
    if (k === 'live') live(x, g, W, H);
    if (k === 'trip') { title(L('Trip', 'Yol bilgisayarı')); const q = this.rec, h = Math.floor(q.t / 3600), m = Math.floor(q.t / 60) % 60; tx(this.dist(q.d / 1000), M, 54 * u, 32, '#fff', 700); tx(h ? `${h}:${String(m).padStart(2, '0')} ${L('h', 'sa')}` : `${m} ${L('min', 'dk')}`, W - M, 52 * u, 20, '#d5dadd', 600, 'right'); const v = q.t > 5 ? (q.d / q.t) * 3.6 : 0; row(0, L('Average speed', 'Ortalama hız'), this.mph ? `${Math.round(v / 1.609)} mph` : `${Math.round(v)} km/h`); row(1, L('Average use', 'Ortalama tüketim'), this.use(this.avg)); row(2, L('Use now', 'Anlık tüketim'), this.use(this.inst)); row(3, L('Range', 'Menzil'), this.dist(this.range, 0), this.range < 40 ? '#ffb02e' : ''); row(4, L('Odometer', 'Kilometre'), this.dist(r.dist / 1000)); }
    if (k === 'tyres') {
      title(`${L('Tyres', 'Lastikler')} · ${L(...ph.tt.name)}`); const cx = W / 2, win = ph.tt.win; x.strokeStyle = '#4a535a'; x.lineWidth = 2 * u; x.beginPath(); x.roundRect(cx - 21 * u, 40 * u, 42 * u, 118 * u, 14 * u); x.stroke(); x.beginPath(); x.moveTo(cx - 15 * u, 72 * u); x.lineTo(cx + 15 * u, 72 * u); x.moveTo(cx - 14 * u, 132 * u); x.lineTo(cx + 14 * u, 132 * u); x.stroke();
      ph.wheels.forEach((w, i) => { const s = i % 2 ? 1 : -1, y = (i < 2 ? 46 : 114) * u, c = w.flat ? '#ff4a36' : heat(w.temp, win), a = cx + s * 40 * u, al = s < 0 ? 'right' : 'left', psi = Math.round(w.hot), tr = ph.tyres.st.w[i]; x.fillStyle = c; x.fillRect(cx + s * 21 * u - (s < 0 ? 8 * u : 0), y, 8 * u, 30 * u); tx(w.flat ? L('FLAT', 'İNİK') : `${psi} psi`, a, y + 14 * u, 21, w.flat || ph.tyres.st.l[i] > 0 ? '#ff6a55' : '#fff', 700, al); tx(`${Math.round(w.temp)}°`, a, y + 31 * u, 16, c, 600, al); x.fillStyle = '#2a3137'; const bw = 44 * u, bx = s < 0 ? a - bw : a; x.fillRect(bx, y + 37 * u, bw, 4 * u); x.fillStyle = tr < 0.22 ? '#ff4a36' : '#cfd5d8'; x.fillRect(bx, y + 37 * u, bw * tr, 4 * u); });
    }
    if (k === 'health') { title(L('Vehicle check', 'Araç kontrolü')); const f = this.faults(), bar = (i, t, v, c) => { const y = (i * 20 + 82) * u; tx(t, M, y, 15, soft, 500); x.fillStyle = '#2a3137'; x.fillRect(W * 0.5, y - 8 * u, W * 0.5 - M, 6 * u); x.fillStyle = c || (v < 0.3 ? '#ff4a36' : '#cfd5d8'); x.fillRect(W * 0.5, y - 8 * u, (W * 0.5 - M) * clamp01(v), 6 * u); }; if (f.length) { const q = f[Math.floor(performance.now() / 2600) % f.length]; x.fillStyle = q.k > 1 ? '#ff4a36' : '#ffb02e'; x.beginPath(); x.arc(M + 7 * u, 48 * u, 7 * u, 0, 7); x.fill(); tx('!', M + 7 * u, 53 * u, 14, '#190500', 700, 'center'); tx(q.t, M + 22 * u, 54 * u, 20, '#fff', 600); if (f.length > 1) tx(`${f.length}`, W - M, 24 * u, 16, '#ffb02e', 700, 'right'); } else tx(L('All systems fine', 'Her şey yolunda'), M, 54 * u, 22, '#7ddc8a', 600); bar(0, L('Engine', 'Motor'), ph.eng); bar(1, L('Bodywork', 'Kaporta'), ph.cond); bar(2, L('Tyres', 'Lastik'), ph.tread); bar(3, L('Oil', 'Yağ'), 1 - Math.min(1, g.maint.since(r) / SERVICE_KM)); bar(4, `${L('Heat', 'Isı')} ${Math.round(ph.temp)}°`, (ph.temp - 40) / 90, ph.temp > 112 ? '#ff4a36' : ph.temp < 70 ? '#6fb8ff' : '#cfd5d8'); }
    if (k === 'perf') { title(L('Performance', 'Performans')); const R = 50 * u, cx = W - M - R, cy = 92 * u; x.strokeStyle = '#3a4248'; x.lineWidth = 1.5 * u; for (const q of [0.5, 1]) { x.beginPath(); x.arc(cx, cy, R * q, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(cx - R, cy); x.lineTo(cx + R, cy); x.moveTo(cx, cy - R); x.lineTo(cx, cy + R); x.stroke(); x.fillStyle = '#ff5a3c'; x.beginPath(); x.arc(cx + clamp(-this.gx / 1.5, -1, 1) * R, cy + clamp(this.gz / 1.5, -1, 1) * R, 6 * u, 0, 7); x.fill(); tx(`${Math.hypot(this.gx, this.gz).toFixed(2)} g`, cx, 162 * u, 17, '#fff', 600, 'center'); const T = Math.max(0, ph.engineT || 0), hp = (T * ph.rpm) / 7023.5; tx(`${Math.round(hp)} ${L('hp', 'bg')}`, M, 56 * u, 28, '#fff', 700); tx(`${Math.round(T)} Nm`, M, 78 * u, 18, soft, 600); const s = (i, t, k2) => { const y = (106 + i * 22) * u; tx(t, M, y, 15, soft, 500); tx(this.best[k2] ? this.best[k2].toFixed(2) : '–', M + 98 * u, y, 18, '#fff', 600, 'right'); }; s(0, '0–100', 'a'); s(1, '0–200', 'b'); s(2, L('1/4 mile', '1/4 mil'), 'q'); }
    x.restore();
  }
}
void lang;
