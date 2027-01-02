// The steering of the cars at speed. A key or a thumb asks for a sideways pull, not for an angle of the wheels: the same touch that parks the car must not throw it off
// the motorway. The help works through the front wheels alone, as a calm driver's hands would; the tyres still decide what is possible.
import { clamp, clamp01, damp, lerp, smoothstep } from './util.js';

// How fast a pressed key turns into steering: quick in town, patient at speed. Letting go is always quick.
export function press(s, k, sens, v, dt) { const back = k === 0 || Math.sign(k) !== Math.sign(s); return damp(s, k, (back ? 9 : lerp(5.2, 1.9, smoothstep(12, 48, v))) * sens, dt); }
// Share of the grip that full steering asks for, by speed and help level (2 easy, 1 normal, 0 none).
const share = (v, a) => (a === 2 ? lerp(1.02, 0.4, smoothstep(14, 52, v)) : lerp(1.05, 0.62, smoothstep(18, 60, v)));
/** Angle of the front wheels (right is positive). `old` is what the plain steering would do, `yr` the turning now (left is positive), `loose` how much of a slide is wanted. */
export function hands(ph, steer, old, v, mu, yr, loose) {
  const a = ph.assist, on = a ? smoothstep(9, 20, v) * (1 - clamp01(loose)) : 0; if (on < 0.01) { ph.calm = 0; return old; } ph.calm = on; const s = ph.s, g = ph.guide, m = Math.abs(steer), e = Math.sign(steer) * m ** lerp(1, 1.35, smoothstep(14, 45, v));
  let w = (-e * mu * 9.81 * share(v, a)) / v;
  // With the road known, a key at speed means "go over there": a sideways drift that ends, straight in the lane, when the key is let go. Held long it is a real bend again.
  if (g) { const go = e * Math.min(0.34, 6.5 / v), x = (g.err - go) / (m > 0.05 ? 0.42 : 0.6) - g.bend * v, lm = (mu * 9.81 * 0.42) / v; w = lerp(w, clamp(x, -lm, lm), g.w * (1 - smoothstep(0.9, 0.995, m))); }
  const top = (mu * 9.81 * 0.95) / v; w = clamp(w, -top, top);
  const ff = Math.atan((s.wb * w) / v) * (1 + v * v * 0.0009), kp = lerp(0.1, 0.17, smoothstep(12, 50, v)); return lerp(old, -ff - kp * (w - yr), on);
}
// Which way the road goes on: the bend ahead and how far the car points away from it. Only at speed, on a road, and never against the driver's hands.
export function follow(g) {
  const ph = g.player.ph, v = ph.fwdV, n = g.street; if (ph.two || ph.assist !== 2 || g.settings.roadHelp === false || !n || v < 15 || ph.air || g.onFoot || n.dist > n.e.spec.w / 2 + 1) return null;
  const N = g.world.net, e = n.e, p = g.player.pos, lv = ph.body.linvel(), h = Math.hypot(lv.x, lv.z) || 1, dx = lv.x / h, dz = lv.z / h, q = N.nearest(p.x, p.z, 24); if (!q || q.e !== e) return null; const A = N.at(e, q.s, 0, O1), d = Math.sign(dx * A.tx + dz * A.tz) || 1, c0 = d * (dx * A.tx + dz * A.tz); if (c0 < 0.8) return null;
  const turn = (ax, az, bx, bz) => Math.atan2(ax * bz - az * bx, ax * bx + az * bz); // right is positive
  const err = turn(d * A.tx, d * A.tz, dx, dz), L = clamp(v * 0.5, 9, 30), s1 = clamp(q.s + d * (L * 0.35), 0, e.len), s2 = clamp(s1 + d * L, 0, e.len), B = N.at(e, s1, 0, O2), bx = B.tx, bz = B.tz, C = N.at(e, s2, 0, O2), run = Math.abs(s2 - s1), bend = run > 5 ? turn(d * bx, d * bz, d * C.tx, d * C.tz) / run : 0;
  return { err, bend, w: smoothstep(15, 22, v) * smoothstep(0.8, 0.93, c0) };
}
const O1 = {}, O2 = {};
