// Talks to the game server: accounts, session, saves. No password is kept anywhere on the device; only the session is, and the server can end it at any time.
const KEY = 'sd3d.session', wait = (ms) => new Promise((f) => setTimeout(f, ms));
const box = (s) => ({ get: (k) => { try { return s().getItem(k); } catch { return null; } }, set: (k, v) => { try { if (v === null) s().removeItem(k); else s().setItem(k, v); } catch { /* storage may be closed */ } } });
export const local = box(() => localStorage); const tab = box(() => globalThis.sessionStorage);

// A short name for this device, from what the browser says about itself.
export function deviceName(ua = navigator.userAgent, tr = true) {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? (tr ? 'Android telefon' : 'Android phone') : 'Android tablet') : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : tr ? 'Cihaz' : 'Device';
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : ''; return b ? `${os}, ${b}` : os;
}
export function deviceId() { let i = local.get('sd3d.device'); if (!i) { i = crypto.randomUUID(); local.set('sd3d.device', i); } return i; }

export class Cloud {
  constructor(cfg) { this.url = cfg.url.replace(/\/$/, ''); this.key = cfg.key; this.gid = cfg.google || ''; this.me = null; this.lease = ''; this.renewing = null; this.up = null; this.onState = null; this.s = this.read(); }
  read() { for (const b of [tab, local]) { try { const s = JSON.parse(b.get(KEY)); if (s?.r) return s; } catch { /* unreadable */ } } return null; }
  keep(s, stay = !!local.get(KEY)) { this.s = s; tab.set(KEY, null); local.set(KEY, null); if (s) (stay ? local : tab).set(KEY, JSON.stringify(s)); }
  take(q, stay) { this.keep({ a: q.access_token, r: q.refresh_token, t: Date.now() + (q.expires_in || 3600) * 1000 }, stay); }
  get signed() { return !!this.s; }
  state(up) { if (this.up !== up) { this.up = up; this.onState?.(up); } }

