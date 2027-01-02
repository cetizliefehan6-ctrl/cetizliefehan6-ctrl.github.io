// Real bumper replacement: the factory front or rear bumper is taken off the car (the shader leaves it out along the measured line) and one of our own designs, built for this very car, takes its place.
import * as THREE from 'three';
import { DNA } from './kimlik.js';
import * as A from './arka.js';
import { FINE, Shell } from './kabuk.js';
import * as O from './on.js';
import { Surf, clamp, pack } from './yuzey.js';
import * as B from './boru.js';

// key, name, price, description. The order is what is kept in the save file: only add at the end.
export const TAMPON = [
  ['std', ['Factory', 'Orijinal'], 0, ['As it left the factory', 'Fabrikadan çıktığı hâli']],
  ['sokak', ['Street', 'Sokak'], 1400, ['Wide mouth, side intakes, thin black lip', 'Geniş ağız, yan hava girişi, ince siyah lip']],
  ['gt', ['GT', 'GT'], 2600, ['Wide mouth, upright side ducts, carbon lip', 'Geniş ağız, dikey yan kanallar, karbon lip']],
  ['pist', ['Track', 'Pist'], 3400, ['Race cooling, brake ducts, carbon lip', 'Yarış soğutması, fren kanalları, karbon lip']],
  ['drift', ['Drift', 'Drift'], 1900, ['Deep and square, the intercooler shows', 'Derin ve köşeli, intercooler görünür']],
  ['arazi', ['Off-road', 'Arazi'], 2300, ['Black lower half, guard plate, slim light bar', 'Siyah alt yarı, koruma sacı, ince ışık çubuğu']],
  ['krom', ['Chrome', 'Krom'], 1300, ['Smooth panel, new chrome bar', 'Düz panel ve yeni krom tampon']],
  ['duz', ['Smooth', 'Tamponsuz'], 900, ['No bar at all, a clean painted panel', 'Demir yok, boyalı temiz panel']],
  ['baraj', ['Classic race', 'Klasik yarış'], 1700, ['Deep air dam, oil cooler, brake ducts', 'Derin baraj, yağ soğutucu, fren kanalları']],
  ['ralli', ['Rally', 'Ralli'], 1800, ['Chrome tube, two lamps, guard plate', 'Krom boru, iki lamba, koruma sacı']],
  ['zarif', ['Elegance', 'Zarif'], 2100, ['Slim wide mouth in a bright frame, a blade of light', 'İnce geniş ağız, parlak çerçeve, dikey ışık']],
  ['golge', ['Shadow', 'Gölge'], 1900, ['Gloss black below one flowing line', 'Akan bir çizginin altı parlak siyah']],
  ['dalga', ['Wave', 'Dalga'], 1700, ['Body colour, soft wave into a low smile', 'Gövde renginde, köşelerden akan yumuşak dalga']],
  ['yarim', ['Quarter chrome', 'Yarım krom'], 1200, ['Two short chrome quarters, the middle free', 'Köşelerde iki kısa krom, ortası temiz']],
  ['boru', ['Nerf bars', 'Kısa boru'], 700, ['Short upright tubes, California style', 'Kaliforniya tarzı kısa dik borular']],
];
const NO = Object.fromEntries(TAMPON.map((t, i) => [t[0], i])), LIST = { modern: ['zarif', 'golge', 'dalga', 'sokak', 'gt', 'pist', 'drift', 'arazi'], retro: ['zarif', 'golge', 'dalga', 'sokak', 'gt', 'pist', 'drift', 'ralli'], jdm: ['yarim', 'dalga', 'golge', 'krom', 'duz', 'baraj', 'drift', 'ralli'], klasik: ['yarim', 'dalga', 'krom', 'duz', 'baraj', 'ralli'], suv: ['zarif', 'golge', 'dalga', 'sokak', 'gt', 'arazi'], vosvos: ['krom', 'boru', 'ralli', 'duz'] };
// Ends whose shape does not take a new one cleanly keep the factory part.
const KEEP = { p930: 'FR', nsx: 'R' };
export const tamponsOf = (id, end = '') => (DNA[id] && !(KEEP[id] && (!end || KEEP[id].includes(end)) && (end || KEEP[id].length > 1)) ? [0, ...LIST[DNA[id].g].map((k) => NO[k])] : [0]);
export const tamponOk = (id, n, end = '') => (tamponsOf(id, end).includes(n) ? n : 0);
export const tamponPrice = (n) => TAMPON[n]?.[2] || 0;

