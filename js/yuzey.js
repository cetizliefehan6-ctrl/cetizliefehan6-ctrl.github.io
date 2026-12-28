// What lies under each single wheel, and how much a tyre can hold on it. The picture of the road and the tyres read the same record of snow, ice, salt and water
// (zemin.js) and the same noise, so a wheel slides exactly where the ice patch or the puddle is seen.
import { clamp, clamp01, lerp, smoothstep } from './util.js';
import { cover } from './zemin.js';

// Kinds of ground as the driver knows them: name, colour in the displays.
export const SURF = {
  dry: [['Dry asphalt', 'Kuru asfalt'], '#cfd5d8'], wet: [['Wet asphalt', 'Islak asfalt'], '#6fb8ff'], aqua: [['Standing water', 'Su birikintisi'], '#3f8dff'], snow: [['Snow', 'Kar'], '#eef4f8'], ice: [['Ice', 'Buz'], '#8fe3ff'],
  mud: [['Mud', 'Çamur'], '#a9743f'], earth: [['Earth and grass', 'Toprak ve çim'], '#8fae5a'], gravel: [['Gravel', 'Çakıl'], '#b7b0a3'], sand: [['Sand', 'Kum'], '#e0c27a'], walk: [['Pavement', 'Kaldırım'], '#b9b4ac'], air: [['In the air', 'Havada'], '#7c858c'],
};
// The admin's test ground: every wheel gets this instead of what is really there.
export const TEST = {
  dry: { wet: 0 }, wet: { wet: 1 }, aqua: { wet: 1, pw: 1 }, snow: { wet: 0, sn: 1 }, ice: { wet: 0, ic: 1 }, mix: { wet: 0, ic: [1, 0, 1, 0] }, mud: { wet: 1, md: 1, loose: 'grass' }, earth: { wet: 0, loose: 'grass' }, gravel: { wet: 0, loose: 'rock' },
};
const LOOSE = { grass: { grip: 0.68, drag: 0.028 }, rock: { grip: 0.72, drag: 0.02 }, sand: { grip: 0.62, drag: 0.055 } };

// The shader's noise picture, read by the processor: `f` size of the pattern, `c` colour channel.
const N = { a: null, n: 256 };
export const useNoise = (t) => { N.a = t?.image?.data || null; N.n = t?.image?.width || 256; };
function noise(x, z, f, c) { const a = N.a, n = N.n; if (!a) return 0.5; const u = x * f * n - 0.5, v = z * f * n - 0.5, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, W = (k) => ((k % n) + n) % n, A = (k, l) => a[(W(l) * n + W(k)) * 4 + c]; return (lerp(lerp(A(i, j), A(i + 1, j), p), lerp(A(i, j + 1), A(i + 1, j + 1), p), q)) / 255; }
export const puddle = (x, z, wet) => smoothstep(0.6, 0.7, noise(x, z, 0.021, 0) * 0.65 + noise(x, z, 0.0077, 1) * 0.5) * smoothstep(0.15, 0.85, wet);

const none = (w) => { w.sn = w.ic = w.pw = w.md = 0; };
// Looks at the ground under the four wheels, once for every picture. `road`: 'main', 'side' or null away from the roads.
export function sense(ph, o) {
  const S = o.ground?.S, T = o.test && TEST[o.test], thaw = S ? clamp01((S.g > 0.2 || S.m > 0.1 ? 1 : 0) * smoothstep(-0.5, 2.5, o.air)) : 0; let sn = 0, ic = 0;
  ph.air0 = o.air; ph.test = T || null; ph.wheels.forEach((w, i) => {
    if (T) { w.sn = T.sn || 0; w.ic = Array.isArray(T.ic) ? T.ic[i] : T.ic || 0; w.pw = T.pw || 0; w.md = T.md || 0; sn += w.sn; ic += w.ic; return; } if (!S || o.shelter > 0.5) { none(w); return; }
    const x = w.px, z = w.pz, tar = w.surf === 'road', kind = tar ? o.road || 'main' : 'open', u = o.ground.under(x, z, kind); if (tar) {
      /* the pattern that the road shader draws */
      const cv = u.snow * 0.82, n = noise(x, z, 0.19, 1) * 0.55 + noise(x, z, 0.047, 0) * 0.6 + 0.04; w.sn = cv > 0.01 ? smoothstep(1.12 - cv * 1.05, 1.42 - cv * 1.05, n) : 0; w.ic = clamp01(u.ice * (o.bridge || 1)) * smoothstep(0.3, 0.62, noise(x, z, 0.043, 0) + 0.06) * (1 - w.sn * 0.5); w.pw = puddle(x, z, o.wet) * (o.air > -1 ? 1 : 0); w.md = 0;
    } else { const c = w.surf === 'walk' ? cover(S.w) : u.snow; w.sn = clamp01(c * 1.05); w.ic = u.ice * (1 - w.sn * 0.6) * (w.surf === 'walk' ? 1 : 0.5); w.pw = 0; w.md = w.surf === 'grass' ? clamp01(o.wet * 1.15 + thaw * 0.8) * (1 - w.sn) * (o.air > -0.5 ? 1 : 0) : w.surf === 'rock' ? 0.15 * o.wet : 0; } sn += w.sn; ic += w.ic;
  }); ph.snow = sn / 4; ph.ice = ic / 4;
}
// Loose ground under the admin's test, or null.
export const forced = (ph) => (ph.test?.loose ? { ...LOOSE[ph.test.loose], kind: ph.test.loose } : null);
export const wetOf = (ph) => (ph.test ? ph.test.wet : ph.wet);

