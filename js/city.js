// Everything built by hand on the land: city blocks, houses, fuel stations, landmarks, street furniture.
import { BY, total, way } from './tr/atlas.js';
import { Boards } from './tr/boards.js';
import { defineStreet, kerbLife } from './tr/sokak.js';
import * as THREE from 'three';
import { GX, RX, RZ, SPEC, laneOffset } from './roads.js';
import { CITY_Y } from './config.js';
import { once, RNG, GeoBuilder, srgb, mat4, lerp, SpatialHash } from './util.js';
import { M } from './materials.js';
import { shoreZ, LAKE, riverX } from './terrain.js';
import { blockPlace, buildZones, villa } from './places.js';
import { bizBlock, buildIndustry } from './estates.js';
import { buildAuto } from './autopark.js';
import { Raceway } from './raceway.js';
import { depot } from './belediye.js';
import { buildMarina } from './marina.js';
import { styleRow } from './boutiques.js';

// T towers, C commercial, R flats, L plaza, K park, P car park, G fuel, D dealer, H garage, M mall, E restaurants, O hotel, S workshops, N multi-storey.
// A showroom and rental, V service centre and insurance, U auction house.
const PLAN = ['MRPCER', 'RCTTCG', 'ATTLTC', 'KKTTTO', 'SVDTCU', 'HGRCPN'];
const BAY = 3.6, FL = 3.6, C = (h) => srgb(h);
const GREY = C('#5d5f61'), DARK = C('#26282b'), LIGHT = C('#b9b8b2'), ROOF = C('#4c4a47'), WHITE = C('#e6e4dd'), STEEL = C('#8d9296'), RED = C('#b3261e'), WOOD = C('#7b5a3a');
const UV = [1 / (BAY * 4), 1 / (FL * 4), 0];

export class Props {
  // Instanced objects grouped by map cell, so far groups cost nothing.
  constructor(scene) { this.scene = scene; this.types = {}; this.cells = new Map(); this.list = []; this.benches = []; this.solids = new SpatialHash(24); }
  define(name, geo, mat, dist, cast = true) { this.types[name] = { geo, mat, dist, cast }; }
  add(name, x, y, z, ry = 0, s = 1, col = null) { if (name === 'bench') this.benches.push([x, y, z, ry + Math.PI]); const k = `${name}|${Math.floor(x / 192)}|${Math.floor(z / 192)}`; let a = this.cells.get(k); if (!a) this.cells.set(k, (a = [])); a.push([x, y, z, ry, s, col]); }
  solid(x, y, z, r, h) { this.solids.add(x, z, { x, y, z, r, h }); }
  *build() {
    const c = new THREE.Color();
    for (const [k, a] of this.cells) {
      const t = this.types[k.split('|')[0]], m = new THREE.InstancedMesh(t.geo, t.mat, a.length);
      a.forEach((q, i) => { m.setMatrixAt(i, mat4(q[0], q[1], q[2], q[3], q[4])); if (q[5]) m.setColorAt(i, c.set(q[5])); });
      m.castShadow = t.cast; m.receiveShadow = true; t.geo.boundingSphere || t.geo.computeBoundingSphere(); if (t.geo.boundingSphere.radius < 1.7) m.userData.far = true; /* too small for a mirror */ m.computeBoundingSphere(); this.scene.add(m); m.visible = false; if (this.list.length % 24 === 23) yield 0; this.list.push({ m, d: t.dist, x: m.boundingSphere.center.x, z: m.boundingSphere.center.z, r: m.boundingSphere.radius });
    }
    this.cells.clear();
  }
  update(cam, k) { for (const p of this.list) p.m.visible = Math.hypot(cam.x - p.x, cam.z - p.z) - p.r < p.d * k; }
}

export class Batch { // one set of builders per area of the city
  constructor() { this.f = [0, 1, 2, 3, 4].map(() => new GeoBuilder()); this.shop = new GeoBuilder(); this.prop = new GeoBuilder(); this.bill = new GeoBuilder(); }
  flush(scene) {
    const put = (gb, mat, cast = true) => { if (!gb.count) return; const m = new THREE.Mesh(gb.build(), mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); };
    this.f.forEach((g, i) => put(g, M.facade[i])); put(this.shop, M.shop); put(this.prop, M.prop); put(this.bill, M.billboard, false);
  }
}

