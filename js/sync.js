// Keeps the save and the server in step. Looks for changes once a second, writes them to this device at once and sends them in batches:
// money, purchases, property, missions and level within half a second, other progress within a few seconds, position and fuel every quarter minute.
// Every batch carries a number, so one that is sent again after a broken connection never counts twice. Nothing leaves this device's copy before the server has confirmed it.
import { NEED } from './career.js';
import { landDeal } from './deals.js';
import { defaultSettings, sanitize } from './saveSystem.js';

const SOON = new Set(['missions', 'homes', 'closet', 'found', 'licence', 'sea', 'club', 'collect', 'adx', 'started']), SLOW = new Set(['pos', 'hour', 'weather', 'day', 'season', 'stats', 'cars', 'boost', 'auc', 'law', 'events', 'biz', 'eco']), DEVICE = ['quality', 'adaptive', 'touch', 'gamepad', 'pads', 'fps', 'gasLock', 'autoFull'], EVERY = [15000, 6000, 1500], RETRY = [2, 4, 8, 15, 30];
const level = (xp) => { let l = 1; while (l < 20 && xp >= NEED(l + 1)) l++; return l; };
export const digest = (d) => ({ money: d.money, level: level(d.xp || 0), cars: (d.cars || []).filter((c) => !c.rent).length, homes: Object.keys(d.homes || {}).filter((k) => d.homes[k]).length, dist: d.stats?.dist || 0, time: d.stats?.time || 0 });

// Compares this device's copy with the server's and says which one to play on.
// 'server': nothing unsent here. 'local': unsent changes that continue the server's version. 'ask': both went on separately. 'new': neither has anything.
export function judge(save, srv) {
  const q = save.q, mine = save.found && save.data.started && (q.dirty || !save.known); if (q.fly && srv.last && srv.last === q.fly.id) land(q, srv.rev); if (!srv.doc) return save.found ? 'local' : 'new'; if (!mine) return 'server'; return q.rev === srv.rev ? 'local' : 'ask';
}
const land = (q, rev) => { q.ops.splice(0, q.fly.n); if (q.fly.wipe && q.fly.wipe === q.wipe) q.wipe = 0; q.fly = null; q.rev = rev; };

