// Journeys through the country: leaving a town, the road between, arriving. One map is in memory at a time; the next one is built when it is needed.
import { MAP, away, exitsNow } from './active.js';
import { Flow } from './akis.js';
import { BY, DISTRICTS, KIND, hours, other, total, way, shut } from './atlas.js';
import { READY, SMALL } from './maps.js';
import { firstFrom, readId } from './parca.js';
import { G } from '../materials.js';
import { L } from '../config.js';
import { clamp, clamp01, fmtMoney } from '../util.js';
import { splitWide } from '../cull.js';
import { bundle } from '../bundle.js';
import { lira } from './prices.js';

// `v` counts the times the maps were drawn anew: a place on an older one means nothing any more.
export const newTravel = () => ({ v: 2, map: 'home', from: '', dest: '', seen: ['meridian'], gez: [], kart: [], km: 0, paid: 0, trips: 0, job: null, hi: false, round: true });
export function cleanTravel(r) { const d = newTravel(); if (!r || typeof r !== 'object') return d; const id = (v) => (typeof v === 'string' && BY.has(v) ? v : ''); if (typeof r.map === 'string' && (r.map === 'home' || READY.includes(r.map) || readId(r.map))) d.map = r.map; d.from = id(r.from); d.dest = id(r.dest); if (Array.isArray(r.seen)) d.seen = [...new Set(['meridian', ...r.seen.filter((v) => BY.has(v))])]; if (Array.isArray(r.gez)) d.gez = [...new Set(r.gez.filter((v) => typeof v === 'string' && v.length < 90))].slice(0, 600); d.kart = Array.isArray(r.kart) ? [...new Set(r.kart.filter((v) => typeof v === 'string' && v.length < 90))].slice(0, 1200) : []; for (const k of ['km', 'paid', 'trips']) if (typeof r[k] === 'number' && isFinite(r[k])) d[k] = clamp(r[k], 0, 1e9); d.hi = r.hi === true; d.round = r.round !== false; const J = r.job; if (J && id(J.to) && [J.pay, J.due, J.km].every((v) => typeof v === 'number' && isFinite(v))) d.job = { to: J.to, pay: clamp(Math.round(J.pay), 0, 40000), due: clamp(J.due, 0, 1e9), km: clamp(Math.round(J.km), 0, 3000) }; return d; }
const READYS = new Set(READY);
// The map a place is found on: its own, or that of the city it is a part of.
export const mapOf = (id) => { const q = BY.get(id); return id === 'meridian' ? 'home' : q?.in ? q.in.id : READYS.has(id) ? id : null; };
const TOLL = (r) => (r.k === 'o' ? Math.max(1, Math.round(lira(KIND.o.toll * r.km + 18))) : r.k === 'f' ? Math.round(lira(180 + 14 * r.km)) : 0);
// The way as it is paid for: over the roads, and with the ferry when an island lies at one end of it.
export const journey = (from, to) => { const l = way(from, to), A = BY.get(from), B = BY.get(to); return A === B || !A || !B ? [] : [...(A.ferry ? [A.ferry] : []), ...l, ...(B.ferry ? [B.ferry] : [])]; };

export class Travel {
  constructor(g) { this.g = g; this.flow = new Flow(g); this.t = 0; this.last = null; this.stop = null; }
  get d() { return this.g.save.data.tr; }
  get road() { return MAP.cur?.road || null; }
  // The province the player is in, or the one the current road started from.
  get here() { return this.road ? this.d.from || this.road.a.id : MAP.cur ? MAP.cur.id : 'meridian'; }
  get goal() { const r = this.road; return r ? other(r, BY.get(this.here) || r.a).id : null; }
  // Share of the road that lies behind the player.
  get part() { const m = MAP.cur, x = ((m?.sec || 0) + clamp01((this.g.me.x + 1440) / 2880)) / (m?.secs || 1); return this.road?.a.id === this.here ? x : 1 - x; }
  left() { return this.road ? Math.max(0, Math.round(this.road.km * (1 - this.part))) : 0; }
  toll(r) { return TOLL(r); }
  // Litres for a hundred kilometres on the open road.
  get thirst() { return clamp(4.5 + (this.g.player.ph.D?.fuelK || 1) * 3, 4.5, 15); }
  // What a leg costs when nobody drives it: fuel for the real distance, the toll and the time.
  cost(list) { const q = total(list), l100 = this.thirst, dry = total(list.filter((r) => r.k !== 'f')).km; return { ...q, fuel: (dry / 100) * l100, pay: Math.round(list.reduce((s, r) => s + TOLL(r), 0) + lira((dry / 100) * l100 * 53)) }; }

