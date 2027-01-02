// Front bumpers. Each design is laid out on the car's own measured surface: c.F and c.K are where the nose starts to turn and where the corner is, c.E is the wheel arch, c.h(a, f) the height at a, f = 0 lower edge, 1 top.
import { MAT, any, both, circle, clamp, lerp, pill, poly, ss } from './yuzey.js';

const LIP = [[-0.05, 0.004], [0.012, 0.002], [0.02, -0.004], [0.018, -0.013], [0.006, -0.018], [-0.05, -0.016]];
const blade = (o, t = 0.011) => [[-0.09, t / 2], [o - 0.01, t / 2], [o, t * 0.1], [o - 0.004, -t / 2], [-0.09, -t / 2]];
// The mouth in the middle, in the manner of the maker.
function mouth(c, w, f0, f1, k = c.d.mouth) {
  const h = (a, f) => c.h(clamp(a, 0, c.E), f), y0 = h(w * 0.5, f0), y1 = Math.min(h(0, f1), h(w, f1)), m = (y0 + y1) / 2, r = Math.min(0.03, (y1 - y0) * 0.24);
  return { hex: poly([[-w * 0.8, y0], [w * 0.8, y0], [w, m], [w * 0.86, y1], [-w * 0.86, y1], [-w, m]], r * 0.6), trap: poly([[-w * 0.84, y0], [w * 0.84, y0], [w, y1], [-w, y1]], r), up: poly([[-w, y0], [w, y0], [w * 0.8, y1], [-w * 0.8, y1]], r), rect: poly([[-w, y0], [w, y0], [w, y1], [-w, y1]], r * 0.9), oval: pill(-w + (y1 - y0) / 2, m, w - (y1 - y0) / 2, m, (y1 - y0) / 2), smile: poly([[-w * 0.62, y0], [w * 0.62, y0], [w, m + (y1 - m) * 0.5], [w * 0.98, y1], [w * 0.5, m + (y1 - m) * 0.55], [-w * 0.5, m + (y1 - m) * 0.55], [-w * 0.98, y1], [-w, m + (y1 - m) * 0.5]], r * 0.5) }[k] || null;
}
// Slats across an opening: found by walking along it at each height.
export function slats(c, s, ys, { depth = 0.02, t = 0.009, mat = 'black', from = 0, to = c.E, deep = 0.05 } = {}) { for (const y of ys) { let a0 = -1; for (let a = from; a <= to; a += 0.004) { const v = s(a, typeof y === 'function' ? y(a) : y); if (v < -0.001 && a0 < 0) a0 = a; if (a0 >= 0 && (v >= -0.001 || a + 0.004 > to)) { if (a - a0 > 0.02) c.sh.rail({ a0: a0 < 0.006 ? 0 : a0, a1: a, y, out: -depth, sec: [[0, t / 2], [0.003, 0], [0, -t / 2], [-deep + depth, -t / 2], [-deep + depth, t / 2]], mat, cap: false }); a0 = -1; } } } }
const posts = (c, s, as, { depth = 0.018, t = 0.007, mat = 'black', y0, y1, deep = 0.05 } = {}) => { for (const a of as) { let b0 = -1; for (let y = y0; y <= y1; y += 0.004) { const v = s(a, y); if (v < -0.001 && b0 < 0) b0 = y; if (b0 >= 0 && (v >= -0.001 || y + 0.004 > y1)) { if (y - b0 > 0.02) c.sh.fin(a, [[-depth, b0], [-depth, y], [-deep, y], [-deep, b0]], t, mat); b0 = -1; } } } };
const ends = (c) => { const a0 = c.K - 0.02, a1 = Math.min(c.E - 0.05, c.K + 0.1); c.sh.rail({ a0, a1, y: (a) => Math.min(lerp(c.sh.yB(0), c.sh.yT(0), 0.8), c.sh.yT(a) - 0.024), out: 0.001, sec: [[0.006, 0.011], [0.008, 0], [0.006, -0.011], [-0.01, -0.013], [-0.01, 0.013]], mat: 'amber', end: 0.5 }); };
const lipLine = (c, up = 0) => (a) => c.sh.yB(a) + up;

