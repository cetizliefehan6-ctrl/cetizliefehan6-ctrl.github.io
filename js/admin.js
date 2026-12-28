// Admin mode: the Golf 8 R specials and a page of tools. The right comes from the server that keeps the account, never from this page:
// on the website it is the role stored in the database, on Claude it is the owner of the page. There is no password in the game's files.
// Changing the role in the browser opens these pages, but the server refuses every save made with them.
import { ADMIN_CARS, ALL_RIDES, L, SPOT, VEHICLES } from './config.js';
import { WEAR } from './wear.js';
import { NEED } from './career.js';
import { defaultCar } from './customization.js';
import { HOMES, HOME_ORDER, newHome } from './properties.js';
import { SEASONS, WEATHER } from './weather.js';
import { MONTHS } from './iklim.js';
import { clamp, fmtMoney } from './util.js';

export const CHEATS = {
  god: [['No damage', 'Hasar görmez'], ['Body, engine and tyres stay as new', 'Kaporta, motor ve lastik hiç yıpranmaz']], fuel: [['Endless fuel', 'Sınırsız yakıt'], ['The tank stays full', 'Depo hep dolu kalır']], boost: [['Super power', 'Süper güç'], ['70% more power in every car', 'Her araçta %70 daha fazla güç']], grip: [['Super grip', 'Süper yol tutuş'], ['35% more grip and stronger brakes', '%35 daha fazla tutunma, güçlü fren']],
  free: [['Everything is free', 'Her şey bedava'], ['Cars, parts, property and shopping cost nothing', 'Araç, parça, mülk ve alışveriş ücretsiz']], notraf: [['Empty roads', 'Boş yollar'], ['No traffic', 'Trafik yok']], noped: [['Empty pavements', 'Boş kaldırımlar'], ['No pedestrians', 'Yaya yok']], freeze: [['Stop the clock', 'Saati durdur'], ['Time of day stands still', 'Günün saati ilerlemez']],
};
export const cleanCheats = (r) => { const o = {}; for (const k in CHEATS) if (r?.[k] === true) o[k] = true; return o; };
const NONE = {}, SURF_T = { dry: ['Dry', 'Kuru'], wet: ['Wet', 'Islak'], aqua: ['Standing water', 'Su birikintisi'], snow: ['Snow', 'Kar'], ice: ['Ice', 'Buz'], mix: ['Ice on the left only', 'Sol taraf buz'], mud: ['Mud', 'Çamur'], earth: ['Earth', 'Toprak'], gravel: ['Gravel', 'Çakıl'] };
export class Admin {
  constructor(game) { this.g = game; this.role = 'player'; }
  get d() { return this.g.save.data; }
  get on() { return this.role === 'admin'; }
  // The switches that are in force.
  get c() { return this.on ? this.d.adx || NONE : NONE; }
  // Told by the server who is playing.
  grant(role) { const was = this.on; this.role = role === 'admin' ? 'admin' : 'player'; if (!this.on && Object.keys(this.d.adx || {}).length) this.d.adx = {}; if (was !== this.on || this.on) { this.sync(); if (['settings', 'menu', 'pause', 'dealer'].includes(this.g.ui?.cur) && was !== this.on) { if (this.g.ui.cur === 'dealer') this.g.ui.dealerShow(); else this.g.ui.refresh(); } } }
  toggle(k) { const x = this.d.adx; if (!CHEATS[k] || !this.on) return; if (x[k]) delete x[k]; else x[k] = true; this.sync(); this.g.save.save(); }
  sync() { const g = this.g, c = this.c; g.applySettings(); if (c.notraf) g.traffic.clear(); if (c.noped) g.peds.clear(); this.update(); }
  update() { const ph = this.g.player?.ph, c = this.c; if (!ph) return; ph.god = !!c.god; if (c.fuel) ph.fuel = ph.s.tank; if (c.god) ph.temp = Math.min(ph.temp, 96); const p = c.boost ? 1.7 : 1, k = c.grip ? 1.35 : 1; if ((ph.xp || 1) !== p || (ph.xg || 1) !== k) { ph.xp = p; ph.xg = k; ph.apply(); } }
  // Everywhere there is to jump to.
  places() { const g = this.g, r = [], n = {}; if (g.nav.dest) r.push([L('Marked spot on the map', 'Haritada işaretli yer'), g.nav.dest.x, g.nav.dest.z]); for (const s of g.world.spots) { if (s.kind === 'parking') continue; const t = s.home ? L(...HOMES[s.home].name) : s.name || L(...SPOT[s.kind][3]); n[t] = (n[t] || 0) + 1; r.push([n[t] > 1 ? `${t} ${n[t]}` : t, s.x, s.z]); } r.push([L('Airport', 'Havalimanı'), 812, 40]); for (const l of g.missions.lm) r.push([L(...l.name), l.x, l.z]); return r; }
  // Runs one tool. Returns a short message, or nothing when it has shown its own.
  run(a, v) {
    const g = this.g, d = this.d; if (!this.on) return ''; switch (a) {
      case 'money': { const n = Math.min(+v, 999999999 - d.money); if (n <= 0) return L('The account is full', 'Hesap dolu'); g.bank.move(n, L('Admin', 'Yönetici'), { cat: 'adm' }); return `+${fmtMoney(n)}`; }
      case 'broke': g.bank.move(-d.money, L('Admin', 'Yönetici'), { cat: 'adm' }); return L('Balance is zero', 'Bakiye sıfırlandı');
      case 'level': { const l = v === 'max' ? 20 : v === 'one' ? 1 : g.career.level + 1; d.xp = NEED(l); return `${L('Level', 'Seviye')} ${g.career.level}`; }
      case 'car': { if (!ALL_RIDES.includes(v)) return ''; const at = g.career.room(); if (!at || d.cars.length >= 40) return L('No free bay. Open all property first', 'Boş yer yok. Önce tüm mülkleri aç'); const c = defaultCar(v); c.at = at; d.cars.push(c); return `${VEHICLES[v].name} → ${L(...HOMES[at].name)}`; }
      case 'use': { const i = d.cars.findIndex((c) => c.id === v && !c.rent); if (i < 0) return ''; g.selectCar(i); return `${VEHICLES[v].name}: ${L('ready to drive', 'sürüşe hazır')}`; }
      case 'fix': { const r = g.rec; for (const k of ['repair', 'engine', 'service', 'tires', 'paint', 'wash']) g.maint.fix(k, r); r.fuel = 1; const ph = g.player.ph; if (g.player.rec === r) { ph.fuel = ph.s.tank; ph.temp = Math.min(ph.temp, 90); } return L('Repaired, washed and fuelled', 'Onarıldı, yıkandı, depo dolu'); }
      case 'tune': for (const k in g.rec.up) g.rec.up[k] = 3; g.carDirty = true; return L('All upgrades fitted', 'Tüm yükseltmeler takıldı');
      case 'wear': for (const k in WEAR) d.closet[k] = Object.keys(WEAR[k]).filter((v) => v !== 'none'); return L('Every piece of clothing is yours', 'Bütün kıyafetler senin');
      case 'homes': for (const h of HOME_ORDER) { d.homes[h] ||= newHome(); d.homes[h].space = 3; d.homes[h].tools = 3; } return L('Every property is yours', 'Bütün mülkler senin');
      case 'medals': for (const m of g.missions.all) { const r = g.missions.rec(m.id); d.missions[m.id] = { medal: 3, best: r.best, runs: Math.max(1, r.runs) }; } return L('Every mission counts as gold', 'Bütün görevler altın sayıldı');
      case 'found': d.found = g.missions.lm.map((l) => l.id); return L('Every landmark is on the map', 'Bütün simge yerler açıldı');
      case 'hour': g.weather.setHour(+v); d.hour = +v; g.weather.envT = 0; g.ui.sky(); return g.weather.timeLabel();
      case 'day': g.passTime(24); g.weather.envT = 0; g.ui.sky(); return `${L('Day', 'Gün')} ${g.weather.day + 1}`;
      case 'wx': if (v !== 'auto' && !WEATHER[v]) return ''; g.settings.weather = v; g.applySettings(); if (v !== 'auto') g.weather.set(v, true); g.weather.envT = 0; g.ui.sky(); return v === 'auto' ? L('Changing weather', 'Değişken hava') : L(...WEATHER[v].name);
      case 'month': { const w = g.weather, c = w.cal; w.setDate(Math.round(Date.UTC(c.y + (+v < c.m ? 1 : 0), +v, 15) / 864e5)); if (g.settings.season !== 'auto') { g.settings.season = 'auto'; g.applySettings(); } w.settle(); w.envT = 0; g.ui.sky(); return w.dateLabel(true); }
      case 'temp': g.weather.tForce = v === '' ? null : +v; g.weather.look = 0; g.weather.settle(); g.ui.sky(); return v === '' ? L('Real temperature', 'Gerçek sıcaklık') : `${v}°`;
      case 'snow': { const S = g.weather.ground.S, q = [[0, 0, 0, 0, 0], [0.8, 0, 0, 0.6, 0.05], [4, 0.1, 1, 3, 0.1], [9, 0.5, 2.4, 7, 0.6], [18, 1.6, 7, 14, 0.9], [46, 7, 24, 36, 1.2]][+v]; [S.g, S.m, S.s, S.w, S.p] = q; if (!+v) S.i = S.sa = 0; g.weather.ground.grid.reset(); g.weather.ground.show(0, true); g.belediye.t = 0; return `${L('Snow level', 'Kar seviyesi')} ${v}`; }
      case 'icy': g.weather.ground.S.i = 0.9; g.weather.ground.S.sa = 0; g.weather.ground.grid.reset(); g.weather.ground.show(0, true); return L('The roads are icy', 'Yollar buzlandı'); case 'clean': { const S = g.weather.ground.S; S.m = S.s = S.i = S.l = 0; S.sa = 0.6; g.weather.ground.show(0, true); g.belediye.t = 0; return L('The roads are clear', 'Yollar temizlendi'); }
      case 'test': { const [k, q] = v.split('|'), t = (this.test ||= {}); if (q === '') delete t[k]; else t[k] = k === 'surf' || k === 'drive' ? q : +q; this.force(); return k === 'surf' ? (q ? L(...SURF_T[q]) : L('Real road', 'Gerçek yol')) : L('Test setting changed', 'Test ayarı değişti'); } case 'testoff': this.test = {}; this.force(); return L('Test settings cleared', 'Test ayarları kaldırıldı');
      case 'season': if (v !== 'auto' && !SEASONS[v]) return ''; g.settings.season = v; g.applySettings(); return v === 'auto' ? L('Changing seasons', 'Değişken mevsim') : L(...SEASONS[v]);
      case 'tp': { const p = this.places()[+v]; if (p) this.jump(p[1], p[2], p[0]); return ''; } case 'road': if (!g.inGame) g.resume(); else g.play(); g.reset(); return '';
      case 'win': { const m = g.missions.active?.m; if (!m) return L('No mission is running', 'Süren görev yok'); g.play(); g.missions.active.st = 'run'; g.missions.finish(m.type === 'photo' ? 3 : m.target?.[2] ?? 1, 3); return ''; }
    } return '';
  }
  // The test bench: one surface under all four wheels, another kind of drive, helpers forced on or off. Nothing of it is saved.
  force() { const g = this.g, t = this.on ? this.test || {} : {}, E = g.player?.ph?.E; if (g.assist) g.assist.surface = t.surf || null; if (!E) return; E.force = {}; for (const k of ['esp', 'abs', 'tcs', 'hsa', 'aeb', 'hdc', 'acc']) if (t[k] !== undefined) E.force[k] = t[k]; if (t.drive) E.force.drive = t.drive; if (t.lock) E.force.lock = 7; }
  // Puts the player's car on the road beside a place.
  jump(x, z, name = '') { const g = this.g; g.missions.stop(); if (!g.inGame) g.resume(); else g.play(); const n = g.world.net.nearest(x, z, 600); if (!n) return; const s = clamp(n.s, n.e.trimA + 5, Math.max(n.e.trimA + 5, n.e.len - n.e.trimB - 5)), dir = n.side >= 0 ? 1 : -1, o = g.world.net.at(n.e, s, dir * (n.e.spec.w / 2 - 1.5), {}); g.teleport(o.x, o.y + 0.15, o.z, Math.atan2(-o.tx * dir, -o.tz * dir)); if (g.nav.dest && Math.hypot(g.nav.dest.x - x, g.nav.dest.z - z) < 1) g.nav.clear(); if (name) g.ui.pop(name, ''); }
}