  update(dt) {
    const g = this.g, r = this.road, me = g.me; this.t -= dt; if ((this.near = (this.near || 0) - dt) <= 0) { this.near = 0.8; this.visit(); } if (!this.d.hi && !g.missions.active && (this.age = (this.age || 0) + dt) > 20) { this.d.hi = true; this.hello(); }
    if (r && !g.onFoot) { // The clock, the tank and the milometer follow the real length of the road, not the shortened one.
      const p = this.part; if (this.last !== null && this.last.r === r) { const dp = p - this.last.p; if (dp > 0 && dp < 0.05) { const ph = g.player.ph; this.d.km += dp * r.km; if (!MAP.cur.secs) { g.weather.extra = (g.weather.extra || 0) + dp * hours(r); ph.fuel = Math.max(0, ph.fuel - (dp * r.km * this.thirst) / 100); } } } this.last = { r, p };
    }
    if (g.onFoot || g.missions.active) return; for (const q of g.world.tolls || []) { const k = (me.x - q.x) ** 2 + (me.z - q.z) ** 2 < 520; if (k && !q.in) this.pay(q); q.in = k; }
   
  }
  // The car has just driven over the line into the next map (akis.js). `b` is the map it is in now, `key` the door it came through.
  over(old, b) {
    const g = this.g, d = this.d, r = MAP.cur?.road, n = b.n; d.map = b.id; this.last = null; g.save.data.pos = null; g.saveT = Math.min(g.saveT, 1.5); if (n.inner) { if (d.dest) this.steer(); return; } if (!n.join && (n.round || old.def?.road)) this.reached(n.round ? n.from : b.id === 'home' ? 'meridian' : b.id, !!n.round || !!r);
    if (r) { d.from = n.from; const to = other(r, BY.get(n.from)); g.ui.pop(`${BY.get(n.from).n} → ${to.n}`, n.join ? L(`Turned off before ${BY.get(n.from).n}`, `${BY.get(n.from).n} şehrine girmeden devam`) : n.round ? L(`On the ring road round ${BY.get(n.from).n}`, `${BY.get(n.from).n} çevre yolundan geçildi`) : `${r.km} km · ${L(...KIND[r.k].n)}`); } else { d.from = ''; const q = BY.get(b.id === 'home' ? 'meridian' : b.id); g.ui.pop(q.n, q.p ? L(`${q.alt} m above the sea`, `Rakım ${q.alt} m`) : L('Home', 'Ev')); if (this.note) { const m = this.note; this.note = null; g.ui.toast(...m); } }
    if (d.dest) this.steer(); g.ui.arrived?.();
  }
  // Books an arrival: the first visit, the destination, the freight.
  reached(id, past) { const d = this.d; if (!d.seen.includes(id)) { d.seen.push(id); this.g.career.xp(60); } if (past) return; d.trips++; this.deliver(id); if (BY.get(d.dest)?.in?.id === id) return; if (d.dest === id) { d.dest = ''; this.g.nav.clear(); this.g.later = () => this.g.ui.toast(L('Destination reached', 'Hedefe ulaştın'), BY.get(id).n); } }
  // Said once to every player: the country is open.
  hello() { const g = this.g; g.ui.notify(L('All of Türkiye is one road away', 'Bütün Türkiye bu yolun ucunda'), L('Drive out of town and keep going: 81 provinces and 973 districts at their real distance, without a loading page', 'Şehirden çık ve sürmeye devam et: 81 il, 973 ilçe, yollar gerçek uzunluğunda, yükleme ekranı yok'), 'tr'); g.ui.toast(L('The road to Antalya is open', 'Antalya yolu açık'), L('Follow the motorway east out of Meridian and simply keep driving.', 'Meridian’ın doğusundaki otoyoldan çık, sürmeye devam et.')); }
  /* ---------- freight between towns ---------- */
  get now() { const w = this.g.weather; return w.day * 24 + w.hour; }
  // Pay follows the distance, the deadline the driving time with some room for a break. Only a load that was really driven counts.
  offer(to) { const l = journey(this.here, to), q = total(l); return { to, km: q.km, pay: Math.round((300 + q.km * 7.5) / 10) * 10, due: this.now + Math.max(q.h, ((q.km / 72) * 3600 * this.g.weather.speed) / 60) * 1.5 + 2 }; }
  take(to) { if (this.d.job || !mapOf(to) || BY.get(to).in) return; this.d.job = this.offer(to); this.d.dest = to; this.g.ui.toast(L('Freight loaded', 'Yük alındı'), `${BY.get(to).n} · ${fmtMoney(this.d.job.pay)}`); this.steer(); }
  deliver(id) { const J = this.d.job, g = this.g; if (!J || J.to !== id) return; const late = this.now > J.due, c = Math.round(J.pay * (late ? 0.5 : 1)); this.d.job = null; g.earn(c, L('Long-distance freight', 'Şehirler arası nakliye'), 'drive', `tr:${id}:${Math.round(J.due)}`); g.career.xp(Math.round(60 + J.km * 0.4)); this.note = [L('Freight delivered', 'Yük teslim edildi'), `${late ? L('Late', 'Gecikti') + ' · ' : ''}+${fmtMoney(c)}`]; }
  // Somebody comes close to a famous place for the first time.
  visit() {
    const g = this.g, m = g.me, L0 = g.world?.sights; if (!L0?.length || this.road || g.state !== 'driving' || g.missions.active) return; for (const s of L0) { const r = 34 + (s.w || 30) * 0.75, n = Array.isArray(s.n) ? s.n : [s.n, s.n], k = `${this.d.map}|${n[1]}`; if ((s.x - m.x) ** 2 + (s.z - m.z) ** 2 > r * r || this.d.gez.includes(k)) continue; this.d.gez.push(k); g.career.xp(20); g.ui.toast(L(...n), L(`Place no. ${this.d.gez.length} you have seen · +20 XP`, `Gördüğün ${this.d.gez.length}. ünlü yer · +20 XP`)); return; }
  }
  // Exits and sights on the map of a town.
  icons() { const m = MAP.cur; if (!m) return []; return [...Object.entries(m.exits).map(([k, x]) => ({ x: x.at[0], z: x.at[1], ch: '➜', color: '#0b6b3a', name: (x.to || [k]).map((t) => BY.get(t).n).join(', '), edge: false })), ...DISTRICTS.filter((q) => q.in?.id === m.id).map((q) => ({ x: q.at[0], z: q.at[1], ch: '◉', color: '#31648f', name: q.n, edge: false })), ...(this.g.world.sights || []).map((s) => ({ x: s.x, z: s.z, ch: '★', color: '#6b4bd6', name: Array.isArray(s.n) ? L(...s.n) : s.n }))]; }
  pay(q) { const g = this.g, r = q.r; if (!r || r.k !== 'o') return; /* one journey over a motorway is charged once, however many gates stand on it */ if (this.tolled?.id === r.id && this.now - this.tolled.h < hours(r) + 1.5) return; this.tolled = { id: r.id, h: this.now }; const c = TOLL(r); g.bank.move(-c, L('Motorway toll', 'Otoyol geçiş ücreti'), { cat: 'care', part: true }); this.d.paid += c; g.audio.ui('ok'); g.ui.pop(L('Toll paid', 'HGS geçişi'), fmtMoney(-c)); }
  // Starts driving a road from the town where the player is.
  // A road closed by snow is only for cars with chains, or with winter tyres and four driven wheels.
  barred(l, quiet = false) { const B = this.g.belediye; B?.passes(); const r = l.find((q) => shut.has(q)); if (!r || B.fit()) return false; if (!quiet) this.g.ui.toast(L('Road closed by snow', 'Yol kar nedeniyle kapalı'), L(`${r.a.n} – ${r.b.n}. Only with chains, or winter tyres and four-wheel drive.`, `${r.a.n} – ${r.b.n}. Yalnız zincirle ya da kış lastiği ve dört çekerle geçilir.`), 7); return true; }
  drive(r) { if (!r || this.barred([r])) return; const from = this.here; this.d.from = from; this.go(firstFrom(r, from), { via: from, title: [`${BY.get(from).n} → ${other(r, BY.get(from)).n}`, `${r.km} km · ${L(...KIND[r.k].n)}`] }); }
  arrive(id, via) {
    const d = this.d, q = BY.get(id), map = mapOf(id); if (!d.seen.includes(id)) { d.seen.push(id); this.g.career.xp(60); } if (d.dest === id) { d.dest = ''; this.g.nav.clear(); this.g.later = () => this.g.ui.toast(L('Destination reached', 'Hedefe ulaştın'), q.n); }
    // On the way to somewhere else the by-pass of a small town is taken; the big cities are entered.
    const on = map && d.dest && SMALL.includes(id) ? way(id, d.dest)[0] : null; if (on) { this.g.ui.pop(q.n, L('Passed on the ring road', 'Çevre yolundan geçildi')); this.drive2(on, id); return; }
    if (map) { this.deliver(id); d.from = ''; d.trips++; this.go(map, { via, title: [q.n, L(`${q.alt} m above the sea`, `Rakım ${q.alt} m`)] }); return; }
    // The centre of this province is not built yet: the journey goes on from the junction.
    const l = d.dest ? way(id, d.dest) : []; d.from = id; if (l[0]) { this.g.ui.pop(q.n, L('Town centre not built yet, straight on', 'Şehir merkezi henüz yapılmadı, yola devam')); this.drive2(l[0], id); return; } this.g.ui.openTravel({ at: id, via, open: true });
  }
  drive2(r, from) { this.d.from = from; const o = other(r, BY.get(from)); this.go(firstFrom(r, from), { via: from, title: [`${BY.get(from).n} → ${o.n}`, `${r.km} km · ${L(...KIND[r.k].n)}`] }); }
  // Lets the hours pass and stands at the destination: for long ways that are not worth driving.
  jump(id) { const g = this.g, l = journey(this.here, id), map = mapOf(id), c = this.cost(l), q = BY.get(id); if (!l.length || !map || this.barred(l)) return false; if (g.save.data.money < c.pay) { g.ui.toast(L('Not enough money', 'Para yetmiyor'), fmtMoney(c.pay)); return false; } g.bank.move(-c.pay, L('Journey', 'Yolculuk'), { cat: 'care' }); this.d.km += c.km; this.d.paid += c.pay; this.d.dest = q.in ? id : ''; this.d.job = null; const last = l[l.length - 1], via = other(last, q.in || q).id; id = map === 'home' ? 'meridian' : map; if (!this.d.seen.includes(id)) this.d.seen.push(id); this.d.from = ''; this.d.trips++; this.go(map, { via, h: c.h, title: [BY.get(id).n, `${c.km} km · ${c.h.toFixed(1)} ${L('hours', 'saat')}`] }); return true; }
  // Turns round at the end of a road instead of going on.
  back() { const x = Object.values(exitsNow()).find((q) => Math.hypot(this.g.me.x - q.at[0], this.g.me.z - q.at[1]) < 140); if (this.road) this.d.from = this.goal && x ? this.d.from : this.here; if (x) this.place(x, true); this.g.play(); }