/* ---------- road cars ---------- */
export function sokak(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = d.mouth === 'smile' ? K * 1.02 : F * 0.98, x0 = (big ? w : K * 0.62) + 0.075, x1 = Math.max(x0 + 0.13, E - 0.15); const c0 = c.h(x0, 0.16), P = d.corner === 'tri' ? poly([[x0 + 0.02, c0], [x1, c.h(x1, 0.18)], [x1 - 0.015, c.h(x1, 0.66)]], 0.018) : d.corner === 'slot' ? pill(x1 - 0.045, c.h(x1, 0.2), x1 - 0.03, c.h(x1, 0.62), 0.028) : d.corner === 'round' ? circle((x0 + x1) / 2, c.h((x0 + x1) / 2, 0.36), Math.min(0.07, (x1 - x0) * 0.4)) : poly([[x0 + 0.015, c0], [x1, c.h(x1, 0.2)], [x1 - 0.008, c.h(x1, 0.56)], [x0 + 0.08, c.h(x0, 0.5)]], 0.017);
  sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)); return 0.007 * Math.exp(-(((f - 0.66) / 0.09) ** 2)) + 0.012 * (1 - ss(0, 0.22, f)); };
  let m = null; if (big) { m = mouth(c, w, 0.17, d.mouth === 'smile' ? 0.62 : 0.56); sh.hole(m, { floor: d.mesh, depth: 0.05 }); } sh.hole(P, { floor: 'mesh', depth: 0.06 }); sh.skin();
  if (m) slats(c, m, [c.h(0, 0.37)], { mat: 'gloss', t: 0.012 }); const ym = c.h((x0 + x1) / 2, 0.36); if (d.corner === 'round') sh.lamp((x0 + x1) / 2, ym, Math.min(0.055, (x1 - x0) * 0.33), { mat: 'lamp', ring: 'gloss', out: -0.035 }); else if (d.corner !== 'slot') { slats(c, P, [ym - 0.02, ym + 0.022], { depth: 0.022, t: 0.008 }); if (d.led) sh.rail({ a0: x0 + 0.1, a1: x1 - 0.018, y: (a) => c.h(a, lerp(0.49, 0.55, (a - x0) / (x1 - x0))) - 0.018, out: -0.012, sec: [[0.004, 0.005], [0.006, 0], [0.004, -0.005], [-0.012, -0.006], [-0.012, 0.006]], mat: 'drl' }); }
  sh.rail({ a1: E - 0.03, y: lipLine(c), sec: LIP, mat: 'gloss', end: 0.7 }); if (d.ind) ends(c); return { y: big ? c.h(0, 0.74) : 0 };
}
export function gt(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = (F + K) * 0.5, x0 = (big ? w : K * 0.6) + 0.06, x1 = E - 0.1;
  sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)), k = ss(K * 0.7, K, a); return 0.01 * Math.exp(-(((f - 0.72) / 0.08) ** 2)) * k + 0.02 * (1 - ss(0, 0.3, f)); };
  const P = poly([[x0 + 0.05, c.h(x0, 0.12)], [x1 - 0.02, c.h(x1, 0.12)], [x1, c.h(x1, 0.72)], [x1 - 0.075, c.h(x1, 0.66)]], 0.014); let m = null; if (big) { m = mouth(c, w, 0.12, 0.62, d.mouth === 'smile' ? 'trap' : d.mouth === 'oval' ? 'hex' : d.mouth); sh.hole(m, { floor: d.mesh === 'slats' ? 'diamond' : d.mesh, depth: 0.065 }); } sh.hole(P, { floor: 'diamond', depth: 0.065 }); sh.skin();
  if (m) { slats(c, m, [c.h(0, 0.24)], { mat: 'carbon', t: 0.012, depth: 0.014 }); }
  posts(c, P, [x1 - 0.045, x1 - 0.085], { y0: c.h(x1, 0.1), y1: c.h(x1, 0.75), mat: 'gloss', depth: 0.012 }); if (d.led) sh.rail({ a0: x0 + 0.02, a1: x1 - 0.06, y: (a) => c.h(a, 0.8), out: 0.001, sec: [[0.004, 0.0045], [0.005, 0], [0.004, -0.0045], [-0.01, -0.006], [-0.01, 0.006]], mat: 'drl' });
  sh.rail({ a1: E - 0.02, y: lipLine(c, -0.004), sec: blade(0.034), mat: 'carbon', end: 0.6 });
  if (d.ind) ends(c); return { y: big ? c.h(0, 0.8) : 0 };
}
export function pist(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = lerp(F, K, 0.8), x0 = (big ? w : K * 0.66) + 0.05, x1 = E - 0.09;
  sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)); return 0.026 * (1 - ss(0, 0.45, f)) + 0.008 * ss(0.5, 0.6, f) * (1 - ss(0.72, 0.8, f)); };
  const r = clamp((x1 - x0) * 0.36, 0.045, 0.085), ax = (x0 + x1) / 2 - 0.01, y = Math.max(c.h(ax, 0.42), sh.yB(ax) + r * 0.8 + 0.035), P = poly([[ax - r * 1.15, y - r * 0.82], [ax + r * 1.05, y - r * 0.75], [ax + r * 1.15, y + r * 0.9], [ax - r * 0.9, y + r * 0.8]], 0.03); let m = null; if (big) { m = mouth(c, w, 0.09, 0.7, d.mouth === 'oval' || d.mouth === 'smile' ? 'rect' : d.mouth); sh.hole(m, { floor: 'cooler', depth: 0.08 }); } sh.hole(P, { floor: 'dark', depth: 0.09 }); sh.skin();
  sh.round(ax, y, [[r * 0.8, -0.02, r * 0.72, -0.025, 'alu'], [r * 0.72, -0.025, r * 0.66, -0.085, 'dark']], { ahead: 0.5 }); if (m) { slats(c, m, [c.h(0, 0.4)], { t: 0.012, depth: 0.02, deep: 0.08 }); }
  sh.rail({ a1: E - 0.01, y: lipLine(c, -0.006), sec: blade(0.06, 0.012), mat: 'carbon', end: 0.5 });
  { const a = E - 0.2, b = E - 0.035, yy = Math.max(c.h(a, 0.5), sh.yB(a) + 0.07); sh.shelf([[a, -0.004, yy], [a + 0.05, 0.036, yy + 0.012], [b, 0.042, yy + 0.05], [b, -0.004, yy + 0.056]], 0.006, 'carbon'); }
  sh.solo(() => sh.hook(w * 0.8, c.h(w * 0.8, big ? 0.1 : 0.3), 0.021, 'red', 0.002)); if (d.led) sh.rail({ a0: x0 + 0.02, a1: x1 - 0.03, y: (a) => c.h(a, 0.82), out: 0.001, sec: [[0.004, 0.004], [0.005, 0], [0.004, -0.004], [-0.01, -0.005], [-0.01, 0.005]], mat: 'drl' }); if (d.ind) ends(c); return { y: big ? c.h(0, 0.4) : 0, mount: big };
}
export function drift(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = F * 1.06, x0 = (big ? w : K * 0.6) + 0.06, x1 = E - 0.12;
  sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)), k = d.g === 'jdm' ? 0 : ss(E - 0.16, E - 0.1, a); return 0.022 * (1 - ss(0, 0.5, f)) + 0.012 * (1 - ss(0.46, 0.52, f)) * (1 - k) + 0.02 * k * (1 - ss(0.5, 0.6, f)); };
  let m = null; if (big) { m = mouth(c, w, 0.14, 0.66, 'rect'); sh.hole(m, { floor: 'cooler', depth: 0.05 }); } const r = clamp((x1 - x0) * 0.21, 0.032, 0.05), ym = Math.max(c.h((x0 + x1) / 2, 0.34), sh.yB(x0) + r + 0.03), two = x1 - x0 > r * 4.6, xm = (x0 + x1) / 2, dots = two ? [x0 + r + 0.012, x1 - r - 0.004] : [xm], P = d.corner === 'round' || d.corner === 'slot' ? any(...dots.map((x) => circle(x, ym, r))) : poly([[x0, ym - 0.055], [x1 - 0.02, ym - 0.055], [x1, ym + 0.02], [x1 - 0.05, ym + 0.055], [x0 + 0.03, ym + 0.055]], 0.012); sh.hole(P, { floor: 'dark', depth: 0.08 }); sh.skin();
  if (m) sh.rail({ a1: w * 0.97, y: c.h(0, 0.66) - 0.012, out: -0.035, sec: [[0.01, 0.012], [0.014, 0], [0.01, -0.012], [-0.015, -0.012], [-0.015, 0.012]], mat: 'alu', cap: false }); if (d.corner === 'round' || d.corner === 'slot') for (const a of dots) sh.round(a, ym, [[r * 1.12, 0.002, r * 0.96, 0.004, 'gloss'], [r * 0.96, 0.004, r * 0.92, -0.03, 'gloss']], { ahead: 0 });
  sh.rail({ a1: E - 0.02, y: lipLine(c), sec: [[-0.04, 0.012], [0.026, 0.006], [0.034, -0.004], [0.03, -0.02], [-0.04, -0.016]], mat: 'paint', end: 0.5 });  if (d.ind) ends(c); return { y: big ? c.h(0, 0.82) : 0 };
}
// For rough ground: the lower half in bare black plastic, a guard plate, a lamp bar and towing eyes.
export function arazi(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = F * 0.86; sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)); return 0.018 * (1 - ss(0.46, 0.5, f)) + 0.004 * ss(0.5, 0.54, f); };
  sh.zone((a, y) => y - c.h(a, 0.48), 'black'); let m = null; if (big) { m = poly([[-w, c.h(w, 0.26)], [w, c.h(w, 0.26)], [w * 0.94, c.h(0, 0.6)], [-w * 0.94, c.h(0, 0.6)]], 0.02); sh.hole(m, { floor: 'mesh', depth: 0.055 }); } const x = clamp((w + E) / 2 + 0.02, K * 0.9, E - 0.17), P = circle(x, c.h(x, 0.32), Math.min(0.062, c.H1 * 0.2)); sh.hole(P, { floor: 'dark', depth: 0.05 }); sh.skin(); sh.lamp(x, c.h(x, 0.32), Math.min(0.05, c.H1 * 0.165), { mat: 'yellow', ring: 'black', out: -0.014 }); if (m) slats(c, m, [c.h(0, 0.43)], { t: 0.02, depth: 0.012 });
  // guard plate under the nose
  { const p = F * 0.62, n = 5; for (let i = 0; i < n; i++) { const f0 = i / n, f1 = (i + 1) / n, y = (f) => lerp(sh.yB(0) - 0.012, c.h(0, 0.24), f), o = (f) => 0.03 - 0.05 * (1 - f) ** 2; sh.rail({ a1: p, y: 0, lift: 0, sec: [[o(f1), y(f1)], [o(f1) - 0.004, y(f1)], [o(f0) - 0.004, y(f0)], [o(f0), y(f0)]].map((q) => [q[0], q[1]]), mat: 'alu', n: Math.max(3, Math.round(sh.q.N / 12)), out: 0 }); } }
  sh.hook(F * 0.8, c.h(F * 0.8, 0.13), 0.024, 'red', 0.008); { const y = c.h(0, big ? 0.68 : 0.62), L = Math.min(F * 0.72, 0.48); for (const [sec, mat, o] of [[[[0.022, 0.02], [0.03, 0], [0.022, -0.02], [-0.03, -0.02], [-0.03, 0.02]], 'black', 0.02], [[[0.004, 0.0125], [0.007, 0], [0.004, -0.0125], [-0.004, -0.0125], [-0.004, 0.0125]], 'lamp', 0.047]]) sh.rail({ a1: L - (mat === 'lamp' ? 0.012 : 0), y, out: o, sec, mat }); }
  if (d.ind) ends(c); return { y: big ? c.h(0, 0.3) : 0, mount: true };
}

