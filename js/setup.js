// What parts and settings do to a car: the numbers the physics drives with, the dyno curves, and the measured before-and-after figures.
import { TIRES, UPGRADES, VEHICLES } from './config.js';
import { clamp, clamp01, lerp, smoothstep } from './util.js';

const curve = (c, r) => { if (r <= c[0][0]) return c[0][1] * clamp01(r / c[0][0]); for (let i = 1; i < c.length; i++) if (r < c[i][0]) return lerp(c[i - 1][1], c[i][1], (r - c[i - 1][0]) / (c[i][0] - c[i - 1][0])); return c[c.length - 1][1] * Math.max(0.5, 1 - (r - c[c.length - 1][0]) * 0.0003); };
// Cars whose engine breathes without a turbocharger. Boost settings do nothing until a turbo is fitted.
const NA = ['c7', 'm3', 'spyder', 'mt07', 'duke', 'vino', 'bravo', 'cub', 'r3', 'v4', 'ds200', 'dt125', 'kx300', 'rod', 'glide', 'hyper', 'e46', 'ae86', 'mini', 'sl3', 'nsx', 'giulia', 'f500', 'mx5', 'beetle', 'ken', 'z280', 's800', 'tr6', 'f850', 'mach', 'volga', 'p504', 'evo190', 'w212', 'hako', 'vsp', 'ybr', 'herald', 'cafe', 'nc7', 'cb11', 'tri9', 'fat', 'baleno', 'tam', 'cloud', 'lada', 'ds19', 'zonda', 'izh'];
export const boosted = (id, up) => !NA.includes(id) || (up.turbo || 0) > 0;
// Every setting: name, what it does, range, step, factory value, unit and the part level that unlocks it.
export const SETUP = {
  pf:     { g: 'tyre', n: ['Front tyre pressure', 'Ön lastik basıncı'], d: ['Low: more bite off the road, soft and slow to react. High: rolls easily, grips less', 'Düşük: arazide tutunur, yumuşak ve geç tepki verir. Yüksek: kolay yuvarlanır, az tutar'], a: 20, b: 44, s: 1, v: 33, u: ' psi' },
  pr:     { g: 'tyre', n: ['Rear tyre pressure', 'Arka lastik basıncı'], d: ['The same at the back. More pressure here makes the tail looser', 'Arkada aynısı. Burada basınç artarsa arka daha kolay kayar'], a: 20, b: 44, s: 1, v: 33, u: ' psi' },
  ratio:  { g: 'steer', n: ['Steering speed', 'Direksiyon hassasiyeti'], d: ['How quickly the wheels answer', 'Tekerleklerin ne kadar çabuk döndüğü'], a: -25, b: 30, s: 5, v: 0, u: '%' },
  map:    { g: 'eng', n: ['Engine map', 'Motor haritası'], d: ['Eco saves fuel, Sport answers harder', 'Eko yakıt tasarrufu sağlar, Spor daha sert tepki verir'], o: [['Eco', 'Eko'], ['Normal', 'Normal'], ['Sport', 'Spor']], a: 0, b: 2, s: 1, v: 1, need: ['ecu', 1] },
  boost:  { g: 'eng', n: ['Boost pressure', 'Turbo basıncı'], d: ['More torque, more heat, more wear', 'Daha çok tork, daha çok ısı ve aşınma'], a: -20, b: 20, s: 1, v: 0, u: '%', need: ['ecu', 1] },
  rev:    { g: 'eng', n: ['Rev limit', 'Devir sınırı'], d: ['Holds a gear for longer', 'Vitesi daha uzun tutar'], a: -600, b: 600, s: 50, v: 0, u: ['rpm', 'd/d'], need: ['ecu', 2] },
  final:  { g: 'gear', n: ['Final drive', 'Son dişli oranı'], d: ['Plus: quicker away. Minus: faster at the top', 'Artı: daha çabuk kalkış. Eksi: daha yüksek son hız'], a: -15, b: 20, s: 1, v: 0, u: '%', need: ['transmission', 1] },
  spread: { g: 'gear', n: ['Gear spacing', 'Vites aralığı'], d: ['Close gears keep the revs up, wide gears reach further', 'Sık vites devri yüksek tutar, geniş vites daha uzağa gider'], a: -12, b: 12, s: 1, v: 0, u: '%', need: ['transmission', 2] },
  lock:   { g: 'diff', n: ['Differential lock', 'Diferansiyel kilidi'], d: ['Open turns in easily, locked drives out harder and slides sooner', 'Açık olan kolay döner, kilitli olan sert çıkar ve erken kayar'], a: 0, b: 100, s: 5, v: 50, u: '%', need: ['handling', 1] },
  split:  { g: 'diff', n: ['Drive to the front', 'Öne giden güç'], d: ['More to the front is safer, more to the rear is livelier', 'Öne çok güç güvenli, arkaya çok güç daha oynaktır'], a: -15, b: 15, s: 1, v: 0, u: '%', need: ['handling', 2], awd: true },
  bias:   { g: 'brake', n: ['Brake balance', 'Fren dengesi'], d: ['Plus moves braking to the front, minus to the rear', 'Artı frenlemeyi öne, eksi arkaya kaydırır'], a: -10, b: 10, s: 1, v: 0, u: '%', need: ['brakes', 1] },
  damp:   { g: 'susp', n: ['Damping', 'Amortisör sertliği'], d: ['Firm settles faster, soft rides better', 'Sert çabuk oturur, yumuşak konforludur'], a: -30, b: 50, s: 5, v: 0, u: '%', need: ['suspension', 1] },
  bar:    { g: 'susp', n: ['Roll bar balance', 'Denge çubuğu dağılımı'], d: ['Plus stiffens the front and calms the car, minus stiffens the rear and helps it turn', 'Artı önü sertleştirip aracı sakinleştirir, eksi arkayı sertleştirip dönüşü kolaylaştırır'], a: -30, b: 30, s: 5, v: 0, u: '%', need: ['suspension', 2] },
};
// These belong to a car's axles and mean nothing on two wheels.
export const NOT2 = ['lock', 'split', 'bar', 'boost'];
export const SET_ORDER = Object.keys(SETUP);
export const defaultSetup = () => Object.fromEntries(SET_ORDER.map((k) => [k, SETUP[k].v]));
export function cleanSetup(r) { const o = defaultSetup(); if (r && typeof r === 'object') for (const k of SET_ORDER) { const v = r[k], q = SETUP[k]; if (typeof v === 'number' && isFinite(v)) o[k] = clamp(Math.round(v / q.s) * q.s, q.a, q.b); } return o; }
export const unlocked = (k, id, up) => { const q = SETUP[k]; if (q.awd && VEHICLES[id].drive !== 'awd') return false; if (VEHICLES[id].rider && NOT2.includes(k)) return false; return !q.need || (up[q.need[0]] || 0) >= q.need[1]; };
// Ready-made settings. Only the unlocked ones take effect.
export const PRESETS = {
  street: { n: ['Street', 'Sokak'], s: {} },
  race: { n: ['Track', 'Pist'], s: { pf: 30, pr: 30, ratio: 10, map: 2, boost: 10, rev: 200, final: 4, spread: -5, lock: 65, bias: 2, damp: 25, bar: 5 } },
  drift: { n: ['Drift', 'Drift'], s: { pf: 31, pr: 38, ratio: 30, map: 2, boost: 12, rev: 300, final: 10, lock: 100, split: -15, bias: 6, damp: 10, bar: -20 } },
  dirt: { n: ['Off-road', 'Arazi'], s: { pf: 22, pr: 22, ratio: -10, map: 1, final: 12, lock: 90, split: 10, damp: -25, bar: 0 } },
  long: { n: ['Long distance', 'Uzun yol'], s: { pf: 36, pr: 36, map: 0, boost: -10, final: -12, spread: 8 } },
};
// The complete set of numbers for one car with its parts, settings and tyres.
export function derive(id, up = {}, set = null, tune = {}) {
  const b = VEHICLES[id], u = (k) => up[k] || 0, S = set || {}, v = (k) => (unlocked(k, id, up) && typeof S[k] === 'number' ? S[k] : SETUP[k].v), T = TIRES[tune.tireType] || TIRES.road, s = { ...b }, n = b.gears.length, m = (n - 1) / 2 || 1; s.mass = Math.round(b.mass * (1 - 0.025 * u('weight'))); s.red = b.red + v('rev'); s.limit = b.limit + v('rev'); s.gears = b.gears.map((g, i) => g * (1 - (v('spread') / 100) * ((i - m) / m))); s.final = b.final * (1 + 0.035 * u('transmission')) * (1 + v('final') / 100); s.bias = clamp(b.bias + v('bias') / 100, 0.42, 0.8); s.lsd = (b.lsd ?? 1) * lerp(0.15, 1.85, v('lock') / 100); if (b.split) s.split = clamp(b.split + v('split') / 100, 0.12, 0.7);
  const eng = 1 + 0.09 * u('engine'), bo = boosted(id, up) ? v('boost') / 100 : 0, map = v('map'), D = { s, base: b, T, map, boost: bo };
  // Torque in Nm at one engine speed. `spool` is how far the turbo has come up, 0 to 1.
  D.torque = (rpm, spool = smoothstep(0.24, 0.46, rpm / s.red)) => { const x = clamp01(rpm / b.red); return curve(b.torque, rpm) * eng * (1 + 0.026 * u('intake') * smoothstep(0.25, 0.95, x)) * (1 + 0.022 * u('exhaust') * (0.35 + 0.65 * x)) * (1 + 0.03 * u('ecu')) * [0.93, 1, 1.015][map] * (1 + (0.085 * u('turbo') + bo * 0.75) * spool); };
  D.grip = b.grip * (1 + 0.05 * u('handling') + 0.03 * u('tires') + 0.01 * u('suspension')) * T.g * [0.965, 1, 1.03][tune.tireW ?? 1]; D.brakeT = b.brake * (1 + 0.13 * u('brakes')); D.shiftTime = b.shift * (1 - 0.2 * u('transmission')); D.lag = 1 + 0.12 * u('exhaust'); D.pedal = [1.3, 1, 0.78][map];
  D.fuelK = [0.84, 1, 1.09][map] * (1 + bo * 0.5); D.heatK = (1 - 0.17 * u('cooling')) * (1 + Math.max(0, bo) * 1.8 + 0.04 * u('turbo')); D.wearK = (1 + Math.max(0, bo) * 4 + Math.max(0, v('rev')) / 400) * (1 - 0.1 * u('cooling')); D.steerK = 1 + v('ratio') / 100; D.damp = 1 + v('damp') / 100; D.bar = v('bar') / 100; D.press = [v('pf'), v('pr')]; return D;
}
// Horsepower and torque through the rev range.
export function dyno(D) { const out = []; let hp = 0, nm = 0, hr = 0, tr = 0; for (let r = 1000; r <= D.s.red + 1; r += 100) { const t = D.torque(r), p = (t * r) / 7023.5; out.push([r, p, t]); if (p > hp) { hp = p; hr = r; } if (t > nm) { nm = t; tr = r; } } return { c: out, hp, nm, hr, tr }; }
// A straight-line run on a flat road: times to 100 and 200, the quarter mile and the speed at which drag wins.
function run(D, k = 1) {
  const s = D.s, R = s.wheelR, m = s.mass, mu = D.grip * k * (s.trac || 1), n = s.gears.length, dt = 0.01, o = { a60: 99, a100: 99, a200: 99, q: 99, top: 0 }, wt = s.com / s.wb; let v = 0, x = 0, g = 0, off = 0, a = 0; for (let t = 0; t < 70; t += dt) {
    const rt = s.gears[g] * s.final, wr = (v / R) * rt * 9.549; if (off > 0) off -= dt; else if (wr > s.red * 0.985 && g < n - 1) { g++; off = D.shiftTime; } const rpm = Math.max(wr, v < 12 ? 3200 : 1200), F0 = off > 0 || wr > s.limit ? 0 : (D.torque(Math.min(rpm, s.limit)) * rt * 0.91) / R, tr = clamp((a / 9.81) * wt, 0, 0.3), N = m * 9.81 * (s.drive === 'awd' ? 1 : s.drive === 'fwd' ? s.frontW - tr : 1 - s.frontW + tr), F = Math.min(F0, mu * N * 0.97); a = (F - 0.6 * s.cd * v * v - 0.011 * m * 9.81) / m; v = Math.max(0, v + a * dt); x += v * dt; if (o.a60 > 98 && v >= 16.67) o.a60 = t; if (o.a100 > 98 && v >= 27.78) o.a100 = t; if (o.a200 > 98 && v >= 55.56) o.a200 = t; if (o.q > 98 && x >= 402.3) o.q = t; o.top = Math.max(o.top, v * 3.6); if (t > 20 && a < 0.012 && off <= 0 && g >= n - 2) break;
  } return o;
}
const cache = new Map();
// Figures for the garage. They are scaled so that the factory car shows the times that were measured on the road.
export function measure(id, up = {}, set = null, tune = {}) {
  const key = JSON.stringify([id, up, set, tune.tireType, tune.tireW]); if (cache.has(key)) return cache.get(key); if (cache.size > 160) cache.clear(); const D = derive(id, up, set, tune), P = VEHICLES[id].perf, k0 = `0${id}`; let z = cache.get(k0); if (!z) { const d = derive(id); z = { ...run(d), g: d.grip }; cache.set(k0, z); }
  const r = run(D), y = dyno(D), gk = D.grip / z.g, u = (k) => up[k] || 0, pk = (p) => 1 - 1.1 * (((p + 3) / 36 - 1) ** 2), pg = (pk(D.press[0]) + pk(D.press[1])) / 2; const o = { acc: (P.acc * r.a100) / z.a100, a60: (P.a60 || 0) * (r.a60 / z.a60 || 1), a200: r.a200 < 98 ? (P.acc / z.a100) * r.a200 : 0, q: P.acc ? (P.acc / z.a100) * 0.4 * r.q + 0.6 * r.q : r.q, top: (P.top * r.top) / z.top, g: P.g * gk * pg * (1 + 0.02 * D.bar * -1), stop: (P.stop / (1 + 0.035 * u('brakes'))) / (0.35 + 0.65 * gk * pg) / (1 - Math.abs(D.s.bias - VEHICLES[id].bias) * 0.5) * (0.5 + (0.5 * D.s.mass) / VEHICLES[id].mass), hp: y.hp, nm: y.nm, hr: y.hr, tr: y.tr, red: D.s.red, kg: D.s.mass, c: y.c }; o.pw = o.hp / (o.kg / 1000); cache.set(key, o); return o;
}
void UPGRADES;
