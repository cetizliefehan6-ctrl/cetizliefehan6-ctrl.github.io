// Vehicle dynamics on a Rapier rigid body: ray-cast suspension, a combined-slip tyre model, engine, gearbox, aids and damage.
import { NORMAL } from './drivemode.js';
import RAPIER from 'rapier';
import { derive } from './setup.js';
import { Tyres, newTyres } from './tyres.js';
import { SHAPE } from './carData.js';
import { clamp, clamp01, damp, lerp, smoothstep, wrapAngle } from './util.js';
import { hands } from './direksiyon.js';
import { Electronics } from './elektronik.js';
import { dragOf, forced, gripOf } from './yuzey.js';

const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const rot = (q, x, y, z, o) => { const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); o.x = x + q.w * tx + q.y * tz - q.z * ty; o.y = y + q.w * ty + q.z * tx - q.x * tz; o.z = z + q.w * tz + q.x * ty - q.y * tx; return o; };
// Normalised tyre force against combined slip: rises to 1 at the grip limit, then settles at a sliding level.
// `hold` is the extra grip that some compounds keep while they slide.
const tyre = (s, hold = 0) => (s < 1 ? s * (1.5 - 0.5 * s * s) : 0.8 + hold + (0.2 - hold) / (1 + 0.55 * (s - 1) * (s - 1)));

