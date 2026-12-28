// The calendar and the climate of Türkiye. Weather is not drawn by lot: it is read from slow waves of time and place, so every town has its own,
// fronts travel from west to east, a forecast is true, and a town looks right when you arrive after days away.
import { BY } from './tr/atlas.js';
import { MAP } from './tr/active.js';
import { L } from './config.js';
import { clamp, clamp01, lerp, smoothstep } from './util.js';

/* ---------- calendar ---------- */
export const MONTHS = [['January', 'Ocak'], ['February', 'Şubat'], ['March', 'Mart'], ['April', 'Nisan'], ['May', 'Mayıs'], ['June', 'Haziran'], ['July', 'Temmuz'], ['August', 'Ağustos'], ['September', 'Eylül'], ['October', 'Ekim'], ['November', 'Kasım'], ['December', 'Aralık']];
export const DAYS = [['Monday', 'Pazartesi'], ['Tuesday', 'Salı'], ['Wednesday', 'Çarşamba'], ['Thursday', 'Perşembe'], ['Friday', 'Cuma'], ['Saturday', 'Cumartesi'], ['Sunday', 'Pazar']];
const MS = 864e5, num = (y, m, d) => Math.round(Date.UTC(y, m, d) / MS);
// Fixed days of the year; the moving religious feasts are left out, because their dates differ from year to year.
export const HOLIDAYS = [[0, 1, ['New Year', 'Yılbaşı']], [3, 23, ['National Sovereignty and Children’s Day', 'Ulusal Egemenlik ve Çocuk Bayramı']], [4, 1, ['Labour and Solidarity Day', 'Emek ve Dayanışma Günü']], [4, 19, ['Commemoration of Atatürk, Youth and Sports Day', 'Atatürk’ü Anma, Gençlik ve Spor Bayramı']], [6, 15, ['Democracy and National Unity Day', 'Demokrasi ve Milli Birlik Günü']], [7, 30, ['Victory Day', 'Zafer Bayramı']], [9, 29, ['Republic Day', 'Cumhuriyet Bayramı']], [10, 10, ['Atatürk Memorial Day', 'Atatürk’ü Anma Günü']], [11, 31, ['New Year’s Eve', 'Yılbaşı gecesi']]];
export function civil(n) { const d = new Date(n * MS), y = d.getUTCFullYear(); return { n, y, m: d.getUTCMonth(), d: d.getUTCDate(), w: (d.getUTCDay() + 6) % 7, doy: n - num(y, 0, 1) }; }
export const seasonOf = (m) => (m > 1 && m < 5 ? 'spring' : m > 4 && m < 8 ? 'summer' : m > 7 && m < 11 ? 'autumn' : 'winter');
export const holiday = (c) => HOLIDAYS.find((h) => h[0] === c.m && h[1] === c.d)?.[2] || null;
// Every night the calendar moves on by this many days. All of them are one more than whole weeks, so the days of the week still follow each other.
export const STEPS = [1, 8, 15, 29];
export const START = num(2026, 5, 15); // Monday, 15 June 2026
// The first date of a season on which the weekday agrees with the day counter of the save (day 0 is a Monday).
export function dateFor(day, season = 'summer') { let n = num(2026, { spring: 3, summer: 5, autumn: 9, winter: 0 }[season] ?? 5, 12); while (civil(n).w !== ((day % 7) + 7) % 7) n++; return n; }
export const dateText = (c, year = false) => L(`${DAYS[c.w][0]}, ${c.d} ${MONTHS[c.m][0]}${year ? ` ${c.y}` : ''}`, `${c.d} ${MONTHS[c.m][1]}${year ? ` ${c.y}` : ''}, ${DAYS[c.w][1]}`);

