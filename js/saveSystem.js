// Save data: two alternating checksummed slots in localStorage with an IndexedDB copy. Anything damaged falls back to the next good copy.
import { START } from './config.js';
import { cleanSteps } from './firststeps.js';
import { cleanGp, newGp } from './gfx.js';
import { VEHICLES } from './config.js';
import { cleanCar, defaultCar } from './customization.js';
import { cleanCloset, cleanLooks, cleanOutfit, defaultOutfit, starterCloset } from './wear.js';
import { cleanHomes } from './properties.js';
import { cleanCheats } from './admin.js';
import { cleanBusiness, newBusiness } from './business.js';
import { cleanAuction, newAuction } from './auction.js';
import { cleanEconomy, newEconomy } from './economy.js';
import { cleanGallery, newGallery } from './gallery.js';
import { cleanInsLog, cleanPolicy } from './insurance.js';
import { CATS, cleanLedger, newLedger } from './bank.js';
import { cleanTrack, newTrack } from './circuit.js';
import { cleanLicence, newLicence } from './school.js';
import { cleanTeam, newTeam } from './team.js';
import { cleanLaw, newLaw } from './police.js';
import { cleanEvents, newEvents } from './events.js';
import { cleanTravel, newTravel } from './tr/travel.js';
import { cleanClub, newClub } from './club.js';
import { cleanSea, newSea } from './boats.js';

const VER = 1, DB = 'streetdrive3d', OPS = 260, SMALL = 500;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);