/* ---------- the measured cars ---------- */
let file = null, data = null; const wait = new Set();
export function loadTampon() { return (file ||= fetch('cars/tampon.json').then((r) => { if (!r.ok) throw new Error(`tampon ${r.status}`); return r.json(); }).then((d) => { data = d; for (const f of wait) f(); wait.clear(); return d; }).catch((e) => { file = null; console.warn(e.message); })); }
export const tamponReady = (f) => { if (data) return true; if (f) wait.add(f); loadTampon(); return false; };
const surfs = new Map(), surf = (id, end) => { const k = id + end; let s = surfs.get(k); if (!s) surfs.set(k, (s = new Surf(data[id][end], end === 'F' ? -1 : 1))); return s; };

/* ---------- building ---------- */
// What a design needs to know about the car it is made for.
function context(id, end, sh, S, opt, side) {
  const dna = DNA[id], d = { ...dna, ...(end === 'F' ? dna.F : dna.R) }, c = { id, d, sh, S, sg: S.sg, plate: opt.plate }, ym = (S.d.b + S.d.t[0]) / 2; c.E = sh.aEdge(ym); c.F = Math.min(S.turned(20), c.E * 0.62); c.K = Math.min(Math.max(S.turned(45), c.F + 0.06), c.E * 0.8); c.h = (a, f) => sh.h(Math.min(Math.abs(a), c.E), f); c.H0 = c.h(0, 1) - c.h(0, 0); c.H1 = c.h(c.K, 1) - c.h(c.K, 0);
  c.tips = []; if (end === 'R') for (const [x0, x1, y0, y1] of opt.tips || []) { const m = (x0 + x1) / 2; if (Math.abs(m) > 0.02 && Math.sign(m) !== side) continue; const w = (x1 - x0) / 2, h = (y1 - y0) / 2; c.tips.push([near(S, Math.abs(m), (y0 + y1) / 2), (y0 + y1) / 2, Math.max(w, h), w, h]); } return c;
}
// The way along the bumper at which the surface is x metres off the middle.
function near(S, x, y) { let lo = 0, hi = S.way(72); for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (S.base(m, y)[0] < x) lo = m; else hi = m; } return lo; }
function half(id, end, n, S, q, opt, side) { const key = TAMPON[n][0], sh = new Shell(S, q, { drop: { drift: 0.014, pist: 0.008, baraj: 0.022 }[key] || 0 }), c = context(id, end, sh, S, opt, side), made = DNA[id].g === 'vosvos' ? B[key](c, end) : (end === 'F' ? O : A)[key](c); return { sh, c, made }; }

// Builds bumper n for one end of a car: { paint, rest: geometries with three finenesses, plate: [y, z] }.
export function buildTampon(id, end, n, opt = {}) {
  const S = surf(id, end), tips = opt.tips || [], even = tips.every(([x0, x1, y0, y1]) => Math.abs(x0 + x1) < 0.03 || tips.some((t) => Math.abs(t[0] + x1) < 0.03 && Math.abs(t[1] + x0) < 0.03 && Math.abs(t[2] - y0) < 0.03 && Math.abs(t[3] - y1) < 0.03)), P = [], R = []; let made = null;
  for (const q of FINE) { const a = half(id, end, n, S, q, opt, 1); made ||= a.made; if (even) a.sh.done(); else { const b = half(id, end, n, S, q, opt, -1); for (const k of ['paint', 'rest']) { b.sh[k].flip(); a.sh[k].join(b.sh[k]); } for (const f of a.sh.one || []) f(); } P.push(a.sh.paint); R.push(a.sh.rest); }
  const out = { paint: P[0].n ? pack(P) : null, rest: R[0].n ? pack(R) : null, plate: null };
  // the number plate stands on whatever reaches out furthest behind it
  if (opt.plate && made?.y) { const y = clamp(made.y, S.d.b + 0.05, 1.2), sg = S.sg; let z = -9; for (const g of [out.paint, out.rest]) if (g) { const p = g.geo.attributes.position.array, [, k] = g.lod[0], ix = g.geo.index.array; for (let i = 0; i < k; i++) { const v = ix[i] * 3; if (Math.abs(p[v]) < 0.265 && Math.abs(p[v + 1] - y) < 0.058) z = Math.max(z, p[v + 2] * sg); } } if (made.mount) for (const a of [0, 0.13, 0.26]) z = Math.max(z, S.base(a, y)[2] * sg + 0.012); if (z > -8) out.plate = [y, sg * (z + 0.006)]; }
  return out;
}

