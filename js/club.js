// Car clubs: join one or found your own, collect reputation with shared goals, gain members and drive in convoy.
import { L } from './config.js';
import { Convoy, pathRoute } from './runs.js';
import { RNG, clamp } from './util.js';

export const CLUBS = {
  side: { n: ['Sideways Crew', 'Yan Yan Ekibi'], c: '#c13bd6', d: ['Smoke, angles and car parks after dark.', 'Duman, açı ve gece otoparkları.'], perk: ['Drift bonuses +25%', 'Drift ödülleri +%25'] }, night: { n: ['Midnight Run', 'Gece Yarısı'], c: '#2f7bff', d: ['Fast roads, quiet hours.', 'Hızlı yollar, sakin saatler.'], perk: ['Race prizes +8%', 'Yarış ödülleri +%8'] }, grand: { n: ['Grand Tourers', 'Büyük Turcular'], c: '#1f7a4c', d: ['Long drives and good coffee.', 'Uzun yollar ve iyi kahve.'], perk: ['Fuel 10% cheaper', 'Yakıt %10 ucuz'] }, own: { n: ['My club', 'Kendi kulübüm'], c: '#ff4d2e', d: ['Your name on the banner. Every goal pays more.', 'Tabelada senin adın. Her hedef daha çok kazandırır.'], perk: ['Goal rewards +40%', 'Hedef ödülleri +%40'] },
};
export const CCOLS = ['#ff4d2e', '#e9b41c', '#1f9a4c', '#1fa3a3', '#2f7bff', '#7a3bd0', '#e2337a', '#c9cdd2'];
export const CNAMES = ['Meridian Garage', 'Low & Slow', 'Redline 34', 'Coast Riders', 'Night Owls', 'Anadolu Motor'];
export const FOUND_CLUB = 15000, RANKS = [0, 20, 60, 130, 240, 400];
const GOALS = { km: [['Drive 15 km', '15 km sür'], 15000], slide: [['Score 12,000 drift points', '12.000 drift puanı topla'], 12000], race: [['Win two races or duels', 'İki yarış ya da düello kazan'], 2], convoy: [['Finish a convoy', 'Bir konvoyu tamamla'], 1], meet: [['Show your car at a meet', 'Bir buluşmada aracını sergile'], 1], help: [['Help a stranded driver', 'Yolda kalan bir sürücüye yardım et'], 1], photo: [['Take five pictures', 'Beş fotoğraf çek'], 5] };
export const GOAL = GOALS;
const CREW = [['Aylin', 'm3', '#1fa3a3'], ['Demir', 'g63', '#3c4a34'], ['Hugo', 'm4', '#1746a2'], ['Irmak', 'cayenne', '#e8e6e0'], ['Kerem', 'm5', '#16181b'], ['Lena', 'cls', '#5a2d82'], ['Finn', 'rs6', '#8d9398'], ['Jonas', 'rs7', '#a11c25']];
export const newClub = () => ({ id: '', name: '', c: '', rep: 0, g: [], d: 0, conv: -1 });
export function cleanClub(r) { const d = newClub(), num = (v, a, b, e) => (typeof v === 'number' && isFinite(v) ? Math.round(clamp(v, a, b)) : e); if (!r || !Object.hasOwn(CLUBS, r.id)) return d; d.id = r.id; d.name = String(r.name || '').slice(0, 24); d.c = /^#[0-9a-f]{6}$/i.test(r.c) ? r.c : CLUBS[r.id].c; d.rep = num(r.rep, 0, 1e5, 0); d.d = num(r.d, 0, 1e7, 0); d.conv = num(r.conv, -1, 1e7, -1); if (Array.isArray(r.g)) d.g = r.g.slice(0, 3).filter((q) => q && Object.hasOwn(GOALS, q.k)).map((q) => ({ k: q.k, h: num(q.h, 0, 1e9, 0), ok: !!q.ok })); return d; }
export class Club {
  constructor(game) { this.g = game; this.last = null; }
  get d() { return this.g.save.data.club; }
  get on() { return !!this.d.id; } get name() { return this.d.name || (this.d.id ? L(...CLUBS[this.d.id].n) : ''); }
  get level() { let l = 0; while (l < RANKS.length - 1 && this.d.rep >= RANKS[l + 1]) l++; return l; }
  get members() { return this.on ? 6 + this.level * 9 + Math.floor(this.d.rep / 9) : 0; }
  is(k) { return this.d.id === k; }
  // All clubs in town by reputation. The others grow a little every day.
  table() { const day = this.g.weather.day, o = ['side', 'night', 'grand'].map((k, i) => ({ n: L(...CLUBS[k].n), c: CLUBS[k].c, s: Math.round([150, 235, 90][i] + day * [2.1, 2.6, 1.7][i]) + (this.is(k) ? this.d.rep : 0), me: this.is(k) })); if (this.is('own')) o.push({ n: this.name, c: this.d.c, s: this.d.rep, me: true }); return o.sort((a, b) => b.s - a.s); }
  join(id, name = '') { const g = this.g; if (id === 'own' && !g.bank.spend(FOUND_CLUB, L('Club founded', 'Kulüp kuruluşu'), { cat: 'life' })) return false; g.save.data.club = { ...newClub(), id, name: id === 'own' ? name || CNAMES[0] : '', c: CLUBS[id].c }; this.goals(); g.career.xp(60); return true; }
  leave() { this.g.save.data.club = newClub(); }
  // Three goals every three days.
  goals() { const d = this.d, day = this.g.weather.day, r = new RNG(day * 53 + 11), k = Object.keys(GOALS); d.d = day + 3; d.g = []; while (d.g.length < 3) { const q = k[r.int(0, k.length - 1)]; if (!d.g.some((x) => x.k === q)) d.g.push({ k: q, h: 0, ok: false }); } }
  rep(n) { if (!this.on) return; const l = this.level; this.d.rep = Math.max(0, this.d.rep + n); if (this.level > l) { this.g.ui.toast(this.name, L(`Club level ${this.level + 1}`, `Kulüp seviyesi ${this.level + 1}`)); this.g.audio.ui('win'); } }
  note(k, n = 1) { if (!this.on) return; for (const q of this.d.g) if (q.k === k && !q.ok) { q.h += n; if (q.h >= GOALS[k][1]) { q.ok = true; q.h = GOALS[k][1]; const cash = Math.round(900 * (1 + this.level * 0.25) * (this.is('own') ? 1.4 : 1)); this.g.earn(cash, L('Club goal', 'Kulüp hedefi'), 'drive'); this.rep(12); this.g.career.xp(40); this.g.ui.toast(L('Club goal reached', 'Kulüp hedefi tamam'), L(...GOALS[k][0])); this.g.audio.ui('win'); } } }
  update() { if (!this.on) return; const g = this.g, s = g.save.data.stats, t = g.save.data.track; if (g.weather.day >= this.d.d) { this.goals(); this.last = null; g.ui.notify(this.name, L('New club goals', 'Yeni kulüp hedefleri'), 'club'); } const now = { km: s.dist, slide: s.slide || 0, race: t.wins, photo: s.photos }; if (this.last) for (const k in now) if (now[k] > this.last[k]) this.note(k, now[k] - this.last[k]); this.last = now; }
  crew() { const r = new RNG(this.d.rep + this.g.weather.day), n = Math.min(6, 3 + Math.floor(this.level / 2)), o = r.int(0, CREW.length - 1); return Array.from({ length: n }, (_, i) => { const q = CREW[(o + i) % CREW.length]; return { n: q[0], car: q[1], col: i ? q[2] : this.d.c }; }); }
  convoy() { const g = this.g, p = g.player.pos, T = [[-1230, 235], [1270, 203], [60, -1070], [299, 790], [1310, -329], [-740, 0], [-562, 700]], r = new RNG(g.weather.day * 7 + Math.floor(g.weather.hour)), far = T.filter((q) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); return d > 600; }), a = far[r.int(0, far.length - 1)], R0 = pathRoute(g.world.net, [[p.x, p.z], a]); if (!R0) return false; let R = R0; if (R.len > 3400) { const n = Math.floor(3400 / R.ds); R = { ...R, p: R.p.slice(0, n), k: R.k.slice(0, n), len: (n - 1) * R.ds }; } if (R.len < 300) return false; g.play(); g.missions.start({ event: Convoy, type: 'tour', color: this.d.c, id: 'convoy', name: ['Convoy', 'Konvoy'], route: R, crew: this.crew(), x: p.x, y: p.y, z: p.z, done: (md) => { if (md) { this.note('convoy'); this.rep(4 + md * 3); this.d.conv = g.weather.day; } } }); return true; }
}