/* ---------- classics ---------- */
// A chrome blade in front of a smooth panel.
const BAR = (w, h) => Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2, x = Math.cos(t), y = Math.sin(t); return [x * w * (x > 0 ? 1 : 0.5), Math.sign(y) * Math.abs(y) ** 0.75 * h]; });
export function bar(c, { f = 0.72, out = 0.05, h = 0.034, w = 0.024, to = 0.94, from = 0, mat = 'chrome', rub = true, guards = [], bow = 0, y = null } = {}) { const { sh, E } = c, Y = typeof y === 'function' ? y : (a) => lerp(sh.yB(0), sh.yT(0), f) - bow * ss(E * 0.55, E, a); sh.rail({ a0: from, a1: E * to, y: Y, out: (a) => out * (1 - 0.72 * ss(E * 0.72, E * to, a)), sec: BAR(w, h), mat, round: true, end: 0.45 }); if (rub) sh.rail({ a0: from, a1: E * to * 0.9, y: Y, out: (a) => out * (1 - 0.72 * ss(E * 0.72, E * to, a)) + w * 0.86, sec: [[0.006, 0.008], [0.008, 0], [0.006, -0.008], [-0.01, -0.009], [-0.01, 0.009]], mat: 'rubber', end: 0.6 }); for (const a of guards) { const q = sh.at(a, Y(a), out + w * 0.7).p, z = c.sg; sh.tube([[q[0], Y(a) - h * 1.9, q[2] - z * 0.012], [q[0], Y(a) - h, q[2] + z * 0.008], [q[0], Y(a) + h, q[2] + z * 0.012], [q[0], Y(a) + h * 2.3, q[2] - z * 0.004]], 0.017, mat, 4); } }
export function krom(c) {
  const { sh, F, E, d } = c, w = F * 0.62; sh.offF = () => 0; const y0 = c.h(0, 0.16), y1 = c.h(0, 0.38), s = pill(-w, (y0 + y1) / 2, w, (y0 + y1) / 2, (y1 - y0) / 2); if (c.H0 > 0.15) sh.hole(s, { floor: 'slats', depth: 0.04, rim: 0.007 }); sh.skin(); bar(c, { guards: d.guard ? [F * 0.55] : [], bow: d.bow || 0 }); if (d.fog) { const a = F * 0.9, y = c.h(a, 0.22); sh.lamp(a, y, clamp(c.H0 * 0.24, 0.04, 0.06), { mat: 'yellow', ring: 'chrome', out: 0.02, ahead: 1 }); } if (d.ind) ends(c); return { y: c.h(0, 0.72), over: 0.05 + 0.026 };
}
export function duz(c) {
  const { sh, F, K, E, d } = c; sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)); return 0.012 * Math.exp(-(((f - 0.6) / 0.16) ** 2)); }; const y = c.h(0, 0.3), r = clamp(c.H0 * 0.13, 0.016, 0.03); if (c.H0 > 0.12) sh.hole(both(pill(F * 0.12, y, F * 0.62, y, r)), { floor: 'mesh', depth: 0.035, rim: 0.007 }); const a = Math.min(K * 1.02, E - 0.2); sh.hole(circle(a, c.h(a, 0.34), r * 1.15), { floor: 'mesh', depth: 0.035, rim: 0.007 }); sh.skin(); sh.rail({ a1: E - 0.05, y: lipLine(c, 0.002), sec: [[-0.03, 0.006], [0.006, 0.004], [0.01, -0.003], [0.004, -0.01], [-0.03, -0.01]], mat: 'paint', end: 0.6 }); if (d.ind) ends(c); return { y: c.h(0, 0.68) };
}
// A deep air dam as racing cars of the seventies wore it.
export function baraj(c) {
  const { sh, F, K, E, d } = c, w = F * 0.72, r = clamp(c.H0 * 0.2, 0.035, 0.06), a = clamp((w + E) / 2 - 0.02, w + r + 0.05, E - r - 0.08), y = c.h(a, 0.44); sh.offF = (b, v) => { const f = (v - sh.yB(b)) / (sh.yT(b) - sh.yB(b)); return 0.03 * (1 - ss(0, 0.6, f)); }; const m = poly([[-w, c.h(0, 0.24)], [w, c.h(0, 0.24)], [w, c.h(0, 0.64)], [-w, c.h(0, 0.64)]], 0.022), P = circle(a, y, r); sh.hole(m, { floor: 'cooler', depth: 0.05 }); sh.hole(P, { floor: 'dark', depth: 0.08 }); sh.skin(); sh.round(a, y, [[r * 1.16, 0.001, r * 0.98, 0.006, 'alu'], [r * 0.98, 0.006, r * 0.9, -0.05, 'black']], { ahead: 0.1 });
  sh.rail({ a1: E - 0.02, y: lipLine(c, 0.004), sec: [[-0.02, 0.022], [0.012, 0.018], [0.03, -0.004], [0.024, -0.012], [-0.03, -0.012]], mat: 'black', end: 0.6 });  if (d.ind) ends(c); void K; return { y: c.h(0, 0.82) };
}
// Rally: a tube with four big lamps, a guard plate and mud on its mind.
export function ralli(c) {
  const { sh, F, E, d } = c; sh.offF = () => 0.006; sh.zone((a, y) => y - c.h(a, 0.3), 'black'); const m = poly([[-F * 0.5, c.h(0, 0.36)], [F * 0.5, c.h(0, 0.36)], [F * 0.5, c.h(0, 0.6)], [-F * 0.5, c.h(0, 0.6)]], 0.018); if (c.H0 > 0.14) sh.hole(m, { floor: 'mesh', depth: 0.04, rim: 0.007 }); sh.skin(); const y = Math.max(c.h(0, 0.62), sh.yB(0) + 0.12), L = Math.min(F * 0.98, 0.6), z0 = sh.at(0, c.h(0, 0.7), 0.085).p[2], T = [0, 0.33, 0.66, 1].map((t) => { const q = sh.at(L * t, c.h(L * t, 0.7), 0.085).p; return [q[0], y, lerp(z0, q[2], 0.8)]; }), e = sh.at(L + 0.09, c.h(L, 0.45), -0.01).p; sh.tube([...T, [e[0], y - 0.03, (e[2] + T[3][2]) / 2], [e[0], y - 0.08, e[2]]], 0.019, 'chrome', 4); const r = clamp(L * 0.14, 0.055, 0.072); for (const t of [0.6]) { const q = sh.at(L * t, c.h(L * t, 0.7), 0.085).p, zz = lerp(z0, q[2], 0.8), o = (zz - q[2]) * c.sg + 0.085 + 0.055; sh.lamp(L * t, y + r * 0.75, r, { mat: 'yellow', ring: 'chrome', out: o, deep: 0.06, ahead: 1 }); }
  { const p = F * 0.55, a = sh.yB(0) - 0.02, b = c.h(0, 0.26); sh.rail({ a1: p, y: 0, sec: [[0.02, b], [0.016, b], [-0.03, a], [-0.024, a - 0.004]], mat: 'alu', n: 5 }); } void E; if (d.ind) ends(c); return { y: c.h(0, 0.16), mount: true };
}

