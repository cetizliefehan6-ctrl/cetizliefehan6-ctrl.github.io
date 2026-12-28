// What makes each engine sound the way it does: which cylinder fires when and into which pipe, how big it is, how it breathes and what its factory exhaust looks like.
/* seq    pipes in firing order (0 = first bank, 1 = second); `at` gives the firing points in degrees when they are not evenly spread
   d      litres per cylinder          pl  header length in metres      head  cast / tube / long: how unequal the header pipes are
   pipe   mm                            two  separate pipes to the back    gap  how much further the second bank travels, metres
   sil    factory silencer: litres, dB of packing, length of pipe to it    tip  mm
   tb     turbos: how much the wheel swallows (0 none, 1 much)             bov  factory blow-off
   air    itb single throttles, carb open carburettors, box an air box, tb a pressurised intake        ai  loudness of the intake
   mech   what is heard of the metal: di direct injection, push pushrods, air air cooling, old, chain   mk  its loudness
   ro     how unevenly it runs at idle     hot  how gladly it bangs on the overrun      lev  loudness of the whole car */
import { ENGINES_NEW } from '../arrivals.js';
const V8X = [0, 1, 0, 1, 1, 0, 1, 0], V8M = [0, 1, 0, 0, 1, 0, 1, 1], V8P = [0, 0, 1, 0, 1, 1, 0, 1], V8G = [0, 1, 0, 1, 1, 0, 1, 0], ALT = (n) => Array.from({ length: n }, (_, i) => i % 2), ONE = (n) => Array(n).fill(0);
const C = (o) => ({ pl: 0.45, head: 'cast', pipe: 58, two: 0, gap: 0, sil: [16, 14, 2.6], tip: 70, tb: 0, air: 'box', ai: 0.5, mech: 'chain', mk: 0.5, ro: 0.4, hot: 0.4, lev: 1, ...o });
export const ENGINES = {
  /* ---- cars ---- */
  pgt: C({ seq: ONE(4), d: 0.343, tb: 0.55, bov: 'open', air: 'tb', pipe: 50, sil: [10, 9, 2.4], tip: 60, mech: 'old', ro: 0.6, hot: 0.55 }),
  f500: C({ seq: ONE(2), d: 0.25, pl: 0.35, head: 'tube', pipe: 32, sil: [4, 0, 0.5], tip: 30, air: 'carb', ai: 0.4, mech: 'air', mk: 1, ro: 1, hot: 0.1, lev: 0.8 }),
  beetle: C({ seq: [0, 1, 1, 0], d: 0.373, pl: 0.6, head: 'uneq', pipe: 38, two: 0, gap: 0.55, sil: [9, 0, 0.5], tip: 32, chirp: 1, air: 'carb', ai: 0.35, mech: 'air', mk: 0.95, ro: 0.8, hot: 0.15, lev: 0.9 }),
  mini: C({ seq: ONE(4), d: 0.319, pl: 0.35, head: 'siam', pipe: 42, sil: [6, 6, 1.9], tip: 45, air: 'carb', ai: 0.7, mech: 'push', mk: 0.7, ro: 0.7, hot: 0.4 }),
  mx5: C({ seq: ONE(4), d: 0.4, pl: 0.5, head: 'tube', pipe: 50, sil: [11, 11, 2.6], tip: 55, ai: 0.65, ro: 0.4, hot: 0.35 }),
  astra: C({ seq: ONE(4), d: 0.4, tb: 0.65, air: 'tb', pipe: 55, sil: [16, 16, 3], tip: 65, mech: 'di', ro: 0.3, hot: 0.25, lev: 0.85 }),
  ae86: C({ seq: ONE(4), d: 0.397, pl: 0.55, head: 'tube', pipe: 50, sil: [9, 8, 2.5], tip: 60, air: 'itb', ai: 0.85, ro: 0.5, hot: 0.6 }),
  m3: C({ seq: V8X, d: 0.5, pl: 0.6, head: 'long', pipe: 60, two: 1, gap: 0.189, sil: [22, 10, 2.9], tip: 76, air: 'itb', ai: 1, ro: 0.35, hot: 0.55, lev: 1.05 }),
  e46: C({ seq: ALT(6), d: 0.541, pl: 0.5, head: 'long', pipe: 60, two: 1, gap: 0.054, sil: [20, 9, 2.9], tip: 70, air: 'itb', ai: 1, ro: 0.35, hot: 0.55, rasp: 1 }),
  passat: C({ seq: ONE(4), d: 0.496, tb: 0.7, air: 'tb', pipe: 60, sil: [22, 18, 3.1], tip: 75, mech: 'di', ro: 0.2, hot: 0.2, dsg: 1, lev: 0.8 }),
  civic: C({ seq: ONE(4), d: 0.375, tb: 0.65, air: 'tb', pipe: 52, sil: [16, 15, 2.9], tip: 65, mech: 'di', ro: 0.3, hot: 0.2, lev: 0.85 }),
  giulia: C({ seq: ONE(4), d: 0.3925, pl: 0.5, head: 'tube', pipe: 45, sil: [7, 6, 2.4], tip: 45, air: 'carb', ai: 0.95, mech: 'old', ro: 0.55, hot: 0.55 }),
  m340: C({ seq: ALT(6), d: 0.5, tb: 0.5, air: 'tb', ai: 0.45, pipe: 70, sil: [26, 9, 3], tip: 100, mech: 'di', ro: 0.2, hot: 0.6, rasp: 0.4 }),
  z280: C({ seq: ALT(6), d: 0.459, pl: 0.45, pipe: 50, sil: [10, 6, 2.7], tip: 50, ai: 0.7, mech: 'old', ro: 0.5, hot: 0.4 }),
  cls: C({ seq: V8M, d: 0.683, tb: 0.35, air: 'tb', ai: 0.5, pipe: 64, two: 1, gap: 0.294, sil: [24, 6, 3], tip: 85, mech: 'di', ro: 0.4, hot: 0.85, lev: 1.1 }),
  cayenne: C({ seq: V8P, d: 0.5, tb: 0.5, air: 'tb', pipe: 64, two: 1, gap: 0.252, sil: [26, 9, 3], tip: 85, mech: 'di', ro: 0.3, hot: 0.5 }),
  ken: C({ seq: ALT(6), d: 0.3315, pl: 0.6, head: 'long', pipe: 55, sil: [6, 4, 2.6], tip: 60, air: 'carb', ai: 1.1, mech: 'old', ro: 0.6, hot: 0.6, rasp: 0.6, lev: 1.05 }),
  r34: C({ seq: ALT(6), d: 0.428, tb: 0.5, bov: 'flutter', air: 'tb', ai: 0.6, pipe: 72, sil: [16, 5, 3], tip: 100, mech: 'chain', ro: 0.5, hot: 0.7, lev: 1.05 }),
  rs7: C({ seq: V8X, d: 0.5, tb: 0.45, air: 'tb', pipe: 66, two: 1, gap: 0.273, sil: [24, 7, 3.1], tip: 100, mech: 'di', ro: 0.3, hot: 0.8, dsg: 1, lev: 1.05 }),
  c7: C({ seq: V8G, d: 0.777, pl: 0.55, pipe: 68, two: 1, gap: 0.336, sil: [22, 4, 2.9], tip: 100, ai: 0.6, mech: 'push', ro: 0.75, hot: 0.55, lev: 1.12 }),
  p930: C({ seq: ALT(6), d: 0.55, tb: 0.6, bov: 'flutter', air: 'tb', pipe: 60, sil: [16, 7, 0.8], tip: 70, mech: 'air', mk: 0.9, ro: 0.6, hot: 0.5 }),
  nsx: C({ seq: ALT(6), d: 0.496, pl: 0.5, head: 'tube', pipe: 55, two: 0, gap: 0.09, sil: [18, 8, 0.9], tip: 70, air: 'box', ai: 1, ro: 0.35, hot: 0.4 }),
  g63: C({ seq: V8M, d: 0.498, tb: 0.3, air: 'tb', pipe: 64, two: 1, gap: 0.378, sil: [16, 3, 1.9], tip: 75, mech: 'di', ro: 0.5, hot: 0.95, lev: 1.12 }),
  m4: C({ seq: ALT(6), d: 0.499, tb: 0.35, air: 'tb', ai: 0.5, pipe: 72, two: 1, gap: 0.045, sil: [18, 3, 3], tip: 100, mech: 'di', ro: 0.35, hot: 0.85, rasp: 0.8, lev: 1.08 }),
  rs6: C({ seq: V8X, d: 0.5, tb: 0.35, air: 'tb', pipe: 70, two: 1, gap: 0.294, sil: [18, 3, 3.1], tip: 102, mech: 'di', ro: 0.4, hot: 1, dsg: 1, lev: 1.1 }),
  gls: C({ seq: V8M, d: 0.498, tb: 0.6, air: 'tb', ai: 0.25, pipe: 64, two: 1, gap: 0.21, sil: [30, 18, 3.3], tip: 85, mech: 'di', mk: 0.25, ro: 0.15, hot: 0.05, lev: 0.7 }),
  spyder: C({ seq: ALT(6), d: 0.666, pl: 0.6, head: 'long', pipe: 65, two: 1, gap: 0.045, sil: [14, 3, 0.9], tip: 85, air: 'itb', ai: 1.2, mech: 'di', ro: 0.35, hot: 0.6, lev: 1.1 }),
  p570: C({ seq: ALT(8), d: 0.475, tb: 0.4, air: 'tb', ai: 0.5, pipe: 64, two: 1, gap: 0.023, sil: [12, 4, 0.8], tip: 95, ro: 0.45, hot: 0.7, bov: 'open', lev: 1.05 }),
  m5: C({ seq: V8X, d: 0.55, tb: 0.4, air: 'tb', pipe: 68, two: 1, gap: 0.21, sil: [24, 6, 3.1], tip: 100, mech: 'di', ro: 0.35, hot: 0.75, lev: 1.05 }),
  s: C({ seq: V8M, d: 0.74, tb: 0.35, air: 'tb', pipe: 70, two: 1, gap: 0.315, sil: [24, 5, 3.2], tip: 90, mech: 'di', ro: 0.35, hot: 0.7, lev: 1.08 }),
  sl3: C({ seq: ALT(6), d: 0.499, pl: 0.5, head: 'tube', pipe: 58, sil: [10, 3, 2.4], tip: 60, ai: 0.8, mech: 'old', mk: 0.7, ro: 0.55, hot: 0.4, rasp: 0.4 }),
  golf: C({ seq: ONE(4), d: 0.496, tb: 0.45, bov: 'recirc', air: 'tb', ai: 0.6, pipe: 72, sil: [18, 6, 3], tip: 90, mech: 'di', ro: 0.4, hot: 0.95, dsg: 1 }),
  golfb: C({ seq: ONE(4), d: 0.496, tb: 0.3, bov: 'open', air: 'tb', ai: 0.7, pipe: 76, sil: [12, 3, 3], tip: 102, mech: 'di', ro: 0.5, hot: 1.1, dsg: 1, lev: 1.08 }),
  e60: C({ seq: ALT(10), d: 0.5, pl: 0.6, head: 'long', pipe: 62, two: 1, gap: 0.113, sil: [22, 7, 3.1], tip: 80, air: 'itb', ai: 1.2, ro: 0.35, hot: 0.55, rasp: 0.7, lev: 1.1 }),
  /* ---- motorcycles ---- */
  mt07: C({ bike: 1, seq: ONE(2), at: [0, 270], d: 0.345, pl: 0.55, head: 'long', pipe: 45, sil: [5, 5, 0.5], tip: 40, ai: 0.7, mk: 0.6, ro: 0.5, hot: 0.5 }),
  duke: C({ bike: 1, seq: [0, 1], at: [0, 285], d: 0.65, pl: 0.75, head: 'uneq', pipe: 55, gap: 0.3, sil: [6, 4, 0.55], tip: 50, ai: 0.8, mk: 0.7, ro: 0.7, hot: 0.7, lev: 1.08 }),
  vino: C({ bike: 1, seq: ONE(1), d: 0.124, pl: 0.5, head: 'tube', pipe: 24, sil: [2.6, 3, 0.2], tip: 20, ai: 0.4, mk: 0.7, cvt: 1, ro: 0.4, hot: 0.05, lev: 0.75 }),
  bravo: C({ bike: 1, two2: 1, seq: ONE(1), d: 0.05, pl: 0.22, head: 'exp', pipe: 20, sil: [1.1, 3, 0.15], tip: 14, air: 'carb', ai: 0.5, mech: 'air', mk: 0.7, ro: 0.8, hot: 0, lev: 0.75 }),
  cub: C({ bike: 1, seq: ONE(1), d: 0.11, pl: 0.55, head: 'tube', pipe: 24, sil: [2.2, 3, 0.2], tip: 20, air: 'carb', ai: 0.4, mech: 'air', mk: 0.8, ro: 0.5, hot: 0.05, lev: 0.8 }),
  r3: C({ bike: 1, seq: ONE(2), at: [0, 180], d: 0.16, pl: 0.5, head: 'tube', pipe: 38, sil: [4, 6, 0.5], tip: 35, ai: 0.7, mk: 0.6, ro: 0.4, hot: 0.3, lev: 0.95 }),
  v4: C({ bike: 1, seq: [0, 1, 0, 1], at: [0, 90, 290, 380], d: 0.276, pl: 0.55, head: 'long', pipe: 50, gap: 0.25, sil: [6, 3, 0.5], tip: 48, air: 'itb', ai: 1.1, mk: 0.8, ro: 0.55, hot: 0.8, lev: 1.12 }),
  ds200: C({ bike: 1, seq: ONE(1), d: 0.197, pl: 0.65, head: 'tube', pipe: 32, sil: [2.6, 3, 0.4], tip: 28, air: 'carb', ai: 0.6, mech: 'air', mk: 0.8, ro: 0.6, hot: 0.4 }),
  dt125: C({ bike: 1, two2: 1, seq: ONE(1), d: 0.123, pl: 0.28, head: 'exp', pipe: 30, sil: [0.9, 8, 0.3], tip: 20, air: 'carb', ai: 0.6, mech: 'old', mk: 0.7, ro: 0.9, hot: 0, lev: 0.95 }),
  kx300: C({ bike: 1, two2: 1, seq: ONE(1), d: 0.29, pl: 0.3, head: 'exp', pipe: 38, sil: [0.9, 6, 0.3], tip: 24, air: 'carb', ai: 0.7, mech: 'old', mk: 0.6, ro: 1, hot: 0, lev: 1.08 }),
  rod: C({ bike: 1, seq: [0, 1], at: [0, 300], d: 0.565, pl: 0.7, head: 'uneq', pipe: 48, two: 1, gap: 0.25, sil: [4, 2, 0.4], tip: 48, ai: 0.6, mk: 0.6, ro: 0.7, hot: 0.5, lev: 1.08 }),
  glide: C({ bike: 1, seq: [0, 1], at: [0, 315], d: 0.85, pl: 0.7, head: 'uneq', pipe: 45, two: 1, gap: 0.5, sil: [5, 1.5, 0.5], tip: 50, ai: 0.5, mech: 'push', mk: 0.8, ro: 1, hot: 0.45, lev: 1.12 }),
  hyper: { bike: 1, elec: 1 },
  /* ---- others on the road and the water ---- */
  petrol: C({ seq: ONE(4), d: 0.4, sil: [18, 16, 2.9], ro: 0.3 }),
  diesel: C({ seq: ONE(4), d: 0.49, tb: 0.8, air: 'tb', sil: [18, 14, 3], mech: 'diesel', mk: 1.5, ro: 0.4 }),
  truck: C({ seq: ALT(6), d: 1.9, tb: 0.7, air: 'tb', pipe: 110, sil: [60, 10, 3], tip: 110, mech: 'diesel', mk: 1.3, ro: 0.4 }),
  boat: C({ seq: V8G, d: 0.7, pipe: 80, two: 1, gap: 0.252, sil: [6, 2, 1], tip: 90, ro: 0.6 }),
};
Object.assign(ENGINES, ENGINES_NEW(C, { V8X, ALT, ONE }));
