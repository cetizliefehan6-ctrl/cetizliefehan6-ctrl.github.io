// The detailed cars on screen: loading, doors and lids, lamps, wheels, bolt-on parts, damage, and the driver's seat.
import * as THREE from 'three';
import { canQuad, pipesOf, tipGeo } from './exhaust.js';
import { TIPS } from './tampon/kimlik.js';
import { buildTampon, cutTexture, fillCut, inCut, tamponOk, tamponReady } from './tampon/index.js';
import { SHAPE, UI3D } from './carData.js';
import { CODE, cutDepth, cutting, fetchCar, glassMaterials, glowMaterial, paintMaterial, sharedUniforms, uberMaterial } from './carAssets.js';
import { DIAL_NEW } from './arrivals.js';
import { angle, faceOf, track } from './cluster.js';
import { lampRow } from './lambalar.js';
import { PAGES } from './trip.js';
import { TIP_COLORS, chainGeo, buildFront, buildKit, buildRear, buildSkirts, buildSpoiler, buildTips } from './bolton.js';
import { lean, straight, tidy, width } from './lastik/egri.js';
import { KIND, bare, rubber, seat, tyre } from './lastik/index.js';
import { JANT, jant } from './lastik/jant.js';
import { EXTRA, FIN, RIM_SRC } from './customization.js';
import { Emblem } from './emblem.js';
import { PLACE } from './emblemData.js';
import { VEHICLES, lang } from './config.js';
import { standIn } from './trafficModels.js';
import { canvas, plateTexture } from './textures.js';
import { clamp, clamp01, damp, lerp } from './util.js';

export const OPENINGS = ['FL', 'FR', 'RL', 'RR', 'hood', 'trunk', 'roof', 'wFL', 'wFR', 'wRL', 'wRR'];
// A light copy of a loaded geometry: same buffers, its own draw range. Copies are kept with the file they came from.
function shell(p, lod) { let g = (p.pool ||= []).pop(); if (!g) { g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(p.geo.index); g.boundingSphere = p.geo.boundingSphere; g.src = p; } g.setDrawRange(...p.lod[lod]); return g; }
function release(g) { if (g.src && !g.own) g.src.pool.push(g); else g.dispose(); }
const V3 = (a) => new THREE.Vector3(...a);

/* ---------- doors, lids and windows ---------- */
export class Panels {
  constructor(car) { this.car = car; this.pos = {}; this.want = {}; for (const k of OPENINGS) this.pos[k] = this.want[k] = 0; this.four = car.S.doors === 4; this.wing = 0; }
  get open() { return OPENINGS.some((k) => this.pos[k] > 0); }
  set(k, v) { this.want[k] = v; } toggle(k) { this.want[k] = this.want[k] > 0.5 ? 0 : 1; return this.want[k]; }
  has(k) { return this.car.S.bike ? false : k === 'roof' ? !!this.car.S.sun : this.four || !(k === 'RL' || k === 'RR' || k === 'wRL' || k === 'wRR'); }
  snap() { for (const k of OPENINGS) this.pos[k] = this.want[k]; this.pose(); }
  update(dt) {
    let mv = false; for (const k of OPENINGS) { if (!this.has(k)) this.want[k] = 0; const w = this.want[k], sp = k[0] === 'w' ? 1.1 : 0.8, d = w - this.pos[k]; if (!d) continue; mv = true; this.pos[k] = Math.abs(d) < 0.004 ? w : k[0] === 'w' || k === 'roof' ? this.pos[k] + clamp(d, -sp * dt, sp * dt) : damp(this.pos[k], w, 5.5, dt); } if (mv) this.pose();
  }
  pose() {
    const P = this.car.hinge, S = this.car.S, p = this.pos; if (!P) return; for (const [n, s] of [['FL', -1], ['RL', -1], ['FR', 1], ['RR', 1]]) if (P[n]) { if (S.wing && n[0] === 'F') P[n].rotation.set(-p[n] * S.wing[1], s * p[n] * S.wing[2], 0); else if (S.gull && n[0] === 'F') P[n].rotation.z = s * p[n] * S.gull[1]; else P[n].rotation.y = s * p[n] * (n[0] === 'F' ? 1.08 : 1.15); // wing: a door that lifts forwards and up; gull: one hinged along the roof
      const w = p['w' + n], d = S.win[n]; for (const m of this.car.win[n]) { m.visible = w < 0.985; if (d) m.position.set(m.userData.x + d[0] * w, m.userData.y - d[1] * w, m.userData.z); } }
    if (P.hood) P.hood.rotation.x = p.hood * 0.95; if (P.trunk) { if (S.tside) P.trunk.rotation.y = p.trunk * 1.6; else P.trunk.rotation.x = -p.trunk * S.lift; } if (P.roof) P.roof.position.set(0, Math.min(1, p.roof * 5) * 0.022, p.roof * S.sun); this.car.airy = Math.max(p.FL, p.FR, p.RL, p.RR); this.car.cabLight();
  }
}

