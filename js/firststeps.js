// Small paid tasks for the first days in town. Each pays once. What has been done is read from the save itself, so nothing can be missed or paid twice.
import { L } from './config.js';
import { fmtMoney } from './util.js';

const own = (d) => d.cars.filter((c) => !c.rent && !c.loan);
// key, name, pay, how far along [now, goal]
export const STEPS = [
  ['km', ['Drive 2 km', '2 km yol yap'], 250, (d) => [d.stats.dist, 2000]],
  ['gas', ['Fill up at a petrol station', 'Bir benzinlikten yakıt al'], 200, (d) => [d.steps.fuel ? 1 : 0, 1]],
  ['found', ['Find 3 places in town', 'Şehirde 3 yer keşfet'], 350, (d) => [d.found.length, 3]],
  ['wash', ['Have your car washed', 'Arabanı yıkat'], 200, (d) => [d.stats.washes || 0, 1]],
  ['ins', ['Insure your car', 'Arabanı sigortalat'], 300, (d) => [own(d).some((c) => c.ins) ? 1 : 0, 1]],
  ['deliver', ['Finish a delivery', 'Bir teslimat yap'], 700, (d) => [Object.entries(d.missions).some(([k, m]) => k.startsWith('del_') && m.medal) || d.jobs.deliver ? 1 : 0, 1]],
  ['medal', ['Win a medal in any mission', 'Herhangi bir görevde madalya al'], 700, (d) => [Object.values(d.missions).some((m) => m.medal) ? 1 : 0, 1]],
  ['slide', ['Collect 1,500 drift points', '1.500 drift puanı topla'], 400, (d) => [d.stats.slide || 0, 1500]],
  ['tune', ['Fit an upgrade in the workshop', 'Atölyede bir geliştirme taktır'], 500, (d) => [own(d).some((c) => Object.values(c.up).some((v) => v > 0)) ? 1 : 0, 1]],
  ['second', ['Buy a second vehicle', 'İkinci aracını al'], 900, (d) => [own(d).length - 1, 1]],
];
export const cleanSteps = (r) => { const o = {}; if (r && typeof r === 'object') for (const k of ['fuel', ...STEPS.map((s) => s[0])]) if (r[k]) o[k] = 1; return o; };

export class FirstSteps {
  constructor(game) { this.g = game; this.t = 3; }
  get d() { return this.g.save.data; }
  get left() { return STEPS.filter((s) => !this.d.steps[s[0]]); }
  fuel() { this.d.steps.fuel = 1; }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 1.5; const g = this.g, d = this.d; if (!this.left.length || g.missions.active || g.admin?.on) return;
    const now = this.left.filter((s) => { const [a, b] = s[3](d); return a >= b; }); if (!now.length) return; let cash = 0; for (const [k, , pay] of now) { d.steps[k] = 1; g.earn(pay, L('First steps', 'İlk adımlar'), 'drive', `step:${k}`); cash += pay; }
    g.career.xp(60 * now.length); g.audio.ui('win'); const n = this.left[0]; g.ui.toast(now.length > 1 ? L(`${now.length} first steps done`, `${now.length} ilk adım tamam`) : L(...now[0][1]), `+${fmtMoney(cash)}. ${n ? L(`Next: ${n[1][0]} (${fmtMoney(n[2])})`, `Sıradaki: ${n[1][1]} (${fmtMoney(n[2])})`) : L('All first steps done.', 'Bütün ilk adımlar bitti.')}`, 6); g.persist();
  }
  // The list on the phone; it disappears when everything is done.
  html(li) {
    const d = this.d, l = this.left; if (!l.length) return ''; return `<h3>${L('First steps', 'İlk adımlar')} ${STEPS.length - l.length}/${STEPS.length}</h3><ul class="plain">${STEPS.map(([k, n, pay, f]) => { const ok = !!d.steps[k], [a, b] = f(d); return li(L(...n), ok ? L('Done', 'Tamam') : `${fmtMoney(pay)}${b > 1 ? ` · ${k === 'km' ? `${(Math.min(a, b) / 1000).toFixed(1)} / ${b / 1000} km` : `${Math.floor(Math.min(a, b)).toLocaleString('tr-TR')} / ${b.toLocaleString('tr-TR')}`}` : ''}`, ok ? '✓' : '', ok ? '' : 'ok'); }).join('')}</ul>`;
  }
}
