// The warning lamps of the dashboard, drawn as the symbols a real car shows. A lamp blinks only while its system is at work, stands still when the driver has switched something off, and is dark otherwise.
import { lang } from './config.js';

const AMBER = '#ffb02e', RED = '#ff4a36', GREEN = '#4fd17a', BLUE = '#8fd8ff', WHITE = '#eef2f4';
// Which lamps are on now: kind, colour, whether it is lit in this blink, and a caption for those switched off.
export function lampsOf(g) {
  const p = g.player, ph = p?.ph, l = []; if (!ph || !ph.E || !p.engineOn) return l; const E = ph.E, S = E.s, A = g.assist, bl = Math.floor(performance.now() / 160) % 2 === 0, add = (k, c, lit = true, off = false) => l.push({ k, c, lit, off });
  if (A?.warn > 0 || E.lamp.aeb > 0) add('front', RED, E.lamp.aeb > 0 || bl); else if (A?.close > 1.5) add('front', AMBER);
  if (E.has('esp') || E.force.esp !== undefined) { if (E.lamp.esp > 0) add('esp', AMBER, bl); else if (!E.lv('esp')) add('esp', AMBER, true, true); } if (E.lamp.wc > 0) add('wc', AMBER, bl); if (E.has('tcs')) { if (E.lamp.tcs > 0 && !(E.lamp.esp > 0)) add('tcs', AMBER, bl); else if (!E.lv('tcs') && (E.lv('esp') || ph.two)) add('tcs', AMBER, true, true); }
  if (E.has('abs')) { if (E.lamp.abs > 0) add('abs', AMBER, bl); else if (!E.lv('abs')) add('abs', AMBER, true, true); } if (g.weather.iceRisk?.() || ph.ice > 0.15) add('ice', ph.ice > 0.35 ? RED : BLUE); if (ph.wheels.some((w, i) => (!ph.two || i % 2 === 0) && (w.hot < ph.tt.psi * 0.76 || ph.tyres.st.l[i] > 0))) add('tyre', AMBER);
  if (Math.max(...E.bT) > 560) add('brake', RED); if (ph.temp > 112) add('temp', RED); if (E.held > 0.1 && ph.speed < 1) add('hold', GREEN); if (S.hdc && E.has('hdc')) add('hdc', GREEN, E.lamp.hdc > 0 ? bl : true); if (E.lock) add('lock', AMBER); if (g.rec.chain?.on) add('chain', WHITE); if (A?.on) add('cc', A.follow ? AMBER : GREEN); return l;
}
const DRAW = {
  car(x) { x.beginPath(); x.moveTo(-0.62, 0.02); x.lineTo(-0.42, -0.02); x.lineTo(-0.28, -0.32); x.lineTo(0.28, -0.32); x.lineTo(0.42, -0.02); x.lineTo(0.62, 0.02); x.lineTo(0.62, 0.3); x.lineTo(-0.62, 0.3); x.closePath(); x.stroke(); },
  esp(x) { x.save(); x.translate(0, -0.2); x.scale(0.8, 0.8); DRAW.car(x); x.restore(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 0.32, 0.22); x.bezierCurveTo(s * 0.32 + 0.3, 0.4, s * 0.32 - 0.3, 0.55, s * 0.32, 0.78); x.stroke(); } },
  tcs(x) { x.beginPath(); x.arc(0, 0, 0.72, 0.5, 5.6); x.stroke(); x.beginPath(); x.moveTo(0.78, -0.62); x.lineTo(0.56, -0.44); x.lineTo(0.34, -0.72); x.stroke(); DRAW.txt(x, 'TC', 0.8); },
  abs(x) { x.beginPath(); x.arc(0, 0, 0.6, 0, 7); x.stroke(); for (const s of [0, Math.PI]) { x.beginPath(); x.arc(0, 0, 0.88, s - 0.75, s + 0.75); x.stroke(); } DRAW.txt(x, 'ABS', 0.66); },
  ice(x) { for (let i = 0; i < 3; i++) { x.save(); x.rotate((i * Math.PI) / 3); x.beginPath(); x.moveTo(0, -0.85); x.lineTo(0, 0.85); for (const s of [-1, 1]) { x.moveTo(-0.24, s * 0.74); x.lineTo(0, s * 0.5); x.lineTo(0.24, s * 0.74); } x.stroke(); x.restore(); } },
  tyre(x) { x.beginPath(); x.arc(0, -0.05, 0.68, 2.2, 7.2); x.moveTo(-0.62, 0.62); x.lineTo(0.62, 0.62); x.stroke(); for (const q of [-0.36, 0, 0.36]) { x.beginPath(); x.moveTo(q, 0.62); x.lineTo(q, 0.82); x.stroke(); } DRAW.txt(x, '!', 0.95, -0.04); },
  brake(x) { x.beginPath(); x.arc(0, 0, 0.58, 0, 7); x.stroke(); for (const s of [0, Math.PI]) { x.beginPath(); x.arc(0, 0, 0.86, s - 0.75, s + 0.75); x.stroke(); } DRAW.txt(x, '°C', 0.55); },
  temp(x) { x.beginPath(); x.moveTo(0, -0.8); x.lineTo(0, 0.2); x.stroke(); x.beginPath(); x.arc(0, 0.32, 0.2, 0, 7); x.fill(); for (const q of [-0.55, -0.2]) { x.beginPath(); x.moveTo(0.05, q); x.lineTo(0.36, q); x.stroke(); } x.beginPath(); x.moveTo(-0.85, 0.75); x.quadraticCurveTo(-0.45, 0.5, 0, 0.75); x.quadraticCurveTo(0.45, 1, 0.85, 0.75); x.stroke(); },
  hold(x) { x.beginPath(); x.arc(0, 0, 0.6, 0, 7); x.stroke(); for (const s of [0, Math.PI]) { x.beginPath(); x.arc(0, 0, 0.88, s - 0.75, s + 0.75); x.stroke(); } DRAW.txt(x, 'H', 0.8); },
  hdc(x) { x.beginPath(); x.moveTo(-0.9, -0.1); x.lineTo(0.9, 0.8); x.stroke(); x.save(); x.rotate(0.46); x.translate(-0.08, -0.32); x.scale(0.72, 0.72); DRAW.car(x); x.restore(); },
  lock(x) { x.beginPath(); x.moveTo(-0.7, -0.7); x.lineTo(-0.7, 0.7); x.moveTo(0.7, -0.7); x.lineTo(0.7, 0.7); x.moveTo(-0.7, 0); x.lineTo(0.7, 0); x.stroke(); x.beginPath(); x.moveTo(-0.24, -0.24); x.lineTo(0.24, 0.24); x.moveTo(0.24, -0.24); x.lineTo(-0.24, 0.24); x.stroke(); },
  chain(x) { for (const q of [-0.45, 0, 0.45]) { x.beginPath(); x.ellipse(q, 0, 0.34, 0.2, 0, 0, 7); x.stroke(); } },
  front(x) { DRAW.car(x); x.beginPath(); for (const s of [-1, 1]) { x.moveTo(s * 0.3, 0.45); x.lineTo(s * 0.42, 0.85); } x.stroke(); },
  wc(x) { x.save(); x.rotate(-0.5); for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 0.5, 0.35, 0.3, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(-0.5, 0.35); x.lineTo(-0.1, -0.15); x.lineTo(0.35, -0.15); x.lineTo(0.5, 0.35); x.stroke(); x.restore(); x.beginPath(); x.moveTo(0.85, -0.2); x.lineTo(0.85, 0.65); x.moveTo(0.68, 0.45); x.lineTo(0.85, 0.65); x.lineTo(1.02, 0.45); x.stroke(); },
  cc(x) { x.beginPath(); x.arc(0, 0.12, 0.72, 2.7, 6.72); x.stroke(); x.beginPath(); x.moveTo(0, 0.12); x.lineTo(0.36, -0.36); x.stroke(); x.beginPath(); x.moveTo(0.88, -0.75); x.lineTo(0.56, -0.5); x.lineTo(0.6, -0.86); x.stroke(); },
  txt(x, t, s, dy = 0) { x.save(); x.font = `700 ${s}px "Barlow Condensed", "Arial Narrow", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 0.05 + dy); x.restore(); },
};
export function lamp(x, k, cx, cy, r, c, lit = true, off = false) { x.save(); x.translate(cx, cy); x.scale(r, r); x.globalAlpha *= lit ? 1 : 0.16; x.strokeStyle = x.fillStyle = c; x.lineWidth = 0.15; x.lineCap = x.lineJoin = 'round'; DRAW[k]?.(x); if (off) DRAW.txt(x, 'OFF', 0.56, 1.22); x.restore(); }
// A row of them, centred on cx or running to the left from it.
export function lampRow(x, l, cx, cy, r, al = 'center') { const w = r * 2.7, x0 = al === 'center' ? cx - ((l.length - 1) * w) / 2 : al === 'right' ? cx - (l.length - 1) * w : cx; l.forEach((q, i) => lamp(x, q.k, x0 + i * w, cy, r, q.c, q.lit, q.off)); }
export const LAMP_NAMES = { esp: ['Stability control (ESP)', 'ESP (stabilite)'], tcs: ['Traction control (TCS)', 'TCS (çekiş kontrolü)'], wc: ['Wheelie control', 'Ön teker kontrolü'], abs: ['ABS', 'ABS'], ice: ['Risk of ice', 'Buzlanma riski'], tyre: ['Tyre pressure', 'Lastik basıncı'], brake: ['Brakes too hot', 'Frenler çok sıcak'], temp: ['Engine too hot', 'Motor hararet yaptı'], hold: ['Holding the car', 'Araç tutuluyor'], hdc: ['Hill descent control', 'İniş kontrolü'], lock: ['Differential lock', 'Diferansiyel kilidi'], chain: ['Snow chains', 'Kar zinciri'], front: ['Distance', 'Takip mesafesi'], cc: ['Cruise control', 'Hız sabitleyici'] };
void lang;
