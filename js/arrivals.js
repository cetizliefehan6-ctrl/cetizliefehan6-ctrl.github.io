// The newest arrivals: eleven cars and eight motorcycles. Everything the game has to know about them stands here; the lists they belong to take it from this file.
import { CARS_27, LEVEL_27, PAINT_27, CLASS_27, EQUIP_27, DIAL_27, KINDS_27, ENGINES_27, TAKES_27, SIGN_27, PIPES_27, ONE_27, BIKES_27, BIKE_EQUIP_27 } from './geldi27.js';
const road = (f, z, t) => ({ f, z, t });
export const CARS_NEW = {
  s800: {
    perf: { top: 165, acc: 12.9, g: 0.84, stop: 42 }, short: 'S800',
    name: 'Honda S800 (1967)', cls: ['Tiny roadster', 'Minik roadster'], price: 23000, blurb: ['791 cc, four carburettors and 8500 rpm: a watchmaker’s engine in a car that weighs 750 kilos.', '791 cc, dört karbüratör ve 8500 devir: 750 kiloluk arabada saatçi işi bir motor.'],
    mass: 755, drive: 'rwd', com: 0.4, frontW: 0.51, idle: 1000, red: 8500, limit: 8900, torque: [[1000, 38], [2500, 52], [4500, 62], [6000, 66], [7500, 64], [8500, 55], [8900, 46]],
    gears: [3.63, 2.07, 1.38, 1.0], final: 5.2, rev: 3.7, shift: 0.22, trac: 1.08, grip: 0.98, peakF: 0.132, peakR: 0.134, spring: 1.95, dampr: 0.5, travel: 0.11, roll: 0.3, arb: 5200,
    brake: 3000, bias: 0.62, steer: 0.62, cd: 0.7, lift: 0.02, tank: 35, cyl: 4, voice: { base: 1.15, rough: 0.5, tone: 1.35, turbo: 0 },
  },
  tr6: {
    perf: { top: 191, acc: 8.6, g: 0.91, stop: 44 }, short: 'TR6',
    name: 'Triumph TR6', cls: ['British roadster', 'İngiliz roadsterı'], price: 26000, blurb: ['A 2.5-litre straight six, a wooden dashboard and no roof. Smells of leather and petrol.', '2,5 litrelik sıra altı, ahşap ön panel, tavan yok. Deri ve benzin kokar.'],
    mass: 1120, drive: 'rwd', com: 0.42, frontW: 0.53, idle: 800, red: 5600, limit: 5900, torque: [[800, 130], [2000, 178], [3500, 202], [4500, 194], [5500, 176], [5900, 150]],
    gears: [3.14, 2.01, 1.33, 1.0], final: 3.55, rev: 3.0, shift: 0.26, trac: 1.1, grip: 1.0, peakF: 0.13, peakR: 0.134, spring: 1.85, dampr: 0.48, travel: 0.125, roll: 0.32, arb: 8500,
    brake: 4400, bias: 0.62, steer: 0.62, cd: 0.86, lift: 0.03, tank: 51, cyl: 6, voice: { base: 0.92, rough: 0.55, tone: 1.05, turbo: 0 },
  },
  f850: {
    perf: { top: 143, acc: 17.3, g: 0.82, stop: 50 }, short: '850 Spider',
    name: 'Fiat 850 Spider', cls: ['Rear-engined roadster', 'Arkadan motorlu roadster'], price: 11000, blurb: ['An Italian summer on four small wheels: 49 hp behind the seats and the sea in front.', 'Dört küçük teker üstünde İtalyan yazı: arkada 49 beygir, önde deniz.'],
    mass: 730, drive: 'rwd', com: 0.41, frontW: 0.4, idle: 850, red: 6600, limit: 6900, torque: [[850, 40], [2200, 54], [4000, 61], [5200, 58], [6200, 52], [6900, 40]],
    gears: [3.64, 2.06, 1.41, 0.96], final: 4.63, rev: 3.4, shift: 0.26, trac: 1.08, grip: 0.94, peakF: 0.134, peakR: 0.136, spring: 1.85, dampr: 0.48, travel: 0.12, roll: 0.32, arb: 4600,
    brake: 3000, bias: 0.6, steer: 0.62, cd: 0.7, lift: 0.02, tank: 30, cyl: 4, voice: { base: 1.05, rough: 0.6, tone: 1.15, turbo: 0 },
  },
  p959: {
    perf: { top: 310, acc: 3.8, g: 1.05, stop: 34 }, short: '959',
    name: 'Porsche 959', cls: ['Eighties supercar', 'Seksenlerin süper otomobili'], price: 185000, blurb: ['The car that saw the future in 1986: two turbos, all four wheels driven, 317 km/h.', '1986’da geleceği gören araba: iki turbo, dört çeker, 317 km/s.'],
    mass: 1450, drive: 'awd', split: 0.32, com: 0.4, frontW: 0.4, idle: 850, red: 7300, limit: 7600, torque: [[850, 230], [2500, 320], [4000, 440], [5000, 500], [6500, 486], [7300, 420], [7600, 360]],
    gears: [3.5, 2.06, 1.41, 1.04, 0.81, 0.64], final: 4.1, rev: 2.9, shift: 0.2, trac: 1.3, grip: 1.24, peakF: 0.116, peakR: 0.118, spring: 2.15, dampr: 0.54, travel: 0.12, roll: 0.26, arb: 19000,
    brake: 8300, bias: 0.6, steer: 0.62, cd: 0.7, lift: -0.18, tank: 84, cyl: 6, voice: { base: 0.84, rough: 0.6, tone: 1.12, turbo: 0.8 },
  },
  mach: {
    perf: { top: 200, acc: 6.3, g: 0.93, stop: 48 }, short: 'Mach 1',
    name: 'Ford Mustang Mach 1 (1970)', cls: ['American muscle', 'Amerikan kas arabası'], price: 52000, blurb: ['5.8 litres shaking the scoop on the bonnet. Straight lines first, bends second.', 'Kaputun üstündeki hava girişini titreten 5,8 litre. Önce düz yol, sonra viraj.'],
    mass: 1560, drive: 'rwd', com: 0.48, frontW: 0.56, idle: 700, red: 5600, limit: 5900, torque: [[700, 390], [1800, 480], [3400, 515], [4400, 470], [5400, 398], [5900, 330]],
    gears: [2.78, 1.93, 1.36, 1.0], final: 3.5, rev: 2.8, shift: 0.24, trac: 1.12, grip: 0.99, peakF: 0.13, peakR: 0.136, spring: 1.7, dampr: 0.44, travel: 0.14, roll: 0.3, arb: 11500,
    brake: 6100, bias: 0.62, steer: 0.62, cd: 1.0, lift: 0.04, tank: 83, cyl: 8, voice: { base: 0.56, rough: 0.9, tone: 0.78, turbo: 0 },
  },
  volga: {
    perf: { top: 152, acc: 13.6, g: 0.81, stop: 48 }, short: 'Volga',
    name: 'GAZ 3102 Volga', cls: ['Soviet saloon', 'Sovyet sedanı'], price: 7500, blurb: ['The director’s car. Velvet, wood and suspension like a sofa; it is never in a hurry.', 'Müdür arabası. Kadife, ahşap ve kanepe gibi süspansiyon; hiç acelesi yoktur.'],
    mass: 1470, drive: 'rwd', com: 0.56, frontW: 0.53, idle: 700, red: 5000, limit: 5300, torque: [[700, 130], [1500, 168], [2500, 182], [3500, 176], [4750, 152], [5300, 120]],
    gears: [3.5, 2.26, 1.45, 1.0], final: 3.58, rev: 3.8, shift: 0.3, trac: 1.05, grip: 0.9, peakF: 0.142, peakR: 0.146, spring: 1.35, dampr: 0.38, travel: 0.18, roll: 0.28, arb: 6500,
    brake: 5000, bias: 0.62, steer: 0.62, cd: 0.98, lift: 0.04, tank: 70, cyl: 4, voice: { base: 0.8, rough: 0.6, tone: 0.86, turbo: 0 },
  },
  p504: {
    perf: { top: 177, acc: 10.9, g: 0.83, stop: 48 }, short: '504',
    name: 'Peugeot 504', cls: ['Classic saloon', 'Klasik sedan'], price: 8000, blurb: ['Car of the Year 1969 and still crossing deserts. Soft, tough and in no way tired.', '1969’un Yılın Otomobili, hâlâ çöl geçiyor. Yumuşak, dayanıklı ve hiç yorulmamış.'],
    mass: 1220, drive: 'rwd', com: 0.52, frontW: 0.54, idle: 800, red: 5700, limit: 6000, torque: [[800, 120], [2000, 158], [3000, 168], [4000, 161], [5200, 142], [6000, 112]],
    gears: [3.67, 2.17, 1.41, 1.0], final: 3.95, rev: 3.7, shift: 0.26, trac: 1.05, grip: 0.92, peakF: 0.14, peakR: 0.142, spring: 1.4, dampr: 0.4, travel: 0.18, roll: 0.28, arb: 6800,
    brake: 4500, bias: 0.62, steer: 0.62, cd: 0.82, lift: 0.03, tank: 56, cyl: 4, voice: { base: 0.86, rough: 0.5, tone: 0.95, turbo: 0 },
  },
  evo190: {
    perf: { top: 246, acc: 6.5, g: 0.97, stop: 37 }, short: '190E Evo',
    name: 'Mercedes-Benz 190E 2.5-16 Evolution II', cls: ['Touring car legend', 'Yarış efsanesi sedan'], price: 86000, blurb: ['A touring car with number plates: 235 hp, wide arches and a wing nobody forgets.', 'Plakalı bir pist otomobili: 235 beygir, geniş çamurluklar ve unutulmayan bir kanat.'],
    mass: 1340, drive: 'rwd', lsd: 1, com: 0.44, frontW: 0.53, idle: 850, red: 7400, limit: 7700, torque: [[850, 140], [2500, 195], [4000, 226], [5000, 245], [6500, 238], [7200, 229], [7700, 190]],
    gears: [4.08, 2.52, 1.77, 1.26, 1.0], final: 3.27, rev: 2.9, shift: 0.2, trac: 1.16, grip: 1.12, peakF: 0.12, peakR: 0.122, spring: 2.1, dampr: 0.52, travel: 0.12, roll: 0.3, arb: 16500,
    brake: 6600, bias: 0.62, steer: 0.62, cd: 0.7, lift: -0.2, tank: 70, cyl: 4, voice: { base: 0.92, rough: 0.55, tone: 1.2, turbo: 0 },
  },
  w212: {
    perf: { top: 253, acc: 6.1, g: 0.85, stop: 40 }, short: 'E 350',
    name: 'Mercedes-Benz E 350 (W212)', cls: ['Executive saloon', 'Üst sınıf sedan'], price: 30000, blurb: ['Quiet, heavy and quick: 306 hp from a V6 and a back seat for the long way home.', 'Sessiz, ağır ve hızlı: V6’dan 306 beygir ve uzun yol için bir arka koltuk.'],
    mass: 1735, drive: 'rwd', com: 0.52, frontW: 0.52, idle: 650, red: 6600, limit: 6800, torque: [[650, 250], [1800, 330], [3500, 370], [5000, 370], [6200, 335], [6800, 290]],
    gears: [4.38, 2.86, 1.92, 1.37, 1.0, 0.82, 0.73], final: 2.82, rev: 3.2, shift: 0.18, trac: 1.12, grip: 1.03, peakF: 0.132, peakR: 0.13, spring: 1.6, dampr: 0.46, travel: 0.15, roll: 0.26, arb: 15000,
    brake: 7600, bias: 0.62, steer: 0.62, cd: 0.78, lift: 0.02, tank: 80, cyl: 6, voice: { base: 0.82, rough: 0.25, tone: 1.0, turbo: 0 },
  },
  hako: {
    perf: { top: 204, acc: 7.6, g: 0.94, stop: 45 }, short: 'Hakosuka',
    name: 'Nissan Skyline 2000 GT-R (Hakosuka)', cls: ['Japanese legend', 'Japon efsanesi'], price: 72000, blurb: ['The box that won fifty races: a 24-valve six, bolted-on arches and lattice wheels.', 'Elli yarış kazanan kutu: 24 supaplı altı silindir, cıvatalı çamurluklar ve kafes jantlar.'],
    mass: 1110, drive: 'rwd', lsd: 1, com: 0.46, frontW: 0.56, idle: 900, red: 7500, limit: 7800, torque: [[900, 114], [2500, 148], [4000, 167], [5600, 177], [7000, 161], [7800, 134]],
    gears: [2.957, 1.858, 1.311, 1.0, 0.852], final: 4.444, rev: 3.5, shift: 0.24, trac: 1.12, grip: 1.05, peakF: 0.126, peakR: 0.13, spring: 1.98, dampr: 0.5, travel: 0.12, roll: 0.32, arb: 10500,
    brake: 4900, bias: 0.62, steer: 0.62, cd: 0.9, lift: 0.02, tank: 100, cyl: 6, voice: { base: 1.0, rough: 0.5, tone: 1.3, turbo: 0 },
  },
  sx180: {
    perf: { top: 244, acc: 5.9, g: 1.0, stop: 44 }, short: '180SX',
    name: 'Nissan 180SX', cls: ['Drift tool', 'Drift aleti'], price: 18500, blurb: ['A turbo four, a roll cage, pop-up lamps and a big front cooler. It prefers going sideways.', 'Turbolu dört silindir, takla kafesi, açılır farlar ve önde kocaman soğutucu. Yan gitmeyi sever.'],
    mass: 1220, drive: 'rwd', lsd: 1, com: 0.43, frontW: 0.55, idle: 850, red: 7200, limit: 7500, torque: [[850, 130], [2200, 190], [3200, 270], [4000, 290], [5500, 276], [6500, 246], [7500, 190]],
    gears: [3.32, 1.9, 1.31, 1.0, 0.76], final: 4.08, rev: 2.8, shift: 0.19, trac: 1.14, grip: 1.1, peakF: 0.12, peakR: 0.126, spring: 2.15, dampr: 0.54, travel: 0.11, roll: 0.3, arb: 15500,
    brake: 5900, bias: 0.61, steer: 0.66, cd: 0.72, lift: -0.08, tank: 60, cyl: 4, voice: { base: 0.86, rough: 0.6, tone: 1.08, turbo: 0.65 },
  },
  ...CARS_27,
};
export const BIKES_NEW = {
  vsp: {
    perf: { top: 84, acc: 0, a60: 9.5, g: 0.82, stop: 46 }, short: 'Vespa 150', cat: 'scooter',
    name: 'Vespa 150', cls: ['Classic scooter', 'Klasik scooter'], price: 3600, blurb: ['A steel body, white-wall tyres and four gears in the left grip. Slow, and everybody waves.', 'Çelik gövde, beyaz yanaklı lastikler ve sol elcikte dört vites. Yavaş ama herkes el sallar.'],
    mass: 180, rider: 75, lean: 36, edge: 42, agile: 1.15, turn: 1.7, kx: 0.3, drive: 'rwd', lsd: 0, com: 0.5, frontW: 0.4, idle: 1300, red: 6200, limit: 6700, torque: [[1300, 5], [2500, 9.4], [3800, 11.4], [5000, 10.6], [5800, 8.4], [6700, 5]],
    gears: [2.72, 1.92, 1.42, 1.0], final: 5.4, rev: 2.4, shift: 0.24, two: 1, grip: 0.9, peakF: 0.105, peakR: 0.105, spring: 2.6, dampr: 0.42, travel: 0.075, sF: road(2.7, 0.4, 0.07), sR: road(3.0, 0.42, 0.07), roll: 1, arb: 0, eI: 0.004, wI: 0.08,
    brake: 420, bias: 0.55, steer: 0.72, cd: 0.6, lift: 0, tank: 7.7, cyl: 1, voice: { base: 1.6, rough: 0.8, tone: 1.35, turbo: 0 },
  },
  ybr: {
    perf: { top: 101, acc: 0, a60: 6.4, g: 0.9, stop: 43 }, short: 'YBR 125', cat: 'naked',
    name: 'Yamaha YBR 125', cls: ['Commuter motorcycle', 'Günlük motosiklet'], price: 2300, blurb: ['The bike that delivers half the country’s dinners. Five gears, ten horsepower, never says no.', 'Memleketin akşam yemeğinin yarısını taşıyan motor. Beş vites, on beygir, hayır demez.'],
    mass: 200, rider: 75, lean: 42, edge: 45, agile: 1.12, turn: 1.9, kx: 0.32, drive: 'rwd', lsd: 0, com: 0.6, frontW: 0.45, idle: 1400, red: 9000, limit: 9500, torque: [[1400, 6], [3000, 8.6], [4500, 9.8], [6000, 10.4], [7500, 9.7], [9000, 7.8], [9500, 6]],
    gears: [2.64, 1.71, 1.27, 1.0, 0.84], final: 10.6, rev: 2.4, shift: 0.14, grip: 0.98, peakF: 0.105, peakR: 0.105, spring: 2.2, dampr: 0.48, travel: 0.12, sF: road(2.05, 0.46, 0.12), sR: road(2.4, 0.48, 0.1), roll: 1, arb: 0, eI: 0.004, wI: 0.24,
    brake: 760, bias: 0.66, steer: 0.68, cd: 0.46, lift: 0, tank: 13, cyl: 1, voice: { base: 1.25, rough: 0.5, tone: 1.1, turbo: 0 },
  },
  herald: {
    perf: { top: 98, acc: 0, a60: 7.4, g: 0.88, stop: 45 }, short: 'Classic 125', cat: 'naked',
    name: 'Classic 125', cls: ['Classic motorcycle', 'Klasik motosiklet'], price: 2900, blurb: ['Wire wheels, bar-end mirrors and a hump on the seat: a café racer for beginners.', 'Telli jantlar, gidon ucu aynalar ve kamburlu sele: yeni başlayanın café racer’ı.'],
    mass: 195, rider: 75, lean: 41, edge: 44, agile: 1.12, turn: 1.9, kx: 0.32, drive: 'rwd', lsd: 0, com: 0.58, frontW: 0.47, idle: 1400, red: 9000, limit: 9500, torque: [[1400, 5.6], [3000, 8], [4500, 9.2], [6000, 9.6], [7500, 8.9], [9000, 7], [9500, 5.4]],
    gears: [2.77, 1.88, 1.4, 1.11, 0.92], final: 10.4, rev: 2.4, shift: 0.15, grip: 0.96, peakF: 0.105, peakR: 0.105, spring: 2.3, dampr: 0.46, travel: 0.11, sF: road(2.1, 0.45, 0.11), sR: road(2.6, 0.46, 0.08), roll: 1, arb: 0, eI: 0.004, wI: 0.28,
    brake: 720, bias: 0.64, steer: 0.68, cd: 0.44, lift: 0, tank: 14, cyl: 1, voice: { base: 1.2, rough: 0.55, tone: 1.05, turbo: 0 },
  },
  cafe: {
    perf: { top: 137, acc: 10.5, a60: 4.2, g: 0.95, stop: 42 }, short: 'Scrambler 500', cat: 'naked',
    name: 'Scrambler 500', cls: ['Custom single', 'Özel yapım tek silindirli'], price: 6200, blurb: ['One big cylinder, an exhaust tucked under the seat and nothing you do not need.', 'Tek büyük silindir, selenin altına sokulmuş egzoz ve gereksiz hiçbir şey.'],
    mass: 248, rider: 75, lean: 43, edge: 45, agile: 1.02, turn: 2.2, kx: 0.32, drive: 'rwd', lsd: 0, com: 0.6, frontW: 0.47, idle: 1000, red: 6200, limit: 6600, torque: [[1000, 25], [2200, 36], [4000, 42], [5250, 37], [6200, 30], [6600, 24]],
    gears: [2.91, 1.86, 1.4, 1.13, 0.93], final: 5.6, rev: 2.6, shift: 0.15, offroad: 0.45, grip: 1.0, peakF: 0.105, peakR: 0.105, spring: 2.15, dampr: 0.5, travel: 0.13, sF: road(2.0, 0.48, 0.13), sR: road(2.4, 0.5, 0.1), roll: 1, arb: 0, eI: 0.014, wI: 0.4,
    brake: 900, bias: 0.62, steer: 0.62, cd: 0.5, lift: 0, tank: 13.5, cyl: 1, voice: { base: 0.78, rough: 0.75, tone: 0.85, turbo: 0 },
  },
  nc7: {
    perf: { top: 178, acc: 5.4, a60: 2.7, g: 0.98, stop: 39 }, short: 'Crossover 750', cat: 'adv',
    name: 'Crossover 750', cls: ['Crossover motorcycle', 'Crossover motosiklet'], price: 8400, blurb: ['A lazy 750 twin that pulls from nothing, a windscreen and a seat for all day.', 'Dipten çeken uysal bir 750 iki silindirli, bir ön cam ve bütün gün oturulacak bir sele.'],
    mass: 293, rider: 75, lean: 42, edge: 46, agile: 1.0, turn: 2.5, kx: 0.33, drive: 'rwd', lsd: 0, com: 0.56, frontW: 0.48, idle: 1200, red: 6600, limit: 6900, torque: [[1200, 46], [2500, 62], [4750, 68], [5700, 64], [6250, 60], [6900, 46]],
    gears: [2.81, 1.89, 1.45, 1.2, 1.03, 0.84], final: 4.4, rev: 2.6, shift: 0.1, grip: 1.1, peakF: 0.1, peakR: 0.1, spring: 2.1, dampr: 0.55, travel: 0.15, sF: road(2.0, 0.52, 0.15), sR: road(2.2, 0.54, 0.15), roll: 1, arb: 0, eI: 0.014, wI: 0.34,
    brake: 1200, bias: 0.68, steer: 0.58, cd: 0.48, lift: 0, tank: 14, cyl: 2, voice: { base: 0.95, rough: 0.5, tone: 0.95, turbo: 0, fire: 0.375 },
  },
  cb11: {
    perf: { top: 186, acc: 4.0, a60: 2.0, g: 1.0, stop: 39 }, short: 'Classic 1100', cat: 'naked',
    name: 'Classic 1100', cls: ['Retro four', 'Retro dört silindirli'], price: 12000, blurb: ['A big air-cooled four, twin pipes and white-wall tyres. All torque, no hurry.', 'Büyük, hava soğutmalı dört silindir, çift egzoz ve beyaz yanaklı lastikler. Bol tork, sıfır telaş.'],
    mass: 323, rider: 75, lean: 42, edge: 46, agile: 0.95, turn: 2.7, kx: 0.32, drive: 'rwd', lsd: 0, com: 0.55, frontW: 0.49, idle: 1050, red: 8500, limit: 8800, torque: [[1050, 64], [2500, 82], [5000, 91], [6500, 88], [7500, 84], [8500, 70], [8800, 58]],
    gears: [3.08, 1.94, 1.48, 1.24, 1.06], final: 4.8, rev: 2.0, shift: 0.12, grip: 1.12, peakF: 0.1, peakR: 0.1, spring: 2.2, dampr: 0.55, travel: 0.12, sF: road(2.1, 0.52, 0.12), sR: road(2.4, 0.54, 0.11), roll: 1, arb: 0, eI: 0.016, wI: 0.42,
    brake: 1370, bias: 0.68, steer: 0.55, cd: 0.58, lift: 0, tank: 17, cyl: 4, voice: { base: 0.9, rough: 0.3, tone: 1.2, turbo: 0 },
  },
  tri9: {
    perf: { top: 214, acc: 3.3, a60: 1.8, g: 1.12, stop: 37 }, short: 'Triple 900', cat: 'naked',
    name: 'Triple 900', cls: ['Naked triple', 'Üç silindirli naked'], price: 11800, blurb: ['Three cylinders, 115 hp and gold forks. It lifts its front wheel out of pure joy.', 'Üç silindir, 115 beygir ve altın çatallar. Ön tekerini sırf neşesinden kaldırır.'],
    mass: 266, rider: 75, lean: 51, edge: 52, agile: 1.1, turn: 2.6, kx: 0.31, drive: 'rwd', lsd: 0, com: 0.59, frontW: 0.5, idle: 1200, red: 11000, limit: 11500, torque: [[1200, 52], [3000, 70], [5000, 79], [7000, 85], [8500, 87.5], [10000, 82], [11500, 64]],
    gears: [2.67, 2.0, 1.62, 1.38, 1.19, 1.04], final: 4.95, rev: 2.0, shift: 0.07, launch: 5200, slipper: 1, grip: 1.24, peakF: 0.1, peakR: 0.1, spring: 2.35, dampr: 0.6, travel: 0.135, sF: road(2.25, 0.56, 0.135), sR: road(2.4, 0.58, 0.13), roll: 1, arb: 0, eI: 0.011, wI: 0.3,
    brake: 1260, bias: 0.72, steer: 0.52, cd: 0.54, lift: 0, tank: 14, cyl: 3, voice: { base: 1.05, rough: 0.55, tone: 1.3, turbo: 0 },
  },
  fat: {
    perf: { top: 168, acc: 7.4, a60: 3.1, g: 0.88, stop: 45 }, short: 'Fat Cruiser', cat: 'cruiser',
    name: 'Fat Cruiser 1340', cls: ['Cruiser motorcycle', 'Cruiser motosiklet'], price: 15800, blurb: ['Solid wheels, a brown leather saddle and 1340 cc of thunder. Made for the long way round.', 'Dolu jantlar, kahverengi deri sele ve 1340 cc gök gürültüsü. Uzun yoldan gitmek için.'],
    mass: 368, rider: 75, lean: 33, edge: 39, agile: 0.76, turn: 3.2, kx: 0.33, drive: 'rwd', lsd: 0, com: 0.48, frontW: 0.46, idle: 900, red: 5500, limit: 5700, torque: [[900, 70], [2000, 94], [3500, 101], [4500, 92], [5200, 78], [5700, 62]],
    gears: [3.21, 2.21, 1.57, 1.23, 1.0], final: 3.37, rev: 3, shift: 0.18, grip: 1.02, rho: 0.09, peakF: 0.1, peakR: 0.1, spring: 2.1, dampr: 0.52, travel: 0.1, sF: road(2.0, 0.48, 0.11), sR: road(2.4, 0.5, 0.08), roll: 1, arb: 0, eI: 0.034, wI: 0.6,
    brake: 1500, bias: 0.6, steer: 0.55, cd: 0.72, lift: 0, tank: 16, cyl: 2, voice: { base: 0.62, rough: 0.8, tone: 0.74, turbo: 0, fire: 0.4375 },
  },
  ...BIKES_27(road),
};
export const LEVEL_NEW = { s800: 1, tr6: 1, f850: 1, p959: 7, mach: 2, volga: 1, p504: 1, evo190: 3, w212: 2, hako: 3, sx180: 1, vsp: 1, ybr: 1, herald: 1, cafe: 1, nc7: 1, cb11: 2, tri9: 2, fat: 3, ...LEVEL_27 };
export const PAINT_NEW = { s800: '#e3c017', tr6: '#0f3f2a', f850: '#c8322a', p959: '#b9bdc0', mach: '#c25a12', volga: '#e2ddd0', p504: '#7f98a8', evo190: '#14161a', w212: '#a9aeb3', hako: '#b9bdc0', sx180: '#5a2f86', vsp: '#b3151b', ybr: '#1f3fb4', herald: '#101214', cafe: '#17707a', nc7: '#e39a12', cb11: '#7d1118', tri9: '#b80f12', fat: '#0f5fa8', ...PAINT_27 };
export const CLASS_NEW = { s800: 'open', tr6: 'open', f850: 'open', p959: 'sport', mach: 'sport', volga: 'sedan', p504: 'sedan', evo190: 'sport', w212: 'lux', hako: 'sport', sx180: 'sport', ...CLASS_27 };
export const EQUIP_NEW = {
  s800: { year: 1967 }, tr6: { year: 1972 }, f850: { year: 1968 }, p959: { abs: 1, awd: 'clutch', year: 1987, race: 1 }, mach: { year: 1970, race: 1 }, volga: { year: 1985 }, p504: { year: 1975 }, evo190: { abs: 1, year: 1990, race: 1 },
  w212: { abs: 1, ebd: 1, tcs: 1, esp: 1, sport: 1, off: 1, hsa: 1, hold: 1, cc: 1, acc: 1, aeb: 1, year: 2014 }, hako: { year: 1971, race: 1 }, sx180: { year: 1992, race: 1 },
  ...EQUIP_27,
};
export const BIKE_EQUIP_NEW = { vsp: { dash: 'ana', year: 1965 }, ybr: { dash: 'ana', year: 2010 }, herald: { cbs: 1, dash: 'ana', year: 2018 }, cafe: { dash: 'ana', year: 1998 }, nc7: { abs: 1, cbs: 1, dash: 'lcd', year: 2014 }, cb11: { abs: 1, dash: 'ana', year: 2013 }, tri9: { abs: 1, tcs: 1, rbw: 1, slipper: 1, modes: ['rain', 'city', 'sport'], dash: 'lcd', year: 2016 }, fat: { dash: 'ana', year: 1990 }, ...BIKE_EQUIP_27 };
// Speed at the end of the round dial of the cars that have one.
export const DIAL_NEW = { s800: 180, tr6: 220, f850: 160, p959: 340, mach: 220, volga: 180, p504: 200, evo190: 260, w212: 260, hako: 240, sx180: 260, ...DIAL_27 };
// How often each of the everyday ones drives by.
export const KINDS_NEW = { w212: 14, p504: 5, volga: 3, evo190: 2, ...KINDS_27 };
// Engines in the terms of sound/engines.js, and the recordings they are blended with.
export const ENGINES_NEW = (C, { V8X, ALT, ONE }) => ({
  ...ENGINES_27(C, { V8X, ALT, ONE }),
  s800: C({ seq: ONE(4), d: 0.198, pl: 0.5, head: 'tube', pipe: 36, sil: [6, 5, 1.9], tip: 34, air: 'carb', ai: 0.95, mech: 'chain', mk: 0.7, ro: 0.5, hot: 0.4, lev: 0.95 }),
  tr6: C({ seq: ALT(6), d: 0.416, pl: 0.45, pipe: 48, two: 1, gap: 0.05, sil: [9, 5, 2.4], tip: 44, ai: 0.7, mech: 'push', mk: 0.7, ro: 0.55, hot: 0.45 }),
  f850: C({ seq: ONE(4), d: 0.211, pl: 0.35, pipe: 34, sil: [5, 4, 0.6], tip: 30, air: 'carb', ai: 0.5, mech: 'push', mk: 0.75, ro: 0.6, hot: 0.3, lev: 0.9 }),
  p959: C({ seq: ALT(6), d: 0.475, tb: 0.5, bov: 'flutter', air: 'tb', pipe: 62, sil: [16, 6, 0.8], tip: 74, mech: 'air', mk: 0.7, ro: 0.5, hot: 0.6, lev: 1.05 }),
  mach: C({ seq: V8X, d: 0.72, pl: 0.5, pipe: 60, two: 1, gap: 0.336, sil: [14, 4, 2.6], tip: 60, air: 'carb', ai: 0.8, mech: 'push', mk: 0.6, ro: 1, hot: 0.55, lev: 1.12 }),
  volga: C({ seq: ONE(4), d: 0.611, pl: 0.4, pipe: 48, sil: [14, 12, 2.7], tip: 45, air: 'carb', ai: 0.4, mech: 'push', mk: 0.8, ro: 0.6, hot: 0.2, lev: 0.9 }),
  p504: C({ seq: ONE(4), d: 0.493, pl: 0.45, pipe: 45, sil: [12, 10, 2.6], tip: 42, air: 'carb', ai: 0.45, mech: 'push', mk: 0.7, ro: 0.5, hot: 0.2, lev: 0.9 }),
  evo190: C({ seq: ONE(4), d: 0.616, pl: 0.55, head: 'tube', pipe: 58, sil: [12, 6, 2.7], tip: 64, air: 'itb', ai: 0.95, mech: 'chain', ro: 0.55, hot: 0.6, lev: 1.05 }),
  w212: C({ seq: ALT(6), d: 0.583, pl: 0.45, pipe: 60, two: 1, gap: 0.08, sil: [26, 16, 3.1], tip: 80, ai: 0.4, mech: 'di', mk: 0.35, ro: 0.2, hot: 0.15, lev: 0.82 }),
  hako: C({ seq: ALT(6), d: 0.3315, pl: 0.6, head: 'long', pipe: 55, sil: [6, 3, 2.6], tip: 62, air: 'carb', ai: 1.15, mech: 'old', ro: 0.6, hot: 0.65, rasp: 0.6, lev: 1.05 }),
  sx180: C({ seq: ONE(4), d: 0.4995, tb: 0.5, bov: 'flutter', air: 'tb', ai: 0.6, pipe: 72, sil: [10, 3, 2.8], tip: 100, mech: 'chain', ro: 0.55, hot: 0.8, lev: 1.06 }),
  vsp: C({ bike: 1, two2: 1, seq: ONE(1), d: 0.146, pl: 0.25, head: 'exp', pipe: 28, sil: [1.6, 3, 0.2], tip: 18, air: 'carb', ai: 0.5, mech: 'air', mk: 0.8, ro: 0.9, hot: 0, lev: 0.85 }),
  ybr: C({ bike: 1, seq: ONE(1), d: 0.124, pl: 0.6, head: 'tube', pipe: 28, sil: [2.6, 4, 0.4], tip: 26, air: 'carb', ai: 0.45, mech: 'air', mk: 0.75, ro: 0.5, hot: 0.15, lev: 0.82 }),
  herald: C({ bike: 1, seq: ONE(1), d: 0.124, pl: 0.6, head: 'tube', pipe: 28, sil: [2, 2, 0.5], tip: 26, air: 'carb', ai: 0.5, mech: 'air', mk: 0.8, ro: 0.6, hot: 0.25, lev: 0.88 }),
  cafe: C({ bike: 1, seq: ONE(1), d: 0.499, pl: 0.7, head: 'tube', pipe: 40, sil: [2.2, 2, 0.5], tip: 40, air: 'carb', ai: 0.7, mech: 'push', mk: 0.9, ro: 0.95, hot: 0.55, lev: 1.02 }),
  nc7: C({ bike: 1, seq: ONE(2), at: [0, 270], d: 0.372, pl: 0.45, head: 'cast', pipe: 42, sil: [6, 7, 0.5], tip: 38, ai: 0.5, mk: 0.5, ro: 0.4, hot: 0.25, lev: 0.92 }),
  cb11: C({ bike: 1, seq: [0, 1, 1, 0], d: 0.285, pl: 0.6, head: 'long', pipe: 40, two: 1, gap: 0.05, sil: [6, 5, 0.6], tip: 40, ai: 0.6, mech: 'air', mk: 0.7, ro: 0.35, hot: 0.35 }),
  tri9: C({ bike: 1, seq: ONE(3), d: 0.282, pl: 0.5, head: 'long', pipe: 46, sil: [4, 3, 0.3], tip: 42, air: 'itb', ai: 0.9, mk: 0.6, ro: 0.45, hot: 0.6, rasp: 0.5, lev: 1.06 }),
  fat: C({ bike: 1, seq: [0, 1], at: [0, 315], d: 0.67, pl: 0.7, head: 'uneq', pipe: 44, two: 1, gap: 0.4, sil: [3.4, 1.5, 0.5], tip: 46, air: 'carb', ai: 0.5, mech: 'push', mk: 0.9, ro: 1, hot: 0.5, lev: 1.1 }),
});
export const TAKES_NEW = { i4s: 's800 evo190', i6o: 'tr6 hako', i4o: 'f850 volga p504', f6: 'p959', v8x: 'mach', v6: 'w212', i4x: 'sx180', t2: 'vsp', s0: 'ybr herald', s1: 'cafe', cp2: 'nc7', i4e: 'cb11', p2: 'tri9', hd: 'fat' };
export const SIGN_NEW = { s800: 'ucurtma', tr6: 'yelken', f850: 'zeytin', p959: 'roket', mach: 'zar', volga: 'ayi', p504: 'kugu', evo190: 'anahtar', w212: 'kusak', hako: 'semsiye', sx180: 'denizyildizi', vsp: 'salyangoz', tri9: 'kirlangic', herald: 'cay', ybr: 'simit', nc7: 'cam', fat: 'kaktus', cafe: 'testi', cb11: 'mantar', ...SIGN_27 };
// Exhaust outlets of the cars: [x, y, z, radius]; one side is mirrored unless the car stands in ONE_NEW.
export const PIPES_NEW = { s800: [[-0.313, 0.333, 1.609, 0.022]], tr6: [[0.22, 0.27, 1.86, 0.024]], f850: [[-0.295, 0.188, 1.758, 0.024]], p959: [[0.352, 0.325, 2.103, 0.045]], mach: [[0.479, 0.35, 2.222, 0.033]], volga: [[0.361, 0.268, 2.411, 0.026]], p504: [[-0.34, 0.27, 2.1, 0.024]], evo190: [[-0.32, 0.31, 2.178, 0.032], [-0.4, 0.31, 2.178, 0.032]], w212: [[0.571, 0.308, 2.397, 0.045]], hako: [[0.447, 0.212, 2.173, 0.05]], sx180: [[-0.473, 0.157, 2.246, 0.06]], ...PIPES_27 };
export const ONE_NEW = { f850: 1, volga: 1, p504: 1, evo190: 1, sx180: 1, ...ONE_27 };
for (const k in TAKES_27) TAKES_NEW[k] = `${TAKES_NEW[k] ? TAKES_NEW[k] + ' ' : ''}${TAKES_27[k]}`;