const HANDS = 0; // what is left of the invisible hand that used to turn the car
export class VehiclePhysics {
  constructor(world, id, up = {}, tune = {}) {
    this.world = world; this.id = id; this.up = { engine: 0, turbo: 0, brakes: 0, handling: 0, transmission: 0, suspension: 0, tires: 0, ...up }; this.tune = { height: 0, stiff: 0, tireType: 'road', tireW: 1, set: null, ty: null, ...tune }; this.D = derive(id, up, this.tune.set, this.tune); const s = (this.s = this.D.s), B = SHAPE[id]; this.eng = 1; this.tread = 1; this.temp = 60; this.snow = 0; this.spool = 0;
    this.sideH = s.wheelR * (1 - clamp(B.rim * [0.94, 1, 1.05][this.tune.wheelSize ?? 1], 0.6, 0.9)) * 0.8; /* how far a tyre can sink before the rim touches */ this.axF = B.axF; this.axR = B.axR; const comL = this.axR + s.wb * s.frontW; this.com = V(0, s.com, -comL); const L = B.len, W = B.wid, H = B.h, m = s.mass;
    this.I = V((m / 12) * (L * L + H * H) * 0.95, (m / 12) * (L * L + W * W) * 0.98, (m / 12) * (W * W + H * H) * 1.25);
    this.embody(world);
    this.slide = 0; this.wheels = []; for (const f of [true, false]) for (const sd of [-1, 1]) { const share = (f ? s.frontW : 1 - s.frontW) / 2, mc = m * share; this.wheels.push({ front: f, side: sd, x: (sd * (f ? B.trF : B.trR)) / 2, z: -(f ? this.axF : this.axR), w: 0, ang: 0, y: s.wheelR, vy: s.wheelR, load: mc * 9.81, stat: mc * 9.81, mc, hit: false, slip: 0, sx: 0, sy: 0, steer: 0, surf: 'road', px: 0, py: 0, pz: 0, nx: 0, ny: 1, nz: 0, spin: 0 }); }
    this.gear = 1; this.auto = true; this.rpm = s.idle; this.shiftT = 0; this.shiftLock = 0; this.steer = 0; this.load = 0; this.throttle = 0; this.brake = 0; this.hand = 0; this.clutch = 1; this.cond = 1; this.fuel = s.tank; this.speed = 0; this.fwdV = 0; this.beta = 0; this.assist = 2; this.wet = 0; this.wind = V(); this.groundFn = null; this.kindOf = () => 'road'; this.impacts = []; this.pops = 0; this.limiter = 0; this.air = 0; this.accel = V(); this.running = true; this.M = NORMAL; /* the driving mode's factors */ this.E = new Electronics(this); { const W = this.wheels; this.DR = { awd: W, '4wd': W, fwd: W.slice(0, 2), rwd: W.slice(2) }; } this.muF = this.D.grip; this.pull = 0;
    this.f = V(); this.u = V(); this.r = V(); this.prev = { p: V(), q: { x: 0, y: 0, z: 0, w: 1 } }; this.cur = { p: V(), q: { x: 0, y: 0, z: 0, w: 1 } }; this.apply();
  }
  // The body and its outline in the world that holds the ground.
  embody(world) {
    const m = this.s.mass, B = SHAPE[this.id]; this.world = world;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setAdditionalMassProperties(m, this.com, this.I, { x: 0, y: 0, z: 0, w: 1 }).setCanSleep(false).setCcdEnabled(true).setLinearDamping(0.0).setAngularDamping(0.12));
    const L = B.len, W = B.wid, H = B.h, y0 = B.sill + 0.06, y1 = B.belt, mk = (hx, hy, hz, x, y, z) => { const c = world.createCollider(RAPIER.ColliderDesc.roundCuboid(hx - 0.1, hy - 0.1, hz - 0.1, 0.1).setTranslation(x, y, z).setDensity(0).setFriction(0.22).setRestitution(0.08), this.body); return c; };
    this.two = !!B.bike; this.cols = this.two ? [mk(0.17, 0.2, L / 2 * 0.96, 0, 0.64, 0), /* between the wheels it reaches lower; its ends stay clear of the road on one wheel */ mk(0.17, 0.2, Math.min(0.6, L * 0.28), 0, 0.4, 0), mk(0.3, 0.34, 0.5, 0, 1.06, 0.05)] : [mk(W / 2 * 0.96, (y1 - y0) / 2, L / 2 * 0.95, 0, (y0 + y1) / 2, B.zc), mk(0.62, (H - y1) / 2 + 0.12, (B.cab[1] - B.cab[0]) / 2 - 0.12, 0, (H + y1) / 2 - 0.06, (B.cab[0] + B.cab[1]) / 2)];
  }
  // Goes over into another world without losing its way: place, speed and turn are kept, seen from the new map. `T` leads from the old map to the new one.
  move(world, T) {
    const b = this.body, p = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel(), fr = b.linearDamping(), s2 = Math.sin(T.yaw / 2), c2 = Math.cos(T.yaw / 2), P = (o) => { const r = T.to([o.x, o.z]); return V(r[0], o.y, r[1]); }, D = (o) => { const r = T.dir([o.x, o.z]); return V(r[0], o.y, r[1]); }, Q = (o) => ({ x: c2 * o.x + s2 * o.z, y: c2 * o.y + s2 * o.w, z: c2 * o.z - s2 * o.x, w: c2 * o.w - s2 * o.y });
    this.world.removeRigidBody(b); this.embody(world); const n = this.body; n.setTranslation(P(p), true); n.setRotation(Q(q), true); n.setLinvel(D(v), true); n.setAngvel(D(w), true); n.setLinearDamping(fr);
    for (const k of ['prev', 'cur']) this[k] = { p: P(this[k].p), q: Q(this[k].q) }; for (const k of ['f', 'u', 'r']) this[k] = D(this[k]); for (const k of ['lastV', 'vPre']) if (this[k]) this[k] = D(this[k]); for (const o of this.wheels) { const r = T.to([o.px, o.pz]); o.px = r[0]; o.pz = r[1]; } this.impacts.length = 0;
  }
  // Derived numbers after upgrades and tuning.
  apply() {
    const s = this.s, u = this.up, D = this.D, T = (this.tt = D.T); this.power = this.xp || 1; /* xp and xg: admin switches for power and grip */ this.grip = D.grip * (this.xg || 1); this.offr = clamp((s.offroad || 0) + T.off, 0, 0.92); this.offP = Math.min(0, (s.offroad || 0) + T.off); this.brakeT = D.brakeT * (this.xg || 1); this.shiftTime = D.shiftTime; this.final = s.final;
    const f = s.spring * (1 + 0.16 * this.tune.stiff) * (1 + 0.05 * u.handling + 0.06 * u.suspension); this.arb = s.arb * (1 + 0.25 * this.tune.stiff + 0.12 * u.handling + 0.16 * u.suspension); this.drop = this.tune.height; // metres lowered, negative = raised
    for (const w of this.wheels) { w.k = (2 * Math.PI * f) ** 2 * w.mc; w.c = 2 * s.dampr * D.damp * (1 + 0.07 * u.suspension) * Math.sqrt(w.k * w.mc); w.arb = this.arb * (1 + (w.front ? 1 : -1) * D.bar); } this.tyres ||= new Tyres(this, this.tune.ty || newTyres());
  }
  place(x, y, z, yaw) {
    const q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; this.body.setTranslation({ x, y, z }, true); this.body.setRotation(q, true); this.body.setLinvel(V(), true); this.body.setAngvel(V(), true); for (const w of this.wheels) { w.w = 0; w.load = w.stat; w.y = w.vy = this.s.wheelR; } this.wake(); this.E.reset(); this.hold = null; if (this.two) this.initBike(); this.slide = 0; this.gear = this.auto ? 1 : Math.max(1, this.gear); this.rpm = this.s.idle; this.steer = 0; this.snap(); this.prev.p = { ...this.cur.p }; this.prev.q = { ...this.cur.q }; this.lastV = null;
  }
  snap() { const p = this.body.translation(), q = this.body.rotation(); this.cur = { p: V(p.x, p.y, p.z), q: { x: q.x, y: q.y, z: q.z, w: q.w } }; }
  ratio(g = this.gear) { return g > 0 ? this.s.gears[g - 1] * this.final : g < 0 ? -this.s.rev * this.final : 0; }
  shift(d) { if (this.shiftT > 0) return false; const g = clamp(this.gear + d, -1, this.s.gears.length); if (g === this.gear) return false; if (g === -1 && this.fwdV > 3) return false; if (d < 0 && g > 0) { const r = Math.abs(this.drivenW * this.ratio(g)) * 9.549; if (r > this.s.limit * 1.06) return false; } this.gear = g; this.shiftT = this.shiftTime * (this.boxK ?? 1) * this.M.shift; this.shiftLock = this.shiftTime + 0.32; this.onShift?.(d); return true; }

  step(dt, input) {
    const s = this.s, M = this.M, b = this.body, p = b.translation(), q = b.rotation(), lv = b.linvel(), av = b.angvel(); this.prev = this.cur;
    rot(q, 0, 0, -1, this.f); rot(q, 0, 1, 0, this.u); rot(q, 1, 0, 0, this.r); const f = this.f, u = this.u, r = this.r, fv = dot(lv, f), sv = dot(lv, r); this.fwdV = fv; this.speed = Math.hypot(lv.x, lv.y, lv.z); this.beta = this.speed > 2.5 ? Math.atan2(sv, Math.abs(fv)) : 0;
    /* pedals: in automatic mode the brake pedal also selects reverse at a standstill */
    let th = input.throttle, br = input.brake; if (this.down) { th = 0; br = 0; } if (this.auto && !this.down) { if (this.gear < 0) { if (th > 0.05 && fv > -1.2) { this.gear = 1; this.shiftT = 0.12; } else { const t = th; th = br; br = t; } } else if (br > 0.05 && fv < 0.9 && th < 0.05) { /* a moment at rest first, then the same pedal backs up */ if ((this.dwell = (this.dwell || 0) + dt) > (this.two ? 0 : 0.26) || fv < -0.5) { this.gear = -1; this.shiftT = 0.12; th = br; br = 0; } } else this.dwell = 0; if (this.gear === 0) this.gear = 1; }
    const out = this.fuel <= 0, alive = this.cond > 0.02; if (out) th = Math.min(th, 0.18); if (!alive || !this.running) th = 0; if (this.gear < 0 && fv < (this.two ? -1.1 : -12)) th = 0; /* a motorcycle is only pushed back at walking pace */
    th **= this.D.pedal * M.ped; this.throttle = damp(this.throttle, th, th > this.throttle ? [7, 11, 15][this.D.map] * M.map : 18, dt); this.brake = damp(this.brake, br, br > this.brake ? 12 : 20, dt); this.hand = damp(this.hand, input.hand, 22, dt); const E = this.E, drive = E.drive; if (!this.two) E.slope(dt, fv, f.y, this.throttle, this.brake, this.pull);
    /* drift help: a pull on the handbrake at speed starts a slide that throttle and steering keep going; lifting off ends it */
    const ab = Math.abs(this.beta); if (this.assist > 0 && !this.air && fv > 5 && !this.two) { if (this.hand > 0.5 && Math.abs(input.steer) > 0.25 && fv > 8) this.slide = Math.min(1, this.slide + dt * 6); else if (M.slide > 0.5 && fv > 7 && this.throttle > 0.5 && (Math.abs(input.steer) > 0.35 || ab > 0.16)) this.slide = Math.min(1, this.slide + dt * 2.4); else if (this.slide > 0) { const keep = this.throttle > 0.35 && (Math.abs(input.steer) > 0.15 || ab > 0.2); this.slide = clamp01(this.slide + dt * (keep ? (ab > 0.14 ? 2 : -0.75) : -2.6)); } } else this.slide = Math.max(0, this.slide - dt * 3); const sl8 = this.slide;
    /* steering: limited to what the front tyres can use at this speed, with help catching a slide */
    const W4 = this.wheels, v = Math.max(Math.abs(fv), 0.1), wg = 0.73 * this.tt.wet, mu0 = (this.muF = damp(this.muF, Math.max(0.08, ((W4[0].mu1 ?? this.grip) + (W4[1].mu1 ?? this.grip)) / 2), 9, dt)), need = Math.atan((s.wb * mu0 * 9.81) / (v * v)), top = s.steer * M.lock, lim = Math.min(top, need + s.peakF * 1.25 + 0.012 + (M.lock - 1) * 0.4); let tgt = input.steer * lim;
    if (fv > 4 && this.assist > 0) tgt += clamp(this.beta, -0.6, 0.6) * (this.assist === 2 ? 0.85 : 0.7) * smoothstep(0.05, 0.18, Math.abs(this.beta)); if (fv > 8 && this.assist === 2 && !this.two && sl8 < 0.5) { /* a driver who knows the car lets go of the wheel before it turns further than the tyres can follow */ const yr = dot(av, u), most = (mu0 * 9.81) / v + 0.02, x = Math.abs(yr) - most; if (x > 0) tgt += Math.sign(yr) * Math.min(x, 0.5) * 2.4 * (1 - M.loose * 0.6); } if (!this.two && fv > 8) tgt = hands(this, input.steer, tgt, v, mu0, dot(av, u), Math.max(this.hand, sl8 * 1.4, M.slide > 0.5 ? 1 : 0, (M.loose || 0) * 0.4)); else this.calm = 0; tgt = clamp(tgt, -top, top);
    const pull = (W4[1].res - W4[0].res) * 0.0035 * smoothstep(3, 14, v); tgt = clamp(tgt + pull, -top, top); /* a soft tyre drags the car to its side */ const rate = lerp(4.6, 2.4, smoothstep(5, 45, v)) * (input.analog ? 1.8 : 1) * this.D.steerK * M.steer; if (this.two) this.steerBike(dt, input, v, mu0, top); else this.steer += clamp(tgt - this.steer, -rate * dt, rate * dt);
    /* gearbox and engine */
    const drv = this.DR[drive]; this.drivenW = drv.reduce((a, w) => a + w.w, 0) / drv.length; let R = this.ratio(); this.shiftT = Math.max(0, this.shiftT - dt); this.shiftLock = Math.max(0, this.shiftLock - dt); const open = this.shiftT > 0, wr = Math.abs(this.drivenW * R) * 9.549;
    if (this.auto && this.gear > 0 && !open && this.shiftLock <= 0 && !this.air) { const slip = drv.some((w) => Math.abs(w.sx) > 2.2), up = lerp(Math.max(0.3, 0.46 + M.up), 0.975, this.throttle ** 1.3) * s.red, low = M.start || 1, dn = lerp(Math.max(0.14, 0.2 + M.dn), 0.52 + M.dn * 0.35, this.throttle) * s.red; const rTrue = (Math.abs(fv) / s.wheelR) * Math.abs(R) * 9.549; if ((slip ? rTrue : wr) > up && this.gear < s.gears.length && this.brake < 0.3) this.shift(1); else if (this.gear < low && Math.abs(fv) < 3) { this.gear = low; } else if (this.gear > low && rTrue < dn && ((Math.abs(fv) / s.wheelR) * this.ratio(this.gear - 1) * 9.549) < s.red * 0.86) this.shift(-1); R = this.ratio(); }
    const launch = R !== 0 ? smoothstep(2200, 900, wr) : 1, freeR = s.idle + this.throttle * (R === 0 || open ? s.limit - s.idle : lerp(2600, 4200, s.voice.tone - 0.5) - s.idle); let tr = R === 0 ? freeR : open ? Math.max(wr, s.idle) : Math.max(wr, lerp(wr, freeR, launch), s.idle); if (!this.running) tr = 0; this.rpm = damp(this.rpm, Math.min(tr, s.limit + 60), open ? 13 : R === 0 ? 5 : 26, dt);
    this.limiter = this.rpm > s.limit - 40 ? 0.06 : Math.max(0, this.limiter - dt); const cut = this.limiter > 0.02 || open, cd = lerp(0.55, 1, smoothstep(0, 0.65, this.cond)) * lerp(0.6, 1, smoothstep(0, 0.55, this.eng)) * (this.temp > 118 ? 0.6 : 1); this.spool = damp(this.spool, this.throttle * smoothstep(0.28, 0.55, this.rpm / s.red), this.throttle > 0.5 ? 2.6 * this.D.lag : 6, dt); const peak = this.D.torque(this.rpm, this.spool) * this.power * cd; let T = 0;
    if (R !== 0 && !open) { T = (cut ? 0 : peak * this.throttle) - (1 - this.throttle) * s.torque[3][1] * (0.05 + 0.15 * (this.rpm / s.red)) * smoothstep(s.idle * 0.9, s.idle * 1.7, wr); T *= Math.sign(R); } this.engineT = T; const Tw = T * Math.abs(R) * 0.91; this.load = clamp01(this.throttle * (cut ? 0.2 : 1));
    if (this.running) this.fuel = Math.max(0, this.fuel - this.D.fuelK * M.fuel * dt * (0.0006 + (0.0000013 * Math.max(0, peak * this.throttle) * this.rpm) / 100) * 1.4);
    const bend = M.slide ? 1 : clamp01((Math.abs(input.steer) - 0.08) * 3 + ab * 5), aft = lerp(1, M.front, bend);
    /* wheels */
    const o = V(), hitO = V(), mass = s.mass, im = V(), inv = this.world, fl = RAPIER.QueryFilterFlags.ONLY_FIXED; let grounded = 0; const up0 = 0.55, reach = s.travel, Rw = s.wheelR; this.sumI = V();
    const cw = V(); rot(q, this.com.x, this.com.y, this.com.z, cw); cw.x += p.x; cw.y += p.y; cw.z += p.z;
    if (this.rest) { if (this.throttle > 0.02 || !this.stays(f.y) || this.noRest || this.speed > 0.05 || Math.abs(av.y) > 0.03) this.wake(); else { b.setLinvel(V(), true); b.setAngvel(V(), true); this.vPre = V(); this.pull = 0; E.step(dt, { fv: 0, yr: 0, drv, Td: 0, slide: 0, hand: 0, bend: 0, air: 0, help: this.assist }); return; } }
    for (const w of this.wheels) {
      const rad = Rw - w.sag; /* a tyre without air stands lower */ rot(q, w.x, rad + this.drop + up0, w.z, o); const ray = (this.ray ||= new RAPIER.Ray(V(), V())); ray.origin = { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }; ray.dir = { x: -u.x, y: -u.y, z: -u.z }; const max = up0 + rad + reach, h = inv.castRayAndGetNormal(ray, max, true, fl, undefined, undefined, b); w.hit = !!h && h.normal.y > 0.3; const len = w.hit ? h.timeOfImpact : max, dy = up0 + rad - len; w.y = rad + this.drop + dy; // hub height in car space
      w.dy = dy; if (w.hit) { grounded++; const tg = forced(this), k = tg ? 'ground' : this.kindOf(h.collider); const face = k !== 'ground' && k !== 'verge' && h.normal.y < 0.93; /* a kerb's sloping face lifts the wheel, it does not push the car back */ w.nx = face ? u.x : h.normal.x; w.ny = face ? u.y : h.normal.y; w.nz = face ? u.z : h.normal.z; w.px = ray.origin.x - u.x * len; w.py = ray.origin.y - u.y * len; w.pz = ray.origin.z - u.z * len; if (k === 'ground' || k === 'verge') { const g = tg || (this.groundFn ? this.groundFn(w.px, w.pz) : { grip: 0.7, drag: 0.03, kind: 'grass' }), of = Math.min(0.94, this.offr + w.loose); if (g.road) { w.mu = g.grip; w.drag = g.drag; w.surf = 'road'; w.wetK = 0.73; } else { w.mu = lerp(g.grip, 0.9, of) * (1 + this.offP * 0.6); w.drag = g.drag * (1 - of * 0.7); w.surf = g.kind; w.wetK = 0.85; } } else { w.mu = 1; w.drag = 0; w.surf = k === 'walk' ? 'walk' : 'road'; w.wetK = 0.73; } } else w.surf = 'air';
    }
    this.air = grounded === 0 ? (this.air || 0) + dt : 0; void hitO;
    const push = Math.sign(T * R) * Math.abs(Tw), bts = E.step(dt, { fv, yr: dot(av, u), drv, Td: push, slide: sl8, hand: this.hand, bend, air: this.air, help: this.assist }), eng = push >= 0 ? E.cut : E.drag; this.pull = Math.max(0, push * eng); const spl = E.split; let used = 0;
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i], st = w.front ? this.steer : 0; w.steer = st; let F = 0; const n = V(w.nx, w.ny, w.nz);
      if (w.hit) {
        rot(q, w.x, 0, w.z, o); const ax = p.x + o.x - cw.x, ay = p.y + o.y - cw.y, az = p.z + o.z - cw.z, vh = V(lv.x + av.y * az - av.z * ay, lv.y + av.z * ax - av.x * az, lv.z + av.x * ay - av.y * ax), cv = -(vh.x * n.x + vh.y * n.y + vh.z * n.z);
        const mate = this.wheels[i ^ 1], roll = mate.hit ? (w.dy - mate.dy) * w.arb * M.bar * 1.1 : 0; F = w.stat + w.k * w.dy + w.c * (this.susK ?? 1) * M.dmp * cv * (cv > 0 ? 0.82 : 1.12) + roll; const bs = w.dy - reach * 0.62; if (bs > 0) F += bs * w.k * 5; F = clamp(F, 0, w.stat * 6.5); if (F > w.stat * 4.4 && this.speed > 17) w.knock = 1;
      }
      w.load = F; w.spin += w.w * dt; const driven = drv.includes(w), brk = bts[i], hb = w.front ? 0 : this.hand * mass * 9.81 * 0.62 * Rw; let Td = 0;
      if (driven) { const share = drv.length > 2 ? (w.front ? spl * aft : 1 - spl * aft) : 1, mate = this.wheels[i ^ 1]; Td = Tw * eng * share * 0.5 - clamp((w.w - mate.w) * 26, -260, 260) * (s.lsd ?? 1) * M.lsd; if (hb > 50 && this.gear > 0) Td *= 0.25; }
      const Iw = (s.wI ?? 0.9 + 1.6 * Rw) + (driven && !open && R !== 0 ? ((s.eI ?? 0.055) * R * R) / drv.length : 0);
      if (!w.hit || F < 1) { w.sx = w.sy = 0; w.slip = 0; w.Fx = w.use = w.td = 0; w.br = brk; w.w += (Td / Iw) * dt; const bk = ((brk + hb) / Iw) * dt; w.w = Math.abs(w.w) <= bk ? 0 : w.w - Math.sign(w.w) * bk; w.w = clamp(w.w, -320, 320); continue; }
      // Contact frame.
      const cs = Math.cos(st), sn = Math.sin(st); let fx = f.x * cs + r.x * sn, fy = f.y * cs + r.y * sn, fz = f.z * cs + r.z * sn; const d = fx * n.x + fy * n.y + fz * n.z; fx -= n.x * d; fy -= n.y * d; fz -= n.z * d; let l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; const lx = fy * n.z - fz * n.y, ly = fz * n.x - fx * n.z, lz = fx * n.y - fy * n.x; // l points right
      const ax = w.px - cw.x, ay = w.py - cw.y, az = w.pz - cw.z, vx0 = lv.x + av.y * az - av.z * ay, vy0 = lv.y + av.z * ax - av.x * az, vz0 = lv.z + av.x * ay - av.y * ax, vl = vx0 * fx + vy0 * fy + vz0 * fz, vs = vx0 * lx + vy0 * ly + vz0 * lz;
      const rel = F / w.stat, mu = (w.mu1 = gripOf(this, w, this.grip * (w.front ? 1 : M.rear) * w.gk, wg, Math.abs(vl), this.xg || 1)) * (1 - 0.055 * clamp(rel - 1, -1, 3)), Fm = mu * F, ap = w.ap * (w.front ? s.peakF : s.peakR) * (w.surf === 'road' || w.surf === 'walk' ? 1 : 1.5), kp = w.surf === 'road' || w.surf === 'walk' ? 0.105 : 0.2, den = Math.max(Math.abs(vl), 2.6), sy = vs / den / ap;
      const hold = this.tt.slide, tk = Td > 0 && !w.front ? s.trac || 1 : 1; const fl0 = (om) => { const sx = ((om * Rw - vl) / Math.max(den, Math.abs(om * Rw) * 0.55)) / kp, sl = Math.hypot(sx, sy) || 1e-6; return [(Fm * tk * tyre(sl, hold) * sx) / sl, sx, sl]; };
      // Implicit wheel speed update keeps the stiff tyre stable at any frame rate.
      const bt = brk + hb;
      let om = w.w; for (let it = 0; it < 2; it++) { const h2 = dt / 2, [F0] = fl0(om), [F1] = fl0(om + 0.05), dF = Math.max(0, (F1 - F0) / 0.05); om += (h2 * (Td - F0 * Rw)) / (Iw + h2 * Rw * dF); const bk = (bt / (Iw + h2 * Rw * dF)) * h2; om = Math.abs(om) <= bk ? 0 : om - Math.sign(om) * bk; } w.w = clamp(om, -400, 400);
      const [Fx0, sx, sl] = fl0(w.w); let Fx = Fx0, Fy = (-Fm * tyre(sl, hold) * sy) / sl; const cap = (Math.abs(vs) * w.mc) / dt * 0.55; Fy = clamp(Fy, -cap, cap); if (Math.abs(vl) < 1.2 && Math.abs(w.w) < 0.2) { const c2 = (Math.abs(vl) * w.mc) / dt * 0.5; Fx = clamp(Fx, -c2, c2); }
      w.Fx = Fx; w.use = Fm > 1 ? Math.hypot(Fx, Fy) / Fm : 0; w.br = bt; w.td = Td; if (Td > 0) used += Td; Fx -= (dragOf(w) * F * 1.6 + 0.011 * w.res * F) * clamp(vl, -1, 1); w.sx = sx; w.sy = sy; w.slip = sl; const rub = Math.abs(w.w * Rw - vl); w.heat += (Math.abs(Fx) * rub + Math.abs(Fy * vs)) * dt; w.work += F * Math.abs(vl) * dt; if (sl > 1.1) w.wear += (sl - 1) * Math.min(9, Math.abs(vs) + rub) * dt * 12.8e-5; else w.wear += Math.abs(vl) * dt * 6.4e-6; w.fy = Fy; w.vl = vl; w.vs = vs;
      // Lateral force acts a little above the ground, standing in for the suspension's roll centre.
      im.x = n.x * F * dt; im.y = n.y * F * dt; im.z = n.z * F * dt; this.push(im, w.px, w.py, w.pz); im.x = fx * Fx * dt; im.y = fy * Fx * dt; im.z = fz * Fx * dt; const h1 = this.two ? 0 : s.com * 0.28; this.push(im, w.px + u.x * h1, w.py + u.y * h1, w.pz + u.z * h1); im.x = lx * Fy * dt; im.y = ly * Fy * dt; im.z = lz * Fy * dt; const h2 = s.com * s.roll; this.push(im, w.px + u.x * h2, w.py + u.y * h2, w.pz + u.z * h2);
    }
    /* air, stability, gravity bookkeeping */
    const sp = this.speed, dq = 0.6 * s.cd * sp; this.imp(-lv.x * dq * dt, -lv.y * dq * dt * 0.3, -lv.z * dq * dt); if (s.lift < 0 && grounded) { const D = -s.lift * 0.6 * fv * fv * dt; this.imp(-u.x * D, -u.y * D, -u.z * D); } const wd = this.wind; this.imp(wd.x * dt, 0, wd.z * dt);
    E.join(drv, drive); this.power4 = used; const hold = clamp01(E.muE / 0.9); // helpers may ask for no more than the road gives
    if (grounded >= 2 && sp > 5 && this.assist > 0 && HANDS > 0) { const yr = dot(av, u), lim2 = (mu0 * 9.81) / Math.max(sp, 6), want = clamp((-fv * Math.tan(this.steer)) / s.wb / (1 + sp * sp * 0.0011), -lim2, lim2), loose = Math.max(this.hand, sl8, this.assist === 1 ? 0.75 : 0, M.loose) * 0.92, k = 2.6 * HANDS * hold * (1 - loose) * smoothstep(5, 11, sp), t = (want - yr) * k * this.I.y * dt; b.applyTorqueImpulse(V(u.x * t, u.y * t, u.z * t), true); }
    if (grounded >= 2 && sl8 > 0.02 && sp > 5) { // hold the angle the driver asks for, let the path bend with it and carry the speed
      const h = Math.hypot(lv.x, lv.z) || 1, dx = lv.x / h, dz = lv.z / h, turn = this.lastD ? clamp((this.lastD.z * dx - this.lastD.x * dz) / dt, -2, 2) : 0; this.turn = damp(this.turn || 0, turn, 8, dt); (this.lastD ||= V()).x = dx; this.lastD.z = dz;
      const bt2 = -input.steer * (this.assist === 2 ? 0.6 : 0.72), yr = dot(av, u), want = clamp(this.turn + (bt2 - this.beta) * 3.1, -2.4, 2.4), t = (want - yr) * (this.assist === 2 ? 7 : 4.5) * sl8 * hold * this.I.y * dt; b.applyTorqueImpulse(V(u.x * t, u.y * t, u.z * t), true);
      const push2 = sl8 * hold * this.throttle * smoothstep(0.1, 0.3, ab) * 5.4 * (1 - smoothstep(10, 21, sp)) * this.s.mass * dt, side = sl8 * hold * input.steer * smoothstep(0.1, 0.3, ab) * (this.assist === 2 ? 3.4 : 2.2) * this.s.mass * dt; this.imp(dx * push2 - dz * side, 0, dz * push2 + dx * side);
    } else this.lastD = null;
    if (!this.two && grounded >= 2 && this.assist > 0 && sp > 5) { const e = Math.abs(this.beta) - 0.62; if (e > 0) { const yr = dot(av, u), t = (-Math.sign(this.beta) * e * 11 - yr * 1.8 * smoothstep(0, 0.25, e)) * hold * this.I.y * dt; b.applyTorqueImpulse(V(u.x * t, u.y * t, u.z * t), true); } }
    if (!grounded && !this.two) { const c = 1 - Math.min(1, dt * 0.9); b.setAngvel(V(av.x * c, av.y * c, av.z * c), true); }
    if (this.two) { if (sp < 0.35 && this.throttle < 0.03 && grounded > 2) { const n = b.linvel(); b.setLinvel(V(n.x * 0.8, n.y, n.z * 0.8), true); } } else this.stand(dt, grounded, lv, av);
    this.vPre = V(lv.x + this.sumI.x / mass, lv.y + this.sumI.y / mass - 9.81 * dt, lv.z + this.sumI.z / mass);
  }
  // Whether a standing car keeps its place: brakes, hill hold, parking lock, the creep of an automatic on the flat, or the foot of a driver who wants help.
  stays(gy) { const E = this.E; return this.brake > 0.08 || this.hand > 0.3 || E.held > 0 || E.req > 0.1 || !this.running || Math.abs(gy) < 0.035 || (this.auto && Math.abs(gy) < 0.07) || (this.assist === 2 && !E.has('hsa')); }
  wake() { if (!this.rest) return; this.rest = false; this.body.setGravityScale(1, true); this.calm = 0; }
  /* Rolling tyres have no grip at a standstill, standing ones do. The car is held on its spot with as much force as the tyres have, and not a bit more: on an icy slope it slides away.
     After half a second without any movement the wheels are not worked out any more until something happens. */
  stand(dt, grounded, lv, av) {
    if (this.speed > 0.45 || this.throttle > 0.03 || grounded < 3 || !this.stays(this.f.y)) { this.hold = null; this.calm = 0; return; } const u = this.u, m = this.s.mass, p = this.body.translation(), H = (this.hold ||= V(p.x, p.y, p.z)); let left = 0; for (const w of this.wheels) left += (w.mu1 ?? 1) * w.load * (1 - Math.min(1, w.use || 0)); const top = left * dt * 0.97; /* what the tyres are not already giving */
    let x = lv.x + this.sumI.x / m - (H.x - p.x) * 3, y = lv.y + this.sumI.y / m - 9.81 * dt, z = lv.z + this.sumI.z / m - (H.z - p.z) * 3; const n = x * u.x + y * u.y + z * u.z; x -= u.x * n; y -= u.y * n; z -= u.z * n; const l = Math.hypot(x, y, z) * m, k = l > top ? top / l : 1; if (k < 1) { H.x = p.x; H.z = p.z; } this.imp(-x * m * k, -y * m * k, -z * m * k);
    const w = av.x * u.x + av.y * u.y + av.z * u.z, t = clamp(-w * this.I.y, -top * 0.9, top * 0.9); this.body.applyTorqueImpulse(V(u.x * t, u.y * t, u.z * t), true); const q0 = (this.lp ||= V(9e9)), mv = Math.hypot(p.x - q0.x, p.y - q0.y, p.z - q0.z) / dt; q0.x = p.x; q0.y = p.y; q0.z = p.z; /* measured on the place: the solver leaves a little downward speed in a body at rest */ this.calm = k === 1 && mv < 0.012 && Math.abs(av.x) + Math.abs(av.y) + Math.abs(av.z) < 0.012 && !this.noRest ? (this.calm || 0) + dt : 0; if (this.calm > 0.5) { this.rest = true; this.body.setGravityScale(0, true); this.body.setLinvel(V(), true); this.body.setAngvel(V(), true); for (const q of this.wheels) { q.w = 0; q.sx = q.sy = q.slip = 0; } }
  }
  push(i, x, y, z) { this.body.applyImpulseAtPoint(i, { x, y, z }, true); this.sumI.x += i.x; this.sumI.y += i.y; this.sumI.z += i.z; }
  imp(x, y, z) { this.body.applyImpulse(V(x, y, z), true); this.sumI.x += x; this.sumI.y += y; this.sumI.z += z; }
  // Anything the tyres and air cannot explain must have been a collision.
  after(dt) {
    const lv = this.body.linvel(); this.snap(); if (!this.vPre) return; const d = V(lv.x - this.vPre.x, lv.y - this.vPre.y, lv.z - this.vPre.z), m = Math.hypot(d.x, d.y, d.z); if (m > 0.55) { const l = V(dot(d, this.r) / m, dot(d, this.u) / m, dot(d, this.f) / m); this.impacts.push({ dv: m, x: l.x, y: l.y, f: l.z, side: Math.abs(l.y) < 0.75 }); if (this.two && !this.god && m > (Math.abs(l.y) < 0.75 ? 3.4 : 9)) this.fall(-Math.sign(l.x) || 1); if (this.god) return; if (Math.abs(l.y) < 0.75) this.tyres.hit(m, -l.x, -l.z); if (Math.abs(l.y) < 0.75) this.cond = Math.max(0, this.cond - Math.max(0, m - 1.8) ** 1.2 * 0.0062); else this.cond = Math.max(0, this.cond - Math.max(0, m - 5) * 0.012); }
    if (this.lastV) { this.accel.x = damp(this.accel.x, ((lv.x - this.lastV.x) * this.r.x + (lv.z - this.lastV.z) * this.r.z) / dt, 10, dt); this.accel.z = damp(this.accel.z, ((lv.x - this.lastV.x) * this.f.x + (lv.z - this.lastV.z) * this.f.z) / dt, 10, dt); } this.lastV = V(lv.x, lv.y, lv.z);
  }
  get yaw() { return Math.atan2(-this.f.x, -this.f.z); }
  get upright() { return this.u.y; }
  dispose() { this.world.removeRigidBody(this.body); }
}
export { wrapAngle };
