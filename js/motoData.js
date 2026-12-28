// The motorcycles, one entry per machine, each with its own weight, engine, gearbox, springs and equipment. `mass` includes the rider (75 kg).
/* cat: kind of machine; lean: greatest lean in degrees before something touches the road; edge: lean up to which the tyre keeps its full patch; agile: how readily it falls into a bend; turn: tightest circle at walking pace, m;
   kx: how its weight is spread round the roll axis, m; sF, sR: spring frequency f in Hz, damping z and travel t in m of the fork and the rear end;
   cvt: [lowest ratio, highest ratio, revs with little throttle, revs with full throttle], cen: revs at which a centrifugal clutch takes hold, semi: foot gears without a clutch lever,
   two: two-stroke, elec: electric with `regen` Nm of drag, launch: revs for a brisk start, slipper: clutch that lets go when the rear wheel is dragged */
import { BIKES_NEW, BIKE_EQUIP_NEW } from './arrivals.js';
const road = (f, z, t) => ({ f, z, t });
export const MOTO = {
  vino: {
    perf: { top: 86, acc: 0, a60: 8.9, g: 0.85, stop: 41 }, short: 'Vino 125', cat: 'scooter',
    name: 'Yamaha Vino 125', cls: ['Scooter', 'Scooter'], price: 2600, blurb: ['A town scooter: twist and go, no gears, both brakes on one lever.', 'Şehir scooterı: gazı çevir, git. Vites yok, tek kol iki freni birden sıkar.'],
    mass: 179, rider: 75, lean: 38, edge: 44, agile: 1.12, turn: 1.8, kx: 0.31, drive: 'rwd', lsd: 0, com: 0.5, frontW: 0.42, idle: 1700, red: 8500, limit: 9000, torque: [[1700, 5], [3500, 8.2], [5500, 9.6], [6800, 9.3], [7800, 8.2], [9000, 6]],
    gears: [2.4], cvt: [2.4, 0.78, 3900, 7400], cen: 2900, final: 8.6, rev: 1, shift: 0, grip: 0.98, peakF: 0.1, peakR: 0.1, spring: 2.5, dampr: 0.5, travel: 0.08, sF: road(2.6, 0.5, 0.075), sR: road(2.7, 0.48, 0.08), roll: 1, arb: 0, eI: 0.004, wI: 0.09,
    brake: 440, bias: 0.6, steer: 0.72, cd: 0.62, lift: 0, tank: 5, cyl: 1, voice: { base: 1.5, rough: 0.35, tone: 1.35, turbo: 0 },
  },
  bravo: {
    perf: { top: 47, acc: 0, a60: 0, g: 0.62, stop: 60 }, short: 'Bravo', cat: 'moped',
    name: 'Piaggio Bravo', cls: ['Moped', 'Moped'], price: 900, blurb: ['A moped from the seventies with 49 cc and pedals. It hums along at 45 km/h and drops back on hills.', 'Yetmişlerden kalma, pedallı, 49 cc bir moped. 45 km/s ile vızıldar, yokuşta yavaşlar.'],
    mass: 122, rider: 75, lean: 34, edge: 42, agile: 1.2, turn: 1.6, kx: 0.3, drive: 'rwd', lsd: 0, com: 0.58, frontW: 0.4, idle: 1300, red: 6000, limit: 6500, torque: [[1300, 1.6], [3000, 2.9], [4300, 3.3], [5200, 2.9], [6500, 1.4]],
    gears: [2.2], cvt: [2.2, 1.3, 3100, 4900], cen: 2100, final: 8, rev: 1, shift: 0, two: 1, grip: 0.8, peakF: 0.11, peakR: 0.11, spring: 2.8, dampr: 0.4, travel: 0.06, sF: road(2.7, 0.35, 0.06), sR: road(3.6, 0.4, 0.035), roll: 1, arb: 0, eI: 0.002, wI: 0.1,
    brake: 215, bias: 0.52, steer: 0.75, cd: 0.6, lift: 0, tank: 3.4, cyl: 1, voice: { base: 2.1, rough: 0.7, tone: 1.6, turbo: 0 },
  },
  cub: {
    perf: { top: 95, acc: 0, a60: 7.6, g: 0.8, stop: 45 }, short: 'Cub 110', cat: 'cub',
    name: 'SYM E-SR 110 Cub', cls: ['Cub', 'Cub'], price: 1400, blurb: ['The honest underbone every street knows. Four gears under the left foot, no clutch lever, and it runs on next to nothing.', 'Her sokakta gördüğün o dürüst cub. Sol ayakta dört vites, debriyaj kolu yok, benzini koklar.'],
    mass: 174, rider: 75, lean: 37, edge: 43, agile: 1.12, turn: 1.8, kx: 0.31, drive: 'rwd', lsd: 0, com: 0.53, frontW: 0.42, idle: 1450, red: 8800, limit: 9300, torque: [[1450, 5], [3000, 7.2], [5500, 8.3], [7000, 7.7], [8200, 6.5], [9300, 4.6]],
    gears: [2.83, 1.71, 1.24, 0.96], semi: 1, cen: 2350, final: 9.4, rev: 2, shift: 0.22, grip: 0.92, peakF: 0.105, peakR: 0.105, spring: 2.5, dampr: 0.42, travel: 0.09, sF: road(2.4, 0.4, 0.09), sR: road(2.8, 0.42, 0.075), roll: 1, arb: 0, eI: 0.0035, wI: 0.16,
    brake: 440, bias: 0.58, steer: 0.7, cd: 0.47, lift: 0, tank: 4, cyl: 1, voice: { base: 1.35, rough: 0.5, tone: 1.15, turbo: 0 },
  },
  r3: {
    perf: { top: 182, acc: 5.6, a60: 2.7, g: 1.05, stop: 38 }, short: 'YZF-R3', cat: 'sport',
    name: 'Yamaha YZF-R3', cls: ['Sport motorcycle', 'Sport motosiklet'], price: 6900, blurb: ['A 321 cc twin that lives above 8000 rpm. 42 hp, light, and patient with new riders.', '8000 devrin üstünde yaşayan 321 cc iki silindirli. 42 beygir, hafif ve yeni sürücüye karşı sabırlı.'],
    mass: 244, rider: 75, lean: 50, edge: 50, agile: 1.08, turn: 2.6, kx: 0.31, drive: 'rwd', lsd: 0, com: 0.57, frontW: 0.5, idle: 1300, red: 12000, limit: 12600, torque: [[1300, 14], [3000, 20], [5000, 25], [7500, 27.8], [9000, 29.8], [10750, 27.6], [12000, 23.5], [12600, 20]],
    gears: [2.5, 1.824, 1.348, 1.087, 0.92, 0.8], final: 9.35, rev: 2.2, shift: 0.09, launch: 6500, grip: 1.14, peakF: 0.1, peakR: 0.1, spring: 2.35, dampr: 0.58, travel: 0.13, sF: road(2.2, 0.52, 0.13), sR: road(2.4, 0.55, 0.125), roll: 1, arb: 0, eI: 0.0045, wI: 0.27,
    brake: 1060, bias: 0.72, steer: 0.52, cd: 0.38, lift: 0, tank: 14, cyl: 2, voice: { base: 1.25, rough: 0.34, tone: 1.42, turbo: 0, fire: 0.5 },
  },
  v4: {
    perf: { top: 299, acc: 3.1, a60: 1.6, g: 1.35, stop: 35 }, short: 'Panigale V4', cat: 'super',
    name: 'Ducati Panigale V4', cls: ['Supersport motorcycle', 'Supersport motosiklet'], price: 29900, blurb: ['A racing V4 with number plates: 214 hp, 198 kg, and enough electronics to keep the front wheel near the road.', 'Plakalı bir yarış V4’ü: 214 beygir, 198 kilo ve ön tekeri yerde tutmaya yetecek kadar elektronik.'],
    mass: 273, rider: 75, lean: 57, edge: 57, agile: 1.12, turn: 3.1, kx: 0.3, drive: 'rwd', lsd: 0, com: 0.585, frontW: 0.52, idle: 1450, red: 14000, limit: 14600, torque: [[1450, 60], [4000, 82], [6000, 98], [8500, 118], [10000, 124], [12000, 121], [13000, 115.5], [14000, 102], [14600, 90]],
    gears: [2.714, 2.118, 1.737, 1.524, 1.364, 1.25], final: 4.61, rev: 2, shift: 0.05, launch: 7500, slipper: 1, grip: 1.4, peakF: 0.1, peakR: 0.1, spring: 2.6, dampr: 0.66, travel: 0.12, sF: road(2.5, 0.64, 0.12), sR: road(2.6, 0.64, 0.13), roll: 1, arb: 0, eI: 0.011, wI: 0.3,
    brake: 1560, bias: 0.74, steer: 0.45, cd: 0.4, lift: 0, tank: 16, cyl: 4, voice: { base: 1.02, rough: 0.62, tone: 1.5, turbo: 0, fire: 0 },
  },
  ds200: {
    perf: { top: 118, acc: 16, a60: 5.6, g: 0.9, stop: 44 }, short: 'TT DS 200', cat: 'adv',
    name: 'AKT TT DS 200', cls: ['Adventure motorcycle', 'Adventure motosiklet'], price: 3900, blurb: ['Three aluminium cases, long springs and a simple 200 cc single: slow, tough and at home on gravel.', 'Üç alüminyum çanta, uzun amortisör ve sade bir 200 cc tek silindir: yavaş, dayanıklı ve çakılda evinde.'],
    mass: 248, rider: 75, lean: 43, edge: 43, agile: 0.96, turn: 2.2, kx: 0.36, drive: 'rwd', lsd: 0, com: 0.66, frontW: 0.45, idle: 1400, red: 9000, limit: 9500, torque: [[1400, 9.5], [3000, 13.2], [5000, 15.6], [6500, 16.2], [8000, 14.4], [9000, 12], [9500, 9.5]],
    gears: [2.77, 1.79, 1.3, 1.02, 0.83], final: 10.6, rev: 2.4, shift: 0.14, offroad: 0.5, grip: 1.0, peakF: 0.11, peakR: 0.11, spring: 1.9, dampr: 0.5, travel: 0.2, sF: road(1.85, 0.48, 0.2), sR: road(1.95, 0.5, 0.18), roll: 1, arb: 0, eI: 0.005, wI: 0.34,
    brake: 1010, bias: 0.64, steer: 0.68, cd: 0.55, lift: 0, tank: 14, cyl: 1, voice: { base: 1.1, rough: 0.6, tone: 1.0, turbo: 0 },
  },
  dt125: {
    perf: { top: 114, acc: 16, a60: 4.8, g: 0.88, stop: 45 }, short: 'DT125', cat: 'enduro',
    name: 'Yamaha DT125', cls: ['Enduro motorcycle', 'Enduro motosiklet'], price: 3400, blurb: ['A two-stroke for the woods. Nothing happens below 5500 rpm, everything above it.', 'Orman için iki zamanlı. 5500 devrin altında uyur, üstünde uyanır.'],
    mass: 186, rider: 75, lean: 45, edge: 42, agile: 1.12, turn: 2.0, kx: 0.34, drive: 'rwd', lsd: 0, com: 0.66, frontW: 0.46, idle: 1400, red: 8800, limit: 9400, torque: [[1400, 6], [3500, 10], [5300, 13], [6500, 17.2], [7300, 16], [8500, 11.4], [9400, 7]],
    gears: [3.25, 2.07, 1.5, 1.17, 0.96, 0.82], final: 10.3, rev: 3, shift: 0.12, two: 1, launch: 6200, offroad: 0.78, grip: 0.96, peakF: 0.115, peakR: 0.115, spring: 1.75, dampr: 0.5, travel: 0.25, sF: road(1.75, 0.48, 0.25), sR: road(1.85, 0.5, 0.23), roll: 1, arb: 0, eI: 0.003, wI: 0.32,
    brake: 760, bias: 0.62, steer: 0.72, cd: 0.55, lift: 0, tank: 10, cyl: 1, voice: { base: 1.75, rough: 0.75, tone: 1.45, turbo: 0 },
  },
  kx300: {
    perf: { top: 126, acc: 5.6, a60: 1.9, g: 0.9, stop: 43 }, short: 'KX300', cat: 'mx',
    name: 'Kawasaki KX300', cls: ['Motocross motorcycle', 'Motokros motosikleti'], price: 8200, blurb: ['A two-stroke for the motocross track: 103 kg, 54 hp and thirty centimetres of spring travel. Small add-on lamps make the way home possible.', 'Motokros pisti için iki zamanlı: 103 kilo, 54 beygir, otuz santim süspansiyon yolu. Eve dönüş için sonradan takılmış küçük lambaları var.'],
    mass: 178, rider: 75, lean: 46, edge: 42, agile: 1.2, turn: 2.0, kx: 0.34, drive: 'rwd', lsd: 0, com: 0.7, frontW: 0.47, idle: 1700, red: 9200, limit: 9800, torque: [[1700, 20], [4000, 35], [6000, 45], [7500, 48], [8500, 45], [9200, 36], [9800, 26]],
    gears: [2.0, 1.6, 1.33, 1.14, 1.0], final: 9.1, rev: 2, shift: 0.1, two: 1, launch: 5600, offroad: 0.92, grip: 0.98, peakF: 0.115, peakR: 0.115, spring: 1.7, dampr: 0.56, travel: 0.3, sF: road(1.7, 0.55, 0.3), sR: road(1.75, 0.56, 0.3), roll: 1, arb: 0, eI: 0.004, wI: 0.3,
    brake: 800, bias: 0.64, steer: 0.75, cd: 0.7, lift: 0, tank: 8.5, cyl: 1, voice: { base: 1.45, rough: 1, tone: 1.4, turbo: 0 },
  },
  rod: {
    perf: { top: 225, acc: 4.4, a60: 1.9, g: 0.95, stop: 41 }, short: 'Night Rod', cat: 'cruiser',
    name: 'Harley-Davidson Night Rod', cls: ['Cruiser motorcycle', 'Cruiser motosiklet'], price: 17500, blurb: ['Long, low and wide. A water-cooled V-twin with 125 hp and a rear tyre like a car’s; it touches down early in bends.', 'Uzun, alçak, geniş. Su soğutmalı 125 beygirlik V2 ve araba gibi arka lastik; virajda erken yere değer.'],
    mass: 379, rider: 75, lean: 36, edge: 40, agile: 0.8, turn: 3.4, kx: 0.31, drive: 'rwd', lsd: 0, com: 0.47, frontW: 0.47, idle: 1050, red: 9000, limit: 9300, torque: [[1050, 70], [2500, 96], [4500, 105], [7000, 115], [8250, 107], [9000, 95], [9300, 85]],
    gears: [2.43, 1.66, 1.3, 1.11, 1.0], final: 4.79, rev: 2.2, shift: 0.15, grip: 1.08, rho: 0.11, peakF: 0.1, peakR: 0.1, spring: 2.3, dampr: 0.55, travel: 0.1, sF: road(2.2, 0.5, 0.11), sR: road(2.7, 0.52, 0.08), roll: 1, arb: 0, eI: 0.022, wI: 0.55,
    brake: 1700, bias: 0.62, steer: 0.55, cd: 0.62, lift: 0, tank: 19, cyl: 2, voice: { base: 0.72, rough: 0.75, tone: 0.86, turbo: 0, fire: 0.417 },
  },
  glide: {
    perf: { top: 175, acc: 6.6, a60: 2.9, g: 0.9, stop: 44 }, short: 'Road King', cat: 'touring',
    name: 'Harley-Davidson Road King', cls: ['Touring motorcycle', 'Touring motosiklet'], price: 23500, blurb: ['A big air-cooled twin, a windshield and two hard cases. 134 Nm from the bottom, 370 kg at a stop.', 'Büyük, hava soğutmalı V2, ön cam ve iki sert çanta. Dipten gelen 134 Nm ve dururken 370 kilo.'],
    mass: 472, rider: 75, lean: 35, edge: 39, agile: 0.7, turn: 3.2, kx: 0.34, drive: 'rwd', lsd: 0, com: 0.52, frontW: 0.45, idle: 950, red: 5500, limit: 5700, torque: [[950, 92], [2000, 126], [3250, 134], [4500, 121], [5500, 98], [5700, 85]],
    gears: [3.337, 2.313, 1.718, 1.391, 1.185, 1.0], final: 2.93, rev: 3, shift: 0.17, grip: 1.04, rho: 0.09, peakF: 0.1, peakR: 0.1, spring: 2.1, dampr: 0.55, travel: 0.11, sF: road(2.0, 0.5, 0.115), sR: road(2.3, 0.52, 0.085), roll: 1, arb: 0, eI: 0.04, wI: 0.6,
    brake: 2080, bias: 0.6, steer: 0.55, cd: 0.86, lift: 0, tank: 22.7, cyl: 2, voice: { base: 0.6, rough: 0.8, tone: 0.72, turbo: 0, fire: 0.4375 },
  },
  hyper: {
    perf: { top: 270, acc: 2.9, a60: 1.6, g: 1.3, stop: 36 }, short: 'SPY Hypersport', cat: 'electric',
    name: 'SPY Hypersport', cls: ['Electric motorcycle', 'Elektrikli motosiklet'], price: 32000, blurb: ['An electric superbike: 200 hp, 235 Nm from the first metre, one gear and almost no sound. It charges itself a little whenever you close the throttle.', 'Elektrikli süper motosiklet: 200 beygir, ilk metreden 235 Nm, tek vites, neredeyse sessiz. Gazı her kestiğinde bataryasını biraz doldurur.'],
    mass: 305, rider: 75, lean: 55, edge: 55, agile: 1.0, turn: 3.0, kx: 0.31, drive: 'rwd', lsd: 0, com: 0.53, frontW: 0.51, idle: 0, red: 12400, limit: 13000, torque: [[1, 235], [6000, 235], [7500, 190], [10000, 143], [12400, 115], [13000, 60]],
    gears: [1], final: 5.37, rev: 1, shift: 0, elec: 1, regen: 42, grip: 1.36, peakF: 0.1, peakR: 0.1, spring: 2.5, dampr: 0.64, travel: 0.12, sF: road(2.4, 0.62, 0.12), sR: road(2.5, 0.62, 0.12), roll: 1, arb: 0, eI: 0.012, wI: 0.32,
    brake: 1640, bias: 0.72, steer: 0.45, cd: 0.38, lift: 0, tank: 20, cyl: 0, voice: { base: 1, rough: 0, tone: 1.6, turbo: 0 },
  },
};
// The first two machines get the numbers that only a motorcycle has.
export const MORE = { mt07: { cat: 'naked', com: 0.59, edge: 50, agile: 1.05, turn: 2.6, kx: 0.31, launch: 4800, sF: road(2.15, 0.5, 0.13), sR: road(2.35, 0.52, 0.13), perfA60: 2.2 }, duke: { cat: 'naked', com: 0.6, edge: 53, agile: 1.04, turn: 2.7, kx: 0.31, launch: 5200, slipper: 1, sF: road(2.35, 0.6, 0.125), sR: road(2.5, 0.62, 0.14), perfA60: 1.8 } };
export const CATS = {
  scooter: ['Scooter', 'Scooter'], moped: ['Moped', 'Moped'], cub: ['Cub', 'Cub'], naked: ['Naked', 'Naked'], sport: ['Sport', 'Sport'], super: ['Supersport', 'Supersport'], touring: ['Touring', 'Touring'], adv: ['Adventure', 'Adventure'], enduro: ['Enduro', 'Enduro'], mx: ['Motocross', 'Motokros'], cruiser: ['Cruiser', 'Cruiser'], electric: ['Electric', 'Elektrikli'],
};
/* What each machine left the factory with. abs 1 straight on, 2 in bends as well; tcs 1 plain, 2 knows the lean; wc wheelie control; ebc engine-brake control; qs quickshifter, 1 up, 2 both ways; cbs linked brakes;
   esp stability in bends; sus electronic dampers; rbw throttle by wire; cc cruise control; modes the driving modes on offer; dash 'tft', 'lcd', 'ana' dial, 'min' almost nothing */