export function* buildCity(world) {
  const { scene, net, terrain, phys, props } = world, rng = new RNG(2024), trees = world.treeSpots, lamps = world.lamps;
  defineProps(props);
  const slabTop = [], batches = new Map(), batch = (i, j) => { const k = Math.floor(i / 2) + Math.floor(j / 2) * 3; if (!batches.has(k)) batches.set(k, new Batch()); return batches.get(k); };
  const Y = CITY_Y + 0.17, face = signs(world), { signFace } = face, late = new GeoBuilder();

  /* ----- one building ----- */
  function shopBand(b, x, z, w, d, y, h, tint) {
    const side = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 7.2)); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, c = rng.int(0, 15), u = (c % 4) / 4, v = 1 - (Math.floor(c / 4) + 1) / 4; b.shop.quad([lerp(ax, bx, t0), y, lerp(az, bz, t0)], [lerp(ax, bx, t1), y, lerp(az, bz, t1)], [lerp(ax, bx, t1), y + h, lerp(az, bz, t1)], [lerp(ax, bx, t0), y + h, lerp(az, bz, t0)], tint, 0, [u, v, u + 0.25, v, u + 0.25, v + 0.25, u, v + 0.25]); } };
    const a = x - w / 2, e = x + w / 2, n = z - d / 2, s = z + d / 2; side(a, s, e, s); side(e, s, e, n); side(e, n, a, n); side(a, n, a, s);
  }
  function roofKit(b, x, z, w, d, y, tall) {
    const p = b.prop, r = y + 0.07; p.quad([x - w / 2, r, z + d / 2], [x + w / 2, r, z + d / 2], [x + w / 2, r, z - d / 2], [x - w / 2, r, z - d / 2], ROOF);
    for (const [cx, cz, ww, dd] of [[x, z + d / 2 - 0.15, w, 0.3], [x, z - d / 2 + 0.15, w, 0.3], [x - w / 2 + 0.15, z, 0.3, d - 0.6], [x + w / 2 - 0.15, z, 0.3, d - 0.6]]) p.box(cx, y - 0.4, cz, ww, 1.4, dd, LIGHT);
    p.box(x + w * 0.18, y, z - d * 0.16, Math.min(7, w * 0.35), 3.2, Math.min(6, d * 0.35), GREY);
    for (let k = 0; k < 5; k++) { const ax = x + rng.range(-0.4, 0.1) * w, az = z + rng.range(-0.38, 0.38) * d; p.box(ax, y, az, rng.range(1.4, 3), rng.range(0.9, 1.7), rng.range(1.2, 2.4), STEEL, 0, 0, { top: DARK }); }
    if (tall) { p.cyl(x + w * 0.18, y + 3.2, z - d * 0.16, 0.14, 0.05, rng.range(8, 16), STEEL, 0, 6); world.beacons.push([x + w * 0.18, y + 12, z - d * 0.16]); }
    else if (rng.chance(0.35)) { const ax = x - w * 0.22, az = z + d * 0.18; for (const q of [-1, 1]) for (const r of [-1, 1]) p.box(ax + q, y, az + r, 0.14, 2, 0.14, DARK); p.cyl(ax, y + 2, az, 1.5, 1.5, 2.6, WOOD, 0, 10); p.cyl(ax, y + 4.6, az, 1.6, 0.05, 0.9, DARK, 0, 10); }
  }
  function building(b, x, z, w, d, floors, style, { shops = true, y = Y, tint = null, podium = false } = {}) {
    w = Math.max(2, Math.round(w / BAY)) * BAY; d = Math.max(2, Math.round(d / BAY)) * BAY;
    const seed = Math.floor(rng.next() * 97) + 0.5, tn = tint || (() => { const v = rng.range(0.82, 1.12), k = rng.range(-0.06, 0.06); return [v + k, v, v - k]; })(), g = b.f[style]; let y0 = y, h0 = 0;
    if (shops) { shopBand(b, x, z, w, d, y, 4.6, [1, 1, 1]); b.prop.box(x, y + 4.6, z, w + 0.7, 0.45, d + 0.7, LIGHT, 0, 0, { bottom: true }); y0 = y + 5.05; h0 = 5.05; floors -= 1; }
    else { b.prop.box(x, y - 0.6, z, w + 0.3, 1.2, d + 0.3, GREY); y0 = y + 0.6; h0 = 0.6; }
    const stages = floors > 16 && !podium ? [[1, 0.55], [0.78, 0.3], [0.56, 0.15]] : floors > 9 ? [[1, 0.7], [0.74, 0.3]] : [[1, 1]]; let top = y0;
    stages.forEach(([k, f], i) => {
      const ww = Math.max(2, Math.round((w * k) / BAY)) * BAY, dd = Math.max(2, Math.round((d * k) / BAY)) * BAY, n = Math.max(1, Math.round(floors * f)), h = n * FL; g.box(x, top, z, ww, h, dd, tn, seed, 0, { uv: UV, noTop: true });
      if (style !== 0) { b.prop.box(x, top + h - 0.35, z, ww + 0.5, 0.35, dd + 0.5, LIGHT, 0, 0, { bottom: true }); if (n > 6) b.prop.box(x, top + FL * 2 - 0.2, z, ww + 0.3, 0.25, dd + 0.3, LIGHT, 0, 0, { bottom: true }); }
      else for (const [ax, az] of [[-ww / 2, -dd / 2], [ww / 2, -dd / 2], [-ww / 2, dd / 2], [ww / 2, dd / 2]]) b.prop.box(x + ax, top, z + az, 0.5, h, 0.5, STEEL);
      top += h; if (i < stages.length - 1) roofSkirt(b, x, z, ww, dd, top); else roofKit(b, x, z, ww, dd, top, floors > 14);
      phys.box(x, top - h / 2 - (i ? 0 : h0 / 2), z, ww, h + (i ? 0 : h0), dd, 0);
    });
    world.footprints.push([x, z, w, d]); return top;
  }
  function roofSkirt(b, x, z, w, d, y) { const r = y + 0.07; b.prop.quad([x - w / 2, r, z + d / 2], [x + w / 2, r, z + d / 2], [x + w / 2, r, z - d / 2], [x - w / 2, r, z - d / 2], ROOF); for (const [cx, cz, ww, dd] of [[x, z + d / 2 - 0.12, w, 0.24], [x, z - d / 2 + 0.12, w, 0.24], [x - w / 2 + 0.12, z, 0.24, d], [x + w / 2 - 0.12, z, 0.24, d]]) b.prop.box(cx, y, cz, ww, 0.9, dd, LIGHT); }
  function billboard(b, x, y, z, yaw, w = 12, n = rng.int(0, 7)) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (a, h, o) => [x + cs * a + sn * o, y + h, z - sn * a + cs * o], h = w / 2, u = (n % 2) / 2, v = 1 - (Math.floor(n / 2) + 1) / 4;
    b.bill.quad(P(-w / 2, 0, 0.2), P(w / 2, 0, 0.2), P(w / 2, h, 0.2), P(-w / 2, h, 0.2), [1, 1, 1], 0, [u, v, u + 0.5, v, u + 0.5, v + 0.25, u, v + 0.25]);
    b.prop.box(x, y - 0.2, z, w + 0.5, h + 0.4, 0.3, DARK, 0, yaw, { bottom: true });
  }
  world.billboard = billboard;

  /* ----- blocks ----- */
  const hwOf = (g) => (g === 0 ? SPEC.avenue.w : SPEC.street.w) / 2;
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 6; i++) {
      const x0 = GX[i] + hwOf(GX[i]), x1 = GX[i + 1] - hwOf(GX[i + 1]), z0 = GX[j] + hwOf(GX[j]), z1 = GX[j + 1] - hwOf(GX[j + 1]), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, t = PLAN[j][i], b = batch(i, j);
      slab(x0, x1, z0, z1, 5.5, t);
      const inset = 4.2;
      if (t === 'T') {
        const tall = 1 - Math.hypot(cx - 60, cz - 20) / 420, n = rng.int(2, 3);
        const spots = n === 2 ? [[-0.24, -0.02, 0.42, 0.72], [0.26, 0.02, 0.38, 0.66]] : [[-0.25, -0.25, 0.4, 0.38], [0.25, -0.2, 0.4, 0.46], [0.0, 0.28, 0.72, 0.32]];
        for (const [a, c, ww, dd] of spots) building(b, cx + a * (W - inset * 2), cz + c * (D - inset * 2), ww * W, dd * D, Math.round(rng.range(14, 24) + tall * rng.range(8, 24)), rng.pick([0, 0, 0, 1, 3]));
      } else if (t === 'C') {
        for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const ww = rng.range(0.38, 0.47) * W, dd = rng.range(0.36, 0.46) * D; const top = building(b, cx + a * (W / 2 - inset - ww / 2), cz + c * (D / 2 - inset - dd / 2), ww, dd, rng.int(5, 13), rng.pick([1, 1, 2, 3, 4])); if (rng.chance(0.4)) billboard(b, cx + a * (W / 2 - inset - ww / 2), top + 2, cz + c * (D / 2 - inset - 1.5), c > 0 ? 0 : Math.PI); }
      } else if (t === 'R') {
        const st = rng.pick([2, 4, 3]); for (const c of [-1, 1]) for (let k = 0; k < 3; k++) { const ww = 28; building(b, cx - W / 2 + inset + ww / 2 + k * ((W - inset * 2 - ww) / 2), cz + c * (D / 2 - inset - 9), ww, 18, rng.int(4, 8), rng.chance(0.75) ? st : rng.pick([2, 3, 4]), { shops: rng.chance(0.45) }); }
        for (let k = 0; k < 9; k++) trees.push([cx + rng.range(-0.38, 0.38) * W, Y, cz + rng.range(-0.2, 0.2) * D, 'oak', rng.range(0.6, 0.95)]); lawn(b, cx, cz, W - 12, D - 52);
      } else if (t === 'L') plaza(b, cx, cz, W, D); else if (t === 'K') park(b, cx, cz, W, D, i); else if (t === 'P') parking(b, cx, cz, W, D);
      else if (t === 'G') { gas(b.prop, b.shop, cx, Y, cz, i === 5 ? -Math.PI / 2 : Math.PI / 2); building(b, cx, cz - 38, 60, 16, 6, 2, {}); building(b, cx, cz + 38, 60, 16, 5, 4, {}); }
      else if (t === 'D') dealer(b, cx, cz, W, D); else if (t === 'H') garage(b, cx, cz, W, D);
      const open = 'AVU'.includes(t) ? bizBlock(t, { b, x: cx, z: cz, W, D, Y, world, flat, props }) : 'MEOSN'.includes(t) ? blockPlace(t, { b, x: cx, z: cz, W, D, Y, world, phys, props, building, flat, lines, shops: (q, x, z, w, d, y, h) => shopBand(q, x, z, w, d, y, h, [1, 1, 1]), facade: (s, x, y, z, w, h, d, c) => b.f[s].box(x, y, z, w, h, d, c, 3.5, 0, { uv: UV, noTop: true }) }) : t === 'R' && i === 1 && j === 0 ? styleRow({ b, x: cx, z: cz, W, D, Y, world }) : [];
      sidewalkKit(x0, x1, z0, z1, t, open);
    }
    yield 0.1 + j * 0.08;
  }
  function slab(x0, x1, z0, z1, r, t) {
    const s = new THREE.Shape(); s.moveTo(x0 + r, -z0); s.lineTo(x1 - r, -z0); s.quadraticCurveTo(x1, -z0, x1, -z0 - r); s.lineTo(x1, -z1 + r); s.quadraticCurveTo(x1, -z1, x1 - r, -z1); s.lineTo(x0 + r, -z1); s.quadraticCurveTo(x0, -z1, x0, -z1 + r); s.lineTo(x0, -z0 - r); s.quadraticCurveTo(x0, -z0, x0 + r, -z0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.67, bevelEnabled: false, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.translate(0, CITY_Y - 0.5, 0); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4 + p.getY(i) / 4);
    slabTop.push(g); const m = new THREE.Mesh(g); phys.mesh(m, 'walk');
  }
  function flat(gb, x, y, z, w, d, col, yaw = 0) { gb.box(x, y - 0.5, z, w, 0.5, d, col, 0, yaw); }
  function lawn(b, x, z, w, d) { flat(b.prop, x, Y + 0.05, z, w, d, C('#44582a')); }
  function plaza(b, x, z, W, D) {
    building(b, x + W * 0.16, z - D * 0.16, 46, 46, 52, 0); const p = b.prop; world.zero = [x + W * 0.16, z - D * 0.16];
    p.cyl(x - W * 0.3, Y, z + D * 0.28, 9, 9, 0.7, LIGHT, 0, 28); p.cyl(x - W * 0.3, Y + 0.7, z + D * 0.28, 8.3, 8.3, 0.03, C('#2d6470'), 0.5, 28); p.cyl(x - W * 0.3, Y, z + D * 0.28, 1.4, 0.7, 3.4, LIGHT, 0, 12); p.cyl(x - W * 0.3, Y + 3.4, z + D * 0.28, 2.6, 2.9, 0.4, LIGHT, 0, 16);
    phys.box(x - W * 0.3, Y + 1, z + D * 0.28, 15, 2, 15); for (let k = 0; k < 14; k++) trees.push([x - W * 0.42 + (k % 7) * W * 0.14, Y, z + (k < 7 ? D * 0.43 : D * 0.12), 'oak', 0.62]);
    for (let k = 0; k < 10; k++) props.add('bench', x - W * 0.4 + k * 9, Y, z + D * 0.38, 0);
  }
  function park(b, x, z, W, D, i) {
    const p = b.prop; flat(p, x, Y + 0.06, z, W - 7, D - 7, C('#46602b')); const path = C('#a5977d');
    flat(p, x, Y + 0.085, z, W - 7, 4, path); flat(p, x, Y + 0.09, z, 4, D - 7, path); p.cyl(x, Y - 0.4, z, 12, 12, 0.5, path, 0, 28);
    if (i === 0) { p.cyl(x, Y, z, 6, 6, 0.6, LIGHT, 0, 24); p.cyl(x, Y + 0.6, z, 5.4, 5.4, 0.03, C('#2d6470'), 0.4, 24); p.cyl(x, Y, z, 0.9, 0.5, 2.8, LIGHT, 0, 10); phys.box(x, Y + 1, z, 9, 2, 9); }
    else { for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; p.cyl(x + Math.cos(a) * 4.5, Y, z + Math.sin(a) * 4.5, 0.2, 0.2, 3.4, WHITE, 0, 8); } p.cyl(x, Y + 3.4, z, 5.4, 0.3, 2.2, C('#5b3a33'), 0, 8); phys.box(x, Y + 2, z, 9, 4, 9); }
    for (let k = 0; k < 46; k++) { const a = x + rng.range(-0.46, 0.46) * (W - 10), c = z + rng.range(-0.46, 0.46) * (D - 10); if (Math.abs(a - x) < 5 || Math.abs(c - z) < 5 || Math.hypot(a - x, c - z) < 15) continue; trees.push([a, Y, c, rng.chance(0.8) ? 'oak' : 'pine', rng.range(0.7, 1.15)]); }
    for (let k = 0; k < 8; k++) { props.add('bench', x - 40 + k * 11, Y + 0.08, z + 3.2, 0); props.add('parklamp', x - 34 + k * 11, Y, z - 3, 0); lamps.push([x - 34 + k * 11, Y, z - 3, 0.55, 0]); }
  }
  function lines(p, x, z, w, d, yaw, y, n) { for (let k = 0; k <= n; k++) { const o = -w / 2 + (k * w) / n, cs = Math.cos(yaw), sn = Math.sin(yaw); p.box(x + cs * o, y - 0.02, z - sn * o, 0.12, 0.035, d, WHITE, 0, yaw); } }
  function parking(b, x, z, W, D) {
    const p = b.prop; flat(p, x, Y + 0.03, z, W - 8, D - 8, C('#5f6062')); for (const r of [-0.36, -0.06, 0.06, 0.36]) { lines(p, x, z + r * D, W - 30, 5, 0, Y + 0.035, 28); for (let k = 0; k < 28; k++) if (rng.chance(0.42)) world.parked.push([x - (W - 30) / 2 + (k + 0.5) * ((W - 30) / 28), Y + 0.03, z + r * D, rng.chance(0.5) ? 0 : Math.PI]); }
    for (let k = 0; k < 6; k++) { const a = x - 40 + k * 16; props.add('parklamp', a, Y, z + 0.21 * D, 0); lamps.push([a, Y, z + 0.21 * D, 0.8, 1]); trees.push([a, Y, z - 0.21 * D, 'oak', 0.6]); } world.spots.push({ kind: 'parking', x, z, y: Y });
  }
  function dealer(b, x, z, W, D) {
    const p = b.prop; flat(p, x, Y + 0.03, z, W - 8, D - 8, C('#76777a')); const w = 62, d = 30, bz = z - D * 0.2;
    b.f[0].box(x, Y, bz, w, 7.2, d, [1.1, 1.1, 1.1], 3.5, 0, { uv: UV, noTop: true }); p.box(x, Y + 7.2, bz, w + 5, 1.1, d + 6, WHITE, 0, 0, { bottom: true }); p.box(x, Y + 7.45, bz + d / 2 + 3.05, w * 0.5, 0.7, 0.1, C('#ff4d2e'), 1.6); phys.box(x, Y + 4, bz, w, 8, d); world.footprints.push([x, bz, w, d]);
    for (let k = 0; k < 7; k++) { world.parked.push([x - 36 + k * 12, Y + 0.03, z + D * 0.14, Math.PI * 0.8, true]); p.cyl(x - 36 + k * 12, Y - 0.02, z + D * 0.14, 3.2, 3.2, 0.08, WHITE, 0, 20); }
    for (let k = 0; k < 5; k++) { p.cyl(x - 44 + k * 22, Y, z + D * 0.4, 0.08, 0.05, 8, STEEL, 0, 6); p.quad([x - 44 + k * 22, Y + 5, z + D * 0.4], [x - 42.6 + k * 22, Y + 5, z + D * 0.4], [x - 42.6 + k * 22, Y + 7.8, z + D * 0.4], [x - 44 + k * 22, Y + 7.8, z + D * 0.4], C('#e2431f'), 0.5); }
    for (const a of [-30, 0, 30]) lamps.push([x + a, Y, z + D * 0.12, 1, 1]); world.spots.push({ kind: 'dealer', x, z: z + D * 0.29, y: Y });
  }
  function garage(b, x, z, W, D) {
    const p = b.prop; flat(p, x, Y + 0.03, z, W - 8, D - 8, C('#66676a')); const w = 54, d = 26, bz = z - D * 0.24;
    p.box(x, Y, bz, w, 7.6, d, C('#6f6a64'), 0, 0, { top: ROOF }); p.box(x, Y + 7.6, bz, w + 1, 0.7, d + 1, DARK); for (let k = 0; k < 4; k++) { const a = x - 19.5 + k * 13; p.box(a, Y, bz + d / 2 + 0.05, 9.4, 5.2, 0.12, k === 1 ? C('#d9b27a') : C('#9b9d9e'), k === 1 ? 1.2 : 0); for (let q = 1; q < 6; q++) p.box(a, Y + q * 0.87, bz + d / 2 + 0.12, 9.4, 0.05, 0.05, GREY); }
    p.box(x, Y + 5.8, bz + d / 2 + 0.1, 16, 1.4, 0.2, C('#ff4d2e'), 1.8); phys.box(x, Y + 4, bz, w, 8, d); world.footprints.push([x, bz, w, d]);
    building(b, x - 26, z + D * 0.3, 36, 18, 5, 2); for (let k = 0; k < 4; k++) props.add('cone', x + 8 + k * 2.2, Y + 0.03, z + D * 0.02, 0); for (const a of [-16, 12]) lamps.push([x + a, Y, z - D * 0.02, 1.1, 0]);
    world.spots.push({ kind: 'garage', home: 'home', x: x - 6.5, z: z - D * 0.24 + d / 2 + 11, y: Y, yaw: Math.PI }); world.home = { x: x - 6.5, z: z - D * 0.24 + d / 2 + 15, yaw: Math.PI };
  }
  function gas(p, shop, x, y, z, yaw) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (a, c) => [x + cs * a + sn * c, z - sn * a + cs * c], bx = (a, h, c, w, hh, d, col, aux = 0, o = {}) => { const q = at(a, c); p.box(q[0], y + h, q[1], w, hh, d, col, aux, yaw, o); };
    bx(0, 5.2, 0, 22, 0.9, 13, WHITE, 0, { bottom: true }); bx(0, 5.35, 6.55, 22.05, 0.55, 0.06, C('#ff5a36'), 1.7); bx(0, 5.35, -6.55, 22.05, 0.55, 0.06, C('#ff5a36'), 1.7); for (const a of [-6, 0, 6]) for (const c of [-3, 3]) bx(a, 5.14, c, 2.2, 0.06, 0.8, C('#fff6e0'), 2.6, { bottom: true });
    for (const a of [-7, 7]) { bx(a, 0, 0, 0.5, 5.3, 0.5, STEEL); const q = at(a, 0); phys.box(q[0], y + 1.2, q[1], 1.2, 2.4, 6.2, yaw); bx(a, 0, 0, 1.3, 0.18, 6.4, LIGHT); for (const c of [-1.9, 1.9]) { bx(a, 0.18, c, 0.75, 1.75, 0.95, C('#d8d6cf')); bx(a, 1.25, c, 0.78, 0.5, 0.7, C('#1f4650'), 0.9); bx(a, 1.93, c, 0.8, 0.28, 1, C('#ff5a36'), 0.8); } }
    const q = at(0, -13.5); bx(0, 0, -13.5, 17, 3.9, 6, C('#cfcabd'), 0, { top: ROOF }); bx(0, 0.4, -10.45, 13, 2.6, 0.08, C('#e8c894'), 1.1); bx(0, 3.1, -10.42, 17, 0.6, 0.1, C('#ff5a36'), 1.4); phys.box(q[0], y + 2, q[1], 17, 4, 6, yaw);
    bx(12.5, 0, 9, 0.3, 6.5, 0.3, STEEL); bx(12.5, 4, 9, 2.6, 3, 0.3, C('#1b1d20'), 0.1, { bottom: true }); bx(12.5, 6, 9, 2.4, 0.8, 0.36, C('#ff5a36'), 1.8); bx(12.5, 4.3, 9, 2, 1.2, 0.36, C('#ffe6a8'), 0.8);
    lamps.push([x, y, z, 1.6, 1]); const s = at(0, 0); world.spots.push({ kind: 'gas', x: s[0], z: s[1], y, gy: yaw });
  }
  function sidewalkKit(x0, x1, z0, z1, t, open = []) {
    const shut = (q) => open.some((r) => q[0] > r[0] - 1.5 && q[0] < r[1] + 1.5 && q[1] > r[2] - 1.5 && q[1] < r[3] + 1.5);
    // Trees, bins, benches and bus stops along the kerb.
    for (const [ax, az, dx, dz, yaw] of [[x0, z0, 1, 0, Math.PI], [x0, z1, 1, 0, 0], [x0, z0, 0, 1, -Math.PI / 2], [x1, z0, 0, 1, Math.PI / 2]]) {
      const L = dx ? x1 - x0 : z1 - z0, ix = dx ? 0 : ax === x0 ? 1 : -1, iz = dz ? 0 : az === z0 ? 1 : -1, P = (s, o) => [ax + dx * s + ix * o, az + dz * s + iz * o];
      for (let s = 15; s < L - 12; s += 15) { const q = P(s, 1.7); if (t !== 'G' && t !== 'D' && t !== 'H' && !shut(q)) { trees.push([q[0], Y, q[1], 'oak', rng.range(0.5, 0.66)]); props.add('grate', q[0], Y, q[1], 0); } }
      const e = rng.next(), put = (n, s, o, r = yaw) => { const q = P(s, o); if (!shut(q)) props.add(n, q[0], Y, q[1], r); return q; };
      put('bin', 21, 1.2); put('bin', L - 21, 1.2); if (e < 0.55) put('hydrant', 28, 0.7); if (e > 0.3) put('bench', 36, 2.8); if (e > 0.5) put('bench', L - 36, 2.8); if (rng.chance(0.4)) put('planter', 52, 3); if (rng.chance(0.28)) { const q = put('busstop', L / 2 + 6, 2.2); if (!shut(q)) props.solid(q[0], Y, q[1], 1.4, 2.4); } if (rng.chance(0.4)) put('mailbox', 45, 1);
      if (t !== 'G' && t !== 'D' && t !== 'H') for (let s = 24; s < L - 22; s += rng.range(20, 46)) if (rng.chance(0.5)) { const col = rng.chance(0.7) ? rng.pick(['#c8262c', '#e9e2d0', '#2f6f9e', '#2f7d4d', '#e0a92a']) : null; for (let k = 0; k < rng.int(2, 3); k++) { const w = [s + k * 3.1, 4.6]; if (shut(P(...w)) || w[0] > L - 12) continue; put('masa', ...w, yaw + rng.range(-0.2, 0.2)); if (col) { const q = P(...w); props.add('semsiye', q[0], Y, q[1], 0, 1, col); } } }
      kerbLife({ rng, len: L, wide: L > 90, busy: 0.7, solid: (q, r, h) => props.solid(q[0], Y, q[1], r, h), put: (n, s, o, turn = 0, col = null) => { const q = P(s, o); if (shut(q) || s < 6 || s > L - 6) return null; props.add(n, q[0], Y, q[1], yaw + turn, 1, col); return q; } });
      for (let s = 17; s < L - 17; s += 6.3) if (rng.chance(0.4)) { const q = P(s, -1.35); if (!shut(q) && !shut(P(s, 3))) world.parked.push([q[0], CITY_Y, q[1], dx ? (iz > 0 ? Math.PI / 2 : -Math.PI / 2) + (rng.chance(0.1) ? Math.PI : 0) : ix > 0 ? Math.PI : 0]); }
    }
  }
  for (const b of batches.values()) { b.flush(scene); yield 0.6; } yield 0.62;
  { const gb = new GeoBuilder(); for (const g of slabTop) gb.geo(g, null, [1, 1, 1]); const m = new THREE.Mesh(gb.build(), M.paving); m.receiveShadow = true; scene.add(m); }

  /* ----- suburb ----- */
  const wall = ['#d8d0bf', '#c9b79c', '#aab4b5', '#e4ded2', '#b98f73', '#8fa096', '#d9c39b', '#9c6f5d'].map(C), roofs = ['#5b3a30', '#3f4246', '#6e4a36', '#4d4a45'].map(C);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    const b = new Batch(), x0 = RX[i], x1 = RX[i + 1], z0 = RZ[j], z1 = RZ[j + 1];
    for (const sd of [1, -1]) for (let k = 0; k < 4; k++) { const x = x0 + 24 + k * ((x1 - x0 - 48) / 3), z = sd > 0 ? z0 + 27 : z1 - 27; house(b.prop, x, z, sd > 0 ? Math.PI : 0, i === 1 && j === 2 && k === 1 && sd > 0); }
    for (let k = 0; k < 12; k++) { const x = rng.range(x0 + 14, x1 - 14), z = rng.range(z0 + 44, z1 - 44); trees.push([x, terrain.height(x, z) - 0.1, z, rng.chance(0.75) ? 'oak' : 'pine', rng.range(0.6, 1.05)]); } b.flush(scene);
  }
  function house(p, x, z, yaw, own = false) {
    const w = rng.range(10, 13.5), d = rng.range(8.5, 10.5), fl = rng.chance(0.6) ? 2 : 1, h = fl * 2.9 + 0.3, wc = rng.pick(wall), rc = rng.pick(roofs), y = Math.max(terrain.height(x - 5, z), terrain.height(x + 5, z), terrain.height(x, z - 4), terrain.height(x, z + 4)) + 0.25, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const at = (a, c) => [x + cs * a + sn * c, z - sn * a + cs * c], bx = (a, hh, c, ww, hg, dd, col, aux = 0, o = {}) => { const q = at(a, c); p.box(q[0], y + hh, q[1], ww, hg, dd, col, aux, yaw, o); }, P = (a, hh, c) => { const q = at(a, c); return [q[0], y + hh, q[1]]; };
    bx(0, -2.2, 0, w + 0.4, 2.35, d + 0.4, GREY); bx(0, 0.15, 0, w, h, d, wc);
    const gable = (ox, oz, ww, dd, yy, rise, over = 0.55) => { const a = ww / 2 + over, c = dd / 2 + over, t = 0.18; p.quad(P(ox - a, yy - 0.2, oz + c), P(ox + a, yy - 0.2, oz + c), P(ox + a, yy + rise, oz), P(ox - a, yy + rise, oz), rc); p.quad(P(ox + a, yy - 0.2, oz - c), P(ox - a, yy - 0.2, oz - c), P(ox - a, yy + rise, oz), P(ox + a, yy + rise, oz), rc); p.quad(P(ox + a, yy - 0.2 - t, oz + c), P(ox - a, yy - 0.2 - t, oz + c), P(ox - a, yy + rise - t, oz), P(ox + a, yy + rise - t, oz), WHITE); p.quad(P(ox - a, yy - 0.2 - t, oz - c), P(ox + a, yy - 0.2 - t, oz - c), P(ox + a, yy + rise - t, oz), P(ox - a, yy + rise - t, oz), WHITE);
      for (const s of [1, -1]) { const e = ww / 2 * s; if (s > 0) p.tri(P(ox + e, yy, oz + dd / 2), P(ox + e, yy, oz - dd / 2), P(ox + e, yy + rise * 0.96, oz), wc); else p.tri(P(ox + e, yy, oz - dd / 2), P(ox + e, yy, oz + dd / 2), P(ox + e, yy + rise * 0.96, oz), wc); p.bar(P(ox + a * s, yy - 0.28, oz + c), P(ox + a * s, yy + rise - 0.08, oz), 0.16, 0.24, WHITE); p.bar(P(ox + a * s, yy - 0.28, oz - c), P(ox + a * s, yy + rise - 0.08, oz), 0.16, 0.24, WHITE); } };
    gable(0, 0, w, d, h + 0.15, rng.range(2.4, 3.4));
    const win = (a, hh, c, ww, hg, side = 0) => { const lit = rng.chance(0.55) ? rng.range(0.7, 1.5) : 0, g = lit ? C('#c79a5e') : C('#26323a'); if (!side) { bx(a, hh - 0.1, c, ww + 0.24, hg + 0.2, 0.08, WHITE); bx(a, hh, c + 0.03 * Math.sign(c), ww, hg, 0.09, g, lit); bx(a, hh, c + 0.05 * Math.sign(c), 0.07, hg, 0.1, WHITE); } else { bx(c, hh - 0.1, a, 0.08, hg + 0.2, ww + 0.24, WHITE); bx(c + 0.03 * Math.sign(c), hh, a, 0.09, hg, ww, g, lit); } };
    for (let f = 0; f < fl; f++) { for (const a of f ? [-0.3, 0.02, 0.32] : [-0.32, 0.32]) win(a * w, 1.1 + f * 2.9, d / 2, 1.5, 1.35); for (const a of [-0.3, 0.3]) { win(a * w, 1.1 + f * 2.9, -d / 2, 1.6, 1.35); win(a * d * 0.8, 1.1 + f * 2.9, w / 2, 1.2, 1.3, 1); win(a * d * 0.8, 1.1 + f * 2.9, -w / 2, 1.2, 1.3, 1); } }
    bx(0, 0.15, d / 2, 1.15, 2.15, 0.12, rng.pick(['#7a2a22', '#24414a', '#3d2c20', '#2f3b2a'].map(C))); bx(0, 2.45, d / 2 + 0.9, 3.4, 0.16, 1.9, rc, 0, { bottom: true }); for (const a of [-1.5, 1.5]) bx(a, 0.1, d / 2 + 1.7, 0.16, 2.4, 0.16, WHITE); bx(0, -0.6, d / 2 + 0.95, 3.4, 0.7, 2, GREY); bx(1, 2.1, d / 2 + 0.12, 0.18, 0.3, 0.14, C('#ffe2b0'), 3);
    const gs = rng.chance(0.5) ? 1 : -1, gx = gs * (w / 2 + 2.3); bx(gx, -2, 0.4, 4.6, 4.9, 6.4, wc, 0, { top: rc }); bx(gx, 2.9, 0.4, 5.1, 0.22, 6.9, rc, 0, { bottom: true }); bx(gx, 0.02, 3.62, 3.5, 2.4, 0.08, C('#d9d6cc')); for (let q = 1; q < 4; q++) bx(gx, q * 0.6, 3.67, 3.5, 0.04, 0.05, GREY);
    const g0 = at(gx, 3.6), g1 = at(gx, 20.6), hA = y, hB = net.nearest(g1[0], g1[1]).y + 0.17, dv = C('#8b8a85'); p.quad([g0[0] - cs * 1.7, hA + 0.02, g0[1] + sn * 1.7], [g1[0] - cs * 1.7, hB, g1[1] + sn * 1.7], [g1[0] + cs * 1.7, hB, g1[1] - sn * 1.7], [g0[0] + cs * 1.7, hA + 0.02, g0[1] - sn * 1.7], dv);
    if (own) { const c = at(gx, 11), t = 7.4 / 17; world.spots.push({ kind: 'garage', home: 'suburb', x: c[0], z: c[1], y: lerp(hA, hB, t) + 0.03, yaw: yaw + Math.PI }); }
    if (rng.chance(0.6) && !own) { const c = at(gx, 7.5), t = 3.9 / 17; world.parked.push([c[0], lerp(hA, hB, t) + 0.03, c[1], yaw + Math.PI, false, Math.atan2(hB - hA, 17)]); }
    bx(-gs * w * 0.3, h, -d * 0.15, 0.9, 3.6, 0.9, C('#7c4a3a')); const q = at(0, 0); phys.box(q[0], y + 3, q[1], w, 8, d, yaw); const gq = at(gx, 0.4); phys.box(gq[0], y + 1, gq[1], 4.6, 5, 6.4, yaw); world.footprints.push([x, z, 20, 16]);
    for (let k = 0; k < 5; k++) { const a = -w / 2 - 1 + k * 1.6; if (Math.abs(a) < 1.9 || Math.abs(a - gx) < 3) continue; const c = at(a, d / 2 + 0.8); props.add('bush', c[0], terrain.height(c[0], c[1]) - 0.1, c[1], k, rng.range(0.7, 1.1)); }
    if (rng.chance(0.7)) { const c = at(-gs * 9, d / 2 + 6); trees.push([c[0], terrain.height(c[0], c[1]) - 0.1, c[1], 'oak', rng.range(0.55, 0.8)]); }
  }
  yield 0.74;

  /* ----- roadside plots ----- */
  const cb = new Batch(), lotAsphalt = new GeoBuilder();
  for (const l of net.lots) {
    const hw = l.e.spec.w / 2, P = (a, c, h = 0) => [l.x + l.tx * a + l.nx * c, l.y + h, l.z + l.tz * a + l.nz * c], y = l.y + 0.03, near = -(l.d / 2 + 2.1);
    const a = P(-l.w / 2, near, 0.03), b2 = P(l.w / 2, near, 0.03), c = P(l.w / 2 - 3, l.d / 2, 0.03), d = P(-l.w / 2 + 3, l.d / 2, 0.03), uv = [a, b2, c, d].flatMap((q) => [q[0] * 0.09, q[2] * 0.09]); lotAsphalt.quad(a, d, c, b2, [1, 1, 1], 0, [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]); void hw;
    phys.box(l.x, l.y - 0.47, l.z, l.w, 1, l.d + 4, l.yaw, 'road');
    if (l.kind === 'villa') villa(world, cb.prop, l, phys, rng); else if (l.kind === 'belediye') { const g = new Boards(1024, 256); depot(world, cb.prop, l, (x, h, z, w0, w, t) => g.put(x, h, z, w0, w, t, g.draw([['MERIDIAN BELEDİYESİ']].flat(), 'town', 1024, t / w))); g.flush(world); } else if (l.kind === 'gas') { const o = P(0, -2); gas(cb.prop, cb.shop, o[0], y, o[2], l.yaw + Math.PI); }
    else { lines(cb.prop, ...[P(0, l.d / 2 - 4)].map((q) => [q[0], q[2]]).flat(), l.w - 9, 5, l.yaw, y, 9); for (let k = 0; k < 9; k++) if (rng.chance(0.3)) { const q = P(-(l.w - 9) / 2 + (k + 0.5) * ((l.w - 9) / 9), l.d / 2 - 4); world.parked.push([q[0], y, q[2], l.yaw + Math.PI]); }
      const q = P(l.w / 2 - 2, -l.d / 2); props.add('sign', q[0], l.y, q[2], l.yaw + Math.PI); signFace(q[0], l.y + 2.3, q[2], l.yaw + Math.PI, 7); lamps.push([l.x, l.y, l.z, 1, 1]); const pl = P(0, l.d / 2 + 0.6); props.add('parklamp', pl[0], l.y, pl[2], 0); world.spots.push({ kind: 'parking', x: l.x, z: l.z, y: l.y }); }
    if (l.kind === 'gate') { const s = P(0, -2), b = P(l.w / 2 - 9, l.d / 2 - 1), g = new Boards(1024, 512); world.spots.push({ kind: 'gate', x: s[0], y: l.y, z: s[2], yaw: l.yaw + Math.PI / 2 }); for (const a of [-3.4, 3.4]) { const q = P(l.w / 2 - 9 + a, l.d / 2 - 1.2); cb.prop.box(q[0], l.y - 1, q[2], 0.22, 7.4, 0.22, STEEL, 0, l.yaw); } g.put(b[0], l.y + 2.4, b[2], l.yaw + Math.PI, 9, 4, g.draw([['Antalya', '58'], ['Ankara', '594'], ['İstanbul', '777']], 'motor', 1024, 4 / 9, 'TÜRKİYE')); g.flush(world); }
    if (l.kind === 'view') { for (let k = 0; k < 9; k++) { const q = P(-l.w / 2 + k * (l.w / 8), l.d / 2 + 1); cb.prop.box(q[0], l.y - 1, q[2], 0.12, 2.1, 0.12, WOOD); } const q0 = P(-l.w / 2, l.d / 2 + 1, 1), q1 = P(l.w / 2, l.d / 2 + 1, 1); cb.prop.bar(q0, q1, 0.1, 0.14, WOOD); cb.prop.bar([q0[0], q0[1] - 0.5, q0[2]], [q1[0], q1[1] - 0.5, q1[2]], 0.08, 0.12, WOOD); phys.box(...P(0, l.d / 2 + 1, 0.5), l.w, 1.4, 0.3, l.yaw); }
  }
  { // Over the way out to the country: what lies at the end of it.
    const e = net.nodes.get('X_antalya').edges[0], end = e.end ? 1 : -1, E = e.e, g = new Boards(1024, 1024), hw = E.spec.w / 2, S = (d, off) => net.at(E, e.end ? E.len - d : d, off * end, {}), side = S(240, hw + 1.8), mid = S(240, hw * 0.5), inn = S(240, 1.5), tx = side.tx * end, tz = side.tz * end, yaw = Math.atan2(-tx, -tz), w = 6.8, l = ['antalya_serik', 'antalya', 'konya'].map((t) => [BY.get(t).n, String(total(way('meridian', t)).km)]), h = 4;
    late.bar([side.x, side.y - 1, side.z], [side.x, side.y + 9.6, side.z], 0.34, 0.34, STEEL); for (const y of [6.3, 8.9]) late.bar([side.x, side.y + y, side.z], [inn.x, inn.y + y, inn.z], 0.24, 0.24, STEEL); g.put(mid.x - tx * 0.3, mid.y + 5.7, mid.z - tz * 0.3, yaw, w, h, g.draw(l, 'state', 1024, h / w, 'TÜRKİYE')); g.flush(world); props.solid(side.x, side.y, side.z, 0.25, 8);
  }
  yield 0.76; buildZones(world, cb, lotAsphalt); yield 0.77; buildIndustry(world, cb.prop); yield 0.78; buildAuto(world, cb.prop); yield 0.79; buildMarina(world, cb.prop); yield 0.8; for (const _ of new Raceway(world).steps()) { void _; yield 0.81; } terrain.special = (x, z) => world.raceway.surface(x, z);
  yield 0.82; { const m = new THREE.Mesh(lotAsphalt.build(), M.junction); m.receiveShadow = true; scene.add(m); }

  /* ----- landmarks ----- */
  const p = cb.prop;
  { // South Pier and its wheel
    const px = 425, z0 = shoreZ(px) - 52, z1 = shoreZ(px) + 105, y = 4.2, deck = C('#7d6347'); for (let z = z0; z < z1; z += 9) for (const a of [-7, 7]) p.cyl(px + a, -14, z, 0.35, 0.35, 18.2, C('#5c4a37'), 0, 7); p.box(px, y - 0.4, (z0 + z1) / 2, 18, 0.4, z1 - z0, deck, 0, 0, { bottom: true }); p.box(px, y - 0.4, z1 + 19, 50, 0.4, 40, deck, 0, 0, { bottom: true }); for (const a of [-20, 0, 20]) for (const c of [5, 33]) p.cyl(px + a, -14, z1 + c, 0.5, 0.5, 18, C('#5c4a37'), 0, 7);
    phys.box(px, y - 0.4, (z0 + z1) / 2, 18, 0.8, z1 - z0); phys.box(px, y - 0.4, z1 + 19, 50, 0.8, 40);
    const r0 = P3(px, z0 - 20); p.quad([px - 7, r0, z0 - 20], [px - 7, y, z0 + 0.5], [px + 7, y, z0 + 0.5], [px + 7, r0, z0 - 20], deck); phys.trimesh(new Float32Array([px - 7, r0 - 0.4, z0 - 21, px - 7, y, z0 + 0.5, px + 7, y, z0 + 0.5, px + 7, r0 - 0.4, z0 - 21]), new Uint32Array([0, 1, 2, 0, 2, 3]), 'walk');
    const rails = []; for (const s of [-1, 1]) rails.push([[px + s * 8.9, z0], [px + s * 8.9, z1 - 1]]); rails.push([[px - 24.8, z1 - 1], [px - 24.8, z1 + 38.8]], [[px + 24.8, z1 - 1], [px + 24.8, z1 + 38.8]], [[px - 24.8, z1 + 38.8], [px + 24.8, z1 + 38.8]], [[px - 24.8, z1 - 1], [px - 9, z1 - 1]], [[px + 9, z1 - 1], [px + 24.8, z1 - 1]]);
    for (const [a, b] of rails) { p.bar([a[0], y + 1.05, a[1]], [b[0], y + 1.05, b[1]], 0.1, 0.1, WHITE); p.bar([a[0], y + 0.55, a[1]], [b[0], y + 0.55, b[1]], 0.06, 0.06, WHITE); const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3); for (let k = 0; k <= n; k++) p.box(lerp(a[0], b[0], k / n), y, lerp(a[1], b[1], k / n), 0.1, 1.05, 0.1, WHITE); phys.box((a[0] + b[0]) / 2, y + 0.6, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) + 0.2, 1.4, Math.abs(b[1] - a[1]) + 0.2); }
    for (let k = 0; k < 7; k++) { const z = z0 + 12 + k * 22; for (const s of [-1, 1]) { props.add('parklamp', px + s * 8.2, y, z, 0); lamps.push([px + s * 6, y, z, 0.8, 0]); } }
    for (let k = 0; k < 4; k++) { const a = px - 17 + k * 7; p.box(a, y, z1 + 33, 5, 3, 4, [C('#c9402d'), C('#e0b13a'), C('#2f7f86'), C('#e8e0cf')][k]); p.box(a, y + 3, z1 + 33, 5.8, 0.3, 5, WHITE, 0.4); p.box(a, y + 1.1, z1 + 30.95, 4, 1.3, 0.1, C('#ffd9a0'), 1.6); phys.box(a, y + 1.5, z1 + 33, 5, 3, 4); }
    const wh = new GeoBuilder(), R = 25, n = 20; for (const o of [-1.6, 1.6]) for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.283, b = ((k + 1) / 40) * 6.283; wh.bar([Math.cos(a) * R, Math.sin(a) * R, o], [Math.cos(b) * R, Math.sin(b) * R, o], 0.28, 0.28, C('#e8e6df'), k % 2 ? 1.6 : 0.2); wh.bar([Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, o], [Math.cos(b) * R * 0.86, Math.sin(b) * R * 0.86, o], 0.16, 0.16, C('#e8e6df')); }
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.283; for (const o of [-1.6, 1.6]) wh.bar([0, 0, o], [Math.cos(a) * R, Math.sin(a) * R, o], 0.12, 0.12, WHITE, k % 2 ? 1.2 : 0); wh.bar([Math.cos(a) * R, Math.sin(a) * R, -1.6], [Math.cos(a) * R, Math.sin(a) * R, 1.6], 0.12, 0.12, WHITE); }
    const w = new THREE.Mesh(wh.build(), M.prop); w.position.set(px + 4, y + 28, z1 + 18); w.rotation.y = 0.5; w.castShadow = true; scene.add(w); const cab = new GeoBuilder(); cab.box(0, -2.4, 0, 1.9, 1.9, 1.7, C('#c9402d'), 0, 0, { bottom: true }); cab.box(0, -1.5, 0, 1.94, 0.8, 1.74, C('#20333a'), 0.8); const cg = cab.build(), cabs = new THREE.InstancedMesh(cg, M.prop, n); w.add(cabs); cabs.frustumCulled = false; const cm = new THREE.Matrix4();
    world.spinners.push((t) => { const a0 = t * 0.045; w.rotation.z = a0; for (let k = 0; k < n; k++) { const a = (k / n) * 6.283; cm.makeRotationZ(-a0); cm.setPosition(Math.cos(a) * R, Math.sin(a) * R, 0); cabs.setMatrixAt(k, cm); } cabs.instanceMatrix.needsUpdate = true; });
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const c = Math.cos(0.5), sn = Math.sin(0.5), lx = q * 11, lz = s * 2.6; p.bar([px + 4 + lx * c + lz * sn, y, z1 + 18 - lx * sn + lz * c], [px + 4 + lz * sn * 0.9, y + 28, z1 + 18 + lz * c * 0.9], 0.6, 0.6, WHITE); } phys.box(px + 4, y + 2, z1 + 18, 7, 4, 5); world.pier = [px, (z0 + z1) / 2];
  }
  function P3(x, z) { return terrain.height(x, z) + 0.12; }
  yield 0.83; { // Lighthouse
    const x = -1296, z = 262, y = Math.max(terrain.height(x, z), 1.5); p.cyl(x, y - 6, z, 9, 7, 7, C('#5d5850'), 0, 12); for (let k = 0; k < 5; k++) p.cyl(x, y + 1 + k * 4.4, z, 3.4 - k * 0.3, 3.4 - (k + 1) * 0.3, 4.4, k % 2 ? RED : WHITE, 0, 20); p.cyl(x, y + 23, z, 2.8, 2.8, 0.4, DARK, 0, 20); p.cyl(x, y + 23.4, z, 1.5, 1.5, 2.6, C('#fff0c0'), 3, 14); p.cyl(x, y + 26, z, 2.1, 0.1, 1.6, RED, 0, 16); p.box(x + 8, y - 2, z + 2, 7, 6, 5, WHITE, 0, 0.2, { top: RED }); phys.box(x, y + 6, z, 6, 16, 6); world.lighthouse = [x, y + 24.6, z];
  }
  { // Wind farm on the western hills
    const t = new GeoBuilder(); t.cyl(0, -3, 0, 1.7, 0.9, 53, WHITE, 0, 14); t.box(0, 49.4, 0.6, 1.9, 1.9, 5, WHITE, 0, 0, { bottom: true }); const tg = t.build(), bl = new GeoBuilder(); bl.cyl(0, 0, 0, 0.1, 0.1, 0.1, WHITE); for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283, d = [Math.cos(a), Math.sin(a)], s = [-d[1], d[0]]; const q = (r, w, o) => [d[0] * r + s[0] * w, d[1] * r + s[1] * w, o]; bl.quad(q(0.6, -0.6, 0.1), q(0.6, 0.8, -0.1), q(27, 0.18, 0), q(27, -0.12, 0), WHITE); bl.quad(q(0.6, 0.8, -0.12), q(0.6, -0.6, 0.08), q(27, -0.12, -0.02), q(27, 0.18, -0.02), WHITE); } const bg = bl.build();
    [[-1130, -330], [-1010, -705], [-1330, -500], [-1130, -730], [-880, -690], [-1190, -190]].forEach(([x, z], i) => { const y = terrain.height(x, z), a = new THREE.Mesh(tg, M.prop), r = new THREE.Mesh(bg, M.propDouble); a.position.set(x, y, z); a.rotation.y = 0.6; r.position.set(x + Math.sin(0.6) * 3.4, y + 50.4, z + Math.cos(0.6) * 3.4); r.rotation.y = 0.6; r.rotation.order = 'YXZ'; a.castShadow = r.castShadow = true; scene.add(a, r); phys.box(x, y + 5, z, 3, 14, 3); world.beacons.push([x, y + 52, z]); world.footprints.push([x, z, 10, 10]); world.spinners.push((t2, w) => { r.rotation.z = -t2 * 0.9 - i * 1.3; void w; }); });
  }
  { // Summit mast and lodge
    const n = net.nodes.get('SUM'), x = n.x + 8, z = n.z - 46, y = terrain.height(x, z); for (let k = 0; k < 9; k++) for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = 2.4 - k * 0.25, w2 = 2.4 - (k + 1) * 0.25; p.bar([x + a * w, y - 1 + k * 6, z + c * w], [x + a * w2, y - 1 + (k + 1) * 6, z + c * w2], 0.22, 0.22, k % 2 ? WHITE : RED); p.bar([x + a * w, y - 1 + k * 6, z + c * w], [x - c * w2, y - 1 + (k + 1) * 6, z + a * w2], 0.1, 0.1, k % 2 ? WHITE : RED); } p.cyl(x, y + 52, z, 0.2, 0.05, 12, STEEL, 0, 6); world.beacons.push([x, y + 64, z], [x, y + 32, z]); phys.box(x, y + 6, z, 6, 16, 6); world.footprints.push([x, z, 14, 14]);
    house(p, n.x - 38, n.z - 34, 0); }
  { // Lake cabin and jetty
    house(p, LAKE.x + 78, LAKE.z - 52, -Math.PI / 2); const y = LAKE.y + 0.6; p.box(LAKE.x + 58, y - 0.2, LAKE.z - 20, 26, 0.2, 2.4, WOOD, 0, 0.2, { bottom: true }); for (let k = 0; k < 5; k++) p.cyl(LAKE.x + 47 + k * 5.4, y - 6, LAKE.z - 18 - k, 0.16, 0.16, 6.6, WOOD, 0, 6); }
  yield 0.84; { // Suspension bridge over the river
    const e = net.edgeBetween('c_6_3', 'HE'), hw = e.spec.w / 2, sc = net.nearest(riverX(0), 0).s, o = {}, tower = 40, half = 62, Tc = C('#b9462f'), span = [];
    for (const s of [-half, half]) { net.at(e, sc + s, 0, o); for (const sd of [-1, 1]) { const x = o.x, z = o.z + sd * (hw + 2.1); p.box(x, o.y - 18, z, 2.6, 18 + tower, 1.9, Tc); p.box(x, o.y + tower, z, 3.2, 1, 2.5, Tc); phys.box(x, o.y + 4, z, 2.6, 10, 1.9); world.beacons.push([x, o.y + tower + 1.5, z]); } for (const h of [16, 28, 38]) p.box(o.x, o.y + h, o.z, 1.8, 1.6, hw * 2 + 4, Tc, 0, 0, { bottom: true }); p.box(o.x, o.y - 18, o.z, 5, 15.6, hw * 2 + 7, C('#8b8a86')); span.push(o.y); }
    const cab = (s) => { const a = Math.abs(s); return a <= half ? 3.2 + (tower - 3.2) * (s / half) ** 2 : tower * Math.max(0, 1 - (a - half) / 62) ** 1.25; };
    for (const sd of [-1, 1]) for (let s = -124; s < 124; s += 6.2) { const a = net.at(e, sc + s, 0, {}), b = net.at(e, sc + s + 6.2, 0, {}), z = sd * (hw + 2.1); p.bar([a.x, a.y + cab(s), a.z + z], [b.x, b.y + cab(s + 6.2), b.z + z], 0.42, 0.42, Tc); if (Math.abs(s) < 122 && cab(s) > 2) p.bar([a.x, a.y + 0.1, a.z + z], [a.x, a.y + cab(s), a.z + z], 0.09, 0.09, C('#8a5548')); if (Math.round((s + 124) / 6.2) % 2 === 0 && Math.abs(s) < half) world.beadLights.push([a.x, a.y + cab(s) + 0.4, a.z + z]); }
  }
  // Bridge piers down to the river bed or valley floor.
  for (const b of net.bridges) { const e = b.edge, hw = e.spec.w / 2; for (let k = b.i0 + 4; k < b.i1 - 2; k += 8) { const y = e.y[k], g = terrain.height(e.x[k], e.z[k]); if (y - g < 3) continue; const yaw = Math.atan2(-e.tz[k], e.tx[k]); p.box(e.x[k], y - 3.2, e.z[k], 2, 1.4, hw * 2 + 1, C('#9a9892'), 0, yaw, { bottom: true }); for (const sd of [-1, 1]) p.cyl(e.x[k] - e.tz[k] * sd * hw * 0.6, g - 5, e.z[k] + e.tx[k] * sd * hw * 0.6, 1, 1, y - g + 2.2, C('#9a9892'), 0, 10); } }
  // Hotels between the avenue and the beach, plus roadside billboards.
  for (const [x, z, w, d, f, s] of [[-60, 640, 40, 22, 8, 4], [70, 640, 44, 22, 10, 4], [-170, 655, 40, 20, 7, 3], [175, 650, 38, 22, 9, 1], [310, 670, 44, 20, 11, 4], [-320, 660, 40, 20, 6, 2], [60, 470, 36, 24, 6, 2], [-65, 470, 36, 24, 7, 3], [150, 470, 34, 22, 5, 4], [-160, 470, 34, 22, 6, 2], [70, 555, 38, 20, 6, 1], [-70, 555, 38, 20, 8, 1]]) building(cb, x, z, w, d, f, s, { y: terrain.height(x, z) + 0.1 });
  for (const [a, b, t, sd] of [['HM', 'HN', 0.5, 1], ['HA', 'HW', 0.4, 1], ['HL', 'CE', 0.75, -1], ['HN', 'HF', 0.2, -1], ['CW', 'HA', 0.55, 1], ['HE', 'HL', 0.5, 1]]) { const e = net.edgeBetween(a, b), o = net.at(e, e.len * t, sd * (e.spec.w / 2 + 11), {}), yaw = Math.atan2(-o.tx, -o.tz) + sd * 0.35; const y = terrain.height(o.x, o.z); for (const q of [-4, 4]) cb.prop.box(o.x + Math.cos(yaw) * q, y - 1, o.z - Math.sin(yaw) * q, 0.45, 7.2, 0.45, STEEL, 0, yaw); billboard(cb, o.x, y + 6, o.z, yaw, 13); props.solid(o.x, y, o.z, 0.6, 6); lamps.push([o.x + Math.sin(yaw) * 4, y, o.z + Math.cos(yaw) * 4, 0.6, 1]); }
  yield 0.85; cb.flush(scene); yield 0.86;

  /* ----- lamps, signs, signals ----- */
  streetKit(world, rng, late, face, () => {
  for (const [a, b, t, dir, cell] of [['HL', 'HE', 0.35, 1, 12], ['HA', 'HW', 0.35, 1, 12], ['HW', 'HA', 0.4, 1, 14], ['HE', 'HL', 0.35, 1, 14], ['HF', 'HN', 0.62, 1, 12], ['HR', 'HW', 0.35, 1, 14]]) { const e = net.edgeBetween(a, b), fwd = e.a.id === a ? 1 : -1, s = fwd > 0 ? e.len * t : e.len * (1 - t), hw = e.spec.w / 2; void dir; const c = net.at(e, s, fwd * (hw + 1.8), {}), m = net.at(e, s, 0, {}), yaw = Math.atan2(-c.tx * fwd, -c.tz * fwd); if (c.flag) continue; late.bar([c.x, c.y - 1, c.z], [c.x, c.y + 8, c.z], 0.32, 0.32, STEEL); late.bar([c.x, c.y + 7.6, c.z], [m.x, c.y + 7.6, m.z], 0.26, 0.26, STEEL); const f = net.at(e, s, fwd * (hw * 0.52), {}); signFace(f.x + Math.sin(yaw) * 0.2, c.y + 7, f.z + Math.cos(yaw) * 0.2, yaw, cell, 3.1, true); props.solid(c.x, c.y, c.z, 0.2, 8); }
  });
  yield 1;
}

