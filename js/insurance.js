// Car insurance: packages, premiums, renewal, claims and their history.
import { L, VEHICLES } from './config.js';
import { carValue } from './customization.js';
import { fmtMoney } from './util.js';

export const POLICIES = {
  basic: { n: ['Third party', 'Zorunlu'], k: 0.005, cover: 0, tow: true, d: ['Required by law. Free tow truck.', 'Yasal zorunluluk. Çekici ücretsiz.'] },
  plus: { n: ['Partial cover', 'Dar kasko'], k: 0.013, cover: 0.6, tow: true, d: ['Pays 60% of bodywork repairs, free tow truck and fuel call-out.', 'Kaporta onarımının %60’ını öder, çekici ve yakıt servisi ücretsiz.'] },
  full: { n: ['Full cover', 'Tam kasko'], k: 0.024, cover: 0.92, tow: true, d: ['Pays 92% of body and engine repairs, free tow truck and fuel call-out.', 'Kaporta ve motor onarımının %92’sini öder, çekici ve yakıt servisi ücretsiz.'] },
};
export const TERM = 10, EXCESS = 120;
export class Insurance {
  constructor(game) { this.g = game; this.t = 0; }
  get d() { return this.g.save.data; }
  get now() { return this.g.career.clock; }
  valid(c) { return !!c?.ins && c.ins.until > this.now; }
  plan(c) { return this.valid(c) ? POLICIES[c.ins.p] : null; }
  // Claims in the last thirty days make the next premium dearer; a clean record makes it cheaper.
  factor(c) { const n = (this.d.insLog || []).filter((q) => q.k === 'claim' && q.d > this.g.weather.day - 30).length; return n ? Math.min(2, 1 + n * 0.18) : (c.ins?.terms || 0) > 1 ? 0.88 : 1; }
  premium(c, p) { return Math.max(40, Math.round((carValue(c) * POLICIES[p].k * this.factor(c)) / 5) * 5); }
  log(k, c, n, t) { const l = (this.d.insLog ||= []); l.push({ k, c: c.id, n: Math.round(n), t, d: this.g.weather.day }); if (l.length > 30) l.splice(0, l.length - 30); }
  buy(i, p) { const c = this.d.cars[i], P = POLICIES[p]; if (!c || c.rent || !P) return false; const n = this.premium(c, p); if (!this.g.bank.spend(n, L('Insurance', 'Sigorta'), { cat: 'ins' })) return false; const same = this.valid(c) && c.ins.p === p, from = same ? c.ins.until : this.now; c.ins = { p, until: from + TERM * 24, terms: (c.ins?.terms || 0) + 1, claims: c.ins?.claims || 0, auto: c.ins?.auto ?? false, told: false }; this.log(same ? 'renew' : 'buy', c, n, p); this.g.audio.ui('buy'); this.g.persist(); return true; }
  auto(i) { const c = this.d.cars[i]; if (c?.ins) { c.ins.auto = !c.ins.auto; this.g.persist(); } }
  // What a claim would settle right now for one car.
  quote(c) { const P = this.plan(c), m = this.g.maint; if (!P || !P.cover) return null; const body = m.price('repair', c), eng = c.ins.p === 'full' ? m.price('engine', c) : 0, sum = body + eng; if (sum < EXCESS + 60) return null; const pays = Math.round((sum - EXCESS) * P.cover); return { sum, pays, own: sum - pays, eng: eng > 0 }; }
  claim(i) {
    const g = this.g, c = this.d.cars[i]; if (!c) return false; if (i === this.d.cur && g.inGame) g.player.save(); const q = this.quote(c); if (!q) return false; const day = g.weather.day; if (this.d.insLog?.some((l) => l.k === 'claim' && l.c === c.id && l.d === day && l.i === i)) { g.ui.toast(L('One claim a day', 'Günde bir hasar dosyası'), L('Come back tomorrow for this car', 'Bu araç için yarın tekrar gel')); return false; }
    if (!g.bank.spend(q.own, L('Insurance claim, own share', 'Hasar dosyası, senin payın'), { cat: 'ins' })) return false; c.ins.claims++; this.log('claim', c, q.pays, c.ins.p); this.d.insLog[this.d.insLog.length - 1].i = i; g.maint.log(c, 'repair', q.own); g.maint.fix('repair', c); if (q.eng) g.maint.fix('engine', c); g.audio.ui('wrench'); g.ui.notify(L('Claim settled', 'Hasar dosyası kapandı'), `${VEHICLES[c.id].name} · ${L('insurer paid', 'sigorta ödedi')} ${fmtMoney(q.pays)}`, 'car'); if (i === this.d.cur) { g.carDirty = true; } g.persist(); return true;
  }
  // Watches expiry dates once a second.
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 1; const now = this.now; this.d.cars.forEach((c, i) => { if (!c.ins || c.rent) return; const left = c.ins.until - now; if (left < 24 && left > 0 && !c.ins.told) { c.ins.told = true; if (!c.ins.auto) this.g.ui.notify(L('Insurance ends tomorrow', 'Sigorta yarın bitiyor'), VEHICLES[c.id].name, 'car'); } if (left <= 0 && !c.ins.off) { if (c.ins.auto && this.g.bank.can(this.premium(c, c.ins.p))) { const a = c.ins.p; this.buy(i, a); return; } c.ins.off = true; this.g.ui.notify(L('Insurance has ended', 'Sigorta sona erdi'), VEHICLES[c.id].name, 'car'); } });
  }
}
const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
export const cleanPolicy = (p) => (p && typeof p === 'object' && Object.hasOwn(POLICIES, p.p) ? { p: p.p, until: num(p.until, 0, 1e9, 0), terms: Math.round(num(p.terms, 0, 1e6, 1)), claims: Math.round(num(p.claims, 0, 1e6, 0)), auto: !!p.auto, told: !!p.told, off: !!p.off } : null);
export const cleanInsLog = (l) => (Array.isArray(l) ? l.slice(-30).filter((q) => q && ['buy', 'renew', 'claim'].includes(q.k) && Object.hasOwn(VEHICLES, q.c)).map((q) => ({ k: q.k, c: q.c, n: Math.round(num(q.n, 0, 1e9, 0)), t: Object.hasOwn(POLICIES, q.t) ? q.t : 'basic', d: num(q.d, 0, 1e7, 0), ...(typeof q.i === 'number' ? { i: num(q.i, 0, 99, 0) } : {}) })) : []);
