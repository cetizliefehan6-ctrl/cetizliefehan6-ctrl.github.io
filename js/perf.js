// The performance panel: what the game measures about itself. It is off until the player asks for it, and costs nothing while it is off.
import { L } from './config.js';

export class Perf {
  constructor(g) { this.g = g; this.ring = new Float32Array(3600); this.n = 0; this.i = 0; this.t = 0; this.acc = 0; this.k = 0; this.worst = 0; this.el = null; }
  get on() { return !!this.g.settings?.perf; }
  // `raw` is the time since the last picture, `work` what the page itself spent on this one.
  add(raw, work) { this.ring[this.i] = raw; this.i = (this.i + 1) % this.ring.length; if (this.n < this.ring.length) this.n++; this.acc += raw; this.k++; this.worst = Math.max(this.worst, raw); this.work = (this.work ?? work) * 0.9 + work * 0.1; if (this.on) { this.t -= raw; if (this.t <= 0) { this.t = 0.5; this.paint(); this.acc = 0; this.k = 0; this.worst = 0; } } else if (this.el) { this.el.remove(); this.el = null; } }
  reset() { this.n = this.i = 0; }
  numbers() { let s = 0; for (let i = 0; i < this.n; i++) s += this.ring[i]; const g = this.g, r = g.renderer.info, m = performance.memory, l = [...this.ring.subarray(0, this.n)].sort((a, b) => b - a), low = l[Math.floor(this.n * 0.01)] || 0; return { fps: this.acc ? this.k / this.acc : 0, avg: s ? this.n / s : 0, low: low ? 1 / low : 0, ms: this.k ? (this.acc / this.k) * 1000 : 0, worst: this.worst * 1000, work: this.work || 0, calls: r.render.calls, tris: r.render.triangles, cars: g.traffic.cars.length, peds: g.peds.a.length, heap: m ? m.usedJSHeapSize / 1048576 : 0, tex: r.memory.textures, geo: r.memory.geometries, w: g.pipe.W, h: g.pipe.H }; }
  paint() {
    if (!this.el) { this.el = document.createElement('dl'); this.el.id = 'perf'; this.el.setAttribute('aria-hidden', 'true'); document.body.append(this.el); }
    const v = this.numbers(), f = (n) => Math.round(n).toLocaleString('en-US'), rows = [['FPS', f(v.fps)], [L('Average', 'Ortalama'), `${f(v.avg)} <i>${L('lowest 1%', 'en düşük %1')} ${f(v.low)}</i>`], [L('Frame', 'Kare'), `${v.ms.toFixed(1)} ms <i>${L('longest', 'en uzun')} ${f(v.worst)}</i>`], [L('Game work', 'Oyunun işi'), `${v.work.toFixed(1)} ms`], ['Draw calls', f(v.calls)], [L('Triangles', 'Üçgen'), f(v.tris)], [L('Cars', 'Araç'), f(v.cars)], [L('People', 'Yaya'), f(v.peds)], [L('Memory', 'Bellek'), v.heap ? `${f(v.heap)} MB` : L('not given by this browser', 'tarayıcı bildirmiyor')], [L('Picture', 'Görüntü'), `${v.w} × ${v.h}`]];
    this.el.className = v.fps > 50 ? 'good' : v.fps > 28 ? 'fair' : 'poor'; this.el.innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  }
}