// Lamps, traffic signs and signals along every road of the network. `extra` may hang more signs before the meshes are made.
export function signs(world) { const signG = new GeoBuilder();
  function signFace(x, y, z, yaw, cell, s = 0.78, wide = false) { const cs = Math.cos(yaw), sn = Math.sin(yaw), w = wide ? s * 2 : s, P = (a, h) => [x + cs * a * w / 2 + sn * 0.06, y + (h * s) / 2, z - sn * a * w / 2 + cs * 0.06], u = (cell % 4) / 4, v = 1 - (Math.floor(cell / 4) + 1) / 4, du = wide ? 0.5 : 0.25; signG.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [1, 1, 1], 0, [u, v, u + du, v, u + du, v + 0.25, u, v + 0.25]); }
  return { signG, signFace };
}
export function streetKit(world, rng, late, { signG, signFace }, extra = () => {}) {
  const { scene, net, props } = world, lamps = world.lamps;
  const o = {};
  for (const e of net.edges) {
    const hw = e.spec.w / 2, inCity = e.a.city && e.b.city, town = e.type === 'street' || e.type === 'avenue', gap = e.type === 'highway' ? 42 : town ? 31 : 44;
    const lit = town || e.type === 'highway' || (e.type === 'coast' && Math.abs((e.a.x + e.b.x) / 2) < 900); const base = inCity ? 0.17 : e.spec.walk ? 0.17 : -0.05;
    if (lit) for (let s = e.trimA + 9, k = 0; s < e.len - e.trimB - 6; s += gap, k++) {
      if (e.type === 'highway') { net.at(e, s, 0, o); if (o.flag === 2) continue; const yaw = Math.atan2(-o.tz, o.tx); props.add('lamp2', o.x, o.y + 0.85, o.z, yaw); for (const q of [-1, 1]) { const f = net.at(e, s, q * 4.6, {}); lamps.push([f.x, f.y, f.z, 1.15, 1]); world.lampHeads.push([f.x - q * -o.tz * 1.8, o.y + 10.35, f.z - q * o.tx * 1.8, 1]); } }
      else { const sd = k % 2 ? 1 : -1, off = sd * (hw + 0.85); net.at(e, s, off, o); if (o.flag) continue; const yaw = Math.atan2(-o.tz, o.tx) + (sd > 0 ? 0 : Math.PI); props.add('lamp', o.x, o.y + base, o.z, yaw); props.solid(o.x, o.y, o.z, 0.14, 7); const f = net.at(e, s, off - sd * 2.4, {}); lamps.push([f.x, f.y, f.z, 1, e.type === 'avenue' ? 1 : 0]); world.lampHeads.push([f.x, o.y + 7.55, f.z, e.type === 'avenue' ? 1 : 0]); }
    }
    // Speed limits and bend warnings. Signs face oncoming drivers on their right-hand side.
    const face = (s, dir, cell, kind = 'sign') => { const off = dir * (hw + 1.3); net.at(e, s, off, o); if (o.flag) return; const yaw = Math.atan2(-o.tx * dir, -o.tz * dir); props.add(kind, o.x, o.y + base, o.z, yaw); signFace(o.x, o.y + base + 2.35, o.z, yaw, cell); props.solid(o.x, o.y, o.z, 0.06, 2.5); };
    if (!inCity || rng.chance(0.3)) { const cell = { avenue: 3, street: 0, highway: 2, rural: 1, coast: 1 }[e.type]; if (e.len > 90) { face(e.trimA + 24, 1, cell); face(e.len - e.trimB - 24, -1, cell); } }
    for (const [q, dir] of [[e.b, 1], [e.a, -1]]) if (q.edges.length > 2) { const s = dir > 0 ? e.len - e.trimB - 5 : e.trimA + 5; if (!q.signal && (e.type === 'rural' || e.type === 'coast' || (e.type === 'street' && !q.city))) face(s, dir, 4); else if (town && q.city) face(s - dir * 1.2, dir, 9); }
    if (e.type === 'rural' || e.type === 'coast') for (let k = 14; k < e.n - 14; k += 4) { const c = e.tx[k] * e.tz[k + 6] - e.tz[k] * e.tx[k + 6]; if (Math.abs(c) > 0.42) { const sd = c > 0 ? -1 : 1, s = (k + 3) * e.ds; net.at(e, s, sd * (hw + 1.5), o); if (o.flag) continue; const yaw = Math.atan2(sd * o.tz, -sd * o.tx); props.add('post', o.x, o.y, o.z, yaw); signFace(o.x, o.y + 1.15, o.z, yaw, 8, 0.62); signFace(o.x, o.y + 1.15, o.z, yaw + Math.PI, 8, 0.62); } }
  }
  extra();
  for (const [g, mat] of [[signG, M.sign], [late, M.prop]]) { const m = new THREE.Mesh(g.build(), mat); m.castShadow = true; scene.add(m); }
  world.signals = [];
  for (const n of net.nodes.values()) if (n.signal) for (const a of n.ends) {
    const x = a.x + a.dx * 4 + a.dz * (a.hw + 0.8), z = a.z + a.dz * 4 - a.dx * (a.hw + 0.8), yaw = Math.atan2(a.dx, a.dz), y = n.y + 0.12; props.add('signal', x, y, z, yaw); props.solid(x, y, z, 0.13, 6);
    for (const [r, h] of [[0, 2.9], [5.6, 5.5]]) world.signals.push({ n, q: a.q, x: x - a.dz * r + a.dx * 0.16, y: y + h, z: z + a.dx * r + a.dz * 0.16, nx: a.dx, nz: a.dz, yaw });
  }
}

