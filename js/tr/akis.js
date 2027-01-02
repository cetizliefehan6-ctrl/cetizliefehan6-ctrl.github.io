// The country without a break. While somebody drives towards the edge of a map, the next one is built in small pieces between two pictures. It is then
// placed beside the present one, both are drawn, and at the line between them the car, the camera and everything that moves goes over into the other
// map's coordinates. Nothing is loaded, nothing stands still.
import * as THREE from 'three';
import { MAP, HOME, exitsNow, useMap } from './active.js';
import { PLANE, crossing, inverse, joint } from './seam.js';
import { firstFrom, gate, pieceId, pieces, readId, turnOff } from './parca.js';
import { BY, other, roadOf, shared, way } from './atlas.js';
import { SMALL, finish, loadMap } from './maps.js';
import { dryness } from './far.js';
import { World } from '../world.js';
import { G } from '../materials.js';
import { splitting } from '../cull.js';
import { bundling } from '../bundle.js';
import { twins } from '../warm.js';
import { SkidMarks } from '../vehicle.js';
import { L } from '../config.js';

// What belongs to one map and is looked up through the game object.
const PARTS = ['world', 'scene', 'nav', 'traffic', 'missions', 'drift', 'trip', 'peds', 'sites', 'fronts', 'show', 'indoor', 'cones', 'yol', 'belediye', 'assist', 'police', 'help', 'events', 'marine', 'sight', 'focus', 'player', 'viewDir'];
// Made ahead, one in each frame. The missions share a list with the map that is still in use, so they wait for the change.
const AHEAD = ['traffic', 'drift', 'trip', 'peds', 'sites', 'fronts', 'show', 'indoor', 'cones', 'yol', 'belediye', 'assist', 'police', 'help', 'events', 'marine'];
const ALL = { all: true, back: 1, look() {}, of() { return 1; }, sort(l, out) { out.length = 0; for (const o of l) out.push(o); return out.length; } };
const UP = new THREE.Vector3(0, 1, 0);

export class Flow {
  constructor(g) { this.g = g; this.side = null; this.job = null; this.t = 0; this.cam = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.dry = null; this.off = false; }
  get tr() { return this.g.tr; }
  /* ---------- which map comes next ---------- */
  // Every way out of the present map: where it crosses the line and what lies behind it.
  doors() { const w = this.g.world; if (w.doors) return w.doors; const l = []; for (const [k, x] of Object.entries(exitsNow())) { const c = crossing(w.net, x); if (c) l.push({ key: k, x, c }); } return (w.doors = l); }
  // The map behind a door, as { id, ends }.
  behind(d) {
    const t = this.tr, r = MAP.cur?.road, dest = t.d.dest; if (!r) { const here = t.here, to = d.x.to || [d.key], l = dest ? way(here, dest) : [], q = l[0] && to.includes(other(l[0], BY.get(here)).id) ? l[0] : roadOf(here, to[0]); return q && { id: firstFrom(q, here), road: q, from: here }; }
    // At the end of a stretch: back onto the road one turned off from, onto the road that leads past a town, the next stretch of the same road, or into the town.
    const past = MAP.cur.past?.[d.key]; if (past) return { id: past, road: readId(past).r, from: d.key };
    const on = dest && dest !== d.key && t.d.round !== false && BY.get(dest)?.in?.id !== d.key ? way(d.key, dest)[0] : null, c = on && on !== r ? shared(r, on) : null, sec = MAP.cur.sec, left = r.b.id === d.key ? pieces(r) - 1 - sec : sec, old = { past: { [d.key]: pieceId(r, sec) }, round: other(r, BY.get(d.key)).id };
    if (c?.i && c.i === left) return { id: pieceId(on, on.a.id === d.key ? c.j : pieces(on) - 1 - c.j), road: on, from: d.key, ...old, join: { r, sec } };
    if (d.x.sec !== undefined) return { id: pieceId(r, d.x.sec), road: r, from: t.d.from, inner: true };
    if (on && on !== r && SMALL.includes(d.key)) return { id: firstFrom(on, d.key), road: on, from: d.key, ...old }; return { id: d.key === 'meridian' ? 'home' : d.key, from: '' };
  }
  // The door somebody is most likely heading for, with its distance; null when none is near.
  want() {
    const g = this.g, m = g.me, v = g.player.vel, sp = Math.hypot(v.x, v.z), f = sp > 2 ? [v.x / sp, v.z / sp] : [g.player.fwd.x, g.player.fwd.z], road = !!MAP.cur?.road, t = this.tr, l = t.d.dest ? way(t.here, t.d.dest) : [], nx = l[0] ? other(l[0], BY.get(t.here)).id : ''; let b = null;
    for (const d of this.doors()) { const dx = d.c.x - m.x, dz = d.c.z - m.z, s = Math.hypot(dx, dz), to = (dx * f[0] + dz * f[1]) / (s || 1), go = road ? d.key === nx || (l[0] === MAP.cur.road && d.key === t.goal) : (d.x.to || [d.key]).includes(nx), far = road ? 1750 : 1250; if (s > far || (to < -0.2 && s > 340)) continue; /* already left behind */ const c = s * (1.3 - 0.55 * to) * (go ? 0.6 : 1); if (!b || c < b.cost) b = { ...d, dist: s, cost: c }; } return b;
  }

