// The Grand Auto Gallery: cars of every make on their own stands, sellers who can be bargained with, and a buyer for the player's own cars.
// What stands in the hall is what is in the save: a car that was sold is gone, one the player brought in stands there with its own kilometres and paint.
import { ADMIN_CARS, BIKES, L, VEHICLES, VEHICLE_ORDER } from './config.js';
import { MAKE } from './cluster.js';
import { CAR_LEVEL } from './career.js';
import { STANDS } from './galleryhall.js';
import { carValue, cleanCar, defaultCar } from './customization.js';
import { RNG, clamp, clamp01, fmtMoney } from './util.js';

const U = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], r50 = (v) => Math.round(v / 50) * 50, num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const PAINT = ['#f0f0ec', '#16181b', '#8a9199', '#4b5157', '#1746a2', '#a11c25', '#c3c7cb', '#0f5f6e', '#5b3a29', '#f2b705'];
export const brandOf = (id) => MAKE[id];
// The person at each stand. soft: how far a seller comes towards the buyer in one step. pat: how many low offers they put up with.
export const SELLER = { bmw: { n: 'Kerem Aydın', soft: 0.42, pat: 4 }, merc: { n: 'Leyla Demirel', soft: 0.32, pat: 5 }, audi: { n: 'Murat Şen', soft: 0.5, pat: 3 }, por: { n: 'Selin Acar', soft: 0.26, pat: 4 }, vw: { n: 'Hakan Usta', soft: 0.56, pat: 5 }, mix: { n: 'Cem Tuna', soft: 0.44, pat: 4 }, moto: { n: 'Emre Kaya', soft: 0.48, pat: 4 }, buy: { n: 'Rıza Bey', soft: 0.45, pat: 4 } };
export const GAL_BRANDS = Object.keys(STANDS);
// New and used cars a stand wants to have.
const WANT = { bmw: [3, 3], merc: [3, 3], audi: [2, 2], por: [2, 2], vw: [1, 1], mix: [4, 4], moto: [2, 2] }, MOVE = 80;

