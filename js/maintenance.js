// Everything a car collects with use: dirt, tyre and engine wear, heat, mileage, and the services that put it right.
import { L, TIRES, VEHICLES } from './config.js';
import { G } from './materials.js';
import { NAMES, newTyres } from './tyres.js';
import { clamp, clamp01, damp, lerp } from './util.js';

export const SERVICE_KM = 60; // recommended distance between services
export const SERVICE = {
  repair: ['Bodywork repair', 'Kaporta onarımı'], engine: ['Engine overhaul', 'Motor bakımı'], service: ['Oil and filters', 'Yağ ve filtre'], tires: ['New tyres', 'Yeni lastik'], brakes: ['Pads and discs', 'Balata ve disk'], box: ['Gearbox overhaul', 'Şanzıman bakımı'], sus: ['Dampers and bushes', 'Amortisör ve burçlar'], air: ['Puncture and pressure', 'Patlak ve hava basıncı'], paint: ['Polish and lacquer', 'Pasta ve vernik'], wash: ['Wash', 'Yıkama'], fuel: ['Fuel', 'Yakıt'], tow: ['Tow truck', 'Çekici'],
};
// The wearing parts besides engine and tyres: the field in the car's record, and what the driver notices.
export const WEAR = { brk: ['brakes', ['Brakes', 'Fren']], box: ['box', ['Gearbox', 'Şanzıman']], sus: ['sus', ['Suspension', 'Süspansiyon']] };
// How long the workshop needs, in game hours. Small jobs are done while you wait, a crushed body takes the better part of a day.
export const hours = (k, r) => ({ repair: 0.5 + (1 - r.cond) * 8, engine: 1 + (1 - r.eng) * 6, service: 0.75, tires: 0.5, air: 0.2, paint: 0.75 + (1 - r.paintC) * 4, wash: 0.25, brakes: 1.25, box: 4, sus: 2 })[k] || 0.5;
export const hoursText = (h) => (h < 1 ? `${Math.max(5, Math.round((h * 60) / 5) * 5)} ${L('min', 'dk')}` : `${(Math.round(h * 2) / 2).toString()} ${L('h', 'saat')}`);
// A part works as new until a good half of it is gone, then it fades.
export const partK = (v) => clamp01((v ?? 1) / 0.55);
export class Maintenance {
  constructor(game) { this.g = game; this.t = 0; this.told = {}; this.lastCond = null; }
  reset() { this.told = {}; this.lastCond = null; const p = this.g.player?.ph; if (p) p.temp = 62; }
  since(r = this.g.rec) { return Math.max(0, (r.dist - r.svc) / 1000); }
  // Leaking, flat or simply not at the pressure the owner has set.
  airless(r) { return r.ty.l.some((l) => l > 0) || r.ty.p.some((p, i) => Math.abs(p - (i < 2 ? r.set.pf : r.set.pr)) > 1.5); }
  due(r) { return this.since(r) >= SERVICE_KM; }
  // Workshop prices for one car. `off` is the owner's workshop discount.
  price(k, r, off = 0) {
    const f = 1 + VEHICLES[r.id].price / 90000, T = TIRES[r.look.tireType] || TIRES.road, c = { repair: (1 - r.cond) * 1400 * f, engine: (1 - r.eng) * 2600 * f, service: 90 * f, tires: (1 - r.tire) * (420 + T.cost * 0.35) * f, paint: (1 - r.paintC) * 700 * f, brakes: (1 - r.brk) * 520 * f, box: (1 - r.box) * 1900 * f, sus: (1 - r.sus) * 980 * f, wash: 15, air: this.airless(r) ? 35 : 0 }[k] || 0; { const E = this.g.eco; if (k === 'tires') off += E.open('tyre') ? 0.08 : 0; else if (k !== 'wash' && k !== 'air' && E.open('parts')) off += 0.05; } return Math.max(0, Math.round(c * (1 - off)));
  }
  log(r, k, cost) { (r.hist ||= []).push({ k, km: r.dist / 1000, c: Math.round(cost), d: this.g.weather.day }); if (r.hist.length > 24) r.hist.shift(); }
  // Carries out a job on any car the player owns, including the one being driven.
  fix(k, r) {
    const pl = this.g.player, live = pl && pl.rec === r; if (k === 'repair') { r.cond = 1; if (live) pl.repair(); } if (k === 'engine') { r.eng = 1; if (live) pl.ph.eng = 1; } if (k === 'service') { r.svc = r.dist; if (live) { pl.ph.temp = Math.min(pl.ph.temp, 90); } } if (k === 'tires') { r.tire = 1; r.ty = newTyres(); r.ty.p = [r.set.pf, r.set.pf, r.set.pr, r.set.pr]; if (live) { Object.assign(pl.ph.tyres.st, r.ty); r.ty = pl.ph.tyres.st; pl.ph.tread = 1; pl.ph.tyres.apply(); } } if (k === 'air') { if (live) pl.ph.tyres.patch(); else { r.ty.l = [0, 0, 0, 0]; r.ty.p = [r.set.pf, r.set.pf, r.set.pr, r.set.pr]; } } if (k === 'brakes') r.brk = 1; if (k === 'box') r.box = 1; if (k === 'sus') r.sus = 1; if (live) this.feel(r, pl.ph); if (k === 'paint') r.paintC = 1; if (k === 'wash') { r.dirt = 0; r.mud = 0; } if (live) pl.model.grime(r.dirt, r.mud, 1 - r.paintC); this.told = {};
  }
  // Whether a job is worth offering, and the ones that are.
  needs(k, r) { return k === 'service' ? this.since(r) >= 1 : k === 'air' ? this.airless(r) : k === 'wash' ? Math.max(r.dirt, r.mud) > 0.08 : r[{ repair: 'cond', engine: 'eng', brakes: 'brk', box: 'box', sus: 'sus', paint: 'paintC', tires: 'tire' }[k]] < 0.975; }
  open(r, ks = ['repair', 'engine', 'service', 'brakes', 'box', 'sus', 'paint', 'tires', 'air']) { return ks.filter((k) => this.needs(k, r)); }
  // Worn parts change how the car drives; in good order all three factors are exactly one.
  feel(r, ph) { ph.brkK = lerp(0.5, 1, partK(r.brk)); ph.boxK = lerp(2.1, 1, partK(r.box)); ph.susK = lerp(0.5, 1, partK(r.sus)); }
  // Cars that were left at the workshop are ready when their time has come.
  workshop() {
    const g = this.g, d = g.save.data, now = g.career.clock; for (const r of d.cars) if (r.shop && now >= r.shop.t) { for (const k of r.shop.k) this.fix(k, r); r.shop = null; const n = VEHICLES[r.id].name; g.ui.toast(L(`The ${n} is ready`, `${n} hazır`), L('It is back in your garage', 'Garajına bırakıldı'), 6); g.ui.notify?.(L('Workshop', 'Servis'), L(`The ${n} is ready`, `${n} hazır`), 'car'); g.carDirty = g.carDirty || r === g.rec; g.persist(); }
  }
  // Wear of brakes, gearbox and suspension from how the car is really driven.
  parts(dt, r, ph) {
    if (ph.god) return; const K = ph.D.wearK, v = ph.speed; if (ph.brake > 0.05) r.brk = clamp01(r.brk - ph.brake * 9 * v * dt * 1.3e-5 * K); if (ph.gear !== this.lastG) { if (this.lastG !== undefined && ph.running && v > 1) r.box = clamp01(r.box - (0.00028 + 0.0005 * clamp01((ph.rpm / ph.s.red - 0.85) * 6)) * K); this.lastG = ph.gear; }
    let t = 0; for (const w of ph.wheels) { t += Math.abs((w.y0 ?? w.y) - w.y); w.y0 = w.y; } r.sus = clamp01(r.sus - ((this.g.player.dust || 0) * v * 1.5e-5 * dt + Math.min(t, 0.2) * 5e-4) * K - Math.max(0, (this.condS ?? ph.cond) - ph.cond) * 0.35); this.condS = ph.cond;
  }
  update(dt) {
    const g = this.g, pl = g.player, ph = pl.ph, r = pl.rec, sp = ph.speed, wet = G.uWet.value, rain = G.uRain.value;
    // Heat: load and revs against airflow, a thermostat and a fan.
    const air = g.weather.air, rr = ph.rpm / ph.s.red, late = clamp01((this.since(r) - SERVICE_KM) / SERVICE_KM), heat = ph.running ? (0.24 + 1.5 * ph.load * rr + 0.35 * rr) * (ph.eng < 0.4 ? 1.5 : 1) * (ph.cond < 0.35 ? 1.45 : 1) * (1 + 0.25 * late) * ph.D.heatK : 0; const fit = ph.two ? clamp(200 / ph.s.perf.top, 1, 4) : 1; /* a small engine is cooled well enough at its own pace */ let cool = ((ph.temp - air) / 70) * (0.2 + sp * fit * 0.035 + (ph.temp > 97 && ph.running ? 0.55 : 0)); if (ph.temp < 88) cool *= ph.running ? 0.2 : 0.6; ph.temp = clamp(ph.temp + (heat - cool) * dt * (ph.temp < 80 && ph.running ? 5 : 1.6), air, 140);
    if (ph.running && !ph.god) ph.eng = Math.max(0.05, ph.eng - dt * ((ph.temp > 118 ? 0.0045 : 0) + (rr > 1 ? 0.0006 : 0) + (ph.speed / 1000) * 0.0011 * (1 + late * 3)) * ph.D.wearK);
    if (pl !== this.lastP) { this.lastP = pl; this.lastG = undefined; this.condS = ph.cond; } this.parts(dt, r, ph);
    // Tyres wear with distance and quickly while they slide.
    ph.tyres.update(dt, air, wet); for (const i of ph.tyres.news.splice(0)) { const n = L(...NAMES[i]); g.audio.ui('no'); g.ui.toast(L(`Puncture, ${n}`, `Lastik patladı, ${n}`), L('Change it from your phone or see a tyre shop', 'Telefondan değiştir ya da lastikçiye uğra'), 6); g.ui.notify?.(L('Puncture', 'Lastik patladı'), n, 'car'); }
    // Dust from dry roads, mud from wet ground; rain rinses the dust off again.
    const off = pl.dust || 0; r.dirt = clamp01(r.dirt + dt * (sp * 0.000016 + off * 0.012 * (1 - wet) - rain * 0.006)); r.mud = clamp01(r.mud + dt * (off * 0.03 * wet - rain * 0.0012 * (off > 0 ? 0 : 1))); const c = ph.cond; if (this.lastCond !== null && c < this.lastCond) r.paintC = clamp01(r.paintC - (this.lastCond - c) * 0.7); this.lastCond = c; r.paintC = clamp01(r.paintC - dt * r.mud * 0.00003);
    g.assist.update(dt);
    this.t -= dt; if (this.t > 0) return; this.t = 1; r.eng = ph.eng; r.tire = ph.tread; this.feel(r, ph); this.workshop(); const say = (k, on, t, p) => { if (on && !this.told[k]) { this.told[k] = 1; g.ui.toast(t, p, 6); g.ui.notify?.(t, p, 'car'); g.audio.ui('count'); } if (!on) this.told[k] = 0; };
    say('hot', ph.temp > 112, L('Engine overheating', 'Motor hararet yaptı'), L('Ease off and let it cool', 'Gazı kes, soğumasını bekle')); say('tire', ph.tread < 0.22, L('Tyres nearly worn out', 'Lastikler bitmek üzere'), L('A tyre shop can fit a new set', 'Lastikçide yenisini taktırabilirsin')); say('svc', this.due(r), L('Service due', 'Bakım zamanı geldi'), L('Visit the workshop for fresh oil', 'Yağ değişimi için tamirhaneye uğra')); say('eng', ph.eng < 0.4, L('Engine worn', 'Motor yıprandı'), L('Power is down until it is overhauled', 'Bakım yapılana kadar güç düşük')); say('brk', r.brk < 0.3, L('Brake pads worn', 'Fren balataları bitti'), L('Stopping takes longer until they are changed', 'Değişene kadar durma mesafen uzar')); say('box', r.box < 0.3, L('Gearbox worn', 'Şanzıman yıprandı'), L('Gear changes are slow', 'Vitesler geç geçiyor')); say('sus', r.sus < 0.3, L('Dampers worn', 'Amortisörler bitti'), L('The car floats over bumps', 'Araç tümseklerde yüzüyor')); say('fuel', ph.fuel < ph.s.tank * 0.12, L('Low fuel', 'Yakıt azaldı'), L('Fuel stations are marked F on the map', 'Benzinlikler haritada F ile gösterilir'));
  }
}
void damp; void lerp;
