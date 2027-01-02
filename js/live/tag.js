// Small signs that hang over a car or a head and always face the camera.
import * as THREE from 'three';

const FONT = (p, w = 700) => `${w} ${p}px "Barlow Condensed", "Arial Narrow", sans-serif`;
export class Tag {
  constructor(scene) { const c = (this.c = document.createElement('canvas')); c.width = 512; c.height = 160; const t = (this.t = new THREE.CanvasTexture(c)); t.own = true; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); this.s.center.set(0.5, 0); this.s.renderOrder = 6; this.s.visible = false; scene.add(this.s); this.k = ''; }
  // A name with a coloured dot, and above it what its owner has just said.
  name(n, say) { const k = `n${n}|${say || ''}`; if (this.k === k) return; this.k = k; const x = this.clear(); x.font = FONT(54); const w = Math.min(440, x.measureText(n).width) + 64, a = 256 - w / 2; this.pill(a, 92, w, 64, 'rgba(18,22,26,.78)'); x.fillStyle = '#3ddc84'; x.beginPath(); x.arc(a + 28, 124, 9, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(n, a + 46, 127, 440); if (say) { x.font = FONT(50, 600); const q = Math.min(480, x.measureText(say).width) + 32; this.pill(256 - q / 2, 8, q, 68, '#fff'); x.beginPath(); x.moveTo(242, 74); x.lineTo(270, 74); x.lineTo(256, 90); x.fill(); x.fillStyle = '#14181c'; x.textAlign = 'center'; x.fillText(say, 256, 44, 470); } this.t.needsUpdate = true; }
  // The price of a car and whose it is.
  price(p, who, col = '#1f7a4c') { const k = `p${p}|${who}|${col}`; if (this.k === k) return; this.k = k; const x = this.clear(); x.font = FONT(76); const w = Math.max(190, Math.min(480, x.measureText(p).width + 44)); this.pill(256 - w / 2, 10, w, 142, col); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(p, 256, 62, w - 24); x.font = FONT(42, 600); x.fillStyle = 'rgba(255,255,255,.86)'; x.fillText(who, 256, 120, w - 24); this.t.needsUpdate = true; }
  clear() { const x = (this.x ||= this.c.getContext('2d')); x.clearRect(0, 0, 512, 160); x.textBaseline = 'middle'; return x; }
  pill(a, b, w, h, col) { const x = this.x; x.fillStyle = col; x.beginPath(); x.roundRect(a, b, w, h, 14); x.fill(); }
  // Stays readable from afar without growing into the sky.
  at(x, y, z, cam, size = 1, far = 170) { const s = this.s, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z); s.visible = d < far; if (!s.visible) return; const k = Math.min(Math.max(d * 0.105, 1.5), 7.5) * size; s.position.set(x, y, z); s.scale.set(k, k * 0.3125, 1); s.material.opacity = Math.min(1, (far - d) / 30); }
  dispose() { this.s.removeFromParent(); this.t.dispose(); this.s.material.dispose(); }
}
