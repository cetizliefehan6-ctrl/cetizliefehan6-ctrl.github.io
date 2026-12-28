// Driving school at the raceway: a theory test and practical exams, the road licence with its points, the racing and the skipper's licence.
import { L } from './config.js';
import { PAD, RW } from './raceway.js';
import { clamp, clamp01, fmtTime, wrapAngle } from './util.js';

// Theory. The first answer is the right one; the order is shuffled on screen.
export const THEORY = {
  road: [
    [['It starts to rain. What happens to the gap you should keep to the car ahead?', 'Yağmur başladı. Öndeki araçla aranda bırakman gereken mesafe ne olur?'], [['It grows, at least twice as long', 'Artar, en az iki katına çıkar'], ['It stays the same', 'Aynı kalır'], ['It shrinks, because everyone is slower', 'Azalır, çünkü herkes yavaşlar']]],
    [['You double your speed. What happens to the braking distance?', 'Hızını iki katına çıkardın. Fren mesafen ne olur?'], [['About four times as long', 'Yaklaşık dört katına çıkar'], ['Twice as long', 'İki katına çıkar'], ['It hardly changes', 'Neredeyse değişmez']]],
    [['The light turns amber and you can stop safely. What do you do?', 'Işık sarıya döndü ve güvenle durabilirsin. Ne yaparsın?'], [['Stop before the line', 'Çizgiden önce dururum'], ['Accelerate to get through', 'Geçmek için hızlanırım'], ['Sound the horn and continue', 'Korna çalıp devam ederim']]],
    [['The car starts to slide on a wet road. What helps first?', 'Araç ıslak yolda kaymaya başladı. İlk ne işe yarar?'], [['Ease off and steer where you want to go', 'Gazı kes, gitmek istediğin yöne bak ve direksiyonu ona göre tut'], ['Full throttle', 'Tam gaz vermek'], ['Pull the handbrake', 'El frenini çekmek']]],
    [['An ambulance with its siren comes up behind you. What do you do?', 'Arkandan sirenli ambulans geliyor. Ne yaparsın?'], [['Make room and let it pass', 'Yol açar, geçmesine izin veririm'], ['Drive faster so it can follow', 'Beni takip etsin diye hızlanırım'], ['Stop in the middle of the lane', 'Şeridin ortasında dururum']]],
    [['Which tyre is the most dangerous at high speed?', 'Yüksek hızda hangi lastik en tehlikelidir?'], [['One with too little air', 'Havası eksik olan'], ['A new one', 'Yeni olan'], ['A clean one', 'Temiz olan']]],
    [['You feel sleepy on a long drive. What is the only real cure?', 'Uzun yolda uykun geldi. Tek gerçek çözüm nedir?'], [['Stop and rest', 'Durup dinlenmek'], ['Open the window', 'Camı açmak'], ['Turn the music up', 'Müziği açmak']]],
    [['When are dipped headlights right at night?', 'Gece kısa far ne zaman kullanılır?'], [['When others are ahead or oncoming', 'Önünde ya da karşında araç varken'], ['Never', 'Hiçbir zaman'], ['Only in tunnels', 'Yalnız tünelde']]],
    [['Someone is waiting to cross at a crossing. What do you do?', 'Yaya geçidinde karşıya geçmek isteyen biri var. Ne yaparsın?'], [['Stop and let them cross', 'Durur, geçmesini beklerim'], ['Flash the lights and drive on', 'Selektör yapıp geçerim'], ['Pass close to them', 'Yakınından geçerim']]],
    [['Aquaplaning starts. What do you do?', 'Araç su üstünde kızaklamaya başladı. Ne yaparsın?'], [['Ease off, hold the wheel straight, do not brake hard', 'Gazı bırakır, direksiyonu düz tutar, sert fren yapmam'], ['Brake as hard as possible', 'Var gücümle fren yaparım'], ['Turn the wheel quickly', 'Direksiyonu hızla çeviririm']]],
    [['Where do you overtake on a road with two directions?', 'İki yönlü yolda sollamayı nerede yaparsın?'], [['Where you can see far ahead and the line allows it', 'İleriyi uzun mesafede görebildiğin ve çizginin izin verdiği yerde'], ['Just before a crest', 'Tepe üstünün hemen öncesinde'], ['In a bend', 'Virajda']]],
    [['Why wear a seat belt on a short trip in town?', 'Şehir içinde kısa yolda neden emniyet kemeri takılır?'], [['Even a slow crash can throw you forward', 'Düşük hızdaki kaza bile seni öne fırlatabilir'], ['Only because of the fine', 'Yalnız ceza yememek için'], ['It is not needed', 'Gerekmez']]],
  ],
  sea: [
    [['Two motor boats meet head on. What do both do?', 'İki motorlu tekne baş başa geliyor. İkisi de ne yapar?'], [['Turn to starboard, to the right', 'Sancağa, yani sağa döner'], ['Turn to port, to the left', 'İskeleye, yani sola döner'], ['Keep going', 'Yoluna devam eder']]],
    [['Which side light is on the right of a boat?', 'Teknenin sağ tarafındaki seyir feneri ne renktir?'], [['Green', 'Yeşil'], ['Red', 'Kırmızı'], ['White', 'Beyaz']]],
    [['How do you enter a marina?', 'Marinaya nasıl girilir?'], [['Slowly, without making waves', 'Yavaş, dalga yapmadan'], ['Fast, to save time', 'Hızlı, zaman kazanmak için'], ['Backwards', 'Geri geri']]],
    [['What should everyone on board have within reach?', 'Teknede herkesin elinin altında ne olmalı?'], [['A life jacket', 'Can yeleği'], ['A fishing rod', 'Olta'], ['A second anchor', 'İkinci bir çapa']]],
    [['A motor boat and a sailing boat under sail cross. Who gives way?', 'Motorlu tekne ile yelkenle giden tekne kesişiyor. Kim yol verir?'], [['The motor boat', 'Motorlu tekne'], ['The sailing boat', 'Yelkenli'], ['The larger one', 'Büyük olan']]],
    [['Why does a boat keep moving after you close the throttle?', 'Gazı kesince tekne neden gitmeye devam eder?'], [['It has no brakes, only the water slows it', 'Freni yoktur, onu yalnız su yavaşlatır'], ['The engine is broken', 'Motor bozuktur'], ['The propeller turns faster', 'Pervane daha hızlı döner']]],
    [['Fog comes up at sea. What do you do?', 'Denizde sis bastırdı. Ne yaparsın?'], [['Slow down, lights on, give sound signals', 'Yavaşlar, fenerleri yakar, sesli işaret veririm'], ['Speed up to get home', 'Eve varmak için hızlanırım'], ['Switch the lights off', 'Fenerleri söndürürüm']]],
    [['What do you check before leaving the berth?', 'Limandan ayrılmadan önce neyi kontrol edersin?'], [['Fuel, weather and mooring lines', 'Yakıt, hava ve bağlama halatları'], ['Only the radio', 'Yalnız radyo'], ['The colour of the hull', 'Gövdenin rengi']]],
  ],
};
export const EXAMS = {
  slalom: { n: ['Slalom', 'Slalom'], d: ['Weave through nine cones without touching them. Two seconds for every cone that falls.', 'Dokuz koninin arasından zikzak çiz. Devrilen her koni iki saniye ekler.'], max: 21 },
  brake: { n: ['Emergency braking', 'Acil fren'], d: ['Cross the line with at least 70 km/h and stop inside the box.', 'Çizgiyi en az 70 km/s ile geç ve kutunun içinde dur.'] },
  park: { n: ['Parallel parking', 'Paralel park'], d: ['Reverse into the gap between two cars and stop straight, without touching them.', 'İki aracın arasındaki boşluğa geri gir, değmeden düz dur.'], max: 75 },
};
export const newLicence = () => ({ pts: 100, ok: true, done: {}, sea: false });
export function cleanLicence(r) { const d = newLicence(); if (!r || typeof r !== 'object') return d; if (typeof r.pts === 'number' && isFinite(r.pts)) d.pts = Math.round(clamp(r.pts, 0, 100)); d.ok = r.ok !== false; d.sea = !!r.sea; for (const k of ['theory', 'slalom', 'brake', 'park']) if (r.done?.[k]) d.done[k] = true; return d; }