/* ---------- places ---------- */
// Monthly means in degrees at the height given last, share of wet hours in per cent, chance of morning fog, and the swing between night and day.
const R = {
  home: { t: [2, 3, 7, 12, 17, 23, 26, 26, 21, 15, 9, 4], w: [34, 32, 28, 24, 16, 9, 4, 4, 9, 20, 28, 34], f: 0.1, a: 4.5, h: 12 },
  marmara: { t: [6, 6.4, 8.5, 13, 17.8, 22.5, 25, 25, 21, 16, 11.5, 8], w: [40, 36, 32, 25, 18, 13, 9, 9, 15, 26, 33, 41], f: 0.16, a: 4, h: 40 },
  ege: { t: [9, 9.7, 12, 16.2, 21, 25.8, 28.3, 28, 24, 19, 14, 10.6], w: [32, 29, 23, 19, 12, 5, 2, 2, 6, 14, 24, 34], f: 0.07, a: 5, h: 30 },
  akdeniz: { t: [10, 10.7, 13, 16.5, 20.8, 25.5, 28.7, 28.5, 25.2, 20.6, 15.2, 11.5], w: [31, 28, 21, 15, 10, 4, 1, 1, 4, 13, 20, 32], f: 0.03, a: 4.5, h: 50 },
  ic: { t: [0.5, 2, 6.2, 11.4, 16.2, 20.3, 23.7, 23.6, 19, 13, 6.7, 2.4], w: [31, 29, 29, 29, 27, 17, 7, 6, 9, 17, 22, 32], f: 0.17, a: 6.5, h: 890 },
  karadeniz: { t: [7.4, 7.2, 8.6, 12, 16.2, 20.7, 23.4, 23.7, 20.4, 16.4, 12.2, 9.2], w: [37, 36, 38, 38, 35, 31, 27, 29, 33, 38, 36, 38], f: 0.22, a: 3.2, h: 35 },
  dogu: { t: [-9.5, -8, -2.3, 5.4, 10.6, 14.9, 19.3, 19.4, 14.4, 8, 0.5, -6], w: [33, 33, 34, 37, 36, 23, 13, 12, 13, 24, 27, 33], f: 0.1, a: 7, h: 1890 },
  guneydogu: { t: [5.7, 7, 11, 16.4, 22.4, 28.3, 32, 31.5, 27, 20.3, 12.8, 7.6], w: [30, 29, 26, 22, 14, 3, 1, 1, 2, 12, 19, 29], f: 0.05, a: 6.5, h: 520 },
};
const lonOf = (x) => 25.502 + x * 0.012866, latOf = (y) => (42.299 - y * 0.010003) * 0.017453, cache = new Map();
// Where the weather is asked for: a town, a road between two towns (half of each) or the present map. A winter storm on a pass is met at the height of the pass.
export function spot(id = MAP.id) {
  if (!id || id === 'home') id = 'meridian'; if (cache.has(id)) return cache.get(id); let o; const road = id.startsWith?.('yol:') && MAP.cur?.id === id ? MAP.cur.road : null;
  if (road) return roadSpot(road, MAP.cur);
  const q = BY.get(id) || BY.get('meridian'), k = q.id === 'meridian' ? R.home : R[q.r]; let h = 7; for (const c of q.id) h = (h * 31 + c.charCodeAt(0)) % 997; o = { id: q.id, r: q.r, a: k, b: k, k, x: q.x, y: q.y, alt: q.alt, seed: h }; cache.set(id, o); return o;
}
export function roadSpot(road, def = null) { const a = spot(road.a.id), b = spot(road.b.id), t = def?.secs ? (def.sec + 0.5) / def.secs : 0.5; return { id: `yol:${road.id}`, r: road.a.r, a: a.k, b: b.k, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, alt: def?.alt ?? Math.max(road.a.alt, road.b.alt, road.top || 0), seed: (a.seed + b.seed) % 997 }; }
// How warm or cold the place is against the coast in winter: decides how early leaves turn and fall.
export const chill = (p) => clamp((9 - month(p, 't', 15)) / 18, -0.2, 1);
const month = (p, key, doy) => { const m = (((doy - 15) / 30.44) % 12 + 12) % 12, i = Math.floor(m), f = m - i, j = (i + 1) % 12, v = (k) => lerp(k[key][i], k[key][j], f); return (v(p.a) + v(p.b)) / 2; };

