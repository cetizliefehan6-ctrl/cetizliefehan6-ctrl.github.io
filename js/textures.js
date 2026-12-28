// Every texture in the game is painted here at load time, so there are no image downloads and no missing files.
import * as THREE from 'three';
import { RNG, clamp01, lerp } from './util.js';
import { YORE, paintStone, paintYore } from './tr/cephe.js';

let maxAnis = 4, K = 1, temp = false, card = null; const kept = new Set(), live = [];
// Every texture that is seen at a slant registers here, so the filter follows the quality setting while the game runs.
export const keen = (t) => { t.anisotropy = maxAnis; if (!temp) { kept.add(t); t.addEventListener('dispose', () => { if (!t.stay) kept.delete(t); }); } return t; };
// Pictures that are on the card already only get their filter changed there; sending them again would take a second and need the painted originals.
export const useCard = (r) => { card = r; };
export const setAnisotropy = (n) => {
  if (n === maxAnis) return; maxAnis = n; const gl = card?.getContext(), x = card?.extensions.get('EXT_texture_filter_anisotropic'); for (const t of kept) { t.anisotropy = n; const w = card?.properties.get(t); if (t.version > 0 && w?.__webglTexture && x) { card.state.bindTexture(gl.TEXTURE_2D, w.__webglTexture); gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, n); } }
};
// Painted textures are made again at another size when the quality setting changes. The texture objects stay the same.
const made = (make) => (...a) => { const o = make(...a); live.push([make, a, o]); return o; };
// The same picture is asked for again whenever a map is built; it is painted once.
const once = (f) => { const m = new Map(); return (...a) => { const k = JSON.stringify(a); if (!m.has(k)) m.set(k, f(...a)); return m.get(k); }; };
const swap = (o, n) => { o.stay = true; o.dispose(); o.stay = false; o.image = n.image; o.needsUpdate = true; o.onUpdate = free ? drop : null; };
let free = false; const drop = (t) => { const c = t.image; if (c?.getContext) c.width = c.height = 0; t.onUpdate = null; };
const each = (o, f) => { if (o.isTexture) f(o, null); else for (const q in o) if (o[q]?.isTexture) f(o[q], q); };
// The painted originals are as large as the pictures on the card. Once those are up, the originals only fill memory; if they are needed again they are painted again.
export function freeCanvases() { free = true; let n = 0; for (const [, , o] of live) each(o, (t) => { const c = t.image; if (!c?.getContext || !c.width) return; if (card?.properties.get(t).__webglTexture) { n += c.width * c.height * 4; drop(t); } else t.onUpdate = drop; }); return n; }
export function setDetail(k) { K = k; }
// One job per picture set: paints it at the present size and puts it in place of the old one.
export const repaint = () => live.map(([make, a, o]) => () => { temp = true; try { const n = make(...a); each(o, (t, q) => swap(t, q ? n[q] : n)); } finally { temp = false; } });
export const detail = () => K;
// A canvas that is painted in its basic measures and holds K times as many pixels each way.
function fineCanvas(w, h, k = K) { const [c, x] = canvas(w * k, h * k); x.scale(k, k); return [c, x]; }

// `read`: its pixels are read back, so it stays in the processor's memory; asking the graphics chip for them would stop everything until it has answered.
export function canvas(w, h, read = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: read })]; }

export function tex(c, { srgb = true, repeat = true, anis = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (anis) keen(t);
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}
function dataTex(data, size, srgb = false) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; keen(t); t.needsUpdate = true;
  return t;
}

