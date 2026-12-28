// Recorded sounds around the engine: tyres, road, weather, doors, horns, crashes. While they load, and if they cannot be loaded, audio.js makes do with its calculated ones.
import { WORLD, RATE } from './takes.js';
import { tape, drop } from './voice.js';
import { clamp, clamp01, smoothstep } from '../util.js';

export class World {
  constructor(ctx, then) { this.c = ctx; this.b = {}; this.on = false; this.last = {}; this.load().then(() => { this.on = true; then(); }).catch((e) => console.warn('world sounds', e?.message)); }
  async load() {
    const x = await tape('world'); let n = 0; for (const [k, [at, len]] of Object.entries(WORLD)) { const b = this.c.createBuffer(1, len, RATE); b.copyToChannel(x.subarray(at, at + len), 0); this.b[k] = b; if (++n % 12 === 0) await new Promise((f) => setTimeout(f, 0)); } drop('world');
  }
  source(k, loop = false) { const s = this.c.createBufferSource(); s.buffer = this.b[k]; s.loop = loop; return s; }
  // One of several takes of the same thing, never the same twice in a row.
  pick(k, n) { let i = Math.floor(Math.random() * n); if (i === this.last[k]) i = (i + 1) % n; this.last[k] = i; return k + i; }
  play(k, { g = 1, rate = 1, to, pan = 0, when = 0, f = 0, type = 'lowpass', q = 0.6, d = 0 } = {}) {
    const c = this.c, t = c.currentTime + when, s = this.source(k), v = c.createGain(); s.playbackRate.value = rate; v.gain.value = g; let o = s; if (f) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; o.connect(b); o = b; } o.connect(v); o = v; if (pan) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); o.connect(p); o = p; } o.connect(to); s.start(t);
    if (d) { v.gain.setValueAtTime(g, t); v.gain.setTargetAtTime(0, t + d, 0.05); s.stop(t + d + 0.4); } return s;
  }
  // Takes the place of a calculated noise in the mixer: same filter, same volume knob, but a recording at its input.
  swap(o, k, type, f, q = 0.4) { const s = this.source(k, true); o.f.type = type; o.f.frequency.cancelScheduledValues(0); o.f.frequency.value = f; o.f.Q.value = q; s.connect(o.f); try { o.s.stop(); } catch { /* had not started */ } o.s = s; o.real = true; s.start(0, Math.random() * this.b[k].duration); }
}

// Tyres, road and wind from recordings. The faster they slide, the higher they sing.
export function tyres(n, s, ph, set) {
  const v = ph.speed, k = s.skid, wet = s.wet, gr = ph.air ? 0 : 1, off = s.dust, spin = clamp01(s.spin || 0), slide = clamp01(k - spin * 0.5);
  set(n.skidA.g, smoothstep(0.04, 0.7, slide) * 1.25 * (1 - wet * 0.8) * (1 - off * 0.85)); set(n.skidA.s.playbackRate, 0.8 + v * 0.0045 + k * 0.12, 0.08);
  set(n.skidB.g, (smoothstep(0.45, 1, k) * 0.8 + spin * 0.5) * (1 - wet * 0.85) * (1 - off * 0.9)); set(n.skidB.s.playbackRate, 0.84 + v * 0.004 + k * 0.1, 0.07);
  set(n.roll.g, gr * clamp01(v / 42) ** 1.15 * 1.25 * (1 - off * 0.4) * (s.cockpit ? 1 : 0.6)); set(n.roll.s.playbackRate, 0.72 + v * 0.0075, 0.1); set(n.roll.f.frequency, 260 + v * (s.cockpit ? 16 : 34), 0.1);
  set(n.gravel.g, gr * off * clamp01(v / 14) * 1.3); set(n.gravel.s.playbackRate, 0.72 + v * 0.018, 0.08);
  set(n.wind.g, (ph.two ? clamp01(v / 62) ** 1.5 * (s.cockpit ? 1.9 : 1.1) : clamp01(v / 78) ** 1.7 * 1.2 * (s.cockpit ? 0.8 : 1)) + s.wind * 0.03 * (ph.two ? 2 : 1)); set(n.wind.s.playbackRate, 0.8 + v * 0.006, 0.12); set(n.wind.f.frequency, 260 + v * 5, 0.12);
}