export const MOTO_EQUIP = {
  vino: { cbs: 1, dash: 'ana', year: 2009 }, bravo: { dash: 'ana', year: 1977 }, cub: { dash: 'ana', year: 2012 }, mt07: { abs: 1, dash: 'tft', year: 2024 }, r3: { abs: 1, dash: 'lcd', year: 2017 },
  duke: { abs: 2, tcs: 2, wc: 1, ebc: 1, qs: 2, esp: 1, rbw: 1, cc: 1, modes: ['rain', 'city', 'sport', 'track', 'pers'], dash: 'tft', year: 2023 }, v4: { abs: 2, tcs: 2, wc: 2, ebc: 1, qs: 2, esp: 1, sus: 1, rbw: 1, modes: ['rain', 'city', 'sport', 'track', 'pers'], dash: 'tft', year: 2023 },
  ds200: { dash: 'lcd', year: 2021 }, dt125: { dash: 'ana', year: 1998 }, kx300: { dash: 'min', year: 2004 }, rod: { abs: 1, dash: 'ana', year: 2012 }, glide: { abs: 1, cbs: 1, cc: 1, dash: 'ana', year: 2013 },
  hyper: { abs: 2, tcs: 2, wc: 1, ebc: 1, esp: 1, sus: 1, rbw: 1, cc: 1, modes: ['rain', 'city', 'tour', 'sport', 'track', 'pers'], dash: 'tft', year: 2025 },
};
Object.assign(MOTO, BIKES_NEW); Object.assign(MOTO_EQUIP, BIKE_EQUIP_NEW);
const cost = (k) => MOTO[k]?.price ?? { mt07: 9500, duke: 24500 }[k];
export const BIKE_ORDER = ['bravo', 'cub', 'vino', 'dt125', 'ds200', 'r3', 'kx300', 'mt07', 'rod', 'glide', 'duke', 'v4', 'hyper', ...Object.keys(BIKES_NEW)].sort((a, b) => cost(a) - cost(b));
