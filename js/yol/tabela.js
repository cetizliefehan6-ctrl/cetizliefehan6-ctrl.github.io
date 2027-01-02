// The sheet with the pictures of the temporary road signs, drawn here: works ahead, narrow road, 30, keep left, and the yellow boards.
import * as THREE from 'three';

const W = 1024, H = 512, c = (x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
export const CELL = { works: c(0, 0, 256, 256), narrow: c(256, 0, 256, 256), s30: c(512, 0, 256, 256), keep: c(768, 0, 256, 256), board: c(0, 256, 384, 192), crash: c(384, 256, 384, 192), back: [c(768, 256, 128, 128), c(896, 256, 128, 128), c(768, 384, 128, 128)] };
let mat = null;
export function atlas() {
  if (mat) return mat; const k = document.createElement('canvas'); k.width = W; k.height = H; const x = k.getContext('2d'), F = (p, w = 800) => `${w} ${p}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const tri = (ox, oy, s, fill, edge, inner = true) => { const p = (k2, m = 0) => { x.beginPath(); x.moveTo(ox + s / 2, oy + 10 + m * 1.9); x.lineTo(ox + s - 6 - m * 1.65, oy + s * 0.92 - m); x.lineTo(ox + 6 + m * 1.65, oy + s * 0.92 - m); x.closePath(); x.fillStyle = k2; x.strokeStyle = k2; x.lineWidth = 12; x.lineJoin = 'round'; x.fill(); x.stroke(); }; p(edge); if (inner) p(fill, 21); };
  tri(0, 0, 256, '#f6d21c', '#c8201a'); tri(256, 0, 256, '#f6d21c', '#c8201a'); tri(768, 256, 128, '', '#8d9296', false);
  // A man with a shovel beside a heap.
  x.fillStyle = x.strokeStyle = '#111'; x.lineCap = 'round'; x.beginPath(); x.arc(122, 98, 11, 0, 7); x.fill(); x.lineWidth = 14; x.beginPath(); x.moveTo(118, 118); x.lineTo(108, 156); x.stroke(); x.lineWidth = 11; x.beginPath(); x.moveTo(108, 156); x.lineTo(122, 178); x.lineTo(116, 206); x.moveTo(107, 158); x.lineTo(94, 180); x.lineTo(84, 206); x.stroke(); x.lineWidth = 9; x.beginPath(); x.moveTo(119, 122); x.lineTo(141, 146); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(116, 138); x.lineTo(164, 184); x.stroke(); x.beginPath(); x.moveTo(140, 208); x.quadraticCurveTo(168, 166, 200, 208); x.fill();
  // The road gets narrower from the right.
  x.lineWidth = 12; x.beginPath(); x.moveTo(358, 90); x.lineTo(358, 206); x.moveTo(404, 92); x.lineTo(404, 126); x.lineTo(430, 158); x.lineTo(430, 206); x.stroke();
  x.beginPath(); x.arc(640, 128, 120, 0, 7); x.fillStyle = '#c8201a'; x.fill(); x.beginPath(); x.arc(640, 128, 92, 0, 7); x.fillStyle = '#fbfaf6'; x.fill(); x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(138); x.fillText('30', 640, 136);
  x.beginPath(); x.arc(896, 128, 120, 0, 7); x.fillStyle = '#f4f4f0'; x.fill(); x.beginPath(); x.arc(896, 128, 110, 0, 7); x.fillStyle = '#1559a8'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 26; x.lineCap = 'butt'; x.beginPath(); x.moveTo(950, 74); x.lineTo(856, 168); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(826, 198); x.lineTo(900, 190); x.lineTo(834, 124); x.fill();
  const board = (ox, a, b) => { x.fillStyle = '#16181b'; x.beginPath(); x.roundRect(ox + 4, 260, 376, 184, 16); x.fill(); x.fillStyle = '#f6c81c'; x.beginPath(); x.roundRect(ox + 12, 268, 360, 168, 10); x.fill(); x.fillStyle = '#111'; x.font = F(76); x.fillText(a, ox + 192, 320, 340); x.font = F(56, 700); x.fillText(b, ox + 192, 392, 340); }; board(0, 'YOL ÇALIŞMASI', 'ŞERİT KAPALI'); board(384, 'DİKKAT KAZA', 'YAVAŞ');
  x.beginPath(); x.arc(960, 320, 60, 0, 7); x.fillStyle = '#8d9296'; x.fill(); x.beginPath(); x.roundRect(770, 386, 124, 124, 8); x.fill();
  const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.55, metalness: 0, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.1 }); return mat;
}