/* ---------- the car ---------- */
export class CarModel {
  constructor(id, look, opt = {}) {
    this.id = id; this.s = VEHICLES[id]; const S = (this.S = this.B = SHAPE[id]); this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body); this.axF = S.axF; this.axR = S.axR; this.pipes = pipesOf(id); this.level = opt.lod ?? 1; this.off = 0; this.inside = false; this.ready = false; this.waiting = []; this.dents = []; this.list = []; this.blinkT = 0; this.wipeT = 0; this.wipe = 0;
    const U = (this.U = sharedUniforms()); this.paint = paintMaterial(U); U.uPC.value = this.paint.color; this.glass = glassMaterials(U); this.plain = uberMaterial(U, null); this.tex = new Map(); this.extra = {}; this.win = { FL: [], FR: [], RL: [], RR: [] }; this.wipers = [];
    this.mount();
    this.led = new THREE.Mesh(new THREE.PlaneGeometry(S.wid * 2.1, S.len * 1.32).rotateX(-Math.PI / 2), glowMaterial()); this.led.position.y = 0.03; this.led.renderOrder = 4; this.group.add(this.led);
    this.panels = new Panels(this); this.still = this.stand0(id, look); this.group.add(this.still.group); this.apply(look);
    /* the car shows itself whole: body, rims and steering wheel together */ const own = fetchCar(id, opt.onP).p, rest = [RIM_SRC(look.rim, id) + '-wheel', id + '-steer'].map((n) => fetchCar(n).p.catch(() => null)); this.loaded = Promise.all([own, ...rest]).then(([d]) => { if (!this.gone) this.fill(d); }).catch((e) => { console.warn('car', id, e.message); this.failed = true; });
  }
  // The plain shape that stands in until the detailed file has arrived.
  stand0(id, look) { return standIn(id, look); }
  mount() {
    const S = this.S; this.wheels = []; for (const f of [1, 0]) for (const sd of [-1, 1]) { const pivot = new THREE.Group(), spin = new THREE.Group(), side = new THREE.Group(), cal = new THREE.Group(); if (sd > 0) { side.rotation.y = Math.PI; cal.scale.x = -1; } side.rotation.z = -lean(this.id, !f); side.add(spin); pivot.add(side, cal); const r = f ? S.rF : S.rR; pivot.position.set((sd * (f ? S.trF : S.trR)) / 2, r, -(f ? S.axF : S.axR)); this.group.add(pivot); this.wheels.push({ pivot, spin, side, cal, sd, f, dy: r - this.s.wheelR }); }
  }
  // Calls back once the detailed car is on screen, or at once when it already is.
  then(f) { if (this.ready) f(this); else this.waiting.push(f); }
  mat(grp, mats) { return grp === 'paint' ? this.paint : this.glass[grp] || (grp.startsWith('t:') ? this.texOf(mats[grp]) : this.plain); }
  // Two cars can use the same group name for different pictures, so textured materials are kept per picture set.
  texOf(t) { let m = this.tex.get(t); if (!m) this.tex.set(t, (m = uberMaterial(this.U, t))); return m; }
  add(p, mats, to) {
    const m = new THREE.Mesh(shell(p, this.lod), this.mat(p.grp, mats)), see = !!this.glass[p.grp]; m.castShadow = !see; m.receiveShadow = !see; m.renderOrder = -20; /* the car stands before everything else: drawn first, it spares the card all that lies behind it */ if (see) m.renderOrder = 5; else if (mats[p.grp]?.alpha === 'BLEND') { m.renderOrder = 2; m.castShadow = false; }
    // Shadows are drawn from the lightest version.
    if (!see) { m.onBeforeShadow = (r, o, c, sc, g) => { if (g.src) g.setDrawRange(...g.src.lod[2]); }; m.onAfterShadow = (r, o, c, sc, g) => { if (g.src) g.setDrawRange(...g.src.lod[this.lodOf(m)]); }; } m.name = `${p.part}/${p.grp}`; m.outer = see || p.grp === 'paint' ? 1 : 0; m.lid = /^(hood|trunk)$/.test(p.part); to.add(m); this.list.push(m); return m;
  }
  get lod() { return Math.min(2, this.inside ? Math.min(this.level, 1) : this.level + this.off); }
  // level: 0 full detail, 1 medium, 2 light. off is added when the camera is far away.
  detail(level, off = 0) { if (level === this.level && off === this.off) return; const a = this.lod, b = this.off; this.level = level; this.off = off; this.emb?.show(off < 1); if (this.lod !== a || b !== off) this.redraw(); }
  // The car one drives (`close`) keeps its sheet metal and glass one step finer than the rest, and its lids always: simplified, they leave small gaps round the lamps through which the inside shows. Not where that would be very heavy.
  lodOf(m) { const l = this.lod; if (!l || !this.close || this.off) return l; const L = m.geometry.src?.lod; if (m.lid && L && L[l - 1][1] < 42000) return l - 1; if (l < 2 || !m.outer) return l; this.skin ??= this.list.reduce((n, q) => n + (q.outer && q.geometry.src ? q.geometry.src.lod[1][1] : 0), 0) < 90000; return this.skin ? 1 : l; }
  redraw() { for (const m of this.list) { const g = m.geometry; if (g.src) g.setDrawRange(...g.src.lod[this.lodOf(m)]); } }
  fill(d) {
    const S = this.S, H = (this.hinge = {}), root = this.body, wy = S.wing?.[0] || S.gull?.[0] || 0, at = { FL: [S.hinge.FL[0], wy, S.hinge.FL[1]], FR: [-S.hinge.FL[0], wy, S.hinge.FL[1]], ...(S.hinge.RL ? { RL: [S.hinge.RL[0], 0, S.hinge.RL[1]], RR: [-S.hinge.RL[0], 0, S.hinge.RL[1]] } : {}), hood: [0, ...S.hinge.hood], trunk: S.tside ? S.hinge.trunk : [0, ...S.hinge.trunk], roof: [0, 0, 0], ...(S.pop ? { popL: [0, S.pop[0], S.pop[1]], popR: [0, S.pop[0], S.pop[1]] } : {}) }; this.at = at; if (S.pop) { this.popT = 0; this.popW = 0; } this.mats = d.mats;
    for (const n in at) { const o = new THREE.Group(); o.position.set(...at[n]); root.add(o); H[n] = o; } this.hang = (n, m) => { const h = at[n]; if (!h) { root.add(m); return m; } m.position.set(-h[0], -h[1], -h[2]); H[n].add(m); return m; };
    const wipe = {}; for (const p of d.parts) {
      const n = p.part; if (n === 'cF' || n === 'cR') { for (const w of this.wheels) if (w.f === (n === 'cF' ? 1 : 0)) { const m = this.add(p, d.mats, w.cal); m.position.set((w.f ? S.trF : S.trR) / 2, -(w.f ? S.rF : S.rR), w.f ? S.axF : S.axR); } continue; }
      if (n[0] === 'w' && n.length === 2 && S.wipe) { const i = +n[1] || 0, q = S.wipe[i]; if (!wipe[i]) { wipe[i] = new THREE.Group(); wipe[i].position.set(...q.p); root.add(wipe[i]); this.wipers[i] = { m: wipe[i], n: V3(q.n), s: q.s }; } const m = this.add(p, d.mats, wipe[i]); m.position.set(-q.p[0], -q.p[1], -q.p[2]); continue; }
      if (n === 'wing') { if (!this.wing) { this.wing = new THREE.Group(); this.hang('trunk', this.wing); } this.add(p, d.mats, this.wing); continue; }
      const m = this.add(p, d.mats, root); if (at[n]) { this.hang(n, m); if (p.grp === 'glass' && this.win[n]) { m.userData = { x: m.position.x, y: m.position.y, z: m.position.z }; this.win[n].push(m); } }
    }
    this.col = new THREE.Group(); this.col.position.set(...S.steer.c); this.axis = V3(S.steer.n); root.add(this.col); this.still.dispose(); this.still = null; if (S.pop) { H.popL.rotation.x = H.popR.rotation.x = S.pop[2]; } this.ready = true; const l = this.look; this.look = null; this.apply(l); this.panels.pose(); this.setInside(this.inside); for (const q of this.dents) this.press(...q); for (const f of this.waiting) f(this); this.waiting.length = 0;
  }
  // Our own badges: front, rear, steering wheel and the four hubs.
  badge(force = false) { if (!this.ready || !this.look || this.gone) return; const l = this.look; this.rimSrc = RIM_SRC(l.rim, this.id); this.steerSrc = this.id; (this.emb ||= new Emblem()).fit(this, l, force); this.emb.show(this.off < 1); }
  steerOf(src) { return SHAPE[src]?.steer; }
  capOf(src, f) { const k = this.capK?.[f]; return k?.src === src ? k : null; }

  /* ---------- appearance ---------- */
  // Recolours one kind of surface. An empty colour restores the factory look. lum is the average brightness of a textured original.
  tint(code, hex, rough = 0.3, metal = 0.5, lum = 0) { const t = this.U.uTint.value[code], p = this.U.uTintP.value[code]; if (!hex) { t.set(0, 0, 0, 0); return; } const c = (this._c ||= new THREE.Color()).set(hex); t.set(c.r, c.g, c.b, lum ? 0.65 / (6 * lum) : 1); p.set(rough, metal); }
  piece(key, made, parent = 'body') {
    const o = this.extra[key]; if (o) { o.removeFromParent(); o.geometry.dispose(); this.extra[key] = null; } if (!made) return null; const [g, kind] = made, n = g.attributes.position.count, C = new Uint8Array(n * 4), D = new Uint8Array(n * 4), c = g.attributes.color, k = { paint: [255, 80, 80, 0], carbon: [6, 60, 60, CODE.carbon], chrome: [214, 255, 30, 0], tips: [214, 255, 34, CODE.tip] }[kind]; for (let i = 0; i < n; i++) { const w = c ? c.getX(i) : 1, v = Math.round(k[0] * (w < 0.5 ? 0.06 : 1)); C.set([v, v, v, 225], i * 4); D.set([w < 0.5 ? 0 : k[1], w < 0.5 ? 200 : k[2], w < 0.5 ? 0 : k[3] * 8, 0], i * 4); } g.setAttribute('vcol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('vdat', new THREE.BufferAttribute(D, 4, true)); g.deleteAttribute('color'); g.deleteAttribute('aux');
    const m = new THREE.Mesh(g, kind === 'paint' ? this.paint : this.plain); m.castShadow = m.receiveShadow = true; if (parent === 'body' || !this.hang) this.body.add(m); else this.hang(parent, m); this.extra[key] = m; return m;
  }
  apply(look) {
    look = { ...EXTRA(this.id), ...look }; const prev = this.look, S = this.S, U = this.U, L = S.lum || {}, ch = (...k) => !prev || k.some((q) => prev[q] !== look[q]); this.look = { ...look };
    const f = FIN[look.finish] || FIN.metallic, p = this.paint, h = {}; p.color.set(look.paint); p.metalness = f[0]; p.roughness = f[1]; p.clearcoat = f[2]; p.clearcoatRoughness = f[3]; p.color.getHSL(h); U.uFlake.value = f[4]; if (look.finish === 'pearl') U.uPearl.value.setHSL((h.h + 0.16) % 1, 0.75, 0.42); else U.uPearl.value.setRGB(0, 0, 0); U.uStripe.value = look.stripe; U.uStripeC.value.set(look.stripeColor); this.still?.paint(look.paint);
    this.tintGlass(); const flat = ['#f0f0ee', '#a11c25'].includes(look.rimColor), rs = SHAPE[RIM_SRC(look.rim, this.id)]; this.tint(CODE.rim, look.rimColor, flat ? 0.35 : 0.22, flat ? 0.2 : 0.95, rs.lum?.[CODE.rim]); this.tint(CODE.cal, look.caliper, 0.3, 0.1, L[CODE.cal]); this.tint(CODE.seat, look.seat, 0.58, 0, L[CODE.seat]); this.tint(CODE.trim, { sport: '#17181b', wood: '#5a2f16', carbon: '#101114' }[look.dash], { sport: 0.92, wood: 0.24, carbon: 0.2 }[look.dash], look.dash === 'carbon' ? 0.3 : 0, L[CODE.trim]);
    { const q = TIP_COLORS[look.exhaust]; this.tint(CODE.tip, q?.[0], q?.[1], q?.[2], L[CODE.tip]); } { const q = { chrome: ['#d5d8da', 0.14, 1], black: ['#0c0d0e', 0.2, 0.4], body: [look.paint, 0.3, 0.4], red: ['#c21a22', 0.3, 0.4] }[look.grille]; this.tint(CODE.grille, q?.[0], q?.[1], q?.[2]); } { const q = { black: ['#0d0e10', 0.25, 0.2], carbon: ['#121417', 0.18, 0.3], chrome: ['#d5d8da', 0.08, 1] }[look.mirror]; this.tint(CODE.skin, q?.[0], q?.[1], q?.[2]); }
    U.uAmb.value.set(look.ambient).multiplyScalar(1.6); this.ledC = look.led ? new THREE.Color(look.led) : null; if (!look.led) this.led.material.uniforms.c.value.setRGB(0, 0, 0); this.headC = new THREE.Color(look.headlight); U.uHeadCol.value.copy(this.headC); if (!this.ready) return;
    if (ch('ex', 'exhaust')) this.piece('pipe', look.ex?.tip && tipGeo(this.id, look.ex.tip, look.exhaust === 'quad')); this.tampons(ch); if (ch('bumperF', 'tamF')) this.piece('front', !look.tamF && look.bumperF && buildFront(this.id, look.bumperF)); if (ch('bumperR', 'tamR')) this.piece('rear', !look.tamR && look.bumperR && buildRear(this.id, look.bumperR)); if (ch('skirt')) this.piece('skirt', look.skirt && buildSkirts(this.id, look.skirt)); if (ch('kit', 'tamF', 'tamR')) this.piece('kit', look.kit && [buildKit(this.id, !look.tamF, !look.tamR), 'carbon']); if (ch('spoiler')) this.piece('spoiler', look.spoiler !== 'none' && buildSpoiler(this.id, look.spoiler), S.roofed && S.tside ? 'body' : 'trunk'); if (ch('exhaust')) { const q = look.exhaust === 'quad' && canQuad(this.id); this.piece('tips', q && [buildTips(this.id), 'tips']); this.pipes = pipesOf(this.id, q); }
    if (ch('rim', 'wheelSize', 'tireW', 'tireType')) this.fitWheels(); if (ch('steer')) this.fitSteering(); if (ch('plate', 'plateText')) this.plates(); this.badge();
  }
  // Real bumpers: the factory one is left out and our own, built for this car, is put on.
  tampons(ch) {
    const l = this.look; if (!l.tamF && !l.tamR && !this.tam) return; if (!tamponReady(() => { if (!this.gone && this.ready) { this.tamDone = null; this.tampons(() => true); this.plates(); this.badge(true); } })) return; const T = (this.tam ||= { F: null, R: null }), U = this.U; let any = false, plate = false;
    for (const e of ['F', 'R']) {
      const n = tamponOk(this.id, l['tam' + e], e), P = this.S.plate[e], own = P && !P[3] && inCut(this.id, e, 0, P[0]), tips = e === 'R' ? this.tipBoxes() : null, key = n ? `${n}|${tips ? JSON.stringify(tips) : ''}` : ''; any ||= !!n; if ((T[e]?.key || '') === key) continue; plate = true; for (const m of T[e]?.m || []) { m.removeFromParent(); const i = this.list.indexOf(m); if (i >= 0) this.list.splice(i, 1); m.geometry.dispose(); } T[e] = null; const q = U['uCut' + e].value; if (!n) { q.set(0, 0, 0, 0); continue; }
      const b = buildTampon(this.id, e, n, { plate: own, tips }); T[e] = { key, plate: b.plate, m: [] }; for (const [p, grp, mat] of [[b.paint, 'paint', this.paint], [b.rest, 'solid', this.plain]]) if (p) { const m = this.add({ ...p, part: 'body', grp }, this.mats, this.body); m.material = mat; m.userData.tam = true; T[e].m.push(m); } U.uCutT.value ||= cutTexture(); q.set(...fillCut(U.uCutT.value, this.id, e));
    }
    for (const m of [this.paint, this.plain, ...Object.values(this.glass), ...this.tex.values()]) cutting(m, any); this.cutOn = any; if (any) this.cutD ||= cutDepth(U); for (const m of this.list) if (/^(body|hood|trunk|popL|popR)\//.test(m.name) && !m.userData.tam) m.customDepthMaterial = any && m.castShadow ? this.cutD : undefined; if (plate) this.plates();
  }
  // Room the exhaust needs in a new rear bumper, with the tips that are fitted.
  tipBoxes() { const l = this.look, k = l.ex?.tip || 0, g = k ? { 1: 0.004, 2: 0.01, 3: 0.018, 4: 0.012, 5: 0.007 }[k] : 0, B = (TIPS[this.id] || []).map((b) => [b[0] - g, b[1] + g, b[2] - g, b[3] + g]); if (l.exhaust === 'quad' && canQuad(this.id)) for (const p of pipesOf(this.id, true).slice(-2)) { const i = B.findIndex((b) => (b[0] + b[1]) * p.x > 0), r = p.r + g; if (i >= 0) B[i] = [Math.min(B[i][0], p.x - r), Math.max(B[i][1], p.x + r), Math.min(B[i][2], p.y - r), Math.max(B[i][3], p.y + r)]; } return B; }
  tintGlass() { const t = this.look.tint; this.glass.glass.opacity = this.inside ? 0.06 + t * 0.12 : t; this.glass.glass.roughness = 0.04; }
  plates() {
    const l = this.look, t = plateTexture(l.plateText, l.plate); this.plateT?.dispose(); this.plateT = t; if (!this.plateM) { this.plateM = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide }); for (const k of ['F', 'R']) { const q = this.S.plate[k]; if (!q) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.11, 0.006), [0, 0, 0, 0, 1, 0].map((i) => (i ? this.plateM : (this.edgeM ||= new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.6 }))))); const o = new THREE.Group(); m.rotation.set(k === 'F' ? q[2] : -q[2], k === 'F' ? Math.PI : 0, 0, 'YXZ'); m.position.set(0, q[0], q[1]); m.castShadow = true; o.add(m); o.userData.k = k; if (q[3]) this.hang(q[3], o); else this.body.add(o); (this.plateO ||= []).push(o); } }
    for (const o of this.plateO || []) { const k = o.userData.k, q = this.S.plate[k], T = this.tam?.[k], m = o.children[0], w = T && !q[3] && inCut(this.id, k, 0, q[0]) ? T.plate : 0; o.visible = w !== null; m.position.set(0, w ? w[0] : q[0], w ? w[1] : q[1]); m.rotation.x = w ? 0 : k === 'F' ? q[2] : -q[2]; }
    this.plateM.map = this.plateM.emissiveMap = t; this.plateM.emissive.set('#ffffff'); this.plateM.emissiveIntensity = 0; this.plateM.needsUpdate = true;
  }
  // Fits any of the wheel sets to this car: tyre diameter and width follow the car, the rim keeps its own shape.
  fitWheels() {
    const l = this.look, src = RIM_SRC(l.rim, this.id), tok = (this.wTok = (this.wTok || 0) + 1); fetchCar(src + '-wheel').p.then((d) => {
      if (this.gone || tok !== this.wTok) return; this.clearWheels(); if (JANT[l.rim]) { this.ownRims(l); return; } const S = this.S, A = SHAPE[src], two = d.parts.some((p) => p.part === 'wR'), size = [0.94, 1, 1.05][l.wheelSize], tw = [0.92, 1, 1.09][l.tireW];
      for (const f of [1, 0]) {
        const rear = !f && two, c = A[rear ? 'cwR' : 'cwF'], R0 = rear ? A.rR : A.rF, w0 = width(src, rear, rear ? A.wR : A.wF), R = f ? S.rF : S.rR, w = width(this.id, !f, f ? S.wF : S.wR) * tw, b0 = A.rim * R0, b1 = clamp(A.rim * size, 0.6, 0.9) * R, geos = [], K = KIND[l.tireType], cuts = [], cap = PLACE[src]?.[rear ? 'WR' : 'WF']; (this.capK ||= {})[f] = cap && { src, x: (cap[0] / w0) * w, r: (cap[1] / b0) * b1, s: cap[2] }; for (const p of d.parts) if (p.part === (rear ? 'wR' : 'wF')) {
          straight(p, src, rear, c); tidy(p, c, R0, w0);
          const g = shell(p, this.lod), P = p.geo.attributes.position, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.array[i * 3] - c[0], y = P.array[i * 3 + 1] - c[1], z = P.array[i * 3 + 2] - c[2], r = Math.hypot(y, z) || 1e-6, q = (r <= b0 ? (r / b0) * b1 : b1 + ((r - b0) / (R0 - b0)) * (R - b1)) / r; a[i * 3] = (x / w0) * w; a[i * 3 + 1] = y * q; a[i * 3 + 2] = z * q; } const n = new THREE.BufferGeometry(); for (const k in p.geo.attributes) n.setAttribute(k, p.geo.attributes[k]); n.setAttribute('position', new THREE.BufferAttribute(a, 3)); n.setAttribute('whl', new THREE.BufferAttribute(new Uint8Array(P.count * 4).fill(1), 4)); const B = K ? bare(p, c, b0, w0) : null; n.setIndex(B ? B.ix : p.geo.index); n.src = B || p; n.own = true; if (B) cuts.push(B); n.setDrawRange(...n.src.lod[this.lod]); n.computeBoundingSphere(); release(g); geos.push([p, n]);
        }
        for (const q of this.wheels) if (q.f === f) for (const [p, n] of geos) { const m = this.add(p, d.mats, q.spin); release(m.geometry); m.geometry = n; this.wm.push(m); }
        this.wg.push(...geos.map((q) => q[1])); if (K) { const q = seat(cuts, b0, R0, w0), r = q.seat; this.shoe(l.tireType, f, { R, b: r <= b0 ? (r / b0) * b1 : b1 + ((r - b0) / (R0 - b0)) * (R - b1), x0: (q.x0 / w0) * w, x1: (q.x1 / w0) * w, K }); }
      } this.badge(true); for (const f of this.waiting2 || []) f(this);
    }).catch((e) => console.warn('wheel', src, e.message));
  }
  // One of our own designs: built to the measures of this car, with the brake disc where its caliper grips.
  ownRims(l) {
    const S = this.S, size = [0.94, 1, 1.05][l.wheelSize], tw = [0.92, 1, 1.09][l.tireW], kind = KIND[l.tireType] ? l.tireType : 'road'; for (const f of [1, 0]) {
      const R = f ? S.rF : S.rR, w0 = width(this.id, !f, f ? S.wF : S.wR), w = w0 * tw, b = clamp(S.rim * size, 0.6, 0.9) * R, cap = PLACE[this.id]?.[f ? 'WF' : 'WR'] || PLACE[this.id]?.WF, J = jant(l.rim, { b, w, h: cap ? cap[0] : w * 0.25, disc: this.grip(f) }); J.geo.setDrawRange(...J.geo.src.lod[this.lod]); (this.capK ||= {})[f] = { src: this.id, x: J.cap.x, r: J.cap.r, s: 0.003 };
      for (const q of this.wheels) if (q.f === f) { const m = new THREE.Mesh(J.geo, this.plain); m.name = 'wF/solid'; m.renderOrder = -20; m.castShadow = m.receiveShadow = true; q.spin.add(m); this.list.push(m); this.wm.push(m); } this.wg.push(J.geo); this.shoe(kind, f, { R, b: b * 1.002, x0: -w * 0.5, x1: w * 0.5, K: KIND[kind] });
    } this.badge(true); for (const f of this.waiting2 || []) f(this);
  }
  // Where the caliper of an axle sits, seen from the middle of the wheel.
  grip(f) { const q = this.wheels.find((w) => w.f === f && w.sd < 0), b = new THREE.Box3(), t = new THREE.Box3(); let r = 0; if (!q) return null; for (const m of q.cal.children) { const P = m.geometry?.attributes.position; if (!P || !/^c[FR]\//.test(m.name)) continue; t.setFromBufferAttribute(P).translate(m.position); b.union(t); for (let i = 0; i < P.count; i += 3) r = Math.max(r, Math.hypot(P.getY(i) + m.position.y, P.getZ(i) + m.position.z)); } return b.isEmpty() ? null : { x: (b.min.x + b.max.x) / 2, r: r * 0.97 }; }
  // Puts a tyre of the chosen kind on the two wheels of an axle. Treads with a direction get their mirror image on the right.
  shoe(kind, f, o) {
    const M = rubber(kind, this.level > 0), T = [tyre(o), o.K.turn ? tyre({ ...o, flip: true }) : null]; for (const q of this.wheels) if (q.f === f) { const t = (q.sd > 0 && T[1]) || T[0]; for (const k of ['tread', 'wall']) { const m = new THREE.Mesh(t[k], this.texOf(M[k])); m.name = `wF/tyre-${k}`; m.renderOrder = -20; m.castShadow = k === 'tread'; m.receiveShadow = true; t[k].setDrawRange(...t[k].src.lod[this.lod]); q.spin.add(m); this.list.push(m); this.wm.push(m); } }
    for (const t of T) if (t) this.wg.push(t.tread, t.wall);
  }
  // Fits snow chains to the driven wheels: 'fwd', 'rwd' or 'awd'; null takes them off.
  chains(drive) { this.chainOn = drive || null; for (const m of this.cm || []) { m.removeFromParent(); } for (const g of this.cg || []) g.dispose(); this.cm = []; this.cg = []; if (!drive || !this.wheels?.length) return; const S = this.S, k = [0.92, 1, 1.09][this.look?.tireW ?? 1]; for (const f of [1, 0]) { if ((drive === 'fwd' && !f) || (drive === 'rwd' && f)) continue; const g = chainGeo(f ? S.rF : S.rR, (f ? S.wF : S.wR) * k); this.cg.push(g); for (const q of this.wheels) if (q.f === f) { const m = new THREE.Mesh(g, (this.chainM ||= new THREE.MeshStandardMaterial({ color: '#aab0b4', metalness: 0.85, roughness: 0.42 }))); m.castShadow = true; q.spin.add(m); this.cm.push(m); } } }
  clearWheels() { for (const m of this.wm || []) { m.removeFromParent(); const i = this.list.indexOf(m); if (i >= 0) this.list.splice(i, 1); } for (const g of this.wg || []) g.dispose(); this.wm = []; this.wg = []; }
  // The factory steering wheel or one from any other car, on the measured column.
  fitSteering() {
    const src = this.id, tok = (this.sTok = (this.sTok || 0) + 1); fetchCar(src + '-steer').p.then((d) => {
      if (this.gone || tok !== this.sTok) return; for (const m of this.sm || []) { m.removeFromParent(); this.list.splice(this.list.indexOf(m), 1); release(m.geometry); } const A = SHAPE[src].steer, S = this.S.steer, k = S.r / A.r, q = new THREE.Quaternion().setFromUnitVectors(V3(A.n), V3(S.n)), o = this.colO || (this.colO = new THREE.Group()); o.scale.setScalar(k); o.quaternion.copy(q); this.col.add(o); this.sm = d.parts.map((p) => { const m = this.add(p, d.mats, o); m.position.set(-A.c[0], -A.c[1], -A.c[2]); return m; }); this.badge(true); for (const f of this.waiting2 || []) f(this);
    }).catch((e) => console.warn('steer', src, e.message));
  }
  // Daylight reaches the seats through an open door.
  cabLight() { this.U.uCab.value = this.inside ? 1 : 0.6 * (this.airy || 0); }
  turn(a) { if (this.col) this.col.quaternion.setFromAxisAngle(this.axis, a); }
  // The view from the driver's seat: lighter glass, brighter cabin, no exhaustive outside.
  // From the driver's seat no wheel of the own car can be seen, so none is drawn.
  setInside(on) { this.inside = on; this.cabLight(); if (this.look) this.tintGlass(); this.redraw(); for (const w of this.wheels) w.pivot.visible = !on; }

  /* ---------- state ---------- */
  // Coats of dust and mud plus lacquer wear, all 0 to 1.
  grime(dust, mud, wear, snow = 0) { const u = this.U; u.uSnowC.value = snow; u.uDust.value = dust; u.uMud.value = mud; u.uWear.value = wear; }
  // Lamp levels: head 0-2, tail lamps, brake, reverse, indicators.
  lights({ head = 0, brake = 0, rev = false, left = false, right = false, night = 0, dt = 0.016, broken = false }) {
    this.blinkT += dt; if (this.popW !== undefined && this.hinge?.popL) { this.popW = head ? 1 : 0; const d = this.popW - this.popT; if (d || !this.popSet) { this.popT += clamp(d, -dt * 1.7, dt * 1.7); const k = this.popT * this.popT * (3 - 2 * this.popT), a = this.S.pop[2] * (1 - k); this.hinge.popL.rotation.x = this.hinge.popR.rotation.x = a; this.popSet = true; } } const on = this.blinkT % 0.8 < 0.42, A = this.U.uLampA.value, B = this.U.uLampB.value; A.set(head ? 6.5 * (broken ? 0.35 : 1) : 0, head ? 3 : 1.1, head ? 1.5 : 0.18, brake * 5); B.set(left && on ? 1 : 0, right && on ? 1 : 0, rev ? 2.6 : 0, 0); this.blinkOn = on && (left || right); this.U.uAmbY.value = 0.05 + night * 0.9; if (this.plateM) this.plateM.emissiveIntensity = head ? 0.09 * night : 0; if (this.ledC) this.led.material.uniforms.c.value.copy(this.ledC).multiplyScalar(0.12 + night * 1.1);
    if (this.wing) { const w = (this.wingK = damp(this.wingK || 0, this.fast ? 1 : 0, 2.2, dt)); this.wing.children.forEach((m) => { m.position.y = w * 0.035; m.position.z = w * 0.03; }); }
  }
  // The soft shade under the floor pan: gone as soon as the wheels leave the ground.
  shade(k) { this.led.material.uniforms.k.value = k; this.led.visible = k > 0.01 || !!this.ledC; }
  wheel(i, y, steer, spin) { const w = this.wheels[i]; w.pivot.position.y = y + w.dy; w.pivot.rotation.y = -steer; w.spin.rotation.x = w.sd > 0 ? spin : -spin; }
  // Tells the tyre shader where the hubs are and how far each tyre is pressed in. Call after the group has been placed.
  press4(ws) { const U = this.U, q = this.group.quaternion, p = this.group.position; U.uUpW.value.set(0, 1, 0).applyQuaternion(q); U.uHubR.value.set(this.S.rF, this.S.rF, this.S.rR, this.S.rR); const v = (this._h ||= new THREE.Vector3()); for (let i = 0; i < 4; i++) { v.copy(this.wheels[i].pivot.position).applyQuaternion(q).add(p); U.uHub.value[i].set(v.x, v.y, v.z, ws[i].hit ? ws[i].sag : 0); } }
  // Pushes nearby bodywork inwards and crumples its shading. Kept in a list so that a car still loading catches up.
  dent(p, dir, amt) { this.dents.push([{ ...p }, { ...dir }, amt]); if (this.dents.length > 40) this.dents.shift(); if (this.ready) this.press(p, dir, amt); }
  press(p, dir, amt) {
    const R = 0.42 + amt * 0.5; for (const m of this.list) {
      let g = m.geometry; if (!g.src || g.keep || /^(c[FR]|w[FR]|steer|rim[FR])\//.test(m.name)) continue; const s = g.boundingSphere; if (s && Math.hypot(s.center.x - p.x, s.center.y - p.y, s.center.z - p.z) > s.radius + R) continue; const O = g.src.geo.attributes.position.array, P0 = g.attributes.position.array, n = P0.length / 3, hit = []; for (let i = 0; i < n; i++) { const x = P0[i * 3] - p.x, z = P0[i * 3 + 2] - p.z; if (x > R || x < -R || z > R || z < -R) continue; const y = (P0[i * 3 + 1] - p.y) * 0.8, d = Math.sqrt(x * x + y * y + z * z); if (d <= R) hit.push(i, d); } if (!hit.length) continue;
      if (!g.own) { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.setAttribute('position', new THREE.BufferAttribute(P0.slice(), 3)); const N = g.attributes.normal, a = new Int8Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = N.getX(i) * 127; a[i * 4 + 1] = N.getY(i) * 127; a[i * 4 + 2] = N.getZ(i) * 127; } c.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, 4), 3, 0, true)); c.boundingSphere = g.boundingSphere; c.src = g.src; c.own = true; c.drawRange = { ...g.drawRange }; release(g); m.geometry = g = c; }
      const P = g.attributes.position, A = P.array, N = g.attributes.normal, c1 = (v) => clamp(v, -1, 1); for (let h = 0; h < hit.length; h += 2) { const i = hit[h], f = (1 - hit[h + 1] / R) ** 1.4 * amt * 0.27, ox = O[i * 3], oy = O[i * 3 + 1], oz = O[i * 3 + 2], q = 0.84 + Math.sin(ox * 9 + oy * 14 + oz * 7) * 0.16 + Math.sin(ox * 23 - oy * 19 + oz * 17) * 0.07; let nx = A[i * 3] + dir.x * f * q, ny = A[i * 3 + 1] + dir.y * f * q * 0.4 - f * 0.12, nz = A[i * 3 + 2] + dir.z * f * q; const dd = Math.hypot(nx - ox, ny - oy, nz - oz), mx = 0.14; if (dd > mx) { const k = mx / dd; nx = ox + (nx - ox) * k; ny = oy + (ny - oy) * k; nz = oz + (nz - oz) * k; } A[i * 3] = nx; A[i * 3 + 1] = ny; A[i * 3 + 2] = nz; const j = f * 1.5; N.setXYZ(i, c1(N.getX(i) + Math.sin(ox * 27 + oz * 19) * j), c1(N.getY(i) + Math.sin(oy * 31 + ox * 17) * j), c1(N.getZ(i) + Math.sin(oz * 25 + oy * 21) * j)); } P.needsUpdate = true; N.data.needsUpdate = true;
    }
  }
  repair() { this.dents.length = 0; for (const m of this.list) { const g = m.geometry; if (g.own && g.src && !g.keep && !(this.wg || []).includes(g)) { m.geometry = shell(g.src, this.lod); g.dispose(); } } }
  // A light copy for floor reflections.
  reflection() { const r = this.group.clone(true), used = []; r.traverse((o) => { o.castShadow = o.receiveShadow = false; if (o.geometry === this.led.geometry) o.visible = false; const p = o.geometry?.src; if (p && !o.geometry.keep && !(this.wg || []).includes(o.geometry)) { o.geometry = shell(p, 2); used.push(o.geometry); } }); r.free = () => { for (const g of used) release(g); used.length = 0; }; return r; }
  dispose() { this.gone = true; for (const k in this.tam || {}) for (const m of this.tam[k]?.m || []) { this.list.splice(this.list.indexOf(m), 1); m.geometry.dispose(); } this.U.uCutT.value?.dispose(); this.cutD?.dispose(); this.emb?.clear(); this.waiting.length = 0; this.still?.dispose(); this.clearWheels(); for (const m of this.list) release(m.geometry); for (const k in this.extra) this.extra[k]?.geometry.dispose(); this.led.geometry.dispose(); for (const o of this.plateO || []) o.children[0].geometry.dispose(); for (const m of [this.paint, this.plain, ...Object.values(this.glass), ...this.tex.values(), this.led.material, this.plateM, this.edgeM]) m?.dispose(); this.plateT?.dispose(); this.list.length = 0; }
}

