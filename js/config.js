// Tunable constants: world size, graphics presets, vehicle catalogue and prices.
import { SHAPE } from './carData.js';
import './bikeData.js';
import { OWN_RIMS } from './lastik/adlar.js';
import { CARS_NEW } from './arrivals.js';
import { BIKE_ORDER, MORE, MOTO } from './motoData.js';

export const WORLD = 3072;            // world edge length in metres
export const HALF = WORLD / 2;
export const GRID = 512;              // terrain cells per side
export const CELL = WORLD / GRID;     // 6 m
export const CITY_Y = 10;             // city plateau height
export const BOUND = 1470;            // drivable limit

// Bilingual text. Every interface string is written once as L(english, turkish).
export const lang = { cur: 'en' };
export const L = (en, tr) => (lang.cur === 'tr' ? tr : en);

// `far` is the map for the long shadows of houses further off: points, and metres to each side of the player.
// `px` is the most picture pixels per layout pixel, `mp` the most megapixels, `lo` how far the adaptive scale may go down, `tk` the detail of painted textures.
export const QUALITY = {
  mini:   { px: 1.0,  mp: 1.1, lo: 0.75, tk: 1, shadow: 0,    far: null, msaa: 0, ao: false, ssr: false, bloom: true,  trees: 0.22, treeNear: 45,  grass: 0,     props: 120, view: 1100, traffic: 7,  peds: 7,  anis: 2,  mir: 0, rain: 500, reach: { near: 0.008, far: 0.024, at: 500 } },
  low:    { px: 1.5,  mp: 2.2, lo: 0.7,  tk: 1, shadow: 1024, shR: 36, far: null, msaa: 2, ao: false, ssr: false, bloom: true,  trees: 0.35, treeNear: 60,  grass: 0,     props: 170, view: 1500, traffic: 10, peds: 12, anis: 4,  mir: 1, rain: 900, reach: { near: 0.006, far: 0.018, at: 650 } },
  medium: { px: 2.0,  mp: 3.7, lo: 0.7,  tk: 2, shadow: 2048, far: [1024, 240], msaa: 4, ao: false, ssr: false, bloom: true,  trees: 0.6,  treeNear: 95,  grass: 0,     props: 260, view: 2200, traffic: 18, peds: 20, anis: 8,  mir: 2, rain: 1600, reach: { near: 0.0035, far: 0.01, at: 1000 } },
  high:   { px: 2.5,  mp: 5.6, lo: 0.75, tk: 2, shadow: 3072, far: [2048, 340], msaa: 4, ao: true,  ssr: true,  bloom: true,  trees: 0.85, treeNear: 140, grass: 9000,  props: 380, view: 3200, traffic: 28, peds: 34, anis: 16, mir: 3,  rain: 2600, reach: null },
  ultra:  { px: 4.0,  mp: 9.0, lo: 1,    tk: 3, shadow: 4096, far: [2048, 420], msaa: 4, ao: true,  ssr: true,  bloom: true,  trees: 1.0,  treeNear: 200, grass: 22000, props: 520, view: 4200, traffic: 40, peds: 48, anis: 16, mir: 4,  rain: 4000, reach: null },
};
export const TRAFFIC_DENSITY = { off: 0, low: 0.5, medium: 1, high: 1.5 };

