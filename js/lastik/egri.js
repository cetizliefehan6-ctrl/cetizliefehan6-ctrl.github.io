// Some models were drawn with their wheels already leaning or turned to one side; spun like that, they wobble. Measured once (lean and turn of the axle as slopes, true width): the wheel is set straight and the lean goes to the suspension, where it belongs.
import * as THREE from 'three';
const T = { m3: { F: [0.0866, 0, 0.287] }, p930: { F: [0, -0.335, 0.236] }, sx180: { F: [0.1397, 0, 0.268], R: [0.0432, 0, 0.273] }, p504: { F: [-0.0027, 0.0061, 0.18], R: [0.0445, 0, 0.18] }, z280: { F: [0.0612, 0, 0.277], R: [0.0436, 0, 0.277] }, m5: { F: [0.0349, 0, 0.303], R: [0.0174, 0, 0.352] }, rs7: { F: [0.0154, 0, 0.3] }, rs6: { F: [0.0174, 0, 0.298] }, spyder: { F: [0.0175, 0, 0.257], R: [0.0262, 0, 0.307] }, cayenne: { F: [0.0172, 0, 0.297], R: [0.0172, 0, 0.321] }, tr6: { F: [0.0175, 0, 0.211], R: [0.0262, 0, 0.222] } };
const X = new THREE.Vector3(1, 0, 0), axle = (t) => new THREE.Vector3(1, -t[0], -t[1]).normalize(), end = (id, rear) => { const t = T[id]; return t ? (rear && t.R) || (!rear && t.F) || null : null; };
// `rear` says which wheel of the file is meant; a car with one wheel for both axles has only a front one.
export const width = (id, rear, w) => end(id, rear)?.[2] ?? w;
// Turns the points and normals of a wheel piece, once.
export function straight(p, id, rear, c) {
  const t = end(id, rear); if (!t || p.set) return; p.set = true; const q = new THREE.Quaternion().setFromUnitVectors(axle(t), X), v = new THREE.Vector3(), C = new THREE.Vector3(...c), P = p.geo.attributes.position, N = p.geo.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(C).applyQuaternion(q).add(C); P.setXYZ(i, v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyQuaternion(q).normalize(); N.setXYZ(i, v.x, v.y, v.z); } P.needsUpdate = true; (N.data || N).needsUpdate = true;
}
// Hoses, springs and arms that came with a wheel must not turn with it: everything that lies wholly inside of the wheel or beyond its tread is left out. Done once, in place.
export function tidy(p, c, R, w) {
  if (p.neat) return; p.neat = true; const P = p.geo.attributes.position.array, ix = p.geo.index, I = ix.array, off = (v) => P[v * 3] - c[0] > w * 0.62 || Math.hypot(P[v * 3 + 1] - c[1], P[v * 3 + 2] - c[2]) > R * 1.05; let n = 0, cut = 0; const lod = p.lod.map(([o, len]) => { const s = n; for (let i = o; i < o + len; i += 3) { const a = I[i], e = I[i + 1], f = I[i + 2]; if (off(a) && off(e) && off(f)) cut++; else { I[n++] = a; I[n++] = e; I[n++] = f; } } return [s, n - s]; }); if (cut) { p.lod = lod; ix.needsUpdate = true; }
}
// How a car carries its wheels: the lean of one axle in radians, top towards the middle of the car.
export const lean = (id, rear) => { const t = T[id]; return Math.atan(((rear ? t?.R || t?.F : t?.F) || [0])[0]); };