/* ---------- the driver's seat ---------- */
const NUMS = [0, 0, 0, 0], TAU = Math.PI * 2, RAD = Math.PI / 180;
export const FONT = (p, w = 600) => `${w} ${p}px "Barlow Condensed", "Arial Narrow", sans-serif`;
export const screenTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
// A flat panel through three measured corners: top left, top right, bottom left. `lift` moves it towards the driver.
export function panel(q, mat, lift = 0.003, grow = 0) { const a = V3(q[0]), b = V3(q[1]), c = V3(q[2]), x = b.clone().sub(a), y = c.clone().sub(a), n = y.clone().cross(x).normalize(); a.addScaledVector(x, -grow).addScaledVector(y, -grow); x.multiplyScalar(1 + 2 * grow); y.multiplyScalar(1 + 2 * grow); a.addScaledVector(n, lift); const P = [a, a.clone().add(x), a.clone().add(y), a.clone().add(x).add(y)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => p.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute([n, n, n, n].flatMap((p) => p.toArray()), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); const m = new THREE.Mesh(g, mat); m.userData.size = [x.length(), y.length()]; return m; }
export class Cockpit {
  constructor(car, mirrorTex) {
    const g = (this.group = new THREE.Group()), S = car.S, U = (this.ui = UI3D[car.id]); this.car = car; this.eye = V3(S.eye); this.t = 0; this.beat = 0; this.vmax = { m3: 280, m340: 260, cls: 300, cayenne: 300, g63: 260, gls: 260, ...DIAL_NEW }[car.id] || 330; this.rmax = Math.ceil(car.s.red / 1000) + 1; this.needles = []; this.cv = [];
    const mk = (w, h) => { const [c, x] = canvas(w, h), t = screenTex(c); this.cv.push(t); return [c, x, t, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })]; };
    if (U.gauge) { [this.gc, this.gx, this.gt, this.gm] = mk(768, 288); this.dial = this.drawDial(); g.add(panel(U.gauge, this.gm)); }
    const disc = (d, i, n0, mat) => { // one round face out of a row of `n0` pictures
      const [c, a, b] = d.map(V3), up = a.clone().sub(c), rt = b.clone().sub(c), n = rt.clone().cross(up).normalize(), pos = [], uv = [], id = [], N = 40; up.multiplyScalar(1.06); rt.normalize().multiplyScalar(up.length()); for (let k = 0; k <= N; k++) { const q = k === 0 ? [0, 0] : [Math.cos((k / N) * TAU), Math.sin((k / N) * TAU)], p = c.clone().addScaledVector(rt, q[0]).addScaledVector(up, q[1]).addScaledVector(n, 0.003); pos.push(...p.toArray()); uv.push((i + 0.5 + q[0] * 0.49) / n0, 0.5 + q[1] * 0.49); if (k > 1) id.push(0, k - 1, k); } id.push(0, N, 1); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(id); g.add(new THREE.Mesh(o, mat)); };
    if (U.dials) { [this.gc, this.gx, this.gt, this.gm] = mk(768, 256); U.dials.forEach((d, i) => disc(d, i, 3, this.gm)); } // Three round instruments share one picture
    if (U.rounds) { const n = U.rounds.length, [c, x, t, m] = mk(256 * n, 256); this.rm = m; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; x.fillStyle = '#0a0b0d'; x.fillRect(0, 0, c.width, 256); U.rounds.forEach(([k, d], i) => { this.roundFace(x, 128 + i * 256, k); disc(d, i, n, m); }); }
    const hands = [...(U.needles || []), ...(U.rounds || []).map(([k, d]) => [k, d, [[0, 140], [k === 'speed' ? this.vmax : this.rmax, 400]]])];
    if (hands.length) { // Factory dials keep their printed faces and get moving needles
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.32, 0.16) }), hub = new THREE.MeshStandardMaterial({ color: '#0c0d0e', roughness: 0.4 }); for (const [k, d, map] of hands) { const [c, a, b] = d.map(V3), up = a.clone().sub(c), rt = b.clone().sub(c).normalize(), R = up.length(), n = rt.clone().cross(up).normalize(); up.normalize(); const o = new THREE.Group(), nd = new THREE.Mesh(new THREE.BoxGeometry(R * 1.02, R * 0.045, 0.0012).translate(R * 0.36, 0, 0.0022), mat), hb = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.13, R * 0.15, 0.004, 20).rotateX(Math.PI / 2), hub); hb.position.z = 0.003; const sp = new THREE.Group(); sp.add(nd); o.add(sp, hb); o.position.copy(c).addScaledVector(n, 0.002); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt, up, n)); g.add(o); this.needles.push([k, sp, map]); }
      if (U.digi) { [this.dc, this.dx, this.dt, this.dm] = mk(192, Math.round(192 * U.digi[3])); g.add(panel(U.digi, this.dm, 0.003)); } }
    { const p = panel(U.screen, null, 0.003), [w, h] = p.userData.size, W = w > h ? 512 : 384; [this.sc, this.sx, this.st, this.sm] = mk(W, Math.round((W * h) / w)); p.material = this.sm; g.add(p); } if (U.lower) { const p = panel(U.lower, null, 0.003), [w, h] = p.userData.size; [this.lc, this.lx, this.lt, this.lm] = mk(384, Math.round((384 * h) / w)); p.material = this.lm; g.add(p); }
    this.mirM = new THREE.MeshStandardMaterial({ color: '#cfd6da', metalness: 1, roughness: 0.05, side: THREE.DoubleSide }); this.mm = panel(U.mirror, this.mirM, 0.002); g.add(this.mm); this.setMirror(mirrorTex); g.visible = false; car.body.add(g);
  }
  // Switches between the live rear view and a plain reflective mirror when the graphics level changes.
  setMirror(t) { const uv = this.mm.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, t ? 1 - (i % 2) : i % 2); uv.needsUpdate = true; this.liveM?.dispose(); this.mm.material = t ? (this.liveM = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })) : this.mirM; }
  show(on) { this.group.visible = on; this.beat = 0; this.car.setInside(on); }
  // The printed face of a round instrument: cream figures on black, the red field where the engine has one.
  roundFace(x, cx, k) {
    const sp = k === 'speed', max = sp ? this.vmax : this.rmax, st = sp ? (max > 200 ? 40 : 20) : 1, N = Math.round((max / st) * 4), at = (q) => ((140 + 260 * q) * Math.PI) / 180, red = this.car.s.red / 1000; x.lineWidth = 3; x.strokeStyle = '#4b5054'; x.beginPath(); x.arc(cx, 128, 123, 0, 7); x.stroke();
    if (!sp) { x.lineWidth = 9; x.strokeStyle = '#c4281c'; x.beginPath(); x.arc(cx, 128, 108, at(red / max), at(1)); x.stroke(); } x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= N; i++) { const a = at(i / N), big = i % 4 === 0, half = i % 2 === 0, r = big ? 92 : half ? 100 : 105; x.strokeStyle = '#ece7d6'; x.lineWidth = big ? 5 : 2.4; x.beginPath(); x.moveTo(cx + Math.cos(a) * 113, 128 + Math.sin(a) * 113); x.lineTo(cx + Math.cos(a) * r, 128 + Math.sin(a) * r); x.stroke(); if (big) { x.fillStyle = '#ece7d6'; x.font = FONT(sp ? 25 : 32, 600); x.fillText(String((i / 4) * st), cx + Math.cos(a) * 71, 130 + Math.sin(a) * 71); } }
    x.fillStyle = '#a9a493'; x.font = FONT(19, 500); x.fillText(sp ? 'km/h' : 'x1000', cx, 206);
  }
  drawDial() {
    const [c, x] = canvas(768, 288), red = this.car.s.red, max = this.rmax; x.fillStyle = '#04060a'; x.fillRect(0, 0, 768, 288); { const g = x.createRadialGradient(384, 330, 20, 384, 330, 380); g.addColorStop(0, 'rgba(60,84,110,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 768, 288); }
    const ring = (cx, n, lab, rl) => { x.lineWidth = 3; x.strokeStyle = '#3a4046'; x.beginPath(); x.arc(cx, 148, 124, Math.PI * 0.8, Math.PI * 2.2); x.stroke(); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i <= n * 2; i++) { const a = Math.PI * (0.8 + (1.4 * i) / (n * 2)), big = i % 2 === 0, r = rl && i / 2 >= rl; x.strokeStyle = r ? '#ff4a36' : big ? '#e8ecef' : '#7c858c'; x.lineWidth = big ? 4 : 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 123, 148 + Math.sin(a) * 123); x.lineTo(cx + Math.cos(a) * (big ? 106 : 114), 148 + Math.sin(a) * (big ? 106 : 114)); x.stroke(); if (big) { x.fillStyle = r ? '#ff6a55' : '#d5dadd'; x.font = FONT(24); x.fillText(lab(i / 2), cx + Math.cos(a) * 87, 150 + Math.sin(a) * 87); } } };
    const n = this.vmax / 40; ring(150, Math.floor(n), (i) => i * 40); this.vs = Math.floor(n) * 40; ring(618, max, (i) => i, red / 1000); x.fillStyle = '#7c858c'; x.font = FONT(19, 500); x.fillText('km/h', 150, 226); x.fillText('x1000', 618, 226); return c;
  }
  update(dt, ph, info) {
    const car = this.car, tr = lang.cur === 'tr', v = Math.abs(ph.fwdV) * 3.6; car.turn(-ph.steer * 5.2); for (const [k, m, map] of this.needles) { const q = k === 'speed' ? v : ph.rpm / 1000; let i = 1; while (i < map.length - 1 && map[i][0] < q) i++; const [a, b] = [map[i - 1], map[i]], A = lerp(a[1], b[1], clamp((q - a[0]) / (b[0] - a[0]), 0, 1.04)); m.rotation.z = -A * RAD; }
    this.t -= dt; if (this.t > 0) return; this.t = 1 / 30; const beat = this.beat++; /* the dials thirty times a second, the map ten times, the heater panel now and then: every picture has to go to the card */ const gear = ph.gear < 0 ? 'R' : ph.gear === 0 ? 'N' : ph.gear, T = ph.temp ?? 90, fuel = ph.fuel / ph.s.tank;
    const face = this.ui.gauge && faceOf(car.id, car.look); if (face && face !== 'classic') {
      const x = this.gx, t = info.trip, ty = ph.wheels && ph.wheels[0].temp !== undefined ? { t: ph.wheels.map((w) => w.temp), win: ph.tt.win } : { t: NUMS.map(() => 24), win: [32, 95] }; (face === 'track' ? track : angle)(x, { id: car.id, mode: info.mode, v, vs: this.vs, rpm: ph.rpm, rmax: this.rmax, red: ph.s.red, gear, auto: ph.auto, tyres: ty, best: t?.best, tr }); this.marks(x, 384, face === 'track' ? 268 : 262, 104, ph, info, T, fuel, face === 'track' ? [250, 518, 44] : [292, 476, 44], face === 'track' ? 652 : 384); this.gt.needsUpdate = true;
    } else if (this.ui.gauge) {
      const x = this.gx; x.drawImage(this.dial, 0, 0); const needle = (cx, k, col) => { const a = Math.PI * (0.8 + 1.4 * clamp01(k)); x.strokeStyle = col; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - Math.cos(a) * 14, 148 - Math.sin(a) * 14); x.lineTo(cx + Math.cos(a) * 110, 148 + Math.sin(a) * 110); x.stroke(); x.fillStyle = '#16191c'; x.beginPath(); x.arc(cx, 148, 14, 0, 7); x.fill(); }; needle(150, v / this.vs, '#ff5a3c'); needle(618, ph.rpm / 1000 / this.rmax, '#ff5a3c');
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f3f5f6'; x.font = FONT(96, 700); x.fillText(Math.round(v), 384, 108); x.font = FONT(20, 500); x.fillStyle = '#9aa3a9'; x.fillText('km/h', 384, 164); x.font = FONT(46, 700); x.fillStyle = '#f3f5f6'; x.fillText(gear, 384, 204); x.font = FONT(info.mode ? 22 : 19, info.mode ? 700 : 500); x.fillStyle = info.mode?.c || '#9aa3a9'; x.fillText(info.mode?.t || (ph.auto ? 'AUTO' : 'MANUAL'), 384, 238); this.marks(x, 384, 262, 120, ph, info, T, fuel, [292, 476, 44], 618); this.gt.needsUpdate = true;
    } else if (this.ui.dials) {
      const x = this.gx; x.fillStyle = '#050608'; x.fillRect(0, 0, 768, 256); x.textAlign = 'center'; x.textBaseline = 'middle'; const dial = (cx, lo, hi, step, lab, val, rd) => { const N = Math.round((hi - lo) / step); for (let i = 0; i <= N * 2; i++) { const a = Math.PI * (0.78 + (1.44 * i) / (N * 2)), big = !(i % 2), r = rd && lo + (i / 2) * step >= rd; x.strokeStyle = r ? '#ff4a36' : big ? '#f0f2f3' : '#8b9298'; x.lineWidth = big ? 5 : 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 119, 128 + Math.sin(a) * 119); x.lineTo(cx + Math.cos(a) * (big ? 100 : 108), 128 + Math.sin(a) * (big ? 100 : 108)); x.stroke(); if (big) { x.fillStyle = r ? '#ff6a55' : '#f0f2f3'; x.font = FONT(27); x.fillText(lab(lo + (i / 2) * step), cx + Math.cos(a) * 78, 131 + Math.sin(a) * 78); } } const a = Math.PI * (0.78 + 1.44 * clamp01((val - lo) / (hi - lo))); x.strokeStyle = '#ffcf2e'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx, 128); x.lineTo(cx + Math.cos(a) * 104, 128 + Math.sin(a) * 104); x.stroke(); x.fillStyle = '#17191b'; x.beginPath(); x.arc(cx, 128, 17, 0, 7); x.fill(); };
      dial(128, 0, 350, 50, (i) => i, v); dial(384, 0, this.rmax, 1, (i) => i, ph.rpm / 1000, this.car.s.red / 1000); x.fillStyle = '#f3f5f6'; x.font = FONT(44, 700); x.fillText(Math.round(v), 372, 196); x.fillStyle = '#ffcf2e'; x.fillText(gear, 424, 196); x.font = FONT(50, 700); x.fillStyle = '#f3f5f6'; x.fillText(info.time, 640, 74); this.marks(x, 640, 176, 130, ph, info, T, fuel, [590, 690, 214], 640); this.gt.needsUpdate = true;
    } else if (this.dx) { const x = this.dx, W = this.dc.width, H = this.dc.height; x.fillStyle = '#040506'; x.fillRect(0, 0, W, H); x.textBaseline = 'middle'; x.textAlign = 'center'; if (H > W * 0.7) { x.fillStyle = '#f3f5f6'; x.font = FONT(92, 700); x.fillText(gear, W / 2, H * 0.36); x.font = FONT(46, 600); x.fillText(`${Math.round(v)}`, W / 2, H * 0.72); x.font = FONT(20, 500); x.fillStyle = '#9aa3a9'; x.fillText('km/h', W / 2, H * 0.9); } else { x.fillStyle = '#f3f5f6'; x.font = FONT(H * 0.95, 700); x.fillText(`${Math.round(v)}`, W * 0.38, H * 0.56); x.fillStyle = '#ff5a3c'; x.fillText(gear, W * 0.82, H * 0.56); } if (info.left || info.right || info.svc || info.hi) { x.font = FONT(30, 700); x.fillStyle = '#46d15f'; if (info.left) x.fillText('◀', 18, H * 0.2); if (info.right) x.fillText('▶', W - 18, H * 0.2); } this.dt.needsUpdate = true; }
    if (beat % 3 === 0) { const y = this.sx, W = this.sc.width, H = this.sc.height, tall = H > W, pg = info.trip?.page || 0; y.fillStyle = '#0a0d10'; y.fillRect(0, 0, W, H); if (pg) { const h = tall ? Math.min(H, W * 0.86) : H; info.trip.draw(y, PAGES[pg], 0, 0, W, h); if (tall && H - h > 60 && info.map) { y.save(); y.beginPath(); y.rect(0, h, W, H - h); y.clip(); info.map(y, W / 2, h + (H - h) * 0.6, 0.6); y.restore(); } this.st.needsUpdate = true; } else { const mw = tall ? W : W * 0.64, mh = tall ? H * 0.62 : H; if (info.map) { y.save(); y.beginPath(); y.rect(0, 0, mw, mh); y.clip(); info.map(y, mw / 2, mh * 0.62, tall ? 0.7 : 0.62); y.restore(); } if (info.mode) { y.font = FONT(H * (tall ? 0.05 : 0.11), 700); y.textAlign = 'left'; y.textBaseline = 'middle'; const tw = y.measureText(info.mode.t).width, th = H * (tall ? 0.07 : 0.15); y.fillStyle = 'rgba(8, 10, 13, .82)'; y.fillRect(0, 0, tw + 30, th); y.fillStyle = info.mode.c; y.fillRect(0, 0, 5, th); y.fillText(info.mode.t, 17, th * 0.54); } y.fillStyle = '#12171b'; const px = tall ? 0 : mw, py = tall ? mh : 0; y.fillRect(px, py, W - px, H - py); const X = px + 18, k = tall ? (H - py) / 190 : H / 224, L = (t, a, b, c, w) => { y.font = FONT(a * k, w); y.fillStyle = c; y.fillText(t, X, py + b * k, W - px - 28); }; y.textAlign = 'left'; y.textBaseline = 'alphabetic'; L(info.time, 46, 52, '#f3f5f6', 600); L(info.weather, 24, 84, '#9aa3a9', 500); L(`${Math.round(fuel * 100)}% ${tr ? 'yakıt' : 'fuel'}`, 24, 120, '#9aa3a9', 500); L(`${Math.round(ph.cond * 100)}% ${tr ? 'durum' : 'body'}`, 24, 150, '#9aa3a9', 500); y.fillStyle = '#20262b'; y.fillRect(X, py + 168 * k, W - px - 36, 7 * k); y.fillStyle = '#ff5a3c'; y.fillRect(X, py + 168 * k, (W - px - 36) * clamp01(ph.throttle), 7 * k); if (!tall) { y.fillStyle = '#e8ecef'; y.fillRect(X, py + 184 * k, (W - px - 36) * clamp01(ph.brake), 7 * k); } this.st.needsUpdate = true; } }
    if (this.lx && beat % 90 === 0) { const y = this.lx, W = this.lc.width, H = this.lc.height; y.fillStyle = '#080a0d'; y.fillRect(0, 0, W, H); y.textAlign = 'center'; y.textBaseline = 'middle'; y.strokeStyle = '#262c32'; y.lineWidth = 2; for (const q of [0.25, 0.5, 0.75]) { y.beginPath(); y.moveTo(W * q, H * 0.62); y.lineTo(W * q, H * 0.94); y.stroke(); } y.fillStyle = '#f3f5f6'; y.font = FONT(H * 0.3, 600); y.fillText('21.5°', W * 0.18, H * 0.28); y.fillText('21.5°', W * 0.82, H * 0.28); y.fillStyle = '#ff5a3c'; y.font = FONT(H * 0.2, 700); y.fillText('AUTO', W * 0.5, H * 0.28); y.fillStyle = '#9aa3a9'; y.font = FONT(H * 0.15, 500); ['A/C', tr ? 'KOLTUK' : 'SEAT', tr ? 'HAVA' : 'AIR', 'SYNC'].forEach((s, i) => y.fillText(s, W * (0.125 + i * 0.25), H * 0.78)); this.lt.needsUpdate = true; }
  }
  // Fuel, body and temperature bars plus the warning signs.
  marks(x, cx, y, w, ph, info, T, fuel, [xl, xr, ya], xs) { if (info.lamps?.length) lampRow(x, info.lamps.slice(0, 7), cx, 22, 14); const bar = (yy, k, c) => { x.fillStyle = '#20262b'; x.fillRect(cx - w / 2, yy, w, 6); x.fillStyle = k < 0.18 ? '#ff4a36' : c; x.fillRect(cx - w / 2, yy, w * clamp01(k), 6); }; bar(y, fuel, '#e8ecef'); bar(y + 11, ph.cond, '#7f8a92'); x.fillStyle = '#20262b'; x.fillRect(cx - w / 2, y - 11, w, 6); x.fillStyle = T > 112 ? '#ff4a36' : '#5fb0ff'; x.fillRect(cx - w / 2, y - 11, w * clamp01((T - 50) / 80), 6); x.fillStyle = '#46d15f'; x.font = FONT(40, 700); if (info.left) x.fillText('◀', xl, ya); if (info.right) x.fillText('▶', xr, ya); if (info.svc) { x.fillStyle = '#ffb02e'; x.font = FONT(20, 700); x.fillText('SERVICE', xs, y - 26); } if (info.hi) { x.fillStyle = '#3f7dff'; x.beginPath(); x.arc((xl + cx) / 2, ya - 14, 8, 0, 7); x.fill(); } if (info.hand > 0.3) { x.fillStyle = '#ff4a36'; x.font = FONT(26, 700); x.fillText('(P)', (xr + cx) / 2, ya - 14); } }
  dispose() { this.car.setInside(false); for (const t of this.cv) t.dispose(); for (const m of [this.gm, this.rm, this.dm, this.sm, this.lm, this.mirM, this.liveM]) m?.dispose(); this.group.removeFromParent(); this.group.traverse((o) => o.geometry?.dispose()); }
}
