// The badges of the game: 74 signs of our own, one factory sign for every vehicle, any of them can be fitted to any vehicle.
// They are drawn in code: a plate with a raised rim and a raised figure, coloured enamel between them.
import * as THREE from 'three';
import { COST, L } from './config.js';
import { PLACE } from './emblemData.js';
import { SIGN_NEW } from './arrivals.js';

const { sin, cos, PI, hypot, min, round } = Math, TAU = PI * 2;
const pt = (r, a) => `${(r * sin(a)).toFixed(1)} ${(-r * cos(a)).toFixed(1)}`, poly = (n, r, a0 = 0) => 'M' + Array.from({ length: n }, (_, i) => pt(r, a0 + (i / n) * TAU)).join('L') + 'Z', ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const each = (n, f, a0 = 0) => Array.from({ length: n }, (_, i) => f(a0 + (i / n) * TAU, i)).join('');
const gear = (n, r0, r1) => 'M' + Array.from({ length: n * 4 }, (_, i) => pt(i % 4 === 1 || i % 4 === 2 ? r1 : r0, ((i - 1.5 + (i % 4 === 1 ? 0.18 : i % 4 === 2 ? -0.18 : 0)) / (n * 4)) * TAU)).join('L') + 'Z';
const spiral = (n, r0, r1) => { let s = ''; for (let i = 0; i <= n * 24; i++) { const t = i / (n * 24); s += (i ? 'L' : 'M') + pt(r0 + (r1 - r0) * t, t * n * TAU); } return s; };
// Each sign: name, plate, enamel colour, then the figure. 'f' fills a path, 's' draws a line of the given width, 'x' cuts out, 'c' fills with the second colour.
export const LOGOS = {
  lodos: ['Lodos', 'round', '#0b4f8a', ['s', 'M-31 -9H7a9.5 9.5 0 1 0 -9.500 -9.500', 6], ['s', 'M-34 3H22a10 10 0 1 1 -10 10', 6], ['s', 'M-27 15H-4a7.500 7.500 0 1 1 -7.500 7.500', 6]],
  girdap: ['Girdap', 'round', '#17191d', ['s', spiral(2.6, 3, 31), 6.5], ['f', ring(0, 0, 5)]],
  kopru: ['Köprü', 'oval', '#123a5c', ['f', 'M-23 -26H-17V26H-23ZM17 -26H23V26H17Z'], ['s', 'M-44 4Q-30 -2 -20 -23Q0 26 20 -23Q30 -2 44 4', 3.4], ['s', 'M-45 13H45', 5], ['s', 'M-10 0V12M0 3V12M10 0V12M-31 -3V12M31 -3V12', 2.2]],
  alev: ['Alev', 'shield', '#9c1420', ['f', 'M3 -36C8 -20 24 -14 23 7C22 24 11 33 0 33C-13 33 -23 23 -22 8C-21 -3 -13 -8 -11 -19C-5 -15 -3 -10 -3 -5C3 -13 5 -24 3 -36Z'], ['x', 'M2 -2C5 7 12 10 11 19C10 26 5 29 0 29C-6 29 -11 25 -11 18C-11 12 -7 10 -5 5C-2 8 -1 10 -1 13C2 9 3 4 2 -2Z']],
  safir: ['Safir', 'hex', '#1a2f6b', ['f', 'M-19 -24H19L34 -7L0 32L-34 -7Z'], ['g', 'M-34 -7H34M-19 -24L-11 -7L0 32L11 -7L19 -24M-11 -7L0 -24L11 -7', 2.6]],
  vasak: ['Vaşak', 'round', '#5b1f0c', ['f', 'M-27 -36L-13 -17Q0 -22 13 -17L27 -36L29 -4L36 5L24 10Q17 25 0 33Q-17 25 -24 10L-36 5L-29 -4Z'], ['x', 'M-19 -3L-6 4L-15 7ZM19 -3L6 4L15 7ZM-5 15H5L0 22Z']],
  kasirga: ['Kasırga', 'round', '#0d5e62', ['s', 'M-30 -24H30M-24 -13H27M-15 -2H22M-7 9H17M0 20H12', 6.5], ['f', 'M2 27H11L5 36Z']],
  yuzgec: ['Yüzgeç', 'oval', '#1b2a7a', ['f', 'M-21 9C-14 -12 2 -27 22 -31C13 -16 14 -3 21 9Z'], ['s', 'M-40 17Q-30 9 -20 17T0 17T20 17T40 17', 5], ['s', 'M-24 27Q-16 20 -8 27T8 27T24 27', 4]],
  dalga: ['Dalga', 'round', '#0f6aa8', ['f', 'M-34 20C-32 -14 -8 -31 13 -25C27 -21 32 -8 25 1C21 6 12 5 11 -2C10 -6 14 -9 17 -7C15 -16 -1 -15 -6 -2C-10 9 0 19 34 19C27 28 14 32 0 32C-15 32 -27 28 -34 20Z']],
  yakamoz: ['Yakamoz', 'round', '#23272d', ['f', 'M-22 0A22 22 0 0 1 22 0Z'], ['s', 'M-31 9H31M-22 18H20M-12 27H12', 5]],
  zirve: ['Zirve', 'round', '#23303a', ['f', 'M-37 24L-10 -26L4 -1L12 -13L37 24Z'], ['x', 'M-10 -26L-19 -9L-13 -12L-9 -6L-5 -12L-1 -10ZM12 -13L6 -4L11 -6L15 -2L18 -4Z']],
  gunes: ['Güneş', 'oval', '#7a4a12', ['f', 'M-19 14A19 19 0 0 1 19 14Z'], ['f', [-78, -52, -26, 0, 26, 52, 78].map((d) => { const a = (d * PI) / 180, q = (r, b) => { const [x, y] = pt(r, a + b).split(' '); return `${x} ${(+y + 14).toFixed(1)}`; }; return `M${q(23, -0.13)}L${q(39, 0)}L${q(23, 0.13)}Z`; }).join('')], ['s', 'M-40 21H40', 4.5]],
  yorunge: ['Yörünge', 'round', '#1c1f33', ['f', ring(0, 0, 17)], ['g', 'M-33 13C-22 13 26 -5 33 -14', 8], ['s', 'M-14 -9C-31 -1 -38 8 -34 13C-28 19 6 9 22 -2C36 -11 39 -19 32 -21C28 -22 21 -20 13 -17', 4.6]],
  volkan: ['Volkan', 'shield', '#4a0f12', ['f', 'M-10 -5L-34 27H34L10 -5L5 0L0 -5L-5 0Z'], ['s', 'M0 -11V-31M-9 -13L-18 -28M9 -13L18 -28', 5.4], ['x', 'M-3 6L3 4L6 14L2 27L-6 27L-1 15Z']],
  meteor: ['Meteor', 'round', '#8a6a08', ['f', ring(-12, 13, 14)], ['f', 'M-23 1L25 -34L2 0ZM-1 4L36 -20L4 13Z'], ['f', 'M2 18L33 1L-2 26Z'], ['x', ring(-16, 9, 3.4) + ring(-8, 17, 2.6)]],
  kumsaati: ['Kum Saati', 'shield', '#6a1a1a', ['f', 'M-22 -31H22V-25H18C18 -11 6 -7 6 0C6 7 18 11 18 25H22V31H-22V25H-18C-18 11 -6 7 -6 0C-6 -7 -18 -11 -18 -25H-22Z'], ['x', 'M-12 -25H12C12 -21 11 -18 9 -15H-9C-11 -18 -12 -21 -12 -25ZM0 6C2 13 12 16 13 24H-13C-12 16 -2 13 0 6Z']],
  boran: ['Boran', 'oval', '#2a3038', ['f', 'M-22 7A13 13 0 0 1 -21 -18A17 17 0 0 1 11 -24A14 14 0 0 1 24 7Z'], ['s', 'M-16 14L-22 27M0 14L-6 27M16 14L10 27', 5.4]],
  tilki: ['Tilki', 'shield', '#8c3209', ['f', 'M-32 -30L-14 -15H14L32 -30L31 0L0 33L-31 0Z'], ['x', 'M-31 1L-9 6L-4 24L0 27L4 24L9 6L31 1L0 33ZM-17 -5L-6 0L-14 2ZM17 -5L6 0L14 2Z']],
  marti: ['Martı', 'hex', '#2b2f35', ['f', 'M-46 -10C-31 -23 -14 -19 -5 -3L2 -5L9 -4C17 -20 33 -24 47 -13C32 -13 21 -5 13 7C8 15 1 17 -8 14L-19 18L-13 9C-21 -4 -32 -11 -46 -10Z']],
  ayaz: ['Ayaz', 'round', '#1d5f8f', ['s', each(6, (a) => `M0 0L${pt(33, a)}M${pt(19, a)}L${pt(29, a + 0.36)}M${pt(19, a)}L${pt(29, a - 0.36)}`), 4.6]],
  disli: ['Dişli', 'round', '#7d1118', ['f', gear(9, 24, 33)], ['x', ring(0, 0, 14)], ['f', 'M-4 -15H4V15H-4Z'], ['f', 'M-15 -4H15V4H-15Z']],
  pusula: ['Pusula', 'round', '#14432f', ['s', ring(0, 0, 29), 3.6], ['f', 'M17 -23L6 6L-6 -6Z'], ['s', 'M-17 23L-6 -6L6 6Z', 3], ['s', 'M0 -35V-27M0 35V27M-35 0H-27M35 0H27', 4]],
  yildirim: ['Yıldırım', 'hex', '#15326e', ['f', 'M9 -36L-20 5H-3L-10 36L21 -8H3Z']],
  balina: ['Balina', 'oval', '#0d3b52', ['f', 'M-44 9C-44 -11 -25 -19 -7 -16C10 -13 19 -2 31 -6C30 -13 26 -18 19 -20C29 -23 36 -19 39 -13C42 -19 47 -22 54 -20C52 -14 48 -10 43 -7C41 10 24 25 0 26C-26 27 -44 21 -44 9Z'], ['s', 'M-20 -22C-20 -30 -24 -34 -31 -34M-20 -22C-20 -30 -16 -34 -9 -34', 4], ['x', ring(-29, 2, 3) + 'M-41 13C-30 18 -20 17 -12 11L-10 13.500C-19 20.500 -31 21 -42 16.500Z']],
  tuy: ['Tüy', 'round', '#1f2226', ['f', 'M24 -34C30 -10 18 15 -11 22L-17 33L-22 31C-15 9 -1 -13 13 -21C-4 -15 -17 2 -22 16C-26 -9 -5 -33 24 -34Z'], ['g', 'M4 -16L-10 -14M10 -4L-4 -2', 2.4]],
  kedi: ['Kedi', 'round', '#0f3d2a', ['f', 'M-10 -34L-4 -26H6L12 -34C15 -24 14 -16 9 -11C20 -3 22 15 18 25C28 25 30 13 25 5L31 1C40 15 34 33 17 33H-14C-15 20 -12 5 -7 -10C-12 -15 -13 -24 -10 -34Z'], ['x', ring(-3.5, -20, 2.2) + ring(6, -20, 2.2)]],
  atom: ['Atom', 'round', '#8b1219', ['s', [0, 1, 2].map((i) => { const a = (i * PI) / 3, c = cos(a), s = sin(a); let d = ''; for (let k = 0; k <= 36; k++) { const t = (k / 36) * TAU, x = 34 * cos(t), y = 12 * sin(t); d += `${k ? 'L' : 'M'}${(x * c - y * s).toFixed(1)} ${(x * s + y * c).toFixed(1)}`; } return d; }).join(''), 3.8], ['f', ring(0, 0, 6.5)]],
  lale: ['Lale', 'shield', '#7b0f22', ['f', 'M0 -35C6 -26 10 -21 19 -27C25 -10 19 9 3 11V32H-3V11C-19 9 -25 -10 -19 -27C-10 -21 -6 -26 0 -35Z'], ['f', 'M-4 30C-8 17 -18 13 -28 14C-25 25 -15 31 -4 30ZM4 30C8 17 18 13 28 14C25 25 15 31 4 30Z'], ['x', 'M0 -22C4 -14 5 -4 0 4C-5 -4 -4 -14 0 -22Z']],
  balon: ['Balon', 'round', '#0e6c8c', ['f', 'M0 -36C16 -36 26 -25 26 -12C26 1 14 9 8 19H-8C-14 9 -26 1 -26 -12C-26 -25 -16 -36 0 -36Z'], ['g', 'M-9 18C-17 -2 -14 -27 0 -36C14 -27 17 -2 9 18M0 -36V18', 2.8], ['f', 'M-7 24H7V34H-7Z']],
  kelebek: ['Kelebek', 'oval', '#8a1020', ['f', 'M-3 -4C-10 -25 -29 -33 -41 -27C-42 -11 -30 1 -15 3C-26 7 -29 17 -24 27C-13 30 -5 19 -3 8ZM3 -4C10 -25 29 -33 41 -27C42 -11 30 1 15 3C26 7 29 17 24 27C13 30 5 19 3 8Z'], ['f', 'M-1.500 -16H1.500V25H-1.500Z'], ['x', ring(-26, -15, 4.6) + ring(26, -15, 4.6)]],
  kaplumbaga: ['Kaplumbağa', 'round', '#0b5a52', ['f', 'M0 -36C6 -36 7 -29 6 -25C14 -23 20 -18 23 -12L31 -17L34 -10L26 -4C27 4 26 10 24 15L30 23L24 28L18 23C9 31 -9 31 -18 23L-24 28L-30 23L-24 15C-26 10 -27 4 -26 -4L-34 -10L-31 -17L-23 -12C-20 -18 -14 -23 -6 -25C-7 -29 -6 -36 0 -36Z'], ['g', poly(6, 11) + 'M0 -11V-24M9.500 -5.500L21 -12M9.500 5.500L20 12M0 11V26M-9.500 5.500L-20 12M-9.500 -5.500L-21 -12', 3]],
  petek: ['Petek', 'hex', '#5a3c05', ['f', poly(6, 11.5) + each(6, (a) => { const [x, y] = pt(23.5, a).split(' ').map(Number); return 'M' + Array.from({ length: 6 }, (_, i) => { const [u, v] = pt(11.5, (i / 6) * TAU).split(' ').map(Number); return `${(x + u).toFixed(1)} ${(y + v).toFixed(1)}`; }).join('L') + 'Z'; }, PI / 6)]],
  ag: ['Örümcek Ağı', 'hex', '#22262b', ['s', each(6, (a) => `M0 0L${pt(36, a)}`) + poly(6, 12) + poly(6, 22) + poly(6, 32), 3]],
  baykus: ['Baykuş', 'round', '#7a3e08', ['f', 'M-31 -31C-17 -24 -8 -23 0 -16C8 -23 17 -24 31 -31C36 -9 30 20 0 34C-30 20 -36 -9 -31 -31Z'], ['x', ring(-13, -5, 9.5) + ring(13, -5, 9.5)], ['f', ring(-13, -5, 4.5) + ring(13, -5, 4.5)], ['x', 'M-4 6H4L0 15Z']],
  kristal: ['Kristal', 'shield', '#14294a', ['f', 'M0 -36L10 -22V25L0 32L-10 25V-22ZM-15 -14L-13 23L-21 27L-29 14L-24 -8ZM15 -14L13 23L21 27L29 14L24 -8Z'], ['g', 'M-10 -22L0 -13L10 -22M0 -13V32', 2.6]],
  ari: ['Arı', 'hex', '#14161a', ['f', 'M0 -12C9 -12 13 -3 13 8C13 21 6 31 0 36C-6 31 -13 21 -13 8C-13 -3 -9 -12 0 -12Z'], ['f', ring(0, -20, 8)], ['f', 'M-7 -9C-19 -25 -33 -22 -35 -12C-35 -2 -23 3 -14 1ZM7 -9C19 -25 33 -22 35 -12C35 -2 23 3 14 1Z'], ['s', 'M-4 -26L-9 -35M4 -26L9 -35', 3], ['g', 'M-14 6H14M-12 17H12', 4.4]],
  fener: ['Fener', 'round', '#7a1b14', ['f', 'M-7 -14H7L12 33H-12ZM-9 -20H9V-15H-9ZM-6 -31H6V-22H-6ZM0 -38L8 -31H-8Z'], ['f', 'M-12 -29L-37 -37V-15L-12 -23ZM12 -29L37 -37V-15L12 -23Z'], ['g', 'M-9 1H9M-11 16H11', 5]],
  capa: ['Çapa', 'round', '#8e1a16', ['f', 'M-3.500 -18H3.500V30H-3.500ZM-14 -13H14V-6H-14Z'], ['s', ring(0, -26, 6.5), 4.6], ['s', 'M-28 8C-26 24 -13 31 0 31C13 31 26 24 28 8', 6], ['f', 'M-35 13L-28 -1L-20 13ZM35 13L28 -1L20 13Z']],
  yaprak: ['Yaprak', 'round', '#1d5a22', ['f', 'M29 -31C34 -2 20 25 -9 24C-13 27 -17 31 -20 36L-27 32C-24 26 -20 21 -17 17C-28 -8 -3 -30 29 -31Z'], ['g', 'M-21 25C-9 7 5 -8 21 -21M-4 8L-6 -8M-4 8L12 9M8 -7L7 -20M8 -7L21 -6', 2.6]],
  labirent: ['Labirent', 'square', '#0e3c86', ['s', 'M-29 29V-29H29V29H-17V-17H17V17H-5V-5H5', 6]],
  mercan: ['Mercan', 'round', '#8d0f1e', ['s', 'M0 34V-31M0 18C-17 16 -23 5 -23 -10M-22 3L-34 -3M0 6C15 4 22 -6 22 -20M21 -7L33 -12M0 -9C-7 -11 -11 -17 -11 -27M0 -14C6 -16 9 -21 10 -30', 6]],
  peri: ['Peri Bacası', 'shield', '#6d3b16', ['f', 'M-6 -16L-10 31H10L6 -16ZM0 -37L13 -17H-13ZM-24 1L-28 31H-15L-18 1ZM-21 -16L-11 1H-31ZM24 1L28 31H15L18 1ZM21 -16L11 1H31Z']],
  degirmen: ['Değirmen', 'round', '#214c7c', ['f', 'M-8 -2H8L13 35H-13Z'], ['f', each(4, (a) => { const p = (x, y) => `${(x * cos(a) - y * sin(a)).toFixed(1)} ${(x * sin(a) + y * cos(a) - 6).toFixed(1)}`; return `M${p(1, -5)}L${p(1, -32)}L${p(11, -32)}L${p(11, -9)}Z`; }, PI / 4)], ['f', ring(0, -6, 5)]],
  piston: ['Piston', 'square', '#1a5a1e', ['f', 'M-20 -33H20V-7H-20Z'], ['g', 'M-22 -25H22M-22 -17H22', 3], ['f', 'M-6 -7H6L8 14H-8Z'], ['f', ring(0, 22, 13)], ['x', ring(0, 22, 6)]],
  ors: ['Örs', 'shield', '#1c1d20', ['f', 'M-37 -15H-18V-20H30V-8C18 -7 11 -1 11 8C11 14 15 18 20 20V29H-20V20C-13 18 -9 13 -10 6C-11 -1 -17 -5 -25 -6C-31 -7 -35 -10 -37 -15Z']],
  kule: ['Kule', 'shield', '#191b1e', ['f', 'M0 -39L14 -15H-14ZM-15 -12H15V-3H-15ZM-12 0H12L14 33H-14Z'], ['x', 'M-4 33V22A4 4 0 0 1 4 22V33ZM-7 6H-3V13H-7ZM3 6H7V13H3Z']],
  nazar: ['Nazar', 'drop', '#0a3fb0', ['c', ring(0, 4, 24), '#f4f6f8'], ['c', ring(0, 4, 15), '#58b7e8'], ['c', ring(0, 4, 7), '#0a0d14']],
  ayi: ['Ayı', 'round', '#4a2a12', ['f', ring(-20, -21, 10) + ring(20, -21, 10)], ['f', 'M0 -27C19 -27 29 -14 29 3C29 21 16 32 0 32C-16 32 -29 21 -29 3C-29 -14 -19 -27 0 -27Z'], ['x', ring(-11, -5, 3.4) + ring(11, -5, 3.4) + 'M-8 7H8L0 16Z']],
  denizyildizi: ['Deniz Yıldızı', 'round', '#b0481a', ['s', each(5, (a) => `M0 0L${pt(27, a)}`), 13], ['g', each(5, (a) => ring(+pt(13, a).split(' ')[0], +pt(13, a).split(' ')[1], 1.2) + ring(+pt(23, a).split(' ')[0], +pt(23, a).split(' ')[1], 0.9)), 1.6]],
  yelken: ['Yelken', 'round', '#134a7d', ['f', 'M-2 -36V14H-28C-16 4 -5 -14 -2 -36ZM3 -26C14 -15 21 0 23 14H3Z'], ['f', 'M-32 19H32C27 28 20 31 12 31H-13C-22 31 -28 27 -32 19Z']],
  anahtar: ['Anahtar', 'shield', '#3b1d52', ['f', ring(0, -19, 15)], ['x', ring(0, -19, 7)], ['f', 'M-4 -6H4V34H-4ZM4 14H15V20H4ZM4 25H12V31H4Z']],
  kusak: ['Gökkuşağı', 'round', '#1b1d22', ['s', 'M-31 17A31 31 0 0 1 31 17', 5.4], ['s', 'M-20.500 17A20.500 20.500 0 0 1 20.500 17', 5.4], ['s', 'M-10 17A10 10 0 0 1 10 17', 5.4]],
  zeytin: ['Zeytin Dalı', 'oval', '#3c4a14', ['s', 'M-37 20C-15 19 14 9 36 -20', 3.6], ['f', [[-24, 8, -0.5], [-18, 27, 0.7], [-6, 1, -0.6], [2, 21, 0.6], [12, -9, -0.7], [21, 7, 0.4], [28, -21, -0.8]].map(([x, y, a]) => { const c = cos(a), s = sin(a), p = (u, v) => `${(x + u * c - v * s).toFixed(1)} ${(y + u * s + v * c).toFixed(1)}`; return `M${p(-10, 0)}Q${p(0, -8)} ${p(10, 0)}Q${p(0, 8)} ${p(-10, 0)}Z`; }).join('')]],
  cay: ['Çay Bardağı', 'round', '#7a1d12', ['f', 'M-17 -32H17C17 -20 9 -16 9 -5C9 6 16 8 16 17C16 24 9 26 0 26C-9 26 -16 24 -16 17C-16 8 -9 6 -9 -5C-9 -16 -17 -20 -17 -32Z'], ['x', 'M-13 -27H13C12 -23 10.500 -20.500 9 -18H-9C-10.500 -20.500 -12 -23 -13 -27Z'], ['s', 'M-24 31H24', 4.6]],
  simit: ['Simit', 'round', '#7a4308', ['s', ring(0, 0, 22), 13], ['g', each(11, (a) => `M${pt(18.500, a)}L${pt(25, a + 0.16)}`), 2.8]],
  kirlangic: ['Kırlangıç', 'round', '#123f7a', ['f', 'M-38 -22C-20 -22 -8 -14 0 -3C4 -14 14 -26 34 -31C27 -20 20 -8 13 2C20 5 27 6 33 3C29 12 19 16 9 14C4 19 -3 26 -12 34C-9 26 -8 20 -9 15L-25 20L-13 8C-15 -6 -24 -16 -38 -22Z']],
  kugu: ['Kuğu', 'oval', '#16566b', ['f', 'M-34 8C-30 0 -20 -5 -8 -4C4 -4 10 0 13 -8C15 -15 6 -18 6 -25C6 -32 13 -35 20 -32C25 -30 27 -27 34 -24C28 -21 23 -22 19 -24C14 -26 12 -23 16 -18C23 -11 24 5 15 13C8 20 -4 21 -14 20C-26 19 -36 16 -34 8Z'], ['s', 'M-38 28Q-29 22 -20 28T-2 28T16 28T34 28', 3.6]],
  salyangoz: ['Salyangoz', 'round', '#3e5a18', ['f', 'M-37 27C-20 21 4 23 16 19C24 16 23 6 26 -2C28 -9 38 -8 38 0C38 14 32 28 16 28Z'], ['s', 'M-7 1a4 4 0 0 1 4 4a9 9 0 0 1 -9 7a13 13 0 0 1 -12 -13a18 18 0 0 1 18 -18a23 23 0 0 1 21 20', 6], ['s', 'M29 -6L25 -18M35 -6L37 -18', 3]],
  roket: ['Roket', 'shield', '#5a1020', ['f', 'M0 -38C12 -28 15 -12 12 8H-12C-15 -12 -12 -28 0 -38ZM-14 -2L-25 14V24L-12 14ZM14 -2L25 14V24L12 14ZM-8 12H8L0 33Z'], ['x', ring(0, -13, 5.5)]],
  kaktus: ['Kaktüs', 'shield', '#1f5a34', ['s', 'M0 30V-28M-19 -13V-3a8 8 0 0 0 8 8H0M19 -21V-9a8 8 0 0 1 -8 8H0', 9.5], ['f', 'M-19 27H19V34H-19Z']],
  mantar: ['Mantar', 'round', '#9c1c14', ['f', 'M-34 4C-34 -18 -18 -32 0 -32C18 -32 34 -18 34 4C34 8 20 9 0 9C-20 9 -34 8 -34 4Z'], ['f', 'M-10 12H10C9 20 11 27 14 33H-14C-11 27 -9 20 -10 12Z'], ['x', ring(-15, -8, 6) + ring(4, -19, 6) + ring(17, -4, 5)]],
  ucurtma: ['Uçurtma', 'square', '#0f6a7a', ['f', 'M8 -33L29 -9L5 20L-13 -12Z'], ['g', 'M8 -33L5 20M-13 -12L29 -9', 2.8], ['s', 'M5 20C-3 30 -13 19 -21 27C-24 30 -27 30 -30 27', 3.6]],
  zar: ['Zar', 'round', '#14161a', ['f', 'M-19 -25H19Q25 -25 25 -19V19Q25 25 19 25H-19Q-25 25 -25 19V-19Q-25 -25 -19 -25Z'], ['x', ring(-12.5, -12.5, 5) + ring(12.5, -12.5, 5) + ring(0, 0, 5) + ring(-12.5, 12.5, 5) + ring(12.5, 12.5, 5)]],
  cam: ['Çam', 'hex', '#123f2c', ['f', 'M0 -36L15 -15H8L22 5H12L27 24H5V34H-5V24H-27L-12 5H-22L-8 -15H-15Z']],
  testi: ['Testi', 'round', '#8a4a1c', ['f', 'M-9 -34H11V-28H7C7 -20 22 -12 22 6C22 21 13 28 10 34H-10C-13 28 -22 21 -22 6C-22 -12 -5 -20 -5 -28H-9Z'], ['s', 'M7 -26C24 -28 31 -12 20 -1', 4.6], ['g', 'M-20 0H20M-20 9H20', 2.8]],
  semsiye: ['Şemsiye', 'round', '#5a1f6a', ['f', 'M0 -31C20 -31 33 -17 34 1C29 -5 22 -5 17 1C12 -5 5 -5 0 1C-5 -5 -12 -5 -17 1C-22 -5 -29 -5 -34 1C-33 -17 -20 -31 0 -31ZM-2 -37H2V-30H-2Z'], ['s', 'M0 0V24A6 6 0 0 1 -12 24', 4.6]],
  fincan: ['Kahve Fincanı', 'round', '#5a2f16', ['f', 'M-23 -8H13C13 12 5 21 -5 21C-15 21 -23 12 -23 -8Z'], ['s', 'M13 -3H18a6.500 6.500 0 0 1 0 13H9', 4.4], ['s', 'M-29 27H19', 4.6], ['s', 'M-13 -14C-18 -20 -8 -23 -13 -30M3 -14C-2 -20 8 -23 3 -30', 3.4]],
  nal: ['Nal', 'shield', '#1b2433', ['s', 'M-15 21C-29 5 -26 -25 0 -25C26 -25 29 5 15 21', 10], ['s', 'M-21 22H-9M9 22H21', 5.6], ['x', ring(-20.5, -3, 2) + ring(20.5, -3, 2) + ring(-14, -18, 2) + ring(14, -18, 2) + ring(-18, 10, 2) + ring(18, 10, 2)]],
  yay: ['Yay', 'round', '#8a1622', ['s', 'M-7 -31C25 -21 25 21 -7 31', 5.4], ['s', 'M-7 -31L-15 0L-7 31', 2.4], ['s', 'M-27 0H24', 4], ['f', 'M35 0L21 -8.500V8.500Z'], ['s', 'M-25 0L-32 -7M-25 0L-32 7M-18 0L-25 -7M-18 0L-25 7', 2.8]],
  yelpaze: ['Yelpaze', 'oval', '#3b1030', ['s', 'M-29 0A34 34 0 0 1 29 0', 6.4], ['s', 'M-16.500 8A19.500 19.500 0 0 1 16.500 8', 3], ['s', 'M0 20L-29 0M0 20L-20 -10M0 20L-10 -14M0 20V-15M0 20L10 -14M0 20L20 -10M0 20L29 0', 2.5], ['f', ring(0, 20, 4)]],
  semaver: ['Semaver', 'round', '#14424a', ['f', 'M-13 -12H13C18 3 13 13 8 17H-8C-13 13 -18 3 -13 -12Z'], ['f', 'M-8 -21H8L10.500 -15.500H-10.500Z'], ['f', ring(0, -27, 3.8)], ['s', 'M-12 26H12M0 17V26', 5], ['s', 'M-15 -7H-24V3M15 -7H24V3', 3.8], ['x', ring(0, 2, 4.2)]],
  kurbaga: ['Kurbağa', 'oval', '#1f5a2a', ['f', 'M-25 7C-27 -9 -15 -11 0 -11C15 -11 27 -9 25 7C22 21 -22 21 -25 7Z' + ring(-13.5, -12, 8.5) + ring(13.5, -12, 8.5)], ['x', ring(-13.5, -12, 3.6) + ring(13.5, -12, 3.6) + 'M-17 8C-8 14.500 8 14.500 17 8L17.500 10.500C8 18 -8 18 -17.500 10.500Z']],
  gezegen: ['Gezegen', 'round', '#123a5c', ['f', ring(0, 0, 15)], ['f', 'M-33 9C-31 15 -6 12 14 2C30 -6 36 -15 32 -17C28 -18 22 -15 17 -11L19 -8C23 -11 26 -12 27 -11C27 -9 20 -3 9 2C-6 9 -24 12 -27 8C-28 6 -24 1 -18 -3L-19 -7C-29 -1 -35 5 -33 9Z']],
  firildak: ['Fırıldak', 'round', '#8a1c3a', ['f', each(4, (a) => `M0 0L${pt(33, a)}L${pt(27, a + 0.95)}Z`)], ['f', ring(0, 0, 5)]],
};
// The sign every vehicle leaves the factory with.
export const OWN = { golf: 'lodos', golfb: 'girdap', passat: 'kopru', m3: 'alev', m340: 'safir', m4: 'vasak', m5: 'kasirga', e60: 'yuzgec', e46: 'dalga', cls: 'yakamoz', g63: 'zirve', gls: 'gunes', s: 'yorunge', cayenne: 'volkan', spyder: 'meteor', p930: 'kumsaati', rs6: 'boran', rs7: 'tilki', c7: 'marti', ae86: 'ayaz', pgt: 'disli', astra: 'pusula', r34: 'yildirim', p570: 'balina', sl3: 'tuy', mini: 'kedi', nsx: 'atom', giulia: 'lale', f500: 'balon', mx5: 'kelebek', beetle: 'kaplumbaga', civic: 'petek', ken: 'ag', z280: 'baykus', mt07: 'kristal', duke: 'ari', vino: 'fener', bravo: 'capa', cub: 'yaprak', r3: 'labirent', v4: 'mercan', ds200: 'peri', dt125: 'degirmen', kx300: 'piston', rod: 'ors', glide: 'kule', hyper: 'nazar', ...SIGN_NEW };
export const LOGO_FIN = { chrome: ['Krom', 'Chrome', '#dfe4e8', 1, 0.16], gold: ['Altın', 'Gold', '#dcae4c', 1, 0.2], black: ['Siyah', 'Black', '#16181b', 0.6, 0.3], copper: ['Bakır', 'Copper', '#cc7a4e', 1, 0.24], white: ['Beyaz', 'White', '#f1f2f0', 0, 0.35], red: ['Kırmızı', 'Red', '#c2151f', 0.25, 0.25] };
export const LOGO_COL = ['', '#0f1113', '#f0f0ee', '#a11c25', '#0f3f9a', '#0e5c3a', '#8a5a0a', '#5a1f7a', '#c1440e', '#3d444c'];
// What a look asks for: which sign, metal and enamel. null: a plain cover.
export function wish(id, look = {}) { const k = look.logo === 'none' ? null : LOGOS[look.logo] ? look.logo : OWN[id] || 'lodos'; return { k, fin: LOGO_FIN[look.logoFin] ? look.logoFin : 'chrome', col: /^#[0-9a-f]{6}$/i.test(look.logoCol || '') ? look.logoCol : k ? LOGOS[k][2] : '#17191c' }; }

/* ---------- plates ---------- */
const arc = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU));
const soft = (P, k = 0.16) => { const o = [], n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n]; for (let j = 0; j <= 4; j++) { const t = j / 4, p = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k], q = [b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k]; o.push([(1 - t) * (1 - t) * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) * (1 - t) * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } } return o; };
const curve = (seg) => { const o = []; for (const [a, b, c, d] of seg) for (let i = 0; i < 12; i++) { const t = i / 12, u = 1 - t; o.push([0, 1].map((j) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j])); } return o; };
// Outlines in units of half a plate, y up, against the clock.
export const PLATES = {
  round: arc(48, (a) => [cos(a), sin(a)]), oval: arc(56, (a) => [1.16 * cos(a), 0.8 * sin(a)]), hex: soft(arc(6, (a) => [1.04 * cos(a + PI / 6), 1.04 * sin(a + PI / 6)]), 0.14), square: soft([[0.92, 0.92], [-0.92, 0.92], [-0.92, -0.92], [0.92, -0.92]], 0.2),
  shield: curve([[[0.92, 0.86], [0.5, 1.02], [-0.5, 1.02], [-0.92, 0.86]], [[-0.92, 0.86], [-0.98, 0.1], [-0.72, -0.66], [0, -1.06]], [[0, -1.06], [0.72, -0.66], [0.98, 0.1], [0.92, 0.86]]]), drop: curve([[[0, 1.1], [-0.42, 0.72], [-0.9, 0.42], [-0.9, -0.16]], [[-0.9, -0.16], [-0.9, -0.66], [-0.5, -1], [0, -1]], [[0, -1], [0.5, -1], [0.9, -0.66], [0.9, -0.16]], [[0.9, -0.16], [0.9, 0.42], [0.42, 0.72], [0, 1.1]]]),
};
// How much of the plate the figure may use: scale and shift upwards.
const FIT = { round: [0.0196, 0], oval: [0.0176, 0], hex: [0.0196, 0], square: [0.0205, 0], shield: [0.0186, 0.07], drop: [0.0224, -0.02] };
const outline = (x, P, k = 1) => { x.beginPath(); P.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * k, -v * k)); x.closePath(); };
// One face in the square from -1.2 to 1.2. layer: 'col' colours, 'mr' roughness and metal, 'h' height.
function face(x, k, plate, fin, col, layer) {
  const P = PLATES[plate], F = LOGO_FIN[fin], metal = layer === 'col' ? F[2] : layer === 'mr' ? `rgb(0,${round(F[4] * 255)},${round(F[3] * 255)})` : '#fff', base = layer === 'col' ? col : layer === 'mr' ? 'rgb(0,60,40)' : '#6a6a6a'; x.lineJoin = x.lineCap = 'round';
  outline(x, P, 1.12); x.fillStyle = metal; x.fill(); outline(x, P, 0.88); x.fillStyle = base; x.fill(); if (layer === 'col') { const g = x.createRadialGradient(-0.25, -0.45, 0.05, 0, 0, 1.25); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = g; x.fill(); }
  if (!k) return; x.save(); outline(x, P, 0.86); x.clip(); const [s, up] = FIT[plate], q = plate === 'round' && LOGOS[k][1] !== 'round' ? 0.9 : 1; x.translate(0, -up); x.scale(s * q, s * q);
  for (const [op, d, w] of LOGOS[k].slice(3)) { const p = new Path2D(d); if (op === 'f') { x.fillStyle = metal; x.fill(p); } else if (op === 's') { x.strokeStyle = metal; x.lineWidth = w; x.stroke(p); } else if (op === 'x') { x.fillStyle = base; x.fill(p); } else if (op === 'g') { x.strokeStyle = base; x.lineWidth = w; x.stroke(p); } else { x.fillStyle = layer === 'col' ? w : layer === 'mr' ? 'rgb(0,56,20)' : '#b4b4b4'; x.fill(p); } } x.restore();
}
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
// A flat picture of a sign, for the workshop and for lists.
export function drawLogo(x, size, k, fin = 'chrome', col = LOGOS[k]?.[2] || '#17191c') { const plate = k ? LOGOS[k][1] : 'round', P = PLATES[plate], F = LOGO_FIN[fin]; x.save(); x.translate(size / 2, size / 2); x.scale(size / 2.4, size / 2.4); outline(x, P, 1); x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = size * 0.05; x.shadowOffsetY = size * 0.02; x.fillStyle = F[2]; x.fill(); x.restore(); x.save(); outline(x, P, 1); x.clip(); face(x, k, plate, fin, col, 'col'); const g = x.createLinearGradient(-0.8, -1, 0.7, 1); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(0.32, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(255,255,255,.12)'); x.fillStyle = g; x.fillRect(-1.2, -1.2, 2.4, 2.4); x.restore(); x.restore(); }

/* ---------- skins, shared by every car that shows the same sign ---------- */
const SKIN = new Map();
function skin(k, fin, col) {
  const key = `${k}|${fin}|${col}`; let s = SKIN.get(key); if (s) { s.n++; return s; } const N = 256, plate = k ? LOGOS[k][1] : 'round', T = {};
  // Left half: the plate in its own shape. Right half: the round cap for wheels and steering wheel.
  for (const l of ['col', 'mr', 'h']) { const [c, x] = paper(N * 2, N); x.fillStyle = l === 'col' ? '#0b0c0d' : l === 'mr' ? 'rgb(0,150,0)' : '#333'; x.fillRect(0, 0, N * 2, N); for (const [i, p] of [[0, plate], [1, 'round']]) { x.save(); x.beginPath(); x.rect(i * N, 0, N, N); x.clip(); x.translate(N * (i + 0.5), N / 2); x.scale(N / 2.4, N / 2.4); face(x, k, p, fin, col, l); x.restore(); } T[l] = [c, x]; }
  // The height picture becomes slopes, so that rim and figure catch the light.
  { const [c, x] = T.h; const [b, y] = paper(N * 2, N); y.filter = 'blur(1.6px)'; y.drawImage(c, 0, 0); const I = y.getImageData(0, 0, N * 2, N), d = I.data, W = N * 2, h = new Float32Array(W * N); for (let i = 0; i < h.length; i++) h[i] = d[i * 4]; for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) { const o = j * W + i, l = h[i ? o - 1 : o], r = h[i < W - 1 ? o + 1 : o], u = h[j ? o - W : o], v = h[j < N - 1 ? o + W : o], nx = (l - r) * 0.016, ny = (v - u) * 0.016, q = 127.5 / hypot(nx, ny, 1); d[o * 4] = 127.5 + nx * q; d[o * 4 + 1] = 127.5 + ny * q; d[o * 4 + 2] = 127.5 + q; d[o * 4 + 3] = 255; } y.filter = 'none'; y.putImageData(I, 0, 0); void x; T.h = [b]; }
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }, mr = tex(T.mr[0]); const m = new THREE.MeshStandardMaterial({ map: tex(T.col[0], true), roughnessMap: mr, metalnessMap: mr, normalMap: tex(T.h[0]), roughness: 1, metalness: 1 }); m.name = 'emblem'; s = { key, m, n: 1 }; SKIN.set(key, s); return s;
}
function drop(s) { if (!s || --s.n > 0) return; SKIN.delete(s.key); for (const t of ['map', 'roughnessMap', 'normalMap']) s.m[t].dispose(); s.m.dispose(); }

