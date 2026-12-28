// The sound of the car the player drives: asks for the loops of its engine and exhaust, keeps them in step with each other and mixes them by speed, load and where one listens from.
import { ENGINES } from './engines.js';
import { cleanEx, soundKey } from './parts.js';
import { build } from './synth.js';
import { dressUp } from './real.js';
import { TAKE, RATE, PACK } from './takes.js';
import { motorLoop } from './motor.js';
import { VEHICLES } from '../config.js';
import { clamp, clamp01, damp, smoothstep } from '../util.js';

let helper, no = 0; const jobs = new Map(), pause = () => new Promise((f) => setTimeout(f, 0));
function worker() {
  return (helper ??= new Promise((ok) => {
    try { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), t = setTimeout(() => ok(null), 6000); w.onerror = () => { clearTimeout(t); ok(null); for (const [id, j] of jobs) { jobs.delete(id); j.no(new Error('worker')); } helper = Promise.resolve(null); }; w.onmessage = ({ data: m }) => { if (m.up) { clearTimeout(t); ok(w); return; } const j = jobs.get(m.id); if (!j) return; jobs.delete(m.id); if (m.v) j.ok(m.v); else j.no(new Error(m.err)); }; } catch { ok(null); }
  }));
}
// A recording from sound/ as plain numbers, always at the same rate, so that every loop starts where the table says.
const tapes = new Map(), packs = new Map();
function pack(f) { let q = packs.get(f); if (!q) { q = fetch(new URL(`../../sound/${f}.mp3`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(`${f} ${r.status}`); return r.arrayBuffer(); }); packs.set(f, q); q.catch(() => packs.delete(f)); while (packs.size > 4) packs.delete(packs.keys().next().value); } return q; }
export function tape(name) {
  let q = tapes.get(name); if (q) { tapes.delete(name); tapes.set(name, q); return q; }
  q = (async () => {
    const [file, at, len] = PACK[name], d = (await pack(file)).slice(at, at + len), O = window.OfflineAudioContext || window.webkitOfflineAudioContext; let c; try { c = new O(1, 1, RATE); } catch { c = new O(1, 1, 44100); }
    const b = await new Promise((ok, no) => { const p = c.decodeAudioData(d, ok, no); p?.catch?.(no); }), x = b.getChannelData(0); if (b.sampleRate === RATE) return x; const k = b.sampleRate / RATE, y = new Float32Array(Math.floor(x.length / k)); for (let i = 0; i < y.length; i++) { const t = i * k, j = Math.floor(t), u = t - j, p = x[j - 1] || 0, q0 = x[j], r = x[j + 1] || 0, s = x[j + 2] || 0; y[i] = q0 + 0.5 * u * (r - p + u * (2 * p - 5 * q0 + 4 * r - s + u * (3 * (q0 - r) + s - p))); } return y;
  })(); tapes.set(name, q); q.catch(() => tapes.delete(name)); for (const k of tapes.keys()) { if (tapes.size <= 4) break; if (k !== 'shots' && k !== name) tapes.delete(k); } return q;
}
export const drop = (name) => { tapes.delete(name); packs.delete(PACK[name][0]); };
// Loops as plain numbers: from the helper, or here in small pieces with frames in between. Engines with a recording use it; only when it cannot be loaded are they calculated.
export async function loops(key, ex, o) {
  if (TAKE[key]) try { const [raw, bangs] = await Promise.all([tape(TAKE[key]), o.only ? null : tape('shots')]); return await run(key, ex, { idle: o.idle, red: o.red, only: o.only, raw, bangs }); } catch (e) { console.warn('recording', key, e?.message); }
  return run(key, ex, o);
}
async function run(key, ex, o) {
  const w = await worker(); if (w) try { return await new Promise((ok, bad) => { const id = ++no; jobs.set(id, { ok, no: bad }); w.postMessage({ id, key, ex, o }); }); } catch (e) { console.warn('engine sound', e.message); }
  const g = o.raw ? dressUp(key, ex, o) : build(ENGINES[key], ex, o); let r, t = performance.now(); while (!(r = g.next()).done) if (performance.now() - t > 6) { await pause(); t = performance.now(); } return r.value;
}
const buffer = (c, a, sr) => { const b = c.createBuffer(1, a.length, sr); b.copyToChannel ? b.copyToChannel(a, 0) : b.getChannelData(0).set(a); return b; };
const LITE = matchMedia?.('(pointer: coarse)').matches && (navigator.deviceMemory || 4) < 4;

