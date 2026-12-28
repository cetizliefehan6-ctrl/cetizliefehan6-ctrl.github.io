// Road signs with real text: direction boards over the motorway, town entry signs, quarter names. All of them share one picture per map.
import * as THREE from 'three';
import { GeoBuilder } from '../util.js';
import { canvas, keen } from '../textures.js';

export const SHEET = { motor: ['#0b6b3a', '#fff'], state: ['#0a4a94', '#fff'], town: ['#0a4a94', '#fff'], white: ['#f3f2ec', '#17191b'], brown: ['#6b3f1d', '#fff'], work: ['#e8b400', '#17191b'] };
export class Boards {
  constructor(w = 2048, h = 2048) { const [c, x] = canvas(w, h); this.c = c; this.x = x; this.W = w; this.H = h; this.cx = 0; this.cy = 0; this.row = 0; this.g = new GeoBuilder(); this.known = new Map(); }
  // Text lines on one board; `[left, right]` puts a distance at the right edge. Returns the place in the picture.
  draw(lines, kind = 'state', px = 512, ratio = 0.5, head = null) {
    const key = JSON.stringify([lines, kind, px, ratio, head]); if (this.known.has(key)) return this.known.get(key); const w = px, h = Math.round(px * ratio); if (this.cx + w > this.W) { this.cx = 0; this.cy += this.row; this.row = 0; } if (this.cy + h > this.H) return null; const x = this.x, u = this.cx, v = this.cy, [bg, ink] = SHEET[kind], m = h * 0.045; this.cx += w; this.row = Math.max(this.row, h);
    x.fillStyle = ink; x.fillRect(u, v, w, h); x.fillStyle = bg; x.fillRect(u + m, v + m, w - m * 2, h - m * 2); x.fillStyle = ink; x.textBaseline = 'middle'; const n = lines.length + (head ? 0.9 : 0), lh = (h - m * 4) / n, F = (s) => `700 ${Math.round(s)}px "Barlow Condensed", "Arial Narrow", sans-serif`; let y = v + m * 2;
    if (head) { x.font = F(lh * 0.62); const tw = x.measureText(head).width + lh * 0.5; x.fillStyle = kind === 'motor' ? '#0b6b3a' : '#0a4a94'; x.strokeStyle = '#fff'; x.lineWidth = Math.max(2, h * 0.02); x.fillRect(u + m * 3, y + lh * 0.06, tw, lh * 0.76); x.strokeRect(u + m * 3, y + lh * 0.06, tw, lh * 0.76); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(head, u + m * 3 + lh * 0.25, y + lh * 0.47); x.fillStyle = ink; y += lh * 0.9; }
    for (const l of lines) { const two = Array.isArray(l), a = two ? l[0] : l; x.font = F(lh * 0.82); x.textAlign = two ? 'left' : 'center'; x.fillText(a, two ? u + m * 4 : u + w / 2, y + lh * 0.54, two ? w * 0.7 : w - m * 6); if (two) { x.textAlign = 'right'; x.fillText(l[1], u + w - m * 4, y + lh * 0.54); } y += lh; }
    const r = [u / this.W, 1 - (v + h) / this.H, (u + w) / this.W, 1 - v / this.H]; this.known.set(key, r); return r;
  }
  put(x, y, z, yaw, w, h, r) { if (!r) return; const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (a, b) => [x + cs * a + sn * 0.04, y + b, z - sn * a + cs * 0.04]; this.g.quad(P(-w / 2, 0), P(w / 2, 0), P(w / 2, h), P(-w / 2, h), [1, 1, 1], 0, [r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]]); }
  flush(world) { if (!this.g.count) return; const t = keen(new THREE.CanvasTexture(this.c)); t.own = true; t.colorSpace = THREE.SRGBColorSpace; t.own = true; const m = new THREE.Mesh(this.g.build(), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.55 })); m.userData.glow = 0.42; m.matrixAutoUpdate = false; world.scene.add(m); (world.texts ||= []).push(m); }
}
