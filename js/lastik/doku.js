// Tyre surfaces, drawn while the game runs: for every kind of tyre a repeating piece of tread and a side wall, each as a picture of heights from which colour and relief follow.
import * as THREE from 'three';
import { keen } from '../textures.js';

// Tile sizes in points: round the tyre by across it.
export const SIZE = { full: { tread: [256, 512], wall: [2048, 128] }, small: { tread: [128, 256], wall: [1024, 64] } };
const sheet = (w, h, fill) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = fill; g.fillRect(0, 0, w, h); return g; };
// Draws with coordinates from 0 to 1 and repeats everything at both ends, so the tile closes without a seam.
function around(g, W, H, f) { for (const o of [-1, 0, 1]) { g.save(); g.translate(o * W, 0); g.scale(W, H); f(g); g.restore(); } }
const poly = (g, p, fill) => { g.fillStyle = fill; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
// A groove as a strip of even width along points, width measured round the tyre.
const cut = (g, pts, w, fill = '#000') => poly(g, [...pts.map(([x, y]) => [x - w / 2, y]), ...pts.map(([x, y]) => [x + w / 2, y]).reverse()], fill);
const ring = (g, y, w, fill = '#000') => { g.fillStyle = fill; g.fillRect(-0.02, y - w / 2, 1.04, w); };
// A wavy slit across a block, as on tyres for the cold.
const sipe = (g, x, y0, y1, n, a, w, slant = 0) => cut(g, Array.from({ length: n + 1 }, (_, i) => [x + (i % 2 ? a : -a) + slant * (i / n), y0 + ((y1 - y0) * i) / n]), w, '#3a3a3a');
const both = (f) => { f((y) => y); f((y) => 1 - y); };

// How deep each tread is cut (relief), how far its shoulder is rounded off, how long one tile is in metres, and how the rubber shines.
export const KIND = {
  road: { deep: 1.5, round: 0.24, tile: 0.12, rough: 0.82, label: 'YAZ', ink: null, turn: false },
  sport: { deep: 1.5, round: 0.2, tile: 0.13, rough: 0.72, label: 'SPORT', ink: null, turn: false },
  season: { deep: 1.7, round: 0.26, tile: 0.105, rough: 0.86, label: '4 MEVSİM', ink: null, turn: false },
  winter: { deep: 2, round: 0.3, tile: 0.1, rough: 0.9, label: 'KIŞ', ink: null, turn: true },
  rain: { deep: 2, round: 0.28, tile: 0.14, rough: 0.8, label: 'YAĞMUR', ink: null, turn: true },
  drift: { deep: 1.2, round: 0.14, tile: 0.19, rough: 0.66, label: 'DRIFT', ink: '#c9ccd0', turn: true },
  slick: { deep: 0.9, round: 0.1, tile: 0.24, rough: 0.56, label: 'YARIŞ', ink: '#e8b81c', turn: false },
  terrain: { deep: 3, round: 0.16, tile: 0.12, rough: 0.92, label: 'ARAZİ', ink: '#e9e8e2', turn: false, lugs: true },
};
const TREAD = {
  road(g) { both((y) => { for (let i = 0; i < 3; i++) { const x = i / 3; cut(g, [[x + 0.08, y(-0.01)], [x + 0.05, y(0.09)], [x, y(0.19)]], 0.04); cut(g, [[x + 0.22, y(0.27)], [x + 0.14, y(0.37)]], 0.028, '#222'); } }); for (let i = 0; i < 3; i++) cut(g, [[i / 3 + 0.05, 0.44], [i / 3 + 0.12, 0.56]], 0.026, '#333'); ring(g, 0.215, 0.034); ring(g, 0.4, 0.04); ring(g, 0.6, 0.04); ring(g, 0.785, 0.034); },
  sport(g) {
    both((y) => { for (let i = 0; i < 3; i++) { const x = i / 3; cut(g, [[x + 0.1, y(-0.01)], [x + 0.06, y(0.1)], [x, y(0.185)]], 0.05); cut(g, [[x + 0.24, y(0.03)], [x + 0.21, y(0.15)]], 0.022, '#333'); } });
    for (let i = 0; i < 3; i++) { const x = i / 3; cut(g, [[x + 0.02, 0.25], [x + 0.13, 0.33]], 0.04, '#111'); cut(g, [[x + 0.2, 0.75], [x + 0.09, 0.67]], 0.04, '#111'); cut(g, [[x + 0.1, 0.455], [x + 0.16, 0.5]], 0.03, '#222'); }
    ring(g, 0.23, 0.03); ring(g, 0.405, 0.042); ring(g, 0.595, 0.042); ring(g, 0.77, 0.03);
  },
  season(g) {
    both((y) => { for (let i = 0; i < 2; i++) { const x = i / 2; cut(g, [[x + 0.1, y(-0.01)], [x + 0.03, y(0.12)], [x, y(0.2)]], 0.085); cut(g, [[x + 0.19, y(0.21)], [x + 0.05, y(0.4)]], 0.06); for (const d of [0.16, 0.27, 0.38]) sipe(g, x + d, y(0.03), y(0.18), 6, 0.016, 0.02); sipe(g, x + 0.3, y(0.235), y(0.385), 6, 0.018, 0.02, -0.12); sipe(g, x + 0.43, y(0.235), y(0.385), 6, 0.018, 0.02, -0.12); } });
    for (let i = 0; i < 4; i++) sipe(g, i / 4 + 0.06, 0.43, 0.57, 6, 0.018, 0.02, 0.09); ring(g, 0.215, 0.03); ring(g, 0.408, 0.034); ring(g, 0.592, 0.034); ring(g, 0.785, 0.03);
  },
  winter(g) {
    both((y) => { for (let i = 0; i < 2; i++) { const x = i / 2; cut(g, [[x + 0.42, y(-0.01)], [x + 0.36, y(0.14)], [x + 0.2, y(0.34)], [x + 0.02, y(0.47)]], 0.115); cut(g, [[x + 0.12, y(0.19)], [x + 0.24, y(0.235)]], 0.3); for (const d of [0.05, 0.13, 0.21, 0.29]) { sipe(g, x + d - 0.03, y(0.02), y(0.17), 8, 0.02, 0.022, -0.02); sipe(g, x + d - 0.14, y(0.24), y(0.41), 8, 0.02, 0.022, -0.14); } } });
    for (let i = 0; i < 6; i++) sipe(g, i / 6, 0.45, 0.55, 4, 0.02, 0.022); ring(g, 0.43, 0.024); ring(g, 0.57, 0.024);
  },
  rain(g) {
    both((y) => { for (let i = 0; i < 2; i++) { const x = i / 2; cut(g, [[x + 0.5, y(-0.01)], [x + 0.44, y(0.1)], [x + 0.27, y(0.25)], [x, y(0.38)]], 0.13); cut(g, [[x + 0.24, y(0.04)], [x + 0.17, y(0.14)], [x + 0.06, y(0.22)]], 0.045, '#222'); } });
    ring(g, 0.385, 0.066); ring(g, 0.615, 0.066); for (let i = 0; i < 2; i++) { cut(g, [[i / 2 + 0.2, 0.46], [i / 2 + 0.28, 0.5], [i / 2 + 0.2, 0.54]], 0.05, '#222'); }
  },
  drift(g) {
    both((y) => { for (let i = 0; i < 2; i++) { const x = i / 2; cut(g, [[x + 0.42, y(0.05)], [x + 0.27, y(0.2)], [x + 0.08, y(0.3)]], 0.05); } cut(g, [[0.72, y(0.02)], [0.6, y(0.11)]], 0.035, '#222'); });
    ring(g, 0.37, 0.044); ring(g, 0.63, 0.044);
  },
  slick(g) { g.fillStyle = '#000'; for (const y of [0.12, 0.3, 0.5, 0.7, 0.88]) { g.beginPath(); g.ellipse(0.5, y, 0.014, 0.0075, 0, 0, 7); g.fill(); } },
  terrain(g) {
    both((y) => { cut(g, [[0.98, y(-0.01)], [1, y(0.16)], [1.04, y(0.25)]], 0.24); cut(g, [[0.5, y(-0.01)], [0.5, y(0.12)]], 0.14); cut(g, [[0.5, y(0.12)], [0.44, y(0.26)]], 0.05, '#222'); cut(g, [[0.3, y(0.25)], [0.42, y(0.36)], [0.3, y(0.48)]], 0.16); cut(g, [[0.8, y(0.3)], [0.72, y(0.44)]], 0.06, '#222'); });
    both((y) => { for (const [a, b] of [[-0.2, 0.28], [0.3, 0.8], [0.8, 1.28]]) { g.fillStyle = '#000'; const m = (a + b) / 2; poly(g, [[a, y(0.235)], [m, y(0.275)], [b, y(0.235)], [b, y(0.28)], [m, y(0.32)], [a, y(0.28)]], '#000'); } });
    poly(g, [[-0.02, 0.475], [0.25, 0.49], [0.5, 0.465], [0.75, 0.49], [1.02, 0.475], [1.02, 0.52], [0.75, 0.535], [0.5, 0.51], [0.25, 0.535], [-0.02, 0.52]], '#000');
  },
};
function wall(g, W, H, k, K) {
  const s = (y, h, v) => { g.fillStyle = v; g.fillRect(0, (1 - y - h) * H, W, h * H); }; s(0, 0.1, '#a8a8a8'); s(0.1, 0.022, '#404040'); s(0.17, 0.014, '#a0a0a0'); s(0.86, 0.018, '#9c9c9c');
  g.fillStyle = '#929292'; const n = K.lugs ? 24 : 96; for (let i = 0; i < n; i++) g.fillRect(((i + 0.2) / n) * W, 0, (W / n) * 0.5, H * (K.lugs ? 0.13 : 0.1));
  const tint = sheet(W, H, '#000'), word = (t, x, y, px, c, ink) => { for (const q of ink ? [g, tint] : [g]) { q.font = `italic 800 ${Math.round(px * H)}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = q === g ? c : ink; q.fillText(t, x * W, (1 - y) * H); } };
  if ('letterSpacing' in g) g.letterSpacing = tint.letterSpacing = `${Math.round(H * 0.06)}px`; word('STREET DRIVE', 0.25, 0.53, 0.5, '#f0f0f0', K.ink); word(K.label, 0.75, 0.53, 0.5, '#f0f0f0', K.ink); word('SD 3D  ·  TÜRKİYE', 0.5, 0.52, 0.17, '#c8c8c8'); word(k === 'winter' || k === 'season' ? '❄  M+S' : 'RADIAL', 0, 0.52, 0.2, '#c8c8c8'); word(k === 'winter' || k === 'season' ? '❄  M+S' : 'RADIAL', 1, 0.52, 0.2, '#c8c8c8'); return tint;
}
// From heights to a relief picture and a colour picture. `base` is the height of plain rubber.
function bake(g, W, H, deep, tint, wallish) {
  const s = g.getImageData(0, 0, W, H).data, a = new Float32Array(W * H), b = new Float32Array(W * H), at = (q, x, y) => q[(y < 0 ? 0 : y >= H ? H - 1 : y) * W + ((x + W) % W)]; for (let i = 0; i < a.length; i++) a[i] = s[i * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b[y * W + x] = (at(a, x, y) * 4 + 2 * (at(a, x - 1, y) + at(a, x + 1, y) + at(a, x, y - 1) + at(a, x, y + 1)) + at(a, x - 1, y - 1) + at(a, x + 1, y - 1) + at(a, x - 1, y + 1) + at(a, x + 1, y + 1)) / 16;
  const nor = new Uint8ClampedArray(W * H * 4), col = new Uint8ClampedArray(W * H * 4), T = tint ? tint.getImageData(0, 0, W, H).data : null; let r = 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, h = b[y * W + x]; r = (r * 16807) % 2147483647; const nx = (at(b, x - 1, y) - at(b, x + 1, y)) * deep, ny = (at(b, x, y + 1) - at(b, x, y - 1)) * deep, l = Math.hypot(nx, ny, 1); nor[i] = 127.5 + (nx / l) * 127.5; nor[i + 1] = 127.5 + (ny / l) * 127.5; nor[i + 2] = 127.5 + 127.5 / l; nor[i + 3] = 255;
    const n = ((r & 255) / 255 - 0.5) * 3, v = wallish ? 25 + (h - 0.5) * 42 + n : 5 + h * 27 + n, t = T ? Math.max(T[i], T[i + 1], T[i + 2]) / 255 : 0; for (let j = 0; j < 3; j++) col[i + j] = T ? v * (1 - t) + T[i + j] * 0.86 * (t > 0.02 ? 1 : 0) : v + (j === 2 ? 1 : 0); col[i + 3] = 255;
  }
  const tex = (d, srgb) => { const c = sheet(W, H, '#000'); c.putImageData(new ImageData(d, W, H), 0, 0); const t = new THREE.CanvasTexture(c.canvas); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return keen(t); }; return { map: tex(col, true), nor: tex(nor, false), mr: null, em: null, alpha: 'OPAQUE' };
}
const made = new Map();
// The two picture pairs of a kind: { tread: { map, nor }, wall: { map, nor } }. Made once and kept.
export function rubber(kind, small = false) {
  const key = kind + (small ? 's' : ''); let r = made.get(key); if (r) return r; const K = KIND[kind], S = small ? SIZE.small : SIZE.full, [W, H] = S.tread, t = sheet(W, H, '#fff'); around(t, W, H, TREAD[kind]); const [w, h] = S.wall, s = sheet(w, h, '#808080'), ink = wall(s, w, h, kind, K);
  r = { tread: bake(t, W, H, K.deep, null, false), wall: bake(s, w, h, 1.5, ink, true) }; made.set(key, r); return r;
}
