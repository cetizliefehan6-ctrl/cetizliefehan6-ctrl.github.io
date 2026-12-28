// The exhaust centre: every part between the engine and the open air can be chosen freely, heard at once on the bench, and seen on the car.
import { COST, EXHAUSTS, L, SMOKES } from './config.js';
import { exPrice } from './customization.js';
import { canQuad } from './exhaust.js';
import { SHAPE } from './carData.js';
import { ENGINES } from './sound/engines.js';
import { EX0, cleanEx, decibels, sameEx } from './sound/parts.js';
import { clamp01, fmtMoney } from './util.js';

const $ = (s, r = document) => r.querySelector(s);
/* name, what one hears */
const PART = {
  hd: { n: ['Manifold', 'Manifold'], o: [['Factory', 'Fabrika'], ['Equal length', 'Eşit boy'], ['Unequal length', 'Farklı boy']], d: [['As it left the factory', 'Fabrikadan çıktığı gibi'], ['Even pulses, a cleaner and higher note', 'Düzgün darbe, daha temiz ve tiz ses'], ['Uneven pulses, the rumble of a boxer', 'Düzensiz darbe, boxer motor gibi hırıltı']] },
  cat: { n: ['Catalyst', 'Katalizör'], o: [['Factory', 'Fabrika'], ['Sport cat', 'Spor katalizör'], ['Straight pipe', 'Düz boru']], d: [['Quiet and clean', 'Sessiz ve temiz'], ['200 cells: a little louder and rougher', '200 hücreli: biraz daha gür ve sert'], ['Raw and loud, a clear turbo whistle, more bangs', 'Ham ve gür, belirgin turbo ıslığı, daha çok patlama']] },
  mid: { n: ['Middle pipe', 'Orta boru'], o: [['Factory resonator', 'Fabrika ara susturucu'], ['No resonator', 'Ara susturucu iptal'], ['X-pipe', 'X-boru'], ['H-pipe', 'H-boru']], d: [['Takes the harshness out', 'Sesin sertliğini alır'], ['More of everything', 'Ses her tonda açılır'], ['Joins both sides: a higher, racier note', 'İki tarafı birleştirir: daha tiz, yarış gibi'], ['Joins only the deep notes: a fuller rumble', 'Yalnız pes sesleri birleştirir: daha dolgun']] },
  sil: { n: ['Silencer', 'Susturucu'], o: [['Factory', 'Fabrika'], ['Sport', 'Spor'], ['Straight through', 'Düz boru'], ['Valved (Varex)', 'Klapeli (Varex)']], d: [['Two chambers and wool', 'İki oda ve yün dolgu'], ['One packed straight pipe', 'Tek parça, dolgulu düz geçiş'], ['No silencer at all', 'Susturucu yok'], ['A valve: quiet when you want, open when you want', 'Klape: istediğinde sessiz, istediğinde açık']] },
  tip: { n: ['Tips', 'Egzoz ucu'], o: [['Factory', 'Fabrika'], ['Round', 'Yuvarlak'], ['Large round', 'Geniş yuvarlak'], ['Cannon', 'Top namlusu'], ['Square', 'Kare'], ['Slash cut', 'Verev kesim']] },
  pop: { n: ['Bangs', 'Patlama'], o: [['Factory', 'Fabrika'], ['None', 'Yok'], ['Bangs', 'Patlamalı'], ['Machine gun + flames', 'Makineli + alev']], d: [['As the engine likes', 'Motorun doğal hali'], ['Clean on the overrun', 'Gaz kesince temiz'], ['Hard bangs when you lift off', 'Gaz kesince sert patlar'], ['Bang after bang, with fire from the pipes', 'Arka arkaya patlar, borudan alev çıkar']] },
  bov: { n: ['Turbo release', 'Turbo sesi'], o: [['Factory', 'Fabrika'], ['Dump valve', 'Dump valf'], ['Flutter', 'Flutter'], ['Silent', 'Sessiz']], d: [['As it left the factory', 'Fabrikadan çıktığı gibi'], ['A loud “pshhh” with every change', 'Her viteste gür bir “pşşş”'], ['The “stu-tu-tu” of a racing turbo', 'Yarış turbosu gibi “stu-tu-tu”'], ['Nothing to hear', 'Duyulmaz']] },
};
const VALVE = [['Automatic', 'Otomatik'], ['Shut', 'Kapalı'], ['Open', 'Açık']];
const READY = [
  ['std', ['Factory', 'Fabrika'], {}], ['street', ['Street', 'Sokak'], { sil: 1, tip: 1 }], ['deep', ['Deep bass', 'Tok bas'], { hd: 2, sil: 1, dia: 2, tip: 2, tone: -0.8 }], ['sport', ['Sport', 'Spor'], { hd: 1, cat: 1, mid: 1, sil: 1, dia: 1, tip: 2, pop: 2 }],
  ['varex', ['Varex', 'Varex'], { cat: 1, sil: 3, tip: 2, valve: 0 }], ['scream', ['Scream', 'Çığlık'], { hd: 1, cat: 2, mid: 2, sil: 2, tip: 1, tone: 0.8 }], ['track', ['Track', 'Pist'], { hd: 1, cat: 2, mid: 1, sil: 2, dia: 2, tip: 3, pop: 2, bov: 1 }], ['mad', ['Machine gun', 'Makineli'], { hd: 1, cat: 2, mid: 1, sil: 2, dia: 3, tip: 3, pop: 3, bov: 2 }],
];
// What makes no sense on a car is left out: no X-pipe on a single pipe, no dump valve without a turbo.
function fits(E, k, i) { if (k === 'mid') return !E.bike && E.sil[2] > 1.2 && (i < 2 || !!E.two); if (k === 'tip') return !E.bike; if (k === 'bov') return !!E.tb; if (k === 'cat') return !E.bike || E.d * E.seq.length > 0.3; if (k === 'hd') return E.head !== 'exp' && (i === 0 || E.seq.length > 1 || i === 1); return true; }
const trim = (E, x) => { const o = cleanEx(x); for (const k in PART) if (o[k] && !fits(E, k, o[k])) o[k] = k === 'mid' && o.mid > 1 && fits(E, 'mid', 1) ? 1 : 0; if (o.sil !== 3) o.valve = 0; return o; };
const LOUD = (d) => (d < 84 ? ['Quiet', 'Sessiz'] : d < 91 ? ['Normal', 'Normal'] : d < 98 ? ['Loud', 'Gür'] : d < 105 ? ['Very loud', 'Çok gür'] : ['Track only', 'Pist sesi']);

