// How the well-known stadiums of the country look from outside, after photographs of each: the outline of the wall, its pattern and colours, the roof and what stands on it.
// shape: straight, leaning out, bulging or a barrel that runs over into the roof. skin: see `skins` below. The rest get a look from their club colours and their size.
import { C, COL } from './build.js';

const W = '#e9ebec';
const STIL = [
  ['Atatürk Olimpiyat', { kind: 'arches', shape: 'duz', skin: 'pilaster', c: ['#c9c6bd', '#a7a59d', '#5d666c'], roof: 'hilal' }],
  ['Ali Sami Yen', { shape: 'egik', skin: 'cubuk', c: ['#6b7279', '#b9bec3', '#a81c2c'], band: ['#a81c2c', '#f2a61a'], roof: 'acik', roofCol: '#c7ccd0', ribs: 1 }],
  ['İzmir Atatürk', { kind: 'arches', shape: 'egik', skin: 'pilaster', c: ['#c4bfb2', '#dcb23c', '#4b5257'], roof: 'yok', masts: 'kose' }],
  ['19 Mayıs Stadyumu|ankara', { shape: 'tonoz', skin: 'baklava', c: [W, '#ffffff', '#b8bfc4'], roof: 'genis', roofCol: '#f1f3f4' }],
  ['Şükrü Saracoğlu', { shape: 'duz', skin: 'panel', c: ['#d4d7da', '#b3b8bd', '#17306b'], band: ['#17306b', '#f2d11a'], roof: 'kutu', roofCol: '#8b9096', pw: 11 }],
  ['Yüzüncü Yıl Atatürk', { kind: 'croc' }],
  ['Beşiktaş', { shape: 'duz', skin: 'pilaster', c: ['#d9c9b4', '#e7dccb', '#4a5157'], roof: 'halka', roofCol: '#f0f1f1', edge: '#17181a', stone: 1 }],
  ['Konya Büyükşehir', { shape: 'egri', skin: 'ucgen', c: ['#eef0ef', '#14532d', '#dfe3e1'], roof: 'dilim', roofCol: '#eef0ef' }],
  ['Şenol Güneş', { shape: 'egri', skin: 'elmas', c: ['#f2f4f5', '#d9dee2', '#b5bdc4'], roof: 'testere', roofCol: '#f2f4f5' }],
  ['Kocaeli', { shape: 'egri', skin: 'bant', c: ['#eef1f1', '#dfe6e4', '#5e9c7c', '#eef1f1', '#c9d6d0', '#eef1f1'], roof: 'genis', roofCol: '#e6eaea' }],
  ['19 Mayıs Stadyumu|samsun', { shape: 'egri', skin: 'dalga', c: ['#4c5157', '#d5d8da', '#c8202c'], band: ['#c8202c', '#ffffff'], roof: 'halka', roofCol: '#c9cdd0' }],
  ['Diyarbakır', { shape: 'egri', skin: 'baklava', c: ['#3b3a3a', '#6e6a66', '#2f8f4a'], band: ['#2f8f4a', '#c8202c'], roof: 'halka', roofCol: '#d9dcdd' }],
  ['Yeni Eskişehir', { shape: 'duz', skin: 'cubuk', c: ['#2b2d31', '#54585d', '#c8202c'], band: ['#c8202c', '#17181a'], roof: 'halka', roofCol: '#4a4e53', masts: 'cati' }],
  ['Kadir Has', { shape: 'tonoz', skin: 'panel', c: ['#b9a888', '#a69472', '#5b5f62'], roof: 'genis', roofCol: '#b9a888', ribs: 1 }],
  ['Yeni Adana', { shape: 'egik', skin: 'cubuk', c: ['#a48f72', '#c9b595', '#8d7a5e'], roof: 'halka', roofCol: '#e8e4da' }],
  ['Gaziantep', { shape: 'egri', skin: 'piksel', c: ['#7d2028', '#2a2527', '#a83a3e'], roof: 'halka', roofCol: '#d3d5d6', edge: '#7d2028' }],
  ['Antalya Stadyumu', { shape: 'egri', skin: 'bant', c: ['#eceeee', '#f4f5f5', '#c8202c', '#eceeee', '#39444c', '#39444c'], roof: 'genis', roofCol: '#1d2f47', edge: '#c8202c', solar: 1 }],
  ['Sakarya', { shape: 'egik', skin: 'kafes', c: ['#b9b3a4', '#eef1ef', '#2f8f4a'], roof: 'dilim', roofCol: '#f3f5f4' }],
  ['4 Eylül', { shape: 'egri', skin: 'ucgen', c: ['#eceded', '#c8202c', '#d8dada'], roof: 'halka', roofCol: '#e9ebeb' }],
  ['Yeni Malatya', { shape: 'egri', skin: 'baklava', c: ['#d98a2b', '#f0b13c', '#2a2527'], roof: 'dilim', roofCol: '#f1efe9' }],
  ['Mersin', { shape: 'egri', skin: 'yelken', c: ['#d9cdb6', '#c6b797', '#e6dcc8'], roof: 'halka', roofCol: '#e6dcc8' }],
  ['Hatay', { shape: 'tonoz', skin: 'bant', c: ['#5d121d', '#6f1824', '#6f1824', '#84202d', '#84202d', '#6f1824'], roof: 'genis', roofCol: '#7a1a27' }],
  ['Gürsel Aksel', { shape: 'duz', skin: 'cubuk', c: ['#5f666c', '#c7ccd0', '#8b9197'], roof: 'kutu', roofCol: '#97161f', edge: '#97161f', pw: 13 }],
  ['11 Nisan', { kind: 'arches', shape: 'duz', skin: 'pilaster', c: ['#cbb992', '#b8a47c', '#4b5257'], roof: 'halka', roofCol: '#e6e3da' }],
  ['Çotanak', { shape: 'egri', skin: 'yelken', c: ['#4f8f45', '#7bb35a', '#a98352'], roof: 'dilim', roofCol: '#8fbf68' }],
  ['Elazığ', { shape: 'egri', skin: 'ucgen', c: ['#7a1830', '#e8e6e4', '#5d1225'], roof: 'halka', roofCol: '#e8e6e4' }],
  ['Fatih Terim', { shape: 'tonoz', skin: 'panel', c: ['#b7bcc0', '#a2a8ad', '#4a6372'], roof: 'genis', roofCol: '#b7bcc0', masts: 'yay' }],
  ['Yeni Ordu', { shape: 'egri', skin: 'dalga', c: ['#e9eaec', '#cfd2d8', '#6b2f8f'], roof: 'halka', roofCol: '#eceef0' }],
  ['Manisa 19 Mayıs', { shape: 'duz', skin: 'cam', c: ['#d6d8d9', '#6f8794', '#17181a'], roof: 'kutu', roofCol: '#9aa1a7', pw: 11 }],
  ['Rize Şehir', { shape: 'egri', skin: 'yelken', c: ['#2f8f4a', '#5fb06a', '#2a6fc0'], roof: 'halka', roofCol: '#eef1ef' }],
  ['Alsancak', { shape: 'duz', skin: 'ucgen', c: ['#e8e9ea', '#3a3f45', '#c4c8cb'], roof: 'kutu', roofCol: '#d6d9db', pw: 11 }],
  ['Batman', { shape: 'egri', skin: 'piksel', c: ['#c8202c', '#eceded', '#8f1a22'], roof: 'halka', roofCol: '#eceded' }],
  ['Akhisar', { shape: 'tonoz', skin: 'bant', c: ['#e6eae7', '#e6eae7', '#3d8a63', '#e6eae7', '#3d8a63', '#e6eae7'], roof: 'genis', roofCol: '#e6eae7', masts: 'yay', kind: 'rect', cap: 12139 }],
  ['Zafer', { shape: 'egri', skin: 'dalga', c: ['#e9eaec', '#cfd2d8', '#6b2f8f'], roof: 'halka', roofCol: '#eceef0' }],
  ['Recep Tayyip', { shape: 'duz', skin: 'cam', c: ['#d6d8d9', '#7d98a8', '#1c3f8f'], roof: 'dilim', roofCol: '#f3f5f5' }],
  ['Çorum Şehir', { shape: 'egri', skin: 'baklava', c: ['#c8202c', '#ecedee', '#17181a'], roof: 'halka', roofCol: '#e2e4e5' }],
  ['Yeni Karaman', { shape: 'egri', skin: 'ucgen', c: ['#eceded', '#c8202c', '#d8dada'], roof: 'halka', roofCol: '#eceded' }],
  ['Mehmet Akif Ersoy', { shape: 'egri', skin: 'dalga', c: ['#eceeef', '#cfd6da', '#2a8fbf'], roof: 'halka', roofCol: '#eef1f2' }],
  ['13 Şubat', { shape: 'duz', skin: 'cubuk', c: ['#6c7278', '#c7ccd0', '#c8202c'], roof: 'halka', roofCol: '#dfe2e4' }],
  ['Necmettin Şeyhoğlu', { shape: 'duz', skin: 'cam', c: ['#d6d8d9', '#6f8794', '#c8202c'], roof: 'kutu', roofCol: '#8b9096', pw: 11 }],
  ['Denizli Atatürk', { shape: 'duz', skin: 'panel', c: ['#d4d7d6', '#b8bdbb', '#2f8f4a'], roof: 'kutu', roofCol: '#8b9096', pw: 11 }],
];
// What a stadium looks like; `town` helps where two have the same name.
export const lookOf = (n, town = '') => { for (const [k, s] of STIL) { const [a, b] = k.split('|'); if (n.includes(a) && (!b || town.startsWith(b))) return s; } return null; };

