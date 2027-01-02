// What a car can wear and what it costs. The same description drives the garage preview, the world car and the save file.
import { tamponOk, tamponPrice } from './tampon/index.js';
import { EX0, cleanEx } from './sound/parts.js';
import { cleanMir } from './mirrors.js';
import { AMBIENTS, CALIPERS, CLUSTER_NAMES, COST, DASHES, EXHAUSTS, FINISHES, GRILLES, LED_COLORS, MIRRORS, PAINTS, PARTS, PLATES, RIMS, RIM_COLORS, SEATS, TIRES, UPGRADES, VEHICLES } from './config.js';
import { LOGOS, LOGO_FIN } from './emblem.js';
import { MODES } from './drivemode.js';
import { cleanEl } from './elektronik.js';
import { clamp } from './util.js';
import { cleanSetup, defaultSetup } from './setup.js';
import { cleanTyres, newTyres } from './tyres.js';
import { PAINT_NEW } from './arrivals.js';

export const DEFAULT_PAINT = { c7: '#0c0d0f', m3: '#1746a2', m340: '#8a9199', cls: '#c3c7cb', cayenne: '#16181b', rs7: '#a11c25', g63: '#16181b', m4: '#c3c7cb', rs6: '#4b5157', gls: '#5b3a29', spyder: '#f2b705', m5: '#0f5f6e', s: '#16181b', passat: '#4b5157', golf: '#1746a2', golfb: '#0d0e10', e60: '#1746a2', mt07: '#1b48c4', duke: '#e8560c', vino: '#4aa3b2', bravo: '#c8130f', cub: '#b3141a', r3: '#0f4bd6', v4: '#c20a14', ds200: '#c41c1c', dt125: '#e6e2d2', kx300: '#2fbf2a', rod: '#0d0f11', glide: '#0c0d0f', hyper: '#e8a21c', e46: '#1746a2', ae86: '#ecebe6', pgt: '#a11c25', astra: '#c9a02a', p930: '#8a9199', r34: '#1238a0', p570: '#e8501a', sl3: '#b9bdc0', mini: '#0f3d28', nsx: '#b3151b', giulia: '#9c1a1c', f500: '#3f7f96', mx5: '#b3151b', beetle: '#2f7480', civic: '#e6e8ea', ken: '#e4e2da', z280: '#d9861a', ...PAINT_NEW };
// Which car's part a choice stands for.
export const RIM_SRC = (v, id) => (v && VEHICLES[v] ? v : id);
export const SPOILERS = { none: ['None', 'Yok'], lip: ['Lip', 'Lip'], ducktail: ['Ducktail', 'Ördek kuyruğu'], wing: ['Wing', 'Kanat'] };
export const STRIPES = { 0: ['None', 'Yok'], 1: ['Twin', 'Çift'], 2: ['Wide', 'Geniş'], 3: ['Offset', 'Yan çizgi'] };
export const TINTS = { 0.32: ['Clear', 'Açık'], 0.5: ['Standard', 'Standart'], 0.75: ['Dark', 'Koyu'], 0.93: ['Limo', 'Limuzin'] };
export const HEADLIGHTS = { '#f4f8ff': ['White', 'Beyaz'], '#ffe2a6': ['Warm', 'Sıcak'], '#bcd6ff': ['Ice blue', 'Buz mavisi'], '#ffe65c': ['Yellow', 'Sarı'] };

