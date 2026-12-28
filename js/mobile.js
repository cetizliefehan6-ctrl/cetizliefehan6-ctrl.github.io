// What only a phone needs: steering by tilting it, a pedal that stays down, a screen that stays on, the whole screen across, and an even frame rate.
import { L } from './config.js';
import { clamp, damp } from './util.js';

export class Mobile {
  constructor(g) {
    this.g = g; this.a = 0; this.got = 0; this.on = false; this.gas = 0; this.cap = 0; this.n = 0; this.free = 0; this.lock = null; this.asked = false;
    // Which way is down, as the phone feels it, seen on the screen however it is turned.
    this.feel = (e) => { const q = e.accelerationIncludingGravity; if (!q || (q.x === null && q.y === null)) return; const r = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180, k = /iphone|ipad|mac os/i.test(navigator.userAgent) ? -1 : 1, x = q.x * k, y = q.y * k, X = x * Math.cos(r) + y * Math.sin(r), Y = y * Math.cos(r) - x * Math.sin(r); if (Math.hypot(X, Y) < 2.2) return; /* flat on the table */ this.got = performance.now(); this.raw = Math.atan2(X, Math.max(0.6, Math.abs(Y))); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.g.state === 'driving') this.awake(); });
  }
  // iPhones ask the owner first, and only right after a touch.
  async tilt(on) {
    if (!on) { this.on = false; removeEventListener('devicemotion', this.feel); return true; } const D = window.DeviceMotionEvent; if (!D) return false; try { if (D.requestPermission && (await D.requestPermission()) !== 'granted') return false; } catch { return false; } if (!this.on) addEventListener('devicemotion', this.feel); this.on = true; return true;
  }
  // Called when the setting is changed, and on the first touch of a visit that starts with it.
  async setting() { const g = this.g, w = g.settings.touch === 'tilt'; if (w === this.on) return; const ok = await this.tilt(w); if (w) setTimeout(() => { if (!ok || !this.got) { g.settings.touch = 'wheel'; this.tilt(false); g.ui.buildTouch(); g.save.save(); g.ui.toast(L('Tilt steering is not available', 'Eğerek direksiyon kullanılamıyor'), L('This phone or this page does not pass the movement on', 'Bu telefon ya da bu sayfa hareketi bildirmiyor')); g.ui.refresh?.(); } }, 900); }
  // One step of the touch state: called by the input before it reads it.
  update(dt) {
    const g = this.g, t = g.input.touch, s = g.settings; if (this.on && g.state === 'driving' && !g.onFoot && performance.now() - this.got < 600) { this.a = damp(this.a, this.raw || 0, 14, dt); const v = Math.sign(this.a) * Math.max(0, Math.abs(this.a) - 0.035); t.active = true; t.analog = true; t.steer = clamp(v / 0.52, -1, 1); if (g.input.used !== 'pad') g.input.used = 'touch'; }
    if (!s.gasLock || g.onFoot || g.state !== 'driving') { if (this.gas) { this.gas = 0; t.throttle = 0; g.ui.gasOn?.(false); } return; } if (t.brake || t.hand) { if (this.gas) g.ui.gasOn?.(false); this.gas = 0; if (!this.held) t.throttle = 0; } else if (this.gas) t.throttle = 1;
  }
  // With the lock a touch on the gas keeps it down until the next touch, or until the brake.
  pedal(on) { this.held = !!on; if (!this.g.settings.gasLock || !on) return false; this.gas = this.gas ? 0 : 1; if (!this.gas) this.g.input.touch.throttle = 0; this.g.ui.gasOn?.(!!this.gas); return true; }

  /* ---------- the screen ---------- */
  async awake() { if (!this.g.coarse || this.lock) return; try { this.lock = await navigator.wakeLock?.request('screen'); this.lock?.addEventListener('release', () => { this.lock = null; }); } catch { /* not allowed here */ } }
  // The first start of a visit goes to the whole screen, lying across. A page that sits inside another one may not be allowed to; then nothing happens.
  async wide() { const d = document; if (!this.g.coarse || this.asked || !this.g.settings.autoFull) return; this.asked = true; try { if (!d.fullscreenElement && d.documentElement.requestFullscreen) await d.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* stays as it is */ } if (innerHeight > innerWidth * 1.2) setTimeout(() => { if (innerHeight > innerWidth * 1.2 && this.g.state === 'driving') this.g.ui.toast(L('Turn the phone sideways', 'Telefonu yan çevir'), L('You see more of the road that way', 'Yolu daha geniş görürsün')); }, 2500); }
  start() { if (!this.g.coarse) return; this.awake(); this.wide(); this.setting(); }

  /* ---------- an even frame rate ---------- */
  // Thirty even pictures a second look calmer than a number that jumps between 32 and 55, and the phone stays cooler, so that it does not have to slow down after ten minutes.
  // `held` says that drawing fewer pixels did not help or is used up already. Answers true while the cap is on.
  pace(f, held) {
    const w = this.g.settings.fps; if (w === '60') { this.cap = 0; return false; } if (w === '30') { this.cap = 30; return true; } if (!this.g.coarse) { this.cap = 0; return false; }
    if (this.cap) { if (++this.free > 240) { this.free = 0; this.cap = 0; this.n = 0; return false; } return true; } this.n = held && f > 1 / 50 && f < 1 / 26 ? this.n + 1 : Math.max(0, this.n - 1); if (this.n >= 7) { this.cap = 30; this.free = 0; return true; } return false;
  }
  // Leaves out the pictures between. The margin lets screens with 60, 90 or 120 pictures all come out even.
  skip(t) { if (!this.cap || this.g.state !== 'driving') { this.t0 = t; return false; } if (t - (this.t0 || 0) < 1000 / this.cap - 5) return true; this.t0 = t; return false; }
}
