// Entry point: signs the player in where accounts exist, shows real loading progress, then hands over to the game.
import { Game } from './game.js';
import { L, lang } from './config.js';
import { ONLINE } from './online.js';
import { ClaudeCloud, Cloud, deviceName, local } from './cloud.js';
import { Gate } from './gate.js';
import { SaveSystem } from './saveSystem.js';
import { Sync } from './sync.js';

const $ = (s) => document.querySelector(s), tr = (navigator.language || '').toLowerCase().startsWith('tr'), wait = (ms) => new Promise((f) => setTimeout(f, ms)); lang.cur = tr ? 'tr' : 'en';
const TEXT = { land: ['Shaping the land', 'Arazi şekilleniyor'], roads: ['Laying the roads', 'Yollar döşeniyor'], city: ['Building the city', 'Şehir kuruluyor'], trees: ['Planting the forest', 'Orman dikiliyor'], cars: ['Starting the engines', 'Motorlar çalışıyor'], save: ['Fetching your save', 'Kaydın getiriliyor'] };
const progress = (p, k) => { if (!$('#load')) return; $('#load i').style.width = `${Math.round(p * 100)}%`; $('#load p').textContent = L(...(TEXT[k] || TEXT.land)); };
const fail = (t, p) => { $('#load').classList.remove('wait'); $('#gate')?.remove(); $('#load p').textContent = t; $('#load small').textContent = p; $('#load').classList.add('bad'); };

const game = new Game($('#view'));
window.streetDrive = game; game.noLoop = new URLSearchParams(location.search).has('manual');

// Ties the save engine to the game: what to note each second, what to tell the player, whom to believe about the admin role.
function tie(sync, rev, offline = false) {
  game.sync = sync; game.save = sync.save; sync.on = { note: () => { if (game.state === 'driving') game.note(); }, state: (st, x) => game.ui?.netState(st, x), saved: () => game.ui?.link(), deal: (p, r) => game.real.land(p, r), joined: (r) => game.admin.grant(r.me.role), error: (m) => report(m) }; game.admin?.grant(sync.net.me?.role); if (offline) sync.st = 'offline'; sync.start(rev); game.real.start(); addEventListener('online', () => sync.back()); game.ui?.link();
}
// Faults in the page are reported to the server's error log, a few at most.
let told = 0; const report = (msg, at = '') => { const N = game.net; if (!N || N.claude || told++ > 8 || !game.sync?.run) return; N.mine('error', { msg: String(msg).slice(0, 400), at: String(at).slice(0, 300), ua: navigator.userAgent.slice(0, 200) }); };
addEventListener('error', (e) => report(e.message, `${e.filename || ''}:${e.lineno || ''} ${e.error?.stack?.split('\n')[1] || ''}`)); addEventListener('unhandledrejection', (e) => report(e.reason?.message || e.reason, e.reason?.stack?.split('\n')[1] || ''));

// On the page hosted by Claude: no sign-in screen. The save is fetched while the world is being built; if the answer is late, the game starts with this device's copy and catches up.
async function viaClaude(ready) {
  const N = (game.net = new ClaudeCloud()); N.onOwner = async () => { await ready; game.admin.grant(N.owner ? 'admin' : 'player'); }; N.onTaken = (name) => game.sync?.run && game.sync.stop('taken', name);
  let tries = 0, going = false; const go = async () => {
    game.netSt = 'wait'; const r = await N.open(); await ready; if (!r.ok) { game.netSt = 'fail'; game.ui.link(); /* unreachable for now: keep trying, less and less often */ if (r.net || r.err === 'slow') setTimeout(() => game.reconnect(), Math.min(60, 5 * 2 ** tries++) * 1000); return false; } const sync = new Sync(game.save, N), late = game.inGame; if (late) { game.save.q.dirty = true; game.save.track = true; } let how = await sync.settle(r);
    if (how === 'ask' && !late) { const g = new Gate(N, true), k = await g.ask(game.save.data, r); if (k === 'mine') sync.keepMine(r); else { await N.mine('keep', { doc: { ...game.save.data }, base: game.save.q.rev, name: deviceName() }); how = 'server'; } } else if (how === 'ask') { /* already driving: this device's progress goes on, the other version stays as a copy */ await N.mine('keep', { doc: r.doc, base: r.rev }); sync.keepMine(r); }
    if (how === 'server') { sync.adopt(r, r.me.role === 'admin'); game.save = sync.save; game.swap(); } game.netSt = 'ok'; tries = 0; tie(sync, how === 'server' || game.save.q.mine !== undefined ? undefined : r.rev); return true;
  }; game.reconnect = async () => { if (game.sync || going) return; going = true; try { await go(); } finally { going = false; } }; return go();
}

async function boot() {
  progress(0, 'land'); let r = null;
  if (ONLINE) { const N = (game.net = new Cloud(ONLINE)), gate = new Gate(N); r = await gate.open(); game.save = r.save; lang.cur = r.save.data.settings.lang; local.set('sd3d.lang', lang.cur); progress(0, 'land'); }
  else { game.save = new SaveSystem(); await game.save.load(); }
  let done; const ready = new Promise((f) => { done = f; }), late = !ONLINE && ClaudeCloud.here ? viaClaude(ready) : null; await game.init(progress); done(); if (r) tie(r.sync, r.rev, r.offline);
  if (late) { progress(1, 'save'); await Promise.race([late.catch((e) => console.warn('save', e?.message)), wait(6000)]); } $('#load').classList.add('done'); setTimeout(() => $('#load')?.remove(), 900);
}
if (typeof WebAssembly === 'undefined') fail(L('This browser cannot run the physics engine', 'Bu tarayıcı fizik motorunu çalıştıramıyor'), L('WebAssembly is needed. Try a current version of Chrome, Edge, Firefox or Safari.', 'WebAssembly gerekiyor. Güncel bir Chrome, Edge, Firefox veya Safari dene.'));
else if (!document.createElement('canvas').getContext('webgl2')) fail(L('3D graphics are not available', '3D grafik kullanılamıyor'), L('The game needs WebGL 2. Turn on hardware acceleration in your browser settings.', 'Oyun WebGL 2 istiyor. Tarayıcı ayarlarından donanım hızlandırmayı aç.'));
else boot().catch((e) => { console.error(e); if (/^cars\//.test(e?.message)) fail(L('The car files could not be opened', 'Araba dosyaları açılamadı'), L('Check your connection and load the page again.', 'Bağlantını kontrol edip sayfayı yenile.')); else fail(L('The game could not start', 'Oyun başlatılamadı'), String(e?.message || e)); });