// `perf` holds figures measured on a flat test pad: km/h, 0-100 seconds, lateral g, metres to stop from 100 km/h.
// Torque curves are [rpm, Nm] pairs. `trac` is extra pulling grip at the driven wheels: launch control and sticky tyres. Masses are kilograms. Wheelbase, track and wheel sizes come from the models themselves.
export const VEHICLES = {
  m3: {
    perf: { top: 267, acc: 4.9, g: 0.95, stop: 38 }, short: 'M3 E92',
    name: 'BMW M3 E92 Stance', cls: ['Coupé', 'Coupe'], price: 16500, blurb: ['A lowered E92 with the 4.0 V8 that sings to 8300 rpm.', 'Yere basık bir E92, 8300 devire kadar çığlık atan 4.0 V8.'],
    mass: 1655, drive: 'rwd', com: 0.47, frontW: 0.51, idle: 850, red: 8300, limit: 8450, torque: [[850, 230], [2000, 335], [3000, 370], [3900, 400], [6500, 385], [8300, 355]],
    gears: [4.06, 2.4, 1.58, 1.19, 1.0, 0.87], final: 3.85, rev: 3.7, shift: 0.2, trac: 1.14, grip: 1.1, peakF: 0.12, peakR: 0.125, spring: 2.15, dampr: 0.5, travel: 0.11, roll: 0.27, arb: 17000,
    brake: 7000, bias: 0.62, steer: 0.62, cd: 0.95, lift: -0.1, tank: 63, cyl: 8, voice: { base: 0.95, rough: 0.35, tone: 1.22, turbo: 0 },
  },
  m340: {
    perf: { top: 269, acc: 4.4, g: 0.92, stop: 40 }, short: 'M340i',
    name: 'BMW M340i xDrive', cls: ['Sports saloon', 'Spor sedan'], price: 28000, blurb: ['Six cylinders, four driven wheels, quick in any weather.', 'Altı silindir, dört çeker, her havada hızlı.'],
    mass: 1745, drive: 'awd', split: 0.36, lsd: 0.6, com: 0.5, frontW: 0.52, idle: 720, red: 6500, limit: 7000, torque: [[800, 250], [1500, 430], [1850, 500], [5000, 500], [5800, 453], [6500, 404]],
    gears: [5.25, 3.36, 2.17, 1.72, 1.32, 1.0, 0.82, 0.64], final: 2.81, rev: 3.7, shift: 0.16, grip: 1.05, peakF: 0.128, peakR: 0.124, spring: 1.75, dampr: 0.44, travel: 0.15, roll: 0.25, arb: 14000,
    brake: 7200, bias: 0.62, steer: 0.62, cd: 0.9, lift: 0, tank: 59, cyl: 6, voice: { base: 0.9, rough: 0.3, tone: 1.05, turbo: 0.45 },
  },
  cls: {
    perf: { top: 300, acc: 4.2, g: 0.91, stop: 40 }, short: 'CLS 63',
    name: 'Mercedes-Benz CLS 63 AMG', cls: ['Four-door coupé', 'Dört kapılı coupe'], price: 39000, blurb: ['A twin-turbo V8 sent to the rear wheels only.', 'Çift turbo V8, gücün hepsi arka tekerleklerde.'],
    mass: 1870, drive: 'rwd', com: 0.51, frontW: 0.53, idle: 650, red: 6400, limit: 6600, torque: [[750, 380], [1750, 720], [4000, 720], [5250, 720], [5700, 690], [6400, 600]],
    gears: [4.38, 2.86, 1.92, 1.37, 1.0, 0.82, 0.73], final: 2.65, rev: 3.4, shift: 0.18, trac: 1.42, grip: 1.05, peakF: 0.132, peakR: 0.136, spring: 1.65, dampr: 0.42, travel: 0.15, roll: 0.25, arb: 14000,
    brake: 7700, bias: 0.62, steer: 0.63, cd: 0.93, lift: 0.05, tank: 80, cyl: 8, voice: { base: 0.62, rough: 0.7, tone: 0.78, turbo: 0.3 },
  },
  cayenne: {
    perf: { top: 277, acc: 3.8, g: 0.94, stop: 40 }, short: 'Cayenne Turbo',
    name: 'Porsche Cayenne Turbo Coupé', cls: ['Coupé SUV', 'Coupe SUV'], price: 62000, blurb: ['Two tonnes that change direction like something much smaller.', 'İki tonluk ama çok daha küçükmüş gibi dönüyor.'],
    mass: 2200, drive: 'awd', split: 0.4, lsd: 0.7, com: 0.62, frontW: 0.56, idle: 650, red: 6700, limit: 6900, torque: [[700, 380], [1960, 770], [3000, 770], [4500, 770], [6000, 643], [6700, 540]],
    gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], final: 3.2, rev: 3.3, shift: 0.15, grip: 1.07, peakF: 0.132, peakR: 0.128, spring: 1.75, dampr: 0.48, travel: 0.2, roll: 0.26, arb: 24000,
    brake: 10800, bias: 0.61, steer: 0.62, cd: 1.2, lift: -0.05, tank: 90, cyl: 8, offroad: 0.4, voice: { base: 0.68, rough: 0.45, tone: 0.86, turbo: 0.45 },
  },
  rs7: {
    perf: { top: 303, acc: 3.6, g: 0.98, stop: 38 }, short: 'RS7',
    name: 'Audi RS7 Sportback', cls: ['Fast liftback', 'Hızlı liftback'], price: 78000, blurb: ['Six hundred horses, quattro grip and a huge boot.', 'Altı yüz beygir, quattro tutunuşu ve kocaman bir bagaj.'],
    mass: 2065, drive: 'awd', split: 0.4, lsd: 0.8, com: 0.53, frontW: 0.55, idle: 650, red: 6700, limit: 6900, torque: [[700, 400], [2050, 800], [3000, 800], [4500, 800], [6000, 702], [6700, 600]],
    gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], final: 3.08, rev: 3.3, shift: 0.15, grip: 1.12, peakF: 0.13, peakR: 0.125, spring: 1.8, dampr: 0.46, travel: 0.14, roll: 0.26, arb: 19000,
    brake: 9700, bias: 0.62, steer: 0.62, cd: 0.98, lift: -0.1, tank: 73, cyl: 8, voice: { base: 0.64, rough: 0.55, tone: 0.88, turbo: 0.5 },
  },
  g63: {
    perf: { top: 238, acc: 4.5, g: 0.88, stop: 46 }, short: 'G 63',
    name: 'Mercedes-AMG G 63', cls: ['Off-roader', 'Arazi aracı'], price: 95000, blurb: ['A brick with a V8. Goes anywhere, loudly.', 'V8 takılmış bir tuğla. Her yere gider, gürültüyle.'],
    mass: 2560, drive: 'awd', split: 0.4, lsd: 1, com: 0.8, frontW: 0.53, idle: 650, red: 6500, limit: 6700, torque: [[700, 420], [1800, 760], [2500, 850], [3500, 850], [5000, 790], [6500, 610]],
    gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, 0.86, 0.72, 0.6], final: 3.3, rev: 4.8, shift: 0.2, grip: 0.96, peakF: 0.15, peakR: 0.145, spring: 1.5, dampr: 0.46, travel: 0.26, roll: 0.26, arb: 30000,
    brake: 13200, bias: 0.6, steer: 0.62, cd: 2.05, lift: 0.05, tank: 100, cyl: 8, offroad: 0.62, voice: { base: 0.58, rough: 0.8, tone: 0.74, turbo: 0.3 },
  },
  m4: {
    perf: { top: 299, acc: 3.9, g: 1.09, stop: 34 }, short: 'M4 CSL',
    name: 'BMW M4 CSL', cls: ['Track coupé', 'Pist coupe'], price: 110000, blurb: ['Lighter, stiffer, angrier. 550 hp on the rear axle.', 'Daha hafif, daha sert, daha öfkeli. Arka aksta 550 beygir.'],
    mass: 1640, drive: 'rwd', com: 0.46, frontW: 0.53, idle: 850, red: 7200, limit: 7400, torque: [[850, 320], [2000, 570], [2750, 650], [5950, 650], [6250, 619], [7200, 530]],
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, rev: 3.5, shift: 0.1, trac: 1.26, grip: 1.26, peakF: 0.112, peakR: 0.12, spring: 2.3, dampr: 0.53, travel: 0.11, roll: 0.29, arb: 22000,
    brake: 8300, bias: 0.61, steer: 0.6, cd: 0.98, lift: -0.6, tank: 59, cyl: 6, voice: { base: 0.98, rough: 0.45, tone: 1.15, turbo: 0.6 },
  },
  rs6: {
    perf: { top: 326, acc: 3.3, g: 1.02, stop: 37 }, short: 'RS6-R',
    name: 'ABT Audi RS6-R', cls: ['Super estate', 'Süper station'], price: 125000, blurb: ['The family car with 740 horsepower.', '740 beygirlik aile arabası.'],
    mass: 2085, drive: 'awd', split: 0.4, lsd: 0.9, com: 0.54, frontW: 0.55, idle: 650, red: 6800, limit: 7000, torque: [[700, 440], [2100, 920], [3000, 920], [4700, 920], [6000, 866], [6800, 720]],
    gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], final: 3.08, rev: 3.3, shift: 0.13, grip: 1.16, peakF: 0.126, peakR: 0.122, spring: 2, dampr: 0.5, travel: 0.12, roll: 0.27, arb: 23000,
    brake: 10200, bias: 0.62, steer: 0.62, cd: 1.0, lift: -0.2, tank: 73, cyl: 8, voice: { base: 0.62, rough: 0.65, tone: 0.92, turbo: 0.6 },
  },
  gls: {
    perf: { top: 262, acc: 5.0, g: 0.84, stop: 47 }, short: 'Maybach GLS',
    name: 'Mercedes-Maybach GLS 600', cls: ['Luxury SUV', 'Lüks SUV'], price: 135000, blurb: ['Three rows of silence on air suspension.', 'Havalı süspansiyon üzerinde üç sıra sessizlik.'],
    mass: 2785, drive: 'awd', split: 0.44, lsd: 0.4, com: 0.74, frontW: 0.53, idle: 600, red: 6500, limit: 6600, torque: [[650, 400], [1700, 650], [2500, 730], [4500, 730], [6000, 652], [6500, 560]],
    gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, 0.86, 0.72, 0.6], final: 3.27, rev: 4.8, shift: 0.24, grip: 0.95, peakF: 0.15, peakR: 0.146, spring: 1.25, dampr: 0.44, travel: 0.25, roll: 0.24, arb: 30000,
    brake: 13500, bias: 0.6, steer: 0.62, cd: 1.35, lift: 0.05, tank: 90, cyl: 8, offroad: 0.42, voice: { base: 0.6, rough: 0.22, tone: 0.76, turbo: 0.2 },
  },
  spyder: {
    perf: { top: 294, acc: 3.6, g: 1.12, stop: 33 }, short: '718 RS',
    name: 'Porsche 718 Spyder RS', cls: ['Mid-engined roadster', 'Ortadan motorlu roadster'], price: 150000, blurb: ['The GT3 engine behind your ears, to 9000 rpm.', 'Kulağının arkasında GT3 motoru, 9000 devire kadar.'],
    mass: 1410, drive: 'rwd', com: 0.42, frontW: 0.42, idle: 950, red: 9000, limit: 9150, torque: [[950, 250], [3000, 370], [5000, 425], [6300, 450], [8400, 418], [9000, 385]],
    gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], final: 4.17, rev: 3.4, shift: 0.08, grip: 1.3, peakF: 0.11, peakR: 0.12, spring: 2.4, dampr: 0.55, travel: 0.105, roll: 0.3, arb: 19000,
    brake: 7400, bias: 0.57, steer: 0.58, cd: 0.92, lift: -0.55, tank: 64, cyl: 6, voice: { base: 1.12, rough: 0.28, tone: 1.42, turbo: 0 },
  },
  m5: {
    perf: { top: 322, acc: 3.4, g: 1.03, stop: 38 }, short: 'M5 G90',
    name: 'BMW M5 G90', cls: ['Super saloon', 'Süper sedan'], price: 170000, blurb: ['A V8 and an electric motor: 727 hp, 1000 Nm.', 'V8 ve elektrik motoru birlikte: 727 beygir, 1000 Nm.'],
    mass: 2435, drive: 'awd', split: 0.36, lsd: 1, com: 0.5, frontW: 0.51, idle: 700, red: 7200, limit: 7400, torque: [[700, 700], [1800, 1000], [3500, 1000], [5400, 945], [6500, 786], [7200, 640]],
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, rev: 3.5, shift: 0.1, grip: 1.18, peakF: 0.12, peakR: 0.122, spring: 2.05, dampr: 0.51, travel: 0.12, roll: 0.28, arb: 27000,
    brake: 12100, bias: 0.6, steer: 0.61, cd: 1.0, lift: -0.3, tank: 60, cyl: 8, voice: { base: 0.66, rough: 0.6, tone: 1.0, turbo: 0.55 },
  },
  s: {
    perf: { top: 329, acc: 3.7, g: 1.01, stop: 41 }, short: 'Brabus 850',
    name: 'Mercedes S-Class Brabus 850', cls: ['Tuned limousine', 'Modifiyeli limuzin'], price: 210000, blurb: ['The back seat of a jet with 850 horsepower up front.', 'Önünde 850 beygir olan bir jetin arka koltuğu.'],
    mass: 2330, drive: 'awd', split: 0.38, lsd: 1, com: 0.52, frontW: 0.53, idle: 650, red: 6300, limit: 6500, torque: [[650, 560], [2000, 1050], [2900, 1150], [4500, 1150], [5500, 1085], [6300, 900]],
    gears: [5.35, 3.24, 2.25, 1.64, 1.21, 1.0, 0.86, 0.72, 0.6], final: 2.82, rev: 4.8, shift: 0.14, grip: 1.14, peakF: 0.128, peakR: 0.124, spring: 1.75, dampr: 0.5, travel: 0.13, roll: 0.27, arb: 24000,
    brake: 12200, bias: 0.61, steer: 0.63, cd: 1.12, lift: -0.15, tank: 76, cyl: 8, voice: { base: 0.56, rough: 0.5, tone: 0.84, turbo: 0.55 },
  },
  c7: {
    perf: { top: 294, acc: 3.9, g: 1.05, stop: 36 }, short: 'Corvette C7',
    name: 'Chevrolet Corvette C7 Stingray', cls: ['American sports car', 'Amerikan spor araba'], price: 82000, blurb: ['A 6.2-litre V8 with no turbo, 460 hp on the rear wheels and a gearstick to go with it.', 'Turbosuz 6,2 litrelik V8, arka tekerleklerde 460 beygir ve yanında elle değişen vites.'],
    mass: 1575, drive: 'rwd', com: 0.44, frontW: 0.5, idle: 650, red: 6600, limit: 6700, torque: [[650, 390], [1500, 470], [3000, 545], [4000, 600], [4600, 624], [5400, 590], [6000, 546], [6600, 480]],
    gears: [2.97, 2.07, 1.43, 1.0, 0.76, 0.6, 0.5], final: 3.7, rev: 2.9, shift: 0.16, trac: 1.2, grip: 1.18, peakF: 0.116, peakR: 0.122, spring: 2.15, dampr: 0.52, travel: 0.115, roll: 0.28, arb: 21000,
    brake: 7900, bias: 0.59, steer: 0.6, cd: 0.86, lift: -0.25, tank: 70, cyl: 8, voice: { base: 0.6, rough: 0.78, tone: 0.82, turbo: 0 },
  },
  e46: {
    perf: { top: 260, acc: 5.2, g: 0.97, stop: 39 }, short: 'M3 E46',
    name: 'BMW M3 E46', cls: ['Coupé classic', 'Klasik kupe'], price: 19000, blurb: ['A 3.2-litre straight six that revs to 8000, a manual gearbox and nothing in between.', '8000 devir çeviren 3,2 litrelik sıra altı, düz vites ve arada hiçbir şey yok.'],
    mass: 1570, drive: 'rwd', com: 0.46, frontW: 0.5, idle: 850, red: 8000, limit: 8150, torque: [[850, 210], [2000, 290], [3000, 325], [4900, 365], [6500, 350], [7900, 305]],
    gears: [4.23, 2.53, 1.67, 1.23, 1.0, 0.83], final: 3.62, rev: 3.5, shift: 0.22, trac: 1.12, grip: 1.12, peakF: 0.12, peakR: 0.126, spring: 2.05, dampr: 0.5, travel: 0.12, roll: 0.28, arb: 16500,
    brake: 7000, bias: 0.61, steer: 0.62, cd: 0.86, lift: -0.08, tank: 63, cyl: 6, voice: { base: 1.02, rough: 0.4, tone: 1.3, turbo: 0 },
  },
  ae86: {
    perf: { top: 197, acc: 8.2, g: 0.91, stop: 40 }, short: 'AE86',
    name: 'Toyota AE86 Sprinter Trueno', cls: ['Drift classic', 'Drift klasiği'], price: 14000, blurb: ['Under a tonne, rear-wheel drive and pop-up headlamps. Every drifter starts here.', 'Bir tonun altında, arkadan itişli ve farları açılır. Her driftçi buradan başlar.'],
    mass: 1010, drive: 'rwd', com: 0.44, frontW: 0.53, idle: 850, red: 7700, limit: 7850, torque: [[850, 86], [2000, 112], [3200, 130], [5200, 149], [6600, 138], [7600, 118]],
    gears: [3.587, 2.022, 1.384, 1.0, 0.861], final: 4.3, rev: 4.2, shift: 0.22, trac: 1.05, grip: 1.03, peakF: 0.13, peakR: 0.14, spring: 1.95, dampr: 0.5, travel: 0.13, roll: 0.3, arb: 9500,
    brake: 4300, bias: 0.62, steer: 0.68, cd: 0.8, lift: 0, tank: 50, cyl: 4, voice: { base: 1.15, rough: 0.62, tone: 1.2, turbo: 0 },
  },
  pgt: {
    perf: { top: 207, acc: 7.8, g: 0.87, stop: 41 }, short: 'Punto GT',
    name: 'Fiat Punto GT', cls: ['Turbo hatchback', 'Turbo hatchback'], price: 6500, blurb: ['A 1.4 turbo in a car that weighs a tonne. The cheapest way into a race.', 'Bir tonluk arabada 1,4 turbo. Yarışa girmenin en ucuz yolu.'],
    mass: 1060, drive: 'fwd', com: 0.48, frontW: 0.63, idle: 850, red: 6500, limit: 6650, torque: [[850, 90], [2000, 170], [3000, 208], [4200, 200], [5750, 165], [6500, 135]],
    gears: [3.909, 2.158, 1.48, 1.121, 0.902], final: 3.35, rev: 3.2, shift: 0.24, trac: 1.12, grip: 1.0, peakF: 0.128, peakR: 0.125, spring: 1.85, dampr: 0.48, travel: 0.14, roll: 0.32, arb: 9000,
    brake: 4300, bias: 0.68, steer: 0.62, cd: 0.7, lift: 0.02, tank: 47, cyl: 4, voice: { base: 0.95, rough: 0.7, tone: 1.02, turbo: 0.7 },
  },
  astra: {
    perf: { top: 218, acc: 8, g: 0.92, stop: 40 }, short: 'Astra GTC',
    name: 'Opel Astra GTC', cls: ['Sports hatchback', 'Spor hatchback'], price: 13500, blurb: ['Coupé lines, five seats and a 180 hp 1.6 turbo.', 'Kupe çizgileri, beş koltuk ve 180 beygirlik 1.6 turbo.'],
    mass: 1470, drive: 'fwd', com: 0.48, frontW: 0.61, idle: 800, red: 6500, limit: 6650, torque: [[800, 120], [1700, 215], [2200, 235], [5400, 230], [6000, 205], [6500, 170]],
    gears: [3.82, 2.16, 1.475, 1.067, 0.875, 0.744], final: 3.94, rev: 3.0, shift: 0.22, trac: 1.14, grip: 1.05, peakF: 0.124, peakR: 0.12, spring: 1.95, dampr: 0.5, travel: 0.13, roll: 0.3, arb: 14500,
    brake: 6200, bias: 0.66, steer: 0.6, cd: 0.78, lift: 0, tank: 56, cyl: 4, voice: { base: 0.82, rough: 0.6, tone: 0.95, turbo: 0.55 },
  },
  p930: {
    perf: { top: 248, acc: 5.6, g: 0.95, stop: 38 }, short: '911 Turbo',
    name: 'Porsche 911 Turbo (930)', cls: ['Rear-engined classic', 'Arkadan motorlu klasik'], price: 88000, blurb: ['A 1975 legend: engine behind the axle, one big turbo and a tail that bites.', '1975 efsanesi: motor arka aksın gerisinde, tek büyük turbo ve affetmeyen bir kuyruk.'],
    mass: 1230, drive: 'rwd', com: 0.44, frontW: 0.39, idle: 900, red: 6700, limit: 6850, torque: [[900, 170], [2200, 215], [3200, 300], [4000, 343], [5500, 330], [6700, 262]],
    gears: [2.25, 1.304, 0.893, 0.656], final: 4.22, rev: 2.9, shift: 0.26, trac: 1.2, grip: 1.1, peakF: 0.12, peakR: 0.124, spring: 2.1, dampr: 0.5, travel: 0.115, roll: 0.26, arb: 12500,
    brake: 5400, bias: 0.55, steer: 0.62, cd: 0.8, lift: 0, tank: 80, cyl: 6, voice: { base: 0.8, rough: 0.62, tone: 1.05, turbo: 0.75 },
  },
  r34: {
    perf: { top: 264, acc: 4.4, g: 1.02, stop: 36 }, short: 'R34 GT-R',
    name: 'Nissan Skyline R34 GT-R', cls: ['Japanese legend', 'Japon efsanesi'], price: 74000, blurb: ['A twin-turbo straight six, four driven wheels and the display every kid wanted in the dashboard.', 'Çift turbolu sıra altı, dört çeker ve her çocuğun gösterge panelinde istediği o ekran.'],
    mass: 1560, drive: 'awd', split: 0.3, com: 0.45, frontW: 0.55, idle: 950, red: 8000, limit: 8200, torque: [[950, 190], [2400, 290], [3600, 395], [4400, 420], [6000, 400], [7000, 350], [8000, 285]],
    gears: [3.827, 2.36, 1.685, 1.312, 1.0, 0.793], final: 3.545, rev: 3.1, shift: 0.18, grip: 1.17, peakF: 0.118, peakR: 0.122, spring: 2.15, dampr: 0.52, travel: 0.115, roll: 0.28, arb: 17500,
    brake: 7200, bias: 0.61, steer: 0.6, cd: 0.86, lift: -0.25, tank: 65, cyl: 6, voice: { base: 0.92, rough: 0.45, tone: 1.2, turbo: 0.85 },
  },
  p570: {
    perf: { top: 319, acc: 2.9, g: 1.14, stop: 33 }, short: '570S',
    name: 'McLaren 570S Coupé', cls: ['Mid-engined supercar', 'Ortadan motorlu süper spor'], price: 155000, blurb: ['A carbon tub, doors that swing up and 570 hp behind the seats.', 'Karbon gövde, yukarı açılan kapılar ve koltukların arkasında 570 beygir.'],
    mass: 1440, drive: 'rwd', com: 0.4, frontW: 0.43, idle: 900, red: 8200, limit: 8500, torque: [[900, 260], [2200, 430], [3500, 560], [5000, 600], [6500, 600], [7500, 534], [8300, 450]],
    gears: [3.98, 2.61, 1.91, 1.48, 1.16, 0.91, 0.69], final: 3.31, rev: 3.6, shift: 0.07, trac: 1.3, grip: 1.33, peakF: 0.11, peakR: 0.118, spring: 2.35, dampr: 0.55, travel: 0.1, roll: 0.3, arb: 21000,
    brake: 8000, bias: 0.57, steer: 0.58, cd: 0.84, lift: -0.55, tank: 72, cyl: 8, voice: { base: 0.88, rough: 0.42, tone: 1.25, turbo: 0.5 },
  },
  sl3: {
    perf: { top: 225, acc: 6.4, g: 0.86, stop: 41 }, short: '300 SL',
    name: 'Mercedes-Benz 300 SL', cls: ['Gullwing classic', 'Martı kanatlı klasik'], price: 210000, blurb: ['1955, a fuel-injected straight six and doors that open to the sky.', '1955 model, enjeksiyonlu sıralı altı silindir ve göğe açılan kapılar.'],
    mass: 1310, drive: 'rwd', com: 0.46, frontW: 0.49, idle: 800, red: 6400, limit: 6600, torque: [[800, 150], [2000, 215], [3500, 260], [4600, 280], [5800, 262], [6400, 235]],
    gears: [3.34, 1.97, 1.385, 1.0], final: 3.64, rev: 2.8, shift: 0.3, trac: 1.1, grip: 1.0, peakF: 0.128, peakR: 0.13, spring: 1.75, dampr: 0.46, travel: 0.13, roll: 0.34, arb: 8500,
    brake: 5000, bias: 0.6, steer: 0.6, cd: 0.62, lift: 0.03, tank: 130, cyl: 6, voice: { base: 0.8, rough: 0.6, tone: 1.02, turbo: 0 },
  },
  mini: {
    perf: { top: 156, acc: 9.8, g: 0.85, stop: 41 }, short: 'Mini Cooper',
    name: 'Mini Cooper S (1968)', cls: ['Classic small car', 'Klasik küçük araba'], price: 9500, blurb: ['Ten-inch wheels, twin carburettors and 650 kilos. Corners like a go-kart.', 'On inçlik jantlar, çift karbüratör ve 650 kilo. Virajda go-kart gibi.'],
    mass: 670, drive: 'fwd', com: 0.44, frontW: 0.62, idle: 900, red: 6500, limit: 6700, torque: [[900, 72], [2000, 98], [3000, 108], [4500, 103], [5800, 92], [6500, 78]],
    gears: [3.2, 1.92, 1.357, 1.0], final: 3.44, rev: 3.3, shift: 0.26, trac: 1.08, grip: 0.98, peakF: 0.13, peakR: 0.126, spring: 2.0, dampr: 0.5, travel: 0.1, roll: 0.26, arb: 5200,
    brake: 2650, bias: 0.68, steer: 0.62, cd: 0.95, lift: 0.02, tank: 25, cyl: 4, voice: { base: 1.05, rough: 0.72, tone: 1.06, turbo: 0 },
  },
  nsx: {
    perf: { top: 262, acc: 5.5, g: 1, stop: 38 }, short: 'NSX',
    name: 'Honda NSX (1990)', cls: ['Mid-engined classic', 'Ortadan motorlu klasik'], price: 92000, blurb: ['An aluminium body, pop-up lamps and a V6 that sings to 8000 rpm.', 'Alüminyum gövde, açılır farlar ve 8000 devire kadar bağıran bir V6.'],
    mass: 1365, drive: 'rwd', com: 0.42, frontW: 0.42, idle: 850, red: 8000, limit: 8200, torque: [[850, 170], [2000, 225], [3500, 258], [5400, 284], [6500, 276], [7300, 266], [8000, 232]],
    gears: [3.07, 1.727, 1.23, 0.967, 0.771], final: 4.06, rev: 3.4, shift: 0.2, trac: 1.2, grip: 1.14, peakF: 0.12, peakR: 0.124, spring: 2.1, dampr: 0.52, travel: 0.11, roll: 0.28, arb: 14500,
    brake: 6100, bias: 0.58, steer: 0.6, cd: 0.7, lift: 0, tank: 70, cyl: 6, voice: { base: 0.92, rough: 0.5, tone: 1.18, turbo: 0 },
  },
  giulia: {
    perf: { top: 180, acc: 10, g: 0.88, stop: 41 }, short: 'Giulia GT',
    name: 'Alfa Romeo Giulia Sprint GT (1965)', cls: ['Classic coupé', 'Klasik kupe'], price: 27000, blurb: ['A twin-cam 1.6 with two double carburettors, a wooden wheel and tan leather. The sound alone is worth it.', 'Çift eksantrikli 1.6, iki çift boğazlı karbüratör, ahşap direksiyon ve taba deri. Yalnız sesi bile yeter.'],
    mass: 1020, drive: 'rwd', com: 0.45, frontW: 0.54, idle: 800, red: 6500, limit: 6700, torque: [[800, 95], [2000, 128], [3000, 139], [4500, 134], [6000, 122], [6600, 104]],
    gears: [3.3, 1.99, 1.35, 1.0, 0.86], final: 4.1, rev: 3.6, shift: 0.24, trac: 1.05, grip: 1.0, peakF: 0.128, peakR: 0.132, spring: 1.8, dampr: 0.47, travel: 0.13, roll: 0.34, arb: 8000,
    brake: 4400, bias: 0.62, steer: 0.64, cd: 0.8, lift: 0.02, tank: 46, cyl: 4, voice: { base: 1.05, rough: 0.5, tone: 1.2, turbo: 0 },
  },
  f500: {
    perf: { top: 122, acc: 24, g: 0.8, stop: 42 }, short: 'Fiat 500',
    name: 'Fiat 500 (1968)', cls: ['Classic city car', 'Klasik şehir arabası'], price: 7000, blurb: ['Three metres long, half a tonne, a two-cylinder in the tail tuned to 28 hp. Parks anywhere.', 'Üç metre boy, yarım ton ağırlık ve arkada 28 beygire çıkarılmış iki silindir. Her yere park eder.'],
    mass: 540, drive: 'rwd', com: 0.44, frontW: 0.42, idle: 700, red: 5800, limit: 6000, torque: [[700, 30], [2000, 43], [3500, 46], [4500, 43], [5500, 36], [6000, 28]],
    gears: [3.7, 2.067, 1.3, 0.875], final: 5.125, rev: 2.8, shift: 0.3, trac: 1.05, grip: 0.92, peakF: 0.135, peakR: 0.138, spring: 1.8, dampr: 0.48, travel: 0.11, roll: 0.32, arb: 3200,
    brake: 2000, bias: 0.62, steer: 0.62, cd: 0.62, lift: 0.02, tank: 22, cyl: 2, voice: { base: 0.9, rough: 0.95, tone: 1.0, turbo: 0 },
  },
  mx5: {
    perf: { top: 195, acc: 8.8, g: 0.93, stop: 39 }, short: 'MX-5',
    name: 'Mazda MX-5 (NA)', cls: ['Roadster', 'Üstü açık roadster'], price: 12500, blurb: ['Under a tonne, rear-wheel drive, no roof and lamps that wink. Slow has never been this much fun.', 'Bir tonun altında, arkadan itişli, tavansız ve göz kırpan farlı. Yavaş gitmek hiç bu kadar keyifli olmamıştı.'],
    mass: 990, drive: 'rwd', com: 0.42, frontW: 0.51, idle: 850, red: 7000, limit: 7200, torque: [[850, 88], [2000, 115], [3500, 128], [5500, 137], [6500, 125], [7200, 103]],
    gears: [3.136, 1.888, 1.33, 1.0, 0.814], final: 4.3, rev: 4.0, shift: 0.2, trac: 1.06, grip: 1.06, peakF: 0.126, peakR: 0.132, spring: 1.95, dampr: 0.5, travel: 0.125, roll: 0.3, arb: 9500,
    brake: 4500, bias: 0.61, steer: 0.68, cd: 0.72, lift: 0.01, tank: 45, cyl: 4, voice: { base: 1.08, rough: 0.55, tone: 1.15, turbo: 0 },
  },
  beetle: {
    perf: { top: 127, acc: 20, g: 0.8, stop: 42 }, short: 'Vosvos',
    name: 'Volkswagen Beetle (Vosvos)', cls: ['People\'s classic', 'Halkın klasiği'], price: 8500, blurb: ['Air-cooled flat four in the tail, luggage in the nose. Everybody waves.', 'Hava soğutmalı boksör motor arkada, bagaj önde. Gören herkes el sallar.'],
    mass: 830, drive: 'rwd', com: 0.5, frontW: 0.42, idle: 750, red: 4600, limit: 4900, torque: [[750, 62], [1500, 82], [2400, 90], [3500, 84], [4200, 70], [4900, 48]],
    gears: [3.8, 2.06, 1.26, 0.89], final: 4.6, rev: 2.3, shift: 0.32, trac: 1.05, grip: 0.92, peakF: 0.135, peakR: 0.138, spring: 1.65, dampr: 0.45, travel: 0.14, roll: 0.38, arb: 4500,
    brake: 3000, bias: 0.6, steer: 0.6, cd: 0.98, lift: 0.04, tank: 40, cyl: 4, voice: { base: 0.72, rough: 0.9, tone: 0.92, turbo: 0 },
  },
  civic: {
    perf: { top: 212, acc: 7.8, g: 0.94, stop: 38 }, short: 'Civic',
    name: 'Honda Civic Sedan', cls: ['Family saloon', 'Aile sedanı'], price: 24000, blurb: ['A 1.5 turbo with 182 hp, a big boot and the best-known face on Turkish roads.', '182 beygirlik 1.5 turbo, geniş bagaj ve Türkiye yollarının en tanıdık yüzü.'],
    mass: 1320, drive: 'fwd', com: 0.48, frontW: 0.61, idle: 750, red: 6500, limit: 6650, torque: [[750, 125], [1700, 240], [3000, 240], [5000, 238], [5500, 232], [6500, 168]],
    gears: [3.643, 2.08, 1.361, 1.024, 0.83, 0.686], final: 4.105, rev: 3.1, shift: 0.2, trac: 1.14, grip: 1.07, peakF: 0.122, peakR: 0.12, spring: 1.95, dampr: 0.5, travel: 0.13, roll: 0.3, arb: 14500,
    brake: 6000, bias: 0.65, steer: 0.62, cd: 0.8, lift: 0, tank: 47, cyl: 4, voice: { base: 0.86, rough: 0.55, tone: 1.0, turbo: 0.5 },
  },
  ken: {
    perf: { top: 200, acc: 8.4, g: 0.92, stop: 40 }, short: 'Kenmeri',
    name: 'Nissan Skyline 2000 GT-R (Kenmeri)', cls: ['Japanese legend', 'Japon efsanesi'], price: 69000, blurb: ['1973, a 24-valve racing six and triple carburettors. Fewer than two hundred were ever made.', '1973 model, 24 supaplı yarış altılısı ve üç çift karbüratör. İki yüzden az üretildi.'],
    mass: 1180, drive: 'rwd', com: 0.46, frontW: 0.56, idle: 900, red: 7500, limit: 7700, torque: [[900, 112], [2500, 145], [4000, 165], [5600, 177], [7000, 160], [7700, 136]],
    gears: [2.957, 1.858, 1.311, 1.0, 0.852], final: 4.444, rev: 3.6, shift: 0.24, trac: 1.12, grip: 1.05, peakF: 0.126, peakR: 0.13, spring: 1.95, dampr: 0.5, travel: 0.125, roll: 0.32, arb: 11000,
    brake: 5000, bias: 0.62, steer: 0.62, cd: 0.88, lift: 0.02, tank: 100, cyl: 6, voice: { base: 1.0, rough: 0.5, tone: 1.3, turbo: 0 },
  },
  z280: {
    perf: { top: 204, acc: 7.9, g: 0.96, stop: 39 }, short: '280Z',
    name: 'Datsun 280Z', cls: ['Long-nose classic', 'Uzun burunlu klasik'], price: 32000, blurb: ['A straight six under a bonnet that never ends, wide wheels and a spoiler. Made for the coast road.', 'Bitmek bilmeyen kaputun altında sıra altı, geniş jantlar ve spoyler. Sahil yolu için yapılmış.'],
    mass: 1290, drive: 'rwd', com: 0.44, frontW: 0.52, idle: 750, red: 6200, limit: 6400, torque: [[750, 155], [2000, 212], [3500, 232], [4400, 230], [5600, 206], [6400, 162]],
    gears: [3.321, 2.077, 1.308, 1.0, 0.864], final: 3.545, rev: 3.0, shift: 0.24, trac: 1.12, grip: 1.09, peakF: 0.122, peakR: 0.128, spring: 2.0, dampr: 0.5, travel: 0.12, roll: 0.3, arb: 12500,
    brake: 5300, bias: 0.61, steer: 0.62, cd: 0.83, lift: 0, tank: 65, cyl: 6, voice: { base: 0.88, rough: 0.55, tone: 1.12, turbo: 0 },
  },
  passat: {
    perf: { top: 236, acc: 6.8, g: 0.87, stop: 42 }, short: 'Passat',
    name: 'Volkswagen Passat 2.0 TSI', cls: ['Family saloon', 'Aile sedanı'], price: 21000, blurb: ['Quiet, roomy and quicker than it looks.', 'Sessiz, geniş ve göründüğünden hızlı.'],
    mass: 1490, drive: 'fwd', lsd: 0.4, com: 0.54, frontW: 0.6, idle: 750, red: 6400, limit: 6600, torque: [[750, 190], [1500, 350], [3000, 350], [4400, 350], [5400, 300], [6400, 235]],
    gears: [3.46, 2.15, 1.46, 1.08, 0.85, 0.7], final: 4.06, rev: 3.99, shift: 0.17, grip: 0.98, peakF: 0.138, peakR: 0.13, spring: 1.6, dampr: 0.42, travel: 0.16, roll: 0.25, arb: 12000,
    brake: 6200, bias: 0.66, steer: 0.62, cd: 0.86, lift: 0.05, tank: 66, cyl: 4, voice: { base: 0.86, rough: 0.28, tone: 0.92, turbo: 0.35 },
  },
  golf: {
    perf: { top: 369, acc: 2.5, g: 1.3, stop: 33 }, short: 'Golf R',
    name: 'Volkswagen Golf 8 R', cls: ['Admin special', 'Yönetici özel'], price: 240000, admin: true, blurb: ['An 860 hp one-off on the 4Motion chassis. Only an admin can put it in the garage.', '4Motion altyapısında 860 beygirlik özel yapım. Garaja yalnızca yönetici koyabilir.'],
    mass: 1510, drive: 'awd', split: 0.44, lsd: 1, com: 0.4, frontW: 0.55, idle: 850, red: 8000, limit: 8250, torque: [[850, 380], [2200, 820], [3200, 1040], [5400, 1040], [6400, 940], [8000, 700]],
    gears: [3.9, 2.6, 1.86, 1.42, 1.13, 0.92, 0.74], final: 3.42, rev: 3.8, shift: 0.06, grip: 1.42, peakF: 0.112, peakR: 0.114, spring: 2.35, dampr: 0.55, travel: 0.12, roll: 0.3, arb: 26000,
    brake: 11200, bias: 0.62, steer: 0.62, cd: 0.8, lift: -0.42, tank: 55, cyl: 4, voice: { base: 0.84, rough: 0.62, tone: 1.12, turbo: 0.9 },
  },
  golfb: {
    perf: { top: 379, acc: 2.4, g: 1.34, stop: 32 }, short: 'Golf R Black',
    name: 'Volkswagen Golf 8 R Black Edition', cls: ['Admin special', 'Yönetici özel'], price: 280000, admin: true, blurb: ['The same one-off in black, with 920 hp. Nothing in the city is quicker.', 'Aynı özel yapımın siyahı, 920 beygirle. Şehirde ondan hızlısı yok.'],
    mass: 1490, drive: 'awd', split: 0.44, lsd: 1, com: 0.39, frontW: 0.55, idle: 850, red: 8200, limit: 8450, torque: [[850, 400], [2200, 860], [3200, 1100], [5500, 1100], [6600, 980], [8200, 740]],
    gears: [3.9, 2.6, 1.86, 1.42, 1.13, 0.92, 0.74], final: 3.42, rev: 3.8, shift: 0.05, grip: 1.45, peakF: 0.112, peakR: 0.114, spring: 2.4, dampr: 0.56, travel: 0.12, roll: 0.3, arb: 27000,
    brake: 11600, bias: 0.62, steer: 0.62, cd: 0.8, lift: -0.45, tank: 55, cyl: 4, voice: { base: 0.8, rough: 0.7, tone: 1.14, turbo: 1 },
  },
  e60: {
    perf: { top: 351, acc: 3.2, g: 1.14, stop: 36 }, short: 'M5 E60',
    name: 'BMW M5 E60 V10', cls: ['Admin special', 'Yönetici özel'], price: 260000, admin: true, blurb: ['The five-litre V10 with a supercharger on top: 800 hp, all of it on the rear wheels. Only an admin can put it in the garage.', 'Beş litrelik V10 motor, üstünde kompresör: 800 beygir, hepsi arka tekerleklerde. Garaja yalnızca yönetici koyabilir.'],
    mass: 1800, drive: 'rwd', lsd: 1, com: 0.45, frontW: 0.52, idle: 850, red: 8250, limit: 8500, torque: [[850, 330], [2000, 520], [3500, 660], [5000, 760], [6200, 800], [7500, 748], [8250, 660]],
    gears: [3.99, 2.65, 1.81, 1.39, 1.16, 1.0, 0.83], final: 3.45, rev: 3.6, shift: 0.07, trac: 1.3, grip: 1.3, peakF: 0.114, peakR: 0.12, spring: 2.15, dampr: 0.52, travel: 0.125, roll: 0.28, arb: 23000,
    brake: 10200, bias: 0.61, steer: 0.62, cd: 0.86, lift: -0.35, tank: 70, cyl: 10, voice: { base: 1.0, rough: 0.42, tone: 1.32, turbo: 0.12 },
  },
  // Motorcycles. `mass` includes the rider; `lean` is the greatest lean in degrees.
  mt07: {
    perf: { top: 190, acc: 4.0, g: 1.05, stop: 37 }, short: 'MT-07',
    name: 'Yamaha MT-07', cls: ['Motorcycle', 'Motosiklet'], price: 9500, blurb: ['A light parallel twin with 73 hp. Easy to ride, quick to turn, and happy to lift its front wheel.', '73 beygirlik hafif, iki silindirli. Sürmesi kolay, çabuk yatar, ön tekeri de kolay kalkar.'],
    mass: 259, rider: 75, lean: 48, drive: 'rwd', lsd: 0, com: 0.56, frontW: 0.49, idle: 1300, red: 9500, limit: 10000, torque: [[1300, 38], [3000, 56], [4500, 63], [6500, 67], [8000, 63], [8750, 60], [10000, 49]],
    gears: [2.846, 2.125, 1.632, 1.3, 1.091, 0.964], final: 5.173, rev: 2.2, shift: 0.09, grip: 1.16, peakF: 0.1, peakR: 0.1, spring: 2.3, dampr: 0.62, travel: 0.13, roll: 1, arb: 0, eI: 0.011, wI: 0.32,
    brake: 1120, bias: 0.72, steer: 0.55, cd: 0.52, lift: 0, tank: 14, cyl: 2, voice: { base: 1.15, rough: 0.55, tone: 1.2, turbo: 0, fire: 0.375 },
  },
  duke: {
    perf: { top: 259, acc: 3.0, g: 1.1, stop: 37 }, short: '1290 Super Duke',
    name: 'KTM 1290 Super Duke R', cls: ['Hyper naked motorcycle', 'Hiper naked motosiklet'], price: 24500, blurb: ['A big V-twin with 180 hp in a bike that weighs 200 kg. The front wheel comes up on the throttle alone.', '200 kiloluk gövdede 180 beygirlik büyük V2. Ön tekeri yalnızca gazla kaldırır.'],
    mass: 275, rider: 75, lean: 52, drive: 'rwd', lsd: 0, com: 0.57, frontW: 0.49, idle: 1400, red: 9800, limit: 10300, torque: [[1400, 75], [3000, 102], [5000, 121], [6500, 132], [8000, 140], [9500, 133], [10300, 116]],
    gears: [2.5, 2.0, 1.667, 1.35, 1.125, 0.963], final: 4.247, rev: 1.9, shift: 0.05, grip: 1.26, peakF: 0.1, peakR: 0.1, spring: 2.45, dampr: 0.64, travel: 0.13, roll: 1, arb: 0, eI: 0.016, wI: 0.34,
    brake: 1290, bias: 0.72, steer: 0.55, cd: 0.5, lift: 0, tank: 16, cyl: 2, voice: { base: 0.92, rough: 0.8, tone: 1.02, turbo: 0, fire: 0.396 },
  },
};
Object.assign(VEHICLES, CARS_NEW, MOTO); for (const id in MORE) Object.assign(VEHICLES[id], MORE[id]);
export const VEHICLE_ORDER = ['pgt', 'f500', 'beetle', 'mini', 'mx5', 'astra', 'ae86', 'm3', 'e46', 'passat', 'civic', 'giulia', 'm340', 'z280', 'cls', 'cayenne', 'ken', 'r34', 'rs7', 'c7', 'p930', 'nsx', 'g63', 'm4', 'rs6', 'gls', 'spyder', 'p570', 'm5', 's', 'sl3', ...Object.keys(CARS_NEW)].sort((a, b) => VEHICLES[a].price - VEHICLES[b].price);
// Cars that only an admin can take home. They stay out of the shop lists, traffic and every kind of trade.
export const ADMIN_CARS = ['golf', 'golfb', 'e60'], ALL_CARS = [...VEHICLE_ORDER, ...ADMIN_CARS];
// Motorcycles stand in the dealership, the garage and the gallery, but take no part in car trade, rims or traffic.
export const BIKES = BIKE_ORDER, ALL_RIDES = [...VEHICLE_ORDER, ...BIKES, ...ADMIN_CARS];
for (const id in VEHICLES) { const v = VEHICLES[id], S = SHAPE[id]; v.wb = S.axF - S.axR; v.track = (S.trF + S.trR) / 2; v.wheelR = (S.rF + S.rR) / 2; v.tireW = (S.wF + S.wR) / 2; }

