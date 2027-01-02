// A thin line to the game server's live channels: joins them with the player's own session, keeps the line awake, and comes back by itself after a break.
// The server lets only signed-in players in. Everything that arrives was written by somebody else's device, so the listeners check it before use.
const BEAT = 25000, REPLY = 12000;
class Channel {
  constructor(line, topic, { key = '', on = {} }) { this.line = line; this.topic = topic; this.key = key; this.on = on; this.st = 'wait'; this.meta = null; this.here = new Map(); this.ref = null; this.tries = 0; this.tok = null; }
  // Who is here: one entry for every key, the newest word of each counts.
  get list() { const m = new Map(); for (const [k, a] of this.here) if (a.length) m.set(k, a[a.length - 1]); return m; }
  async join() {
    const L = this.line, ws = L.ws; if (!L.up || this.gone) return; const tok = L.priv ? await L.token() : null; if (this.gone || L.ws !== ws || !L.up) return; if (L.priv && !tok) { this.fail('session'); return; }
    this.tok = tok; this.st = 'wait'; this.here.clear(); this.ref = L.next(); L.send([this.ref, this.ref, `realtime:${this.topic}`, 'phx_join', { config: { private: L.priv, broadcast: { ack: false, self: false }, presence: { enabled: !!this.key, key: this.key }, postgres_changes: [] }, ...(tok ? { access_token: tok } : {}) }]);
    clearTimeout(this.late); this.late = setTimeout(() => { if (this.st === 'wait') this.fail('late'); }, REPLY);
  }
  fail(why) { clearTimeout(this.late); this.st = 'bad'; this.why = why; this.on.state?.('bad', why); if (this.gone || why === 'no') return; clearTimeout(this.again); this.again = setTimeout(() => this.join(), Math.min(60000, 3000 * 2 ** this.tries++)); }
  take(ref, ev, p) {
    if (ev === 'phx_reply') { if (ref !== this.ref) return; clearTimeout(this.late); if (p?.status === 'ok') { this.st = 'ok'; this.tries = 0; if (this.meta) this.track(this.meta); this.on.state?.('ok'); } else this.fail(/unauthorized/i.test(JSON.stringify(p?.response || '')) ? 'no' : 'error'); return; }
    if (ev === 'broadcast') { if (p && typeof p.event === 'string') this.on.msg?.(p.event, p.payload); return; }
    if (ev === 'presence_state') { this.here.clear(); this.add(p); this.on.here?.(this.list); return; }
    if (ev === 'presence_diff') { this.add(p?.joins); for (const k in p?.leaves || {}) { const off = new Set((p.leaves[k].metas || []).map((m) => m.phx_ref)), a = (this.here.get(k) || []).filter((m) => !off.has(m.phx_ref)); if (a.length) this.here.set(k, a); else this.here.delete(k); } this.on.here?.(this.list); return; }
    if (ev === 'phx_close' || ev === 'phx_error') { if (!this.gone && this.st !== 'bad') this.fail('closed'); return; }
    if (ev === 'system' && p?.status === 'error') this.why = String(p.message || '').slice(0, 120);
  }
  add(p) { for (const k in p || {}) { const m = p[k]?.metas; if (Array.isArray(m) && this.here.size < 400) this.here.set(k, [...(this.here.get(k) || []).filter((q) => !m.some((x) => x.phx_ref === q.phx_ref)), ...m].slice(-4)); } }
  push(ev, p) { if (this.st !== 'ok') return false; return this.line.send([this.ref, this.line.next(), `realtime:${this.topic}`, ev, p]); }
  say(event, payload) { return this.push('broadcast', { type: 'broadcast', event, payload }); }
  track(m) { this.meta = m; return this.push('presence', { type: 'presence', event: 'track', payload: m }); }
  leave() { this.gone = true; clearTimeout(this.late); clearTimeout(this.again); this.push('phx_leave', {}); this.line.chans.delete(this.topic); this.st = 'off'; }
}
export class Line {
  // `token` answers with the player's session, renewed when it is about to end, or null when nobody is signed in.
  constructor({ url, key, token, priv = true, onState }) { this.url = `${url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(key)}&vsn=2.0.0`; this.token = token; this.priv = priv; this.onState = onState; this.chans = new Map(); this.n = 0; this.up = false; this.want = false; this.tries = 0; this.sent = 0; this.got = 0; }
  next() { return String(++this.n); }
  open() { this.want = true; if (!this.ws) this.dial(); }
  dial() {
    clearTimeout(this.again); let ws; try { ws = this.ws = new globalThis.WebSocket(this.url); } catch { this.ws = null; this.back(); return; } const mine = () => this.ws === ws;
    ws.onopen = () => { if (!mine()) return; this.up = true; this.tries = 0; this.heard = Date.now(); clearInterval(this.beatT); this.beatT = setInterval(() => this.beat(), BEAT); this.onState?.(true); for (const c of this.chans.values()) c.join(); };
    ws.onmessage = (e) => { if (!mine() || typeof e.data !== 'string' || e.data.length > 200000) return; this.heard = Date.now(); this.got++; let m; try { m = JSON.parse(e.data); } catch { return; } if (!Array.isArray(m)) return; const [, ref, topic, ev, p] = m, c = typeof topic === 'string' && this.chans.get(topic.slice(9)); if (c) c.take(ref, ev, p); };
    ws.onclose = () => { if (!mine()) return; this.ws = null; this.down(); this.back(); }; ws.onerror = () => {};
  }
  down() { const was = this.up; this.up = false; clearInterval(this.beatT); for (const c of this.chans.values()) { c.st = 'wait'; c.here.clear(); clearTimeout(c.late); clearTimeout(c.again); } if (was) this.onState?.(false); }
  back() { if (this.want) this.again = setTimeout(() => this.dial(), Math.min(45000, 1500 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6)); }
  // The line sleeps when nothing is said for a minute. A session that was renewed is handed to every channel.
  async beat() {
    if (Date.now() - this.heard > BEAT * 2.5) { this.drop(); this.back(); return; } this.send([null, this.next(), 'phoenix', 'heartbeat', {}]); if (!this.priv) return; const t = await this.token(); if (!t) return; for (const c of this.chans.values()) if (c.st === 'ok' && c.tok !== t) { c.tok = t; c.push('access_token', { access_token: t }); }
  }
  send(m) { if (!this.up || this.ws?.readyState !== 1) return false; this.sent++; this.ws.send(JSON.stringify(m)); return true; }
  join(topic, o = {}) { const old = this.chans.get(topic); if (old) return old; const c = new Channel(this, topic, o); this.chans.set(topic, c); if (this.up) c.join(); return c; }
  drop() { const w = this.ws; this.ws = null; this.down(); if (w) { w.onopen = w.onmessage = w.onclose = null; try { w.close(); } catch { /* already closed */ } } }
  close() { this.want = false; clearTimeout(this.again); for (const c of [...this.chans.values()]) c.leave(); this.drop(); }
}