export function defineProps(pr) {
  const G = () => new GeoBuilder(), def = (n, f, d, mat = M.prop, cast = true) => pr.define(n, once(n, () => { const g = G(); f(g); return g.build(); }), mat, d, cast), pole = C('#4a4e51'), lampG = C('#fff1d6'); defineStreet(pr, G, M.prop);
  def('lamp', (g) => { g.cyl(0, 0, 0, 0.16, 0.12, 0.9, pole, 0, 8); g.cyl(0, 0.9, 0, 0.09, 0.06, 6.7, pole, 0, 7); g.bar([0, 7.5, 0], [0, 7.75, -2], 0.09, 0.09, pole); g.box(0, 7.68, -2.35, 0.3, 0.12, 0.8, pole, 0, 0, { bottom: true }); g.box(0, 7.63, -2.35, 0.24, 0.05, 0.62, lampG, 7, 0, { bottom: true }); }, 420);
  def('lamp2', (g) => { g.cyl(0, 0, 0, 0.13, 0.08, 9.6, pole, 0, 7); for (const s of [-1, 1]) { g.bar([0, 9.4, 0], [0, 9.75, s * 2.4], 0.1, 0.1, pole); g.box(0, 9.7, s * 2.8, 0.32, 0.12, 0.9, pole, 0, 0, { bottom: true }); g.box(0, 9.65, s * 2.8, 0.26, 0.05, 0.7, C('#e8f0ff'), 7, 0, { bottom: true }); } }, 480);
  def('parklamp', (g) => { g.cyl(0, 0, 0, 0.12, 0.05, 0.5, pole, 0, 7); g.cyl(0, 0.4, 0, 0.05, 0.05, 3, pole, 0, 6); g.cyl(0, 3.4, 0, 0.12, 0.2, 0.42, lampG, 5, 8); g.cyl(0, 3.82, 0, 0.27, 0.05, 0.16, pole, 0, 8); }, 220);
  def('signal', (g) => { g.cyl(0, 0, 0, 0.13, 0.09, 6.2, pole, 0, 8); g.bar([0, 6, 0], [-6.1, 6.15, 0], 0.12, 0.12, pole); for (const [x, y] of [[0, 2.9], [-5.6, 5.5]]) { g.box(x, y - 0.55, 0, 0.36, 1.1, 0.26, C('#17191b'), 0, 0, { bottom: true }); g.box(x, y - 0.68, -0.02, 0.6, 1.36, 0.04, C('#101112'), 0, 0, { bottom: true }); } }, 380);
  def('sign', (g) => { g.cyl(0, 0, 0, 0.035, 0.035, 2.75, STEEL, 0, 6); }, 160); def('post', (g) => { g.box(0, 0, 0, 0.09, 1.5, 0.05, STEEL); }, 170);
  def('bench', (g) => { for (const x of [-0.75, 0.75]) g.box(x, 0, 0, 0.07, 0.45, 0.5, DARK); for (let k = 0; k < 3; k++) { g.box(0, 0.44, -0.2 + k * 0.18, 1.8, 0.05, 0.14, WOOD, 0, 0, { bottom: true }); } g.box(0, 0.62, -0.3, 1.8, 0.13, 0.05, WOOD, 0, 0, { bottom: true }); g.box(0, 0.82, -0.33, 1.8, 0.13, 0.05, WOOD, 0, 0, { bottom: true }); }, 110);
  def('bin', (g) => { g.cyl(0, 0, 0, 0.26, 0.3, 0.85, C('#36453d'), 0, 10); g.cyl(0, 0.85, 0, 0.32, 0.2, 0.14, DARK, 0, 10); }, 110); def('hydrant', (g) => { g.cyl(0, 0, 0, 0.13, 0.12, 0.55, C('#c23a22'), 0, 8); g.cyl(0, 0.55, 0, 0.16, 0.04, 0.2, C('#c23a22'), 0, 8); g.box(0, 0.32, 0, 0.42, 0.12, 0.12, C('#d8b13a'), 0, 0, { bottom: true }); }, 90);
  def('planter', (g) => { g.box(0, 0, 0, 1.8, 0.55, 0.8, LIGHT); for (let k = 0; k < 9; k++) { const x = -0.74 + k * 0.185, z = (k % 2) * 0.26 - 0.13, h = 0.16 + ((k * 7) % 4) * 0.04, c = C(['#48692f', '#5a7d38', '#3d5c2b'][k % 3]); g.cyl(x, 0.5, z, 0.13, 0.2, h, c, 0, 7, false); g.cyl(x, 0.5 + h, z, 0.2, 0.07, 0.16, c, 0, 7); for (let q = 0; q < 3; q++) g.cyl(x + Math.cos(q * 2.1 + k) * 0.12, 0.55 + h + (q % 2) * 0.05, z + Math.sin(q * 2.1 + k) * 0.12, 0.035, 0.05, 0.05, C(['#d9365b', '#f2c230', '#f3eee6', '#a24bb5'][k % 4]), 0, 5); } }, 120); def('mailbox', (g) => { g.box(0, 0, 0, 0.5, 1.1, 0.45, C('#c9a227')); g.cyl(0, 1.1, 0, 0.25, 0.12, 0.12, C('#c9a227'), 0, 8); }, 90);
  def('busstop', (g) => { for (const x of [-2, 2]) g.box(x, 0, 0.6, 0.1, 2.5, 0.1, DARK); g.box(0, 2.5, 0, 4.6, 0.12, 1.7, DARK, 0, 0, { bottom: true }); g.box(0, 0.3, 0.62, 4, 2, 0.04, C('#5a727b')); g.box(0, 0.45, 0.3, 3, 0.07, 0.45, WOOD, 0, 0, { bottom: true }); g.box(2.1, 0.3, -0.05, 0.12, 1.9, 1.2, C('#ffe7c2'), 1.1); }, 180);
  def('grate', (g) => { g.box(0, -0.02, 0, 1.5, 0.04, 1.5, DARK); }, 70, M.prop, false); def('cone', (g) => { g.box(0, 0, 0, 0.4, 0.04, 0.4, DARK); g.cyl(0, 0.04, 0, 0.16, 0.03, 0.62, C('#e2571d'), 0, 9); }, 90);
  def('bush', (g) => { const r = new RNG(9); for (let k = 0; k < 7; k++) { const m = new THREE.IcosahedronGeometry(r.range(0.35, 0.6), 1); g.geo(m, mat4(r.range(-0.4, 0.4), r.range(0.3, 0.6), r.range(-0.4, 0.4), r.range(0, 6)), C(r.pick(['#3f5a26', '#4c682d', '#37501f']))); } }, 140);
}
export { laneOffset };