/* ---------- our own hand ---------- */
// Zarif: one slim, wide mouth with fine slats in a thin bright frame, and an upright blade of light at each corner.
export function zarif(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = lerp(F, K, 0.72), x = E - 0.115; sh.offF = (a, y) => { const f = (y - sh.yB(a)) / (sh.yT(a) - sh.yB(a)); return 0.006 * ss(0.55, 0.62, f) * (1 - ss(0.68, 0.84, f)); }; const y0 = c.h(w * 0.5, 0.2), y1 = Math.min(c.h(0, 0.5), c.h(w, 0.5)), m = big ? poly([[-w * 0.93, y0], [w * 0.93, y0], [w, y1], [-w, y1]], Math.min(0.022, (y1 - y0) * 0.3)) : null, P = poly([[x - 0.02, c.h(x, 0.2)], [x + 0.008, c.h(x, 0.2)], [x + 0.03, c.h(x, 0.66)], [x + 0.008, c.h(x, 0.66)]], 0.009);
  if (m) sh.hole(m, { floor: 'dark', depth: 0.045, rim: 0.006, wall: 'chrome' }); sh.hole(P, { floor: 'dark', depth: 0.04, rim: 0.005 }); sh.skin(); if (m) slats(c, m, [0.2, 0.4, 0.6, 0.8].map((t) => lerp(y0, y1, t)), { t: 0.006, depth: 0.012, mat: 'gloss', deep: 0.045 }); if (d.g !== 'klasik') { const k = 6; for (let i = 0; i < k; i++) { const p = lerp(0.26, 0.6, i / k), q = lerp(0.26, 0.6, (i + 1) / k), ax = (f) => x - 0.005 + 0.022 * ((f - 0.2) / 0.46), A = sh.at(ax(p), c.h(x, p), -0.008), B = sh.at(ax(q), c.h(x, q), -0.008), o = (b, s) => [b.p[0] + b.ta[0] * s, b.p[1], b.p[2] + b.ta[2] * s]; sh.rest.quad([o(A, -0.005), o(A, 0.005), o(B, 0.005), o(B, -0.005)], A.n, MAT.drl); } }
  sh.rail({ a1: E - 0.06, y: lipLine(c, 0.004), sec: [[-0.03, 0.006], [0.01, 0.003], [0.014, -0.003], [0.008, -0.01], [-0.03, -0.01]], mat: 'gloss', end: 0.7 }); if (d.ind) ends(c); return { y: big ? c.h(0, 0.72) : 0 };
}
// Gölge: the lower part in gloss black under one flowing line, everything that breathes is hidden in the dark.
export function golge(c) {
  const { sh, F, K, E, d } = c, line = (a) => c.h(a, lerp(0.5, 0.3, ss(F * 0.7, E, a)) - 0.0), w = F * 0.92; sh.offF = (a, y) => { const l = line(a); return 0.01 * ss(l + 0.004, l + 0.016, y) * (1 - ss(l + 0.05, l + 0.13, y)); }; sh.zone((a, y) => y - line(a), 'gloss'); const big = c.H0 > 0.17, m = big ? pill(-w, c.h(0, 0.29), w, c.h(0, 0.29), Math.min(0.036, c.H0 * 0.13)) : null; if (m) sh.hole(m, { floor: d.mesh, depth: 0.045, rim: 0.007, wall: 'gloss' }); sh.skin(); if (d.led) sh.rail({ a0: K - 0.02, a1: E - 0.09, y: (a) => line(a) - 0.016, out: 0.0, sec: [[0.003, 0.0035], [0.004, 0], [0.003, -0.0035], [-0.008, -0.005], [-0.008, 0.005]], mat: 'drl' }); sh.rail({ a1: E - 0.04, y: lipLine(c, 0.002), sec: LIP, mat: 'gloss', end: 0.7 }); if (d.ind) ends(c); return { y: big ? Math.min(c.h(0, 0.74), line(0) + 0.075) : 0 };
}
// Dalga: all in the car's colour, a soft wave from the corners into a low smile.
export function dalga(c) {
  const { sh, F, K, E, d } = c, big = c.H0 > 0.17, w = lerp(F, K, 0.5), top = (a) => c.h(a, 0.36) + 0.05 * ss(F * 0.4, K, a), bot = (a) => c.h(a, 0.17) + 0.03 * ss(F * 0.6, K, a); sh.offF = (a, y) => 0.012 * Math.exp(-(((y - top(a) - 0.035) / 0.026) ** 2)) * ss(0, 0.2, a + 0.1); const L = [], N = 8; for (let i = 0; i <= N; i++) { const a = -w + (2 * w * i) / N; L.push([a, bot(Math.abs(a))]); } for (let i = N; i >= 0; i--) { const a = -w * 1.04 + (2 * w * 1.04 * i) / N; L.push([a, Math.max(top(Math.abs(a)), bot(Math.abs(a)) + 0.03)]); } const m = big ? poly(L, 0.012) : null, x = E - 0.13, y = c.h(x, 0.36), P = pill(x - 0.035, y - 0.012, x + 0.02, y + 0.03, 0.014); if (m) sh.hole(m, { floor: d.mesh === 'slats' ? 'mesh' : d.mesh, depth: 0.05, rim: 0.012 }); sh.hole(P, { floor: 'mesh', depth: 0.035, rim: 0.007 }); sh.skin(); sh.rail({ a1: E - 0.05, y: lipLine(c, 0.003), sec: [[-0.03, 0.008], [0.01, 0.005], [0.014, -0.003], [0.007, -0.011], [-0.03, -0.01]], mat: 'paint', end: 0.7 }); if (d.ind) ends(c); return { y: big ? c.h(0, 0.7) : 0 };
}
// Yarım krom: two short chrome quarters at the corners of a clean panel, the middle stays free.
export function yarim(c) {
  const { sh, F, E, d } = c; sh.offF = () => 0; const w = F * 0.5, y = c.h(0, 0.27), r = clamp(c.H0 * 0.075, 0.011, 0.02); if (c.H0 > 0.13) sh.hole(pill(-w, y, w, y, r), { floor: 'mesh', depth: 0.035, rim: 0.006 }); sh.skin(); bar(c, { f: 0.7, from: F * 0.62, h: 0.026, w: 0.02, out: 0.03, rub: false }); if (d.ind) ends(c); return { y: c.h(0, 0.68) };
}