export const ExhaustUI = {
  exhaustPage(car, l) {
    const E = ENGINES[car.id], x = cleanEx(l.ex), S = SHAPE[car.id], h = (t, c) => `<h3>${t}${c ? `<small>${fmtMoney(c)}</small>` : ''}</h3>`, o = (q) => Object.entries(q).map(([k, v]) => [k, L(...v)]);
    if (!E || E.elec) return `<p>${L('An electric drive has no exhaust.', 'Elektrikli aracın egzozu yoktur.')}</p>`;
    const d = decibels(E, x), mm = Math.round(E.pipe * [1, 1.12, 1.24, 1.38][x.dia]), row = (k) => { const q = PART[k], list = q.o.map((n, i) => [i, n]).filter(([i]) => fits(E, k, i)); if (list.length < 2) return ''; const c = exPrice({ [k]: 0 }, { [k]: x[k] || list.at(-1)[0] }); return `${h(L(...q.n), x[k] ? c : 0)}<div class="seg wrap">${list.map(([i, n]) => `<button data-a="exh:${k}=${i}" class="${i === x[k] ? 'on' : ''}">${L(...n)}</button>`).join('')}</div>${q.d ? `<p class="exd">${L(...q.d[x[k]])}</p>` : ''}`; };
    const slide = (k, a, b, v, t) => `<div class="rng exr"><span>${t[0]}</span><input type="range" min="${a}" max="${b}" step="0.05" value="${v}" data-i="exh:${k}" aria-label="${t[2]}"><span>${t[1]}</span></div>`;
    return `<div class="exh"><div class="exm"><b id="exdb">≈ ${Math.round(d)} dB</b><span id="exlo">${L(...LOUD(d))}</span><i><u id="exba" style="width:${clamp01((d - 72) / 42) * 100}%"></u></i></div><div class="row2"><button class="cta" data-a="exlisten">${this.g.show.ph ? L('Stop', 'Durdur') : L('Listen', 'Dinle')}</button><button data-a="exrev">${L('Rev it', 'Gaza bas')}</button></div></div>
      ${h(L('Ready-made sets', 'Hazır setler'))}<div class="seg wrap">${READY.map(([k, n, s]) => `<button data-a="exset:${k}" class="${sameEx(x, trim(E, s)) ? 'on' : ''}">${L(...n)}</button>`).join('')}</div>
      ${row('hd')}${row('cat')}${row('mid')}${row('sil')}${x.sil === 3 ? `<p class="exd">${L('Valve', 'Klape')}</p><div class="seg wrap">${VALVE.map((n, i) => `<button data-a="exh:valve=${i}" class="${x.valve === i ? 'on' : ''}">${L(...n)}</button>`).join('')}</div>` : ''}
      ${h(L('Pipe size', 'Boru çapı'), x.dia ? exPrice({}, { dia: x.dia }) : 0)}<div class="seg wrap">${[1, 1.12, 1.24, 1.38].map((k, i) => `<button data-a="exh:dia=${i}" class="${x.dia === i ? 'on' : ''}">${Math.round(E.pipe * k)} mm${i ? '' : ` · ${L('factory', 'fabrika')}`}</button>`).join('')}</div>
      ${h(L('Tone', 'Ses rengi'))}${slide('tone', -1, 1, x.tone, [L('Deep', 'Tok'), L('Bright', 'Tiz'), L('Tone', 'Ses rengi')])}${h(L('dB killer', 'dB killer'), x.dbk ? exPrice({}, { dbk: 1 }) : 0)}${slide('dbk', 0, 1, x.dbk, [L('Out', 'Takılı değil'), L('Quietest', 'En sessiz'), 'dB killer'])}
      ${row('tip')}${S.codes?.includes(13) ? `${h(L('Tip finish', 'Uç rengi'), COST.exhaust)}${this.op('exhaust', o(EXHAUSTS).filter(([k]) => k !== 'quad' || canQuad(car.id)), l.exhaust)}` : ''}${row('pop')}${row('bov')}${S.bike ? '' : `${h(L('Black exhaust smoke', 'Kara duman'), COST.smoke)}${this.op('smoke', SMOKES.map((q, i) => [i, L(...q)]), l.smoke)}`}
      <p class="exd">${L(`Collector pipe ${mm} mm. The level is worked out from the parts: half a metre from the tip at three quarters of the revs.`, `Ana boru ${mm} mm. Ses düzeyi parçalardan hesaplanır: uca yarım metre uzaklıkta, devrin dörtte üçünde.`)}</p>`;
  },
  // Puts a new choice into the draft, on the car and, while the engine runs on the bench, into the ears.
  exhaustSet(x, keep = false) { const g = this.g, id = g.garage.car?.id || g.rec.id, E = ENGINES[id]; this.draft = { ...this.draft, ex: trim(E, x) }; g.garage.apply(this.draft); if (g.show.ph) { clearTimeout(this.exT); this.exT = setTimeout(() => g.show.ph && g.audio.setCar(id, this.draft.ex), keep ? 180 : 0); } if (!keep) { this.gbodyKeep(); return; } const d = decibels(E, this.draft.ex); $('#exdb').textContent = `≈ ${Math.round(d)} dB`; $('#exlo').textContent = L(...LOUD(d)); $('#exba').style.width = `${clamp01((d - 72) / 42) * 100}%`; this.gfoot(); },
  exhaustAct(a, v) {
    const g = this.g, x = cleanEx(this.draft?.ex);
    if (a === 'exh') { const [k, o] = v.split('='); x[k] = +o; g.audio.ui('wrench'); this.exhaustSet(x); return true; }
    if (a === 'exset') { const s = READY.find((q) => q[0] === v); g.audio.ui('wrench'); this.exhaustSet({ ...EX0(), ...s[2] }); return true; }
    if (a === 'exlisten') { if (g.show.ph) g.show.stop(); else g.show.listen(this.draft.ex); this.gbodyKeep(); return true; }
    if (a === 'exrev') { if (!g.show.ph) g.show.listen(this.draft.ex, true); else g.show.rev(); this.gbodyKeep(); return true; } return false;
  },
  exhaustSlide(k, v) { this.exhaustSet({ ...cleanEx(this.draft?.ex), [k]: +v }, true); },
};
