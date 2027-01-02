// The cars of January 2027, each of a make that was not here before. arrivals.js puts them into the lists of the game.
export const CARS_27 = {
  baleno: {
    perf: { top: 182, acc: 10.7, g: 0.9, stop: 41 }, short: 'Baleno',
    name: 'Suzuki Baleno 1.6 (1998)', cls: ['Everyday saloon', 'Günlük sedan'], price: 5200, blurb: ['960 kilos, a willing 1.6 and cloth seats. It starts every morning and asks for nothing.', '960 kilo, istekli bir 1.6 ve kumaş koltuk. Her sabah çalışır, hiçbir şey istemez.'],
    mass: 1010, drive: 'fwd', com: 0.5, frontW: 0.61, idle: 800, red: 6400, limit: 6800, torque: [[800, 82], [2000, 118], [3200, 128], [4500, 124], [6000, 110], [6800, 84]],
    gears: [3.42, 1.9, 1.28, 0.91, 0.76], final: 4.1, rev: 3.6, shift: 0.24, trac: 1.04, grip: 0.98, peakF: 0.134, peakR: 0.136, spring: 1.75, dampr: 0.47, travel: 0.14, roll: 0.3, arb: 6500,
    brake: 4200, bias: 0.64, steer: 0.62, cd: 0.68, lift: 0.03, tank: 51, cyl: 4, voice: { base: 1.0, rough: 0.35, tone: 1.1, turbo: 0 },
  },
  tam: {
    perf: { top: 210, acc: 6.1, g: 0.93, stop: 49 }, short: 'Trans Am',
    name: 'Pontiac Firebird Trans Am (1970)', cls: ['American muscle', 'Amerikan kas arabası'], price: 64000, blurb: ['6.6 litres, a shaking scoop and a blue stripe from nose to tail.', '6,6 litre, titreyen hava girişi ve burundan kuyruğa mavi şerit.'],
    mass: 1660, drive: 'rwd', com: 0.47, frontW: 0.57, idle: 750, red: 5500, limit: 5800, torque: [[750, 420], [1800, 510], [3400, 548], [4400, 505], [5200, 440], [5800, 350]],
    gears: [2.52, 1.88, 1.46, 1.0], final: 3.41, rev: 2.8, shift: 0.24, trac: 1.14, grip: 1.01, peakF: 0.13, peakR: 0.136, spring: 1.8, dampr: 0.46, travel: 0.135, roll: 0.29, arb: 12500,
    brake: 6600, bias: 0.62, steer: 0.62, cd: 0.76, lift: 0.0, tank: 72, cyl: 8, voice: { base: 0.55, rough: 0.92, tone: 0.78, turbo: 0 },
  },
  evo9: {
    perf: { top: 250, acc: 4.8, g: 1.0, stop: 36 }, short: 'Evo IX',
    name: 'Mitsubishi Lancer Evolution IX', cls: ['Rally saloon', 'Ralli sedanı'], price: 42000, blurb: ['A two-litre turbo, four driven wheels and a wing that means it.', 'İki litrelik turbo, dört çeker ve süs olmayan bir kanat.'],
    mass: 1410, drive: 'awd', split: 0.45, com: 0.46, frontW: 0.59, idle: 850, red: 7200, limit: 7600, torque: [[850, 120], [2000, 220], [3000, 358], [3500, 392], [5000, 376], [6500, 306], [7600, 220]],
    gears: [2.909, 1.944, 1.434, 1.1, 0.868, 0.693], final: 4.529, rev: 3.3, shift: 0.18, trac: 1.3, grip: 1.16, peakF: 0.12, peakR: 0.122, spring: 2.1, dampr: 0.54, travel: 0.125, roll: 0.27, arb: 17500,
    brake: 7600, bias: 0.61, steer: 0.62, cd: 0.86, lift: -0.16, tank: 55, cyl: 4, voice: { base: 0.95, rough: 0.5, tone: 1.1, turbo: 0.9 },
  },
  cloud: {
    perf: { top: 193, acc: 10.5, g: 0.82, stop: 47 }, short: 'Silver Cloud',
    name: 'Rolls-Royce Silver Cloud III (1963)', cls: ['Grand limousine', 'Saltanat arabası'], price: 98000, blurb: ['Walnut, leather and two tonnes of silence. The loudest thing in it is the clock.', 'Ceviz, deri ve iki tonluk sessizlik. İçindeki en gürültülü şey saattir.'],
    mass: 2110, drive: 'rwd', com: 0.6, frontW: 0.5, idle: 600, red: 4500, limit: 4800, torque: [[600, 287], [1500, 365], [2500, 393], [3500, 357], [4200, 306], [4800, 235]],
    gears: [3.82, 2.63, 1.45, 1.0], final: 3.08, rev: 3.9, shift: 0.32, trac: 1.06, grip: 0.9, peakF: 0.144, peakR: 0.146, spring: 1.25, dampr: 0.38, travel: 0.19, roll: 0.27, arb: 9500,
    brake: 6800, bias: 0.62, steer: 0.62, cd: 1.12, lift: 0.04, tank: 82, cyl: 8, voice: { base: 0.6, rough: 0.3, tone: 0.8, turbo: 0 },
  },
  lada: {
    perf: { top: 153, acc: 15.5, g: 0.85, stop: 49 }, short: 'Lada 1600',
    name: 'Lada 1600 (VAZ-2106)', cls: ['Soviet saloon', 'Sovyet sedanı'], price: 3600, blurb: ['Four lamps, thick chrome and an engine any neighbour can repair.', 'Dört far, kalın krom ve her komşunun tamir edebileceği bir motor.'],
    mass: 1045, drive: 'rwd', com: 0.52, frontW: 0.54, idle: 850, red: 5800, limit: 6100, torque: [[850, 75], [2000, 98], [3000, 109], [4200, 101], [5400, 88], [6100, 68]],
    gears: [3.242, 1.989, 1.289, 1.0], final: 3.9, rev: 3.6, shift: 0.28, trac: 1.05, grip: 0.9, peakF: 0.14, peakR: 0.144, spring: 1.55, dampr: 0.42, travel: 0.16, roll: 0.3, arb: 5200,
    brake: 3900, bias: 0.62, steer: 0.62, cd: 0.84, lift: 0.04, tank: 39, cyl: 4, voice: { base: 0.95, rough: 0.6, tone: 1.0, turbo: 0 },
  },
  ds19: {
    perf: { top: 152, acc: 19.0, g: 0.87, stop: 53 }, short: 'DS 19',
    name: 'Citroën DS 19 (1958)', cls: ['French saloon', 'Fransız sedanı'], price: 38000, blurb: ['It looks as if it came from tomorrow and rides as if the road were carpet.', 'Yarından gelmiş gibi durur, yol halı kaplıymış gibi gider.'],
    mass: 1235, drive: 'fwd', com: 0.48, frontW: 0.66, idle: 750, red: 4900, limit: 5200, torque: [[750, 75], [1800, 103], [3000, 113], [4000, 107], [4700, 93], [5200, 71]],
    gears: [3.52, 1.94, 1.28, 0.85], final: 3.88, rev: 3.7, shift: 0.28, trac: 1.06, grip: 0.97, peakF: 0.138, peakR: 0.14, spring: 1.15, dampr: 0.5, travel: 0.2, roll: 0.3, arb: 5600,
    brake: 5000, bias: 0.66, steer: 0.6, cd: 0.72, lift: 0.02, tank: 65, cyl: 4, voice: { base: 0.9, rough: 0.55, tone: 0.9, turbo: 0 },
  },
  zonda: {
    perf: { top: 300, acc: 3.7, g: 1.08, stop: 32 }, short: 'Zonda C12',
    name: 'Pagani Zonda C12 (1999)', cls: ['Italian hypercar', 'İtalyan hiper otomobili'], price: 420000, blurb: ['A six-litre V12 behind the seats and four pipes in one ring. Named after a wind, drives like one.', 'Koltukların arkasında altı litrelik V12, tek halkada dört egzoz. Adını bir rüzgârdan alır, öyle de gider.'],
    mass: 1330, drive: 'rwd', com: 0.38, frontW: 0.42, idle: 850, red: 6400, limit: 6700, torque: [[850, 309], [2000, 435], [3800, 519], [5000, 506], [6000, 446], [6700, 364]],
    gears: [3.23, 2.19, 1.61, 1.23, 0.97, 0.79], final: 3.28, rev: 3.1, shift: 0.17, trac: 1.24, grip: 1.3, peakF: 0.114, peakR: 0.116, spring: 2.3, dampr: 0.56, travel: 0.1, roll: 0.25, arb: 19500,
    brake: 8600, bias: 0.59, steer: 0.62, cd: 0.66, lift: -0.34, tank: 100, cyl: 12, voice: { base: 0.9, rough: 0.3, tone: 1.2, turbo: 0 },
  },
};
export const LEVEL_27 = { baleno: 1, tam: 2, evo9: 2, cloud: 3, lada: 1, ds19: 2, zonda: 8, izh: 1 };
export const PAINT_27 = { baleno: '#8a1f24', tam: '#101113', evo9: '#c9471a', cloud: '#7d2230', lada: '#d8cba6', ds19: '#2f5d50', zonda: '#b4b8bc', izh: '#3c5f7d' };
export const CLASS_27 = { baleno: 'sedan', tam: 'sport', evo9: 'sport', cloud: 'lux', lada: 'sedan', ds19: 'sedan', zonda: 'sport' };
export const EQUIP_27 = { baleno: { abs: 1, year: 1998 }, tam: { year: 1970, race: 1 }, evo9: { abs: 1, ebd: 1, awd: 'clutch', year: 2005, race: 1 }, cloud: { year: 1963 }, lada: { year: 1978 }, ds19: { year: 1958 }, zonda: { abs: 1, tcs: 1, year: 1999, race: 1 } };
export const DIAL_27 = { baleno: 220, tam: 240, evo9: 270, cloud: 200, lada: 160, ds19: 160, zonda: 340 };
export const KINDS_27 = { baleno: 9, lada: 6 };
export const ENGINES_27 = (C, { V8X, ALT, ONE }) => ({
  baleno: C({ seq: ONE(4), d: 0.3975, pl: 0.45, pipe: 44, sil: [14, 11, 2.5], tip: 40, ai: 0.45, mk: 0.5, ro: 0.35, hot: 0.2, lev: 0.86 }),
  tam: C({ seq: V8X, d: 0.819, pl: 0.5, pipe: 60, two: 1, gap: 0.336, sil: [14, 4, 2.5], tip: 60, air: 'carb', ai: 0.85, mech: 'push', mk: 0.6, ro: 1, hot: 0.6, lev: 1.14 }),
  evo9: C({ seq: ONE(4), d: 0.499, tb: 0.55, bov: 'flutter', air: 'tb', ai: 0.6, pipe: 74, sil: [10, 4, 2.7], tip: 100, ro: 0.55, hot: 0.85, lev: 1.06 }),
  cloud: C({ seq: V8X, d: 0.779, pl: 0.35, pipe: 52, sil: [30, 18, 3.2], tip: 45, air: 'carb', ai: 0.3, mech: 'push', mk: 0.25, ro: 0.45, hot: 0.05, lev: 0.74 }),
  lada: C({ seq: ONE(4), d: 0.392, pl: 0.45, pipe: 42, sil: [10, 9, 2.4], tip: 38, air: 'carb', ai: 0.5, mech: 'chain', mk: 0.85, ro: 0.6, hot: 0.25, lev: 0.92 }),
  izh: C({ bike: 1, two2: 1, seq: ONE(1), d: 0.346, pl: 0.6, head: 'tube', pipe: 40, sil: [9, 7, 2.6], tip: 34, air: 'carb', ai: 0.5, mk: 0.35, ro: 0.6, hot: 0.3, lev: 0.92 }),
  ds19: C({ seq: ONE(4), d: 0.478, pl: 0.45, pipe: 44, sil: [14, 11, 2.3], tip: 40, air: 'carb', ai: 0.4, mech: 'push', mk: 0.7, ro: 0.55, hot: 0.15, lev: 0.86 }),
  zonda: C({ seq: ALT(12), d: 0.499, pl: 0.55, head: 'long', pipe: 62, two: 1, gap: 0.06, sil: [10, 4, 0.9], tip: 62, air: 'itb', ai: 1.0, mech: 'chain', mk: 0.5, ro: 0.4, hot: 0.55, rasp: 0.4, lev: 1.12 }),
});
export const TAKES_27 = { t2: 'izh', i4o: 'baleno lada ds19', v10: 'zonda', v8x: 'tam cloud', i4x: 'evo9' };
export const SIGN_27 = { baleno: 'fincan', tam: 'nal', evo9: 'yay', cloud: 'yelpaze', lada: 'semaver', ds19: 'kurbaga', zonda: 'firildak', izh: 'gezegen' };
export const PIPES_27 = { baleno: [[0.43, 0.262, 1.985, 0.02]], tam: [[0.65, 0.317, 2.262, 0.04]], evo9: [[-0.508, 0.341, 2.2, 0.055]], cloud: [[-0.43, 0.262, 2.45, 0.024]], lada: [[0.3, 0.285, 1.93, 0.02]], ds19: [[0.34, 0.235, 2.2, 0.022]], zonda: [[0.036, 0.549, 2.1, 0.03], [0.036, 0.621, 2.085, 0.03]] };
export const ONE_27 = { baleno: 1, evo9: 1, cloud: 1, lada: 1, ds19: 1 };
// Motorcycle.
export const BIKES_27 = (road) => ({
  izh: {
    perf: { top: 103, acc: 0, a60: 7.2, g: 0.84, stop: 46 }, short: 'Planeta 2', cat: 'naked',
    name: 'IZH Planeta 2 (1965)', cls: ['Classic motorcycle', 'Klasik motosiklet'], price: 2900, blurb: ['One big two-stroke cylinder, two long silencers. It carried whole villages to market.', 'Tek büyük iki zamanlı silindir, iki uzun susturucu. Köyleri pazara taşıyan motor.'],
    mass: 233, rider: 75, lean: 38, edge: 41, agile: 1.0, turn: 2.0, kx: 0.34, drive: 'rwd', lsd: 0, com: 0.56, frontW: 0.44, idle: 1100, red: 5000, limit: 5400, torque: [[1100, 14], [2000, 21], [3000, 26.5], [3800, 27.5], [4500, 23.5], [5000, 18.5], [5400, 13]],
    gears: [3.17, 1.81, 1.27, 1.0], final: 5.35, rev: 1.8, shift: 0.22, two: 1, grip: 0.92, peakF: 0.105, peakR: 0.105, spring: 2.2, dampr: 0.44, travel: 0.13, sF: road(2.05, 0.42, 0.13), sR: road(2.5, 0.44, 0.09), roll: 1, arb: 0, eI: 0.011, wI: 0.36,
    brake: 620, bias: 0.55, steer: 0.68, cd: 0.56, lift: 0, tank: 18, cyl: 1, voice: { base: 1.1, rough: 0.85, tone: 0.95, turbo: 0 },
  },
});
export const BIKE_EQUIP_27 = { izh: { dash: 'ana', year: 1965 } };
