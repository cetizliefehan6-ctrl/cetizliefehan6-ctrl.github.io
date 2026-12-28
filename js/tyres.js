// Four living tyres: surface and core temperature, pressure that follows the heat, tread, slow leaks and flats. Everything here feeds the grip the physics uses.
import { TIRES } from './config.js';
import { clamp, clamp01, damp, lerp, smoothstep } from './util.js';

export const FLAT = 9, ATM = 14.7;
export const newTyres = () => ({ p: [33, 33, 33, 33], w: [1, 1, 1, 1], l: [0, 0, 0, 0] });
export function cleanTyres(r, tread = 1) { const o = newTyres(), num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d); for (let i = 0; i < 4; i++) { o.p[i] = num(r?.p?.[i], 0, 60, 33); o.w[i] = num(r?.w?.[i], 0, 1, tread); o.l[i] = num(r?.l?.[i], 0, 5, 0); } return o; }
export const NAMES = [['front left', 'sol ön'], ['front right', 'sağ ön'], ['rear left', 'sol arka'], ['rear right', 'sağ arka']];
export class Tyres {
  // ph: the physics body with its four wheels; st: the saved state, changed in place.
  constructor(ph, st) { this.ph = ph; this.st = st; this.t = 0; this.news = []; for (const w of ph.wheels) { w.ts = w.tc = 24; w.hot = 33; w.gk = 1; w.wg = 1; w.ap = 1; w.res = 1; w.sag = 0.008; w.heat = w.work = w.wear = 0; } this.look(24); }
  // Cars that have been standing start with cold tyres.
  look(air) { this.ph.wheels.forEach((w) => { w.ts = w.tc = air; }); this.apply(); }
  get tread() { const w = this.st.w; return (w[0] + w[1] + w[2] + w[3]) / 4; }
  fresh() { this.st.w.fill(1); this.st.l.fill(0); this.inflate(); }
  inflate() { const D = this.ph.D.press; for (let i = 0; i < 4; i++) this.st.p[i] = D[i < 2 ? 0 : 1]; this.apply(); }
  patch() { this.st.l.fill(0); this.inflate(); }
  leak(i, k = 0.35) { const s = this.st; if (s.l[i] > 0 || this.ph.god) return; s.l[i] = k; this.news.push(i); }
  get flat() { return this.st.p.some((p) => p < FLAT); }
  get hurt() { return this.st.l.some((l) => l > 0) || this.flat; }
  // Turns the present state into the factors the tyre model reads.
  apply() {
    const ph = this.ph, T = ph.tt, st = this.st, [lo, hi] = T.win; ph.wheels.forEach((w, i) => {
      const t = w.ts * 0.6 + w.tc * 0.4, p = st.p[i], hot = (w.hot = Math.max(0, ((p + ATM) * (273 + w.tc)) / 293 - ATM)), x = (hot - T.psi) / T.psi, tr = st.w[i], flat = p < FLAT; w.temp = t; w.flat = flat; w.kT = 1 - T.cold * clamp01((lo - t) / 45) - 0.16 * clamp01((t - hi) / 45); w.kP = clamp(1 - 1.1 * x * x, 0.72, 1); w.gk = w.kT * w.kP * lerp(0.84, 1, smoothstep(0, 0.45, tr)) * (flat ? 0.6 : 1); w.wg = lerp(0.82, 1, smoothstep(0, 0.5, tr)) * (1 - 0.1 * clamp01(-x)); w.ap = 1 + 0.4 * clamp01(-x * 1.4) - 0.08 * clamp01(x * 2); w.tr = tr; w.res = 1 + 1.6 * clamp01(-x * 1.4) ** 1.5 - 0.15 * clamp01(x * 2) + (flat ? 7 : 0); w.loose = 0.07 * clamp01(-x * 1.5); w.sag = lerp(Math.min(0.06, ph.sideH), 0.007, smoothstep(2, 32, hot));
    });
  }
  update(dt, air, wet) {
    const ph = this.ph, st = this.st, T = ph.tt, god = ph.god, sp = ph.speed; this.t += dt; if (this.t < 0.1) return; const h = this.t; this.t = 0; const K = h * 2.4, best = 1 - 0.12 * ph.up.tires;
    ph.wheels.forEach((w, i) => {
      const q = (w.heat / h) * 0.2, r = (w.work / h) * 0.012 * w.res, hc = (10 + 3 * sp) * (1 + 2.2 * wet * (w.hit ? 1 : 0.2)); w.heat = w.work = 0; w.ts += K * ((q - (w.ts - w.tc) * 120 - (w.ts - air) * hc) / 2200); w.ts = clamp(w.ts, air - 2, 210); w.tc += K * (((w.ts - w.tc) * 120 + r) / 9000); w.tc = clamp(w.tc, air - 2, 170);
      if (!god) { const x = Math.abs(w.hot - T.psi) / T.psi, over = clamp01((w.temp - T.win[1]) / 40); st.w[i] = Math.max(0, st.w[i] - w.wear * T.wear * best * (1 - 0.45 * wet) * (1 + 1.2 * x) * (1 + 1.6 * over)); if (st.l[i] > 0) st.p[i] = Math.max(0, st.p[i] - st.l[i] * h); if (w.knock > 0 && Math.random() < 0.05 * (1 + clamp01(-(w.hot - 26) / 14))) this.leak(i, 0.3 + Math.random() * 0.5); if (st.w[i] < 0.03 && sp > 24 && w.hit && Math.random() < h * 0.006) this.leak(i, 6); } w.wear = 0; w.knock = 0;
    }); this.apply(); ph.tread = this.tread;
  }
  // A crash can cut the nearest tyre. x to the right, f forwards, both from -1 to 1.
  hit(dv, x, f) { if (dv < 6.5 || this.ph.god || Math.random() > 0.22) return; this.leak((f > 0 ? 0 : 2) + (x > 0 ? 1 : 0), 1 + Math.random() * 4); }
}
void TIRES; void damp;