const at = (u, v) => [RW.x + u, RW.y, RW.z + v], V = 101;
export class Exam {
  constructor(g, a, m) { this.g = g; this.a = a; this.m = m; this.k = m.exam; }
  begin() {
    const g = this.g, C = g.cones, k = this.k; this.pen = 0; this.u = 0; this.a.lock = true; this.t = 2.6; const x0 = PAD[0] + 8; if (k === 'slalom') { this.gates = Array.from({ length: 9 }, (_, i) => ({ u: x0 + 20 + i * 14.5, s: i % 2 ? 1 : -1 })); C.put('exam', this.gates.map((q) => at(q.u, V))); g.teleport(...at(x0, V), -Math.PI / 2); this.next = 0; } else if (k === 'brake') { const e = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) e.push(at(214 + i * 3.6, V + s * 3)); for (let i = 1; i < 6; i++) e.push(at(214 + 28.8, V - 3 + i)); C.put('exam', e); g.teleport(...at(PAD[0] + 2, V), -Math.PI / 2); }
    else { const B = g.player.model.B, L2 = B.len * 1.42, u = 200; this.bay = { u, v: 116.8, l: L2, w: 2.5 }; const e = [[u - L2 / 2 - 0.2, 115.4], [u + L2 / 2 + 0.2, 115.4]].map((q) => at(...q)); C.put('exam', e); const y = RW.y, q = (du, kind, c, i) => ({ k: `ex${i}`, kind, c, p: [RW.x + u + du, y, RW.z + 116.8, -Math.PI / 2] }), gap = L2 / 2 + 2.45; g.sites.sets.set('exam', { mid: [RW.x + u, y, RW.z + V], r: 200, cars: [q(-gap, 'm340', '#c9ccce', 1), q(gap, 'passat', '#25416b', 2)], folk: [] }); g.teleport(...at(u - 12, 110.5), -Math.PI / 2); this.cond = g.player.ph.cond; }
  }
  get uv() { const p = this.g.player.pos; return [p.x - RW.x, p.z - RW.z]; }
  fail(why) { this.end2(false, why); }
  update(dt) {
    const g = this.g, a = this.a, ph = g.player.ph; if (a.lock) { this.t -= dt; const n = Math.ceil(this.t); if (n !== this.n && n > 0 && n < 4) { g.ui.count(String(n)); g.audio.ui('count'); } this.n = n; if (this.t <= 0) { a.lock = false; g.ui.count(L('GO', 'BAŞLA')); g.audio.ui('go'); } return; }
    a.time += dt; const [u, v] = this.uv, hit = g.cones.fallen('exam'); if (this.k === 'slalom') { if (hit) { this.pen += hit * 2; g.ui.pop(L('Cone, +2 s', 'Koni, +2 sn'), ''); g.audio.ui('no'); } const q = this.gates[this.next]; if (q && u > q.u) { const s = Math.sign(v - V); if (s !== q.s) { this.fail(L('Wrong side of a cone', 'Koninin yanlış tarafından geçtin')); return; } this.next++; g.audio.ui('tick'); if (this.next === this.gates.length) { const t = a.time + this.pen; this.end2(t <= EXAMS.slalom.max, t <= EXAMS.slalom.max ? '' : L('Too slow', 'Süre aşıldı'), t); return; } } g.ui.warn(q ? (q.s < 0 ? L('Pass on the left ←', 'Soldan geç ←') : L('Pass on the right →', 'Sağdan geç →')) : ''); if (a.time > 45 || Math.abs(v - V) > 17) this.fail(L('Out of the course', 'Parkur dışı')); }
    else if (this.k === 'brake') { const nose = u + g.player.model.B.len / 2; if (hit) { this.fail(L('You left the lane', 'Şeritten çıktın')); return; } if (!this.v0 && nose > 210) { this.v0 = ph.speed * 3.6; if (this.v0 < 70) { this.fail(L(`Only ${Math.round(this.v0)} km/h at the line`, `Çizgide yalnız ${Math.round(this.v0)} km/s`)); return; } g.audio.ui('go'); this.n0 = nose; } if (this.v0) { g.ui.warn(ph.speed > 1 ? L('BRAKE', 'FREN') : ''); if (nose > 242.6) { this.fail(L('You ran past the box', 'Kutunun dışına çıktın')); return; } if (ph.speed < 0.4) { this.end2(true, L(`${Math.round(this.v0)} km/h to a stop in ${(nose - this.n0).toFixed(1)} m`, `${Math.round(this.v0)} km/s hızdan ${(nose - this.n0).toFixed(1)} m içinde durdun`)); return; } } else g.ui.warn(L('Full throttle to the line', 'Çizgiye kadar tam gaz')); if (a.time > 30) this.fail(L('Too slow', 'Süre aşıldı')); }
    else { const b = this.bay, B = g.player.model.B, an = Math.abs(wrapAngle(ph.yaw + Math.PI / 2)), ang = Math.min(an, Math.PI - an), fit = Math.abs(u - b.u) < (b.l - B.len) / 2 + 0.15 && Math.abs(v - b.v) < (b.w - B.wid) / 2 + 0.35 && ang < 0.13; this.fit = fit; this.hold = fit && ph.speed < 0.3 ? (this.hold || 0) + dt : 0; if (this.cond - ph.cond > 0.002) { this.fail(L('You touched another car', 'Başka araca değdin')); return; } if (hit) { this.pen += hit * 5; g.ui.pop(L('Cone, +5 s', 'Koni, +5 sn'), ''); } g.ui.warn(fit ? L('Hold still', 'Kıpırdama') : ''); if (this.hold > 0.9) { const t = a.time + this.pen; this.end2(t <= EXAMS.park.max, t <= EXAMS.park.max ? '' : L('Too slow', 'Süre aşıldı'), t); } else if (a.time > 120) this.fail(L('Too slow', 'Süre aşıldı')); }
  }
  end2(ok, why = '', t = 0) { const g = this.g, li = g.save.data.licence, first = ok && !li.done[this.k]; let cash = 0; if (first) { li.done[this.k] = true; cash = 300; g.earn(cash, L('Exam passed', 'Sınav ödülü'), 'race', `exam:${this.k}`); g.career.xp(60); } g.missions.endEvent({ m: this.m, title: ok ? L('Passed', 'Geçtin') : L('Not passed', 'Kaldın'), good: ok, cash, note: [why, t ? fmtTime(t) : ''].filter(Boolean).join(' · '), again: true }); }
  end() { this.g.cones.clear('exam'); this.g.sites.sets.delete('exam'); }
  point() { return null; }
  hud() { const E = EXAMS[this.k]; return { title: L(...E.n), big: this.k === 'brake' ? this.g.ui.speedText(this.g.player.ph.speed * 3.6) : fmtTime(this.a.time + this.pen), sub: this.k === 'slalom' ? `${this.next}/9 · ${L('limit', 'sınır')} ${E.max} s` : this.k === 'park' ? `${this.fit ? L('In the gap', 'Boşlukta') : L('limit', 'sınır')} ${E.max} s` : L('At least 70 km/h', 'En az 70 km/s'), prog: this.k === 'slalom' ? this.next / 9 : this.k === 'park' ? clamp01(this.a.time / E.max) : undefined }; }
}
export const examJob = (k) => ({ event: Exam, exam: k, id: `exam_${k}`, type: 'park', color: '#2fae7a', name: EXAMS[k].n, x: RW.x, y: RW.y, z: RW.z });
// Racing licence: slalom, braking and a clean lap of the technical layout in time.
export const RACE_LAP = 44;