  // Where a car stands after coming in through an exit: in the right-hand lane, clear of the line that starts the next journey.
  place(x, turned = false) { const w = this.g.world, n = w.net.nodes.get(x.node), q = n?.edges[0]; if (!q) { const s = w.start(); this.g.teleport(s.x, s.y, s.z, s.yaw); return; } const e = q.e, s = 100, f = q.end ? -1 : 1, o = w.net.at(e, q.end ? e.len - s : s, f * (e.spec.median / 2 + e.spec.laneW * (e.spec.lanes - 0.5)), {}); this.stop = null; void turned; this.g.teleport(o.x, o.y + 0.1, o.z, Math.atan2(-o.tx * f, -o.tz * f)); }
  async go(id, { via = '', title = ['', ''], h = 0 } = {}) {
    const g = this.g; if (this.busy) return; this.busy = true; this.flow.reset(); const ui = g.ui; g.missions.stop(); g.show.drop?.(); g.player?.save(); this.d.map = id; g.save.data.pos = null; g.save.save(); g.audio.enable(false); g.input.release(); ui.tourOpen(title, via); g.state = 'travel'; g.nav.clear(); await new Promise((f) => setTimeout(f, 60));
    try {
      this.clear(); await g.buildMap(id, (p) => ui.tourAt(p * 0.9)); splitWide(g.scene); if (g.packs) bundle(g.scene); g.spawnCar(); if (g.noLoop) setTimeout(() => g.drain(), 300); await Promise.race([g.player.model.loaded, new Promise((f) => setTimeout(f, 20000))]); const x = Object.entries(exitsNow()).find(([k, q]) => k === via || q.to?.includes(via))?.[1]; if (x) this.place(x); else { const s = MAP.cur ? g.startSpot() : this.homeGate(); g.teleport(s.x, s.y + 0.1, s.z, s.yaw); }
      if (h) g.passTime(h); g.weather.envT = 0; g.traffic.density = g.settings.traffic; for (let i = 0; i < 80; i++) g.traffic.spawn(true); if (!g.noLoop) await g.warm((p) => ui.tourAt(0.9 + p * 0.1)); g.rig.snap(); this.last = null; this.stop = null; if (this.d.dest) this.steer();
    } catch (e) { // A map that cannot be built must not leave the player on the loading page: he wakes up in his home town.
      console.error(e); this.busy = false; if (id === 'home') throw e; this.d.from = ''; this.d.dest = ''; this.note = [L('This road is closed', 'Bu yol kapalı'), L('You are back in Meridian', 'Meridian’a döndün')]; await this.go('home', { title: ['Meridian', ''] }); return;
    } finally { this.busy = false; }
    ui.tourClose(); if (this.note) { const n = this.note; this.note = null; ui.toast(...n); } g.play(); g.last = performance.now(); g.calm = 6; g.persist(); ui.arrived?.();
  }
  homeGate() { const s = this.g.world.spots.find((q) => q.kind === 'gate'); return s ? { x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0 } : this.g.startSpot(); }
  // Takes the old map out of memory: pictures on the graphics card, collision shapes and all objects of the scene that belong to it.
  clear() {
    const g = this.g, w = g.world, seen = new Set(); g.stage.drop(); g.stage.seen = new WeakSet(); g.trailer = null; g.fig = null; g.walker?.fig?.dispose(); const p = g.player; if (p) { p.dispose(); g.player = null; g.gone = p; }
    for (const o of [...g.scene.children]) { if (g.base.has(o)) continue; g.scene.remove(o); o.traverse((m) => { if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); } if (m.isInstancedMesh || m.isBatchedMesh) m.dispose?.(); for (const t of [m.material].flat()) if (t && !seen.has(t)) { seen.add(t); if (t.map?.own) t.map.dispose(); if (t.uniforms) for (const k in t.uniforms) if (t.uniforms[k].value?.own) t.uniforms[k].value.dispose(); t.dispose(); } }); }
    for (const k of ['uHeight', 'uLampMap']) G[k].value?.dispose?.(); w.veg?.dispose?.(); for (const c of g.traffic?.cars || []) c.body = null; w.physics.free?.(); g.world = null;
  }
  // A place in another map: the way there starts at the exit.
  lead(x, label) { if (!MAP.cur || !away(x)) return false; this.d.dest = 'meridian'; this.g.ui.toast(L('This place is in Meridian', 'Burası Meridian’da'), L(`${label || ''} The route leads out of town.`.trim(), `${label || ''} Rota şehir dışına çıkıyor.`.trim())); this.steer(); return true; }
  // Points the navigation at the exit that leads to the chosen town. A district that lies on the map of its city is a place there; an island begins at the quay of its port.
  steer() {
    const g = this.g, d = this.d, to = BY.get(d.dest); if (!to || d.dest === this.here) return; const port = to.ferry?.a, end = to.in || port || to, set = (x) => { if (x) g.nav.setDest(x[1].at[0], x[1].at[1], to.n); };
    if (!this.road && end.id === this.here) { d.dest = ''; if (to.in) g.nav.setDest(...to.at, to.n); else g.ui.toast(to.n, L('Reached by ferry from here: open the map of Türkiye, choose the island and take the ferry.', 'Buradan feribotla gidilir: Türkiye haritasını aç, adayı seç, feribota bin.'), 9); return; }
    const l = way(this.here, d.dest); if (!l[0]) return; if (this.road) { set(Object.entries(MAP.cur.exits).find(([k]) => k === (l[0] === this.road ? other(l[0], BY.get(this.here)).id : this.here))); return; }
    const next = other(l[0], BY.get(this.here)).id; set(Object.entries(exitsNow()).find(([k, q]) => (q.to || [k]).includes(next)));
  }
}