// What everybody starts with: a small hatchback and enough for fuel, insurance and a first repair. The next car has to be earned.
export const START = { car: 'pgt', money: 3000 };
export const UPGRADES = {
  engine:       { name: ['Engine', 'Motor'],          desc: ['More torque across the whole rev range', 'Tüm devir aralığında daha fazla tork'], cost: [4000, 9000, 18000] },
  brakes:       { name: ['Brakes', 'Frenler'],        desc: ['Shorter stops, more bite', 'Daha kısa duruş, daha sert ısırma'], cost: [2000, 4500, 9000] },
  handling:     { name: ['Handling', 'Yol tutuş'],    desc: ['Stickier tyres and stiffer bars', 'Daha yapışkan lastikler, daha sert denge çubukları'], cost: [3000, 7000, 14000] },
  turbo:        { name: ['Turbo', 'Turbo'],           desc: ['Big power high in the rev range, with some lag', 'Yüksek devirde büyük güç, biraz gecikmeyle'], cost: [5000, 11000, 21000] },
  transmission: { name: ['Transmission', 'Şanzıman'], desc: ['Quicker shifts and closer ratios', 'Daha hızlı vites ve daha sık oranlar'], cost: [2500, 6000, 12000] },
  suspension:   { name: ['Suspension', 'Süspansiyon'], desc: ['Firmer springs and better damping, less roll', 'Daha sert yay, daha iyi amortisör, daha az yatma'], cost: [2200, 5200, 10500] },
  tires:        { name: ['Tyres', 'Lastikler'],       desc: ['Better compound: more grip, slower wear', 'Daha iyi hamur: daha çok tutuş, daha yavaş aşınma'], cost: [1500, 3500, 7500] },
  intake:       { name: ['Intake', 'Hava emiş'],      desc: ['Open filter and wide pipes: more power at high revs', 'Açık filtre ve geniş boru: yüksek devirde daha çok güç'], cost: [900, 2400, 5200] },
  exhaust:      { name: ['Exhaust system', 'Egzoz sistemi'], desc: ['Frees the engine and wakes the turbo sooner', 'Motoru rahatlatır, turboyu daha erken uyandırır'], cost: [1200, 3000, 6400] },
  ecu:          { name: ['Engine computer', 'Motor beyni (ECU)'], desc: ['More torque. Unlocks engine map, boost and rev limit', 'Daha çok tork. Motor haritası, basınç ve devir ayarını açar'], cost: [1800, 4200, 8800] },
  cooling:      { name: ['Cooling', 'Soğutma'],       desc: ['Bigger radiator: runs cooler and lasts longer', 'Büyük radyatör: daha serin çalışır, daha uzun dayanır'], cost: [900, 2200, 4800] },
  weight:       { name: ['Weight', 'Hafifletme'],     desc: ['Light seats and panels: 2.5% off per stage', 'Hafif koltuk ve paneller: her aşamada %2,5 hafifler'], cost: [2600, 6200, 13000] },
};