export const newGallery = () => ({ n: 1, day: -1, s: [], hi: 0, got: 0, gave: 0 });
export function cleanGallery(r) {
  const d = newGallery(); if (!r || typeof r !== 'object') return d; d.n = Math.round(num(r.n, 1, 1e9, 1)); d.day = Math.round(num(r.day, -1, 1e7, -1)); d.hi = r.hi ? 1 : 0; d.got = Math.round(num(r.got, 0, 1e6, 0)); d.gave = Math.round(num(r.gave, 0, 1e6, 0)); const at = new Set();
  for (const u of Array.isArray(r.s) ? r.s.slice(0, 40) : []) { const b = u && Object.hasOwn(VEHICLES, u.id) ? MAKE[u.id] : null; if (!b || !STANDS[b] || VEHICLES[u.id].admin) continue; const st = Math.round(num(u.st, 0, STANDS[b].st.length - 1, -1)); if (st < 0 || at.has(b + st)) continue; at.add(b + st); const p = VEHICLES[u.id].price, car = u.car ? cleanCar(u.car) : null, o = { i: Math.round(num(u.i, 1, 1e9, d.n++)), id: u.id, st, nw: u.nw && !car ? 1 : 0, c: /^#[0-9a-f]{6}$/i.test(u.c) ? u.c : '#c3c7cb', k: num(u.k, 0, 1e6, 20), q: num(u.q, 0.2, 1, 0.8), s: Math.round(num(u.s, 0, 24, 0)), a: Math.round(num(u.a, 0, 9, 0)), o: Math.round(num(u.o, 0, 9, 1)), fl: Math.round(num(u.fl, 0, p * 0.2, 0)), kn: u.kn ? 1 : 0, ask: num(u.ask, p * 0.05, p * 3, p), min: num(u.min, p * 0.05, p * 3, p), as0: num(u.as0, p * 0.05, p * 3, p), pat: Math.round(num(u.pat, 0, 9, 4)), u: Math.round(num(u.u, 0, 255, 0)), w: num(u.w, 0, 1e9, 0), say: String(u.say ?? '').slice(0, 160) }; if (car) o.car = car; o.min = Math.min(o.min, o.ask); d.s.push(o); }
  return d;
}
// Things one can say at the table. Each of them works once.
export const TACTIC = { flaw: 1, cash: 2, other: 4, walk: 8 };

export class Gallery {
  constructor(g) { this.g = g; this.tr = null; }
  get d() { return (this.g.save.data.gal ||= newGallery()); }
  get clock() { return this.g.biz.clock; }
  get eco() { return this.g.eco; }
  unit(i) { return this.list().find((u) => u.i === +i); }
  // Cars only an admin may own stand here only while an admin is looking.
  special() { if (!this.g.admin?.on) return []; const n = {}; return ADMIN_CARS.map((id, k) => { const b = MAKE[id], st = STANDS[b].st.length - 1 - (n[b] = (n[b] ?? -1) + 1); return { i: 9e8 + k, id, st, nw: 1, adm: 1, c: { golf: '#1746a2', golfb: '#0d0e10', e60: '#1746a2' }[id] || '#16181b', k: 12, q: 1, s: 0, a: 0, o: 0, ask: VEHICLES[id].price, min: VEHICLES[id].price, as0: VEHICLES[id].price, pat: 0, u: 255, w: 0, say: '' }; }); }
  list() { this.sync(); const s = this.special(), t = new Set(s.map((u) => MAKE[u.id] + u.st)); return this.d.s.filter((u) => !t.has(MAKE[u.id] + u.st)).concat(s); }
  of(b) { return this.list().filter((u) => MAKE[u.id] === b).sort((x, y) => x.ask - y.ask); }
  // Said once: there is a new place to go to.
  hello() { const d = this.d, g = this.g; if (d.hi || g.state !== 'driving' || g.missions.active || g.save.data.stats.time < 45) return; d.hi = 1; g.ui.notify(L('Grand Auto Gallery', 'Grand Oto Galeri'), L('Open by the western avenue, across from the car market. Buy, bargain, trade in or sell your car. The phone shows the way.', 'Batı caddesinde, oto pazarının karşısında açıldı. Araç al, pazarlık yap, takas et ya da aracını sat. Yolu telefondan bulabilirsin.'), 'car'); }
  /* ---------- the stock ---------- */
  sync() {
    const d = this.d, day = Math.floor(this.clock / 24); if (d.day === day && d.s.length) return; const gone = d.day < 0 ? 0 : Math.min(6, day - d.day); d.day = day;
    if (gone) d.s = d.s.filter((u) => { u.pat = Math.max(u.pat, SELLER[MAKE[u.id]].pat - 1); if (u.w < this.clock) u.say = ''; const p = 1 - (1 - (u.nw ? 0.12 : 0.2)) ** gone; if (Math.random() > p) return true; this.eco.book(u.id, u.min, u.k, u.q, 'npc', pick(['Deniz', 'Okan', 'Sevgi', 'Barış', 'Melis'])); return false; });
    for (const b of GAL_BRANDS) for (const nw of [1, 0]) { const ids = [...VEHICLE_ORDER, ...BIKES].filter((id) => MAKE[id] === b); let n = d.s.filter((u) => MAKE[u.id] === b && u.nw === nw).length; while (n < WANT[b][nw ? 0 : 1]) { const st = this.stall(b); if (st < 0) break; const have = d.s.filter((u) => u.nw === nw).map((u) => u.id), free = ids.filter((id) => !have.includes(id)); d.s.push(this.make(pick(free.length ? free : ids), nw, st)); n++; } }
  }
  stall(b) { const used = new Set(this.d.s.filter((u) => MAKE[u.id] === b).map((u) => u.st)); for (let i = 0; i < STANDS[b].st.length; i++) if (!used.has(i)) return i; return -1; }
  make(id, nw, st) {
    const d = this.d, S = SELLER[MAKE[id]], u = { i: d.n++, id, st, nw, c: pick(PAINT), k: nw ? U(4, 30) : U(9000, 165000), q: 1, s: 0, a: 0, o: 0, fl: 0, kn: nw ? 1 : 0, pat: S.pat, u: 0, w: 0, say: '' };
    if (!nw) { u.q = clamp(0.98 - u.k / 520000 - U(0, 0.16), 0.5, 0.97); u.o = 1 + Math.floor(u.k / 60000 + U(0, 1.2)); u.s = Math.max(0, Math.round(u.k / 16000 - U(0, 2.4))); u.a = Math.random() < 0.3 ? 1 + Math.floor(U(0, 1.6)) : 0; u.fl = Math.random() < 0.24 ? r50(VEHICLES[id].price * U(0.012, 0.045)) : 0; } this.tag(u); return u;
  }
  // Puts a price on a car and decides how low its seller would go.
  tag(u) { const p = VEHICLES[u.id].price; if (u.nw) { const b = this.eco.price(u.id); u.ask = u.as0 = r50(b * U(1.05, 1.09)); u.min = r50(Math.max(b * U(0.93, 0.965), p * 0.88)); } else { const v = this.worth(u); u.ask = u.as0 = r50(v * U(1.1, 1.24)); u.min = r50(v * U(0.985, 1.045)); } u.min = Math.min(u.min, u.ask); }
  carOf(u) { if (u.car) return u.car; if (!u.nw) return this.eco.carOf({ id: u.id, c: u.c, k: u.k, q: u.q, s: u.s, a: u.a, o: u.o }); const c = defaultCar(u.id); c.look.paint = u.c; c.dist = u.k * 1000; return c; }
  // What the car is worth to somebody who knows it: a hidden fault counts only once it has been found.
  worth(u) { return Math.max(100, (u.nw ? this.eco.price(u.id) : carValue(this.carOf(u))) - (u.kn && u.fl ? u.fl : 0)); }
  /* ---------- at the table: buying ---------- */
  // Answers 'deal' when the seller agrees to the player's price, 'gone' when he has had enough for today, otherwise 'no' with a new asking price.
  bid(i, v) {
    const u = this.unit(i), g = this.g; if (!u || u.adm) return ''; if (u.w > this.clock) { g.audio.ui('no'); return 'gone'; } v = r50(v); if (v >= u.ask) { u.say = L('Agreed.', 'Anlaştık.'); return 'deal'; } const S = SELLER[MAKE[u.id]], span = u.ask - u.min;
    if (v >= u.min && (v >= u.ask - span * 0.35 || u.pat <= 2 || Math.random() < 0.25)) { u.ask = v; u.say = pick([L('All right, you win. It is yours for that.', 'Peki, sen kazandın. O fiyata senin.'), L('Give me your hand. Done.', 'Uzat elini. Hayırlı olsun.'), L('I will not make a penny on this one. Deal.', 'Bundan kuruş kazanmıyorum ama olsun, anlaştık.')]); g.audio.ui('ok'); g.persist(); return 'deal'; }
    const low = v / u.min; u.pat -= low < 0.78 ? 2 : 1; if (u.pat <= 0) return this.shut(u); u.ask = r50(Math.max(u.min, u.ask - span * S.soft * (low < 0.86 ? 0.4 : 1))); u.say = low < 0.78 ? pick([L('For that money I can sell you the wheels.', 'O paraya ancak jantlarını veririm.'), L('Come on, be serious.', 'Yapma, ciddi ol.')]) : low < 0.93 ? L(`That is too little. ${fmtMoney(u.ask)} and we can talk.`, `O çok az. ${fmtMoney(u.ask)} dersen konuşuruz.`) : L(`We are close. Say ${fmtMoney(u.ask)}.`, `Yaklaştık. ${fmtMoney(u.ask)} de, bitirelim.`); g.audio.ui('tick'); g.persist(); return 'no';
  }
  shut(u) { u.w = this.clock + 8; u.pat = 0; u.ask = u.as0; u.say = L('That is enough bargaining for today. The price is on the windscreen.', 'Bugünlük bu kadar pazarlık yeter. Fiyat camda yazıyor.'); this.g.audio.ui('no'); this.g.persist(); return 'gone'; }
  // What one can say besides a number. Whether it works depends on whether it is true.
  say(i, k) {
    const u = this.unit(i), g = this.g, bit = TACTIC[k]; if (!u || !bit || u.u & bit || u.adm || u.w > this.clock) return ''; u.u |= bit; const cut = (f) => { u.ask = r50(Math.max(u.min, u.ask * (1 - f))); };
    if (k === 'cash') { cut(0.015); u.say = L(`Money in hand is another matter. ${fmtMoney(u.ask)}.`, `Peşin para başka tabii. ${fmtMoney(u.ask)}.`); }
    else if (k === 'flaw') { const bad = (u.fl && u.kn ? u.fl : 0) + (u.a ? VEHICLES[u.id].price * 0.012 * u.a : 0) + Math.max(0, 0.86 - u.q) * VEHICLES[u.id].price * 0.08; if (u.nw || bad < 60) { u.pat--; if (u.pat <= 0) return this.shut(u); u.say = u.nw ? L('Faults? It came from the factory yesterday.', 'Kusur mu? Dün fabrikadan geldi.') : L('Show me one scratch. This one is clean.', 'Bir çizik göster bana. Bu araç tertemiz.'); } else { const c = r50(Math.min(bad, u.ask * 0.12)); u.min = r50(Math.max(VEHICLES[u.id].price * 0.06, u.min - c * 0.8)); u.ask = r50(Math.max(u.min, u.ask - c)); u.say = L(`You have a good eye. I take ${fmtMoney(c)} off for it.`, `Gözün iyiymiş. Bunun için ${fmtMoney(c)} düşüyorum.`); } }
    else if (k === 'other') { const dear = u.ask / this.worth(u); if (dear > (u.nw ? 1.02 : 1.08)) { cut(0.03); u.say = L(`Is that so? Then I must not be dearer: ${fmtMoney(u.ask)}.`, `Öyle mi? O zaman ben pahalı kalmayayım: ${fmtMoney(u.ask)}.`); } else { u.pat--; if (u.pat <= 0) return this.shut(u); u.say = L('Then buy it there. You will not find it cheaper.', 'O zaman oradan al. Bundan ucuzunu bulamazsın.'); } }
    else if (k === 'walk') { if (u.ask > u.min * 1.012 && Math.random() < 0.62) { u.ask = r50(Math.max(u.min, u.ask - (u.ask - u.min) * U(0.55, 0.85))); u.say = L(`Wait, do not go! ${fmtMoney(u.ask)}, last word.`, `Dur, gitme! ${fmtMoney(u.ask)}, son sözüm.`); } else { u.say = L('As you like. The door is over there.', 'Sen bilirsin. Kapı orada.'); u.pat = Math.max(1, u.pat - 1); } }
    g.audio.ui('tick'); g.persist(); return 'ok';
  }
  inspect(i) { const u = this.unit(i), g = this.g, c = this.eco.open('exper') ? 80 : 120; if (!u || u.kn || u.adm || !g.bank.spend(c, L('Inspection', 'Ekspertiz'), { cat: 'cars' })) return false; u.kn = 1; u.say = u.fl ? L('Oh. I did not know about that myself.', 'Hay Allah. Onu ben de bilmiyordum.') : L('I told you. A clean car.', 'Dedim ya, araç temiz.'); g.audio.ui('wrench'); g.persist(); return true; }
  /* ---------- the player's own car ---------- */
  // Cars that could go: not rented, not in the workshop, not an admin's.
  mine() { const d = this.g.save.data; return d.cars.map((c, i) => [c, i]).filter(([c]) => !c.rent && !c.shop && !c.test && !VEHICLES[c.id].admin); }
  // The buyer looks at a car once a day. The figure depends on the car and the day, so asking again does not change it.
  quote(ci) {
    const d = this.g.save.data, c = d.cars[ci]; if (!c) return null; if (ci === d.cur) this.g.player.save(); const day = Math.floor(this.clock / 24), key = `${c.vin}:${day}`, v = carValue(c); if (this.tr?.key === key && Math.abs(this.tr.v - v) < v * 0.02) return this.tr; const r = new RNG([...key].reduce((a, x) => (Math.imul(a, 31) + x.charCodeAt(0)) | 0, 11) >>> 0), old = (this.seen ||= new Map()).get(key); if (old && Math.abs(old.v - v) < v * 0.02) return (this.tr = old);
    const max = r50(v * (0.865 + r.next() * 0.055)), q = { key, vin: c.vin, v, max, off: r50(max * (0.86 + r.next() * 0.05)), pat: SELLER.buy.pat, u: 0, w: 0, say: '' }; q.off = Math.min(q.off, max); const bad = c.hist.filter((h) => h.k === 'repair' && h.c > VEHICLES[c.id].price * 0.02).length, sv = c.hist.filter((h) => h.k === 'service').length; q.say = c.cond < 0.7 ? L(`It needs work. I can give ${fmtMoney(q.off)}.`, `Buna masraf lazım. ${fmtMoney(q.off)} verebilirim.`) : bad ? L(`It has been repaired, I can see that. ${fmtMoney(q.off)}.`, `Tamir görmüş, belli. ${fmtMoney(q.off)}.`) : sv > 2 ? L(`Well looked after. ${fmtMoney(q.off)}.`, `Bakımlı araçmış. ${fmtMoney(q.off)}.`) : L(`I would give ${fmtMoney(q.off)} for it.`, `Buna ${fmtMoney(q.off)} veririm.`); this.seen.set(key, q); return (this.tr = q);
  }
  askFor(ci, v) {
    const q = this.quote(ci), g = this.g; if (!q || q.w > this.clock) return 'gone'; v = r50(v); if (v <= q.off) { return 'deal'; } if (v <= q.max && (q.pat <= 2 || v < q.off + (q.max - q.off) * 0.75 || Math.random() < 0.4)) { q.off = v; q.say = pick([L('Fine. Hand me the papers.', 'Tamam. Ruhsatı ver bakalım.'), L('You drive a hard bargain. Agreed.', 'Sıkı pazarlıkçısın. Anlaştık.')]); g.audio.ui('ok'); return 'deal'; }
    q.pat--; if (q.pat <= 0) { q.w = this.clock + 8; q.say = L(`${fmtMoney(q.off)}. Take it or leave it.`, `${fmtMoney(q.off)}. İster al, ister bırak.`); g.audio.ui('no'); return 'gone'; } const far = v > q.max * 1.1; q.off = r50(Math.min(q.max, q.off + (q.max - q.off) * SELLER.buy.soft * (far ? 0.4 : 1))); q.say = far ? L(`I have to sell it again, you know. ${fmtMoney(q.off)}.`, `Ben de bunu satacağım, biliyorsun. ${fmtMoney(q.off)}.`) : L(`I can go up to ${fmtMoney(q.off)}.`, `${fmtMoney(q.off)} olur.`); g.audio.ui('tick'); return 'no';
  }
  sayMine(ci, k) {
    const q = this.quote(ci), c = this.g.save.data.cars[ci], bit = { book: 1, walk: 2 }[k]; if (!q || !bit || q.u & bit || q.w > this.clock) return ''; q.u |= bit; if (k === 'book') { const sv = c.hist.filter((h) => h.k === 'service').length, bad = c.hist.some((h) => h.k === 'repair' && h.c > VEHICLES[c.id].price * 0.02); if (sv > 1 && !bad && c.cond > 0.8) { q.max = r50(q.max * 1.015); q.off = r50(Math.min(q.max, q.off * 1.025)); q.say = L(`Every service stamped. ${fmtMoney(q.off)}.`, `Bütün bakımları yapılmış. ${fmtMoney(q.off)}.`); } else { q.pat = Math.max(1, q.pat - 1); q.say = L('The book does not say much good about it.', 'Defter pek iyi şeyler söylemiyor.'); } }
    else if (q.off < q.max * 0.985 && Math.random() < 0.6) { q.off = r50(q.off + (q.max - q.off) * U(0.5, 0.85)); q.say = L(`Come back! ${fmtMoney(q.off)}, my last word.`, `Gel gel! ${fmtMoney(q.off)}, son sözüm.`); } else q.say = L('Safe travels, then.', 'Yolun açık olsun o zaman.'); this.g.audio.ui('tick'); return 'ok';
  }
  /* ---------- the handshake ---------- */
  // Takes a car out of the player's garage and puts it on its stand.
  take(ci, paid) {
    const g = this.g, d = g.save.data, c = d.cars[ci], b = MAKE[c.id]; d.cars.splice(ci, 1); if (d.cur > ci) d.cur--; else if (d.cur === ci) d.cur = -1; delete c.ins; c.loan = 0; let st = this.stall(b); if (st < 0) { const l = this.d.s.filter((u) => MAKE[u.id] === b && !u.nw && !u.car); const o = l[0] || this.d.s.find((u) => MAKE[u.id] === b); st = o.st; this.d.s.splice(this.d.s.indexOf(o), 1); } const u = { i: this.d.n++, id: c.id, st, nw: 0, c: c.look.paint, k: c.dist / 1000, q: clamp01(c.cond), s: c.hist.filter((h) => h.k === 'service').length, a: c.hist.filter((h) => h.k === 'repair' && h.c > VEHICLES[c.id].price * 0.02).length, o: c.own || 1, fl: 0, kn: 1, pat: SELLER[b].pat, u: 0, w: 0, say: '', car: c }; this.tag(u); u.min = Math.max(u.min, r50(paid * 1.04)); u.ask = u.as0 = Math.max(u.ask, r50(u.min * 1.08)); this.d.s.push(u); this.d.got++; this.eco.book(c.id, paid, c.dist / 1000, c.cond, 'me', L('You', 'Sen')); return u;
  }
  // The car somebody drives next when the present one has been sold: another one of theirs, brought to the handover bay.
  spare(ci) { const d = this.g.save.data; let b = -1; d.cars.forEach((c, i) => { if (i !== ci && !c.rent && !c.shop && (b < 0 || c.at === d.cars[ci].at)) b = b < 0 ? i : b; }); return b; }
  sell(ci) {
    const g = this.g, d = g.save.data, c = d.cars[ci], q = this.quote(ci); if (!c || !q || !this.mine().some(([, i]) => i === ci)) return false; const cur = ci === d.cur, own = d.cars.filter((x) => !x.rent).length; if (own < 2) { g.audio.ui('no'); g.ui.toast(L('This is your only car', 'Bu senin tek aracın'), L('Trade it in for another one here', 'Buradaki bir araçla takas edebilirsin')); return false; }
    if (!cur && !g.bank.spend(MOVE, L('Car transport', 'Araç nakliyesi'), { cat: 'cars' })) return false; const vin = cur ? d.cars[this.spare(ci)]?.vin : d.cars[d.cur].vin; if (cur && !vin) { g.audio.ui('no'); g.ui.toast(L('Your other car is at the workshop', 'Diğer aracın serviste'), ''); return false; } const nm = VEHICLES[c.id].name; if (g.show.td) g.show.finish(); this.take(ci, q.off); d.cur = Math.max(0, d.cars.findIndex((x) => x.vin === vin)); g.bank.move(q.off, nm, { cat: 'cars' }); this.tr = null; if (cur) this.hand(); g.sites.tick = 0; g.audio.ui('win'); g.career.xp(25); g.persist(); g.ui.toast(L('Sold', 'Satıldı'), `${nm} · ${fmtMoney(q.off)}`, 6); return true;
  }
  // Puts the player into the car that is now his at the handover bay.
  hand() { const g = this.g, p = g.world.sites.gallery.out; g.show.drop(); g.spawnCar({ x: p[0], y: p[1] + 0.12, z: p[2], yaw: p[3] }); g.carDirty = false; g.ui.fade?.(); }
  // Buys a car. `how`: 'garage' sends it home, 'drive' hands over the keys at the door. `trade`: index of an own car that goes in part payment.
  buy(i, how = 'garage', trade = -1) {
    const g = this.g, d = g.save.data, u = this.unit(i); if (!u) return false; const v = VEHICLES[u.id], no = (a, b) => { g.audio.ui('no'); g.ui.toast(a, b); return false; }; if (v.admin && !g.admin?.on) { g.ui.noAdmin(); return false; } if (u.nw && !u.adm && g.career.level < CAR_LEVEL[u.id]) return no(L('Not yet', 'Henüz değil'), L(`Opens at level ${CAR_LEVEL[u.id]}`, `Seviye ${CAR_LEVEL[u.id]} ile açılır`));
    const c0 = trade >= 0 ? d.cars[trade] : null, q = c0 ? this.quote(trade) : null; if (trade >= 0 && (!q || !this.mine().some(([, k]) => k === trade))) return false; const give = q ? q.off : 0, free = g.admin?.c.free; if (!free && d.money + give < u.ask) return no(L('Not enough money', 'Paran yetmiyor'), L(`You need ${fmtMoney(u.ask - give - d.money)} more`, `${fmtMoney(u.ask - give - d.money)} daha gerekiyor`)); const at = c0 ? c0.at : g.career.room(); if (!at) return no(L('Your garages are full', 'Garajların dolu'), L('Trade a car in, or buy another bay', 'Bir aracını takas et ya da yeni yer al')); if (g.show.td) g.show.finish();
    const cur = trade === d.cur, keep = d.cars[d.cur].vin; let nc = this.carOf(u); if (u.car) this.d.s.splice(this.d.s.indexOf(u), 1); if (c0) { this.take(trade, give); g.bank.move(give, `${VEHICLES[c0.id].name} · ${L('trade-in', 'takas')}`, { cat: 'cars' }); } if (!g.bank.spend(u.ask, v.name, { cat: 'cars', item: `${u.nw ? 'car' : 'usd'}:${u.id}`, ref: u.adm ? '' : `gal${u.i}` })) return false;
    if (!u.car && !u.adm) this.d.s.splice(this.d.s.indexOf(u), 1); nc.own = Math.min(9, (u.o || 0) + 1); if (u.fl) nc.eng = clamp(nc.eng - (u.fl / v.price) * 4, 0.3, 1); nc.prov = [...(nc.prov || []), { n: 'Grand Oto Galeri', d: this.eco.day, p: u.ask }].slice(-6); nc = cleanCar(nc); nc.at = at; d.cars.push(nc); this.d.gave++; const drive = how === 'drive' || cur; d.cur = Math.max(0, d.cars.findIndex((x) => x.vin === (drive ? nc.vin : keep))); if (d.cur < 0) d.cur = d.cars.length - 1; if (!u.adm) this.eco.book(u.id, u.ask, u.k, u.q, u.nw ? 'new' : 'me', L('You', 'Sen')); g.career.xp(u.nw ? 80 + CAR_LEVEL[u.id] * 30 : 40); g.missions.collection?.(); this.tr = null;
    if (drive) this.hand(); else g.show.drop(); g.sites.tick = 0; g.audio.ui('win'); g.persist(); g.ui.notify(L('New car', 'Yeni araç'), v.name, 'car'); g.ui.toast(L(`The ${v.name} is yours`, `${v.name} artık senin`), drive ? L('The keys are in it. Safe driving', 'Anahtarı üstünde. Güle güle kullan') : L('It is on its way to your garage', 'Garajına gönderildi'), 6); return true;
  }
}
