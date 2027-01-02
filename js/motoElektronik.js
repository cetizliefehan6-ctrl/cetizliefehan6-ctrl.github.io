// The electronics of motorcycles. They know how far the machine lies over, and what they may do depends on it: a tyre that holds a bend has little left for braking.
// Where a system is not fitted, a practised rider does part of its work with fingers and wrist, as long as "help" is switched on in the settings.
import { Electronics } from './elektronik.js';
import { clamp, clamp01, lerp, smoothstep } from './util.js';

/* fitted: abs 1 straight, 2 also in bends; tcs 1 plain, 2 lean-sensitive; wc wheelie control; ebc engine-brake control; qs quickshifter 1 up, 2 both ways; cbs front and rear brake linked;
   esp stability in bends; sus electronic suspension; rbw throttle by wire; cc cruise control */
const HOLD = 0.7;
export class MotoElectronics extends Electronics {
  constructor(ph) { super(ph); this.pb = [1, 1]; this.bt = [0, 0]; this.cut = 1; this.drag = 1; this.fing = [1, 1]; this.wrist = 1; this.wh = 1; this.lamp = { esp: 0, abs: 0, tcs: 0, hdc: 0, aeb: 0, wc: 0 }; this.run = { esp: 0, abs: 0, tcs: 0, wc: 0 }; this.ti = 0; this.sus = [1, 1]; }
  reset() { if (!this.fing) { super.reset(); return; } this.pb.fill(1); this.bt.fill(0); this.fing.fill(1); this.cut = this.drag = this.wrist = this.wh = 1; this.ti = 0; this.held = this.req = 0; for (const k in this.lamp) this.lamp[k] = 0; for (const k in this.run) this.run[k] = 0; }
  get drive() { return 'rwd'; }
  // Fitted systems work at the level this machine has, unless they are switched off.
  lv(k) { const f = this.force[k]; if (f !== undefined) return f; if (!this.q[k]) return 0; return this.s[k] === 0 ? 0 : this.q[k]; }
  // Torque at the front and the rear disc; `cut` and `drag` are what is left of the engine's pull and push.
  step(dt, fv, Tr) {
    const ph = this.ph, F = ph.F, R = ph.R, s = ph.s, v = Math.abs(fv), abs = this.lv('abs'), help = ph.assist, lean = Math.abs(ph.phi); for (const k in this.lamp) this.lamp[k] = Math.max(0, this.lamp[k] - dt);
    const T = ph.brakeT * (ph.brkK ?? 1) * lerp(0.6, 1, ph.cond) * (ph.god ? 1 : this.fade()), P = Math.max(ph.brake, this.req, this.want || 0), h = ph.hand, NF = F.load, NR = R.load, share = NF + NR > 1 ? clamp(NF / (NF + NR), 0.45, 0.97) : s.bias, cbs = this.q.cbs; let front = s.bias; if (abs || help || cbs) front = lerp(s.bias, share, help === 2 || abs ? 0.75 : 0.4);
    /* the linked system also squeezes the front a little when only the rear pedal is pressed */ let tF = T * front * P + (cbs ? T * 0.22 * h : 0), tR = T * (1 - front) * P + T * 0.3 * h;
    /* what is left for braking beside the side force */ const mF = F.mu1 ?? 1, mR = R.mu1 ?? 1, aD = Math.max(Math.abs(ph.aP || 0), 9.81 * Math.tan(Math.min(lean, 1.1)) * 0.84) * smoothstep(1.5, 4, v), room = (w, mu) => { const y = Math.max(Math.abs(w.fy), (s.mass * aD * (w.front ? ph.lr : ph.lf)) / s.wb) / Math.max(20, w.load); return Math.sqrt(Math.max(0.02 * mu * mu, mu * mu - y * y)) * w.load * w.R; }; if ((abs === 2 || help === 2) && v > 3 && lean > 0.12) { const k = smoothstep(0.12, 0.4, lean); const a = room(F, mF) * 0.92, b = room(R, mR) * 0.92; if (abs === 2 && tF > a * 1.02 && k > 0.3) this.note('abs', true, dt); tF = lerp(tF, Math.min(tF, a), k); tR = lerp(tR, Math.min(tR, b), k); }
    /* in a bend the lightened rear wheel must still hold its side: that caps the whole deceleration */ if ((abs === 2 || help) && v > 3 && lean > 0.05) { const mu = Math.max(0.05, Math.min(mF, mR)), top = Math.max(0.12 * mu, 9.81 - aD / mu) * (ph.lf / ph.h) * (abs === 2 || help === 2 ? 0.72 : 1) * s.mass * F.R, t = tF + tR; if (t > top) { tF *= top / t; tR *= top / t; } }
    /* the engine drags at the rear wheel as well, and both together must stay inside what it has */ this.roomR = room(R, mR); if ((abs === 2 || help === 2) && v > 1.5) tR = Math.max(0, Math.min(tR, this.roomR * 0.85 - Math.max(0, -Tr)));
    /* a rear wheel that is about to lift */ if ((abs || help) && NR < R.stat * 0.16 && P > 0.1) tF *= clamp(NR / (R.stat * 0.16), 0.25, 1);
    let work = false; for (let i = 0; i < 2; i++) { const w = i ? R : F, t = i ? tR : tF, k = w.hit && w.vl !== undefined ? Math.max(0, -w.sx * Math.sign(w.vl || 1)) : 0; if (abs && v > 1.4) { const to = clamp(1 - (k - (abs === 2 ? 1.02 - 0.35 * smoothstep(0.2, 0.7, lean) : 1.02)) * 1.9, 0.04, 1); this.pb[i] += clamp(to - this.pb[i], -30 * dt, 11 * dt); if (t > 40 && this.pb[i] < 0.86) work = true; this.fing[i] = 1; } else { this.pb[i] = Math.min(1, this.pb[i] + 8 * dt); if (help === 2 && t > 30 && v > 1.4) this.fing[i] += clamp(clamp(1 - (k - 0.95) * 1.5, 0.12, 1) - this.fing[i], -17 * dt, 4 * dt); else this.fing[i] = Math.min(1, this.fing[i] + 5 * dt); } this.bt[i] = t * this.pb[i] * this.fing[i]; }
    this.note('abs', work && P + h > 0.05, dt); this.pulse = work ? this.pulse + dt : 0;
    const air = ph.air0 ?? 20, D = this.bT; for (let i = 0; i < 2; i++) { const w = i ? R : F, j = i * 2; D[j] += ((this.bt[i] * Math.abs(w.w)) / 1500) * dt - (D[j] - air) * (0.012 + v * 0.0022) * dt; D[j + 1] = D[j]; }
    this.grip2(dt, fv, Tr, help, lean); return this.bt;
  }
  // Wheelspin, a rising front wheel, a tail that steps out, and engine braking on a slippery road.
  grip2(dt, fv, Tr, help, lean) {
    const ph = this.ph, M = ph.M, F = ph.F, R = ph.R, th = ph.throttle, tcs = this.lv('tcs'), wc = this.lv('wc'), esp = this.lv('esp'), v = ph.speed; let c = 1, work = false; const pull = th > 0.06 && Tr >= 0 && fv > -0.3 && ph.gear > 0, k = R.hit ? Math.max(0, R.sx) : 0, loose = R.surf !== 'road' && R.surf !== 'walk' && R.surf !== 'air', side = R.load > 20 ? clamp01(Math.abs(R.fy) / (Math.max(0.05, R.mu1 ?? 1) * R.load)) ** 1.5 : 0; /* how much of the rear tyre the bend already takes */
    if (pull && tcs && M.tc > 0) { const l = (tcs === 2 || help === 2 ? lerp(1.05, 0.34, side) : 1.1) + (M.slip || 0) * 0.6 + (loose ? 0.8 : 0), x = k - l; this.ti = clamp(this.ti + (x > 0 ? Math.min(x, 1) * 2.4 : Math.max(x * 5, -4)) * dt, 0, 0.92); c = clamp(1 - Math.min(x, 0.8) * 0.8 - this.ti, 0.08, 1); work = c < 0.92 && k > l; this.wrist = 1; } else { this.ti = Math.max(0, this.ti - 2 * dt); if (pull && help === 2) { const l = lerp(1.1, 0.34, side) + (loose ? 1.1 * (1 - side) : 0); this.wrist += clamp(clamp(1 - (k - l) * 0.75, 0.08, 1) - this.wrist, -9 * dt, 2.6 * dt); c = this.wrist; } else this.wrist = Math.min(1, this.wrist + 3 * dt); }
    /* both the system and a feeling wrist know about how much the tyre can take, and ask for no more than that */ this.NR = (this.NR ?? R.load) + (R.load - (this.NR ?? R.load)) * Math.min(1, dt * 22); this.capT = pull && ((tcs && M.tc > 0) || help === 2) && R.hit ? Math.max(0.05, R.mu1 ?? 1) * Math.max(this.NR, R.stat * 0.25) * R.R * Math.sqrt(Math.max(0.06, 1 - side ** 1.333)) * (loose ? 1.12 : 0.99) * (1 + 0.12 * Math.max(0, M.slip || 0)) : 0; if (this.over > 1.12 && tcs && k > 0.5) work = true;
    this.note('tcs', work && v < 70, dt);
    /* front wheel: the control lets it float, no more */ const light = F.load < F.stat * 0.12, lim = (wc === 2 ? 0.035 : 0.12) + (M.wh || 0), hand = help === 2 ? 0.03 : 0.3, want = ph.trick > 0 ? 9 : wc && M.tc > 0 ? lim : help ? hand : 9; if (pull && light && ph.nose > want - 0.03) { const x = ph.nose - want + 0.03, rate = Math.max(0, ph.body.angvel ? this.pitch() : 0); this.wh += clamp(clamp(1 - x * 7 - rate * 0.5, 0.05, 1) - this.wh, -16 * dt, 6 * dt); if (wc && this.wh < 0.85) this.lamp.wc = HOLD; } else this.wh = Math.min(1, this.wh + 3.2 * dt); c = Math.min(c, this.wh);
    /* tail out */ if (esp && v > 6 && pull) { const x = Math.abs(ph.beta) - 0.1 - (M.loose || 0) * 0.2; if (x > 0) { c = Math.min(c, clamp(1 - x * 6, 0.1, 1)); this.note('esp', true, dt); } else this.note('esp', false, dt); } else this.note('esp', false, dt);
    this.cut = c; /* the slipper clutch and engine-brake control ease the push of a shut throttle */ this.drag = 1; const back = R.hit ? Math.max(0, -R.sx * Math.sign(R.vl || 1)) : 0; if ((this.lv('ebc') || help === 2 || ph.s.slipper) && th < 0.1 && back > 0.7) this.drag = clamp(1 - (back - 0.7) * 1.8, 0.05, 1);
  }
  pitch() { const a = this.ph.body.angvel(), r = this.ph.r; return a.x * r.x + a.y * r.y + a.z * r.z; }
  // Dampers that answer to the moment: firm against diving and squatting, soft over sharp edges.
  damp(w, cv) { if (!this.lv('sus')) return 1; const ph = this.ph, i = w.front ? 0 : 1, load = clamp01((w.front ? ph.brake : ph.throttle * 0.7) + Math.abs(ph.phi) * 0.5), sharp = smoothstep(0.35, 1.1, Math.abs(cv)), to = lerp(0.72, 1.5, load) * lerp(1, 0.6, sharp); this.sus[i] = to; return to; }
  slope() {} stab() {} traction() {} join() {}
}
