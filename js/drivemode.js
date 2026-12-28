// Driving modes. Each one is a set of factors on the car's own numbers; Normal is exactly one everywhere, so the car drives as it always did.
import { L, VEHICLES } from './config.js';
import { equip, newEl } from './elektronik.js';
import { clamp01, damp, lerp } from './util.js';

const $ = (s) => document.querySelector(s);
/* ped pedal curve (below 1 opens sooner), map throttle answer, up/dn shift points, shift gear change time, steer speed of the wheel, lock most steering angle, dmp dampers, bar anti-roll bars,
   slip how much wheelspin traction control lets through, tc off below 0, loose how much slide the stability control allows, front share of an all-wheel drive's front axle, rear grip of the rear tyres,
   lsd locking of the differential, slide whether throttle and steering alone start a drift, fuel use, snd loudness, pop bangs from the exhaust */
export const NORMAL = Object.freeze({ ped: 1, map: 1, up: 0, dn: 0, shift: 1, steer: 1, lock: 1, dmp: 1, bar: 1, slip: 0, tc: 1, loose: 0, front: 1, rear: 1, lsd: 1, slide: 0, fuel: 1, snd: 1, pop: 1 });
const SPORT = { ped: 0.82, map: 1.45, up: 0.13, dn: 0.12, shift: 0.74, steer: 1.12, lock: 1, dmp: 1.18, bar: 1.12, slip: 0.35, tc: 1, loose: 0.3, front: 0.88, rear: 1, lsd: 1.25, slide: 0, fuel: 1.12, snd: 1.12, pop: 1.8 };
const PLUS = { ped: 0.7, map: 2, up: 0.27, dn: 0.22, shift: 0.52, steer: 1.22, lock: 1, dmp: 1.34, bar: 1.24, slip: 0.85, tc: 1, loose: 0.55, front: 0.74, rear: 1, lsd: 1.5, slide: 0, fuel: 1.25, snd: 1.26, pop: 3.2 };
const DRIFT = { ped: 0.72, map: 2, up: 0.3, dn: 0.26, shift: 0.55, steer: 1.5, lock: 1.22, dmp: 1.12, bar: 1.1, slip: 9, tc: 0, loose: 0.92, front: 0.16, rear: 0.93, lsd: 2.4, slide: 1, fuel: 1.3, snd: 1.22, pop: 3 };
const CALM = { ...NORMAL, ped: 1.12, map: 0.9, up: -0.05, fuel: 0.88, snd: 0.94 };
const ECO = { ...NORMAL, ped: 1.38, map: 0.7, up: -0.12, dn: -0.05, shift: 1.1, steer: 0.94, dmp: 0.95, fuel: 0.76, snd: 0.86, pop: 0.2 };
const COMFORT = { ...NORMAL, ped: 1.14, map: 0.85, up: -0.06, dn: -0.02, shift: 1.2, steer: 0.94, dmp: 0.8, bar: 0.86, fuel: 0.92, snd: 0.9, pop: 0.6 };
const RACE = { ...PLUS, ped: 0.66, map: 2.3, up: 0.34, dn: 0.3, shift: 0.42, steer: 1.26, dmp: 1.5, bar: 1.4, slip: 1.2, loose: 0.7, front: 0.72, lsd: 1.9, fuel: 1.35, snd: 1.32, pop: 3.6 };
// `start` is the gear it pulls away in, `join` how firmly the axles of an all-wheel drive are tied together.
const SNOW = { ...NORMAL, ped: 1.7, map: 0.5, up: -0.14, dn: -0.06, shift: 1.25, steer: 0.9, dmp: 0.85, bar: 0.8, front: 1.12, lsd: 1.8, fuel: 0.95, snd: 0.9, pop: 0, start: 2, join: 1.7 };
const OFF = { ...NORMAL, ped: 1.6, map: 0.6, up: 0.04, dn: 0.08, shift: 1.15, steer: 0.88, dmp: 0.72, bar: 0.4, slip: 0.7, loose: 0.25, front: 1.1, lsd: 2.6, fuel: 1.08, pop: 0.3, join: 2 };
/* f factors on the car, e what the mode asks of the electronics: esp and tcs 2 on, 1 sport, 0 off; lock differential locks where the car has them, hdc hill descent.
   ok decides which cars offer it: v the car's data, q its equipment. */
