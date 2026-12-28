// Vehicles of the town's road service, drawn with the tools of the traffic builder: snow plough, salt spreader, sweeper, street washer and the crew for trees and parks.
import { srgb } from '../util.js';

export const DIM3 = {
  grey: { len: 8.5, wid: 2.4, h: 3.4, axF: 3.56, axR: -2.29, r: 0.66, w: 0.4 },
  karm: { len: 5.4, wid: 2.0, h: 2.7, axF: 1.4, axR: -1.45, r: 0.41, w: 0.24 }, cop2: { len: 8.0, wid: 2.4, h: 3.2, axF: 2.7, axR: -1.1, r: 0.5, w: 0.3 }, midi: { len: 8.7, wid: 2.3, h: 2.8, axF: 1.7, axR: -1.8, r: 0.45, w: 0.28 },
  kar: { len: 7.4, wid: 2.42, h: 3.05, axF: 2.3, axR: -2.0, r: 0.5, w: 0.34 }, tuz: { len: 7.0, wid: 2.36, h: 2.95, axF: 2.2, axR: -1.8, r: 0.47, w: 0.3 }, supur: { len: 4.7, wid: 1.9, h: 2.5, axF: 1.35, axR: -1.25, r: 0.36, w: 0.24 },
  yika: { len: 7.6, wid: 2.4, h: 2.95, axF: 2.5, axR: -2.0, r: 0.47, w: 0.3 }, bahce: { len: 6.0, wid: 2.1, h: 3.2, axF: 1.95, axR: -1.65, r: 0.38, w: 0.24 },
};
export const MASS3 = { grey: 14500, karm: 5600, cop2: 15000, midi: 8200, kar: 14000, tuz: 11500, supur: 4200, yika: 13000, bahce: 4800 };
export const PAINT3 = { grey: () => '#e8b51c', karm: () => '#ef7a10', cop2: () => '#e07b1c', midi: () => ['#e9ece9', '#2f86b8', '#1f9a8a', '#c9352b'][Math.floor(Math.random() * 4)], kar: () => '#ef7a10', tuz: () => '#ef7a10', supur: () => '#f3f3ee', yika: () => '#2b7fb8', bahce: () => '#3f8f4a' };
export function crewBody(kind, { g, slab, pane, sideP, B, hl, hw, D, dk }) {
  const W = [1, 1, 1], steel = srgb('#8a8f93'), amber = srgb('#ff9a1f'), white = srgb('#eef0ec'), refl = srgb('#d8232a');
  const cab = (l0, top) => { slab(l0, hl, 0.5, top, hw - 0.06, W, 1, 0.2); pane(-hw + 0.22, top - 1.12, hw - 0.22, top - 0.26, hl + 0.01); sideP(l0 + 0.42, hl - 0.32, top - 1.06, top - 0.34, hw - 0.05); B(0, top, l0 + 0.55, 1.25, 0.15, 0.26, amber); B(0, 0.62, (l0 - hl) / 2, 0.9, 0.32, D.len - 1.8, dk); };
  // Red and white warning stripes on the back.
  const stripes = (y0, y1, w = hw - 0.1) => { const n = 7; for (let k = 0; k < n; k++) pane(-w + (k * 2 * w) / n, y0, -w + ((k + 1) * 2 * w) / n, y1, -hl - 0.012, true, k % 2 ? refl : white, 0); };
  if (kind === 'kar' || kind === 'tuz') {
    const l0 = hl - 2.05, a = -hl + 0.55, b = l0 - 0.18, top = D.h - 0.25; cab(l0, 2.6); // Hopper: wide above, narrow at the bottom, full of salt.
    for (const s of [-1, 1]) { const q = [[s * (hw - 0.03), top, -a], [s * (hw - 0.03), top, -b], [s * 0.42, 1.12, -b], [s * 0.42, 1.12, -a]]; if (s > 0) g.quad(q[3], q[2], q[1], q[0], W, 1); else g.quad(q[0], q[1], q[2], q[3], W, 1); for (let l = a; l <= b + 0.01; l += (b - a) / 4) g.bar([s * (hw - 0.02), top, -l], [s * 0.46, 1.1, -l], 0.07, 0.07, steel); }
    for (const l of [a, b]) { g.quad([0.42, 1.12, -l], [hw - 0.03, top, -l], [-hw + 0.03, top, -l], [-0.42, 1.12, -l], W, 1); g.quad([-0.42, 1.12, -l], [-hw + 0.03, top, -l], [hw - 0.03, top, -l], [0.42, 1.12, -l], W, 1); }
    B(0, top - 0.16, (a + b) / 2, hw * 1.86, 0.12, b - a - 0.05, srgb('#e6e4df')); B(0, top - 0.06, (a + b) / 2, hw * 0.9, 0.16, (b - a) * 0.72, srgb('#eceae5')); for (const s of [-1, 1]) B(s * (hw - 0.04), top - 0.02, (a + b) / 2, 0.08, 0.1, b - a, steel);
    B(0, 0.92, (a + b) / 2, 0.86, 0.22, b - a, dk); B(0, 0.52, -hl + 0.16, 0.5, 0.62, 0.34, steel); g.cyl(0, 0.44, hl - 0.02, 0.36, 0.36, 0.05, steel, 0, 14); stripes(1.2, 1.5, hw - 0.5); for (const s of [-1, 1]) B(s * (hw - 0.16), 0.4, 0.1, 0.24, 0.5, 1.2, steel);
    if (kind === 'kar') { B(0, 0.42, hl + 0.14, 1.0, 0.62, 0.22, dk); for (const s of [-1, 1]) { g.cyl(s * 0.72, 2.55, -(hl - 0.2), 0.05, 0.05, 0.42, dk, 0, 8); B(s * 0.72, 2.9, hl - 0.16, 0.34, 0.2, 0.12, white); } }
  }
  if (kind === 'supur') {
    slab(hl - 1.75, hl, 0.42, 2.18, hw - 0.05, W, 1, 0.3); pane(-hw + 0.18, 0.95, hw - 0.18, 2.0, hl + 0.01); sideP(hl - 1.5, hl - 0.22, 0.95, 1.92, hw - 0.04); slab(-hl, hl - 1.82, 0.62, D.h - 0.12, hw, W, 1, 0.34); B(0, D.h - 0.14, -0.9, 0.9, 0.16, 0.9, steel); B(0, 2.18, hl - 1.0, 0.9, 0.14, 0.22, amber); sideP(-hl + 0.25, hl - 2.0, 1.15, 1.45, hw + 0.012, srgb('#2f8f5a'), 0);
    B(0, 0.16, -0.1, 1.5, 0.26, 0.6, dk); g.cyl(hw - 0.24, 0.3, -(0.35), 0.13, 0.17, 0.75, dk, 0, 10); stripes(0.85, 1.05);
  }
  if (kind === 'yika') {
    const l0 = hl - 2.0; cab(l0, 2.55); const n = 18, a = -hl + 0.2, b = l0 - 0.2, R = 0.94, cy = 1.92; for (let i = 0; i < n; i++) { const P = (k) => { const t = (k / n) * 6.2832; return [Math.cos(t) * (hw - 0.1), cy + Math.sin(t) * R]; }, p = P(i), q = P(i + 1); g.quad([q[0], q[1], -a], [p[0], p[1], -a], [p[0], p[1], -b], [q[0], q[1], -b], W, 1); g.tri([0, cy, -a], [p[0], p[1], -a], [q[0], q[1], -a], W, 1); g.tri([0, cy, -b], [q[0], q[1], -b], [p[0], p[1], -b], W, 1); }
    for (const l of [a + 0.7, (a + b) / 2, b - 0.7]) for (const s of [-1, 1]) B(s * (hw - 0.32), 0.92, l, 0.3, 0.3, 0.16, steel); sideP(a + 0.6, b - 0.6, 1.78, 2.06, hw - 0.085, white, 0); g.cyl(0, cy + R - 0.03, -(a + b) / 2, 0.3, 0.3, 0.12, steel, 0, 14); B(0, 0.34, hl + 0.1, hw * 1.8, 0.1, 0.12, steel); for (let k = -3; k <= 3; k++) B(k * 0.32, 0.28, hl + 0.14, 0.07, 0.08, 0.1, dk); B(0, 0.5, -hl + 0.02, hw * 1.8, 0.3, 0.12, dk); stripes(0.55, 0.78);
  }
  if (kind === 'bahce') {
    const l0 = hl - 1.8; cab(l0, 2.2); B(0, 0.86, -hl / 2 - 0.1, hw * 1.94, 0.08, D.len - 2.2, steel); for (const s of [-1, 1]) B(s * (hw - 0.05), 0.92, -hl / 2 - 0.1, 0.06, 0.52, D.len - 2.2, W); B(0, 0.92, -hl + 0.12, hw * 1.9, 0.52, 0.06, W); // Folded lifting arm with its basket, and the green waste of the morning.
    B(0, 0.94, l0 - 0.45, 0.5, 0.7, 0.5, dk); g.bar([0, 1.6, -(l0 - 0.45)], [0, 2.72, 1.7], 0.18, 0.2, amber); g.bar([0, 2.72, 1.7], [0, 2.95, -(l0 - 0.9)], 0.15, 0.16, amber); for (const s of [-1, 1]) { g.bar([s * 0.36, 2.42, -(l0 - 0.5)], [s * 0.36, 2.42, -(l0 - 1.2)], 0.04, 0.04, steel); g.bar([s * 0.36, 3.1, -(l0 - 0.5)], [s * 0.36, 3.1, -(l0 - 1.2)], 0.04, 0.04, steel); } B(0, 2.38, l0 - 0.85, 0.76, 0.05, 0.72, steel);
    const leaf = srgb('#3e5a2c'), leaf2 = srgb('#55702f'); for (let k = 0; k < 9; k++) g.box(((k * 37) % 13) / 13 * 1.3 - 0.65, 0.95 + ((k * 17) % 5) * 0.05, 0.6 + ((k * 23) % 11) / 11 * 1.6, 0.55, 0.42, 0.5, k % 2 ? leaf : leaf2, 0, k * 0.9); stripes(1.0, 1.2);
  }
}
