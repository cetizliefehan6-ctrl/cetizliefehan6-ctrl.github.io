// The Grand Market: a covered hall behind the used-car market where the cars stand that real players sell. It belongs to all towns together.
import * as THREE from 'three';
import { Plot } from '../estates.js';
import { MAP } from '../tr/active.js';
import { L, lang } from '../config.js';
import { fmtMoney, srgb } from '../util.js';
import { Tag } from './tag.js';

const C = (h) => srgb(h), DARK = C('#1d2329'), STEEL = C('#8d9296'), WHITE = C('#ebe8e0'), GREEN = C('#1f7a4c'), LIGHT = [1, 0.97, 0.9], W = 45, D = 25, H = 6.4;
export const STALLS = 14;
export function buildPazar(world, p) {
  const N = world.net.zones.autoW, q = new Plot(world, p, N.x - 25.4, N.y, N.z + 30.3, Math.PI), S = (world.sites ||= {}), stock = [], e = -W / 2, f = D / 2;
  q.i.bx(0, 0.02, 0, W, 0.03, D, C('#77746d'), -0.06); q.i.bx(0, 0.05, 0, W, 0.012, 8.6, C('#45484c'), -0.06); for (const s of [-1, 1]) q.i.bx(0, 0.06, s * 4.3, W, 0.01, 0.14, C('#e8c33a'), -0.16); for (let k = -2; k < 3; k++) for (let j = 0; j < 7; j++) q.i.bx(k * 8.4 + j * 0.16, 0.063, 0, 0.16, 0.006, 1.6 - j * 0.24, WHITE, -0.2);
  // Two rows of seven stands, each with its number on the floor side of the aisle.
  for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const a = (k - 3) * 6.3, s = r ? -1 : 1, c = s * 8.2; q.i.cyl(a, 0.045, c, 2.85, 2.85, 0.03, C('#96928a'), -0.04, 40); q.i.cyl(a, 0.04, c, 2.98, 2.98, 0.028, GREEN, -0.16, 40); q.i.bx(a, H - 0.2, c, 0.26, 0.08, 4.8, LIGHT, -3, { bottom: true }); stock.push(q.pt(a, c, (r ? Math.PI : 0) + s * 0.24, 0.06)); }
  // Steel posts, a flat roof with a green edge, walls at the back and at the far end.
  for (let k = 0; k <= 6; k++) { const a = e + 0.4 + (k * (W - 0.8)) / 6; q.o.bx(a, 0, f - 0.25, 0.3, H, 0.3, DARK); q.solid(a, 0, f - 0.25, 0.34, H, 0.34); q.i.bx(a, H - 0.34, 0, 0.16, 0.3, D - 0.4, STEEL, -0.05, { bottom: true }); }
  q.i.bx(0, H - 0.05, 0, W + 1.2, 0.05, D + 1.2, C('#a5a299'), -0.1, { bottom: true }); q.o.bx(0, H, 0, W + 1.4, 0.45, D + 1.4, DARK); q.o.bx(0, H + 0.45, 0, W + 1.4, 0.1, D + 1.4, C('#7f868b')); for (const s of [-1, 1]) q.o.bx(0, H + 0.12, s * (f + 0.72), W + 1.5, 0.16, 0.06, C('#35c481'), 0.9); q.solid(0, H, 0, W + 1, 0.5, D + 1);
  q.o.bx(0, 0, -f, W, H, 0.3, C('#dcd8ce')); q.i.bx(0, 0, -f + 0.19, W - 0.2, H - 0.1, 0.06, C('#aeaaa0'), -0.1); q.solid(0, 0, -f, W, H, 0.3); q.o.bx(-e, 0, 0, 0.3, H, D, C('#dcd8ce')); q.i.bx(-e - 0.19, 0, 0, 0.06, H - 0.1, D - 0.3, C('#aeaaa0'), -0.1); q.solid(-e, 0, 0, 0.3, H, D); q.o.bx(0, 0, f, W, 1.05, 0.2, C('#dcd8ce')); q.solid(0, 0, f, W, 1.05, 0.2);
  // Every big town is named on the back wall: the hall is theirs.
  ['İSTANBUL', 'ANKARA', 'İZMİR', 'ANTALYA', 'BURSA', 'TRABZON', 'GAZİANTEP'].forEach((t, k) => q.sign(t, (3 - k) * 6.3, 4.4, -f + 0.27, 5.4, 0.9, { back: '#1f7a4c', color: '#ffffff' }));
  // The gate on the side of the yard, with the name; a desk beside it, where the page of the market opens.
  q.o.bx(e - 0.9, H + 0.2, 0, 0.6, 2.3, 17, GREEN); q.sign('BÜYÜK PAZAR', e - 1.23, H + 1.35, 0, 14.6, 1.8, { turn: -Math.PI / 2, back: '#1f7a4c', color: '#ffffff' }); for (const s of [-1, 1]) { q.o.cyl(e - 0.6, 0, s * 5.2, 0.14, 0.14, 1, C('#e3ab14'), 0, 10); q.solid(e - 0.6, 0, s * 5.2, 0.3, 1, 0.3); }
  q.desk(e + 2.1, 10.2, Math.PI / 2, C('#e6e2d8')); q.plant(e + 1.2, 6.4, 1.3); q.plant(-e - 1.3, -5.6, 1.3); q.plant(-e - 1.3, 5.6, 1.3);
  // A mast at the front of the yard shows the way in.
  { const m = new Plot(world, p, N.x - 1.6, N.y, N.z - 20, Math.PI); m.o.bx(0, 0, 0, 0.3, 5, 0.3, DARK); m.solid(0, 0, 0, 0.4, 7.6, 0.4); m.o.bx(0, 5, 0, 5.2, 2.6, 0.24, GREEN); for (const s of [1, -1]) { m.sign('BÜYÜK PAZAR', 0, 6.75, s * 0.14, 4.7, 0.95, { turn: s < 0 ? Math.PI : 0, back: '#1f7a4c', color: '#ffffff' }); m.sign('OYUNCU İLANLARI', 0, 5.65, s * 0.14, 4.7, 0.7, { turn: s < 0 ? Math.PI : 0, back: '#1f7a4c', color: '#cfeedd' }); } m.finish(); }
  for (const a of [-15, 0, 15]) q.lamp(a, 0, 1.1, 0.3); const A = q.o.at(e, -f), B = q.o.at(-e, f); world.roofs.push([Math.min(A[0], B[0]), Math.max(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[1], B[1]), q.y - 1, q.y + H]); q.spot({ kind: 'pazar' }, e + 2.4, 0);
  S.pazar = { stock, staff: [q.pt(e + 1.3, 10.2, Math.PI / 2 + Math.PI), q.pt(2, -5.4, 0.6)], cust: [q.pt(-9, 5.2, 0.2), q.pt(9.5, -5.2, 2.9)], board: q.pt(-e - 0.27, 0, -Math.PI / 2, 3.55), in: q.pt(e - 9, -1.9, -Math.PI / 2, 0), yard: [N.x + 2, N.z + 4], r: 60, mid: q.pt(0, 0) }; q.finish();
}