const ON = { esp: 2, tcs: 2, lock: 0, hdc: 0, awd: 0 };
export const MODES = {
  eco: { n: ['Eco', 'Eko'], s: ['ECO', 'EKO'], c: '#59c98b', d: ['Soft pedal, early gears, least fuel', 'Yumuşak gaz, erken vites, en az yakıt'], f: ECO, e: ON, ok: (v, q) => q.year >= 2005 },
  comfort: { n: ['Comfort', 'Konfor'], s: ['COMFORT', 'KONFOR'], c: '#9fc8d8', d: ['Soft springs and gentle gears', 'Yumuşak süspansiyon ve sakin vitesler'], f: COMFORT, e: ON, ok: (v, q) => q.year >= 2005 },
  normal: { n: ['Normal', 'Normal'], s: ['NORMAL', 'NORMAL'], c: '#e9e6df', d: ['Balanced, as the maker set it up', 'Dengeli, fabrika ayarı'], f: NORMAL, e: ON },
  sport: { n: ['Sport', 'Spor'], s: ['SPORT', 'SPOR'], c: '#ffb02e', d: ['Sharper pedal, quicker gears, firmer car', 'Keskin gaz, hızlı vites, daha sert araç'], f: SPORT, e: ON },
  plus: { n: ['Sport+', 'Spor+'], s: ['SPORT+', 'SPOR+'], c: '#ff4d2e', d: ['Holds the revs, slides a little, loudest', 'Devri yüksek tutar, biraz kaydırır, en gür ses'], f: PLUS, e: { ...ON, esp: 1, tcs: 1, awd: 1 } },
  race: { n: ['Race', 'Yarış'], s: ['RACE', 'YARIŞ'], c: '#ff2e63', d: ['For the track: hardest set-up, the helpers hardly step in', 'Pist için: en sert ayar, destekler çok az karışır'], f: RACE, e: { ...ON, esp: 1, tcs: 1, awd: 1 }, ok: (v, q) => !!q.race },
  dyn: { n: ['Dynamic', 'Dinamik'], s: ['DYNAMIC', 'DİNAMİK'], c: '#4b8dff', d: ['Reads your driving and moves between calm and sporty', 'Sürüşünü okur, sakin ile sportif arasında kendi geçer'], f: null, e: ON },
  drift: { n: ['Drift', 'Drift'], s: ['DRIFT', 'DRİFT'], c: '#b56bff', d: ['Power to the back, traction control off, more lock', 'Güç arkaya, çekiş kontrolü kapalı, daha çok direksiyon açısı'], f: DRIFT, e: { ...ON, esp: 0, tcs: 0, awd: 2 }, ok: (v) => v.drive !== 'fwd' },
  snow: { n: ['Snow', 'Kar'], s: ['SNOW', 'KAR'], c: '#bfeaff', d: ['Pulls away gently in second gear, every helper on', 'İkinci viteste yumuşak kalkar, bütün destekler açık'], f: SNOW, e: ON, ok: (v, q) => !!q.esp && !v.rider },
  off: { n: ['Off-road', 'Arazi'], s: ['OFF-ROAD', 'ARAZİ'], c: '#c79a5b', d: ['Fine pedal, locked axles, holds back downhill', 'Hassas gaz, kilitli akslar, inişte frenler'], f: OFF, e: { ...ON, esp: 1, tcs: 2, lock: 5, hdc: 1 }, ok: (v, q) => !!q.hdc },
  ind: { n: ['Individual', 'Özel'], s: ['INDIVIDUAL', 'ÖZEL'], c: '#ffd166', d: ['Everything as you set it yourself', 'Her şeyi kendin ayarlarsın'], f: null, e: null, ok: (v, q) => !!q.esp && !v.rider },
};
/* Motorcycles with throttle by wire. pw most power, eb engine braking, wh how high the front wheel may float (as a share of a radian), slip and loose as above, but on top of what the lean allows. */
const two = (o) => ({ ...NORMAL, pw: 1, eb: 1, wh: 0, ...o }), offers = (k) => (v, q) => !!q.modes?.includes(k);
Object.assign(MODES, {
  rain: { n: ['Rain', 'Yağmur'], s: ['RAIN', 'YAĞMUR'], c: '#6fb8ff', d: ['Less power, soft throttle, helpers step in early', 'Az güç, yumuşak gaz, destekler erken devreye girer'], f: two({ ped: 1.4, map: 0.6, pw: 0.6, eb: 0.5, wh: -0.02, slip: -0.45, up: -0.08, dn: -0.04, dmp: 0.85, steer: 0.94, fuel: 0.9, snd: 0.92, pop: 0.3 }), e: ON, ok: offers('rain') },
  city: { n: ['City', 'Şehir'], s: ['CITY', 'ŞEHİR'], c: '#59c98b', d: ['Calm throttle and early gears for traffic', 'Trafik için sakin gaz ve erken vites'], f: two({ ped: 1.18, map: 0.85, pw: 0.85, eb: 0.85, up: -0.05, dmp: 0.9, fuel: 0.88, snd: 0.95, pop: 0.6 }), e: ON, ok: offers('city') },
  tour: { n: ['Touring', 'Tur'], s: ['TOUR', 'TUR'], c: '#9fc8d8', d: ['Full power, soft springs, light engine braking', 'Tam güç, yumuşak süspansiyon, hafif motor freni'], f: two({ ped: 1.05, eb: 0.7, dmp: 0.82, fuel: 0.92 }), e: ON, ok: offers('tour') },
  track: { n: ['Track', 'Pist'], s: ['TRACK', 'PİST'], c: '#ff2e63', d: ['Direct throttle, hard springs, helpers leave you room', 'Doğrudan gaz, sert süspansiyon, destekler sana alan bırakır'], f: two({ ped: 0.8, map: 2, eb: 0.75, wh: 0.14, slip: 0.7, loose: 0.6, up: 0.24, dn: 0.18, shift: 0.7, dmp: 1.4, steer: 1.1, fuel: 1.3, snd: 1.2, pop: 2.6 }), e: { ...ON, esp: 1, tcs: 1 }, ok: offers('track') },
  pers: { n: ['Personal', 'Kişisel'], s: ['PERSONAL', 'KİŞİSEL'], c: '#ffd166', d: ['Throttle, engine braking, springs and helpers as you like them', 'Gaz, motor freni, süspansiyon ve destekler senin ayarınla'], f: null, e: null, ok: offers('pers') },
});
const BSPORT = two({ ped: 0.9, map: 1.45, wh: 0.06, slip: 0.35, loose: 0.3, up: 0.12, dn: 0.1, shift: 0.85, dmp: 1.18, steer: 1.05, fuel: 1.12, snd: 1.1, pop: 1.8 });
for (const k of ['normal', 'sport', 'plus', 'race', 'dyn', 'drift', 'eco', 'comfort']) { const old = MODES[k].ok || (() => true); MODES[k].ok = (v, q) => (v.rider ? (k === 'normal' ? !q.modes : k === 'sport' ? !!q.modes?.includes('sport') : false) : old(v, q)); }
export const MODE_ORDER = Object.keys(MODES);
// The set of factors that a mode means on this machine.
export const factors = (k, id, ind) => (k === 'ind' ? own(ind) : k === 'pers' ? own2(ind) : k === 'sport' && VEHICLES[id].rider ? BSPORT : MODES[k].f);
const own2 = (i) => two({ ped: [1.35, 1, 0.82][i.eng], map: [0.65, 1, 1.9][i.eng], pw: [0.7, 1, 1][i.eng], eb: [0.45, 0.8, 1][i.box], up: [-0.06, 0, 0.18][i.eng], dmp: [0.82, 1, 1.36][i.sus], steer: [0.94, 1, 1.1][i.str], slip: [0.9, 0.4, 0][i.tcs], wh: [0.3, 0.1, 0][i.esp], loose: [0.7, 0.35, 0][i.esp] });
export const modesOf = (id) => MODE_ORDER.filter((k) => !MODES[k].ok || MODES[k].ok(VEHICLES[id], equip(id)));
// The own mode is put together from three steps for engine, gearbox, steering and suspension.
const PART = { eng: [['ped', 'map', 'fuel', 'snd', 'pop'], [ECO, NORMAL, PLUS]], box: [['up', 'dn', 'shift'], [COMFORT, NORMAL, PLUS]], str: [['steer'], [COMFORT, NORMAL, PLUS]], sus: [['dmp', 'bar'], [COMFORT, NORMAL, RACE]] };
export function own(ind) { const o = { ...NORMAL }; for (const k in PART) { const [f, l] = PART[k]; for (const q of f) o[q] = l[ind[k] ?? 1][q]; } o.slip = [0.85, 0.5, 0][ind.tcs]; o.loose = [0.55, 0.35, 0][ind.esp]; o.front = ind.awd ? 0.72 : 1; o.lsd = ind.sus === 2 ? 1.4 : 1; return o; }
export class DriveMode {
  constructor(g) { this.g = g; this.heat = 0; this.mix = { ...NORMAL }; }
  get list() { return modesOf(this.g.rec.id); }
  get cur() { const r = this.g.rec, m = r?.mode; return MODES[m] && (!MODES[m].ok || MODES[m].ok(VEHICLES[r.id], equip(r.id))) ? m : equip(r?.id).modes ? 'city' : 'normal'; }
  get tag() { const k = this.cur; return k === 'normal' ? null : { t: L(...MODES[k].s), c: MODES[k].c }; }
  set(k, quiet = false) { if (!this.list.includes(k)) return; const g = this.g; if (this.cur !== k) { g.rec.mode = k; g.audio.ui('tick'); this.preset(); } this.heat = 0; this.apply(1); g.ui.modeDraw(!quiet); g.ui.driveDraw?.(); }
  next(d = 1) { const l = this.list, i = l.indexOf(this.cur); this.set(l[(i + d + l.length) % l.length]); }
  // A mode sets the helpers the way it needs them; after that the driver may change each one. "Help" in the settings caps what is switched on by itself.
  preset() { const r = this.g.rec, el = (r.el ||= newEl()), k = this.cur, a = this.g.settings.assist, e = k === 'ind' || k === 'pers' ? { ...ON, esp: el.ind.esp, tcs: el.ind.tcs, awd: el.ind.awd } : MODES[k].e, cap = (v) => (k === 'ind' || k === 'pers' ? v : Math.min(v, a === 0 ? 0 : a === 1 ? 1 : 2)); el.esp = cap(e.esp); el.tcs = cap(e.tcs); el.awd = e.awd === 2 && !equip(r.id).two ? 1 : e.awd; el.lock = e.lock & (equip(r.id).dl || 0); el.hdc = e.hdc; if (VEHICLES[r.id].rider) el.abs = a > 0 ? 1 : 0; }
  // Dynamic: hard throttle, braking and cornering raise the temper within two seconds, calm driving lets it fall over a quarter of a minute.
  update(dt) {
    const ph = this.g.player.ph; if (this.cur !== 'dyn') { if (ph.M !== this.want) this.apply(1); return; }
    const e = clamp01(Math.max((ph.throttle - 0.45) * 1.7, ph.brake * 1.1 * clamp01(ph.speed / 12), (Math.abs(ph.accel.x) - 2.6) / 4.5)); this.heat = damp(this.heat, e, e > this.heat ? 1.1 : 0.16, dt); this.apply(0);
  }
  apply(now) { const k = this.cur, r = this.g.rec, ph = this.g.player?.ph; if (!ph) return; if (now) { const el = (r.el ||= newEl()); if (el.v !== 1) { el.v = 1; this.preset(); } ph.E.s = el; } if (k !== 'dyn') { this.want = factors(k, r.id, r.el.ind); ph.M = this.want; return; } const h = this.heat, a = h < 0.4 ? CALM : SPORT, b = h < 0.4 ? SPORT : PLUS, q = h < 0.4 ? h / 0.4 : (h - 0.4) / 0.6, m = this.mix; for (const f in NORMAL) m[f] = lerp(a[f], b[f], q); this.want = m; ph.M = m; }
}
// The switch beside the rev counter: one press opens the list, the next one chooses.
export const ModeUI = {
  modeHtml() { return '<div id="dmode"><button id="dmb" data-a="dmode"></button><div id="dml" role="group" hidden></div></div>'; },
  // `tell` puts what the mode does into the switch itself for a moment; nothing covers the road.
  modeDraw(tell = false) {
    const b = $('#dmb'), l = $('#dml'); if (!b) return; clearTimeout(this.dmD); if (tell) this.dmD = setTimeout(() => this.modeDraw(), 2800); const k = this.g.mode.cur, M = MODES[k]; b.style.setProperty('--m', M.c); b.innerHTML = `<b>${L(...M.n)}</b><small>${tell ? L(...M.d) : L('Drive mode', 'Sürüş modu')}</small>`; b.setAttribute('aria-label', L('Drive mode', 'Sürüş modu')); b.setAttribute('aria-expanded', String(!l.hidden));
    l.innerHTML = this.g.mode.list.map((q) => `<button data-a="dmset:${q}" class="${q === k ? 'on' : ''}" style="--m:${MODES[q].c}" aria-pressed="${q === k}">${L(...MODES[q].n)}</button>`).join('') + `<button data-a="drv:open=help" class="dmx">${L('Driving screen', 'Sürüş ekranı')}</button>`;
  },
  modePlace() { const e = $('#dmode'), c = this.gc; if (!e || !c?.clientWidth) return; const r = c.getBoundingClientRect(); e.style.right = `${Math.round(innerWidth - r.left + 6)}px`; e.style.bottom = `${Math.round(innerHeight - r.bottom + (this.touch ? 6 : 18))}px`; e.classList.toggle('tall', innerWidth < 620); },
  modeAct(a, v) { const l = $('#dml'); if (a === 'dmode') { l.hidden = !l.hidden; this.modeDraw(); clearTimeout(this.dmT); if (!l.hidden) this.dmT = setTimeout(() => { l.hidden = true; this.modeDraw(); }, 6000); return true; } if (a === 'dmset') { l.hidden = true; this.g.mode.set(v); return true; } return false; },
};