  /* ---------- every frame ---------- */
  update(dt) {
    const g = this.g; if (this.off || !g.world || g.tr.busy) return; if (this.dry !== null) { const a = G.uDry.value, d = this.dry - a; G.uDry.value = Math.abs(d) < 0.004 ? this.dry : a + Math.sign(d) * Math.min(Math.abs(d), dt * 0.06); if (a === this.dry) this.dry = null; }
    const s = this.side, m = g.me; if (s?.shown && !g.onFoot) { const o = s.c.o; if (m.x * o[0] + m.z * o[1] > PLANE) { this.cross(); return; } } else if (!g.onFoot && this.near && this.near.dist < 140) { const o = this.near.c.o; if (m.x * o[0] + m.z * o[1] > PLANE - 3) { this.late(this.near); return; } }
    if ((this.t -= dt) <= 0) { this.t = 0.25; this.think(); } if (this.job) this.work(); if (this.side?.shown) this.live(dt);
  }
  think() {
    const g = this.g, s = this.side, w = this.want(); this.near = w; if (g.onFoot && !s) return;
    if (s) { const d = Math.hypot(s.c.x - g.me.x, s.c.z - g.me.z); if (s.old && d > (g.coarse ? 420 : 760)) { this.drop(); return; } if (w && w.key !== s.key && d > 260 && w.cost < this.costOf(s.key) * 0.72) { this.drop(); } else if (!s.old && d > 1900) this.drop(); return; }
    if (!w || this.job) { if (this.job && w && w.key !== this.job.key && w.cost < this.costOf(this.job.key) * 0.72) this.stop(); return; }
    const n = this.behind(w); if (!n) return; if (n.road && !n.past && this.tr.barred([n.road], this.told === n.id)) { this.told = n.id; return; } this.told = ''; this.begin(w, n);
  }
  costOf(k) { const g = this.g, d = this.doors().find((q) => q.key === k); return d ? Math.hypot(d.c.x - g.me.x, d.c.z - g.me.z) : 1e9; }
  begin(door, n) { const j = (this.job = { key: door.key, n, gen: null, dist: door.dist }); this.make(door, n, j).then((gen) => { if (this.job === j) j.gen = gen; }, (e) => { console.warn('flow', n.id, e); if (this.job === j) { this.job = null; this.t = 6; } }); }
  // Reads the description of the next map, then hands back the steps that build it.
  async make(door, n, j) {
    const ends = {}; if (n.round) { const r = n.road, k = r.a.id === n.from ? 'a' : 'b'; ends[k] = n.join ? await turnOff(n.join.r, n.join.sec, n.from) : await gate(n.from, n.round, true); } const def = await loadMap(n.id === 'home' ? null : n.id, ends, true), town = await World.ready(def); if (def && n.past) def.past = n.past; if (this.job !== j) throw new Error('given up'); return this.steps(door, n, def, town);
  }
  work() {
    const g = this.g, j = this.job; if (!j.gen) return; const d = this.costOf(j.key) - 60, sp = Math.max(8, g.player.ph.speed), left = d / sp; /* more work per picture when the line comes near */ const ms = left > 22 ? 3.5 : left > 10 ? 7 : left > 4 ? 14 : 26, t = performance.now(); if (j.end) return;
    do { if (this.piece(j)) return; } while (performance.now() - t < ms);
  }
  // One step. True when there is nothing more to do.
  piece(j) { try { const r = this.inside(j.b, () => j.gen.next()); if (r.done) { this.done(j); return true; } if (r.value?.b) j.b = r.value.b; return false; } catch (e) { console.warn('flow', j.n.id, e); this.stop(); this.t = 8; return true; } }
  // Runs something as if the other map were the present one.
  inside(b, f) {
    if (!b) return f(); const g = this.g, was = {}, cur = MAP.cur; for (const k of PARTS) { was[k] = g[k]; if (b.sys[k] !== undefined) g[k] = b.sys[k]; } useMap(b.def); try { return f(); } finally { for (const k of PARTS) { if (g[k] !== b.sys[k] && b.sys[k] === undefined && g[k] !== was[k]) b.sys[k] = g[k]; g[k] = was[k]; } useMap(cur); }
  }
  *steps(door, n, def, town) {
    const g = this.g, w0 = g.world, road = !!MAP.cur?.road, root = new THREE.Group(), here = road ? MAP.cur.exits[door.key].from : this.tr.here, b = { id: n.id, n, def, root, key: door.key, c: door.c, sys: {} }; b.sys.scene = root; b.sys.focus = new THREE.Vector3(); b.sys.viewDir = new THREE.Vector3(0, 0, -1); b.sys.sight = ALL; yield { b }; yield* finish(def);
    const w = (b.sys.world = new World(root, g.q, g.renderer)); w.sky = g.weather; yield* w.steps(town);
    // The door on the other side: towns name it after the neighbour, country roads after the town they end at.
    const X = (def || HOME).exits, back = def?.road ? (n.inner ? here : n.round ? n.from : road ? door.key : here) : Object.keys(X).find((k) => (X[k].to || [k]).includes(here)); b.back = back; b.d = X[back] && crossing(w.net, X[back]); if (!b.d) throw new Error(`no way in from ${here}`); b.T = joint(b.c, b.d); b.I = inverse(b.T); yield 0;
    this.ghost(b); w.water.sea.visible = false; yield* splitting(root); w.terrain.trimmed(yield* w.terrain.trim(b.d.side)); this.edge(w, b.d.side, X[back].node, false); if (w.veg.grassMesh) w.veg.grassMesh.visible = false; w.veg.setQuality(g.q); w.veg.grassMesh.visible = false; yield 0;
    { const N = (b.sys.nav = new g.nav.constructor(w, false)); N.lead = g.nav.lead; yield* N.paint(); } for (const k of AHEAD) { b.sys[k] = new g[k].constructor(g); yield 0; } b.sys.traffic.density = g.settings.traffic; b.sys.traffic.onHorn = g.traffic.onHorn;
    twins(root); yield 0; if (g.packs) yield* bundling(root, g.coarse ? 3e4 : 9e4); b.cut = yield* w0.terrain.trim(b.c.side); return b;
  }
  done(j) {
    const g = this.g, b = j.b; j.end = true; b.gen = null; const l = g.stage.jobs(b.root, g.camera, g.scene, g.pipe.main); g.stage.add(l).then(async () => { if (this.job === j) await g.linked(9000); /* shown only when its shaders are built */ if (this.job !== j) { this.dispose(b); return; } this.job = null; this.side = b; this.show(b); });
  }
  // Puts the finished map beside this one.
  show(b) {
    const g = this.g, w = g.world, n = b.sys.world; n.use(1 - (w.layer || 0)); this.lay(b); g.scene.add(b.root); w.terrain.trimmed(b.cut); b.cut = null; this.edge(w, b.c.side, exitsNow()[b.key].node, false); this.line(b); b.shown = true;
  }
  lay(b) { const r = b.root; r.position.set(b.T.x, 0, b.T.z); r.quaternion.setFromAxisAngle(UP, b.T.yaw); r.matrixAutoUpdate = false; r.updateMatrix(); r.updateMatrixWorld(true); }
  // Tells the shaders where one map ends and the other begins.
  line(b) { const s = G.uSeam.value, t = G.uSeamT.value, w = this.g.world; if (this.g.nav) this.g.nav.beside = b && b.sys.nav ? { nav: b.sys.nav, T: b.T, I: b.I, o: b.c.o } : null; if (!b) { s.set(0, 0, 1, 0); return; } s.set(b.c.o[0], b.c.o[1], PLANE, 0); t.set(b.I.cs, b.I.sn, b.I.x, b.I.z); G.uLay.value.set(w.layer || 0, b.sys.world.layer); }
  // The horizon behind the line is hidden while the real country lies there.
  edge(w, side, node, on) { for (const k in w.far || {}) if (k.includes(side)) w.far[k].visible = on; const r = w.farRoad?.[node]; if (r) r.visible = on; }
  ghost(b) { const p = this.g.player, o = Object.create(p); o.pos = new THREE.Vector3(); o.vel = new THREE.Vector3(); o.fwd = new THREE.Vector3(); o.right = new THREE.Vector3(); b.sys.player = o; b.of = p; }
  // The neighbour lives while it is in sight: its traffic, its lamps, the detail near the camera.
  live(dt) {
    const g = this.g, b = this.side, I = b.I, S = b.sys, P = (v, o) => { const q = I.to([v.x, v.z]); o.set(q[0], v.y, q[1]); }, D = (v, o) => { const q = I.dir([v.x, v.z]); o.set(q[0], v.y, q[1]); }; if (b.of !== g.player) this.ghost(b);
    P(g.camera.position, this.cam); P(g.focus, S.focus); D(g.viewDir, S.viewDir); P(g.player.pos, S.player.pos); D(g.player.vel, S.player.vel); D(g.player.fwd, S.player.fwd); D(g.player.right, S.player.right); this.swapCars(b);
    this.inside(b, () => { S.traffic.update(dt); S.traffic.render(); S.world.update(dt, this.cam, S.focus); });
  }
  // Cars that drive over the line go on in the other map, in both directions.
  swapCars(b) {
    const g = this.g, A = { t: g.traffic, c: b.c, T: b.I, w: g.world }, B = { t: b.sys.traffic, c: b.d, T: b.T, w: b.sys.world }; for (const [p, q] of [[A, B], [B, A]]) {
      const o = p.c.o; for (let i = p.t.cars.length - 1; i >= 0; i--) { const c = p.t.cars[i]; if (c.state !== 'lane' || c.x * o[0] + c.z * o[1] < PLANE) continue; p.t.cars.splice(i, 1); if (p === A) p.t.dropBody(c); else this.inside(b, () => p.t.dropBody(c)); if (c.e !== p.c.e || c.dead) continue;
        const [x, z] = p.T.to([c.x, c.z]), e = q.c.e, n = q.w.net.nearest(x, z, 30); if (!n || n.e !== e) continue; c.e = e; c.dir = q.c.q.end ? -1 : 1; c.s = n.s; c.x = x; c.z = z; c.yaw += p.T.yaw; c.path = null; c.key = ''; c.next = null; c.node = null; c.body = null; const go = () => { q.t.type(c.kind); q.t.plan(c); q.t.cars.push(c); }; if (q === B) this.inside(b, go); else go(); }
    }
  }