  // One request. Always answers with an object; { net: true } means the server could not be reached or is unwell, which never counts as a refusal.
  async post(path, body, { auth = false, keep = false, ms = 15000, method = 'POST' } = {}) {
    const c = new globalThis.AbortController(), t = setTimeout(() => c.abort(), ms), head = { apikey: this.key, 'Content-Type': 'application/json' }; if (auth) head.Authorization = `Bearer ${this.s?.a}`;
    try {
      const text = body === undefined ? undefined : JSON.stringify(body), r = await fetch(this.url + path, { method, headers: head, body: text, signal: c.signal, keepalive: keep && (text?.length || 0) < 60000, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch { /* empty answer */ }
      if (r.status >= 500 && !j?.err) { this.state(false); return { net: true, status: r.status }; } this.state(true); if (r.status === 429) return { err: 'slow' }; if (r.status === 401 || (r.status === 403 && auth)) return { err: 'session', status: r.status }; if (!r.ok && !j?.err) return { err: 'bad', status: r.status, msg: j?.message || j?.msg || j?.error_code || '' }; return j ?? { ok: true };
    } catch { this.state(false); return { net: true }; } finally { clearTimeout(t); }
  }
  // Renews the session. Only one tab does it at a time; the others pick up the result.
  renew() {
    if (this.renewing) return this.renewing; const go = async () => {
      const now = this.read(); if (now && now.r !== this.s?.r && now.t > Date.now() + 60000) { this.s = now; return { ok: true }; } const r = await this.post('/auth/v1/token?grant_type=refresh_token', { refresh_token: this.s?.r }); if (r.access_token) { this.take(r); return { ok: true }; } if (r.net || r.err === 'slow') return { net: true }; this.keep(null); return { err: 'session' };
    }; return (this.renewing = (navigator.locks ? navigator.locks.request('sd3d.renew', go) : go()).finally(() => { this.renewing = null; }));
  }
  async rpc(fn, p, o = {}) {
    if (!this.s) return { err: 'session' }; if (this.s.t < Date.now() + 60000 && !o.keep) { const r = await this.renew(); if (!r.ok) return r; }
    let r = await this.post(`/rest/v1/rpc/${fn}`, { p }, { ...o, auth: true }); if (r.err === 'session' && r.status && !o.keep) { const q = await this.renew(); if (!q.ok) return q; r = await this.post(`/rest/v1/rpc/${fn}`, { p }, { ...o, auth: true }); } if (r.err === 'session' || r.err === 'expired') this.keep(null); return r;
  }
  async account(what, d, auth = false) { let r = await this.post('/functions/v1/account', { do: what, ...d }, { ms: 25000, auth }); if (r.net && r.status) { await wait(900); r = await this.post('/functions/v1/account', { do: 'ping' }, { ms: 8000 }); r = r.ok ? { err: 'server' } : { net: true }; } return r; }
  async signup(name, password, code, stay) { const r = await this.account('signup', { name, password, code }); if (r.ok) r.session ? this.take(r.session, stay) : this.keep(null); return r; }
  async login(name, password, stay) { const r = await this.account('login', { name, password }); if (r.ok) r.session ? this.take(r.session, stay) : this.keep(null); return r; }
  async recover(name, code, password, stay) { const r = await this.account('recover', { name, code, password }); if (r.ok) r.session ? this.take(r.session, stay) : this.keep(null); return r; }
  async password(old, password) { if (this.s && this.s.t < Date.now() + 60000) await this.renew(); const r = await this.account('password', { old, password, name: this.me?.name || '' }, true); if (r.ok) r.session ? this.take(r.session) : this.keep(null); return r; }
  // A new recovery code for the signed-in player; the current password is asked again.
  async newCode(old) { if (this.s && this.s.t < Date.now() + 60000) await this.renew(); return this.account('code', { old }, true); }
  // Google's own button. Google hands this page a signed note about the player, made for this one visit only; the server checks the signature and answers with a session. No secret is needed anywhere.
  async gButton(box, stay, done) {
    const G = await (this.gsi ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => (globalThis.google?.accounts?.id ? ok(globalThis.google.accounts.id) : no(new Error('gsi'))); s.onerror = () => no(new Error('gsi')); document.head.append(s); }).catch((e) => { this.gsi = null; throw e; })); if (!box.isConnected) return;
    const hex = (b) => [...b].map((v) => v.toString(16).padStart(2, '0')).join(''), raw = hex(crypto.getRandomValues(new Uint8Array(24))), nonce = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))));
    G.initialize({ client_id: this.gid, nonce, ux_mode: 'popup', auto_select: false, callback: async (a) => { if (!a?.credential) return done({ err: 'google' }); const r = await this.post('/auth/v1/token?grant_type=id_token', { provider: 'google', id_token: a.credential, nonce: raw }); if (r.access_token) { this.take(r, stay()); return done({ ok: true }); } done(r.net ? r : { err: 'google' }); } });
    G.renderButton(box, { type: 'standard', theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width: Math.min(400, Math.max(220, Math.round(box.clientWidth))), locale: document.documentElement.lang || 'tr' });
  }
  // The other way with Google, for a server that holds a client secret. The server sends the player to Google and back here with a one-time code; only this browser, which kept the secret half, can turn that code into a session.
  async ways() { const r = await this.post('/auth/v1/settings', undefined, { method: 'GET', ms: 8000 }); return r.external || {}; }
  async google(stay) {
    const b64 = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), v = b64(crypto.getRandomValues(new Uint8Array(48))), h = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))); local.set('sd3d.pkce', JSON.stringify({ v, stay, t: Date.now() }));
    location.assign(`${this.url}/auth/v1/authorize?${new URLSearchParams({ provider: 'google', redirect_to: location.origin + location.pathname, code_challenge: h, code_challenge_method: 's256', prompt: 'select_account' })}`);
  }
  // Back from Google? Null when this is an ordinary visit.
  async back() {
    const q = new URLSearchParams(location.search), e = q.get('error') || new URLSearchParams(location.hash.slice(1)).get('error'), code = q.get('code'); if (!code && !e) return null; let k = null; try { k = JSON.parse(local.get('sd3d.pkce')); } catch { /* unreadable */ } if (!k) return null; local.set('sd3d.pkce', null); globalThis.history.replaceState(null, '', location.pathname);
    if (!code) return { err: e === 'access_denied' ? 'cancel' : 'google' }; const r = await this.post('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: k.v }); if (r.access_token) { this.take(r, k.stay); return { ok: true }; } return r.net ? r : { err: 'google' };
  }
  get viaGoogle() { try { return JSON.parse(atob(this.s.a.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).app_metadata?.provider === 'google'; } catch { return false; } }
  async named(name, code) { if (this.s && this.s.t < Date.now() + 60000) await this.renew(); return this.account('google', { name, code }, true); }
  async close(name, password) { if (this.s && this.s.t < Date.now() + 60000) await this.renew(); const r = await this.account('close', { name, password }, true); if (r.ok) { this.keep(null); this.me = null; } return r; }
  async logout() { if (this.s) await this.post('/auth/v1/logout?scope=local', undefined, { auth: true, ms: 5000 }); this.keep(null); this.me = null; }
  // Opens the player's world on this device.
  async open() { const r = await this.rpc('sd_open', { device: deviceId(), name: deviceName() }); if (r.ok) { this.lease = r.lease; this.me = r.me; if (this.s) { this.s.u = r.me; this.keep(this.s); } } return r; }
  push(b, o) { return this.rpc('sd_save', { ...b, lease: this.lease }, o); } ping() { return this.rpc('sd_ping', { lease: this.lease }); } market(p) { return this.rpc('sd_market', p); } mine(what, d) { return this.rpc('sd_mine', { do: what, ...d }); } admin(what, d) { return this.rpc('sd_admin', { do: what, ...d }); }
}

// The same interface on the page hosted by Claude: the save is one private document of the signed-in visitor. There is no password and no ledger check there; every visitor can only reach their own document.
export class ClaudeCloud {
  constructor() { this.me = null; this.lease = crypto.randomUUID(); this.db = null; this.id = null; this.owner = null; this.claude = true; this.rev = 0; }
  static get here() { return typeof globalThis.claude?.use === 'function'; }
  limit(p, ms = 10000) { return Promise.race([p, wait(ms).then(() => { throw Object.assign(new Error('slow'), { code: 'unavailable' }); })]); }
  path(k) { return `data/users/${this.id}/${k}`; }
  async connect() {
    const user = await globalThis.claude.use('user'); this.owner = user ? (await user.isOwner()) === true : null; this.onOwner?.(); this.id = user ? await user.id() : null; if (!this.id) return false; this.db = await globalThis.claude.use('db'); return !!this.db;
  }
  why(e) { const c = e?.code; return c === 'invalid_argument' ? { err: 'denied' } : c === 'quota_exceeded' ? { err: 'full' } : c === 'resource_exhausted' ? { err: 'slow' } : { net: true, code: c }; }
  async open() {
    try {
      if (!this.db && !(await this.connect())) return { err: 'none' }; const s = await this.limit(this.db.doc(this.path('save')).get()); if (!s.exists && s.metadata.fromCache) return { net: true }; const v = s.exists ? s.data() : null; this.rev = v?.rev || 0; this.me = { id: this.id, name: '', role: this.owner ? 'admin' : 'player' };
      this.stop?.(); this.stop = this.db.doc(this.path('save')).onSnapshot((q) => { const x = q.exists && q.data(); if (x && !q.metadata.fromCache && !q.metadata.hasPendingWrites && x.rev > this.rev && x.lease !== this.lease) this.onTaken?.(x.name); }, () => {});
      return { ok: true, rev: this.rev, doc: v ? JSON.parse(v.doc) : null, at: v?.at || null, last: v?.batch, me: this.me };
    } catch (e) { return this.why(e); }
  }
  async push(b) {
    try {
      if (b.mode === 'probe') return { err: 'none' }; const doc = this.db.doc(this.path('save')); if (b.rev !== this.rev) return { err: 'conflict' }; const body = { rev: b.rev + 1, at: new Date().toISOString(), lease: this.lease, name: deviceName(), batch: b.batch, doc: JSON.stringify(b.doc) }; this.rev = body.rev; /* set first, so this page's own echo is not taken for another device */ try { await this.limit(doc.set(body), 15000); } catch (e) { this.rev = b.rev; throw e; }
      const day = body.at.slice(0, 10); if (this.day !== day) { this.day = day; this.db.doc(this.path(`day-${new Date().getDay()}`)).set({ at: body.at, rev: body.rev, doc: body.doc }).catch(() => {}); } return { ok: true, rev: body.rev };
    } catch (e) { return this.why(e); }
  }
  async ping() { return { ok: true }; }
  async mine(what, d) {
    try {
      if (what === 'copies') { const r = []; for (let i = 0; i < 7; i++) { const s = await this.limit(this.db.doc(this.path(`day-${i}`)).get()); if (s.exists) { const v = s.data(), q = JSON.parse(v.doc); r.push({ id: i, at: v.at, kind: 'auto', rev: v.rev, sum: { money: q.money, xp: q.xp, cars: q.cars?.length } }); } } return { ok: true, list: r.sort((a, b) => (a.at < b.at ? 1 : -1)) }; }
      if (what === 'restore') { const s = await this.limit(this.db.doc(this.path(`day-${d.id}`)).get()); if (!s.exists) return { err: 'none' }; return this.push({ rev: this.rev, batch: crypto.randomUUID(), doc: JSON.parse(s.data().doc) }); } if (what === 'keep') { await this.limit(this.db.doc(this.path('other')).set({ at: new Date().toISOString(), rev: d.base || 0, doc: JSON.stringify(d.doc) })); return { ok: true }; } return { ok: true, list: [] };
    } catch (e) { return this.why(e); }
  }
}