/* ---------- slow waves ---------- */
const h1 = (s, n) => { let a = Math.imul(n ^ (s * 374761393), 668265263); a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
const wave = (s, t) => { const n = Math.floor(t), f = t - n; return lerp(h1(s, n), h1(s, n + 1), f * f * (3 - 2 * f)); };
const rank = (v, sd) => 1 / (1 + Math.exp(-(v / sd) * 1.7)); // a bell-shaped value becomes an even one between 0 and 1

// The sky over a place. `t` counts hours since the save began, `doy` is the day of the year, `salt` belongs to the save.
export function sky(p, t, doy, salt = 0) {
  const ls = (lonOf(p.x) - 27) * 1.5, h = ((t % 24) + 24) % 24, tf = t - ls + salt * 137, u = 0.62 * (wave(11, tf / 21) - 0.5) + 0.34 * (wave(p.seed + 40, (t + salt * 91) / 11) - 0.5) + 0.16 * (wave(p.seed + 41, (t + salt * 53) / 3.6) - 0.5), r = rank(u, 0.205), w = clamp(month(p, 'w', doy) / 100, 0.004, 0.6), wet = r < w, inten = wet ? clamp01((w - r) / Math.max(0.08, w)) : 0, near = clamp01((r - w) / 0.4);
  const win = 0.5 + 0.5 * Math.cos(((doy - 18) / 365) * 6.2832), cold = (wave(31, tf / 53) - 0.5) * 2 * lerp(3.2, 6.4, win) + (wave(p.seed + 44, t / 17) - 0.5) * 2.4, alt = p.alt - (p.a.h + p.b.h) / 2, amp = (p.a.a + p.b.a) / 2, clear = clamp01(near * 1.6), T = month(p, 't', doy) - alt * 0.0056 + cold + amp * Math.cos(((h - 15) / 12) * Math.PI) * lerp(0.35, 1, clear) * lerp(1.15, 0.8, win) - inten * 2.2;
  const wind = 5 + 22 * wave(p.seed + 45, t / 7) ** 1.6 + inten ** 2 * 34 + (p.r === 'ege' || p.r === 'marmara' ? 4 : 0), fogP = ((p.a.f + p.b.f) / 2) * (0.6 + 0.9 * win) * smoothstep(11.5, 8, h) * smoothstep(1, 4, h) + (h > 21.5 ? 0.03 : 0), fog = !wet && wind < 17 && wave(p.seed + 46, t / 9) < fogP * 1.4 + 0.02;
  let s; if (wet) { if (T > 2.6) s = inten > 0.82 && (T > 9 || wind > 38) ? 'stormy' : inten > 0.36 ? 'rainy' : 'drizzle'; else if (T > 0.4) s = 'sleet'; else s = inten > 0.62 ? 'blizzard' : 'snow'; } else if (fog) s = 'foggy'; else s = near < 0.34 ? 'cloudy' : near < 0.8 ? 'partly' : T < -1.5 && (h < 10 || h > 20) ? 'frost' : 'sunny';
  return { s, T, inten, wind, wet, r, w, chance: Math.round(clamp01((w - r + 0.1) / 0.2) * 100), snow: s === 'snow' ? 0.5 + inten * 1.4 : s === 'blizzard' ? 2 + inten * 2.6 : s === 'sleet' ? 0.25 + inten * 0.4 : 0, rain: s === 'drizzle' ? 0.8 : s === 'rainy' ? 2.5 + inten * 4 : s === 'stormy' ? 9 : s === 'sleet' ? 1 : 0, clear };
}
// What it feels like with the wind on the skin, or in damp heat.
export const feels = (T, wind, wet) => (T < 11 && wind > 5 ? 13.12 + 0.6215 * T - 11.37 * wind ** 0.16 + 0.3965 * T * wind ** 0.16 : T > 26 ? T + 1.5 + (wet ? 2 : 0) : T - (wet ? 1.5 : 0));

/* ---------- sun ---------- */
// Height of the sun, its direction on the map (x east, z south) and the times it rises and sets, by date and place. The clock is the same in the whole country.
export function sunAt(p, doy, hour) { const lat = latOf(p.y), dec = -0.4091 * Math.cos(((doy + 10) / 365) * 6.2832), H = (hour - noon(p)) * 0.2618, y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H); return [-Math.cos(dec) * Math.sin(H), y, -(Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H))]; }
export const noon = (p) => 12 + (45 - lonOf(p.x)) / 15;
export function daylight(p, doy) { const lat = latOf(p.y), dec = -0.4091 * Math.cos(((doy + 10) / 365) * 6.2832), c = clamp((-0.0145 - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec)), -1, 1), h = Math.acos(c) / 0.2618, n = noon(p); return [n - h, n + h]; }
// How far autumn colour, bare branches and spring blossom have come on this day of the year, a little earlier where it is cold.
export function leaves(p, doy) { const c = chill(p) * 16, a = doy + c, s = doy - c, up = (x, a0, a1) => smoothstep(a0, a1, x); return { autumn: up(a, 262, 303) * (1 - up(a, 322, 346)), bare: Math.max(up(a, 312, 348), 1 - up(s, 72, 104)), spring: up(s, 82, 108) * (1 - up(s, 128, 150)), fallen: up(a, 285, 322) * (1 - up(a, 350, 364)) + (doy < 20 ? 0.15 : 0) }; }