export const PAINTS = [
  '#c8102e', '#e8501a', '#f2b705', '#1f6f43', '#0f5f6e', '#1746a2', '#2b2f77', '#6a2c70',
  '#f4f4f1', '#c3c7cb', '#8a9199', '#4b5157', '#16181b', '#5b3a29', '#b7a27a', '#8fb8c9',
];
export const FINISHES = { gloss: ['Gloss', 'Parlak'], metallic: ['Metallic', 'Metalik'], pearl: ['Pearl', 'Sedefli'], satin: ['Satin', 'Saten'], matte: ['Matte', 'Mat'] };
// Rims and steering wheels: the factory ones, or those of any other car in the catalogue.
// Rims of other cars are no longer sold; whoever has a set keeps it.
export const RIM_SHOP = { std: ['Factory', 'Orijinal'], ...OWN_RIMS }, RIMS = { ...RIM_SHOP, ...Object.fromEntries(ALL_CARS.map((k) => [k, [VEHICLES[k].short, VEHICLES[k].short]])) };
export const RIM_COLORS = ['#c9ccd0', '#6b7076', '#17181a', '#b08d4f', '#f0f0ee', '#a11c25'];
export const LED_COLORS = ['#ff2b3d', '#ff7a1a', '#ffd21f', '#2bff88', '#1fd6ff', '#3a5bff', '#b23cff', '#ffffff'];
export const CALIPERS = ['#d0282a', '#f2b705', '#1746a2', '#1f8a4c', '#e8501a', '#c9ccd0', '#17181a', '#6a2c70'];
export const SEATS = ['#1c1d20', '#7a1d1d', '#5b3a26', '#b7a27a', '#e6e2d8', '#1f3a5f', '#2f4a3a', '#c4551f'];
export const AMBIENTS = ['#ff8a4a', '#ff3b30', '#ffd21f', '#2bff88', '#1fd6ff', '#3a5bff', '#b23cff', '#ffffff'];
// Fitted parts: [english, turkish]. Index 0 is always the factory part.
export const PARTS = {
  bumperF: [['Factory', 'Orijinal'], ['Sport lip', 'Spor lip'], ['Race splitter', 'Yarış splitter'], ['Bull bar', 'Koruma demiri']],
  bumperR: [['Factory', 'Orijinal'], ['Sport diffuser', 'Spor difüzör'], ['Race diffuser', 'Yarış difüzörü'], ['Tow bar', 'Çeki demiri']],
  skirt: [['Factory', 'Orijinal'], ['Carbon blades', 'Karbon bıçak'], ['Wide skirts', 'Geniş marşpiyel']],
};
export const EXHAUSTS = { std: ['Factory', 'Orijinal'], black: ['Black', 'Siyah'], titan: ['Burnt titanium', 'Yanık titanyum'], quad: ['Quad', 'Dörtlü'] };
export const GRILLES = { std: ['Factory', 'Orijinal'], chrome: ['Chrome', 'Krom'], black: ['Gloss black', 'Parlak siyah'], body: ['Body colour', 'Gövde rengi'], red: ['Red accent', 'Kırmızı'] };
export const MIRRORS = { std: ['Factory', 'Orijinal'], body: ['Body colour', 'Gövde rengi'], black: ['Black', 'Siyah'], carbon: ['Carbon', 'Karbon'], chrome: ['Chrome', 'Krom'] };
export const SMOKES = [['None', 'Yok'], ['Light', 'Hafif'], ['Heavy', 'Yoğun'], ['Coal roller', 'Kapkara']];
export const PLATES = { eu: ['European', 'Avrupa'], black: ['Black', 'Siyah'], yellow: ['Yellow', 'Sarı'], race: ['Race number', 'Yarış numarası'] };
export const DASHES = { std: ['Factory', 'Orijinal'], sport: ['Alcantara', 'Alcantara'], wood: ['Walnut', 'Ceviz'], carbon: ['Carbon', 'Karbon'] };
export const CLUSTER_NAMES = { std: ['Factory', 'Orijinal'], classic: ['Two dials', 'İki kadran'], angle: ['Angled', 'Açılı'], track: ['Track', 'Pist'] };
// How each kind of tyre behaves: dry and wet grip, help on loose ground, grip on snow, wear rate; the temperatures it works between, what it loses when cold,
// its best warm pressure, and how much of its grip it keeps while sliding.
// g dry grip, wet, off loose ground, sn and ic what is left on packed snow and on ice, aq how well water is pushed aside, win the warmth it likes, cold how much it loses below that.
export const TIRES = {
  road:    { name: ['Summer', 'Yaz'],             g: 1,    wet: 1,    off: 0,     sn: 0.25, ic: 0.1,   aq: 1,    wear: 1,    cost: 0,    win: [32, 95],  cold: 0.05, psi: 35, slide: 0, mm: 8 },
  season:  { name: ['All-season', 'Dört mevsim'], g: 0.98, wet: 1.02, off: 0.06,  sn: 0.31, ic: 0.125, aq: 1.03, wear: 0.95, cost: 600,  win: [4, 76],   cold: 0.03, psi: 35, slide: 0, mm: 8.5 },
  winter:  { name: ['Winter', 'Kış'],             g: 0.96, wet: 1.05, off: 0.12,  sn: 0.38, ic: 0.16,  aq: 1.06, wear: 1.05, cost: 900,  win: [-10, 48], cold: 0.02, psi: 35, slide: 0, mm: 9 },
  sport:   { name: ['Sport', 'Spor'],             g: 1.045, wet: 0.98, off: -0.08, sn: 0.2,  ic: 0.085, aq: 0.94, wear: 1.35, cost: 900,  win: [48, 105], cold: 0.08, psi: 34, slide: 0, mm: 6.5 },
  terrain: { name: ['All-terrain', 'Arazi'],      g: 0.95, wet: 1.03, off: 0.4,   sn: 0.35, ic: 0.125, aq: 1.1,  wear: 0.8,  cost: 1100, win: [18, 85],  cold: 0.04, psi: 32, slide: 0.03, mm: 12 },
  rain:    { name: ['Rain', 'Yağmur'],            g: 0.97, wet: 1.2,  off: 0.05,  sn: 0.24, ic: 0.1,   aq: 1.25, wear: 1.2,  cost: 1000, win: [18, 72],  cold: 0.04, psi: 35, slide: 0, mm: 9 },
  drift:   { name: ['Drift', 'Drift'],            g: 0.985, wet: 0.92, off: -0.1,  sn: 0.19, ic: 0.08,  aq: 0.92, wear: 0.62, cost: 1300, win: [50, 150], cold: 0.05, psi: 37, slide: 0.1, mm: 6.5 },
  slick:   { name: ['Racing', 'Yarış'],           g: 1.1,  wet: 0.76, off: -0.25, sn: 0.13, ic: 0.065, aq: 0.7,  wear: 2,    cost: 1800, win: [66, 118], cold: 0.17, psi: 32, slide: 0, mm: 4 },
};
// tamF and tamR are priced by design: see tampon/index.js.
export const COST = { bumperF: 1100, bumperR: 1000, skirt: 800, exhaust: 700, grille: 500, mirror: 350, tireW: 600, caliper: 300, plate: 150, dash: 900, cluster: 450, seat: 700, ambient: 400, logo: 250, logoFin: 120, logoCol: 120, paint: 400, finish: 600, rims: 1500, rimColor: 300, wheelSize: 700, suspension: 900, led: 1200, spoiler: 1400, kit: 2200, stripe: 500, tint: 250, headlight: 350, smoke: 900 };