// What changes in the hall: the price over each car and the lit board at the far end.
export class Hall {
  constructor(live) { this.live = live; this.g = live.g; this.tags = []; this.t = 0; this.at = -1e9; }
  get S() { return MAP.cur ? null : this.g.world?.sites?.pazar; }
  get R() { const R = this.g.real; return R?.on ? R : null; }
  // The newest adverts of the players, own ones included, as many as there are stands.
  get adverts() { return (this.R?.list || []).slice(0, STALLS); }
  advert(id) { return this.R?.list?.find((l) => l.id === id) || null; }
  worth(l) { return l.kind === 'auction' ? (l.bids ? l.bid : l.price) : l.price; }
  // Called by the keeper of all business places.
  fill(C, P) {
    const S = this.S, h = this.g.weather.hour; if (!S) return; const l = this.adverts, at = this.g.sites.spot('pazar', l.map((q) => q.id), STALLS); this.stand = l.map((q, i) => (at[i] < 0 ? null : { l: q, p: S.stock[at[i]] })).filter(Boolean); for (const { l: q, p } of this.stand) C.push({ k: `rl${q.id}`, kind: q.car.id, c: q.car.look.paint, p, ld: 900 }); P.push({ k: 'pz0', p: S.staff[0], work: 1 }); if (h > 8 && h < 22) P.push({ k: 'pz1', p: S.staff[1], pose: 0, work: 1 });
  }
  update(dt) {
    const g = this.g, S = this.S; if (this.w !== g.world) { this.w = g.world; for (const t of this.tags) t.dispose(); this.tags = []; if (this.m) { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.map.dispose(); this.m.material.dispose(); this.m = null; } this.k = ''; this.stand = null; } if (!S) return; const cam = g.camera.position, d = Math.hypot(cam.x - S.mid[0], cam.z - S.mid[2]); if (d > 190) { for (const t of this.tags) t.s.visible = false; return; }
    const R = this.R; if (R && !document.hidden && g.sync?.run && performance.now() - R.at > (d < 70 ? 15000 : 45000) && performance.now() - this.at > 9000) { this.at = performance.now(); R.load(); } const A = this.stand || []; A.forEach(({ l, p }, i) => { const t = (this.tags[i] ||= new Tag(g.scene)); t.price(fmtMoney(this.worth(l)), l.mine ? L('your advert', 'senin ilanın') : l.seller, l.kind === 'auction' ? '#8a4b12' : l.mine ? '#31648f' : '#1f7a4c'); t.at(p[0], p[1] + 2.35, p[2], cam, 0.85, 75); }); for (let i = A.length; i < this.tags.length; i++) this.tags[i].s.visible = false; if ((this.t -= dt) > 0) return; this.t = 1; this.board(S, A.length);
  }
  board(S, n) {
    const V = this.live, on = V.st === 'ok', here = V.place === 'pazar' ? V.others.size + 1 : V.cards ? [...V.cards.values()].filter((c) => c.c === 'pazar').length : 0, R = this.R, k = `${n}|${on}|${here}|${!!R}|${lang.cur}`; if (this.k === k) return; this.k = k; if (!this.m) { const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const t = new THREE.CanvasTexture(c); t.own = true; t.colorSpace = THREE.SRGBColorSpace; this.m = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 4.14), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: new THREE.Color(1.1, 1.1, 1.1) })); this.m.position.set(S.board[0], S.board[1], S.board[2]); this.m.rotation.y = S.board[3]; this.g.scene.add(this.m); }
    const x = this.m.material.map.image.getContext('2d'), F = (p, w = 700) => `${w} ${p}px "Barlow Condensed", "Arial Narrow", sans-serif`; x.fillStyle = '#10231b'; x.fillRect(0, 0, 1024, 400); x.fillStyle = '#35c481'; x.fillRect(0, 0, 1024, 10); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.font = F(132); x.fillText('BÜYÜK PAZAR', 512, 150, 980); x.font = F(52, 600); x.fillStyle = '#9fe3c0'; x.fillText(L('ONE GALLERY FOR ALL TOWNS', 'BÜTÜN ŞEHİRLERİN ORTAK GALERİSİ'), 512, 222, 980); x.fillStyle = '#fff'; x.font = F(74);
    x.fillText(!R ? L('Players’ adverts: on the game’s website', 'Oyuncu ilanları oyunun kendi sitesinde') : `${n} ${L('adverts', 'ilan')}${on ? `   ·   ${here} ${L('players', 'oyuncu')}` : ''}`, 512, 330, 960); this.m.material.map.needsUpdate = true;
  }
  // The card that opens when the player stands beside a car.
  about(w) {
    const l = this.advert(+w.k.slice(2)); if (!l) return null; const c = l.car, g = this.g, auc = l.kind === 'auction', dis = g.real.busy ? 'disabled' : ''; return { id: c.id, look: c.look, up: c.up, who: l.seller, real: true, kind: 'ad', km: c.dist / 1000, cond: c.cond, price: this.worth(l), act: () => (l.mine ? `<button data-a="lv:ads:mine">${L('My adverts', 'İlanlarım')}</button>` : `${auc ? '' : `<button class="cta" data-a="lv:buy:${l.id}" ${dis || (g.save.data.money < l.price ? 'disabled' : '')}>${L('Buy', 'Satın al')} ${fmtMoney(l.price)}</button>`}<button ${auc ? 'class="cta"' : ''} data-a="lv:ads:buy">${auc ? L('Bid', 'Teklif ver') : L('Make an offer', 'Teklif ver')}</button>`) };
  }
}
