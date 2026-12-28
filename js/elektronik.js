// The electronic helpers of a car, as control loops that only ever work on what a real car can reach: the brake pressure of each wheel, the torque of the engine
// and the clutches between the axles. None of them adds grip, so on ice they have no more to work with than the tyres give them.
import { VEHICLES } from './config.js';
import { EQUIP_NEW } from './arrivals.js';
import { MOTO_EQUIP } from './motoData.js';
import { clamp, clamp01, lerp, smoothstep } from './util.js';

/* What each car left the factory with. abs, ebd, tcs traction control, esp, sport: esp has a sport level, off: esp can be switched off, hsa hill start, hold: stays put by itself,
   cc cruise control, acc keeps its distance, aeb brakes by itself, hdc hill descent, dl differential locks (1 rear, 2 front, 4 centre), kind of all-wheel drive, two: can be driven on the rear wheels alone,
   year decides about the calm driving modes, race whether a track mode suits it. */
const MODERN = { abs: 1, ebd: 1, tcs: 1, esp: 1, sport: 1, off: 1, hsa: 1, hold: 1, cc: 1, acc: 1, aeb: 1 }, PLAIN = { abs: 1, ebd: 1, tcs: 1, esp: 1, off: 1, hsa: 1, cc: 1 };
export const EQUIP = {
  m3: { ...PLAIN, sport: 1, race: 1, year: 2008 }, m340: { ...MODERN, awd: 'clutch', year: 2020 }, cls: { ...MODERN, race: 1, year: 2012 }, cayenne: { ...MODERN, hdc: 1, dl: 5, awd: 'clutch', year: 2020 }, rs7: { ...MODERN, awd: 'torsen', race: 1, year: 2021 },
  g63: { ...MODERN, hdc: 1, dl: 7, awd: 'low', year: 2020 }, m4: { ...MODERN, acc: 0, hold: 0, race: 1, year: 2023 }, rs6: { ...MODERN, awd: 'torsen', race: 1, year: 2022 }, gls: { ...MODERN, hdc: 1, dl: 4, awd: 'fixed', year: 2021 }, spyder: { ...PLAIN, sport: 1, race: 1, year: 2023 },
  m5: { ...MODERN, awd: 'clutch', two: 1, race: 1, year: 2024 }, s: { ...MODERN, awd: 'fixed', year: 2015 }, c7: { ...PLAIN, sport: 1, race: 1, year: 2014 }, e46: { ...PLAIN, hsa: 0, ebd: 1, year: 2003 }, ae86: { year: 1985, race: 1 }, pgt: { abs: 1, year: 1995 }, astra: { ...PLAIN, year: 2012 },
  p930: { year: 1978, race: 1 }, r34: { abs: 1, awd: 'clutch', year: 1999, race: 1 }, p570: { ...PLAIN, sport: 1, race: 1, year: 2016 }, sl3: { year: 1955 }, mini: { year: 1968 }, f500: { year: 1968 }, beetle: { year: 1967 }, giulia: { year: 1965 }, ken: { year: 1973, race: 1 }, z280: { year: 1977, race: 1 }, mx5: { year: 1990, race: 1 }, civic: { ...PLAIN, hold: 1, year: 2016 }, nsx: { abs: 1, tcs: 1, cc: 1, year: 1990, race: 1 }, passat: { ...MODERN, year: 2016 },
  golf: { ...MODERN, awd: 'hang', race: 1, year: 2021 }, golfb: { ...MODERN, awd: 'hang', race: 1, year: 2024 }, e60: { ...PLAIN, sport: 1, race: 1, year: 2006 }, ...MOTO_EQUIP, ...EQUIP_NEW,
};
export const equip = (id) => EQUIP[id] || PLAIN;
/* How the axles are joined: `free` is the difference in wheel speed the coupling lets through before it bites, `k` how hard it then holds. */
export const AXLES = { torsen: { free: 0.05, k: 0.34 }, clutch: { free: 0.035, k: 0.4 }, hang: { free: 0.03, k: 0.36 }, fixed: { free: 0.08, k: 0.2 }, low: { free: 0.06, k: 0.24 } };
export const DRIVES = { fwd: ['FWD', 'Önden çekiş (FWD)'], rwd: ['RWD', 'Arkadan itiş (RWD)'], awd: ['AWD', 'Dört çeker (AWD)'], '4wd': ['4WD', 'Arazi tipi dört çeker (4WD)'] };
export const driveOf = (id) => (VEHICLES[id].drive === 'awd' && equip(id).awd === 'low' ? '4wd' : VEHICLES[id].drive);