  /* ---------- over the line ---------- */
  cross() {
    const g = this.g, b = this.side, w0 = g.world, def0 = MAP.cur, id0 = MAP.id, I = b.I, T = b.T, pl = g.player, name = b.key; if (g.missions.active) g.ui.pop(L('Job given up', 'Görev bırakıldı'), L('You left the town', 'Şehirden çıktın')); g.missions.stop(); g.show.drop?.(); g.nav.clear(); g.yol.clear();
    // Everything that stands in the old map goes into one group, which then lies beside the new one.
    const old = new THREE.Group(), stay = new Set([...g.base, b.root, pl.model.group, g.walker.fig.mesh, g.fx.mesh, g.carGlow.mesh, g.beams?.m]), kids = [], rest = []; for (const o of g.scene.children) if (o.userData.mission) o.parent = null; else (stay.has(o) || o.userData.stay ? rest : kids).push(o); g.scene.children = rest.filter((o) => o !== b.root); for (const o of kids) o.parent = old; old.children = kids; b.root.parent = null;
    const sys = {}; for (const k of PARTS) sys[k] = g[k]; sys.scene = old; sys.sight = ALL; sys.focus = new THREE.Vector3(); sys.viewDir = new THREE.Vector3(); const back = { id: id0 === 'home' ? 'home' : id0, n: b.n.inner || (b.old && b.n.road && def0?.road === b.def?.road) ? { id: id0, road: def0.road, from: this.tr.d.from, inner: true } : { id: id0, road: def0?.road || null, from: def0?.road ? (b.def?.road ? b.back : b.id === 'home' ? 'meridian' : b.id) : '' }, def: def0, root: old, key: b.back, back: name, c: b.d, d: b.c, T: I, I: T, sys, old: true };
    // The new map takes the place of the old one.
    const r = b.root; r.position.set(0, 0, 0); r.quaternion.identity(); r.updateMatrix(); const mine = r.children; r.children = []; for (const o of mine) { o.parent = g.scene; g.scene.children.push(o); o.updateMatrixWorld(true); } useMap(b.def); for (const k of PARTS) if (!['scene', 'focus', 'player', 'viewDir', 'sight'].includes(k) && b.sys[k] !== undefined) g[k] = b.sys[k];
    g.newMissions();
    // Whatever keeps a place of its own is told the new one.
    const W = g.world, P = (v) => { const q = I.to([v.x, v.z]); v.x = q[0]; v.z = q[1]; return v; }, D = (v) => { const q = I.dir([v.x, v.z]); v.x = q[0]; v.z = q[1]; return v; }; this.q.setFromAxisAngle(UP, I.yaw); const c = g.rig, cam = g.camera; const at = I.to([pl.pos.x, pl.pos.z]); W.updatePools(at[0], at[1]); W.physics.step(); pl.ph.move(W.physics, I); pl.sync(1); g.walker.change(W);
    P(cam.position); cam.quaternion.premultiply(this.q); cam.updateMatrixWorld(true); for (const k of ['pos', 'tgt', 'fromP']) P(c[k]); c.fromQ.premultiply(this.q); c.q.premultiply(this.q); c.yaw += I.yaw; if (c.spot) P(c.spot.p); P(g.focus); D(g.viewDir); for (const q of g.fx.a) if (q.on) { P(q); const v = I.dir([q.vx, q.vz]); q.vx = v[0]; q.vz = v[1]; } for (const q of pl.sparks) { P(q.p); D(q.v); }
    old.add(g.skids.mesh); g.skids = new SkidMarks(g.scene); g.trailer = null; g.nearT = 0; g.street = null;
    { const f = G.uFrame.value, t = T, x = t.x * f.x + t.z * f.y + f.z, z = t.z * f.x - t.x * f.y + f.w, a = Math.atan2(f.y, f.x) + t.yaw; f.set(Math.round(Math.cos(a)), Math.round(Math.sin(a)), x, z); } this.dry = dryness(MAP.cur); g.weather.cross(T.yaw);
    W.water.sea.visible = true; w0.water.sea.visible = false; if (W.veg.grassMesh) W.veg.grassMesh.visible = g.q.grass > 0; if (w0.veg.grassMesh) w0.veg.grassMesh.visible = false; if (w0.water.lake) w0.water.lake.userData.v = w0.water.lake.visible; this.side = back; back.shown = true; this.lay(back); g.scene.add(old); this.line(back); this.ghost(back); this.t = 0.4; this.tr.over(back, b, name);
  }

