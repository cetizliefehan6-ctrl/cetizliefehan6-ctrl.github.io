// Gestures and postures of the player's character. Each one is written over a calm standing pose, so changes always blend.
import { lerp, smoothstep } from './util.js';

const legs = (q, tL, kL, tR, kR, y = 0) => { q.tL = tL; q.kL = kL; q.tR = tR; q.kR = kR; q.y = y; };
// name: [label, icon-free text, seconds (0 = until the player moves), face, pose(q, t, k)]
export const POSES = {
  wave: { n: ['Wave', 'El salla'], s: 2.4, face: 'happy', f: (q, t) => { const s = Math.sin(t * 9); q.aR = 2.75; q.eR = 0.3; q.zR = 0.28; q.wR = 0.2 + s * 0.32; q.hz = -0.07; } },
  greet: { n: ['Greet', 'Selamla'], s: 1.9, face: 'happy', f: (q, t) => { const b = smoothstep(0, 0.5, t) * smoothstep(1.9, 1.2, t); q.aR = 0.62; q.eR = 2.0; q.yR = 0.95; q.zR = 0.02; q.lean = -0.2 * b; q.hx = -0.28 * b; } },
  cross: { n: ['Arms crossed', 'Kolları bağla'], s: 0, face: 'calm', f: (q) => { q.aR = 0.36; q.eR = 1.36; q.yR = 1.02; q.zR = 0.02; q.aL = 0.5; q.eL = 1.26; q.yL = -0.98; q.zL = 0.02; q.lean = 0.03; } },
  hips: { n: ['Hands on hips', 'Eller belde'], s: 0, face: 'calm', f: (q) => { q.aR = -0.3; q.zR = 0.66; q.eR = 0.42; q.wR = 1.42; q.aL = -0.3; q.zL = 0.66; q.eL = 0.42; q.wL = 1.42; } },
  pocket: { n: ['Hands in pockets', 'Eller cepte'], s: 0, face: 'calm', f: (q) => { q.aR = -0.3; q.zR = 0.2; q.eR = 0.66; q.wR = 0.4; q.aL = -0.3; q.zL = 0.2; q.eL = 0.66; q.wL = 0.4; q.lean = 0.03; } },
  phone: { n: ['Look at the phone', 'Telefona bak'], s: 0, face: 'calm', tel: true, f: (q) => { q.aR = 0.62; q.eR = 1.68; q.yR = 0.42; q.zR = 0.02; q.hx = -0.42; q.hy = 0.06; q.aL = 0.1; q.eL = 0.3; } },
  photo: { n: ['Take a photo', 'Fotoğraf çek'], s: 3, face: 'calm', tel: true, f: (q, t) => { q.aR = 1.12; q.eR = 0.98; q.yR = 0.36; q.zR = 0; q.aL = 1.1; q.eL = 1.02; q.yL = -0.42; q.zL = 0; q.hx = -0.05 + Math.sin(t * 1.3) * 0.02; q.lean = 0.04; } },
  selfie: { n: ['Selfie', 'Özçekim'], s: 0, face: 'happy', tel: true, f: (q) => { q.aR = 1.5; q.eR = 0.34; q.zR = 0.34; q.yR = 0.05; q.hz = 0.12; q.hy = -0.16; q.lean = 0.05; q.side = 0.03; q.aL = 0.05; } },
  point: { n: ['Point', 'İşaret et'], s: 2.2, face: 'talk', f: (q) => { q.aR = 1.5; q.eR = 0.06; q.zR = 0.02; q.hy = 0.05; q.twist = 0.12; } },
  clap: { n: ['Clap', 'Alkışla'], s: 2.6, face: 'happy', f: (q, t) => { const s = 0.5 + 0.5 * Math.sin(t * 17); q.aR = q.aL = 0.72; q.eR = q.eL = 1.22; q.yR = lerp(0.32, 0.62, s); q.yL = -lerp(0.32, 0.62, s); q.zR = q.zL = 0.02; } },
  think: { n: ['Think', 'Düşün'], s: 0, face: 'calm', f: (q, t) => { q.aR = 0.75; q.eR = 2.35; q.yR = 0.5; q.zR = 0.02; q.aL = 0.4; q.eL = 1.3; q.yL = -0.98; q.zL = 0.02; q.hx = -0.12; q.hy = 0.12 + Math.sin(t * 0.5) * 0.08; q.hz = 0.06; } },
  thumbs: { n: ['Thumbs up', 'Beğen'], s: 2, face: 'happy', f: (q) => { q.aR = 0.95; q.eR = 1.0; q.yR = 0.1; q.zR = 0.1; q.wR = 0.1; } },
  stretch: { n: ['Stretch', 'Esne'], s: 3, face: 'surprise', f: (q, t) => { const k = Math.sin(Math.min(1, t / 3) * Math.PI); q.aR = q.aL = 2.95 * k; q.eR = q.eL = 0.25; q.zR = q.zL = 0.16; q.lean = 0.14 * k; q.hx = 0.24 * k; } },
  dance: { n: ['Dance', 'Dans et'], s: 0, face: 'happy', f: (q, t) => { const a = Math.sin(t * 6.2), b = Math.sin(t * 3.1); legs(q, 0.16 + 0.14 * Math.max(0, a), 0.3 + 0.3 * Math.max(0, a), 0.16 + 0.14 * Math.max(0, -a), 0.3 + 0.3 * Math.max(0, -a), -0.035 + 0.02 * Math.abs(a)); q.side = a * 0.07; q.twist = b * 0.24; q.aR = 0.95 + a * 0.35; q.aL = 0.95 - a * 0.35; q.eR = 1.55 + b * 0.3; q.eL = 1.55 - b * 0.3; q.zR = q.zL = 0.32; q.hz = -a * 0.07; q.hx = 0.05 * Math.abs(a); } },
  sit: { n: ['Sit down', 'Otur'], s: 0, face: 'calm', seat: true, f: (q, t) => { legs(q, 1.45, 1.46, 1.4, 1.42, -0.44); q.lean = 0.07 + Math.sin(t * 1.7) * 0.01; q.hx = -0.05; q.aL = 0.42; q.aR = 0.42; q.eL = 0.78; q.eR = 0.78; q.zL = q.zR = 0.06; q.tzL = 0.1; q.tzR = 0.1; q.side = 0; } },
  lean: { n: ['Lean on the car', 'Araca yaslan'], s: 0, face: 'calm', f: (q) => { legs(q, 0.4, 0.06, 0.34, 0.62, -0.05); q.lean = 0.2; q.hx = -0.12; q.side = 0; q.aR = 0.36; q.eR = 1.36; q.yR = 1.02; q.zR = 0.02; q.aL = 0.5; q.eL = 1.26; q.yL = -0.98; q.zL = 0.02; q.fL = 0.36; } },
  reach: { n: ['Reach', 'Uzan'], s: 0.55, hide: true, face: 'calm', f: (q) => { q.aR = 1.15; q.eR = 0.35; q.lean = -0.12; } },
  talk: { n: ['Talk', 'Konuş'], s: 3, face: 'talk', f: (q, t) => { const s = Math.sin(t * 3.1), c = Math.sin(t * 2.3 + 1); q.aR = 0.5 + s * 0.1; q.eR = 1.15 + s * 0.22; q.yR = 0.1 + c * 0.14; q.aL = 0.35; q.eL = 0.9 - c * 0.2; q.yL = -0.12; q.hy = Math.sin(t * 1.1) * 0.12; q.hx = Math.sin(t * 2.7) * 0.05; } },
  crouch: { n: ['Crouch', 'Çömel'], s: 0, face: 'calm', f: (q) => { legs(q, 1.5, 1.9, 0.7, 1.9, -0.36); q.lean = -0.4; q.aR = 1; q.eR = 0.5; q.aL = 0.9; q.eL = 1.1; } },
  look: { n: ['Look down', 'Aşağı bak'], s: 1.6, hide: true, face: 'calm', f: (q, t) => { q.hx = -0.55; q.lean = -0.06; q.tR = 0.24; q.kR = 0.28; q.fR = 0.2 * Math.sin(t * 4); } },
  adjust: { n: ['Adjust', 'Düzelt'], s: 1.7, hide: true, face: 'happy', f: (q, t) => { q.aR = q.aL = 0.66; q.eR = q.eL = 1.78 + Math.sin(t * 7) * 0.05; q.yR = 0.5; q.yL = -0.5; q.zR = q.zL = 0.05; q.hx = -0.2; } },
  hat: { n: ['Touch the hat', 'Şapkaya dokun'], s: 1.5, hide: true, face: 'happy', f: (q, t) => { q.aR = 1.9; q.eR = 2.0; q.yR = 0.42; q.zR = 0.32; q.hz = 0.05 + Math.sin(t * 6) * 0.02; } },
  wrist: { n: ['Look at the watch', 'Saate bak'], s: 1.8, hide: true, face: 'calm', f: (q) => { q.aL = 0.85; q.eL = 1.5; q.yL = -0.62; q.zL = 0.05; q.hx = -0.36; q.hy = 0.22; } },
};
// Writes a pose over the idle one.
export function strike(fig, name, t) { const P = POSES[name]; if (P) P.f(fig.q, t); }
