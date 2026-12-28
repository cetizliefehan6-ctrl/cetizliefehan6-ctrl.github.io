// The single cash desk. Every change to the player's money is one entry here, so nothing is paid twice and the balance always adds up.
import { L } from './config.js';
import { fmtMoney } from './util.js';

export const CATS = { drive: ['Driving and jobs', 'Sürüş ve işler'], cars: ['Vehicles', 'Araçlar'], care: ['Workshop and fuel', 'Bakım ve yakıt'], home: ['Property', 'Mülk'], life: ['Shopping and food', 'Alışveriş ve yemek'], biz: ['Businesses', 'İşletmeler'], fee: ['Fees and fines', 'Ücret ve cezalar'], ins: ['Insurance', 'Sigorta'], race: ['Racing', 'Yarış'], adm: ['Admin', 'Yönetici'] };
export const newLedger = () => ({ base: null, in: 0, out: 0, days: [], refs: [] });
const KEEP = 40, DAYS = 14, REFS = 80;
export class Bank {
  constructor(game) { this.g = game; }
  get d() { return this.g.save.data; }
  get led() { const d = this.d, l = d.led; if (l.base === null) l.base = d.money - l.in + l.out; return l; }
  // True while income minus spending still explains the balance.
  get sound() { const l = this.led; return l.base + l.in - l.out === this.d.money && this.d.money >= 0; }
  can(n) { return this.d.money >= Math.round(n); }
  // Moves money: positive in, negative out. `ref` names a payment that may only ever happen once. `part` takes what is there when the balance is short.
  // Returns the amount that really moved, 0 when refused.
  move(n, why = '', { cat = 'drive', ref = '', part = false, item = '' } = {}) {
    n = Math.round(n); const d = this.d, l = this.led; if (!Number.isFinite(n) || !n) return 0; if (ref) { if (l.refs.includes(ref)) return 0; } if (n < 0 && d.money + n < 0) { if (!part) return 0; n = -d.money; if (!n) return 0; }
    if (ref) { l.refs.push(ref); if (l.refs.length > REFS) l.refs.splice(0, l.refs.length - REFS); } d.money += n; this.g.save.op?.(n, cat, String(why || ''), item); if (n > 0) { l.in += n; d.stats.earned += n; } else l.out -= n; this.day(cat, n); this.book(n, why, cat); this.g.ui?.money(); return n;
  }
  day(cat, n) { const day = this.g.weather.day, l = this.led; let q = l.days[l.days.length - 1]; if (!q || q.d !== day) { l.days.push((q = { d: day, c: {} })); if (l.days.length > DAYS) l.days.splice(0, l.days.length - DAYS); } const c = (q.c[cat] ||= [0, 0]); c[n > 0 ? 0 : 1] += Math.abs(n); }
  book(n, why, cat) { const t = this.d.tx, w = this.g.weather, last = t[t.length - 1]; why = String(why || '').slice(0, 40); /* small repeats, such as drift bonuses, share a line */ if (last && last.t === why && last.c === cat && last.d === w.day && Math.sign(last.a) === Math.sign(n) && Math.abs(n) < 500 && w.hour - last.h < 1 && w.hour >= last.h) { last.a += n; last.h = w.hour; return; } t.push({ a: n, t: why, d: w.day, h: w.hour, c: cat }); if (t.length > KEEP) t.splice(0, t.length - KEEP); }
  // Pays from the balance or explains what is missing.
  spend(n, why, o) { n = Math.round(n); if (n <= 0 || this.g.admin?.c.free) return true; if (!this.can(n)) { const m = fmtMoney(n - this.d.money); this.g.audio.ui('no'); this.g.ui.toast(L('Not enough money', 'Paran yetmiyor'), L(`You need ${m} more`, `${m} daha gerekiyor`)); return false; } return this.move(-n, why, o) !== 0; }
  // Income and spending for one day by category.
  report(day = this.g.weather.day) { const q = this.led.days.find((x) => x.d === day), r = { in: 0, out: 0, c: q?.c || {} }; for (const k in r.c) { r.in += r.c[k][0]; r.out += r.c[k][1]; } return r; }
}
// The same entry for a save that is not being played yet, or whose movement the server has already made. Keeps the balance explained.
export function enter(d, n, why, cat, day, hour) {
  n = Math.round(n); if (!Number.isFinite(n) || !n) return; const l = (d.led ||= newLedger()); if (l.base === null) l.base = d.money - l.in + l.out; d.money += n; if (n > 0) l.in += n; else l.out -= n; let q = l.days[l.days.length - 1]; if (!q || q.d !== day) { l.days.push((q = { d: day, c: {} })); if (l.days.length > DAYS) l.days.splice(0, l.days.length - DAYS); } const c = (q.c[cat] ||= [0, 0]); c[n > 0 ? 0 : 1] += Math.abs(n); (d.tx ||= []).push({ a: n, t: String(why).slice(0, 40), d: day, h: hour, c: cat }); if (d.tx.length > KEEP) d.tx.splice(0, d.tx.length - KEEP);
}
export function cleanLedger(r) {
  const o = newLedger(), n = (v, b = 1e12) => (typeof v === 'number' && isFinite(v) ? Math.round(Math.min(b, Math.max(-b, v))) : 0); if (!r || typeof r !== 'object' || typeof r.base !== 'number') return o; o.base = n(r.base); o.in = Math.max(0, n(r.in)); o.out = Math.max(0, n(r.out)); if (Array.isArray(r.refs)) o.refs = r.refs.filter((x) => typeof x === 'string').map((x) => x.slice(0, 60)).slice(-REFS);
  if (Array.isArray(r.days)) o.days = r.days.slice(-DAYS).filter((q) => q && typeof q.d === 'number' && q.c && typeof q.c === 'object').map((q) => ({ d: Math.max(0, n(q.d)), c: Object.fromEntries(Object.keys(CATS).filter((k) => Array.isArray(q.c[k])).map((k) => [k, [Math.max(0, n(q.c[k][0])), Math.max(0, n(q.c[k][1]))]])) })); return o;
}
