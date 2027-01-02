// The helpers that look ahead: cruise control with and without distance keeping, the warning for a car in front, emergency braking. They press the same two pedals as the driver.
// Also reads the road under the wheels for the physics and passes the shudder of the brakes on to the hands.
import { L } from './config.js';
import { isMain } from './belediye.js';
import { sense } from './yuzey.js';
import { clamp, clamp01, damp, smoothstep } from './util.js';

const GAP = [0.9, 1.3, 1.8, 2.4], CALM = ['eco', 'comfort', 'normal', 'sport', 'dyn', 'snow', 'off', 'ind'];
export class Assist {
  constructor(g) { this.g = g; this.on = false; this.v = 0; this.i = 0; this.t = 0; this.front = null; this.near = null; this.warn = 0; this.close = 0; this.brakeT = 0; this.hap = 0; this.out = { throttle: 0, brake: 0, steer: 0, hand: 0, analog: false }; this.surface = null; }
  get ph() { return this.g.player.ph; }
  get acc() { return !!this.ph.E.lv('acc'); }
  stop() { this.on = false; this.i = 0; }
  reset() { this.stop(); this.front = this.near = null; this.warn = this.close = this.brakeT = 0; }
  // Cruise control: sets the present speed, or switches off.
  toggle() {
    const g = this.g, ph = this.ph, E = ph.E; if (g.onFoot) return; if (this.on) { this.stop(); g.ui.pop(L('Cruise control off', 'Hız sabitleyici kapalı'), ''); g.audio.ui('tick'); return; } if (!E.has('cc')) { g.ui.pop(ph.two ? L('This motorcycle has no cruise control', 'Bu motosiklette hız sabitleyici yok') : L('This car has no cruise control', 'Bu araçta hız sabitleyici yok'), ''); g.audio.ui('no'); return; }
    if (ph.gear < 0 || (!this.acc && ph.speed < 7.5)) { g.ui.pop(L('Works from 30 km/h', '30 km/h üzerinde çalışır'), ''); g.audio.ui('no'); return; } this.on = true; this.i = 0; this.v = clamp(Math.round((ph.speed * 3.6) / 5) * 5, 30, 250) / 3.6; g.audio.ui('check'); g.ui.pop(`${this.acc ? L('Adaptive cruise', 'Uyarlanabilir hız') : L('Cruise control', 'Hız sabitleyici')} ${Math.round(this.v * 3.6)} km/h`, '');
  }
  step(d) { if (!this.on) return; this.v = clamp(Math.round(this.v * 3.6) + d, 30, 250) / 3.6; this.g.audio.ui('tick'); }
  // What stands or drives in the car's own path: a bend is followed the way the car is turning now.
  radar() {
    const g = this.g, pl = g.player, ph = pl.ph, p = pl.pos, f = pl.fwd, r = pl.right, B = pl.model.B, v = ph.speed, w = g.weather, see = clamp(1 - Math.max(0, w.cur.fog - 0.004) * 30 - (w.q0?.snow || 0) * 0.12, 0.25, 1), far = Math.min(160, 25 + v * 4.2) * see, cur = v > 3 ? clamp(ph.body.angvel().y / v, -0.08, 0.08) : 0; let best = null, wide = null;
    const look = (x, y, z, vx, vz, len, wid, soft) => { const dx = x - p.x, dz = z - p.z, d = dx * f.x + dz * f.z; if (d < 0 || d > far + 8 || Math.abs(y - p.y) > 3) return; const s = Math.abs(dx * r.x + dz * r.z + (cur * d * d) / 2), half = (wid + B.wid) / 2, vf = vx * f.x + vz * f.z; if (vf < -1.5) return; const gap = d - (len + B.len) / 2; if (s < half - 0.12 + (soft ? 0.3 : 0) && (!best || gap < best.d)) best = { d: Math.max(0, gap), v: vf, soft }; if (!soft && s < half + 0.35 && (!wide || gap < wide.d)) wide = { d: Math.max(0, gap), v: vf }; };
    const T = g.traffic; for (const c of T.cars) if (!c.dead) look(c.x, c.y, c.z, c.vx !== undefined && c.state === 'free' ? c.vx : -Math.sin(c.yaw) * (c.v || 0), c.vz !== undefined && c.state === 'free' ? c.vz : -Math.cos(c.yaw) * (c.v || 0), c.len, c.wid, false); for (const c of T.parkedNear || []) if (c.state === 'parked') look(c.x, c.y, c.z, 0, 0, c.len || 4.5, c.wid || 1.8, false); if (v < 20) for (const q of g.peds.a) look(q.x, q.y ?? p.y, q.z, 0, 0, 0.5, 0.5, true); this.front = best; this.near = wide;
  }
  // Takes what the driver does and gives back what reaches the pedals.
  drive(inp, dt) {
    const g = this.g, ph = this.ph, E = ph.E, v = ph.speed, o = this.out; o.throttle = inp.throttle; o.brake = inp.brake; o.steer = inp.steer; o.hand = inp.hand; o.analog = inp.analog; o.lift = inp.lift || 0; E.want = 0; if (g.onFoot || !ph.running || (ph.two && !this.on)) { if (this.on) this.stop(); return o; }
    const eye = E.has('aeb') || (this.on && this.acc); this.t -= dt; if (eye && this.t <= 0) { this.t = 0.05; this.radar(); } else if (!eye) this.front = this.near = null;
    if (!ph.two) this.guard(inp, dt, v); if (this.on) this.cruise(inp, o, dt, v); return o;
  }
  // Warns first and brakes only when nothing else helps any more. Races, chases and the sharp modes are left alone.
  guard(inp, dt, v) {
    const g = this.g, ph = this.ph, E = ph.E, F = this.front, free = !E.lv('aeb') || g.missions.active || g.police?.case || !CALM.includes(g.mode.cur) || ph.gear < 0 || !!g.show.td; this.warn = Math.max(0, this.warn - dt); this.brakeT = Math.max(0, this.brakeT - dt);
    if (free || !F || v < 1.6) { if (this.brakeT > 0 && !free && v < 1.6) E.want = 0.6; this.close = 0; return; } const dv = v - Math.max(0, F.v), hold = Math.max(2.2, E.muE * 9.81), need = dv > 0 ? (dv * dv) / (2 * Math.max(0.25, F.d - 0.7)) : 0, away = Math.abs(inp.steer) > 0.45; this.close = !F.soft && v > 14 && F.d / v < 0.65 ? this.close + dt : 0;
    if (dv > 2.5 && need > hold * 0.44 && !away && inp.brake < 0.3) { if (this.warn <= 0 && !(this.beep > g.time)) { this.beep = g.time + 0.9; g.audio.ui('count'); } this.warn = 0.6; } if (dv > 1.2 && need > hold * 0.72 && !away) { if (this.brakeT <= 0) { g.ui.pop(L('Emergency braking', 'Acil frenleme'), ''); g.save.data.stats.aeb = (g.save.data.stats.aeb || 0) + 1; } this.brakeT = 0.9; this.stop(); } if (this.brakeT > 0) { E.want = 1; E.lamp.aeb = 0.7; }
  }
  cruise(inp, o, dt, v) {
    const g = this.g, ph = this.ph, E = ph.E, s = ph.s; if (inp.brake > 0.12 || inp.hand > 0.3 || (ph.two && ((ph.manual && ph.lever > 0.3) || ph.down || ph.gear === 0)) || ph.gear < 0 || (!this.acc && v < 5) || this.g.missions.locked) { this.stop(); return; } if (inp.throttle > 0.12) { this.i = 0; return; } /* the right foot always wins */
    const e = this.v - v, F = this.acc ? this.near : null; let a = clamp(e * 0.55, -2.4, 1.7); if (F) { const want = 2.6 + GAP[E.s.gap] * v, b = clamp((F.d - want) * 0.22 + (Math.max(0, F.v) - v) * 0.75, -5.5, 2); a = Math.min(a, b); if (F.v < 0.4 && F.d < 4.2 && v < 1.2) a = -1.6; } this.follow = !!F && a < e * 0.55 - 0.05;
    this.i = Math.abs(e) < 3 && !this.follow ? clamp(this.i + e * dt * 0.35, -0.9, 0.9) : damp(this.i, 0, 1, dt); const N = s.mass * (a + this.i) + 0.6 * s.cd * v * v + 0.012 * s.mass * 9.81 + s.mass * 9.81 * ph.f.y, R = Math.abs(ph.ratio()), top = R ? (ph.D.torque(Math.max(ph.rpm, 1200), Math.max(ph.spool, 0.4)) * ph.power * R * 0.91) / s.wheelR : 0; void g;
    if (N > 0) o.throttle = clamp01(top > 0 ? (N / top) ** (1 / (ph.D.pedal * ph.M.ped)) : 0); else { const eng = ((s.torque[3][1] * 0.08 * R) / s.wheelR) * smoothstep(1200, 2500, ph.rpm), b = -N - eng; if (b > 0) E.want = Math.max(E.want, clamp((b * s.wheelR) / ph.brakeT, 0, 0.8)); if (v < 0.8 && a < 0) { E.held = Math.max(E.held, 0.5); E.heldT = 1; } }
  }
  // Reads what lies under every wheel, and what the hands feel of it.
  update(dt) {
    const g = this.g, ph = this.ph, w = g.weather, n = g.street, st = n && n.dist < n.e.spec.w / 2 + 1.5, o = (this.eye ||= {}); o.ground = w.ground; o.road = st ? (isMain(n.e) ? 'main' : 'side') : null; o.bridge = st && n.e.flag[Math.min(n.e.n - 1, Math.max(0, Math.round(n.s / n.e.ds)))] === 1 ? 1.35 : 1; o.wet = ph.wet; o.air = w.air; o.shelter = w.shelter; o.test = this.surface; sense(ph, o); const ch = g.rec.chain?.on; ph.wheels.forEach((q) => { q.chain = !!ch && (ph.E.drive === 'awd' || q.front === (ph.E.drive === 'fwd')); });
    if (ch) this.chains(dt, ph); this.hap -= dt; if (ph.E.pulse > 0.03 && this.hap <= 0 && !g.onFoot) { this.hap = 0.11; g.audio.click?.(130, 0.045); if (g.settings.vib !== false) { const p = g.input.used === 'pad' && [...(navigator.getGamepads?.() || [])].find((q) => q?.vibrationActuator); if (p) p.vibrationActuator.playEffect('dual-rumble', { duration: 60, strongMagnitude: 0.15, weakMagnitude: 0.35 }).catch(() => {}); else if (g.input.used === 'touch') try { navigator.vibrate?.(9); } catch { /* not allowed */ } } }
  }
  // Snow chains hum, wear on bare tarmac and tear when they are driven fast.
  chains(dt, ph) { const g = this.g, c = g.rec.chain, v = ph.speed; if (ph.god) return; const bare = 1 - Math.min(1, (ph.snow || 0) + (ph.ice || 0)); c.w = Math.max(0, (c.w ?? 1) - dt * v * 0.000012 * (1 + bare * 6) * (1 + Math.max(0, v - 14) * 0.6)); if (v > 15.5 && !(this.tell > g.time)) { this.tell = g.time + 12; g.ui.pop(L('Chains: no faster than 50 km/h', 'Zincirle en fazla 50 km/h'), ''); } if (c.w <= 0) { g.rec.chain = null; g.carDirty = true; g.ui.toast(L('The snow chains broke', 'Kar zinciri koptu'), L('A tyre shop sells new ones', 'Lastikçiden yenisini alabilirsin'), 5); g.audio.ui('no'); g.player.model.chains?.(null); } }
}