/* ---------- taking the old one off ---------- */
const NT = 145, NY = 24;
// A picture the shader reads: how far out the old bodywork may reach, the upper and lower line, the last angle. Upper half front, lower half rear.
export function cutTexture() { const t = new THREE.DataTexture(new Uint16Array(NT * NY * 2 * 4), NT, NY * 2, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; return t; }
export function fillCut(tex, id, end) {
  const S = surf(id, end), d = S.d, half = THREE.DataUtils.toHalfFloat, D = tex.image.data, o = end === 'F' ? 0 : NY, y0 = d.s ? Math.min(d.y[0], d.s.y[0]) : d.y[0] - (end === 'F' ? 0.05 : 0.0), y1 = d.s ? Math.max(d.y[1], d.s.y[1]) : d.y[1], bar = d.k === 'bar', sk = d.s && new Surf({ ...d, y: d.s.y, r: d.s.r, rt: d.rt.map(() => 0), re: d.re.map(() => 0) }, S.sg);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NT; i++) { const t = (i / (NT - 1)) * 72, y = y0 + (j / (NY - 1)) * (y1 - y0), T = S.yt(t), k = ((o + j) * NT + i) * 4; let r = 9, top = T, low = d.b - (end === 'F' ? 0.09 : 0.035), e = Math.min(71.9, S.edge(y) + 0.06); if (!bar) r = S.rho(t, clamp(y, d.b, T)) - 0.13 + 0.08 * clamp((t - 52) / 10, 0, 1); if (sk && t >= d.s.n && t <= d.s.m) { top = d.s.y[1]; if (bar) low = d.s.y[0]; if (bar && t > 42 && y > 0.59) r = 9; else if (bar || y > T - 0.004) r = sk.grid(t, y) / 1000 + (bar ? 0.012 : 0.004); } if (bar) e = d.s.m; D[k] = half(r); D[k + 1] = half(top); D[k + 2] = half(low); D[k + 3] = half(e); }
  tex.needsUpdate = true; return [1, d.ax, y0, y1];
}
// Is this point of the car part of what is taken off? Used for the badge.
export function inCut(id, end, x, y) { const S = surf(id, end); return S.d.k !== 'bar' && y < S.yt(S.th(near(S, Math.abs(x), y))) && y > S.d.b; }
export const CUT = /* glsl */`uniform sampler2D uCutT; uniform vec4 uCutF, uCutR;
bool cutOff(vec3 p) { bool f = p.z < 0.; vec4 q = f ? uCutF : uCutR; if (q.x < .5) return false; float w = (p.z - q.y) * (f ? -1. : 1.); if (w < .02) return false; float v = (p.y - q.z) / (q.w - q.z), t = atan(abs(p.x), w) * 57.29578; if (v < 0. || v > 1. || t > 72.) return false; vec4 c = texture2D(uCutT, vec2((t * 2. + .5) / ${NT}., (v * ${NY - 1}. + .5 + (f ? 0. : ${NY}.)) / ${NY * 2}.)); return p.y < c.g && p.y > c.b && t < c.a && length(vec2(p.x, w)) > c.r; }
`;
