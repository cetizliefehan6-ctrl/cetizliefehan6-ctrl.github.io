// Playing together: every town and every road is a server of its own, and the Grand Market is one server shared by all of them.
// A server here is a channel with eight places; when it is full the next one opens. The players see each other's vehicles, names and short ready-made sentences.
// Nothing of value passes through these channels: money and cars only ever change hands through the market's own server functions.
import { MAP } from '../tr/active.js';
import { BY } from '../tr/atlas.js';
import { L, START, VEHICLES } from '../config.js';
import { clamp, damp, wrapAngle } from '../util.js';
import { Line } from './line.js';
import { Cast } from './cast.js';
import { Hall } from './pazar.js';

export const SEATS = 8, SAY = [['Hi!', 'Selam!'], ['Shall we race?', 'Yarışalım mı?'], ['Follow me', 'Beni takip et'], ['Nice car!', 'Araban çok güzel!'], ['Wait for me', 'Beni bekle'], ['See you at the Grand Market', 'Büyük Pazar’da buluşalım'], ['Thank you', 'Teşekkürler'], ['See you!', 'Görüşürüz!']];
const BUDGET = 60, TOP = 3, NEAR = 380, GONE = 26, KEY = /^[a-z0-9]{8}$/, PLACE = /^(pazar|[a-z0-9_.-]{1,48})$/, B = { brake: 1, left: 2, right: 4, foot: 8, away: 16 };
const num = (v) => typeof v === 'number' && Number.isFinite(v), slug = (id) => String(id).toLowerCase().replace(/[^a-z0-9_.-]/g, '-').slice(0, 48);
// Where somebody is `t` seconds after his last word, if he keeps turning and rolling as he did.
export const ahead = (p, t, o) => { const h = p.yaw + p.w * t, k = Math.abs(p.w) < 0.02, s = k ? t * Math.sin(p.yaw) : (Math.cos(p.yaw) - Math.cos(h)) / p.w, c = k ? t * Math.cos(p.yaw) : (Math.sin(h) - Math.sin(p.yaw)) / p.w; o.x = p.x - s * p.v; o.z = p.z - c * p.v; o.y = p.y + Math.sin(p.pitch) * p.v * t; o.yaw = h; return o; };
export const pack = (q) => [q.x * 20, q.y * 20, q.z * 20, wrapAngle(q.yaw) * 500, q.v * 10, q.w * 200, q.pitch * 200, q.roll * 200, q.f].map(Math.round);
// A packet from another device, or null when it is not one.
export function unpack(d) { if (!Array.isArray(d) || d.length !== 9 || !d.every(num)) return null; const q = { x: d[0] / 20, y: d[1] / 20, z: d[2] / 20, yaw: d[3] / 500, v: d[4] / 10, w: d[5] / 200, pitch: d[6] / 200, roll: d[7] / 200, f: d[8] & 31 }; return Math.abs(q.x) > 30000 || Math.abs(q.z) > 30000 || Math.abs(q.y) > 6000 || Math.abs(q.yaw) > 7 || Math.abs(q.v) > 140 || Math.abs(q.w) > 6 || Math.abs(q.pitch) > 1.6 || Math.abs(q.roll) > 3.2 ? null : q; }
// What a player says about himself in the lobby.
function card(m) { if (!m || typeof m !== 'object') return null; const n = String(m.n || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 20), c = String(m.c || ''), r = m.r | 0; if (!n || !PLACE.test(c) || r < 1 || r > 99) return null; return { n, c, r, v: Object.hasOwn(VEHICLES, m.v) ? m.v : START.car, p: /^#[0-9a-f]{6}$/i.test(m.p) ? m.p : '#8a9199', t: num(m.t) ? m.t : 0 }; }

export class Live {
  // `opt` is only used by tests: an open test channel instead of the players' own ones.
  constructor(g, opt = {}) { this.g = g; this.pre = opt.pre || 'sd:'; this.priv = opt.priv ?? true; this.key = Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join(''); this.cards = new Map(); this.others = new Map(); this.place = ''; this.no = 0; this.t = 0; this.cars = []; this.back = null; this.said = -1e9; this.cast = new Cast(this); this.hall = new Hall(this); this.sentAt = 0; document.addEventListener('visibilitychange', () => this.sleep(document.hidden)); }
  // Accounts exist on the game's own site only; the page on Claude has no players to meet.
  get can() { const N = this.g.net; return !!(N && !N.claude && N.url && N.s && this.g.sync?.run); }
  get on() { return this.g.settings?.online !== false; }
  get st() { return !this.can ? 'none' : !this.on ? 'off' : this.why === 'no' ? 'no' : this.room?.st === 'ok' ? 'ok' : 'wait'; }
  set(on) { this.g.settings.online = on; this.g.save.save(); if (!on) this.stop(); this.t = 0; }

  /* ---------- line, lobby and servers ---------- */
  start() {
    const N = this.g.net; this.why = ''; this.born = Date.now(); this.line = new Line({ url: N.url, key: N.key, priv: this.priv, token: async () => { if (N.s && N.s.t < Date.now() + 90000) await N.renew(); return N.s?.a || null; }, onState: (up) => { if (!up) { this.cards.clear(); this.sync(); } } });
    this.lobby = this.line.join(`${this.pre}lobi`, { key: this.key, on: { here: (m) => this.people(m), state: (st, why) => { if (st === 'bad' && why === 'no') { this.why = 'no'; this.stop(); } } } }); this.line.open();
  }
  stop() { if (!this.line) return; this.line.close(); this.line = this.lobby = this.room = null; this.place = ''; this.no = 0; this.cards.clear(); this.sync(); this.g.ui?.liveShow?.(); }
  people(m) { this.cards.clear(); for (const [k, q] of m) { const c = KEY.test(k) && card(q); if (c) this.cards.set(k, c); } this.sync(); this.ready = true; this.g.ui?.liveShow?.(); }
  // Everybody in the same server as this player.
  sync() { const O = this.others; for (const [k, o] of O) { const c = this.cards.get(k); if (!c || c.c !== this.place || c.r !== this.no) { this.cast.drop(o); O.delete(k); } } if (!this.no) return; for (const [k, c] of this.cards) { if (k === this.key || c.c !== this.place || c.r !== this.no) continue; const o = O.get(k); if (!o) { O.set(k, { k, ...c, q: null, at: 0, spin: 0 }); this.sentAt = 0; this.g.ui?.liveHello?.(c.n); } else if (o.v !== c.v || o.p !== c.p || o.n !== c.n) { Object.assign(o, c); this.cast.drop(o); } } }
  size(c, r) { let n = 0; for (const [k, q] of this.cards) if (k !== this.key && q.c === c && q.r === r) n++; return n; }
  // Which place the player is at. The market yard belongs to the common server, from the moment one drives in until one is well outside again.
  where() { const M = !MAP.cur && this.g.world?.sites?.pazar; if (M) { const p = this.g.me, d = Math.hypot(p.x - M.yard[0], p.z - M.yard[1]); if (d < (this.place === 'pazar' ? 92 : 70)) return 'pazar'; } return slug(MAP.id); }
  enter(c) {
    if (this.room) { this.room.leave(); this.room = null; } let r = 1; while (r < 99 && this.size(c, r) >= SEATS) r++; this.place = c; this.no = r; this.sync(); this.room = this.line.join(`${this.pre}${c === 'pazar' ? 'pazar:' : `sehir:${c}-`}${r}`, { on: { msg: (ev, p) => this.hear(ev, p), state: (st) => { if (st === 'ok') { this.sentAt = 0; this.g.ui?.liveIn?.(); } this.g.ui?.liveShow?.(); } } }); this.seated = this.time; this.tell = true; if (c === 'pazar') this.g.real?.on && this.g.real.load();
  }
  // Two players can take the last place at the same moment: whoever came later moves on.
  crowded() { const l = [...this.cards].filter(([, q]) => q.c === this.place && q.r === this.no).sort((a, b) => a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1)); return l.length > SEATS && l.findIndex(([k]) => k === this.key) >= SEATS; }
  me() { const g = this.g, c = g.rec; return { n: String(g.net.me?.name || 'Oyuncu').slice(0, 20), c: this.place, r: this.no, v: c.id, p: c.look.paint, t: this.born }; }

  /* ---------- what is said and heard ---------- */
  hear(ev, p) {
    const o = p && typeof p === 'object' && this.others.get(p.k); if (!o) return; const now = performance.now() / 1000; if (ev === 'p') { const q = unpack(p.d); if (!q) return; if (o.q && o.seen) { ahead(o.q, Math.min(1.4, now - o.at), this.tmp ||= {}); o.ex = o.x - q.x; o.ey = o.y - q.y; o.ez = o.z - q.z; o.ea = wrapAngle(o.yaw - q.yaw); if (o.ex * o.ex + o.ez * o.ez > 900) o.ex = o.ey = o.ez = o.ea = 0; } else o.ex = o.ey = o.ez = o.ea = 0; o.q = q; o.at = now; } else if (ev === 's') { const i = p.i | 0; if (!SAY[i] || now - (o.spoke || -9) < 1.5) return; o.spoke = now; o.line = L(...SAY[i]); this.cast.tag(o); this.g.ui?.pop?.(o.n, o.line); this.g.audio?.ui?.('tick'); }
  }
  say(i) { const t = performance.now(); if (this.st !== 'ok' || t - this.said < 2000 || !SAY[i]) return false; this.said = t; this.room.say('s', { k: this.key, i }); this.g.ui?.pop?.(L('You', 'Sen'), L(...SAY[i])); return true; }
  // The player's own movement. A new word goes out only when the others would otherwise see something wrong, and never more often than all servers together can carry.
  mine() {
    const g = this.g, p = g.player, h = p.ph, foot = g.onFoot, w = g.walker, q = (this.now ||= {}); if (foot) { const y = w.fig?.mesh?.rotation.y ?? w.yaw, v = this.footV || 0; Object.assign(q, { x: w.pos.x, y: w.pos.y, z: w.pos.z, yaw: y, v, w: 0, pitch: 0, roll: 0, f: B.foot | (w.boat ? B.away : 0) }); } else { const f = p.fwd, r = p.right; Object.assign(q, { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: Math.atan2(-f.x, -f.z), v: h.fwdV || 0, w: 0, pitch: Math.asin(clamp(f.y, -1, 1)), roll: Math.asin(clamp(-r.y, -1, 1)), f: (h.brake > 0.05 ? B.brake : 0) | (p.hazard || p.ind < 0 ? B.left : 0) | (p.hazard || p.ind > 0 ? B.right : 0) }); } return q;
  }
  send(dt) {
    const g = this.g, q = this.mine(), w = g.walker.pos; if (g.onFoot) { const s = this.fp; const v = s && dt > 0 ? Math.hypot(w.x - s[0], w.z - s[1]) / dt : 0; if (s && v > 0.3 && v < 12) q.yaw = Math.atan2(-(w.x - s[0]), -(w.z - s[1])); this.fp = [w.x, w.z]; this.footV = damp(this.footV || 0, v < 12 ? v : 0, 8, dt); q.v = this.footV < 0.25 ? 0 : this.footV; } else this.fp = null;
    const wr = this.yaw0 === undefined || dt <= 0 ? 0 : wrapAngle(q.yaw - this.yaw0) / dt; this.yaw0 = q.yaw; this.wr = g.onFoot ? 0 : damp(this.wr || 0, clamp(wr, -5, 5), 9, dt); q.w = Math.abs(q.v) < 0.5 ? 0 : this.wr; if (!this.others.size || this.room?.st !== 'ok') return; const now = performance.now() / 1000, s = this.last, t = now - this.sentAt; let near = false, sum = 0; for (const o of this.others.values()) if (!o.q || (o.q.x - q.x) ** 2 + (o.q.z - q.z) ** 2 < NEAR * NEAR) near = true; const n = new Map(); for (const c of this.cards.values()) { const k = c.c + c.r; n.set(k, (n.get(k) || 0) + 1); } for (const v of n.values()) sum += v > 1 ? v * v : 0;
    const gap = near ? 1 / clamp(BUDGET / Math.max(1, sum), 0.5, TOP) : 2.5; if (t < gap) return; if (s && t < (Math.abs(q.v) > 0.3 ? 4 : 10)) { const e = ahead(s, Math.min(1.4, t), (this.tmp2 ||= {})); if ((e.x - q.x) ** 2 + (e.z - q.z) ** 2 < 0.16 && Math.abs(e.y - q.y) < 0.4 && Math.abs(wrapAngle(e.yaw - q.yaw)) < 0.05 && s.f === q.f && (t < 1.4 || Math.abs(q.v) < 0.3)) return; }
    const d = pack(q); if (this.room.say('p', { k: this.key, d })) { this.last = unpack(d); this.sentAt = now; }
  }

  /* ---------- every frame ---------- */
  update(dt) {
    const g = this.g, want = this.can && this.on && this.why !== 'no' && g.inGame && g.state !== 'menu' && g.state !== 'exit'; this.time = (this.time || 0) + dt; if (g.inGame) this.hall.update(dt); if (!want) { if (this.line) this.stop(); this.cars.length = 0; return; } if (!this.line) { if ((this.t -= dt) > 0) return; this.t = 3; this.start(); return; }
    if (!this.lobby || this.lobby.st !== 'ok' || !this.ready) { this.cast.update(dt); return; } this.chk = (this.chk || 0) - dt; if (this.chk <= 0) { this.chk = 0.5; const c = this.where(); if (c !== this.place && this.time - (this.seated ?? -9) > 2.5) this.enter(c); else if (this.room && this.cards.has(this.key) && this.crowded()) this.enter(c); else if (this.line.up && !this.tell) { const m = this.me(), o = this.lobby.meta; if (o && (o.v !== m.v || o.p !== m.p || o.c !== m.c || o.r !== m.r || o.n !== m.n)) this.tell = true; } if (this.tell && this.place && this.time - (this.told ?? -9) > 6.5) { this.tell = false; this.told = this.time; this.lobby.track(this.me()); } }
    this.send(dt); const now = performance.now() / 1000; for (const o of this.others.values()) { if (!o.q || now - o.at > GONE) { o.seen = false; continue; } const t = now - o.at, q = ahead(o.q, Math.min(t, 1.4), (this.tmp ||= {})), k = Math.exp(-dt * 4.5); o.ex *= k; o.ey *= k; o.ez *= k; o.ea *= k; o.x = q.x + o.ex; o.y = q.y + o.ey; o.z = q.z + o.ez; o.yaw = q.yaw + o.ea; const sp = t > 1.4 && Math.abs(o.q.v) > 0.3 ? 0 : o.q.v; o.sp = damp(o.sp ?? sp, sp, 6, dt); o.spin += o.sp * dt; o.pitch = damp(o.pitch ?? o.q.pitch, o.q.pitch, 7, dt); o.roll = damp(o.roll ?? o.q.roll, o.q.roll, 7, dt); o.steer = damp(o.steer || 0, clamp((-o.q.w * 2.7) / Math.max(3, Math.abs(o.q.v)), -0.5, 0.5), 7, dt); o.foot = !!(o.q.f & B.foot); o.seen = !(o.q.f & B.away); } this.cast.update(dt);
  }
  // The screen went dark or the tab is left: a short while later the seat is free for somebody else.
  sleep(hidden) { clearTimeout(this.zz); if (hidden) this.zz = setTimeout(() => { if (document.hidden) this.stop(); }, 20000); }

  /* ---------- for the screens ---------- */
  get list() { const p = this.g.me; return [...this.others.values()].map((o) => ({ ...o, d: o.seen ? Math.hypot(o.x - p.x, o.z - p.z) : null })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)); }
  icons() { const r = []; for (const o of this.others.values()) if (o.seen) r.push({ x: o.x, z: o.z, ch: o.n.slice(0, 1).toLocaleUpperCase('tr'), color: '#16935a', name: o.n, edge: true, live: true }); return r; }
  name(c) { return c === 'pazar' ? L('Grand Market', 'Büyük Pazar') : c === 'home' ? 'Meridian' : c.startsWith('yol-') ? L('On the road', 'Yolda') : BY.get(c)?.n || L('Another town', 'Başka şehir'); }
  get title() { const n = this.place === slug(MAP.id) && MAP.cur && !MAP.cur.road ? L(...MAP.cur.n) : this.name(this.place); return this.place.startsWith('yol-') ? L('Road server', 'Yol sunucusu') : this.place === 'pazar' ? n : L(`${n} server`, `${n} sunucusu`); }
  // All towns with somebody in them, the fullest first.
  get towns() { const m = new Map(); for (const q of this.cards.values()) { const k = q.c.startsWith('yol-') ? 'yol-' : q.c; m.set(k, (m.get(k) || 0) + 1); } return [...m].map(([c, n]) => ({ c, n, t: this.name(c) })).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'tr')); }
  get near() { const r = []; for (const o of this.others.values()) if (o.seen && !o.foot) r.push(o); return r; }

  /* ---------- the Grand Market ---------- */
  // Takes the player there with the vehicle in use; the way back leads to the spot he came from.
  goMarket() { const g = this.g, M = g.world.sites.pazar; if (!M) return false; if (g.missions.active || g.show.td) { g.ui.toast(L('Not during a mission', 'Görev sürerken olmaz'), L('Finish it first', 'Önce onu bitir')); return false; } const p = g.player.pos; this.back = { map: MAP.id, p: [p.x, p.y, p.z, g.player.ph.yaw], n: MAP.cur ? L(...MAP.cur.n) : 'Meridian' }; g.ui.fade?.(); g.teleport(M.in[0], M.in[1] + 0.12, M.in[2], M.in[3]); return true; }
  async goBack() { const g = this.g, b = this.back; if (!b || g.missions.active || g.tr.busy) return; this.back = null; g.play(); if (b.map !== MAP.id) { await g.tr.go(b.map, { title: [b.n, ''] }); if (MAP.id !== b.map) return; } else g.ui.fade?.(); g.teleport(...b.p.slice(0, 1), b.p[1] + 0.12, b.p[2], b.p[3]); }
}