// Speed at which water lifts the tyre: air pressure and tread push it out of the way.
export const floats = (w, T) => 25.5 * Math.sqrt(clamp(w.hot || 33, 12, 50) / 33) * lerp(0.68, 1, smoothstep(0, 0.6, w.tr ?? 1)) * (T.aq || 1);
// The grip of one wheel. `dry` is what this tyre holds on dry tarmac with its temperature, pressure and tread; `xg` the admin's factor.
export function gripOf(ph, w, dry, wetF, v, xg = 1) {
  const T = ph.tt, wet = wetOf(ph), tr = w.tr ?? 1, tar = w.surf === 'road' || w.surf === 'walk'; let mu = dry * w.mu; mu *= tar ? lerp(1, Math.min(1, wetF * w.wg), wet) : lerp(1, 0.85, wet); w.aq = 0;
  if (tar && wet > 0.2) { const vp = floats(w, T), a = Math.max(w.pw * smoothstep(vp * 0.82, vp * 1.28, v), 0.5 * wet * smoothstep(vp * 1.3, vp * 1.9, v)); if (a > 0) { mu *= 1 - 0.78 * a; w.aq = a; } }
  if (w.md > 0) mu *= lerp(1, clamp(0.55 + 0.75 * Math.max(0, T.off) + 0.2 * (ph.s.offroad || 0), 0.5, 0.95), w.md);
  const ch = w.chain ? 1 : 0; if (ch) mu *= 0.86; /* steel on bare tarmac */
  if (w.sn > 0) mu = lerp(mu, xg * (ch ? 0.5 : T.sn * lerp(0.7, 1, smoothstep(0.05, 0.6, tr)) * lerp(0.92, 1.08, smoothstep(0, -12, ph.air0 ?? 0))), w.sn);
  if (w.ic > 0) mu = lerp(mu, xg * (ch ? 0.27 : T.ic) * lerp(0.78, 1.3, smoothstep(0, -14, ph.air0 ?? 0)), w.ic * 0.95);
  return mu;
}
// Rolling resistance that the ground adds.
export const dragOf = (w) => w.drag + (w.md || 0) * 0.026 * (1 - (w.loose || 0)) + (w.sn || 0) * (w.surf === 'road' ? 0.008 : 0.03) + (w.pw || 0) * 0.01;
export function surfOf(ph, w) { if (!w.hit) return 'air'; if (w.ic > 0.35) return 'ice'; if (w.sn > 0.35) return 'snow'; const tar = w.surf === 'road' || w.surf === 'walk'; if (!tar) return w.md > 0.4 ? 'mud' : w.surf === 'rock' ? 'gravel' : w.surf === 'sand' ? 'sand' : 'earth'; const wet = wetOf(ph); if (w.pw > 0.45) return 'aqua'; if (wet > 0.3) return 'wet'; return w.surf === 'walk' ? 'walk' : 'dry'; }
// The state that counts for the whole car: the worst of the four.
const RANK = ['ice', 'snow', 'aqua', 'mud', 'sand', 'gravel', 'earth', 'wet', 'walk', 'dry', 'air'];
export function carSurf(ph) { let b = 10; for (const w of ph.wheels) b = Math.min(b, RANK.indexOf(surfOf(ph, w))); return RANK[b]; }