// The number that tells one car from every other, for its whole life and through every owner.
const newVin = () => { let s = 'SD3'; for (let i = 0; i < 14; i++) s += 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'[Math.floor(Math.random() * 33)]; return s; };
export function defaultCar(id) {
  // cond is the body, eng the engine, tire the tread, paintC the lacquer; svc is the mileage of the last service; at names the garage it sleeps in.
  return { id, vin: newVin(), up: { engine: 0, turbo: 0, brakes: 0, handling: 0, transmission: 0, suspension: 0, tires: 0, intake: 0, exhaust: 0, ecu: 0, cooling: 0, weight: 0 }, set: defaultSetup(), ty: newTyres(), trip: { d: 0, t: 0, f: 0 }, cond: 1, fuel: 1, dist: 0, eng: 1, tire: 1, paintC: 1, brk: 1, box: 1, sus: 1, dirt: 0, mud: 0, svc: 0, hist: [], at: 'home', rent: 0, mode: 'normal', own: 1, shop: null,
    look: { paint: DEFAULT_PAINT[id], finish: 'metallic', rim: 'std', rimColor: '', wheelSize: 1, height: 0, stiff: 0, led: '', spoiler: 'none', kit: false, stripe: 0, stripeColor: '#f4f4f1', tint: 0.5, headlight: '#f4f8ff', ...EXTRA(id) } };
}
// Every empty colour and every 'std' means: as it left the factory.
export const EXTRA = () => ({ ex: EX0(), tamF: 0, tamR: 0, bumperF: 0, bumperR: 0, skirt: 0, exhaust: 'std', grille: 'std', mirror: 'std', tireType: 'road', tireW: 1, caliper: '', plate: 'eu', plateText: 'SD 3D 01', dash: 'std', cluster: 'std', seat: '', ambient: '#ff8a4a', smoke: 0, logo: '', logoFin: 'chrome', logoCol: '' });
export const plateClean = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9ÇĞİÖŞÜ \-]/g, '').slice(0, 9).trim();
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
// Rebuilds a car record from untrusted save data, replacing anything unusable with a default.
// Saves from before the real cars arrived: every old car becomes one of the new ones, keeping its paint, upgrades and history.
const OLD = { sedan: 'm340', hatch: 'm3', muscle: 'cls', suv: 'g63', sports: 'spyder', supercar: 'm5' };
export function cleanCar(raw) {
  if (raw && Object.hasOwn(OLD, raw.id)) { const l = raw.look || {}, keep = {}; for (const k of ['paint', 'finish', 'stripe', 'stripeColor', 'headlight', 'led', 'height', 'stiff', 'plate', 'plateText', 'ambient', 'tireType', 'wheelSize']) if (k in l) keep[k] = l[k]; raw = { ...raw, id: OLD[raw.id], look: keep }; }
  if (!raw || !Object.hasOwn(VEHICLES, raw.id)) return null; const d = defaultCar(raw.id), l = raw.look || {}, o = d.look; if (Number.isFinite(raw.wash)) d.wash = num(raw.wash, 0, 4, 4); if (raw.mir) d.mir = cleanMir(raw.mir); if (typeof raw.vin === 'string' && /^[\w-]{8,40}$/.test(raw.vin)) d.vin = raw.vin; for (const k in d.up) d.up[k] = Math.round(num(raw.up?.[k], 0, 3, 0)); d.cond = num(raw.cond, 0, 1, 1); d.fuel = num(raw.fuel, 0, 1, 1); d.dist = num(raw.dist, 0, 1e9, 0);
  for (const k of ['paint', 'stripeColor', 'headlight', 'ambient']) if (isHex(l[k])) o[k] = l[k]; for (const k of ['led', 'rimColor', 'caliper', 'seat']) if (l[k] === '' || isHex(l[k])) o[k] = l[k]; if (FINISHES[l.finish]) o.finish = l.finish; if (typeof l.rim === 'string' && Object.hasOwn(RIMS, l.rim)) o.rim = l.rim; if (SPOILERS[l.spoiler]) o.spoiler = l.spoiler; o.wheelSize = Math.round(num(l.wheelSize, 0, 2, 1)); o.height = num(l.height, -0.04, 0.07, 0); o.stiff = num(l.stiff, -1, 2, 0); o.kit = !!l.kit; o.stripe = Math.round(num(l.stripe, 0, 3, 0)); o.tint = num(l.tint, 0.3, 0.98, 0.5);
  for (const k of ['tamF', 'tamR']) o[k] = tamponOk(raw.id, Math.round(num(l[k], 0, 20, 0)), k[3]); for (const k of ['bumperF', 'bumperR', 'skirt']) o[k] = Math.round(num(l[k], 0, PARTS[k].length - 1, 0)); for (const [k, t] of [['exhaust', EXHAUSTS], ['grille', GRILLES], ['mirror', MIRRORS], ['tireType', TIRES], ['plate', PLATES], ['dash', DASHES], ['cluster', CLUSTER_NAMES]]) if (typeof l[k] === 'string' && Object.hasOwn(t, l[k])) o[k] = l[k]; o.tireW = Math.round(num(l.tireW, 0, 2, 1)); o.smoke = Math.round(num(l.smoke, 0, 3, 0)); o.ex = cleanEx(l.ex); if (l.logo === 'none' || (typeof l.logo === 'string' && Object.hasOwn(LOGOS, l.logo))) o.logo = l.logo; if (typeof l.logoFin === 'string' && Object.hasOwn(LOGO_FIN, l.logoFin)) o.logoFin = l.logoFin; if (isHex(l.logoCol)) o.logoCol = l.logoCol; if (typeof l.plateText === 'string' && plateClean(l.plateText)) o.plateText = plateClean(l.plateText);
  for (const k of ['eng', 'tire', 'paintC', 'brk', 'box', 'sus']) d[k] = num(raw[k], 0, 1, 1); if (Object.hasOwn(MODES, raw.mode)) d.mode = raw.mode; if (raw.el) d.el = cleanEl(raw.el); if (raw.chain && typeof raw.chain === 'object') d.chain = { on: raw.chain.on ? 1 : 0, w: num(raw.chain.w, 0, 1, 1) }; d.own = Math.round(num(raw.own, 1, 9, 1)); if (Array.isArray(raw.prov)) d.prov = raw.prov.slice(-6).filter((q) => q && typeof q === 'object').map((q) => ({ n: String(q.n ?? '').slice(0, 24), d: Math.round(num(q.d, 0, 1e7, 0)), p: Math.round(num(q.p, 0, 1e9, 0)) })); if (raw.shop && Array.isArray(raw.shop.k)) d.shop = { t: num(raw.shop.t, 0, 1e12, 0), k: raw.shop.k.slice(0, 9).map(String) }; if (raw.loan) d.loan = 1; if (raw.test) d.test = 1; for (const k of ['dirt', 'mud']) d[k] = num(raw[k], 0, 1, 0); d.set = cleanSetup(raw.set); d.ty = cleanTyres(raw.ty, d.tire); d.trip = { d: num(raw.trip?.d, 0, 1e9, 0), t: num(raw.trip?.t, 0, 1e9, 0), f: num(raw.trip?.f, 0, 1e9, 0) }; d.svc = num(raw.svc, 0, 1e9, d.dist); d.rent = num(raw.rent, 0, 1e12, 0); if (typeof raw.at === 'string') d.at = raw.at.slice(0, 24); if (Array.isArray(raw.hist)) d.hist = raw.hist.slice(-24).filter((h) => h && typeof h.k === 'string').map((h) => ({ k: h.k.slice(0, 16), km: num(h.km, 0, 1e9, 0), c: Math.round(num(h.c, 0, 1e9, 0)), d: Math.round(num(h.d, 0, 1e7, 0)) })); return d;
}
// Parts of the exhaust centre. What is taken off costs nothing, what is fitted is paid by its size.
const EXC = { hd: [0, 1400, 1250], cat: [0, 900, 350], mid: [0, 250, 700, 600], sil: [0, 850, 400, 1600], dia: [0, 300, 450, 600], tip: [0, 180, 240, 320, 220, 260], pop: [0, 150, 350, 600], bov: [0, 280, 260, 60] };
export function exPrice(a, b) { let p = 0; for (const k in EXC) if ((a?.[k] || 0) !== (b?.[k] || 0)) p += EXC[k][b?.[k] || 0] || 0; if ((b?.dbk || 0) > 0 && !(a?.dbk > 0)) p += 60; return p; }
// Price of turning look `a` into look `b`.
export function lookPrice(a, b) {
  let p = exPrice(a.ex, b.ex); if (a.paint !== b.paint) p += COST.paint; if (a.finish !== b.finish) p += COST.finish; if (a.rim !== b.rim && b.rim !== 'std') p += COST.rims; if (a.rimColor !== b.rimColor && b.rimColor) p += COST.rimColor; if (a.wheelSize !== b.wheelSize) p += COST.wheelSize; if (a.height !== b.height || a.stiff !== b.stiff) p += COST.suspension; if (a.led !== b.led && b.led) p += COST.led; if (a.spoiler !== b.spoiler && b.spoiler !== 'none') p += COST.spoiler; if (a.kit !== b.kit && b.kit) p += COST.kit; if ((a.stripe !== b.stripe || (b.stripe && a.stripeColor !== b.stripeColor)) && b.stripe) p += COST.stripe; if (a.tint !== b.tint) p += COST.tint; if (a.headlight !== b.headlight) p += COST.headlight;
  for (const k of ['tamF', 'tamR']) if ((a[k] || 0) !== (b[k] || 0)) p += tamponPrice(b[k] || 0);
  for (const k of ['bumperF', 'bumperR', 'skirt', 'exhaust', 'grille', 'mirror', 'tireW', 'caliper', 'dash', 'cluster', 'seat', 'ambient', 'smoke']) if (a[k] !== b[k]) p += b[k] === 0 || b[k] === '' || b[k] === 'std' ? 0 : COST[k]; if (a.tireType !== b.tireType) p += TIRES[b.tireType].cost; if (a.plate !== b.plate || a.plateText !== b.plateText) p += COST.plate; if ((a.logo || '') !== (b.logo || '') && b.logo) p += COST.logo; if ((a.logoFin || 'chrome') !== (b.logoFin || 'chrome')) p += COST.logoFin; if ((a.logoCol || '') !== (b.logoCol || '') && b.logoCol) p += COST.logoCol; return p;
}
export const upgradePrice = (car, k, off = 0) => (car.up[k] >= 3 ? 0 : Math.round(UPGRADES[k].cost[car.up[k]] * (1 + VEHICLES[car.id].price / 180000) * (1 - off)));
// What the market says about a model; the economy fills these in.
export const MARKET = { k: () => 1, rare: () => 0 };
// The pieces a car's value is made of: list price, market, upgrades, condition, mileage and what its papers say.
export function valueParts(car) {
  const list = VEHICLES[car.id].price; let up = 0; for (const k in car.up) for (let i = 0; i < car.up[k]; i++) up += UPGRADES[k].cost[i] * 0.5; const km = (car.dist || 0) / 1000, rare = MARKET.rare(car.id), H = car.hist || [], sv = H.filter((h) => h.k === 'service').length, hits = H.filter((h) => h.k === 'repair' && h.c > list * 0.02).length, late = km - (car.svc || 0) / 1000 > (km > 2000 ? 40000 : 120);
  return { list, up, market: MARKET.k(car.id), cond: 0.6 + 0.4 * Math.min(car.cond, car.eng ?? 1), km: 1 - (0.13 * Math.min(1, km / 400) + 0.3 * Math.min(1, km / 180000)) * (1 - rare * 2.5), book: clamp(1 + Math.min(0.03, sv * 0.01) - (late ? 0.035 : 0) - Math.min(0.09, hits * 0.03) - Math.min(0.03, ((car.own || 1) - 1) * 0.008), 0.85, 1.03), rare: 1 + Math.max(0, rare) * 0.4 };
}
export function carValue(car) { const p = valueParts(car); return (p.list * p.market + p.up) * p.cond * p.km * p.book * p.rare; }

// Paint finishes: metalness, roughness, clear coat, its roughness, flake.
export const FIN = { gloss: [0.0, 0.28, 1, 0.03, 0], metallic: [0.55, 0.34, 1, 0.03, 1], pearl: [0.35, 0.3, 1, 0.02, 0.6], satin: [0.3, 0.5, 0.35, 0.45, 0], matte: [0.05, 0.78, 0, 0.6, 0] };
export { PAINTS, LED_COLORS, RIM_COLORS, CALIPERS, SEATS, AMBIENTS };