  /* ---------- letting go ---------- */
  // The line is reached and the next map is not there: a loading page after all.
  async late(door) { const g = this.g, t = g.tr, r = MAP.cur?.road; if (t.busy || Math.hypot(g.player.vel.x, g.player.vel.z) < 0.5 && !this.job) return; t.busy = true; const n = this.job?.key === door.key ? this.job.n : null; g.ui.tourOpen([n?.road ? `${n.road.a.n} – ${n.road.b.n}` : BY.get(door.key)?.n || '', ''], ''); let ok = false; try { ok = n ? await this.hurry() : false; } finally { t.busy = false; g.ui.tourClose(); g.last = performance.now(); } if (ok) return; const b = this.behind(door); if (!b) return; if (b.inner) { t.go(b.id, { via: MAP.cur.exits[door.key].from, title: [`${b.road.a.n} – ${b.road.b.n}`, `${t.left()} km`] }); return; } if (b.road) { if (t.barred([b.road])) return; if (b.join || b.id !== firstFrom(b.road, b.from)) { t.d.from = b.from; t.go(b.id, { via: b.from, title: [`${b.road.a.n} – ${b.road.b.n}`, `${b.road.km} km`] }); } else if (r) t.drive2(b.road, b.from); else t.drive(b.road); } else t.arrive(door.key, t.here); }
  // Finishes a map at once when somebody reaches the line before it is ready. The picture stands still for that moment.
  async hurry() { const j = this.job; if (!j) return false; while (this.job === j && !j.gen && !j.end) await new Promise((f) => setTimeout(f, 20)); while (this.job === j && !j.end) { const t = performance.now(); do { if (this.piece(j)) break; } while (performance.now() - t < 28); this.g.ui.tourAt?.(0.5); await new Promise((f) => setTimeout(f, 0)); } while (this.job === j) { this.g.stage.run(16, 4e7); await new Promise((f) => setTimeout(f, 0)); } return !!this.side?.shown; }
  stop() { const j = this.job; this.job = null; if (j?.b && !j.end) this.dispose(j.b); }
  drop() { const b = this.side; if (!b) return; this.side = null; const g = this.g, w = g.world; this.line(null); if (b.shown) { g.scene.remove(b.root); this.edge(w, b.c.side, exitsNow()[b.key]?.node, true); } w.terrain.trimmed(null); this.dispose(b); }
  // Frees the shapes of a map. Materials are shared by all maps and stay.
  dispose(b) {
    const g = this.g, w = b.sys.world, L = [], seen = new Set(), use = new Set(), tex = new Set(); g.scene.traverse((o) => { if (o.geometry) use.add(o.geometry); }); b.root.traverse((m) => { if (m.geometry && !seen.has(m.geometry) && !use.has(m.geometry)) { seen.add(m.geometry); L.push(() => m.geometry.dispose()); } if (m.isInstancedMesh || m.isBatchedMesh) L.push(() => m.dispose?.()); for (const t of [m.material].flat()) if (t) { for (const x of [t.map, t.emissiveMap, ...Object.values(t.uniforms || {}).map((u) => u?.value)]) if (x?.own && !tex.has(x)) { tex.add(x); L.push(() => x.dispose()); } } });
    // A few at a time, so that the picture does not stumble over it.
    const n = 40; for (let i = 0; i < L.length; i += n) g.stage.add([() => { for (const f of L.slice(i, i + n)) f(); }]); g.stage.add([() => { w?.veg?.dispose?.(); w?.physics.free?.(); }]); if (w) w.gone = true; b.root.clear(); b.sys = { world: null };
  }
  // Another way of travelling (a loading page) begins: both maps go.
  reset() { this.stop(); if (this.side) { const b = this.side; this.side = null; this.g.scene.remove(b.root); this.dispose(b); } this.line(null); this.dry = null; G.uFrame.value.set(1, 0, 0, 0); }
}
