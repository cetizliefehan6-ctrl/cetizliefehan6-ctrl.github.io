// The exhaust centre's parts and what each of them does to the pipe work. Everything the player can fit is a list of indexes in `car.ex`.
import { area, solve } from './duct.js';

export const EX0 = () => ({ hd: 0, cat: 0, mid: 0, sil: 0, dia: 0, tip: 0, dbk: 0, tone: 0, valve: 0, pop: 0, bov: 0 });
const lim = (v, a, b) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : 0);
export const EXN = { hd: 3, cat: 3, mid: 4, sil: 4, dia: 4, tip: 6, valve: 3, pop: 4, bov: 4 };
export function cleanEx(o) { const r = EX0(); if (!o || typeof o !== 'object') return r; for (const k in EXN) r[k] = Math.round(lim(o[k], 0, EXN[k] - 1)); r.dbk = Math.round(lim(o.dbk, 0, 1) * 20) / 20; r.tone = Math.round(lim(o.tone, -1, 1) * 20) / 20; return r; }
export const sameEx = (a, b) => Object.keys(EX0()).every((k) => (a?.[k] || 0) === (b?.[k] || 0));
// Only these change the loops themselves; the rest acts while driving.
export const soundKey = (o) => { const x = cleanEx(o); return [x.hd, x.cat, x.mid, x.sil, x.dia, x.tip, x.dbk, x.tone].join('.'); };

// From the collector to the open end.
export function ducts(E, ex) {
  const x = cleanEx(ex), grow = [1, 1.12, 1.24, 1.38][x.dia], d = E.pipe * grow, L = E.sil[2], V = E.sil[0] * (1 + 0.35 * -Math.min(0, x.tone)) * (1 - 0.3 * Math.max(0, x.tone)), P = E.sil[1], el = [], long = L > 1.2;
  if (E.head === 'exp') { el.push({ p: 0.24, d, c: 520 }, { v: E.d * 13 + 0.6, l: 0.34, a: 0.3 }, { p: 0.13, d: d * 0.62, c: 480, a: 0.4 }); } else el.push({ p: E.bike ? 0.25 : 0.4, d, c: 560, a: 0.2 });
  if (E.tb) el.push({ r: E.tb * 1.1, m: E.tb * 1.5 });
  if (!E.bike || E.d * E.seq.length > 0.3) { if (x.cat === 0) el.push({ v: 1.1 + E.d, l: 0.13, c: 540, a: 0.5 }, { r: 0.42, m: 0.16 }); else if (x.cat === 1) el.push({ v: 0.9 + E.d * 0.6, l: 0.1, c: 540, a: 0.3 }, { r: 0.18, m: 0.05 }); }
  if (long) {
    el.push({ p: L * 0.36, d, c: 500, a: 0.16 }); const m = x.mid; if (m === 0) el.push({ wool: 0.34, d: d * 1.02, c: 480, pack: 16 + P }, { v: 2.6, l: 0.3, c: 480, a: 0.3 }); else el.push({ p: 0.4, d, c: 480, a: 0.16 }); el.push({ p: L * 0.4, d, c: 460, a: 0.16 });
  } else el.push({ p: Math.max(0.15, L), d, c: 480, a: 0.18 });
  const s = x.sil, w = E.bike ? 0.4 : 0.5;
  if (s === 0) el.push({ v: V * 0.4, l: 0.24, c: 450, pack: P * 0.8, a: 0.4 }, { p: 0.14, d: d * 0.95, c: 450, a: 0.3 }, { v: V * 0.6, l: 0.32, c: 440, pack: P, a: 0.4 });
  else if (s === 1) el.push({ wool: w, d: d * 1.04, c: 445, pack: 15 + P * 0.5 }, { v: V * 0.3, l: 0.26, c: 440, pack: 5 });
  else if (s === 2) el.push({ p: w, d: d * 1.02, c: 445, a: 0.16 });
  else el.push({ wool: w * 0.8, d: d * 1.06, c: 445, pack: 7 }); // the open way of a valved silencer
  const tip = E.tip * [1, 1.1, 1.22, 1.32, 1.12, 1.24][x.tip] * (1 - 0.3 * x.dbk); if (x.dbk > 0) el.push({ r: 0.75 * x.dbk, m: 0.7 * x.dbk });
  el.push({ p: 0.26, d: tip * 0.94, c: 430, a: 0.2 }); return { el, tip };
}
export function respond(E, ex, n, df, H = new Float64Array(2 * n + 2)) {
  const { el, tip } = ducts(E, ex), src = E.head === 'exp' ? 0.9 : 1.5, x = cleanEx(ex); solve(el, tip, n, df, H, src); const t = x.tone;
  // No silencer is perfect: holes in the inner pipes and the thin shell let a little of everything through.
  if (x.sil < 2 || x.mid === 0) { const o = ducts(E, { ...x, sil: 2, mid: 1, dbk: 0 }), Q = solve(o.el, o.tip, n, df, new Float64Array(2 * n + 2), src), k = (x.sil === 0 ? 0.11 : x.sil === 1 ? 0.2 : 0.3) * (1 - 0.4 * x.dbk); for (let i = 2; i < H.length; i++) H[i] += Q[i] * k; }
  if (t) for (let i = 1; i <= n; i++) { const k = Math.min(3, Math.max(0.33, (Math.max(60, i * df) / 420) ** (0.3 * t))); H[2 * i] *= k; H[2 * i + 1] *= k; } return H; }

// How loud an exhaust is to the ear, for the meter in the shop and for the level in the game. Pulses of an engine fall off with frequency; the ear hears the middle best.
const ear = (f) => { const q = f * f; return (12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)); };
export function power(H, n, df) { let e = 0; for (let i = 1; i <= n; i++) { const f = i * df; if (f < 45 || f > 7000) continue; const s = 1 / (1 + (f / 260) ** 1.7); e += (H[2 * i] ** 2 + H[2 * i + 1] ** 2) * s * s * ear(f) ** 2; } return e * df; }
const refs = new WeakMap();
export function gainOf(E, ex) { const n = 1024, df = 8; let r = refs.get(E); if (!r) refs.set(E, (r = power(respond(E, null, n, df), n, df))); return 10 * Math.log10(power(respond(E, ex, n, df), n, df) / r); }
// Decibels half a metre from the tip at three quarters of the red line, the way a test centre measures. An estimate from the pipe work.
export const decibels = (E, ex) => { if (E.elec) return 62; const g = gainOf(E, ex), two = 88 + 34 * Math.log10(E.lev) + (E.bike ? 2 : 0) + 4 * Math.log10((E.d * E.seq.length) / 2); return two + g * 0.62; };
export const pipeArea = area;