// Places on the map: letter, colour, ink, name and ring colour in the world.
export const SPOT = {
  tune: ['G', '#16191c', '#fff', ['Tuning garage', 'Modifiye servisi'], '#ff4d2e'], rest: ['R', '#1c7a4c', '#fff', ['Service area', 'Dinlenme tesisi'], '#59c98b'], gate: ['TR', '#e30a17', '#fff', ['Türkiye motorway', 'Türkiye otoyolu'], '#ff5a4d'],
  garage: ['G', '#16191c', '#fff', ['Garage', 'Garaj'], '#ff4d2e'], dealer: ['$', '#e8ecef', '#16191c', ['Dealership', 'Galeri'], '#e8ecef'], gas: ['F', '#2c9a5a', '#fff', ['Fuel station', 'Benzinlik'], '#35b46a'], parking: ['P', '#1d5ea8', '#fff', ['Parking', 'Otopark'], '#2f7bff'],
  repair: ['W', '#1f4a6b', '#fff', ['Workshop', 'Tamirhane'], '#4aa3e0'], tires: ['L', '#e0a100', '#16191c', ['Tyre shop', 'Lastikçi'], '#ffc93c'], wash: ['Y', '#1f7fae', '#fff', ['Car wash', 'Oto yıkama'], '#5fd0ff'], food: ['R', '#8a3b1f', '#fff', ['Restaurant', 'Restoran'], '#ff9a5a'], hotel: ['H', '#6b5222', '#ffe7b0', ['Hotel', 'Otel'], '#ffd98a'], mall: ['M', '#8a1f12', '#fff', ['Shopping mall', 'AVM'], '#ff7a6a'],
  bdealer: ['A', '#c33a22', '#fff', ['Prestige Autohaus', 'Prestige Autohaus'], '#ff8a5c'], bservice: ['S', '#1d2833', '#ffd15c', ['Apex Service Centre', 'Apex Servis'], '#ffd15c'], brental: ['K', '#1f7a4c', '#fff', ['City Rent', 'City Rent'], '#59c98b'], bfactory: ['N', '#2f3a42', '#ffd15c', ['Meridian Motor Works', 'Meridian Motor Fabrikası'], '#ffd15c'], bhaul: ['T', '#b5653a', '#fff', ['Kervan Logistics', 'Kervan Lojistik'], '#e08a4f'],
  boutique: ['E', '#6a2c70', '#fff', ['Boutique', 'Butik'], '#c98bd6'], shoes: ['U', '#7a5234', '#fff', ['Shoe shop', 'Ayakkabıcı'], '#d9a878'], barber: ['B', '#1f4a46', '#fff', ['Barber', 'Berber'], '#6fc4b6'], salon: ['C', '#a8486a', '#fff', ['Hair salon', 'Kuaför'], '#ff9ab8'], tattoo: ['D', '#25262b', '#ff8a9e', ['Tattoo studio', 'Dövmeci'], '#ff5a7a'],
  raceway: ['P', '#c4281c', '#fff', ['Meridian Raceway', 'Meridian Yarış Pisti'], '#ff6a4d'], school: ['O', '#1f7a4c', '#fff', ['Driving school', 'Sürücü kursu'], '#6fd6a0'],
  marina: ['⚓', '#1f7fae', '#fff', ['Meridian Marina', 'Meridian Marina'], '#5fc3e6'],
  pazar: ['B', '#1f7a4c', '#fff', ['Grand Market', 'Büyük Pazar'], '#35c481'],
  bhq: ['J', '#1b2229', '#fff', ['Head office', 'Şirket merkezi'], '#9fb8cc'], blux: ['X', '#17191c', '#d9b777', ['Maison Noir', 'Maison Noir'], '#d9b777'], bbranch: ['A', '#1c4f7c', '#fff', ['West showroom', 'Batı şubesi'], '#6fb2e6'], bstore: ['Q', '#d07a22', '#16181b', ['Depo 24', 'Depo 24'], '#ffa64d'], bmuseum: ['V', '#7c2320', '#ffe7bd', ['Automobile Collection', 'Otomobil Koleksiyonu'], '#ff9f8f'], bazaar: ['2', '#b4452c', '#ffe7bd', ['Car market', 'Oto pazarı'], '#ffb08a'], shop: ['·', '#5a5650', '#fff', ['Small shop', 'Dükkân'], '#cfc8b8'],
  gallery: ['★', '#23272c', '#ff8a6c', ['Grand Auto Gallery', 'Grand Oto Galeri'], '#ff5a3c'], galsell: ['+', '#1f7a4c', '#fff', ['Sell your car', 'Aracını sat'], '#59c98b'],
  auction: ['Z', '#5b2a24', '#ffd98a', ['Grand Auction Hall', 'Grand Müzayede Salonu'], '#ffd98a'], insure: ['I', '#123a5c', '#fff', ['Meridian Insurance', 'Meridian Sigorta'], '#5fa8e0'],
};
export const KEYS = [
  ['W / ↑', 'Accelerate', 'Gaz'], ['S / ↓', 'Brake / reverse', 'Fren / geri'], ['A D / ← →', 'Steer', 'Direksiyon'], ['Space', 'Handbrake, rear brake on a motorcycle', 'El freni, motosiklette arka fren'], ['W + ↓', 'Motorcycle: lift the front wheel', 'Motosiklet: ön tekeri kaldır'], ['S + ↑', 'Motorcycle: lift the rear wheel', 'Motosiklet: arka tekeri kaldır'],
  ['C', 'Change camera', 'Kamera değiştir'], ['E', 'Interact', 'Etkileşim'], ['F', 'Get in / out', 'Araca bin / in'], ['Shift', 'Run on foot', 'Yürürken koş'], ['P', 'Phone', 'Telefon'], ['B', 'Car controls, gestures on foot', 'Araç kontrolleri, yayayken hareketler'],
  ['J / K', 'Indicators left / right', 'Sinyal sol / sağ'], ['U', 'Hazard lights', 'Dörtlüler'], ['I', 'Engine on / off', 'Motoru aç / kapat'], ['G', 'Wipers', 'Silecekler'], ['Q', 'Windscreen washer, clutch on a motorcycle', 'Cam suyu, motosiklette debriyaj'], ['O', 'Photo mode', 'Fotoğraf modu'], ['R', 'Reset vehicle', 'Aracı düzelt'], ['Esc', 'Pause', 'Duraklat'],
  ['X / Z', 'Gear up / down', 'Vites artır / azalt'], ['T', 'Automatic / manual', 'Otomatik / manuel'], ['N', 'Drive mode', 'Sürüş modu'], ['Y', 'Trip computer pages', 'Yol bilgisayarı sayfaları'], ['1', 'Driving screen: ESP, ABS, tyres', 'Sürüş ekranı: ESP, ABS, lastik'], ['2, + / −', 'Cruise control, faster / slower', 'Hız sabitleyici, artır / azalt'], ['L', 'Headlights', 'Farlar'], ['H', 'Horn', 'Korna'],
  ['M', 'Map', 'Harita'], ['V', 'Look back', 'Arkaya bak'], ['Mouse', 'Look around, wheel to zoom', 'Etrafa bak, tekerlek ile yakınlaş'],
];
