// Brings the cars onto the player's device before they are asked for, one after another and only while nothing else is being fetched. What is there stays there.
// On a phone network only the player's own cars and the ones next in the showroom are fetched; at home, or on a computer, all of them.
import { HASH } from './carHash.js';
import { RIM_SRC } from './customization.js';
import { ALL_RIDES } from './config.js';
import { busy, fetchCar, stash, tidy } from './carAssets.js';

export class Ahead {
  constructor(g) { this.g = g; this.done = new Set(); this.q = []; this.on = false; this.t = 0; this.all = null; }
  get free() { const c = navigator.connection; if (c?.saveData) return false; if (c?.type) return c.type === 'wifi' || c.type === 'ethernet'; return !matchMedia('(pointer: coarse)').matches; }
  // Files of one vehicle, its own wheels and its steering wheel included.
  add(id, look, first = false) { const l = [id, `${id}-parts`]; if (look?.rim) { const s = RIM_SRC(look.rim, id); if (s !== id) l.push(`${s}-parts`); } for (const f of l) if (HASH[f] && !this.done.has(f) && !this.q.includes(f)) { if (first) this.q.unshift(f); else this.q.push(f); } this.go(); }
  // The neighbours of the car on show: the next one is also unpacked, so that it stands there at once.
  near(list, i) { for (const k of [2, -1, 1]) { const id = list[(i + k + list.length) % list.length]; if (id) this.add(id, null, true); } const nx = list[(i + 1) % list.length]; if (nx && !this.g.coarse) { clearTimeout(this.nt); this.nt = setTimeout(() => { if (!busy()) fetchCar(nx).p.then(() => this.g.trimCars(), () => {}); }, 900); } }
  start() { if (this.started) return; this.started = true; setTimeout(() => { tidy(); const d = this.g.save.data; for (const c of d.cars) this.add(c.id, c.look); if (this.free) for (const id of ALL_RIDES) this.add(id); }, 6000); }
  async go() {
    if (this.on) return; this.on = true; while (this.q.length) { while (busy() || document.hidden) await new Promise((f) => setTimeout(f, 400)); const f = this.q.shift(); if (this.done.has(f)) continue; this.done.add(f); if (!(await stash(`cars/${f}.json`))) { this.fail = (this.fail || 0) + 1; if (this.fail > 4) { this.q.length = 0; break; } } await new Promise((r) => setTimeout(r, 60)); } this.on = false;
  }
}
