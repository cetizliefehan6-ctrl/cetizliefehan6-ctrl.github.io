// Where the exhaust gases leave each car, measured on the models one by one, and how they look.
// Metres on the right-hand side: distance from the middle, height, how far back the pipe ends, radius. Every pipe has a twin on the left.
import * as THREE from 'three';
import { PIPES_NEW, ONE_NEW } from './arrivals.js';
import { SHAPE } from './carData.js';
import { GeoBuilder, clamp01 } from './util.js';

export const PIPES = {
  m3: [[0.331, 0.223, 2.262, 0.034], [0.246, 0.223, 2.282, 0.034]], // four round ones close to the middle
  m340: [[0.544, 0.307, 2.27, 0.052]], // one flat opening on each side
  cls: [[0.613, 0.341, 2.376, 0.045], [0.496, 0.346, 2.405, 0.045]], // four square ones
  cayenne: [[0.67, 0.355, 2.36, 0.048], [0.552, 0.358, 2.384, 0.05]],
  rs7: [[0.622, 0.305, 2.31, 0.075]], // two large ovals
  g63: [[0.985, 0.345, 0.6, 0.04], [0.985, 0.345, 0.715, 0.04]], // sideways, under the rear doors
  m4: [[0.389, 0.349, 2.35, 0.044], [0.275, 0.349, 2.357, 0.044]],
  rs6: [[0.683, 0.311, 2.383, 0.046], [0.563, 0.311, 2.413, 0.046]],
  gls: [[0.665, 0.462, 2.46, 0.055]], // one wide opening on each side
  spyder: [[0.298, 0.234, 2.16, 0.05]], // two in the middle
  m5: [[0.599, 0.332, 2.434, 0.042], [0.489, 0.332, 2.467, 0.042]],
  s: [[0.639, 0.333, 2.644, 0.04], [0.533, 0.333, 2.662, 0.04]],
  c7: [[0.057, 0.324, 2.166, 0.046], [0.171, 0.324, 2.166, 0.046]], // four round ones in the middle
  e46: [[0.33, 0.276, 2.176, 0.036], [0.25, 0.276, 2.176, 0.036]], // four round ones, in pairs
  ae86: [[-0.471, 0.256, 2.04, 0.036]], // one large pipe on the left
  pgt: [[-0.34, 0.25, 1.79, 0.038]], // one pipe on the left
  astra: [[-0.46, 0.30, 2.12, 0.042]], // one pipe on the left
  p930: [[-0.51, 0.235, 1.975, 0.045]], // one pipe on the left
  r34: [[-0.41, 0.28, 2.21, 0.066]], // one wide pipe on the left
  p570: [[-0.50, 0.33, 2.16, 0.055]], // one oval pipe on each side
  sl3: [[-0.468, 0.175, 2.03, 0.034]], // one pipe on the left
  mini: [[-0.009, 0.215, 1.475, 0.022]], // one small pipe in the middle
  nsx: [[-0.545, 0.225, 2.09, 0.048]], // one pipe on each side
  giulia: [[-0.205, 0.212, 1.92, 0.024]], // one small pipe on the left
  f500: [[-0.20, 0.205, 1.475, 0.016]], // one little pipe on the left
  mx5: [[0.44, 0.222, 1.84, 0.026]], // one pipe on the right
  beetle: [[-0.18, 0.332, 2.07, 0.018]], // a slim pipe on each side
  civic: [[-0.52, 0.262, 2.24, 0.030]], // one pipe under the bumper, on the left
  ken: [[-0.475, 0.248, 2.14, 0.040]], // two pipes side by side on the left
  z280: [[-0.423, 0.259, 1.825, 0.036]], // one pipe on the left
  passat: [[0.52, 0.245, 2.22, 0.03]], // hidden: the pipes end below the bumper and point down, the chrome frames above them are blind
  golf: [[0.57, 0.304, 2.079, 0.042], [0.444, 0.304, 2.098, 0.042]],
  golfb: [[0.571, 0.308, 2.093, 0.042], [0.441, 0.308, 2.096, 0.042]],
  e60: [[0.561, 0.285, 2.361, 0.042], [0.437, 0.282, 2.371, 0.042]],
  ...PIPES_NEW,
};
const ONE = { ae86: 1, astra: 1, civic: 1, f500: 1, giulia: 1, ken: 1, mx5: 1, p930: 1, pgt: 1, r34: 1, sl3: 1, z280: 1, ...ONE_NEW }; // cars whose pipes sit on one side only
const WAY = { g63: [0.96, -0.08, 0.26], passat: [0, -0.5, 0.87] }, BACK = [0, 0, 1];
// All outlets of a car as { x, y, z, d: [x, y, z] the way the gas leaves, r }. With the bolt-on pair, those blow too.
export function pipesOf(id, quad = false) {
  if (SHAPE[id].bike) return SHAPE[id].tips.map(([x, y, z, r]) => ({ x, y, z, d: [0.12, 0.05, 0.99], r }));
  const out = [], w = WAY[id] || BACK; for (const s of ONE[id] ? [1] : [-1, 1]) for (const [x, y, z, r] of PIPES[id] || []) out.push({ x: s * x, y, z, d: [s * w[0], w[1], w[2]], r }); if (quad) for (const s of [-1, 1]) { const t = SHAPE[id].tips.at(-1), r = Math.min(0.055, Math.max(0.036, t[3])); out.push({ x: s * (Math.abs(t[0]) - r * 2.35 - 0.02), y: t[1], z: t[2], d: BACK, r }); } return out;
}
// Only a car that leaves the factory with one pipe a side can take a second pair.
export const canQuad = (id) => PIPES[id]?.length === 1 && id !== 'gls' && !ONE[id];
// Bolt-on tips over the factory pipes: 1 round, 2 large, 3 cannon, 4 square, 5 slash cut. They never touch each other.
export function tipGeo(id, kind, quad = false) {
  const L = pipesOf(id, quad), g = new GeoBuilder(), W = [1, 1, 1], K = [0, 0, 0], v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), bike = !!SHAPE[id].bike;
  for (const e of L) {
    let gap = 1; for (const f of L) if (f !== e) gap = Math.min(gap, Math.hypot(f.x - e.x, f.y - e.y)); const want = { 1: Math.max(e.r * 1.16, bike ? 0.03 : 0.043), 2: Math.max(e.r * 1.34, bike ? 0.037 : 0.053), 3: Math.max(e.r * 1.6, bike ? 0.045 : 0.068), 4: Math.max(e.r * 1.14, bike ? 0.03 : 0.043), 5: Math.max(e.r * 1.24, bike ? 0.034 : 0.05) }[kind], R = Math.max(e.r * 1.03, Math.min(want, gap / 2 - 0.003, e.y - 0.09)), len = bike ? 0.07 : 0.15, out = kind === 3 ? 0.05 : 0.032;
    q.setFromUnitVectors(Z, v.set(...e.d).normalize()); const at = (z) => new THREE.Matrix4().compose(new THREE.Vector3(e.x, e.y, e.z).addScaledVector(v.set(...e.d).normalize(), z), q, one), n = kind === 4 ? 4 : 28, turn = kind === 4 ? Math.PI / 4 : 0, rr = kind === 4 ? R * 1.3 : R, tube = (r, l, inside) => { const t = new THREE.CylinderGeometry(r, r * (kind === 3 ? 0.9 : 0.97), l, n, 1, true, turn).rotateX(Math.PI / 2), p = t.attributes.position; if (kind === 5) for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) - (p.getY(i) + r) * 0.42); if (inside) { t.scale(-1, 1, 1); } return t; };
    g.geo(tube(rr, len, false), at(out - len / 2), W); g.geo(tube(rr * 0.9, len * 0.96, true), at(out - len / 2 + 0.002), K);
    if (kind === 4) for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, w = R * 1.84, b = new THREE.BoxGeometry(w * 1.04, 0.006, 0.012); b.translate(0, w / 2, 0).rotateZ(a); g.geo(b, at(out), W); } else { const t = new THREE.TorusGeometry(R * 0.965, R * 0.06, 8, 32), p = t.attributes.position; if (kind === 5) for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (p.getY(i) + R) * 0.42); g.geo(t, at(out), W); }
  }
  return [g.build(), 'tips'];
}
const P = new THREE.Vector3(), D = new THREE.Vector3(), WARM = [1.02, 1.03, 1.06], BURNT = [0.5, 0.5, 0.52];
// One breath from every pipe. k 0 to 1 is the pressure (0 idling), cold 0 to 1 how visible the vapour is, vel what the car takes along. Cars with two pipes a side let them take turns, so that the cloud stays the same.
export function breathe(fx, pipes, pos, quat, { k = 0, cold = 0, vx = 0, vz = 0, burnt = 0, chance = 1 } = {}) {
  const c = burnt > 0.5 ? BURNT : WARM, n = pipes.length > 2 ? 0.62 : 1; for (const e of pipes) {
    if (Math.random() > chance * n) continue; P.set(e.x, e.y, e.z).applyQuaternion(quat).add(pos); D.set(e.d[0], e.d[1], e.d[2]).applyQuaternion(quat); const v = 0.7 + k * 2.6 + Math.random() * 0.35, j = 0.16 + k * 0.3; P.addScaledVector(D, 0.03);
    fx.emit(P.x, P.y, P.z, vx * 0.55 + D.x * v + (Math.random() - 0.5) * j, 0.12 + D.y * v * 0.6 + cold * 0.12 + Math.random() * 0.12, vz * 0.55 + D.z * v + (Math.random() - 0.5) * j, e.r * 1.05, 0.3 + cold * 0.28 + k * 0.6, 0.8 + cold * 0.6 + k * 0.5, c, clamp01(0.06 + cold * 0.075 + k * 0.1), 0, pos.y);
  }
}
// How clearly exhaust shows in the air: hardly in summer heat, thick in frost and with a cold engine.
export const vapour = (air, temp = 90) => clamp01(clamp01((15 - air) / 17) + clamp01((60 - temp) / 60) * 0.45);