// Screens of the admin mode, mixed into the interface.
export const AdminUI = {
  // A player asked for something that only the admin may have.
  noAdmin() { this.g.audio.ui('no'); const N = this.g.net; this.toast(L('Only for the admin', 'Yalnızca yönetici için'), N && !N.claude ? L('Sign in with the admin account', 'Yönetici hesabıyla giriş yap') : L('The owner of this page is confirmed by the server', 'Bu sayfanın sahibi sunucu tarafından doğrulanır'), 4); },
  tool(a, v, t, on = false, dis = false) { return `<button data-a="adm:${a}=${v}" class="${on ? 'on' : ''}" ${dis ? 'disabled' : ''}>${t}</button>`; },
  v_admin() {
    const g = this.g, A = g.admin, d = g.save.data; if (!A.on) return `<div class="page">${this.head(L('Admin', 'Yönetici'))}</div>`; const c = A.c, s = g.settings, own = (id) => d.cars.filter((q) => q.id === id && !q.rent).length, h = g.weather.hour, T = (a, v, t, on, dis) => this.tool(a, v, t, on, dis), wrap = (x) => `<div class="seg wrap">${x}</div>`;
    return `<div class="page">${this.head(L('Admin', 'Yönetici'))}<div class="scroll"><div class="adm">
      <section><h3>${L('Switches', 'Hileler')}</h3>${Object.entries(CHEATS).map(([k, [n, p]]) => `<div class="set"><label>${L(...n)}<small>${L(...p)}</small></label><div class="seg"><button data-a="adc:${k}" class="${c[k] ? 'on' : ''}" aria-pressed="${!!c[k]}">${c[k] ? L('On', 'Açık') : L('Off', 'Kapalı')}</button></div></div>`).join('')}</section>
      <section><h3>${L('Money and level', 'Para ve seviye')} <small>${fmtMoney(d.money)} · ${L('level', 'seviye')} ${g.career.level}</small></h3>${wrap([10000, 100000, 1000000, 10000000].map((n) => T('money', n, `+${fmtMoney(n)}`)).join('') + T('broke', '', L('Zero balance', 'Bakiyeyi sıfırla')))}${wrap(T('level', 'up', L('One level up', 'Bir seviye atla')) + T('level', 'max', L('Highest level', 'En yüksek seviye')) + T('level', 'one', L('Back to level 1', 'Seviye 1’e dön')))}
        <h3>${L('Unlock', 'Kilitleri aç')}</h3>${wrap(T('homes', '', L('All property', 'Tüm mülkler')) + T('wear', '', L('All clothes', 'Tüm kıyafetler')) + T('medals', '', L('Gold in every mission', 'Tüm görevler altın')) + T('found', '', L('All landmarks', 'Tüm simge yerler')) + (g.missions.active ? T('win', '', L('Win this mission', 'Bu görevi kazan')) : ''))}
        <h3>${VEHICLES[g.rec.id].name}</h3>${wrap(T('fix', '', L('Repair and refuel', 'Onar ve doldur')) + T('tune', '', L('Fit every upgrade', 'Tüm yükseltmeleri tak'), false, !!g.rec.rent) + T('road', '', L('Put it back on the road', 'Yola geri koy')))}</section>
      <section><h3>${L('Get any car', 'İstediğin aracı al')}</h3><ul class="plain">${[...ADMIN_CARS, ...ALL_RIDES.filter((k) => !ADMIN_CARS.includes(k))].map((id) => { const n = own(id), cur = g.rec.id === id && !g.rec.rent; return `<li class="${n ? 'ok' : ''}"><span>${VEHICLES[id].name}<small>${n ? `${L('owned', 'sende')} ${n}` : L(...VEHICLES[id].cls)}</small></span><span class="row2">${n ? `<button class="mini" data-a="adm:use=${id}" ${cur ? 'disabled' : ''}>${cur ? L('In use', 'Kullanımda') : L('Drive', 'Bunu sür')}</button>` : ''}<button class="mini" data-a="adm:car=${id}">${L('Add', 'Ekle')}</button></span></li>`; }).join('')}</ul></section>
      ${this.adminTest(wrap, T)}<section><h3>${L('Time and weather', 'Zaman ve hava')} <small>${g.weather.timeLabel()} · ${L('day', 'gün')} ${g.weather.day + 1}</small></h3>${wrap([[6.3, L('Sunrise', 'Gün doğumu')], [12, L('Noon', 'Öğle')], [18, L('Sunset', 'Gün batımı')], [23, L('Night', 'Gece')]].map(([v, t]) => T('hour', v, t, Math.abs(h - v) < 0.3)).join('') + T('day', '', L('Skip a day', 'Bir gün atla')))}<p class="dim">${g.weather.dateLabel(true)} · ${g.weather.tempLabel()} · ${L('snow level', 'kar seviyesi')} ${g.weather.level}</p>${wrap(MONTHS.map((m, k) => T('month', k, L(...m), g.weather.cal.m === k)).join(''))}${wrap([['', L('Real temperature', 'Gerçek sıcaklık')], [-15, '−15°'], [-6, '−6°'], [-1, '−1°'], [2, '2°'], [10, '10°'], [22, '22°'], [36, '36°']].map(([v, t]) => T('temp', v, t, String(g.weather.tForce ?? '') === String(v))).join(''))}${wrap([0, 1, 2, 3, 4, 5].map((k) => T('snow', k, `${L('Snow', 'Kar')} ${k}`, g.weather.level === k)).join('') + T('icy', '', L('Icy roads', 'Yolları buzla')) + T('clean', '', L('Clear roads', 'Yolları temizle')))}${wrap(T('wx', 'auto', L('Changing', 'Değişken'), s.weather === 'auto') + Object.keys(WEATHER).map((k) => T('wx', k, L(...WEATHER[k].name), s.weather === k)).join(''))}${wrap(T('season', 'auto', L('Changing', 'Değişken'), s.season === 'auto') + Object.keys(SEASONS).map((k) => T('season', k, L(...SEASONS[k]), s.season === k)).join(''))}
        <h3>${L('Jump to', 'Işınlan')}</h3>${wrap(A.places().map((p, i) => T('tp', i, p[0])).join(''))}
        <h3>${L('All switches', 'Bütün hileler')}</h3><p>${L('Cars, money and progress you have stay.', 'Araçların, paran ve ilerlemen kalır.')}</p><div class="row"><button class="danger" data-a="adout">${L('Turn all switches off', 'Hileleri kapat')}</button></div></section></div></div></div>`;
  },
  adminTest(wrap, T) {
    const g = this.g, t = g.admin.test || {}, E = g.player.ph.E, sw = (k, l) => l.map(([q, n]) => T('test', `${k}|${q}`, n, t[k] === undefined ? q === '' : String(t[k]) === String(q))).join(''), on = L('On', 'Açık'), off = L('Off', 'Kapalı'), au = L('As in the car', 'Araçtaki gibi'); void E;
    return `<section><h3>${L('Driving test', 'Sürüş testi')} <small>${L('not saved', 'kaydedilmez')}</small></h3><p>${L('Road surface', 'Yol yüzeyi')}</p>${wrap(T('test', 'surf|', L('Real road', 'Gerçek yol'), !t.surf) + Object.entries(SURF_T).map(([k, n]) => T('test', `surf|${k}`, L(...n), t.surf === k)).join(''))}<p>${L('Driven wheels', 'Çekiş türü')}</p>${wrap(sw('drive', [['', au], ['fwd', 'FWD'], ['rwd', 'RWD'], ['awd', 'AWD'], ['4wd', '4WD']]))}${[['esp', 'ESP', 2], ['tcs', 'TCS', 2], ['abs', 'ABS', 1], ['hsa', 'HSA', 1], ['hdc', 'HDC', 1], ['aeb', 'AEB', 1]].map(([k, n, m]) => `<div class="set"><label>${n}</label>${wrap(sw(k, [['', au], [m, on], ...(m === 2 ? [[1, L('Sport', 'Spor')]] : []), [0, off]]))}</div>`).join('')}<div class="set"><label>${L('All locks', 'Tüm kilitler')}</label>${wrap(sw('lock', [['', off], [1, on]]))}</div>${wrap(T('testoff', '', L('Clear the test', 'Testi kaldır')))}</section>`;
  },
  openAdmin() { if (!this.g.admin.on) { this.noAdmin(); return; } this.backA = this.cur === 'admin' ? this.backA : this.cur; this.show('admin'); },
  adminAct(a, v) {
    const A = this.g.admin; switch (a) {
      case 'admin': this.openAdmin(); return true; case 'adpass': this.noAdmin(); return true;
      case 'adc': A.toggle(v); this.refresh(); return true; case 'adout': A.d.adx = {}; A.sync(); this.g.save.save(); this.refresh(); return true;
      case 'adm': { const i = v.indexOf('='), t = A.run(v.slice(0, i), v.slice(i + 1)); if (this.cur === 'admin') { this.refresh(); if (t) this.toast(t, '', 2.5); } this.g.save.save(); return true; }
    } return false;
  },
};