/* ---------- bodies ---------- */
// A plate of half size h (metres), t thick, looking along +z. skirt: how far the rim reaches back, so that no gap shows on curved panels. half: 0 own shape, 1 round cap. back: a dark disc behind it that closes the hole in a grille.
function plateGeo(plate, h, t, half, back = 0, skirt = 0) {
  const P = PLATES[plate], n = P.length, pos = [], uv = [], id = [], R = [...(skirt ? [[1, -skirt / t]] : []), [1, 0], [1, 0.62], [0.93, 1], [0.5, 1.22], [0, 1.3]], U = (u, v) => [(u / 2.4 + 0.5 + half) / 2, v / 2.4 + 0.5]; let row = 0; for (const [k, z] of R) { if (!k) { pos.push(0, 0, z * t); uv.push(...U(0, 0)); break; } for (const [u, v] of P) { pos.push(u * h * k, v * h * k, z * t); uv.push(...U(u * k, v * k)); } row++; }
  for (let r = 0; r < row - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n; id.push(a, b, d, a, d, c); } const top = row * n; for (let i = 0; i < n; i++) id.push((row - 1) * n + i, (row - 1) * n + ((i + 1) % n), top);
  if (back) { const o = pos.length / 3, q = [0.004 + half / 2, 0.004], m = 32; pos.push(0, 0, -0.001); uv.push(...q); for (let i = 0; i < m; i++) { pos.push(back * cos((i / m) * TAU), back * sin((i / m) * TAU), -0.001); uv.push(...q); id.push(o, o + 1 + i, o + 1 + ((i + 1) % m)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
const face4 = (n, up = Y) => { const x = new THREE.Vector3().crossVectors(up, n); if (x.lengthSq() < 1e-5) x.set(1, 0, 0); x.normalize(); return new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(x, new THREE.Vector3().crossVectors(n, x), n)); };
// The badges of one vehicle. car: a CarModel or BikeModel that is ready.
export class Emblem {
  constructor() { this.list = []; this.s = null; this.key = ''; this.on = true; }
  // Fits the badges anew when the wish has changed or parts were swapped (force).
  fit(car, look, force = false) {
    const w = wish(car.id, look), rim = car.rimSrc || car.id, st = car.steerSrc || car.id, key = [w.k, w.fin, w.col, rim, st, look.wheelSize].join('|'); if (!force && key === this.key) return; this.clear(); this.key = key; const D = PLACE[car.id]; if (!D) return; this.s = skin(w.k, w.fin, w.col); const plate = w.k ? LOGOS[w.k][1] : 'round';
    const put = (g, to, p, q) => { const m = new THREE.Mesh(g, this.s.m); m.position.copy(p); if (q) m.quaternion.copy(q); m.receiveShadow = true; m.renderOrder = -19; m.name = 'emblem'; m.visible = this.on; to(m); this.list.push(m); return m; };
    for (const k of ['F', 'R']) if (D[k]) { const [x, y, z, a, size, part, hole, skirt] = D[k], f = k === 'F' ? -1 : 1, n = new THREE.Vector3(0, sin(a), f * cos(a)); put(plateGeo(plate, size / 2, min(0.005, size * 0.05), 0, hole ? size / 2 : 0, skirt), (m) => { const h = part !== 'body' && car.at?.[part]; if (h) { m.position.x -= h[0]; m.position.y -= h[1]; m.position.z -= h[2]; car.hinge[part].add(m); } else car.body.add(m); }, new THREE.Vector3(x, y, z).addScaledVector(n, 0.0008), face4(n)); }
    for (const [x, y, z, nx, ny, nz, size, to, skirt] of D.T || []) { const n = new THREE.Vector3(nx, ny, nz).normalize(); put(plateGeo(plate, size / 2, min(0.004, size * 0.05), 0, 0, skirt), (m) => (to === 'fork' && car.fork ? car.fork : car.body).add(m), new THREE.Vector3(x, y, z).addScaledVector(n, 0.0008), face4(n)); }
    const Ws = PLACE[st]?.S; if (Ws && car.colO && car.steerOf) { const [d, size, up = 0, skirt] = Ws, A = car.steerOf(st), n = new THREE.Vector3(...A.n).normalize(), u = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(); put(plateGeo('round', size / 2, 0.0022, 1, size / 2, skirt), (m) => car.colO.add(m), n.clone().multiplyScalar(d + 0.0004).addScaledVector(u, up), face4(n)); }
    if (car.wheels && car.capOf) for (const f of [1, 0]) { const c = car.capOf(rim, f); if (!c) continue; const g = plateGeo('round', c.r, 0.0035, 1, c.r, c.s); for (const q of car.wheels) if (q.f === f) put(g, (m) => q.spin.add(m), new THREE.Vector3(-c.x - 0.0006, 0, 0), new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(-1, 0, 0))); }
  }
  // Too small to be seen from afar.
  show(on) { if (on === this.on) return; this.on = on; for (const m of this.list) m.visible = on; }
  clear() { const G = new Set(); for (const m of this.list) { m.removeFromParent(); G.add(m.geometry); } for (const g of G) g.dispose(); this.list.length = 0; drop(this.s); this.s = null; this.key = ''; }
}

/* ---------- the workshop page ---------- */
export function logoPage(ui, car, l, h) {
  const own = OWN[car.id], cur = l.logo || own, tile = (v, k, t, on) => `<button data-a="pick:logo=${v}" class="${on ? 'on' : ''}"><canvas width="112" height="112" data-logo="${k}"></canvas><span>${t}</span></button>`, see = PLACE[car.id]?.T ? [['tank', L('Tank', 'Depo')], ['car', L('Whole vehicle', 'Tamamı')]] : [['badgeF', L('Front', 'Ön')], ['badgeR', L('Rear', 'Arka')], ['wheels', L('Wheels', 'Jant')], ['inside', L('Steering wheel', 'Direksiyon')]];
  return `<div class="seg wrap">${see.map(([v, t]) => `<button data-a="gsee:${v}">${t}</button>`).join('')}</div>${h(L('Metal', 'Metal'), COST.logoFin)}${ui.op('logoFin', Object.entries(LOGO_FIN).map(([k, q]) => [k, L(q[1], q[0])]), l.logoFin || 'chrome')}${h(L('Enamel colour', 'Mine rengi'), COST.logoCol)}${ui.sw('logoCol', LOGO_COL.slice(1), l.logoCol || '', true)}${h(L('Emblem', 'Amblem'), COST.logo)}<div class="logos">${tile('', own, `${LOGOS[own][0]} · ${L('factory', 'fabrika')}`, !l.logo)}${tile('none', '', L('No emblem', 'Logosuz'), l.logo === 'none')}${Object.keys(LOGOS).filter((k) => k !== own).map((k) => tile(k, k, LOGOS[k][0], cur === k)).join('')}</div>`;
}
export function paintLogos(root, l) { const fin = LOGO_FIN[l.logoFin] ? l.logoFin : 'chrome'; for (const c of root.querySelectorAll('canvas[data-logo]')) { const k = c.dataset.logo || null; drawLogo(c.getContext('2d'), c.width, k, fin, l.logoCol || (k ? LOGOS[k][2] : '#17191c')); } }