export class EngineVoice {
  constructor(ctx, out) { this.c = ctx; this.out = out; this.cache = new Map(); this.now = null; this.x = cleanEx(null); this.shut = 0; this.cutT = 0; this.wob = 0; this.wait = null; }
  get E() { return ENGINES[this.id] || ENGINES.petrol; }
  // Chooses the car and its exhaust. The old sound stays until the new one is ready.
  async set(id, ex) {
    const x = cleanEx(ex), key = id + '|' + soundKey(x); this.id = id; this.x = x; if (this.key === key && this.now) return; this.key = key; let q = this.cache.get(key);
    if (!q) { const v = VEHICLES[id], E = ENGINES[id]; q = E.elec ? Promise.resolve(this.motor(v)) : loops(id, x, { idle: v.idle, red: v.red, ...(LITE ? { N: 32768, sr: 24000 } : {}) }).then((d) => this.dress(d)); this.cache.set(key, q); q.catch(() => this.cache.delete(key)); }
    let s; try { s = await q; } catch (e) { console.warn('engine sound', e?.message); return; } this.cache.delete(key); this.cache.set(key, q); while (this.cache.size > 3) this.cache.delete(this.cache.keys().next().value); if (this.key === key) this.play(s);
  }
  dress(d) { const c = this.c, B = (a) => buffer(c, a, d.sr); return { db: d.db, real: !!d.real, pops: d.pops.map(B), layers: d.layers.map((l) => ({ r: l.r, ro: l.ro || l.r, ra: l.ra, gx: l.gx, gf: l.gf, on: B(l.on), off: B(l.off), air: l.air && B(l.air), mech: l.mech && B(l.mech) })) }; }
  motor(v) { return { db: 0, pops: [], elec: true, layers: [0.13, 0.26, 0.45, 0.68, 0.93].map((k) => { const r = Math.max(400, k * v.red); return { r, ra: r, gx: 0.45 + 0.55 * k, gf: 0.62, on: buffer(this.c, motorLoop(r, true), 24000), off: buffer(this.c, motorLoop(r, false), 24000) }; }) }; }
  // Starts every loop at the same instant at the same point of the working cycle. As all of them are then always sped up by the same share, their pulses stay on top of each other
  // and one loop fades into the next without beating.
  play(s) {
    const c = this.c, t = c.currentTime, old = this.now; if (old) { old.g.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => { for (const l of old.l) for (const k of l.src) k.stop(); old.g.disconnect(); }, 500); }
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, F = (type, f, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.connect(to); return b; };
    const g = G(0, this.out), exT = F('lowpass', 14000, g), exV = F('lowpass', 14000, exT), exG = G(1, exV), bayT = F('lowpass', 9000, g), bay = G(1, bayT), at = t + 0.06, r0 = this.r || s.layers[0].r; exV.Q.value = 0.4; g.gain.setTargetAtTime(1, t + 0.05, 0.06);
    const l = s.layers.map((L) => { const o = { r: L.r, ro: L.ro || L.r, ra: L.ra, gx: L.gx, gf: L.gf, src: [], g: {} }; for (const k of ['on', 'off', 'air', 'mech']) if (L[k]) { const b = c.createBufferSource(); b.buffer = L[k]; b.loop = true; b.playbackRate.value = r0 / (k === 'on' ? L.r : k === 'off' ? o.ro : L.ra); const v = G(0, k === 'on' || k === 'off' ? exG : bay); b.connect(v); b.start(at); o.src.push(b); o.g[k] = v.gain; } return o; }); this.now = { s, g, exT, exV, exG, bayT, bay, l };
  }
  // A shot from the exhaust. The later the tail, the less of a rattle.
  shot(k = 1, when = 0) { const n = this.now; if (!n?.s.pops.length) return; const c = this.c, b = c.createBufferSource(), g = c.createGain(); b.buffer = n.s.pops[Math.floor(Math.random() * n.s.pops.length)]; b.playbackRate.value = 0.88 + Math.random() * 0.3; g.gain.value = k * (0.7 + Math.random() * 0.5); b.connect(g); g.connect(n.exG); b.start(c.currentTime + when); }
  cut(s) { this.cutT = s; }
  /* q: { r rpm, red, idle, on load 0..1, run 0/1, vol, cockpit, side -1 behind .. 1 in front, loud driving mode, valve } */
  update(dt, q) {
    const n = this.now; if (!n) return; const t = this.c.currentTime, S = (p, v, k) => p.setTargetAtTime(v, t, k), E = this.E, x = this.x, r = Math.max(180, q.r); this.r = r; this.cutT -= dt;
    const u = clamp01((r - q.idle) / (q.red - q.idle)), on = this.cutT > 0 ? 0 : q.on, L = n.l, lr = Math.log(r); this.wob = damp(this.wob, (Math.random() - 0.5) * (n.s.real ? 0.02 : 0.05) * (1 - smoothstep(0, 0.12, u)) * (0.4 + (E.ro || 0)), 6, dt); const rr = r * (1 + this.wob);
    // The valve of a sports silencer: shut when cruising, open on the throttle, or as the driver likes.
    const want = x.sil === 3 ? (x.valve === 1 ? 0 : x.valve === 2 ? 1 : clamp01(smoothstep(0.25, 0.7, q.on) + smoothstep(0.4, 0.6, u) + (q.sport ? 1 : 0))) : 1; this.shut = damp(this.shut, want, 5, dt); S(n.exV.frequency, 520 * 27 ** this.shut, 0.05);
    const E0 = (E.lev || 0.8) * q.vol * q.run, gx = E0 * 0.95 * 10 ** ((clamp(n.s.db, -14, 32) * 0.21) / 20) * (0.55 + 0.45 * this.shut) * (0.5 + 0.5 * u ** 0.7) * (q.cockpit ? (E.bike ? 0.8 : 0.62) : 0.86 - 0.24 * q.side) * (n.s.elec ? smoothstep(60, 900, r) * 0.7 : 1), gb = E0 * (q.cockpit ? 0.95 : 0.62 + 0.3 * q.side);
    S(n.exG.gain, gx, 0.03); S(n.exT.frequency, q.cockpit && !E.bike ? (n.s.real ? 2100 : 1500) : 14000, 0.08); S(n.bay.gain, gb, 0.05); S(n.bayT.frequency, q.cockpit && !E.bike ? 3800 : 9000, 0.08);
    for (let i = 0; i < L.length; i++) {
      const l = L[i], a = Math.log(l.r), lo = i ? Math.log(L[i - 1].r) : -1e9, hi = i < L.length - 1 ? Math.log(L[i + 1].r) : 1e9; let w = lr < a ? (i ? clamp01((lr - lo) / (a - lo)) : 1) : i < L.length - 1 ? clamp01((hi - lr) / (hi - a)) : 1; w = w * w * (3 - 2 * w);
      for (const [j, k] of Object.keys(l.g).entries()) S(l.src[j].playbackRate, rr / (k === 'on' ? l.r : k === 'off' ? l.ro : l.ra), 0.018);
      S(l.g.on, w * l.gx * on ** 0.75, 0.018); S(l.g.off, w * l.gx * l.gf * (1 - on) ** 0.8, 0.018); if (l.g.air) { S(l.g.air, w * E.ai * on * (0.16 + 0.95 * u), 0.03); S(l.g.mech, w * E.mk * (0.2 + 0.2 * u), 0.05); }
    }
  }
}