export class Sync {
  constructor(save, net) { this.save = save; this.net = net; this.base = new Map(); this.st = 'ok'; this.fails = 0; this.at = 0; this.busy = null; this.on = {}; this.sent = 0; this.run = false; this.T = { send: -1e9, wait: 0, local: 0, sign: 0 }; this.pace = net.claude ? 2 : 1; save.onSave = () => this.poke(); }
  // Settles what an unanswered batch from the last visit came to, then picks the version to play on.
  async settle(srv) { const q = this.save.q; if (q.deal && this.net.market) { const ok = await this.recall(); if (!ok) return 'net'; } if (q.fly && !srv.last) { const r = await this.net.push({ mode: 'probe', batch: q.fly.id, rev: 0, ops: [] }); if (r.ok) land(q, r.rev); else if (r.net) return 'net'; else q.fly = null; } return judge(this.save, srv); }
  // Takes over the server's version, keeping how this device likes its graphics and controls.
  adopt(srv, admin = false) { const had = this.save.found ? this.save.data.settings : null, d = sanitize(srv.doc); if (admin) d.adx = { ...(srv.doc?.adx || {}) }; for (const k of DEVICE) d.settings[k] = had ? had[k] : defaultSettings()[k]; d.seq = Math.max(d.seq || 0, this.save.data?.seq || 0); this.save.use(d, { rev: srv.rev, ops: [], fly: null, dirty: false }); this.learn(d); this.save.found = true; }
  // The player keeps this device's version; the server judges it against the save it grew from.
  keepMine(srv) { const q = this.save.q; q.mine = q.rev; q.rev = srv.rev; q.fly = null; q.dirty = true; }
  start(rev) { this.save.track = true; if (rev !== undefined) this.save.q.rev = rev; this.run = true; this.save.save(); clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 1000); }
  learn(d, keys = Object.keys(d)) { for (const k of keys) this.base.set(k, JSON.stringify(d[k])); }
  set(st, x) { if (this.st !== st) { this.st = st; this.on.state?.(st, x); } }
  stop(st, x) { this.run = false; clearInterval(this.timer); this.set(st, x); this.save.save(); }
  get waiting() { return this.save.q.ops.length; }
  // Which parts differ from what the server has confirmed, and how much of a hurry they are in: 2 now, 1 soon, 0 later, -1 nothing.
  diff() {
    const d = this.save.data, r = [], q = this.save.q; let hurry = -1; for (const k in d) {
      if (k === 'seq') continue; const s = JSON.stringify(d[k]), b = this.base.get(k); if (s === b) continue; r.push(k); hurry = Math.max(hurry, SLOW.has(k) ? 0 : 1);
      if (SOON.has(k) || (b && ((k === 'cars' && JSON.parse(b).length !== d.cars.length) || (k === 'biz' && Object.entries(JSON.parse(b)).some(([i, v]) => !v !== !d.biz[i])) || (k === 'xp' && level(+b) !== level(d.xp))))) hurry = 2;
    }
    if (q.wipe || q.ops.some((o) => o.i || Math.abs(o.a) >= 100)) hurry = 2; return { keys: r, hurry };
  }
  // Something important was just saved: do not wait for the next second.
  poke() { if (!this.run || this.poked || !(this.save.q.wipe || this.save.q.ops.length > (this.save.q.fly?.n || 0))) return; this.poked = setTimeout(() => { this.poked = null; this.tick(); }, 350); }
  tick() {
    if (!this.run || (!this.save.data.started && !this.base.size && !this.save.q.wipe)) return; this.on.note?.(); const t = performance.now(), { keys, hurry } = this.diff(), T = this.T; if (hurry >= 0) { this.save.q.dirty = true; if (t - T.local > (hurry === 2 ? 2000 : 5000)) { T.local = t; const f = this.save.onSave; this.save.onSave = null; this.save.save(); this.save.onSave = f; } }
    if (this.busy || t < T.wait) return; if (hurry >= 0 && t - T.send > EVERY[hurry] * this.pace) { this.flush(keys); return; } if (t - T.sign > 40000) { T.sign = t; this.look(); }
  }
  // A session that began without a connection: opens the world on the server first and makes sure nobody else moved it on.
  async join() { const r = await this.net.open(); if (!r.ok) { this.fault(r); return false; } const how = await this.settle(r), q = this.save.q; if (how === 'net') { this.fault({ net: true }); return false; } if (how === 'ask' || (how === 'server' && r.rev !== q.rev)) { this.stop('moved'); return false; } q.rev = r.rev; this.fails = 0; this.T.wait = 0; this.set('ok'); this.on.joined?.(r); return true; }
  async look() { if (!this.net.lease) { this.busy = this.join(); await this.busy; this.busy = null; return; } const r = await this.net.ping(); if (r.ok) { if (this.st === 'offline') this.set('ok'); } else this.fault(r); }
  // One deal with another player. It is made on the server. This device first sends what it still holds, so that both look at the same world, and writes the request down before it leaves: an answer that is lost on the way is asked for again.
  async trade(p) {
    if (!this.run || this.st === 'offline') return { net: true }; this.base.delete('cars'); const had = !!this.fly; if (!(await this.flush()) || (had && !(await this.flush()))) return this.st === 'offline' ? { net: true } : { err: 'wait' }; if (!this.run) return { err: 'wait', quiet: true }; if (this.busy) await this.busy;
    const q = this.save.q, body = { ...p, deal: crypto.randomUUID(), lease: this.net.lease, rev: q.rev }, go = async () => { q.deal = body; this.save.save(); let r; for (let i = 0; i < 4; i++) { r = await this.net.market(body); if (!r.net) break; this.set('offline'); await new Promise((f) => setTimeout(f, RETRY[i] * 1000)); } if (r.net) return r; if (this.st === 'offline') this.set('ok'); this.took(r); return r; };
    const w = (this.busy = go()), r = await w; if (this.busy === w) this.busy = null; if (['taken', 'conflict', 'session', 'expired', 'suspended'].includes(r.err)) { this.fault(r); r.quiet = true; } return r;
  }
  // The server's answer to the request that was written down.
  took(r) { const q = this.save.q, p = q.deal; delete q.deal; if (r.ok) { q.rev = r.rev; if (this.on.deal) this.on.deal(p, r); else landDeal(this.save.data, p, r); q.dirty = true; } this.save.save(); }
  // Asks what became of a request whose answer never came. One that never arrived is closed by the server.
  async recall() { const r = await this.net.market({ do: 'probe', deal: this.save.q.deal.deal }); if (r.net || r.err === 'slow' || r.err === 'session') return false; this.took(r); return true; }
  // Sends everything that is still unsent. Resolves true once the server has it.
  async flush(keys = null, keep = false) {
    if (!this.run && !keep) return false; if (this.busy) { if (keep) return false; await this.busy; if (!this.run) return false; } if (!this.net.lease) { if (keep) return false; this.busy = this.join(); const ok = await this.busy; this.busy = null; if (!ok) return false; } if (this.save.q.deal) { if (keep) return false; this.busy = this.recall(); const ok = await this.busy; this.busy = null; if (!ok) { this.fault({ net: true }); return false; } keys = null; } const f = this.fly || this.pack(keys); if (!f) return true;
    if (this.st !== 'offline') this.set('saving'); const p = (this.busy = this.net.push(f.body, { keep })); const r = await p; this.busy = null; if (!r.ok) { this.fault(r); return false; }
    for (const k in f.text) this.base.set(k, f.text[k]); const q = this.save.q, T = this.T; this.fly = null; land(q, r.rev); delete q.mine; this.fails = 0; T.wait = 0; T.send = T.sign = performance.now(); this.at = Date.now(); this.sent++; q.dirty = this.diff().hurry >= 0; this.save.save(); this.set('ok'); this.on.saved?.(); return true;
  }
  // Puts one batch together: the changed parts, or the whole save where the server needs it, and the money entries that belong to them.
  pack(keys) {
    const q = this.save.q, d = this.save.data, mine = q.mine !== undefined && q.mine !== null, full = !this.base.size || q.wipe || mine || this.net.claude; keys = full ? Object.keys(d) : keys || this.diff().keys; if (!keys.length && !q.ops.length && !q.wipe) return null;
    const part = {}, text = {}; for (const k of keys) if (k !== 'seq' && d[k] !== undefined) { text[k] = JSON.stringify(d[k]); part[k] = JSON.parse(text[k]); } const id = crypto.randomUUID(), n = q.ops.length;
    this.fly = { text, body: { batch: id, rev: q.rev, mode: q.wipe ? 'reset' : mine ? 'mine' : 'save', ...(mine ? { base: q.mine } : {}), ops: q.ops.map((o) => ({ ...o })), [full ? 'doc' : 'patch']: part } }; q.fly = { id, n, wipe: q.wipe || 0 }; this.save.save(); return this.fly;
  }
  fault(r) {
    const T = this.T, t = performance.now(), later = () => { T.wait = t + RETRY[Math.min(this.fails++, RETRY.length - 1)] * 1000; }; if (r.net) { later(); this.set('offline'); return; } if (r.err === 'slow' || r.err === 'busy') { T.wait = t + 8000; return; } if (r.err === 'full') { T.wait = t + 60000; this.set('full'); return; }
    if (r.err === 'taken' || r.err === 'conflict') return this.stop('taken', r.device); if (r.err === 'session' || r.err === 'expired' || r.err === 'noprofile') return this.stop('signedout'); if (r.err === 'suspended') return this.stop('suspended', r); if (r.err === 'denied') return this.stop('denied'); this.fly = null; this.save.q.fly = null; if (r.err === 'refused') return this.stop('refused', r.why); if (r.err === 'market') return this.stop('market'); later(); this.on.error?.(`save ${r.err} ${r.status || ''} ${r.msg || ''}`);
  }
  // Leaves nothing of this device's own version behind.
  forget() { this.save.q = { rev: 0, ops: [], fly: null, dirty: false }; this.save.onSave = null; this.save.save(); }
  // The connection is back.
  back() { if (this.run && this.st === 'offline') { this.fails = 0; this.T.wait = 0; this.T.send = -1e9; this.T.sign = -1e9; this.tick(); } }
}