// The choices kept with every car.
export const newEl = () => ({ esp: 2, abs: 1, tcs: 2, hsa: 1, aeb: 1, gap: 2, awd: 0, lock: 0, hdc: 0, v: 0, ind: { eng: 1, box: 1, str: 1, sus: 1, esp: 2, tcs: 2, awd: 0 } });
export function cleanEl(r) { const o = newEl(), num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? clamp(Math.round(v), a, b) : d); if (r && typeof r === 'object') { for (const [k, b] of [['esp', 2], ['abs', 1], ['tcs', 2], ['hsa', 1], ['aeb', 1], ['gap', 3], ['awd', 2], ['lock', 7], ['hdc', 1], ['v', 1]]) o[k] = num(r[k], 0, b, o[k]); for (const k of ['wc', 'ebc', 'qs', 'sus']) if (r[k] === 0) o[k] = 0; for (const [k, b] of [['eng', 2], ['box', 2], ['str', 2], ['sus', 2], ['esp', 2], ['tcs', 2], ['awd', 2]]) o.ind[k] = num(r.ind?.[k], 0, b, o.ind[k]); } return o; }

const HOLD = 0.7; // seconds a warning lamp keeps blinking after the last intervention
export class Electronics {
  constructor(ph) {
    this.ph = ph; this.q = equip(ph.id); this.s = newEl(); this.pb = [1, 1, 1, 1]; this.tb = [0, 0, 0, 0]; this.bt = [0, 0, 0, 0]; this.cut = 1; this.foot = 1; this.pedal = 1; this.req = 0; this.want = 0; this.held = 0; this.heldT = 0; this.lamp = { esp: 0, abs: 0, tcs: 0, hdc: 0, aeb: 0 }; this.run = { esp: 0, abs: 0, tcs: 0 }; this.pulse = 0; this.hdcV = 10 / 3.6; this.force = {}; this.muE = 1; this.Mz = 0; this.under = false; this.bT = [40, 40, 40, 40]; /* disc temperatures */
  }
  // The level a system really works at: what is fitted, what is chosen, what the admin forces.
  lv(k) { const f = this.force[k]; if (f !== undefined) return f; if (!this.q[k]) return 0; const v = this.s[k]; return v === undefined ? 1 : k === 'esp' && v === 1 && !this.q.sport ? 2 : v; }
  has(k) { return !!this.q[k]; }
  get lock() { return this.force.lock ?? ((this.q.dl || 0) & this.s.lock); }
  get drive() { return this.force.drive || (this.q.two && this.s.awd === 2 ? 'rwd' : this.ph.s.drive); }
  get split() { const ph = this.ph, s = ph.s, b = s.drive === 'awd' ? s.split : 0.42; return this.s.awd === 1 && s.drive === 'awd' ? b * 0.72 : b; }
  reset() { this.pb.fill(1); this.tb.fill(0); this.bt.fill(0); this.held = this.heldT = this.req = 0; this.cut = this.foot = this.pedal = 1; for (const k in this.lamp) this.lamp[k] = 0; for (const k in this.run) this.run[k] = 0; }
  // Lights a lamp only when a system has really worked for a moment, not at every pebble.
  note(k, on, dt) { this.run[k] = on ? Math.min(0.2, this.run[k] + dt) : Math.max(0, this.run[k] - dt * 2); if (this.run[k] > 0.045) this.lamp[k] = HOLD; }
  /* Works out the brake torque of the four wheels and what is left of the engine's, from what the wheels did in the last step.
     o: fv speed ahead, yr yaw rate, steer wanted, drv driven wheels, Td engine torque at the wheels, slide drift help, help the driver's own skill (0 to 2) */
  step(dt, o) {
    const ph = this.ph, W = ph.wheels, s = ph.s, Rw = s.wheelR, v = Math.abs(o.fv), abs = this.lv('abs'), esp = this.lv('esp'), tcs = this.lv('tcs'), help = o.help; for (const k in this.lamp) this.lamp[k] = Math.max(0, this.lamp[k] - dt);
    let N = 0, mu = 0; for (const w of W) { N += w.load; mu += (w.mu1 ?? 1) * w.load; } this.muE = N > 1 ? mu / N : 1; this.tb.fill(0);
    /* the pedal, or whoever presses it for the driver */
    const P = Math.max(ph.brake, this.req, this.held), T = ph.brakeT * (ph.brkK ?? 1) * P * lerp(0.6, 1, ph.cond) * (ph.god ? 1 : this.fade()), NF = W[0].load + W[1].load, NR = W[2].load + W[3].load; let front = s.bias; if (this.q.ebd && NF + NR > 1) front = lerp(s.bias, clamp((NF / (NF + NR)) * 1.03, 0.5, 0.88), 0.6);
    this.stab(dt, o, esp, v); this.traction(dt, o, tcs, help); let work = false, kmax = 0; const lo = abs && v > 1.6 ? Math.min(this.pb[2], this.pb[3]) : 1, E0 = this.ease;
    for (let i = 0; i < 4; i++) {
      const w = W[i]; let t = T * (w.front ? front : 1 - front) * 0.5; if (E0 && P > 0.05 && (i & 1) === E0.s) t = Math.max(t * 0.12, Math.min(t, (w.mu1 ?? 1) * w.load * Rw) - E0.f * (w.front ? 0.75 : 0.25)); t += this.tb[i]; const k = w.hit && w.vl !== undefined ? Math.max(0, ((w.vl - w.w * Rw) * Math.sign(w.vl || 1)) / Math.max(1e-3, Math.abs(w.vl - w.w * Rw))) * Math.abs(w.sx) : 0; if (t > 20) kmax = Math.max(kmax, k);
      if (abs && v > 1.6) { const to = clamp(1 - (k - 1.02) * 1.75, 0.05, 1); this.pb[i] += clamp(to - this.pb[i], -26 * dt, 11 * dt); if (t > 200 && this.pb[i] < 0.86) work = true; } else this.pb[i] = Math.min(1, this.pb[i] + 8 * dt);
      this.bt[i] = t * (w.front ? this.pb[i] : Math.min(this.pb[i], Math.max(lo, this.pb[i] * 0.45))); /* the rear wheels follow the one that grips less */
    }
    /* without the system a practised foot eases off by itself, all four wheels at once and later */
    if (!abs && help === 2 && P > 0.1 && v > 1.6) this.foot += clamp(clamp(1 - (kmax - 1) * 1.2, 0.2, 1) - this.foot, -11 * dt, 3.6 * dt); else this.foot = Math.min(1, this.foot + 4 * dt); if (this.foot < 1) for (let i = 0; i < 4; i++) this.bt[i] *= this.foot;
    for (let i = 0; i < 4; i++) { const air = ph.air0 ?? 20, D = this.bT; D[i] += ((this.bt[i] * Math.abs(W[i].w)) / (Math.sqrt(s.mass) * 128)) * dt - (D[i] - air) * (0.006 + v * 0.0011) * dt; }
    this.note('abs', work && P > 0.05, dt); this.pulse = work ? this.pulse + dt : 0; return this.bt;
  }
  // Pads lose their bite when the discs glow.
  fade() { const t = Math.max(...this.bT); return t < 480 ? 1 : lerp(1, 0.62, smoothstep(480, 820, t)); }
  // Compares where the steering points with where the car turns, and brakes single wheels until they agree again.
  stab(dt, o, lv, v) {
    this.Mz = 0; this.ease = null; const ph = this.ph; let act = false; if (!lv || v < 4.2 || o.air || o.fv < 0) { this.eCut = 1; this.note('esp', false, dt); return; }
    const M = ph.M, W = ph.wheels, s = ph.s, soft = this.muE < 0.5, lim = (this.muE * 9.81 * 0.96) / Math.max(v, 5), want = clamp((-o.fv * Math.tan(ph.steer)) / s.wb / (1 + v * v * 0.0011), -lim, lim), e = want - o.yr, B = ph.beta, ab = Math.abs(B), db = (lv === 2 ? (soft ? 0.05 : 0.07) : 0.24) + M.loose * (lv === 2 ? 0.12 : 0.5), b0 = (lv === 2 ? 0.085 : 0.21) + M.loose * (lv === 2 ? 0.05 : 0.3), free = (1 - o.slide) * (1 - o.hand);
    let a = Math.abs(e) > db ? (e - Math.sign(e) * db) * 7 : 0; if (ab > b0) a += -Math.sign(B) * Math.min(ab - b0, 0.4) * 13; a *= free * smoothstep(4.2, 8, v); this.under = a * o.yr >= 0 && ab < b0; if (this.under) a *= 0.75;
    if (Math.abs(a) > 0.04) {
      const M0 = a * ph.I.y, side = M0 > 0 ? -1 : 1, F = Math.abs(M0) / (Math.abs(W[0].x) || 0.75), f = side < 0 ? 0 : 1, r = f + 2, cap = (w) => Math.max(0, (w.mu1 ?? 1) * w.load * 0.9); this.Mz = M0;
      /* a car that swings out is held by its outer front wheel, one that pushes straight on is pulled round by its inner rear wheel */
      const [p, q] = this.under ? [r, f] : [f, r], F1 = Math.min(F, cap(W[p])), F2 = Math.min(F - F1, cap(W[q]) * (this.under ? 0.3 : 0.55)); this.tb[p] += F1 * s.wheelR; this.tb[q] += F2 * s.wheelR; act = F1 + F2 > ph.s.mass * 0.32;
      /* what the braked side cannot give, on ice under one half of the car, comes from letting go on the other side */
      const rest = F - F1 - F2; this.ease = rest > 60 ? { s: 1 - f, f: rest * s.wheelR } : null;
    }
    this.eCut = 1 - clamp01((Math.abs(a) - (lv === 2 ? 0.25 : 0.9)) * (this.under ? 0.5 : 0.42)) * 0.92; this.note('esp', act || (this.eCut < 0.8 && ph.throttle > 0.2), dt);
  }
  // Wheelspin costs time and direction: the engine gives less, and a wheel that spins alone is braked so that its partner can pull.
  traction(dt, o, lv, help) {
    const ph = this.ph, M = ph.M, D = o.drv; this.cut = this.eCut ?? 1; let work = false; if (ph.throttle > 0.08 && o.hand < 0.2 && o.Td > 0 && o.fv > -0.5) {
      let k = 0, av = 0; for (const w of D) if (w.hit && w.sx > 0) { k = Math.max(k, w.sx); av += w.sx / D.length; } k = lerp(av, k, 0.35);
      if (lv && M.tc > 0) {
        const l = lerp(lv === 2 ? 1.05 : 1.7, 2.4, o.slide) + M.slip * o.bend, x0 = k - l - 0.12; this.ti = clamp((this.ti || 0) + (x0 > 0 ? x0 * 3.4 : Math.max(x0 * 2.6, -1.6)) * dt, 0, 0.93); const c = clamp(1 - (k - l) * 0.75 - this.ti, 0.035, 1); if (c < 0.93) work = true; this.cut = Math.min(this.cut, c);
        for (const w of D) { const mate = ph.wheels[ph.wheels.indexOf(w) ^ 1], x = w.sx - Math.max(mate.sx, 0.5) - (lv === 2 ? 0.45 : 1); if (w.hit && x > 0 && D.length > 1) { const t = Math.min(1, x * 0.6) * Math.abs(o.Td) / D.length * 0.8; this.tb[ph.wheels.indexOf(w)] += t; if (t > 90) work = true; } }
      } else if (help === 2 && M.tc > 0) { if (!M.slide && ph.speed > 5) k += Math.max(0, Math.abs(ph.beta) - 0.09) * 14 * (1 - o.slide) * (D[0].front ? 0 : 1); this.pedal += clamp(clamp(1 - (k - lerp(1.15, 2.4, o.slide) - M.slip * o.bend) * 0.6, 0.1, 1) - this.pedal, -7 * dt, 2.4 * dt); this.cut = Math.min(this.cut, this.pedal); } else this.pedal = 1;
    } else { this.pedal = Math.min(1, this.pedal + 3 * dt); this.ti = Math.max(0, (this.ti || 0) - 2 * dt); } this.note('tcs', work && ph.speed < 60, dt);
    /* engine braking must not lock the driven wheels on a slippery road */
    this.drag = 1; if (lv && o.Td < 0 && ph.brake < 0.05) { let k = 0; for (const w of D) if (w.hit) k = Math.max(k, -w.sx * Math.sign(w.vl || 1)); if (k > 0.8) this.drag = clamp(1 - (k - 0.8) * 1.6, 0, 1); }
  }
  /* Keeps the car where it stands on a slope until the engine can hold it, and creeps down steep ground. gy: how steeply the nose points up. */
  slope(dt, fv, gy, thr, brk, pull) {
    const ph = this.ph, st = Math.abs(gy) > 0.03, hsa = this.lv('hsa'); this.since = brk > 0.1 ? 0 : (this.since || 0) + dt; /* time since the brake was let go */ if (hsa && st && Math.abs(fv) < 0.45 && this.since < 0.35 && thr < 0.05 && ph.running) { this.held = 0.55; this.heldT = this.q.hold ? 1e9 : 2.4; } else if (this.held > 0 && brk <= 0.1) { this.heldT -= dt; const need = ph.s.mass * 9.81 * Math.abs(gy) * ph.s.wheelR; if (pull > need * 0.92 || (thr > 0.25 && pull > need * 0.6)) this.held = Math.max(0, this.held - 4 * dt); else if (this.heldT <= 0) this.held = Math.max(0, this.held - 0.5 * dt); if (!hsa || !ph.running) this.held = 0; } else if (Math.abs(fv) > 0.8) this.held = 0;
    this.req = this.want; if (this.lv('hdc') && ph.gear !== 0) { const dn = fv > 0.4 ? -gy : fv < -0.4 ? gy : 0; if (thr > 0.05) this.hdcV = clamp(this.hdcV + thr * 2.4 * dt, 1.2, 9.8); else if (brk > 0.05) this.hdcV = clamp(this.hdcV - brk * 3 * dt, 1.2, 9.8); if (dn > 0.06 && Math.abs(fv) < 14) { const x = Math.abs(fv) - this.hdcV; this.hi = clamp((this.hi || 0) + x * dt * 0.5, 0, 0.5); const b = clamp(x * 0.3 + this.hi, 0, 0.85); this.req = Math.max(this.req, b); if (b > 0.02) this.lamp.hdc = HOLD; } else this.hi = 0; }
  }
  // Clutches and locks between wheels and axles: both sides are drawn towards their common speed.
  join(drv, drive) {
    const W = this.ph.wheels, L = this.lock, M = this.ph.M, pair = (a, b, free, k) => { const d = a.w - b.w, x = Math.abs(d) - free; if (x <= 0) return; const m = Math.sign(d) * x * 0.5 * k; a.w -= m; b.w += m; }; if (L & 1 && drive !== 'fwd') pair(W[2], W[3], 0, 0.9); if (L & 2 && drive !== 'rwd') pair(W[0], W[1], 0, 0.9); if (drive !== 'awd' && drive !== '4wd') return;
    const A = AXLES[drive === '4wd' ? 'low' : this.q.awd || 'clutch'], f = (W[0].w + W[1].w) / 2, r = (W[2].w + W[3].w) / 2, d = f - r, c = L & 4 || (drive === '4wd' && this.force.drive), free = c ? 0 : 0.5 + A.free * Math.abs(r), k = c ? 0.9 : A.k * (M.join ?? 1), x = Math.abs(d) - free; if (x <= 0 || (M.front < 0.3 && !c)) return; const m = Math.sign(d) * x * 0.5 * k; W[0].w -= m; W[1].w -= m; W[2].w += m; W[3].w += m;
  }
}