const mix = (a, b, t) => a + (b - a) * t, rnd = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
// How far the wall stands out (metres) and how high it is (share of the whole) at the way `v` up.
export const SHAPE = { duz: (v) => [0.6, v], egik: (v) => [0.4 + 4.6 * v, v], egri: (v) => [0.6 + 4.2 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.08)), v], tonoz: (v) => { const a = v * 1.9; return [5.4 * Math.cos(a) + 0.8, Math.sin(Math.min(1.571, a)) * (a > 1.571 ? 1 : 1) + (a > 1.571 ? 0.04 * (a - 1.571) : 0)]; } };

// Draws one bay of the outer wall. P(u, v, o): the point u along the bay, v up the wall, o metres in front of it.
export function skin(g, S, i, P, { v0 = 0, rows = 6, lit = 0 } = {}) {
  const c = S.cols, q = (u0, w0, u1, w1, col, o = 0, aux = 0) => g.quad(P(u1, w0, o), P(u0, w0, o), P(u0, w1, o), P(u1, w1, o), col, aux), V = (j) => v0 + ((1 - v0) * j) / rows;
  switch (S.skin) {
    case 'ucgen': for (let j = 0; j < rows; j += 2) { const a = V(j), b = V(j + 2), k = (i + j / 2) % 2, A = c[rnd(i, j) < 0.3 ? 1 : 0], B = c[rnd(i + 7, j) < 0.34 ? 1 : 2]; if (k) { g.tri(P(1, a), P(0, a), P(0, b), A); g.tri(P(1, a), P(0, b), P(1, b), B); } else { g.tri(P(1, a), P(0, a), P(1, b), A); g.tri(P(0, a), P(0, b), P(1, b), B); } } break;
    case 'elmas': for (let j = 0; j < rows; j += 2) { const a = V(j), b = V(j + 2), m = P(0.5, (a + b) / 2, 2.4), p = [P(1, a), P(0, a), P(0, b), P(1, b)]; for (let k = 0; k < 4; k++) g.tri(p[k], p[(k + 1) % 4], m, c[[2, 1, 0, 1][k]], lit); } break;
    case 'baklava': for (let j = 0; j < rows; j++) { const a = V(j), b = V(j + 1), m = (a + b) / 2; q(0, a, 1, b, c[(i + j) % 5 === 0 ? 2 : 0]); g.quad(P(0.5, a, 0.25), P(0, m, 0.25), P(0.5, b, 0.25), P(1, m, 0.25), c[1], lit); } break;
    case 'kafes': q(0, v0, 1, 1, c[0]); for (let j = 0; j < 3; j++) { const a = mix(v0, 1, j / 3), b = mix(v0, 1, (j + 1) / 3), t = 0.09; g.quad(P(t, a, 0.5), P(0, a, 0.5), P(1 - t, b, 0.5), P(1, b, 0.5), c[(i + j) % 4 ? 1 : 2], lit); g.quad(P(1, a, 0.55), P(1 - t, a, 0.55), P(0, b, 0.55), P(t, b, 0.55), c[(i + j) % 5 ? 1 : 2], lit); } break;
    case 'cubuk': for (let j = 0; j < rows; j++) q(0, V(j), 1, V(j + 1), j === rows - 2 ? c[2] : j % 3 === 1 ? COL.glass : c[0], 0, j % 3 === 1 ? 0.4 : 0); for (let k = 0; k < 5; k++) for (let j = 0; j < rows; j += 2) { const u = (k + 0.5) / 5; q(u - 0.05, V(j), u + 0.05, V(j + 2), c[1], 0.55); } break;
    case 'bant': for (let j = 0; j < rows; j++) q(0, V(j), 1, V(j + 1), c[j % c.length], 0, c[j % c.length] === COL.glass ? 0.4 : 0); break;
    case 'piksel': for (let j = 0; j < rows; j++) for (let k = 0; k < 4; k++) q(k / 4, V(j), (k + 1) / 4, V(j + 1), c[rnd(i * 4 + k, j) < 0.4 ? 0 : rnd(i * 4 + k, j + 9) < 0.62 ? 1 : 2], 0.2 * rnd(k, i + j)); break;
    case 'dalga': { const w = (u) => { const t = ((i + u) / 72) * 6.283; return [0.36 + 0.13 * Math.sin(t * 2 + 0.6), 0.6 + 0.15 * Math.sin(t * 2 + 1.4)]; }, [a0, b0] = w(0), [a1, b1] = w(1), z = (l0, l1, h0, h1, col) => g.quad(P(1, l1), P(0, l0), P(0, h0), P(1, h1), col); z(v0, v0, a0, a1, c[1]); z(a0, a1, b0, b1, c[0]); z(b0, b1, Math.min(1, b0 + 0.07), Math.min(1, b1 + 0.07), c[2]); z(Math.min(1, b0 + 0.07), Math.min(1, b1 + 0.07), 1, 1, c[1]); break; }
    case 'yelken': { const s = i % 2 ? 1 : 0; for (let j = 0; j < rows; j++) { const a = V(j), b = V(j + 1), o = (u) => 1.5 * Math.sin(Math.PI * u); g.quad(P(0.5, a, o(0.5)), P(0, a), P(0, b), P(0.5, b, o(0.5)), c[s]); g.quad(P(1, a), P(0.5, a, o(0.5)), P(0.5, b, o(0.5)), P(1, b), c[j % 3 === 2 ? 2 : 1 - s]); } break; }
    case 'pilaster': q(0, v0, 1, 0.84, COL.glass, -0.4, 0.35); q(0, 0.84, 1, 1, c[0], 0.3); q(0, 0.44, 1, 0.5, c[1], 0.1); q(0, v0, 1, v0 + 0.1, c[1], 0.1); for (const u of [0, 0.5]) { q(u, v0, u + 0.2, 0.84, c[0], 0.35); g.quad(P(u + 0.2, v0, 0.35), P(u + 0.2, v0, -0.4), P(u + 0.2, 0.84, -0.4), P(u + 0.2, 0.84, 0.35), c[1]); g.quad(P(u, v0, -0.4), P(u, v0, 0.35), P(u, 0.84, 0.35), P(u, 0.84, -0.4), c[1]); } break;
    case 'cam': for (let j = 0; j < rows; j++) q(0, V(j), 1, V(j + 1), j % 2 ? c[1] : c[0], 0, j % 2 ? 0.45 : 0); q(0, v0, 0.07, 1, c[2], 0.3); break;
    default: for (let j = 0; j < rows; j++) { q(0.02, V(j) + 0.008, 0.98, V(j + 1) - 0.008, c[(i + j) % 7 === 0 ? 1 : 0]); q(0, V(j), 1, V(j + 1), c[2], -0.15); }
  }
}
export const paint = (S) => ({ ...S, cols: S.c.map((v) => C(v)) });
