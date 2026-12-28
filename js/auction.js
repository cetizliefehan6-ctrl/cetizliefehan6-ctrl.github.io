// The auction hall: four lots every four hours, rival bidders with limits of their own, a countdown, and a counter for the player's cars.
import { L, VEHICLES, VEHICLE_ORDER } from './config.js';
import { carValue, cleanCar, defaultCar } from './customization.js';
import { person } from './business.js';
import { clamp, fmtMoney } from './util.js';

const U = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], r50 = (v) => Math.round(v / 50) * 50;
export const EVERY = 4, FEE = 0.05, CUT = 0.04, LIST = 90;
const RARE = [['#6a2c70', 'pearl'], ['#0f5f6e', 'pearl'], ['#e8501a', 'gloss'], ['#1f3d2a', 'satin'], ['#c9a227', 'metallic'], ['#101214', 'matte']], PLAIN = ['#f0f0ec', '#c3c7cb', '#4b5157', '#16181b', '#a11c25', '#1746a2', '#5b3a29'];
export const step = (v) => (v < 15000 ? 250 : v < 40000 ? 500 : v < 100000 ? 1000 : 2500);
export const newAuction = () => ({ slot: -1, lots: [], mine: [], log: [], won: 0, sold: 0 });
export class Auction {
  constructor(game) { this.g = game; this.live = null; }
  get d() { return this.g.save.data.auc; }
  get slot() { return Math.floor(this.g.career.clock / EVERY); }
  get left() { return (this.slot + 1) * EVERY - this.g.career.clock; }
  // Puts new cars in the hall when a session starts and settles the player's unsold listings from the last one.
  sync() {
    const d = this.d, s = this.slot; if (d.slot === s) return; if (d.slot >= 0) for (const m of [...d.mine]) if (!m.done) this.settle(m); d.slot = s; this.live = null; const lots = []; for (let k = 0; k < 4; k++) lots.push(this.make(s, k)); d.lots = lots; this.changed = true;
  }
  make(s, k) {
    const rare = Math.random() < 0.28, id = rare ? pick(VEHICLE_ORDER.filter((q) => VEHICLES[q].price >= 60000)) : pick(VEHICLE_ORDER), c = defaultCar(id), q = rare ? pick(RARE) : [pick(PLAIN), 'metallic']; c.look.paint = q[0]; c.look.finish = q[1]; c.cond = rare ? U(0.92, 1) : U(0.5, 0.97); c.eng = rare ? U(0.92, 1) : U(0.55, 1); c.dist = Math.round((rare ? U(800, 24000) : U(9000, 160000)) * 1000); c.svc = c.dist - U(0, 9e6); c.tire = U(0.3, 1);
    if (rare) { for (const u of pick([['engine', 'turbo'], ['engine', 'suspension', 'brakes'], ['turbo', 'transmission', 'tires']])) c.up[u] = 1 + Math.floor(Math.random() * 3); c.look.kit = Math.random() < 0.5; c.look.caliper = '#c8102e'; } const yrs = 1 + Math.floor(Math.random() * (rare ? 6 : 14)), own = 1 + Math.floor(Math.random() * (rare ? 2 : 4)), hit = !rare && Math.random() < 0.4;
    return { i: `${s}.${k}`, car: c, rare, est: r50(carValue(c) * (rare ? 1.18 : 0.86)), seen: false, done: false, by: '', at: 0, yrs, own, hit, note: hit ? Math.round(U(1, 3)) : 0 };
  }
  // The player's car leaves the garage and waits for the next session.
  list(ci, res) { const g = this.g, d = g.save.data, c = d.cars[ci]; if (!c || c.rent || c.shop || ci === d.cur || d.cars.filter((q) => !q.rent).length < 2 || this.d.mine.filter((m) => !m.done).length >= 3) return false; if (!g.bank.spend(LIST, L('Listing fee', 'İlan ücreti'), { cat: 'fee' })) return false; d.cars.splice(ci, 1); if (d.cur > ci) d.cur--; this.d.mine.push({ i: `m${this.slot}.${Math.floor(Math.random() * 1e6)}`, car: c, res: r50(Math.max(0, res)), est: r50(carValue(c) * 0.9), done: false, by: '', at: 0, mine: true }); g.audio.ui('buy'); g.persist(); return true; }
  withdraw(i) { const g = this.g, k = this.d.mine.findIndex((m) => m.i === i && !m.done); if (k < 0 || (this.live && this.live.lot.i === i)) return false; const at = g.career.room(); if (!at) { g.audio.ui('no'); g.ui.toast(L('Your garages are full', 'Garajların dolu'), ''); return false; } const m = this.d.mine.splice(k, 1)[0]; m.car.at = at; g.save.data.cars.push(m.car); g.persist(); return true; }
  limits(v, rare) { return Array.from({ length: 4 + Math.floor(Math.random() * 3) }, () => ({ n: person(), max: v * U(0.55, rare ? 1.16 : 1.04), z: U(0.5, 1) })); }
  // A session nobody watched: the second-highest limit decides the price.
  settle(m) { const l = this.limits(carValue(m.car), false).sort((a, b) => b.max - a.max), p = r50(Math.min(l[0].max, l[1].max + step(l[1].max))); this.end(m, p >= m.res ? l[0].n : '', p); }
  end(m, by, p) {
    const g = this.g, d = this.d; if (by) g.eco.book(m.car.id, p, m.car.dist / 1000, m.car.cond, 'auc', by === 'me' ? L('You', 'Sen') : by); m.done = true; m.by = by; m.at = p; if (m.mine) { if (by) { const cut = Math.round(p * (1 - CUT)); g.bank.move(cut, VEHICLES[m.car.id].name, { cat: 'cars', ref: `auc:${m.i}` }); d.sold++; g.career.xp(60); g.ui.notify(L('Sold at auction', 'Müzayedede satıldı'), `${VEHICLES[m.car.id].name} · ${fmtMoney(p)}`, 'car'); this.log(m, by, p, 'sold'); d.mine.splice(d.mine.indexOf(m), 1); } else { m.done = false; const at = g.career.room(); if (at) { m.car.at = at; g.save.data.cars.push(m.car); d.mine.splice(d.mine.indexOf(m), 1); g.ui.notify(L('Reserve not met', 'Alt fiyata ulaşılmadı'), L('Your car is back in the garage', 'Aracın garaja döndü'), 'car'); } else g.ui.notify(L('Reserve not met', 'Alt fiyata ulaşılmadı'), L('It will be offered again', 'Yeniden satışa çıkacak'), 'car'); this.log(m, '', p, 'back'); } } else this.log(m, by, p, by === 'me' ? 'won' : 'lost'); g.persist();
  }
  log(m, by, p, k) { const l = this.d.log; l.push({ id: m.car.id, by, p, k, d: this.g.weather.day }); if (l.length > 24) l.shift(); }
  /* ---------- a live lot ---------- */
  queue() { return [...this.d.mine.filter((m) => !m.done), ...this.d.lots.filter((m) => !m.done)]; }
  start(i) { if (this.live) return false; const lot = this.queue().find((m) => m.i === i); if (!lot) return false; const v = carValue(lot.car), open = r50(v * U(0.38, 0.5)); this.live = { lot, bid: open, who: '', t: 14, next: 1.4, hist: [], l: this.limits(v, lot.rare), call: 0 }; this.g.audio.ui('check'); return true; }
  get min() { const l = this.live; return l ? (l.who ? l.bid + step(l.bid) : l.bid) : 0; }
  canBid() { const l = this.live; if (!l || l.lot.mine || l.who === 'me') return false; return this.g.bank.can(Math.ceil(this.min * (1 + FEE))) && !!this.home(); }
  // Where a car that is won would go.
  home() { const g = this.g; if (g.career.room()) return 'garage'; const b = g.save.data.biz.dealer; return b && b.stock.length < g.biz.cap('dealer') ? 'dealer' : ''; }
  bid(v = this.min) { const l = this.live; if (!this.canBid() || v < this.min || !this.g.bank.can(Math.ceil(v * (1 + FEE)))) { this.g.audio.ui('no'); return false; } this.put('me', v); this.g.audio.ui('buy'); void l; return true; }
  put(who, v) { const l = this.live; l.bid = Math.round(v); l.who = who; l.hist.unshift({ n: who, v: l.bid }); if (l.hist.length > 12) l.hist.pop(); l.t = 11; l.next = U(1.1, 3.6); l.call = 0; }
  update(dt) {
    const l = this.live; if (!l) return; l.t -= dt; l.next -= dt; if (l.next <= 0) { l.next = U(1, 3.2); const need = l.who ? l.bid + step(l.bid) : l.bid, c = l.l.filter((b) => b.n !== l.who && b.max >= need); if (c.length) { const b = pick(c); if (Math.random() < b.z * (l.t < 5 ? 0.8 : 0.6)) { const jump = Math.random() < 0.16 && b.max > need * 1.12 ? need + step(need) : need; this.put(b.n, jump); this.g.audio.ui('tick'); } } }
    const call = l.t < 2.6 ? 2 : l.t < 5.2 ? 1 : 0; if (call > l.call) { l.call = call; this.g.audio.ui('tick'); } if (l.t <= 0) this.hammer();
  }
  hammer() {
    const l = this.live, g = this.g, m = l.lot; this.live = null; g.audio.ui('check'); if (l.who === 'me') { const p = l.bid, fee = Math.round(p * FEE), to = this.home(); if (to && g.bank.move(-(p + fee), VEHICLES[m.car.id].name, { cat: 'cars', ref: `auc:${m.i}`, item: `auc:${m.car.id}` })) { this.d.won++; if (to === 'garage') { m.car.at = g.career.room(); g.save.data.cars.push(cleanCar(m.car)); g.missions.collection(); } else g.biz.addStock({ id: m.car.id, c: m.car.look.paint, cond: Math.min(m.car.cond, m.car.eng), km: m.car.dist / 1000, cost: p + fee, used: true, extra: m.rare ? p * 0.12 : 0, up: { ...m.car.up }, look: { ...m.car.look } }); g.career.xp(80); g.audio.ui('win'); g.ui.toast(L('The hammer falls. It is yours!', 'Çekiç indi. Araç senin!'), `${VEHICLES[m.car.id].name} · ${fmtMoney(p)} + ${fmtMoney(fee)}`, 6); this.end(m, 'me', p); return; } this.end(m, L('Another bidder', 'Başka bir alıcı'), p); return; }
    if (m.mine && l.who && l.bid < m.res) { this.end(m, '', l.bid); return; } this.end(m, l.who, l.bid); if (!m.mine) g.ui.toast(l.who ? L(`Sold to ${l.who}`, `${l.who} aldı`) : L('No bids', 'Teklif gelmedi'), `${VEHICLES[m.car.id].name}${l.who ? ` · ${fmtMoney(l.bid)}` : ''}`);
  }
}
const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export function cleanAuction(r) {
  const o = newAuction(); if (!r || typeof r !== 'object') return o; o.slot = Math.round(num(r.slot, -1, 1e8, -1)); o.won = Math.round(num(r.won, 0, 1e6, 0)); o.sold = Math.round(num(r.sold, 0, 1e6, 0)); const lot = (m) => { const c = m && cleanCar(m.car); return c ? { i: String(m.i).slice(0, 20), car: c, rare: !!m.rare, est: Math.round(num(m.est, 0, 1e8, 0)), seen: !!m.seen, done: !!m.done, by: String(m.by ?? '').slice(0, 40), at: Math.round(num(m.at, 0, 1e8, 0)), yrs: num(m.yrs, 0, 60, 3), own: num(m.own, 1, 9, 1), hit: !!m.hit, note: num(m.note, 0, 9, 0) } : null; };
  if (Array.isArray(r.lots)) o.lots = r.lots.slice(0, 4).map(lot).filter(Boolean); if (Array.isArray(r.mine)) o.mine = r.mine.slice(0, 3).map((m) => { const q = lot(m); return q && { ...q, mine: true, res: Math.round(clamp(num(m.res, 0, 1e8, 0), 0, 1e8)) }; }).filter(Boolean); if (Array.isArray(r.log)) o.log = r.log.slice(-24).filter((q) => q && Object.hasOwn(VEHICLES, q.id)).map((q) => ({ id: q.id, by: String(q.by ?? '').slice(0, 40), p: Math.round(num(q.p, 0, 1e8, 0)), k: ['won', 'lost', 'sold', 'back'].includes(q.k) ? q.k : 'lost', d: num(q.d, 0, 1e7, 0) })); return o;
}