const WX = ['sunny', 'partly', 'cloudy', 'drizzle', 'rainy', 'stormy', 'foggy', 'sleet', 'snow', 'blizzard', 'frost'];
// Date, weather seed, forced temperature and the snow of every place that has been seen.
const cleanSky = (r) => { const o = {}, n = (v, a, b) => (typeof v === 'number' && isFinite(v) && v >= a && v <= b ? v : undefined); if (!r || typeof r !== 'object') return o; if (n(r.date, 18000, 60000)) o.date = Math.round(r.date); o.salt = n(r.salt, 0, 1e6) || 0; const tf = n(r.tf, -40, 50); if (tf !== undefined) o.tf = tf; o.towns = {}; for (const k of Object.keys(r.towns || {}).slice(0, 90)) { const q = r.towns[k]; if (!q || typeof q !== 'object' || !/^[a-z0-9:_-]{2,60}$/i.test(k) || n(q.t, 0, 1e7) === undefined) continue; o.towns[k] = { t: q.t }; for (const f of ['g', 'm', 's', 'w', 'p', 'i', 'sa', 'l']) o.towns[k][f] = n(q[f], 0, 130) || 0; } if (Array.isArray(r.jobs)) o.jobs = r.jobs.slice(0, 8).filter((j) => j && typeof j.k === 'string' && j.k.length < 16).map((j) => ({ k: j.k, x: n(j.x, -1500, 1500) || 0, z: n(j.z, -1500, 1500) || 0, n: n(j.n, 0, 1e5) || 0, m: typeof j.m === 'string' ? j.m.slice(0, 60) : '' })); return o; };
export const defaultSettings = () => ({ lang: (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en', quality: 'auto', gp: newGp(), perf: false, adaptive: true, traffic: 'medium', master: 0.8, engine: 0.8, effects: 0.8, ambience: 0.7, units: 'kmh', assist: 2, trans: 'auto', clutch: 'auto', sens: 1, vib: true, camDist: 1, touch: 'wheel', pads: 'm', gasLock: false, autoFull: true, fps: 'auto', mirHud: 'signal', dayLen: 24, calStep: 8, weather: 'auto', season: 'auto', shake: true, gamepad: true, roadHelp: true, keepEngine: false, law: true, online: true, roadEv: 'normal' });
export const newProfile = () => ({ v: VER, tr: newTravel(), seq: 0, started: false, money: START.money, cars: [defaultCar(START.car)], steps: {}, cur: 0, missions: {}, found: [], stats: { dist: 0, top: 0, drift: 0, time: 0, earned: 0, walk: 0, talks: 0, photos: 0, washes: 0, slide: 0 }, pos: null, hour: 17.4, weather: 'sunny', collect: 1, xp: 0, homes: cleanHomes(null), outfit: defaultOutfit(), closet: starterCloset(defaultOutfit()), looks: [], day: 0, season: 'summer', sky: {}, boost: 0, notes: [], tx: [], led: newLedger(), adx: {}, biz: newBusiness(), auc: newAuction(), eco: newEconomy(), gal: newGallery(), insLog: [], track: newTrack(), licence: newLicence(), team: newTeam(), law: newLaw(), events: newEvents(), club: newClub(), sea: newSea(), jobs: { drag: 0, park: 0, deliver: 0, tour: 0, photo: 0, rent: 0 }, settings: defaultSettings() });

// Accepts any object and returns a playable profile.
export function sanitize(r) {
  const d = newProfile(); if (!r || typeof r !== 'object') return d; d.seq = num(r.seq, 0, 1e12, 0); d.started = !!r.started; d.money = Math.round(num(r.money, 0, 1e9, d.money)); const cars = Array.isArray(r.cars) ? r.cars.map((q) => { const c = cleanCar(q), p = c && cleanPolicy(q.ins); if (p) c.ins = p; return c; }).filter(Boolean) : []; d.cars = cars.slice(0, 40); if (!d.cars.length) d.cars = [defaultCar(START.car)]; d.cur = Math.round(num(r.cur, 0, d.cars.length - 1, 0)); d.collect = Math.round(num(r.collect, 1, Object.keys(VEHICLES).length, 1));
  if (r.missions && typeof r.missions === 'object') for (const k of Object.keys(r.missions).slice(0, 100)) { const m = r.missions[k]; if (m && typeof m === 'object') d.missions[k] = { medal: Math.round(num(m.medal, 0, 3, 0)), best: num(m.best, 0, 1e9, 0), runs: Math.round(num(m.runs, 0, 1e6, 0)) }; } if (Array.isArray(r.found)) d.found = [...new Set(r.found.filter((x) => typeof x === 'string'))].slice(0, 60); for (const k in d.stats) d.stats[k] = num(r.stats?.[k], 0, 1e12, 0);
  if (r.pos && ['x', 'y', 'z', 'yaw'].every((k) => typeof r.pos[k] === 'number' && isFinite(r.pos[k])) && Math.abs(r.pos.x) < 1500 && Math.abs(r.pos.z) < 1500) d.pos = { x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.pos.yaw }; d.hour = num(r.hour, 0, 24, d.hour); if (WX.includes(r.weather)) d.weather = r.weather; d.sky = cleanSky(r.sky);
  d.steps = cleanSteps(r.steps); d.homes = cleanHomes(r.homes); for (const c of d.cars) if (!d.homes[c.at]) c.at = 'home'; d.day = Math.round(num(r.day, 0, 1e7, 0)); d.boost = num(r.boost, 0, 1e9, 0); if (['spring', 'summer', 'autumn', 'winter'].includes(r.season)) d.season = r.season; for (const k in d.jobs) d.jobs[k] = Math.round(num(r.jobs?.[k], 0, 1e7, 0));
  if (Array.isArray(r.tx)) d.tx = r.tx.slice(-40).filter((t) => t && typeof t.a === 'number' && isFinite(t.a)).map((t) => ({ a: Math.round(t.a), t: String(t.t ?? '').slice(0, 40), d: num(t.d, 0, 1e7, 0), h: num(t.h, 0, 24, 0), c: Object.hasOwn(CATS, t.c) ? t.c : 'drive' })); d.led = cleanLedger(r.led); d.biz = cleanBusiness(r.biz, cleanCar); d.auc = cleanAuction(r.auc); d.eco = cleanEconomy(r.eco); d.gal = cleanGallery(r.gal); d.insLog = cleanInsLog(r.insLog); d.track = cleanTrack(r.track); d.licence = cleanLicence(r.licence); d.team = cleanTeam(r.team); d.law = cleanLaw(r.law); d.tr = cleanTravel(r.tr); if (r.tr && r.tr.map !== 'home' && (r.tr.v !== d.tr.v || r.tr.map !== d.tr.map)) d.pos = null; /* the maps were drawn anew */ d.events = cleanEvents(r.events); d.club = cleanClub(r.club); d.sea = cleanSea(r.sea); /* the switches of the admin mode; they do nothing until the server has confirmed the admin */ d.adx = cleanCheats(r.adx);
  d.outfit = cleanOutfit(r.outfit); d.closet = cleanCloset(r.closet, d.outfit); d.looks = cleanLooks(r.looks); if (Array.isArray(r.notes)) d.notes = r.notes.slice(-30).filter((n) => n && typeof n.t === 'string').map((n) => ({ t: n.t.slice(0, 80), p: String(n.p ?? '').slice(0, 160), k: String(n.k ?? '').slice(0, 12), d: num(n.d, 0, 1e7, 0), h: num(n.h, 0, 24, 0), r: !!n.r }));
  if (d.started && r.outfit && r.outfit.v !== 2) { const tr = r.settings?.lang === 'tr'; d.notes.push({ t: tr ? 'Karakterin yenilendi' : 'Your character has a new look', p: tr ? 'Yüzünü ve vücudunu garajdaki Gardırop’tan ayarla. Butik, berber, kuaför ve dövmeci AVM’nin yanındaki sokakta.' : 'Set face and body in the Wardrobe of your garage. The boutique, barber, hair salon and tattoo studio are on the street beside the mall.', k: 'shop', d: d.day, h: d.hour, r: false }); d.notes = d.notes.slice(-30); }
  /* saves from before careers existed are credited for the medals already won */ d.xp = Math.round(num(r.xp, 0, 1e9, Object.values(d.missions).reduce((a, m) => a + m.medal * 160, 0)));
  const s = r.settings || {}, o = d.settings, en = { lang: ['en', 'tr'], quality: ['auto', 'mini', 'low', 'medium', 'high', 'ultra'], traffic: ['off', 'low', 'medium', 'high'], roadEv: ['off', 'low', 'normal', 'high'], units: ['kmh', 'mph'], trans: ['auto', 'manual'], clutch: ['auto', 'manual'], touch: ['wheel', 'buttons', 'tilt'], pads: ['s', 'm', 'l'], fps: ['auto', '30', '60'], mirHud: ['off', 'signal', 'always'], weather: ['auto', ...WX], season: ['auto', 'spring', 'summer', 'autumn', 'winter'] }; for (const k in en) if (en[k].includes(s[k])) o[k] = s[k]; for (const k of ['master', 'engine', 'effects', 'ambience']) o[k] = num(s[k], 0, 1, o[k]); o.assist = Math.round(num(s.assist, 0, 2, 2)); o.camDist = num(s.camDist, 0.65, 1.8, 1); o.sens = num(s.sens, 0.5, 1.6, 1); o.dayLen = num(s.dayLen, 0, 120, 24); o.calStep = [1, 8, 15, 29].includes(s.calStep) ? s.calStep : 8; o.gp = cleanGp(s.gp); for (const k of ['adaptive', 'perf', 'shake', 'vib', 'gamepad', 'keepEngine', 'law', 'gasLock', 'autoFull', 'roadHelp', 'online']) if (typeof s[k] === 'boolean') o[k] = s[k]; return d;
}

// With `user` the copies belong to that account, so two people on one computer never see each other's world.
// `track` is on when the save is also kept on a server: then every money movement is noted as a numbered entry until the server has confirmed it.
export class SaveSystem {
  constructor(user = '') { this.status = 'new'; this.user = user; const k = user ? `${DB}.${user.slice(0, 13)}` : DB; this.slots = [`${k}.a`, `${k}.b`]; this.idk = user ? `save.${user}` : 'save'; this.track = false; this.q = { rev: 0, ops: [], fly: null, dirty: false }; this.onSave = null; }
  // Notes one movement of money. Small driving bonuses in a row share an entry.
  op(a, c, w = '', i = '') {
    if (!this.track) return; const o = this.q.ops, n = this.q.fly?.n || 0, l = o[o.length - 1]; if (!i && l && !l.i && o.length > n && l.c === c && l.w === w && Math.abs(a) < SMALL && Math.sign(a) === Math.sign(l.a) && Math.abs(l.a) < 20000) { l.a += a; this.q.dirty = true; return; }
    o.push({ id: crypto.randomUUID(), a, c, w: String(w).slice(0, 40), ...(i ? { i } : {}) }); this.q.dirty = true; if (o.length - n > OPS) this.pack(n);
  }
  // After a very long time without a connection, plain entries of one kind are added up.
  pack(n) { const o = this.q.ops, keep = o.slice(0, n), sum = {}; for (const e of o.slice(n)) { if (e.i || Math.abs(e.a) > 40000) { keep.push(e); continue; } const k = e.c + (e.a > 0 ? '+' : '-'), s = sum[k]; if (s && Math.abs(s.a + e.a) < 60000) s.a += e.a; else { sum[k] = { ...e }; keep.push(sum[k]); } } this.q.ops = keep; }
  use(d, q) { this.data = d; if (q) this.q = q; }
  drop() { for (const k of this.slots) try { localStorage.removeItem(k); } catch { /* closed */ } this.idb('readwrite', (s) => s.delete(this.idk)); }
  read(k) { let t = null; try { t = localStorage.getItem(k); } catch { return { bad: false }; } if (!t) return { bad: false }; try { const o = JSON.parse(t); if (!o || typeof o.d !== 'string' || hash(o.d + (o.q || '')) !== o.h) return { bad: true }; return { bad: false, data: JSON.parse(o.d), q: o.q ? JSON.parse(o.q) : null }; } catch { return { bad: true }; } }
  idb(mode, fn) { return new Promise((res) => { let done = false; const end = (v) => { if (!done) { done = true; res(v); } }; setTimeout(() => end(null), 1500); try { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onerror = () => end(null); q.onsuccess = () => { try { const db = q.result, t = db.transaction('s', mode), r = fn(t.objectStore('s')); t.oncomplete = () => { end(r.result ?? null); db.close(); }; t.onerror = t.onabort = () => { end(null); db.close(); }; } catch { end(null); } }; } catch { end(null); } }); }
  async load() {
    const r = this.slots.map((k) => this.read(k)), good = r.filter((x) => x.data).sort((a, b) => (b.data.seq || 0) - (a.data.seq || 0)); let d = good[0]?.data, q = good[0]?.q, bad = r.some((x) => x.bad); if (!d) { const t = await this.idb('readonly', (s) => s.get(this.idk)); if (t && typeof t.d === 'string' && hash(t.d + (t.q || '')) === t.h) { try { d = JSON.parse(t.d); q = t.q ? JSON.parse(t.q) : null; } catch { bad = true; } } } this.status = d ? (bad ? 'recovered' : 'ok') : bad ? 'corrupt' : 'new'; this.found = !!d; this.known = !!q; if (q && Array.isArray(q.ops)) this.q = { rev: q.rev || 0, ops: q.ops.filter((e) => e && typeof e.id === 'string' && Number.isFinite(e.a)), fly: q.fly || null, dirty: !!q.dirty, ...(q.wipe ? { wipe: q.wipe } : {}), ...(Number.isFinite(q.mine) ? { mine: q.mine } : {}), ...(q.deal && typeof q.deal.deal === 'string' ? { deal: q.deal } : {}) }; this.data = sanitize(d); return this.data;
  }
  save() { const d = this.data; d.seq = (d.seq || 0) + 1; const t = JSON.stringify(d), q = this.track ? JSON.stringify(this.q) : undefined, rec = { h: hash(t + (q || '')), d: t, ...(q ? { q } : {}) }; let ok = false; try { localStorage.setItem(this.slots[d.seq % 2], JSON.stringify(rec)); ok = true; } catch { ok = false; } this.idb('readwrite', (s) => s.put(rec, this.idk)); this.onSave?.(); return ok; }
  reset() { const keep = this.data.settings; this.data = newProfile(); this.data.settings = keep; if (this.track) { this.q.ops = this.q.ops.slice(0, this.q.fly?.n || 0); this.q.wipe = (this.q.wipe || 0) + 1; this.q.dirty = true; } this.save(); this.save(); return this.data; }
}