// Periodic value noise, so the result tiles without a seam.
export function tileFbm(size, cells, oct, seed) {
  const out = new Float32Array(size * size); let amp = 0.5, tot = 0;
  const rng = new RNG(seed);
  for (let o = 0; o < oct; o++) {
    const n = cells << o, g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = rng.next();
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, y0 = Math.floor(fy), ty = fy - y0, vy = ty * ty * (3 - 2 * ty), r0 = (y0 % n) * n, r1 = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, x0 = Math.floor(fx), tx = fx - x0, vx = tx * tx * (3 - 2 * tx), c0 = x0 % n, c1 = (x0 + 1) % n;
        const a = g[r0 + c0], b = g[r0 + c1], c = g[r1 + c0], d = g[r1 + c1];
        out[y * size + x] += amp * (a + (b - a) * vx + (c - a) * vy + (a - b - c + d) * vx * vy);
      }
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
// Pictures that are still being worked out while somebody drives: some rows in every frame, see `workOn`.
const LATER = []; export const later = { on: false }; export function workOn(ms) { const t = performance.now(); while (LATER.length && performance.now() - t < ms) if (LATER[0].next().done) LATER.shift(); }
// `flip` matches maps that were painted on a canvas, whose first row is the top.
export function normalMap(h, size, strength, flip = false) {
  const d = new Uint8Array(size * size * 4), t = dataTex(d, size); t.flipY = flip; const g = slopes(d, h, size, strength, flip, t); if (later.on) { new Uint32Array(d.buffer).fill(0xffff8080); LATER.push(g); } else for (const _ of g) void _; return t;
}
function* slopes(d, h, size, strength, flip, t) {
  for (let y = 0; y < size; y++) { if (y % 16 === 15) yield; for (let x = 0; x < size; x++) {
    const l = h[y * size + ((x + size - 1) % size)], r = h[y * size + ((x + 1) % size)];
    const u = h[((y + size - 1) % size) * size + x], b = h[((y + 1) % size) * size + x];
    let nx = (l - r) * strength, ny = (flip ? b - u : u - b) * strength; const s = 1 / Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
    d[i] = (nx * s * 0.5 + 0.5) * 255; d[i + 1] = (ny * s * 0.5 + 0.5) * 255; d[i + 2] = (s * 0.5 + 0.5) * 255; d[i + 3] = 255;
  } }
  t.needsUpdate = true;
}
function colorise(h, size, stops, extra) {
  const d = new Uint8Array(size * size * 4), cs = stops.map(([t, hex]) => [t, parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
  for (let i = 0; i < h.length; i++) {
    const v = clamp01(h[i]); let k = 0; while (k < cs.length - 2 && v > cs[k + 1][0]) k++;
    const a = cs[k], b = cs[k + 1], t = clamp01((v - a[0]) / (b[0] - a[0])), m = extra ? extra[i] : 1;
    d[i * 4] = lerp(a[1], b[1], t) * m; d[i * 4 + 1] = lerp(a[2], b[2], t) * m; d[i * 4 + 2] = lerp(a[3], b[3], t) * m; d[i * 4 + 3] = 255;
  }
  return dataTex(d, size, true);
}
const contrast = (h, lo, hi) => { const o = new Float32Array(h.length); for (let i = 0; i < h.length; i++) o[i] = clamp01((h[i] - lo) / (hi - lo)); return o; };

/* ---------- ground ---------- */
export function groundTextures() {
  const S = 512, T = {};
  const fine = tileFbm(S, 64, 3, 5), mid = tileFbm(S, 16, 4, 6), big = tileFbm(S, 5, 5, 7);
  const g = new Float32Array(S * S);
  for (let i = 0; i < g.length; i++) g[i] = fine[i] * 0.55 + mid[i] * 0.45;
  T.grass = colorise(contrast(g, 0.3, 0.7), S, [[0, '#2f3d1c'], [0.45, '#4d6128'], [0.75, '#687b36'], [1, '#8f9450']]);
  const r = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; r[i] = big[i] * 0.42 + 0.16 * Math.abs(Math.sin((y / S) * Math.PI * 10 + big[i] * 15 + mid[i] * 5)) + mid[i] * 0.24 + fine[i] * 0.24; }
  T.rock = colorise(contrast(r, 0.3, 0.74), S, [[0, '#3d3a37'], [0.4, '#67625b'], [0.75, '#8d867b'], [1, '#aaa294']]);
  T.sand = colorise(contrast(g, 0.3, 0.7), S, [[0, '#b39a6d'], [0.5, '#cbb487'], [1, '#dfcda3']]);
  T.dirt = colorise(contrast(g, 0.3, 0.72), S, [[0, '#3a2d20'], [0.5, '#5a4831'], [1, '#776243']]);
  T.groundN = normalMap(g, S, 5);
  T.grainN = normalMap(tileFbm(256, 64, 2, 9), 256, 3.2);
  // Packed noise for shaders: r = broad fbm, g = mid fbm, b = fine grain, a = ridged.
  const N = 256, a = tileFbm(N, 4, 6, 21), b = tileFbm(N, 16, 4, 22), c = tileFbm(N, 128, 1, 23), e = tileFbm(N, 6, 5, 24), d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = (1 - Math.abs(e[i] * 2 - 1)) * 255; }
  T.noise = dataTex(d, N);
  return T;
}

/* ---------- roads ---------- */
const LEN = 24; // metres of road covered by one texture height
const paintRoad = made((kind, spec) => {
  const W = 512, H = 1024, [c, x] = fineCanvas(W, H), rng = new RNG(kind.length * 91 + 7), px = W / spec.w, py = H / LEN;
  x.fillStyle = kind === 'highway' ? '#4c4d4f' : kind === 'rural' ? '#4a4846' : '#464749'; x.fillRect(0, 0, W, H);
  const wrapDraw = (f) => { for (const o of [-H, 0, H]) { x.save(); x.translate(0, o); f(); x.restore(); } };
  // Broad tone changes, repairs and tar seams.
  for (let i = 0; i < 26; i++) { const cx = rng.range(0, W), cy = rng.range(0, H), r = rng.range(40, 170), dark = rng.chance(0.5); wrapDraw(() => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, dark ? 'rgba(20,20,22,.14)' : 'rgba(150,148,142,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }); }
  if (kind !== 'highway') for (let i = 0; i < 4; i++) { const w = rng.range(30, 90), h = rng.range(60, 220), cx = rng.range(20, W - 110), cy = rng.range(0, H); wrapDraw(() => { x.fillStyle = rng.chance(0.5) ? 'rgba(28,28,30,.35)' : 'rgba(96,95,92,.22)'; x.fillRect(cx, cy, w, h); }); }
  // Polished wheel tracks.
  for (let s = -1; s <= 1; s += 2) for (let l = 0; l < spec.lanes; l++) for (const o of [-0.78, 0.78]) {
    const cx = W / 2 + s * (spec.median / 2 + spec.laneW * (l + 0.5) + o) * px, r = 0.42 * px, g = x.createLinearGradient(cx - r, 0, cx + r, 0);
    g.addColorStop(0, 'rgba(20,20,22,0)'); g.addColorStop(0.5, 'rgba(18,18,20,.22)'); g.addColorStop(1, 'rgba(20,20,22,0)'); x.fillStyle = g; x.fillRect(cx - r, 0, r * 2, H);
  }
  // Cracks sealed with tar.
  x.lineCap = 'round';
  for (let i = 0; i < (kind === 'highway' ? 3 : 7); i++) { let cx = rng.range(0, W), cy = rng.range(0, H), a = rng.range(-0.5, 0.5); const pts = [[cx, cy]], n = rng.int(14, 40), across = rng.chance(0.3); for (let k = 0; k < n; k++) { a = a * 0.8 + rng.range(-0.55, 0.55); const l = rng.range(4, 9); cx += (across ? Math.cos(a) : Math.sin(a)) * l; cy += (across ? Math.sin(a) : Math.cos(a)) * l * 1.3; pts.push([cx, cy]); } const lw = rng.range(0.8, 1.9); wrapDraw(() => { x.strokeStyle = 'rgba(20,20,22,.36)'; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }); }
  // Lane markings.
  const white = '#d9d8d2', yellow = '#d9d8d2' /* lines on Turkish roads are white */, line = (m, w, col, dash) => {
    x.fillStyle = col; const cx = W / 2 + m * px, lw = Math.max(3, w * px);
    if (!dash) x.fillRect(cx - lw / 2, 0, lw, H); else for (let y = 0; y < LEN; y += dash[0] + dash[1]) x.fillRect(cx - lw / 2, y * py, lw, dash[0] * py);
  };
  const edge = spec.median / 2 + spec.laneW * spec.lanes;
  for (let l = 1; l < spec.lanes; l++) for (const s of [-1, 1]) line(s * (spec.median / 2 + spec.laneW * l), 0.14, white, [3, 5]);
  if (kind === 'highway') { for (const s of [-1, 1]) { line(s * edge, 0.2, white); line(s * (spec.median / 2 - 0.05), 0.18, yellow); } }
  else if (kind === 'avenue') { line(-0.14, 0.12, yellow); line(0.14, 0.12, yellow); for (const s of [-1, 1]) line(s * edge, 0.13, white); }
  else if (kind === 'street') { line(0, 0.13, white, [3, 3]); for (const s of [-1, 1]) line(s * (edge + 0.15), 0.1, white, [0.5, 5.5]); }
  else { if (kind === 'rural') { line(-0.13, 0.11, yellow); line(0.13, 0.11, yellow); } else line(0, 0.13, yellow, [3, 5]); for (const s of [-1, 1]) line(s * edge, 0.14, white); }
  // Aggregate grain, which also wears the paint.
  const w1 = W * K, h1 = H * K, id = x.getImageData(0, 0, w1, h1), p = id.data, grain = tileFbm(w1, 128 * K, 2, 77), wear = tileFbm(512, 12, 5, 78);
  for (let y = 0; y < h1; y++) for (let i = 0; i < w1; i++) {
    const k = (y * w1 + i) * 4, g = grain[(y % w1) * w1 + i], w = wear[(Math.floor(y / K) % 512) * 512 + Math.floor(i / K)], bright = p[k] > 150;
    let m = 0.74 + g * 0.52; if (bright) { const t = clamp01((w - 0.5) * 5 + (g - 0.5) * 1.6); for (let q = 0; q < 3; q++) p[k + q] = lerp(p[k + q], 72, t * 0.75); m = 0.9 + g * 0.2; }
    p[k] *= m; p[k + 1] *= m; p[k + 2] *= m;
  }
  x.putImageData(id, 0, 0);
  return tex(c);
});
export function asphaltTexture() {
  const S = 512, a = tileFbm(S, 128, 2, 31), b = tileFbm(S, 6, 5, 32), h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.55 + b[i] * 0.45;
  return colorise(contrast(h, 0.25, 0.75), S, [[0, '#343537'], [0.5, '#474849'], [1, '#5c5c5b']]);
}
export const pavingTexture = made(() => {
  const S = 512, [c, x] = fineCanvas(S, S), rng = new RNG(4); x.fillStyle = '#8c8a85'; x.fillRect(0, 0, S, S);
  const n = 8, s = S / n, T = S * K;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = rng.range(-12, 12); x.fillStyle = `rgb(${148 + v},${145 + v},${138 + v})`; x.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
  const id = x.getImageData(0, 0, T, T), g = tileFbm(T, 64 * K, 3, 41), b = tileFbm(T, 5, 4, 42);
  for (let i = 0; i < g.length; i++) { const m = 0.62 + g[i] * 0.35 + b[i] * 0.4; id.data[i * 4] *= m; id.data[i * 4 + 1] *= m; id.data[i * 4 + 2] *= m; }
  x.putImageData(id, 0, 0); return tex(c);
});
export function concreteTexture() {
  const S = 256, a = tileFbm(S, 64, 2, 51), b = tileFbm(S, 4, 5, 52), h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.3 + b[i] * 0.7;
  return colorise(contrast(h, 0.25, 0.75), S, [[0, '#8b8a86'], [0.5, '#b0aea8'], [1, '#cbc9c2']]);
}
export function tunnelTexture() {
  const [c, x] = canvas(512, 512); x.fillStyle = '#b9b5aa'; x.fillRect(0, 0, 512, 512);
  // u runs around the tube, v along it: pale tiles low on the walls, bare concrete overhead.
  x.fillStyle = '#6f706e'; x.fillRect(110, 0, 292, 512);
  for (const u of [0, 402]) for (let i = 0; i < 9; i++) for (let j = 0; j < 32; j++) { const v = ((i * 7 + j * 13) % 5) * 3; x.fillStyle = `rgb(${196 + v},${192 + v},${180 + v})`; x.fillRect(u + i * 12.2 + 0.8, j * 16 + 0.8, 10.6, 14.4); }
  x.fillStyle = '#c9512c'; x.fillRect(92, 0, 7, 512); x.fillRect(413, 0, 7, 512);
  x.fillStyle = 'rgba(30,30,30,.55)'; for (let j = 0; j < 4; j++) x.fillRect(110, j * 128, 292, 3);
  const g = tileFbm(512, 10, 5, 61), id = x.getImageData(0, 0, 512, 512); for (let i = 0; i < g.length; i++) { const m = 0.6 + g[i] * 0.75; for (let q = 0; q < 3; q++) id.data[i * 4 + q] *= m; } x.putImageData(id, 0, 0);
  const [e, y] = canvas(64, 512); y.fillStyle = '#000'; y.fillRect(0, 0, 64, 512); y.fillStyle = '#fff'; for (let j = 0; j < 2; j++) { y.fillRect(20, j * 256 + 60, 3, 136); y.fillRect(41, j * 256 + 60, 3, 136); }
  return { map: tex(c), glow: tex(e) };
}

/* ---------- facades: 4 bays x 4 floors per tile ---------- */
export const facade = made((style) => {
  const S = 512, B = 128, [c, x] = fineCanvas(S, S, Math.min(2, K)), [m, y] = canvas(S, S, true), rng = new RNG(100 + style * 17);
  const R = (ctx, col, a, b, w, h) => { ctx.fillStyle = col; ctx.fillRect(a, b, w, h); };
  const G = (g, h) => `rgb(${g},${h},0)`; // mask: r = glass, g = height
  const glass = (a, b, w, h, tint) => {
    const g = x.createLinearGradient(a, b, a, b + h); g.addColorStop(0, tint[0]); g.addColorStop(1, tint[1]); x.fillStyle = g; x.fillRect(a, b, w, h);
    R(y, G(255, 40), a, b, w, h);
  };
  const base = ['#59636a', '#a9a59b', '#8a4f3c', '#c0b398', '#d9d6ce', '#dedbd3', '#e0dbcf'][style] || YORE.base[style], bh = 150 - (style ? 0 : 20);
  R(x, base, 0, 0, S, S); R(y, G(0, bh), 0, 0, S, S);
  if (style === 2) for (let r = 0; r < 64; r++) for (let k = -1; k < 17; k++) { const v = rng.range(-16, 16); R(x, `rgb(${142 + v},${82 + v * 0.8},${62 + v * 0.7})`, k * 32 + (r % 2) * 16 + 1, r * 8 + 1, 30, 6); }
  if (style === 3) for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { const v = rng.range(-7, 7); R(x, `rgb(${196 + v},${184 + v},${158 + v})`, k * 64 + (r % 2) * 32 + 1, r * 32 + 1, 62, 30); }
  if (style > 6) paintYore(style, { x, y, rng, R, G, glass }); else for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const a = i * B, b = j * B;
    // Plain plaster with white window frames, and the tall shuttered windows of old houses.
    if (style === 5) { const w = (i + j) % 3 === 1 ? 74 : 56, l = a + 64 - w / 2; glass(l, b + 30, w, 66, ['#27333b', '#465761']); for (const q of [[l - 4, b + 26, w + 8, 5], [l - 4, b + 94, w + 8, 5], [l - 4, b + 26, 5, 72], [l + w - 1, b + 26, 5, 72], [l + w / 2 - 2, b + 30, 4, 66]]) { R(x, '#f4f3ef', ...q); R(y, G(0, 185), ...q); } R(x, '#bdb9af', l - 8, b + 99, w + 16, 5); R(y, G(0, 235), l - 8, b + 99, w + 16, 5); if ((i * 3 + j) % 4 === 0) { R(x, '#e9e8e3', l + w - 6, b + 104, 26, 15); R(x, '#9a9a96', l + w - 2, b + 107, 18, 9); R(y, G(0, 240), l + w - 6, b + 104, 26, 15); } R(x, 'rgba(60,54,44,.13)', a, b + 124, B, 3); }
    if (style === 6) { for (const o of [20, 74]) { glass(a + o, b + 22, 32, 82, ['#222b30', '#3c484e']); for (const q of [[a + o - 4, b + 18, 40, 5], [a + o - 4, b + 102, 40, 6], [a + o - 4, b + 18, 4, 88], [a + o + 32, b + 18, 4, 88], [a + o + 14, b + 22, 4, 82], [a + o, b + 58, 32, 4]]) { R(x, '#f3efe4', ...q); R(y, G(0, 195), ...q); } } R(x, 'rgba(255,255,255,.4)', a, b + 116, B, 7); R(y, G(0, 220), a, b + 116, B, 7); }
    if (style === 0) { glass(a + 4, b + 5, B - 8, B - 34, ['#33424c', '#4c5f6b']); glass(a + 4, b + B - 26, B - 8, 21, ['#2a343b', '#2e3a42']); R(x, '#8d979c', a, b, 4, B); R(x, '#8d979c', a + B - 3, b, 3, B); R(y, G(0, 230), a, b, 4, B); R(y, G(0, 230), a + B - 3, b, 3, B); R(x, '#767f84', a, b, B, 5); R(y, G(0, 200), a, b, B, 5); }
    if (style === 1) { glass(a, b + 26, B, 70, ['#26323a', '#3c4a52']); for (const o of [0, 62, 124]) { R(x, '#4a4d4e', a + o, b + 26, 4, 70); R(y, G(0, 120), a + o, b + 26, 4, 70); } R(x, 'rgba(40,36,30,.28)', a, b + 96, B, 5); R(x, 'rgba(255,255,255,.12)', a, b + 20, B, 4); R(y, G(0, 210), a, b + 96, B, 8); }
    if (style === 2) { const w = 58, l = a + 35; R(x, '#cfc6b4', l - 6, b + 22, w + 12, 8); R(x, '#cfc6b4', l - 6, b + 104, w + 12, 7); R(y, G(0, 235), l - 6, b + 104, w + 12, 7); R(y, G(0, 215), l - 6, b + 22, w + 12, 8); glass(l, b + 30, w, 74, ['#222c33', '#3d4b53']); for (const q of [[l, b + 30, w, 4], [l, b + 65, w, 4], [l + w / 2 - 2, b + 30, 4, 74], [l, b + 30, 4, 74], [l + w - 4, b + 30, 4, 74]]) { R(x, '#e4dfd2', ...q); R(y, G(0, 110), ...q); } }
    if (style === 3) { for (const o of [16, 72]) { R(x, '#a99a7b', a + o - 5, b + 14, 50, 100); R(y, G(0, 105), a + o - 5, b + 14, 50, 100); glass(a + o, b + 18, 40, 82, ['#262b2c', '#48504f']); R(x, '#5b5a50', a + o + 18, b + 18, 4, 82); R(y, G(0, 120), a + o + 18, b + 18, 4, 82); R(x, '#5b5a50', a + o, b + 54, 40, 4); } R(x, 'rgba(70,58,36,.35)', a, b + 122, B, 4); R(y, G(0, 220), a, b + 116, B, 6); }
    if (style === 4) { glass(a + 14, b + 16, 100, 88, ['#28343b', '#51626b']); for (const q of [[a + 62, b + 16, 5, 88], [a + 14, b + 16, 100, 4]]) { R(x, '#3a3c3e', ...q); R(y, G(0, 120), ...q); } if ((i + j) % 2 === 0) { R(x, 'rgba(190,208,214,.55)', a + 6, b + 72, 116, 40); R(y, G(120, 225), a + 6, b + 72, 116, 40); R(x, '#4b4e50', a + 6, b + 69, 116, 4); R(x, '#8f8c85', a + 4, b + 112, 120, 9); R(y, G(0, 250), a + 4, b + 112, 120, 9); } else { R(x, '#94714f', a + 108, b + 10, 18, 104); } }
  }
  // Streaks and grime below ledges.
  for (let i = 0; i < 90; i++) { const a = rng.range(0, S), b = rng.range(0, S), h = rng.range(20, 110), g = x.createLinearGradient(0, b, 0, b + h); g.addColorStop(0, 'rgba(30,26,20,.13)'); g.addColorStop(1, 'rgba(30,26,20,0)'); x.fillStyle = g; x.fillRect(a, b, rng.range(1, 5), h); }
  const id = y.getImageData(0, 0, S, S).data, h = new Float32Array(S * S); for (let i = 0; i < h.length; i++) h[i] = id[i * 4 + 1] / 255;
  return { map: tex(c), mask: tex(m, { srgb: false }), normal: normalMap(h, S, 2.4, true) };
});

export const stoneTexture = made(() => { const S = 512, k = Math.min(2, K), [c, x] = canvas(S * k, S * k, true); paintStone(x, S * k, new RNG(77)); const T = S * k, id = x.getImageData(0, 0, T, T), g = tileFbm(T, 48 * k, 3, 78), b = tileFbm(T, 4, 5, 79); for (let i = 0; i < g.length; i++) { const m = 0.72 + g[i] * 0.3 + b[i] * 0.28; for (let q = 0; q < 3; q++) id.data[i * 4 + q] *= m; } x.putImageData(id, 0, 0); return tex(c); });

const SHOPS = ['NOVA KAHVE', 'KUZEY GİYİM', 'SAYFA KİTAP', 'PİKSEL TELEFON', 'MERCAN BALIK', 'ANADOLU DÖNER', 'BAHAR ÇİÇEK', 'ATLAS ECZANE', 'HİLAL FIRIN', 'PLAK 33', 'ARENA SPOR', 'USTA BERBER', 'IŞIK AVİZE', 'GÜNEŞ MARKET', 'OPTİKA', 'STİL GİYİM'];
// Rooms behind the glass, painted in simple perspective: [wall, floor, warm light or cold, what is sold].
const ROOMS = [['#c9a27a', '#6d4b33', 1, 'cafe'], ['#d8cfc4', '#8d7a66', 1, 'cloth'], ['#8a6a4c', '#5b4632', 1, 'book'], ['#dfe5ea', '#9aa3aa', 0, 'phone'], ['#9fc0c9', '#7f8f93', 0, 'fish'], ['#a8532d', '#5a3626', 1, 'kebab'], ['#b9c7a4', '#6f6a55', 1, 'flower'], ['#f0f3f1', '#c4cbc9', 0, 'pharma'],
  ['#d9b98a', '#8a6844', 1, 'bread'], ['#3f4450', '#2f3238', 0, 'phone'], ['#6b7078', '#3c3f44', 0, 'gym'], ['#cfd3cf', '#6b5a4c', 1, 'barber'], ['#efe2c6', '#a08c6c', 1, 'lamp'], ['#d7c39a', '#7c6548', 1, 'market'], ['#e6ecef', '#a9b2b6', 0, 'optic'], ['#b8a99a', '#75685a', 1, 'cloth']];
function room(x, rng, X, Y, W, H, [wall, floor, warm, kind]) {
  const R = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(X + a, Y + b, w, h); }, P = (c, ...q) => { x.fillStyle = c; x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(X + a, Y + b) : x.moveTo(X + a, Y + b))); x.fill(); }, O = (c, a, b, r, k = 1) => { x.fillStyle = c; x.beginPath(); x.ellipse(X + a, Y + b, r, r * k, 0, 0, 7); x.fill(); }, pick = (l) => l[rng.int(0, l.length - 1)], i0 = 38, i1 = W - 38, t = 24, f = H - 44;
  P('#e9e4d8', [0, 0], [W, 0], [i1, t], [i0, t]); P(floor, [0, H], [W, H], [i1, f], [i0, f]); P(wall, [0, 0], [i0, t], [i0, f], [0, H]); P(wall, [W, 0], [i1, t], [i1, f], [W, H]); R(wall, i0, t, i1 - i0, f - t); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X, Y, i0, H); x.fillRect(X + i1, Y, W - i1, H); P('rgba(0,0,0,.16)', [0, H], [W, H], [i1, f], [i0, f]); for (let k = 0; k < 5; k++) O(warm ? '#fff3cf' : '#f6fbff', 34 + k * 41, 9 + (k % 2) * 6, 7, 0.4);
  const shelf = (a, b, w, rows, gap, item) => { for (let r = 0; r < rows; r++) { const y = b + r * gap; let u = a + 2; while (u < a + w - 5) u += item(u, y + gap - 5, gap - 8) + 1; R('#4b3a2a', a, y + gap - 5, w, 3); } }, box = (cols, lo, hi) => (u, y, h) => { const w = rng.range(lo, hi), k = h * rng.range(0.55, 1); R(pick(cols), u, y - k, w, k); return w; }, table = (a, b) => { R('#3a2a1e', a - 2, b, 4, 22); O('#8b5e3c', a, b, 17, 0.32); O('#f4efe4', a - 5, b - 2, 4, 0.5); for (const s of [-24, 24]) { R('#2f2620', a + s - 6, b + 6, 12, 3); R('#2f2620', a + s - 5, b + 9, 2, 14); R('#2f2620', a + s + 3, b + 9, 2, 14); } }, man = (a, b, h, c) => { O('#c99b78', a, b - h, h * 0.085); P(c, [a - h * 0.13, b - h * 0.42], [a - h * 0.12, b - h * 0.88], [a + h * 0.12, b - h * 0.88], [a + h * 0.13, b - h * 0.42]); R('#2b2f3a', a - h * 0.09, b - h * 0.42, h * 0.08, h * 0.42); R('#2b2f3a', a + h * 0.02, b - h * 0.42, h * 0.08, h * 0.42); };
  const many = ['#c0392b', '#e0a63a', '#2f7d5b', '#2c5f94', '#efe9dc', '#7c3f63', '#d97b3a', '#3c3f45'];
  if (kind === 'cafe') { shelf(i0 + 8, 34, 88, 2, 22, box(['#e9e4d8', '#c98d4f', '#5b3b27'], 5, 9)); R('#5b3b27', i0 + 100, 74, 52, 44); R('#efe6d2', i0 + 98, 70, 56, 6); R('#9aa0a4', i0 + 112, 50, 24, 20); man(i0 + 140, 112, 62, '#2f3b34'); table(44, 124); table(150, 130); for (const a of [60, 116, 172]) { R('#222', a, 0, 1.5, 30); O('#ffe2a0', a, 32, 8, 0.7); } }
  else if (kind === 'cloth') { for (const [a, w] of [[i0 + 4, 60], [i0 + 88, 62]]) { R('#6b6f73', a, 44, w, 2); for (let k = 0; k < w - 6; k += 6) P(pick(many), [a + k, 48], [a + k + 5, 48], [a + k + 7, 84 + rng.range(0, 8)], [a + k - 1, 84]); } for (const a of [30, 88, 186]) { const c = pick(many); O('#e8ddcf', a, 60, 7, 1.25); P(c, [a - 13, 74], [a + 13, 74], [a + 15, 116], [a - 15, 116]); R('#4a4c52', a - 9, 116, 7, 34); R('#4a4c52', a + 2, 116, 7, 34); } }
  else if (kind === 'book') { shelf(i0 + 2, 28, 150, 4, 22, box(many, 2, 5)); R('#6d4b30', 60, 122, 100, 26); for (let k = 0; k < 12; k++) R(pick(many), 62 + k * 8, 116, 7, 6); shelf(2, 40, 30, 4, 26, box(many, 2, 5)); }
  else if (kind === 'phone') { for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) { R('#14171b', i0 + 6 + k * 30, 34 + r * 30, 24, 17); R(pick(['#4fa3e0', '#e0574f', '#57c08a', '#c9a0ff', '#f2c230']), i0 + 8 + k * 30, 36 + r * 30, 20, 13); } R('#f4f6f7', 24, 120, 190, 8); R('#b9c1c6', 28, 128, 182, 22); for (let k = 0; k < 12; k++) { R('#16181c', 32 + k * 15, 110, 7, 11); R('#7fc3ff', 33 + k * 15, 111, 5, 8); } man(i0 + 120, 118, 60, '#2c5f94'); }
  else if (kind === 'fish') { P('#d9e6ea', [14, 108], [W - 14, 108], [W - 4, 146], [4, 146]); for (let k = 0; k < 26; k++) { const a = 22 + (k % 13) * 15, b = 116 + Math.floor(k / 13) * 15; O(pick(['#9fb3bd', '#c4a08a', '#7f98a6', '#d27e63']), a, b, 7, 0.36); P('#8ba0ab', [a + 6, b], [a + 11, b - 3], [a + 11, b + 3]); } R('#2c5f94', i0 + 6, 34, 142, 18); man(i0 + 70, 112, 60, '#f1f1ee'); }
  else if (kind === 'kebab') { R('#7a828a', 34, 44, 30, 70); P('#8a4b22', [40, 54], [58, 54], [54, 102], [44, 102]); P('#b0692f', [42, 58], [50, 58], [49, 98], [45, 98]); R('#c9a07a', 74, 90, 130, 6); R('#efe9dc', 74, 96, 130, 30); for (let k = 0; k < 9; k++) O(pick(['#c0392b', '#5f8f2b', '#e0a63a', '#efe9dc']), 82 + k * 14, 87, 5, 0.6); man(94, 96, 52, '#f1f1ee'); table(150, 136); table(60, 138); R('#2a1a12', i0 + 60, 34, 90, 26); for (let k = 0; k < 3; k++) R('#e8d9b0', i0 + 66, 39 + k * 7, 60 + k * 6, 2); }
  else if (kind === 'flower') { for (let k = 0; k < 24; k++) { const a = 14 + (k % 12) * 17.5, b = k > 11 ? 142 : 116; R('#4e5a52', a - 5, b - 10, 10, 14); for (let q = 0; q < 6; q++) O(pick(['#d9365b', '#f2c230', '#fff3ee', '#a24bb5', '#ee7a2e', '#e86a9a']), a + rng.range(-7, 7), b - 18 + rng.range(-6, 6), 4); R('#3f7a35', a - 1, b - 14, 2, 6); } for (let k = 0; k < 6; k++) { O('#3f7a35', i0 + 14 + k * 28, 44, 12, 0.7); O('#57964a', i0 + 18 + k * 28, 52, 9, 0.8); } }
  else if (kind === 'pharma') { shelf(i0 + 2, 28, 150, 4, 20, box(['#ffffff', '#dfeaf2', '#9fd0b8', '#e58f86', '#8fb7dd', '#f2d27a'], 4, 9)); R('#ffffff', 40, 112, 150, 34); R('#c8202f', 104, 118, 6, 20); R('#c8202f', 97, 125, 20, 6); man(i0 + 104, 112, 62, '#ffffff'); }
  else if (kind === 'bread') { shelf(i0 + 2, 30, 150, 3, 24, (u, y) => { O('#b9772f', u + 8, y - 6, 9, 0.6); O('#d9a055', u + 8, y - 8, 6, 0.4); return 18; }); P('#cfd8da', [16, 104], [W - 16, 104], [W - 8, 146], [8, 146]); R('#efe6d2', 14, 100, W - 28, 5); for (let k = 0; k < 22; k++) O(pick(['#c98d4f', '#8a5528', '#e3c187', '#a8662a']), 26 + (k % 11) * 18, 116 + Math.floor(k / 11) * 15, 7, 0.55); }
  else if (kind === 'gym') { R('#9fb6c4', i0 + 4, 34, 146, 66); for (const a of [46, 112, 178]) { R('#15171a', a - 20, 132, 42, 7); R('#2b2e33', a + 14, 92, 4, 42); R('#c0392b', a + 6, 88, 18, 6); } man(112, 132, 60, '#c0392b'); man(46, 132, 58, '#2c5f94'); }
  else if (kind === 'barber') { for (const a of [i0 + 22, i0 + 78, i0 + 130]) { R('#e9eef0', a - 17, 38, 34, 44); R('#a9bcc4', a - 14, 41, 28, 38); R('#7b2430', a - 12, 96, 24, 24); R('#8b929a', a - 3, 120, 6, 16); O('#6b7178', a, 138, 13, 0.3); R('#7b2430', a - 14, 84, 6, 20); } man(i0 + 104, 128, 66, '#1f2328'); }
  else if (kind === 'lamp') { for (let k = 0; k < 14; k++) { const a = 20 + (k % 7) * 32, b = 26 + (k > 6 ? 34 : 0) + (k % 3) * 8; R('#2b2620', a, 0, 1.5, b); O('#fff0c0', a, b + 6, 10, 0.8); O('#ffffff', a, b + 7, 4); } for (const a of [40, 118, 196]) { R('#5b4632', a - 2, 104, 4, 42); P('#ffe6ad', [a - 10, 88], [a + 10, 88], [a + 17, 106], [a - 17, 106]); } }
  else if (kind === 'market') { shelf(i0 + 2, 28, 150, 4, 21, box(many, 5, 10)); shelf(2, 60, 32, 3, 28, box(many, 5, 9)); shelf(W - 34, 60, 32, 3, 28, box(many, 5, 9)); for (let k = 0; k < 5; k++) { R('#a97a4a', 50 + k * 27, 128, 25, 14); for (let q = 0; q < 6; q++) O(['#c0392b', '#e08a1a', '#5f8f2b', '#d9b51e', '#3f7a35'][k], 54 + k * 27 + (q % 3) * 8, 126 + Math.floor(q / 3) * 6, 4.5); } }
  else { for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) { const a = i0 + 10 + k * 21, b = 36 + r * 17; O('#2b2f36', a, b, 4.5, 0.75); O('#2b2f36', a + 10, b, 4.5, 0.75); O('#bcd3de', a, b, 3, 0.75); O('#bcd3de', a + 10, b, 3, 0.75); } R('#ffffff', 36, 118, 160, 28); man(i0 + 44, 118, 60, '#e8eef2'); }
}
export const shopTexture = made(() => {
  // 4 x 4 shopfronts, each 256 x 256. The same room is seen darkened by day and lit at night.
  const S = 1024, B = 256, k2 = Math.min(2, K), [c, x] = fineCanvas(S, S, k2), [m, y] = canvas(S, S), [e, z] = fineCanvas(S, S, k2), rng = new RNG(88);
  y.fillStyle = 'rgb(0,150,0)'; y.fillRect(0, 0, S, S); z.fillStyle = '#000'; z.fillRect(0, 0, S, S);
  const pal = ['#7a2230', '#1e4a50', '#2f2b28', '#c9a23a', '#27406b', '#d8d2c4', '#50633a', '#a8532d'];
  for (let i = 0; i < 16; i++) {
    const a = (i % 4) * B, b = Math.floor(i / 4) * B, col = pal[i % 8], light = i % 8 === 3 || i % 8 === 5, gx = a + 12, gy = b + 74, gw = B - 24, gh = 162;
    x.fillStyle = ['#8d867c', '#a39c8f', '#6f6e6c', '#b1a897'][i % 4]; x.fillRect(a, b, B, B); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(a, b + 236, B, 20);
    x.fillStyle = col; x.fillRect(a + 6, b + 12, B - 12, 54);
    x.save(); x.beginPath(); x.rect(gx, gy, gw, gh); x.clip(); room(x, rng, gx, gy, gw, gh, ROOMS[i]); x.restore();
    z.drawImage(c, gx * k2, gy * k2, gw * k2, gh * k2, gx, gy, gw, gh); z.globalCompositeOperation = 'multiply'; z.fillStyle = ROOMS[i][2] ? '#ffc98a' : '#d3e6f5'; z.fillRect(gx, gy, gw, gh); z.globalCompositeOperation = 'source-over';
    // By day the room is dimmer than the street, and the sky lies on the pane.
    { const g = x.createLinearGradient(gx, gy, gx + gw * 0.5, gy + gh); g.addColorStop(0, 'rgba(22,30,38,.62)'); g.addColorStop(0.5, 'rgba(14,18,22,.42)'); g.addColorStop(1, 'rgba(12,14,16,.5)'); x.fillStyle = g; x.fillRect(gx, gy, gw, gh); x.fillStyle = 'rgba(190,212,228,.09)'; for (const [o, w] of [[20, 26], [58, 9], [150, 40]]) { x.beginPath(); x.moveTo(gx + o + 34, gy); x.lineTo(gx + o + 34 + w, gy); x.lineTo(gx + o + w - 26, gy + gh); x.lineTo(gx + o - 26, gy + gh); x.fill(); } }
    y.fillStyle = 'rgb(255,60,0)'; y.fillRect(gx, gy, gw, gh);
    const frame = i % 3 === 1 ? '#8b9298' : i % 3 === 2 ? '#4c3626' : '#26272a'; for (const [ctx, cl] of [[x, frame], [y, 'rgb(0,200,0)'], [z, '#000']]) { ctx.fillStyle = cl; for (const o of [12, 92, 164, 240]) ctx.fillRect(a + o - 2, b + 74, 5, 162); ctx.fillRect(a + 12, b + 104, B - 24, 4); ctx.fillRect(a + 12, b + 226, 82, 10); ctx.fillRect(a + 164, b + 226, 78, 10); ctx.fillRect(a, b + 236, B, 20); ctx.fillRect(a + 126, b + 108, 3, 128); }
    x.fillStyle = '#d5d8da'; x.fillRect(a + 121, b + 160, 3, 26); x.fillRect(a + 131, b + 160, 3, 26); x.fillStyle = '#f4f1e8'; x.fillRect(a + 101, b + 140, 18, 11); x.fillStyle = '#c0392b'; x.font = '700 9px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('AÇIK', a + 110, b + 146);
    for (const [ctx, cl] of [[x, light ? '#1d1c1a' : '#f1ead9'], [z, ['#ffd9a0', '#ff6a4d', '#9ae4ff', '#fff2c9'][i % 4]]]) { ctx.fillStyle = cl; ctx.font = '700 34px "Barlow Condensed", "Arial Narrow", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SHOPS[i], a + B / 2, b + 40, B - 36); }
  }
  return { map: tex(c), mask: tex(m, { srgb: false }), glow: tex(e) };
});
export const billboardTexture = made(() => {
  const [c, x] = fineCanvas(1024, 1024, Math.min(2, K)), ads = [
    ['#d9381e', '#fff4e0', 'APEX', 'TYRES THAT STAY'], ['#0f3d3e', '#f3e9d2', 'MARINA', 'SOUTH PIER OPEN LATE'],
    ['#f2c230', '#1b1b1b', 'VOLTA', 'CHARGE IN 12 MIN'], ['#22304f', '#ffd9c7', 'NIGHT RADIO', '98.4 FM'],
    ['#efe8dc', '#7b1e2b', 'LA RUOTA', 'SLOW FOOD, FAST CARS'], ['#355e3b', '#f6f1d8', 'PINE LODGE', 'SUMMIT ROAD, 9 KM'],
    ['#6b2d5c', '#ffe3ec', 'ORBIT', 'BOOKS & VINYL'], ['#111418', '#e9edf0', 'SOLENNE', 'V12. NOTHING ELSE.']];
  ads.forEach(([bg, fg, t, s], i) => {
    const a = (i % 2) * 512, b = Math.floor(i / 2) * 256; x.fillStyle = bg; x.fillRect(a, b, 512, 256);
    x.save(); x.beginPath(); x.rect(a, b, 512, 256); x.clip(); x.globalAlpha = 0.16; x.fillStyle = fg; for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(a + 300 + k * 60, b); x.lineTo(a + 330 + k * 60, b); x.lineTo(a + 210 + k * 60, b + 256); x.lineTo(a + 180 + k * 60, b + 256); x.fill(); } x.restore();
    x.fillStyle = fg; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = '800 104px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(t, a + 34, b + 142, 440); x.font = '600 38px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(s, a + 38, b + 200, 430);
  });
  return tex(c);
});
export function signTexture() {
  // 4 x 4 atlas of road signs.
  const [c, x] = canvas(1024, 1024), at = (i) => [(i % 4) * 256, Math.floor(i / 4) * 256];
  x.fillStyle = '#7d8184'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle';
  const F = (px, w = 700) => `${w} ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const circle = (i, txt) => { const [a, b] = at(i); x.fillStyle = '#fff'; x.fillRect(a, b, 256, 256); x.fillStyle = '#c8202f'; x.beginPath(); x.arc(a + 128, b + 128, 124, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(a + 128, b + 128, 94, 0, 7); x.fill(); x.fillStyle = '#16181b'; x.font = F(130); x.fillText(txt, a + 128, b + 138); };
  circle(0, '50'); circle(1, '80'); circle(2, '120'); circle(3, '70');
  { const [a, b] = at(4); x.fillStyle = '#c8202f'; x.fillRect(a, b, 256, 256); x.fillStyle = '#fff'; x.font = F(104, 800); x.fillText('DUR', a + 128, b + 136); }
  const tri = (i, draw) => { const [a, b] = at(i); x.fillStyle = '#c8202f'; x.fillRect(a, b, 256, 256); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(a + 128, b + 40); x.lineTo(a + 226, b + 216); x.lineTo(a + 30, b + 216); x.fill(); x.fillStyle = x.strokeStyle = '#16181b'; x.lineWidth = 16; x.beginPath(); draw(a, b); };
  tri(5, (a, b) => { x.moveTo(a + 128, b + 200); x.lineTo(a + 128, b + 160); x.bezierCurveTo(a + 128, b + 130, a + 90, b + 150, a + 100, b + 110); x.stroke(); });
  tri(6, (a, b) => { x.fillRect(a + 119, b + 95, 18, 66); x.arc(a + 128, b + 184, 11, 0, 7); x.fill(); });
  { const [a, b] = at(7); x.fillStyle = '#1d5ea8'; x.fillRect(a, b, 256, 256); x.fillStyle = '#fff'; x.font = F(190, 800); x.fillText('P', a + 128, b + 140); }
  const chev = (i) => { const [a, b] = at(i); x.fillStyle = '#c8202f'; x.fillRect(a, b, 256, 256); x.fillStyle = '#fff'; for (let k = 0; k < 2; k++) { x.beginPath(); const o = a + 30 + k * 104; x.moveTo(o, b + 30); x.lineTo(o + 48, b + 30); x.lineTo(o + 100, b + 128); x.lineTo(o + 48, b + 226); x.lineTo(o, b + 226); x.lineTo(o + 52, b + 128); x.fill(); } };
  chev(8);
  { const [a, b] = at(9); x.fillStyle = '#1d5ea8'; x.fillRect(a, b, 256, 256); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(a + 128, b + 24); x.lineTo(a + 236, b + 226); x.lineTo(a + 20, b + 226); x.fill(); x.fillStyle = '#16181b'; x.fillRect(a + 116, b + 110, 20, 60); x.fillRect(a + 80, b + 190, 100, 12); }
  { const [a, b] = at(10); x.fillStyle = '#1b1d20'; x.fillRect(a, b, 256, 256); x.fillStyle = '#ffd35c'; x.font = F(74, 800); x.fillText('FUEL', a + 128, b + 74); x.fillStyle = '#ff5b3d'; x.font = F(96, 800); x.fillText('24H', a + 128, b + 176); }
  { const [a, b] = at(11); x.fillStyle = '#e8e4da'; x.fillRect(a, b, 256, 256); x.fillStyle = '#c8202f'; x.font = F(66, 800); x.fillText('GARAGE', a + 128, b + 128); }
  // Wide guide signs, two cells each.
  const wide = (i, l1, l2, col = '#17573a') => { const [a, b] = at(i); x.fillStyle = col; x.fillRect(a, b, 512, 256); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(a + 12, b + 12, 488, 232); x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = F(84); x.fillText(l1, a + 40, b + 84, 420); x.font = F(66, 600); x.fillText(l2, a + 40, b + 176, 420); x.textAlign = 'center'; };
  wide(12, 'City Centre', 'Avenue Zero  1 km'); wide(14, 'Coast Road', 'South Pier  2 km');
  return tex(c, { repeat: false });
}

/* ---------- vegetation ---------- */
export const leafTexture = once(paintLeaves); export const bladeTexture = once(paintBlades); export const roadTexture = once((k, s) => paintRoad(k, s));
function paintLeaves(kind) {
  const S = 512, [c, x] = canvas(S, S), rng = new RNG(kind === 'pine' ? 3 : kind === 'palm' ? 5 : 2);
  if (kind === 'palm') {
    x.translate(0, S / 2); x.strokeStyle = '#6a7437'; x.lineWidth = 9; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(S * 0.5, -20, S, 0); x.stroke();
    for (let i = 0; i < 74; i++) { const t = i / 74, px = t * S, py = -40 * t * (1 - t), l = (0.42 * S) * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.6; for (const s of [-1, 1]) { const g = rng.int(70, 120); x.fillStyle = `rgb(${g * 0.72},${g},${g * 0.36})`; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l * 0.3, py + s * l * 0.35, px + l * 0.62, py + s * l * 0.56); x.quadraticCurveTo(px + l * 0.2, py + s * l * 0.42, px - 9, py); x.fill(); } }
  } else if (kind === 'pine') {
    x.translate(S / 2, 0); x.strokeStyle = '#4a3a26'; x.lineWidth = 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, S * 0.94); x.stroke();
    for (let i = 0; i < 24; i++) { const t = i / 24, py = t * S * 0.92, l = S * 0.47 * Math.sin((0.16 + t * 0.84) * Math.PI) ** 0.75 + 12; for (const s of [-1, 1]) { x.strokeStyle = '#43351f'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, py); x.lineTo(s * l * 0.86, py + l * 0.42); x.stroke(); for (let k = 0; k < 17; k++) { const q = (k + 1) / 17, ax = s * l * 0.88 * q, ay = py + l * 0.42 * q, g = rng.int(46, 96); x.strokeStyle = `rgb(${g * 0.66},${g},${g * 0.5})`; x.lineWidth = 3.6; for (const o of [-1, 1]) { x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + s * 12 + o * 7, ay + 13 - o * 13); x.stroke(); } } } }
  } else {
    x.translate(S / 2, S / 2); for (let i = 0; i < 950; i++) { const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * S * 0.44 * (0.86 + 0.14 * Math.sin(a * 5)), px = Math.cos(a) * r, py = Math.sin(a) * r, g = rng.int(62, 142), s = rng.range(9, 19); x.save(); x.translate(px, py); x.rotate(rng.range(0, 6.283)); x.fillStyle = `rgb(${g * 0.68},${g},${g * 0.34})`; x.beginPath(); x.ellipse(0, 0, s, s * 0.48, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(20,30,8,.28)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore(); }
  }
  // Bleed colour into the transparent area so mip levels do not turn dark at the edges.
  const [o, y] = canvas(S, S); y.fillStyle = kind === 'pine' ? '#2d4a28' : '#4f6b2a'; y.globalAlpha = 1 / 255; y.fillRect(0, 0, S, S); y.globalAlpha = 1; y.drawImage(c, 0, 0);
  return tex(o, { repeat: false });
}
function paintBlades() {
  const [c, x] = canvas(128, 128), rng = new RNG(6);
  for (let i = 0; i < 30; i++) { const a = rng.range(8, 120), h = rng.range(60, 124), l = rng.range(-22, 22), g = rng.int(92, 160), w = rng.range(2.5, 5); x.fillStyle = `rgb(${g * 0.74},${g},${g * 0.4})`; x.beginPath(); x.moveTo(a - w, 128); x.quadraticCurveTo(a, 128 - h * 0.6, a + l, 128 - h); x.quadraticCurveTo(a + w * 0.7, 128 - h * 0.5, a + w, 128); x.fill(); }
  return tex(c, { repeat: false });
}
export function glowTexture() {
  const [c, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
  g.addColorStop(0, '#fff'); g.addColorStop(0.12, 'rgba(255,255,255,.72)'); g.addColorStop(0.35, 'rgba(255,255,255,.2)'); g.addColorStop(0.7, 'rgba(255,255,255,.045)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return tex(c, { repeat: false, srgb: false });
}
// Motorcycles carry the number on two lines.
export function plateTexture2(text, style = 'eu') {
  const [c, x] = fineCanvas(160, 120, 4), C = { eu: ['#f0efe9', '#16181b'], black: ['#141517', '#e9e7df'], yellow: ['#f0c419', '#16181b'], race: ['#f4f4f1', '#c8102e'] }[style] || ['#f0efe9', '#16181b'], w = String(text).trim().split(/\s+/), t = w.length > 1 ? [w.slice(0, -1).join(' '), w.at(-1)] : [w[0].slice(0, Math.ceil(w[0].length / 2)), w[0].slice(Math.ceil(w[0].length / 2))], l = style === 'eu' ? 22 : 0; x.fillStyle = C[0]; x.fillRect(0, 0, 160, 120); if (l) { x.fillStyle = '#1d4e9c'; x.fillRect(0, 0, l, 120); } x.strokeStyle = C[1]; x.lineWidth = 4; x.strokeRect(2, 2, 156, 116); x.fillStyle = C[1]; x.font = '700 54px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; t.forEach((q, i) => x.fillText(q, (160 + l) / 2, 34 + i * 54, 128 - l / 2)); return tex(c, { repeat: false });
}
export function plateTexture(text, style = 'eu') {
  const [c, x] = fineCanvas(256, 64, 4), C = { eu: ['#f0efe9', '#16181b'], black: ['#141517', '#e9e7df'], yellow: ['#f0c419', '#16181b'], race: ['#f4f4f1', '#c8102e'] }[style] || ['#f0efe9', '#16181b']; x.fillStyle = C[0]; x.fillRect(0, 0, 256, 64); if (style === 'eu') { x.fillStyle = '#1d4e9c'; x.fillRect(0, 0, 26, 64); } if (style === 'race') { x.fillStyle = '#16181b'; for (let i = 0; i < 4; i++) for (const s of [0, 1]) x.fillRect(((i + s) % 2) * 9 + s * 238, i * 16, 9, 16); } x.strokeStyle = C[1]; x.lineWidth = 4; x.strokeRect(2, 2, 252, 60);
  x.fillStyle = C[1]; x.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, style === 'eu' ? 140 : 128, 35, 208); return tex(c, { repeat: false });
}
