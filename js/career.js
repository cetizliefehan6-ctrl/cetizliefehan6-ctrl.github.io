// Progress between missions: experience and levels, garages and other property, rentals, and the account book.
import { L, VEHICLES, VEHICLE_ORDER } from './config.js';
import { carValue, defaultCar } from './customization.js';
import { SEASONS } from './weather.js';
import { DECOR, HOMES, HOME_ORDER, HOME_UP, newHome } from './properties.js';
import { fmtMoney } from './util.js';
import { LEVEL_NEW } from './arrivals.js';

export const NEED = (l) => 350 * (l - 1) * l;
export const CAR_LEVEL = { golf: 1, golfb: 1, e60: 1, mt07: 1, duke: 4, bravo: 1, cub: 1, vino: 1, dt125: 1, ds200: 1, r3: 1, kx300: 2, rod: 3, glide: 4, v4: 5, hyper: 6, m3: 1, passat: 1, m340: 1, cls: 2, cayenne: 3, rs7: 3, c7: 3, g63: 4, m4: 5, rs6: 5, gls: 6, spyder: 6, m5: 7, s: 8, e46: 1, ae86: 1, pgt: 1, astra: 1, p930: 3, r34: 3, p570: 6, sl3: 7, mini: 1, nsx: 3, giulia: 2, f500: 1, mx5: 1, beetle: 1, civic: 1, ken: 3, z280: 2, ...LEVEL_NEW };
export const TITLES = [['Learner', 'Acemi'], ['Regular', 'Müdavim'], ['Street name', 'Sokağın adı'], ['Contender', 'Yarışmacı'], ['Professional', 'Profesyonel'], ['Champion', 'Şampiyon'], ['Legend', 'Efsane']];
export const rentPrice = (id) => Math.round(Math.max(90, VEHICLES[id].price * 0.012) / 5) * 5;
export class Career {
  constructor(game) { this.g = game; this.dist = 0; this.t = 0; this.home = 'home'; }
  get d() { return this.g.save.data; }
  get level() { let l = 1; while (this.d.xp >= NEED(l + 1) && l < 50) l++; return l; }
  get progress() { const l = this.level, a = NEED(l), b = NEED(l + 1); return { l, xp: this.d.xp - a, need: b - a, k: (this.d.xp - a) / (b - a) }; }
  get title() { return L(...TITLES[Math.min(TITLES.length - 1, Math.floor((this.level - 1) / 2))]); }
  // Hours of game time since the first day.
  get clock() { return this.g.weather.day * 24 + this.g.weather.hour; }
  get boosted() { return this.d.boost > this.clock; }
  xp(n, why = '') { const d = this.d, a = this.level; n = Math.round(n * (this.boosted ? 1.25 : 1)); if (n <= 0) return; d.xp += n; if (why) this.g.ui.pop(why, `+${n} XP`); const b = this.level; if (b > a) { const cash = 400 * b; this.g.earn(cash, L('Level bonus', 'Seviye ödülü')); this.g.audio.ui('win'); const ul = this.unlocks(a, b), un = ul.length > 4 ? [...ul.slice(0, 4), L(`${ul.length - 4} more`, `${ul.length - 4} yenilik daha`)] : ul; this.g.ui.toast(L(`Level ${b}`, `Seviye ${b}`), `+${fmtMoney(cash)}${un.length ? ` · ${L('Unlocked', 'Açıldı')}: ${un.join(', ')}` : ''}`, 7); this.g.ui.notify(L(`You reached level ${b}`, `Seviye ${b} oldun`), un.length ? `${L('Unlocked', 'Açıldı')}: ${un.join(', ')}` : `+${fmtMoney(cash)}`, 'star'); this.g.persist(); } }
  unlocks(a, b) { const r = []; for (const id of VEHICLE_ORDER) if (CAR_LEVEL[id] > a && CAR_LEVEL[id] <= b) r.push(VEHICLES[id].name); for (const id of HOME_ORDER) if (HOMES[id].level > a && HOMES[id].level <= b) r.push(L(...HOMES[id].name)); for (const m of this.g.missions?.all || []) if ((m.lv || 1) > a && (m.lv || 1) <= b) r.push(L(...m.name)); return r; }
  /* ---------- property ---------- */
  slots(h) { const o = this.d.homes[h]; return o ? HOMES[h].slots + o.space : 0; }
  carsAt(h) { return this.d.cars.filter((c) => c.at === h && !c.rent); }
  free(h) { return this.slots(h) - this.carsAt(h).length; }
  // A garage with room for one more car, trying `h` first.
  room(h = this.home) { if (this.d.homes[h] && this.free(h) > 0) return h; return HOME_ORDER.find((k) => this.d.homes[k] && this.free(k) > 0) || null; }
  get discount() { return (this.d.homes[this.home]?.tools || 0) * 0.05; }
  buyHome(id) { const d = this.d, h = HOMES[id]; if (d.homes[id] || this.level < h.level || !this.g.spend(this.homePrice(id), L(...h.name), 'home', '', `home:${id}`)) return false; d.homes[id] = newHome(); this.g.audio.ui('buy'); this.xp(200 + h.level * 60); this.g.ui.toast(L('Keys handed over', 'Anahtarlar teslim'), L(...h.name)); this.g.ui.notify(L('Property bought', 'Mülk alındı'), L(...h.name), 'home'); this.g.ui.mi = null; this.g.persist(); return true; }
  sellHome(id) { const d = this.d; if (id === 'home' || !d.homes[id] || this.carsAt(id).length) return false; let v = this.homePrice(id) * 0.8; for (const k in HOME_UP) for (let i = 0; i < d.homes[id][k]; i++) v += HOME_UP[k].cost[i] * 0.5; delete d.homes[id]; if (this.home === id) this.home = 'home'; this.g.earn(Math.round(v), L(...HOMES[id].name), 'home'); this.g.ui.mi = null; this.g.persist(); return true; }
  // Property prices follow the district.
  homePrice(id) { return Math.round((HOMES[id].price * this.g.eco.homeK(id)) / 100) * 100; }
  homeValue(id) { let v = this.homePrice(id); const h = this.d.homes[id]; if (h) for (const k in HOME_UP) for (let i = 0; i < h[k]; i++) v += HOME_UP[k].cost[i] * 0.5; return v; }
  upgrade(id, k) { const h = this.d.homes[id]; if (!h || h[k] >= 3 || !this.g.spend(HOME_UP[k].cost[h[k]], L(...HOME_UP[k].name), 'home')) return false; h[k]++; this.g.audio.ui('wrench'); this.xp(40); this.g.persist(); return true; }
  decorate(id, k, v) { const h = this.d.homes[id]; if (!h || !DECOR[k]?.o[v] || h.decor[k] === v) return false; if (!this.g.spend(DECOR[k].cost, L(...DECOR[k].name), 'home')) return false; h.decor[k] = v; this.g.audio.ui('buy'); this.g.persist(); return true; }
  // Moves a car to another garage. When that one is full, it trades places with `swap`.
  move(car, h, swap = null) { if (car.at === h) return true; if (this.free(h) > 0) { car.at = h; return true; } if (swap && swap.at === h) { swap.at = car.at; car.at = h; return true; } return false; }
  /* ---------- rentals ---------- */
  rent(id, days = 1) { const g = this.g, d = this.d; if (VEHICLES[id].admin && !g.admin.on) return false; const p = rentPrice(id) * days; if (d.cars.some((c) => c.rent && c.id === id)) return false; if (!g.spend(p, L('Rental', 'Kiralama'), 'cars')) return false; const c = defaultCar(id); c.rent = this.clock + 24 * days; c.at = this.home; d.cars.push(c); d.jobs.rent++; g.audio.ui('buy'); g.persist(); return true; }
  // The workshop lends a car while the player's own is being repaired.
  courtesy(r, ks, h) {
    const g = this.g, d = this.d, id = r.id === 'passat' ? 'm340' : 'passat', c = defaultCar(id); g.player.save(); r.shop = { t: this.clock + h, k: ks }; Object.assign(c, { rent: this.clock + h + 24, loan: 1, at: this.home, dist: 2.4e7 }); c.look.paint = '#c3c7cb'; c.look.plateText = 'SERVİS 3'; d.cars.push(c); d.cur = d.cars.length - 1; g.carDirty = true; g.ui.toast(L('Courtesy car handed over', 'İkame araç teslim edildi'), L(`${VEHICLES[id].name}. Yours is ready in about ${Math.max(1, Math.round(h))} h`, `${VEHICLES[id].name}. Aracın yaklaşık ${Math.max(1, Math.round(h))} saatte hazır`), 6);
  }
  giveBack(i) { const d = this.d, c = d.cars[i]; if (!c?.rent) return false; const hurt = -this.g.bank.move(-((1 - c.cond) * 0.06 * VEHICLES[c.id].price + (c.loan ? 0 : (1 - c.fuel) * 90)), L('Rental damage and fuel', 'Kiralık hasar ve yakıt'), { cat: 'cars', part: true }); const was = d.cur === i; d.cars.splice(i, 1); if (d.cur > i || d.cur >= d.cars.length) d.cur = Math.max(0, d.cur - 1); if (was) { d.cur = Math.max(0, d.cars.findIndex((q) => !q.rent)); this.g.carDirty = true; } this.g.ui.notify(L('Rental returned', 'Kiralık iade edildi'), `${VEHICLES[c.id].name}${hurt ? ` · -${fmtMoney(hurt)}` : ''}`, 'car'); this.g.save.save(); return true; }
  worth() { const d = this.d; return { cars: d.cars.filter((c) => !c.rent).reduce((a, c) => a + carValue(c), 0), homes: Object.keys(d.homes).reduce((a, h) => a + this.homeValue(h), 0) }; }
  update(dt) {
    const g = this.g, d = this.d, ph = g.player.ph; if (!g.onFoot) this.dist += ph.speed * dt; if (this.dist > 1000) { this.dist -= 1000; this.xp(12); }
    this.t -= dt; if (this.t > 0) return; this.t = 1; const now = this.clock; for (let i = d.cars.length - 1; i >= 0; i--) { const c = d.cars[i]; if (!c.rent || c.test) continue; if (c.loan) { if (i !== d.cur && !d.cars.some((q) => q.shop)) this.giveBack(i); else c.rent = Math.max(c.rent, now + 6); continue; } const left = c.rent - now; if (left < 3 && !c.told) { c.told = true; g.ui.toast(L('Rental ends soon', 'Kiralama bitiyor'), `${VEHICLES[c.id].name} · ${Math.max(1, Math.round(left))} ${L('hours left', 'saat kaldı')}`); g.ui.notify(L('Rental ends soon', 'Kiralama bitiyor'), VEHICLES[c.id].name, 'car'); } if (left <= 0) { const p = rentPrice(c.id); if (i === d.cur && !g.missions.active && d.money < p) { g.later = () => { this.giveBack(i); g.refreshCar(); const h = g.world.home; g.teleport(h.x, h.y ?? 10.25, h.z, h.yaw); this.home = 'home'; }; g.ui.toast(L('Rental collected', 'Kiralık araç geri alındı'), L('You are back at your garage', 'Garajına döndün')); } else if (i === d.cur) { g.bank.move(-p, L('Rental extended', 'Kiralama uzatıldı'), { cat: 'cars', part: true }); c.rent = now + 24; c.told = false; g.ui.toast(L('Rental extended by a day', 'Kiralama bir gün uzadı'), `-${fmtMoney(p)}`); } else this.giveBack(i); } }
  }
  season() { return L(...SEASONS[this.g.weather.season]); }
}
