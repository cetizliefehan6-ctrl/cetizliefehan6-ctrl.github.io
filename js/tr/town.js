// Fills a drawn town: plots along every street, landmarks, parks, filling stations, signs. The town plan says what stands where; this file says how.
import { ziyaret } from './ziyaret.js';
import * as THREE from 'three';
import { RNG, GeoBuilder, clamp, lerp, smoothstep } from '../util.js';
import { M } from '../materials.js';
import { defineProps, signs, streetKit } from '../city.js';
import { depot } from '../belediye.js';
import { Plots } from './land.js';
import { C, COL, Kit, PAL } from './build.js';
import { LM as MARKS } from './landmarks.js';
import { anitkabir } from './anitkabir.js';
import { ANIT } from './anit.js';
import { EV, yoreOf, ev } from './yore.js';
import { stadium } from './stadium.js';
import { Boards } from './boards.js';
import { ghosts } from './ghosts.js';
import { horizon } from './far.js';
import { exitSigns, tollGate, wayBoards } from './gates.js';
import { kerbLife, promenade, shopFront } from './sokak.js';

const LM = { ...MARKS, ...ANIT, stadium, anitkabir };
// How the quarters are built: width and depth of a house, gaps, distance from the pavement.
const STYLE = {
  eski: { w: [8, 13], d: [9, 13], gap: [0.5, 2], set: [0.7, 1.4], pal: PAL.old, kind: 'old', shop: 0.5, roof: 'tile', back: 0.95 },
  apart: { w: [14, 22], d: [12, 16], gap: [1.5, 5], set: [1.6, 3.2], pal: PAL.pastel, kind: 'apart', shop: 0.55, roof: 0.6, back: 0.85 },
  tas: { w: [11, 17], d: [13, 17], gap: [0, 0], set: [0.5, 1], pal: PAL.stone, kind: 'stone', shop: 0.9, roof: 0.35, back: 0.9 },
  site: { w: [20, 26], d: [16, 20], gap: [14, 24], set: [9, 15], pal: PAL.pastel, kind: 'apart', shop: 0.06, roof: 0.15, back: 0.5, green: true },
  kule: { w: [28, 40], d: [26, 34], gap: [12, 22], set: [8, 13], tower: true, back: 0.25, green: true },
  is: { w: [22, 34], d: [18, 24], gap: [3, 8], set: [3, 5], pal: PAL.pastel, kind: 'office', shop: 0.9, roof: 0, face: [3, 5, 5, 4, 1, 0], back: 0.6 },
  sanayi: { w: [28, 52], d: [24, 36], gap: [7, 14], set: [8, 13], hall: true, back: 0.7 },
  otel: { w: [28, 44], d: [18, 24], gap: [16, 28], set: [9, 15], pal: PAL.white, kind: 'apart', shop: 0.2, roof: 0, back: 0.2, green: true },
  beyaz: { w: [9, 13], d: [9, 12], gap: [1, 6], set: [1, 3], pal: PAL.white, kind: 'old', shop: 0.35, roof: 0.6, back: 0.55, face: [4] },
  bazalt: { w: [9, 14], d: [10, 14], gap: [0, 1], set: [0.5, 1], pal: PAL.basalt, kind: 'old', shop: 0.55, roof: 0, back: 0.9 },
  tasra: { w: [9, 13], d: [9, 12], gap: [4, 14], set: [4, 9], pal: PAL.pastel, kind: 'house', shop: 0.08, roof: 1, back: 0.4, green: true },
  villa: { w: [11, 16], d: [10, 13], gap: [9, 20], set: [6, 11], pal: PAL.white, kind: 'house', shop: 0, roof: 1, back: 0.2, green: true },
};

export function* buildTown(world, def) {
  const { scene, net, terrain, props } = world, L = def.L, rng = new RNG(def.city * 97 + 5), trees = world.treeSpots, lamps = world.lamps, K = new Kit(world, rng), plots = new Plots(), late = new GeoBuilder(), face = signs(world), B = new Boards(def.road ? 1024 : 2048, 2048), o = {};
  defineProps(props); ghosts(world); const sun = !!def.solar, tree = (x, z, k = null, s = rng.range(0.6, 1)) => trees.push([x, terrain.height(x, z) - 0.1, z, k || (rng.chance(def.pine ?? 0.3) ? 'pine' : 'oak'), s]);
  // Free of every road, junction and the water?
  const nodesNear = [...net.nodes.values()].filter((n) => n.edges.length > 2), clear = (x, z, pad) => { let ok = L.shore(x, z) > 7 && L.river(x, z) > 9; if (!ok) return false; net.hash.each(x, z, 30, (q) => { if (!ok) return; const e = q.e, r = e.spec.w / 2 + (e.spec.walk ? 3.3 : 2.4) + pad, dx = e.x[q.k] - x, dz = e.z[q.k] - z; if (dx * dx + dz * dz < r * r) ok = false; }); if (ok) for (const n of nodesNear) if ((n.x - x) ** 2 + (n.z - z) ** 2 < 190 && Math.hypot(n.x - x, n.z - z) < 13.5 + pad) return false; return ok; };
  const pts = (x, z, w, d, yaw) => { const cs = Math.cos(yaw), sn = Math.sin(yaw), r = []; for (const a of [-0.5, 0, 0.5]) for (const c of [-0.5, 0, 0.5]) r.push([x + cs * a * w + sn * c * d, z - sn * a * w + cs * c * d]); return r; }, room = (x, z, w, d, yaw, pad = 0.2) => { const n = Math.ceil(Math.max(w, d) / 14), P = n > 1 ? grid(x, z, w, d, yaw, n) : pts(x, z, w, d, yaw); return P.every((p) => clear(p[0], p[1], pad)) && plots.free(Plots.box(x, z, w, d, yaw, pad)); };
  const low = (x, z, w, d, yaw) => { let a = 1e9, b = -1e9; for (const p of pts(x, z, w, d, yaw)) { const h = terrain.height(p[0], p[1]); a = Math.min(a, h); b = Math.max(b, h); } return [a, b]; };

  /* ----- plots cut into the land ----- */
  const asphalt = new GeoBuilder(); for (const l of net.lots) { plots.add(Plots.box(l.x, l.z, l.w + 2, l.d + 3, l.yaw)); roadside(l); } yield 0.05;
  // The painted walls of the region are made one by one, so that no single step takes long.
  for (const t of new Set((def.road ? [def.road.a.id, def.road.b.id] : [def.id]).flatMap((k) => yoreOf(k) || []))) { K.wall(EV[t].wall); yield 0.02; } M.stone(); yield 0.03;
  /* ----- landmarks ----- */
  // A landmark is moved to the nearest free spot when a street runs where the plan wants it.
  const miss = []; for (const m of def.landmarks || []) { let [x, z] = m.at; const f = LM[m.k], W = m.size || [36, 36], yaw = m.yaw || 0; if (!f) continue; if (!m.water) { let ok = false; for (let r = 0; r <= (m.free ?? 170) && !ok; r += 9) for (let k = 0, n = r ? Math.ceil(r / 5) + 6 : 1; k < n && !ok; k++) { const a = (k / n) * 6.283, u = m.at[0] + Math.cos(a) * r, v = m.at[1] + Math.sin(a) * r; if (room(u, v, W[0], W[1], yaw, 0)) { x = u; z = v; ok = true; } } if (!ok) { miss.push(`${m.k} ${m.at} ${m.free ?? ''}`); continue; } } if (!m.water) plots.add(Plots.box(x, z, W[0] + (m.pad || 0), W[1] + (m.pad || 0), yaw)); const [a, b] = m.water ? [0, 0] : low(x, z, W[0] * 0.8, W[1] * 0.8, yaw); if (!m.water) world.footprints.push([x, z, Math.abs(Math.cos(yaw)) * W[0] + Math.abs(Math.sin(yaw)) * W[1], Math.abs(Math.sin(yaw)) * W[0] + Math.abs(Math.cos(yaw)) * W[1], W[0], W[1], yaw]); f(K, x, m.water ? m.y || 0 : Math.min(b + 0.1, a + 3), z, yaw, m); if (m.n) (world.sights ||= []).push({ n: m.n, x, z, yaw, w: Math.max(...W), W: [W[0], W[1]], water: !!m.water, k: m.m || m.k }); } world.miss = miss;
  for (const e of net.edges) for (const d of e.deck || []) { if (d.name === def.stoneBridge || def.stone?.includes(d.name)) LM.arches(K, e, d); else if (def.hang?.[d.name]) LM.suspension(K, e, { ...d, half: def.hang[d.name].half }, def.hang[d.name]); }
  yield* ziyaret(world, K, B, plots, def); yield 0.12;
  /* ----- parks ----- */
  for (const p of def.parks || []) { const [x, z] = p.at, r = p.r || 40; plots.add(Plots.box(x, z, r * 1.7, r * 1.7, 0)); for (let k = 0, n = Math.round(r * r * 0.02); k < n; k++) { const a = rng.range(0, 6.283), q = r * Math.sqrt(rng.next()), u = x + Math.cos(a) * q, v = z + Math.sin(a) * q; if (q > 7 && clear(u, v, 1.5)) tree(u, v, p.tree, rng.range(0.7, 1.15)); } if (p.pool) { const y = terrain.height(x, z), g = K.cell(x, z).prop; g.cyl(x, y - 1, z, 6, 6, 1.6, COL.light, 0, 22); g.cyl(x, y + 0.6, z, 5.4, 5.4, 0.03, C('#2d6470'), 0.4, 22); g.cyl(x, y, z, 0.9, 0.5, 2.6, COL.light, 0, 10); world.phys.box(x, y + 0.5, z, 9, 2, 9); } for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, u = x + Math.cos(a) * 10, v = z + Math.sin(a) * 10, y = terrain.height(u, v); props.add('bench', u, y, v, Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI); if (k % 2) { props.add('parklamp', u + 2, y, v, 0); lamps.push([u + 2, y, v, 0.6, 0]); } } }
  /* ----- houses along the streets ----- */
  const BUSY = { eski: 1.25, tas: 1.1, bazalt: 1.1, is: 1.2, beyaz: 1.2, apart: 0.8, otel: 1, site: 0.5, kule: 0.6, sanayi: 0.2, tasra: 0.7 }, built = [], total = net.edges.length; let done = 0;
  for (const e of [...net.edges].sort((a, b) => b.spec.w - a.spec.w)) {
    if (++done % 2 === 0) yield 0.12 + (0.5 * done) / total; if (e.type === 'highway' || (e.type === 'rural' && !def.road)) continue; const hw = e.spec.w / 2, wk = e.spec.walk ? 3.2 : 2.6;
    for (const sd of [1, -1]) {
      const runs = []; let s = e.trimA + 1.5; const end = e.len - e.trimB - 1.5;
      while (s < end - 7) {
        net.at(e, s + 5, sd * (hw + wk + 12), o); const q = L.quarterAt(o.x, o.z), S = q && STYLE[q.style]; if (!S || (e.type === 'rural' && !q.rural)) { s += 9; continue; } if (e.type === 'coast' && rng.chance(0.1)) { s += 14; continue; } let w = rng.range(...S.w), d = rng.range(...S.d); const set = rng.range(...S.set); if (s + w > end) { w = end - s; if (w < S.w[0] * 0.8) break; }
        let ok = false; for (let t = 0; t < 3 && !ok; t++) { net.at(e, s + w / 2, sd * (hw + wk + set + d / 2), o); ok = !o.flag && room(o.x, o.z, w, d, Math.atan2(o.tz * sd, -o.tx * sd)); if (!ok) { d *= 0.78; if (t === 1) w *= 0.8; } } if (!ok) { s += 5; continue; }
        const yaw = Math.atan2(o.tz * sd, -o.tx * sd), y = Math.min(net.at(e, s, 0, {}).y, o.y, net.at(e, s + w, 0, {}).y) + 0.17, [h0, h1] = low(o.x, o.z, w, d, yaw); if (h1 - y > 6.5 || y - h0 > 13) { s += 6; continue; } const H = house(S, q, o.x, y, o.z, yaw, w, d, Math.max(0.6, y - h0), e.type === 'avenue' || e.type === 'coast'); plots.add(Plots.box(o.x, o.z, w, d, yaw)); runs.push([s, s + w, set]); built.push({ x: o.x, z: o.z, y, yaw, w, d, S, q }); if (H?.shops) { const at = net.at(e, s + w / 2, 0, {}), dir = Math.cos(yaw) * at.tx - Math.sin(yaw) * at.tz > 0 ? 1 : -1, x0 = o.x, z0 = o.z; shopFront(props, rng, { x: x0, z: z0, y, yaw, w: H.w, d: H.d, at: (a) => net.at(e, clamp(s + w / 2 + a * dir, 0, e.len), 0, {}).y + 0.168 }, BUSY[q.style] ?? 0.6); }
        if (S.green && rng.chance(0.8)) { const t = net.at(e, s + rng.range(0, w), sd * (hw + wk + set * 0.5), {}); if (clear(t.x, t.z, 0.6)) tree(t.x, t.z, null, rng.range(0.5, 0.85)); } s += w + rng.range(...S.gap);
      }
      pavement(e, sd, hw + wk, runs);
    }
  }
  // Along the water: a paved walk with a rail on the sea side of every shore road.
  yield 0.62; if (def.quay !== false) for (const e of net.edges) if (e.type === 'coast') for (const sd of [1, -1]) { if (e.len > 60) yield 0.63; let run = null; const hw = e.spec.w / 2, flush = (s) => { if (run !== null && s - run > 12) quay(e, sd, hw, run, s); run = null; }; for (let s = e.trimA; s < e.len - e.trimB; s += 6) { net.at(e, s, sd * (hw + 16), o); if (!o.flag && L.shore(o.x, o.z) < 34 && L.shore(o.x, o.z) < L.shore(net.at(e, s, 0, {}).x, net.at(e, s, 0, {}).z)) { if (run === null) run = s; } else flush(s); } flush(e.len - e.trimB); }
  function quay(e, sd, hw, a, b) { const W = 5.4, n = Math.ceil((b - a) / 6), P = [], I = []; let p = null; for (let k = 0; k <= n; k++) { const s = lerp(a, b, k / n), i = net.at(e, s, sd * hw, {}), j = net.at(e, s, sd * (hw + W), {}), y = i.y + 0.17, q = [[i.x, i.y - 0.05, i.z], [i.x, y, i.z], [j.x, y, j.z], [j.x, y - 3.2, j.z]], g = K.cell(i.x, i.z); if (p) { for (let t = 0; t < 3; t++) { const Q = sd > 0 ? [p[t], p[t + 1], q[t + 1], q[t]] : [q[t], q[t + 1], p[t + 1], p[t]]; g.pave.quad(...Q, [1, 1, 1], 0, Q.flatMap((c) => [c[0] / 4 + c[1] / 4, c[2] / 4])); const c = P.length / 3; P.push(...p[t], ...p[t + 1], ...q[t + 1], ...q[t]); I.push(c, c + 1, c + 2, c, c + 2, c + 3); } const u = [p[2][0], p[2][1] + 0.95, p[2][2]], v = [q[2][0], q[2][1] + 0.95, q[2][2]]; g.det.bar(u, v, 0.07, 0.07, COL.dark); g.det.bar([u[0], u[1] - 0.42, u[2]], [v[0], v[1] - 0.42, v[2]], 0.04, 0.04, COL.dark); world.phys.wall({ x: p[2][0], y: p[2][1], z: p[2][2], nx: 0, nz: 0 }, { x: q[2][0], y: q[2][1], z: q[2][2], nx: 0, nz: 0 }, 0, 0.2, 1); } g.det.box(q[2][0], q[2][1], q[2][2], 0.08, 0.95, 0.08, COL.dark); if (k % 7 === 3) { const m = net.at(e, s, sd * (hw + W - 1.3), {}); props.add('bench', m.x, y, m.z, Math.atan2(-m.tz * sd, m.tx * sd)); } p = q; } world.phys.trimesh(new Float32Array(P), new Uint32Array(I), 'walk'); if (world.promenade) world.promenade.push({ e, sd, a, b, off: hw + 2.6 }); else world.promenade = [{ e, sd, a, b, off: hw + 2.6 }]; promenade({ rng, len: b - a, put: (nm, s, off, turn = 0, col = null) => { const m = net.at(e, a + s, sd * (hw + off), {}); if (!m.flag) props.add(nm, m.x, m.y + 0.17, m.z, Math.atan2(m.tz * sd, -m.tx * sd) + turn, 1, col); }, lamp: (s, off) => { const m = net.at(e, a + s, sd * (hw + off), {}); if (m.flag) return; props.add('parklamp', m.x, m.y + 0.17, m.z, 0); lamps.push([m.x, m.y, m.z, 0.55, 0]); world.lampHeads.push([m.x, m.y + 3.75, m.z, 0]); } }); }
  // A second row in the courtyards.
  let nb = 0; for (const row of [1, 2]) for (const b of [...built]) { if (++nb % 24 === 0) yield 0.66; if (b.row === 2 || (b.row || 0) !== row - 1 || !rng.chance(b.S.back * (row > 1 ? 0.5 : 1))) continue; const w = b.w * rng.range(0.7, 0.95), d = b.d * rng.range(0.8, 1), g = b.d / 2 + d / 2 + rng.range(4, 9), x = b.x - Math.sin(b.yaw) * g, z = b.z - Math.cos(b.yaw) * g; if (!room(x, z, w, d, b.yaw, 1.2)) continue; const [h0, h1] = low(x, z, w, d, b.yaw); if (h1 - h0 > 7) continue; house({ ...b.S, shop: 0 }, b.q, x, h0 + Math.min(1.2, h1 - h0) + 0.1, z, b.yaw + (rng.chance(0.5) ? Math.PI : 0), w, d, 1.6, false); plots.add(Plots.box(x, z, w, d, b.yaw)); built.push({ ...b, x, z, w, d, row }); }
  yield 0.7;
  // Trees in what is left of the quarters.
  for (const q of def.quarters) { yield 0.72; const X = q.poly.map((p) => p[0]), Z = q.poly.map((p) => p[1]), st = STYLE[q.style], step = st?.green ? 17 : st?.hall ? 40 : 21; for (let x = Math.min(...X); x < Math.max(...X); x += step) for (let z = Math.min(...Z); z < Math.max(...Z); z += step) { const u = x + rng.range(-7, 7), v = z + rng.range(-7, 7); if (L.quarterAt(u, v) === q && rng.chance(q.trees ?? 0.75) && clear(u, v, 1.4) && plots.free(Plots.box(u, v, 4.4, 4.4, 0))) tree(u, v, st?.green || st?.hall ? null : 'oak', rng.range(0.55, 0.85)); } }
  function house(S, q, x, y, z, yaw, w, d, lo, big) {
    const fl = q.fl, floors = rng.int(fl[0], fl[1]) + (big && !S.tower ? 1 : 0); if (S.hall) return K.hall({ x, y, z, yaw, w, d, h: rng.range(6, 10), low: lo }); if (S.tower) return K.tower({ x, y, z, yaw, w, d, floors, low: lo });
    // Old quarters and villages are built the way the province builds; the second kind of house is mixed in.
    const Y = yoreOf(def.road ? ((q.c?.[0] ?? -1) < 0 ? def.road.a.id : def.road.b.id) : def.id); if (Y && floors < 5 && S !== STYLE.villa && (S.kind === 'house' ? rng.chance(def.road ? 0.72 : 0.4) : S.kind === 'old' || S.kind === 'stone')) return ev(K, { x, y, z, yaw, w, d, floors: Math.min(3, floors), type: Y[Y.length > 1 && rng.chance(0.34) ? 1 : 0], shops: floors > 1 && rng.chance(big ? S.shop : S.shop * 0.5), low: lo });
    return K.block({ x, y, z, yaw, w, d, floors, kind: S.kind, pal: q.pal ? PAL[q.pal] : S.pal, face: S.face ? rng.pick(S.face) : S.kind === 'stone' ? rng.pick([1, 3]) : null, shops: floors > 1 && rng.chance(big ? Math.max(S.shop, 0.85) * (S.shop ? 1 : 0) : S.shop), low: lo, roof: rng.chance(q.roof ?? S.roof) ? 'tile' : 'flat', sun: sun && rng.chance(0.75) });
  }
  // Paving between the kerb-side walk and the house fronts.
  function pavement(e, sd, off, runs) {
    if (!runs.length) return; const m = []; for (const r of runs) { const l = m[m.length - 1]; if (l && r[0] - l[1] < 7) { l[1] = r[1]; l[2] = Math.max(l[2], r[2]); } else m.push([...r]); } const P = [], I = [];
    for (const [a, b, set] of m) { const n = Math.max(1, Math.ceil((b - a) / 7)), out = off + Math.min(set, 5) + 1.2; let p = null; for (let k = 0; k <= n; k++) { const s = lerp(a, b, k / n), i = net.at(e, s, sd * (off - 0.05), {}), j = net.at(e, s, sd * out, {}), y = i.y + 0.168, q = [[i.x, y, i.z], [j.x, y, j.z], [j.x, y - 1.6, j.z]]; if (p) { const g = K.cell(i.x, i.z).pave, uv = (A) => A.flatMap((c) => [c[0] / 4, c[2] / 4 + c[1] / 4]); for (const [t, w] of [[0, 1], [1, 2]]) { const Q = sd > 0 ? [p[t], p[w], q[w], q[t]] : [q[t], q[w], p[w], p[t]]; g.quad(...Q, [1, 1, 1], 0, uv(Q)); } const c = P.length / 3; P.push(...p[0], ...p[1], ...q[1], ...q[0]); I.push(c, c + 1, c + 2, c, c + 2, c + 3); } p = q; } } if (I.length) world.phys.trimesh(new Float32Array(P), new Uint32Array(I), 'walk');
  }
  yield 0.76;

  /* ----- life at the kerb ----- */
  for (const e of net.edges) {
    const hw = e.spec.w / 2; if (!e.spec.walk) continue; if (e.id % 4 === 0) yield 0.78; const mid = net.at(e, e.len / 2, 0, {}), q = L.quarterAt(mid.x, mid.z) || L.quarterAt(mid.x + 40, mid.z) || L.quarterAt(mid.x, mid.z + 40);
    for (const sd of [1, -1]) {
      for (let s = e.trimA + 10; s < e.len - e.trimB - 8; s += e.type === 'avenue' ? 13 : 19) { net.at(e, s, sd * (hw + 1.5), o); if (o.flag) continue; if (rng.chance(q?.trees ?? 0.72) && !(def.palms && q?.style === 'otel')) { trees.push([o.x, o.y + 0.15, o.z, def.palms && L.shore(o.x, o.z) < 130 ? 'palm' : 'oak', rng.range(0.45, 0.66)]); props.add('grate', o.x, o.y + 0.17, o.z, 0); } }
      const yaw = (p) => Math.atan2(p.tz * sd, -p.tx * sd), put = (n, s, off, turn = 0) => { const p = net.at(e, s, sd * (hw + off), {}); if (!p.flag && s > e.trimA + 4 && s < e.len - e.trimB - 4) props.add(n, p.x, p.y + 0.17, p.z, yaw(p) + turn); return p; };
      put('bin', e.trimA + 16, 0.9); if (rng.chance(0.5)) put('bench', e.trimA + 27, 2.4); if (rng.chance(0.3)) put('planter', e.trimA + 41, 2.7); if (e.len > 90 && (e.type === 'avenue' || rng.chance(0.25))) { const p = put('busstop', e.len / 2 + 7, 2, 0); if (!p.flag) props.solid(p.x, p.y, p.z, 1.4, 2.4); }
      { const busy = BUSY[q?.style] ?? 0.4, len = e.len - e.trimA - e.trimB; kerbLife({ rng, len, wide: e.type === 'avenue', busy, solid: (p, r, h) => props.solid(p.x, p.y, p.z, r, h), put: (n, s, off, turn = 0, col = null) => { const p = net.at(e, e.trimA + s, sd * (hw + off), {}); if (p.flag || s < 4 || s > len - 4) return null; props.add(n, p.x, p.y + 0.17, p.z, yaw(p) + turn, 1, col); return p; } }); if (sd > 0 && e.type === 'street' && q && ['eski', 'is', 'tas', 'bazalt', 'beyaz'].includes(q.style) && rng.chance(0.34)) for (let s = e.trimA + 16; s < e.len - e.trimB - 12; s += 27) { const p = net.at(e, s, 0, {}); if (!p.flag) props.add('ip', p.x, p.y, p.z, Math.atan2(p.tx, p.tz)); } }
      if (e.type === 'street') for (let s = e.trimA + 9; s < e.len - e.trimB - 9; s += 6.3) if (rng.chance(q?.parked ?? 0.34)) { net.at(e, s, sd * (hw - 1.35), o); if (!o.flag) world.parked.push([o.x, o.y, o.z, sd > 0 ? Math.atan2(-o.tx, -o.tz) : Math.atan2(o.tx, o.tz), false, Math.atan(o.ty || 0) * sd]); }
    }
  }
  // Rails and lights on the great bridges stand on the deck, so they come after the houses.
  yield 0.82; world.homes = built.map((b) => [b.x, b.z, b.q.id]);
  quarterNames(); if (def.board) wayBoards({ world, net, B, def, late }); for (const [id, x] of Object.entries(def.exits || {})) { yield 0.83; exitSigns({ world, net, B, K, def, late }, id, x); tollGate({ world, net, K, def, late, B, plots }, id, x); }
  for (const e of net.edges) if (e.dead) { const end = e.b.edges.length < 2, c = net.at(e, end ? e.len - 2.5 : 2.5, 0, {}), hw = e.spec.w / 2, F = K.frame(c.x, c.y, c.z, Math.atan2(c.tx, c.tz)), g = K.cell(c.x, c.z).prop; for (let k = 0; k < 6; k++) F.box(g, -hw + (k + 0.5) * (hw / 3), -0.4, 0, hw / 3, 1.3, 0.35, k % 2 ? COL.white : C('#b3231c')); world.phys.box(c.x, c.y + 0.4, c.z, hw * 2, 1.6, 0.5, Math.atan2(-c.tz, c.tx) + Math.PI / 2); }
  /* ----- roadside plots ----- */
  function roadside(l) {
    const y = l.y + 0.03, near = -(l.d / 2 + 2.1), P = (a, c, h = 0) => [l.x + l.tx * a + l.nx * c, l.y + h, l.z + l.tz * a + l.nz * c], q = [P(-l.w / 2, near, 0.03), P(l.w / 2, near, 0.03), P(l.w / 2, l.d / 2, 0.03), P(-l.w / 2, l.d / 2, 0.03)], uv = q.flatMap((v) => [v[0] * 0.09, v[2] * 0.09]); asphalt.quad(q[0], q[3], q[2], q[1], [1, 1, 1], 0, [uv[0], uv[1], uv[6], uv[7], uv[4], uv[5], uv[2], uv[3]]); world.phys.box(l.x, l.y - 0.47, l.z, l.w, 1, l.d + 4, l.yaw, 'road');
    const front = l.yaw + Math.PI, bays = (c0, n, chance, turn = 0) => { for (let k = 0; k < n; k++) { const a = -l.w / 2 + 3 + (k + 0.5) * ((l.w - 6) / n), c = P(a, c0); K.cell(l.x, l.z).prop.box(...P(a - (l.w - 6) / n / 2, c0, 0.02), 0.12, 0.035, 5, COL.white, 0, l.yaw); if (rng.chance(chance)) world.parked.push([c[0], y, c[2], l.yaw + turn]); } };
    if (l.kind === 'gas') { const g = P(0, -1); gas(g[0], y, g[2], front); }
    if (l.kind === 'park') { bays(l.d / 2 - 4, Math.floor(l.w / 3.2), 0.45, Math.PI); if (l.d > 26) bays(-l.d / 2 + 5, Math.floor(l.w / 3.2), 0.4); world.spots.push({ kind: 'parking', x: l.x, z: l.z, y: l.y }); lamps.push([l.x, l.y, l.z, 1.2, 1]); props.add('parklamp', l.x, l.y, l.z, 0); }
    if (l.kind === 'rest') { const g = P(-l.w * 0.3, -2); gas(g[0], y, g[2], front); const b = P(l.w * 0.2, l.d / 2 - 10); K.block({ x: b[0], y, z: b[2], yaw: front, w: l.w * 0.44, d: 15, floors: 2, kind: 'office', face: 1, shops: true, low: 1, roof: 'flat' }); const n = Math.floor((l.w * 0.5) / 3.2); for (let k = 0; k < n; k++) { const c = P(-l.w * 0.03 + k * 3.2, -l.d / 2 + 7); if (rng.chance(0.4)) world.parked.push([c[0], y, c[2], l.yaw]); } world.spots.push({ kind: 'rest', x: P(l.w * 0.2, 2)[0], z: P(l.w * 0.2, 2)[2], y: l.y }); lamps.push([...P(l.w * 0.2, 0), 1.3, 1]); }
    if (l.kind === 'dealer') { const b = P(0, l.d / 2 - 11), F = K.frame(b[0], y, b[2], front), c = K.cell(b[0], b[2]); F.box(c.f[0], 0, 0, 0, l.w - 12, 6.6, 18, [1.1, 1.1, 1.1], 3.5); F.box(c.prop, 0, 6.6, 0, l.w - 9, 1, 21, COL.white, 0, { bottom: true }); F.box(c.prop, 0, 6.8, 10.6, (l.w - 12) * 0.5, 0.6, 0.1, C('#ff4d2e'), 1.5); K.solid(b[0], y, b[2], front, l.w - 12, 18, 7.6, 0.5); const n = Math.floor((l.w - 8) / 7); for (let k = 0; k < n; k++) { const p = P(-(l.w - 8) / 2 + (k + 0.5) * ((l.w - 8) / n), -l.d / 2 + 5); world.parked.push([p[0], y, p[2], l.yaw + 0.5, true]); } lamps.push([...P(0, -4), 1.4, 1]); const s = P(0, -1); world.spots.push({ kind: 'dealer', x: s[0], z: s[2], y: l.y }); }
    if (l.kind === 'tune') { const b = P(0, l.d / 2 - 9); K.hall({ x: b[0], y, z: b[2], yaw: front, w: l.w - 10, d: 15, h: 6.4, low: 0.6 }); const s = P(0, -2); world.spots.push({ kind: 'tune', x: s[0], z: s[2], y: l.y, yaw: l.yaw }); lamps.push([...P(0, -4), 1.2, 0]); }
    if (l.kind === 'belediye') depot(world, K.cell(l.x, l.z).prop, l, (x, h, z, yaw, w, t) => B.put(x, h, z, yaw, w, t, B.draw([`${def.n[1].toLocaleUpperCase('tr')} BELEDİYESİ`], 'town', 512, t / w)));
    if (l.kind === 'port') LM.port(K, ...P(0, 4), front, { w: l.w - 4 });
  }
  function gas(x, y, z, yaw) {
    const F = K.frame(x, y, z, yaw), g = K.cell(x, z).prop, col = C(rng.pick(['#d8232a', '#0e6cb5', '#e58a13', '#1c8a4b'])); F.box(g, 0, 5.2, 0, 22, 0.9, 13, COL.white, 0, { bottom: true }); for (const s of [-1, 1]) F.box(g, 0, 5.35, s * 6.55, 22.05, 0.55, 0.06, col, 1.5); for (const a of [-6, 0, 6]) for (const c of [-3, 3]) F.box(g, a, 5.14, c, 2.2, 0.06, 0.8, C('#fff6e0'), 2.6, { bottom: true });
    for (const a of [-7, 7]) { F.box(g, a, 0, 0, 0.5, 5.3, 0.5, COL.steel); const q = F.at(a, 0); world.phys.box(q[0], y + 1.2, q[1], 1.2, 2.4, 6.2, yaw); F.box(g, a, 0, 0, 1.3, 0.18, 6.4, COL.light); for (const c of [-1.9, 1.9]) { F.box(g, a, 0.18, c, 0.75, 1.75, 0.95, C('#d8d6cf')); F.box(g, a, 1.25, c, 0.78, 0.5, 0.7, C('#1f4650'), 0.9); F.box(g, a, 1.93, c, 0.8, 0.28, 1, col, 0.8); } }
    const q = F.at(0, -13); F.box(g, 0, 0, -13, 17, 3.9, 6, C('#cfcabd'), 0, { top: COL.roof }); F.box(g, 0, 0.4, -9.95, 13, 2.6, 0.08, C('#e8c894'), 1.1); F.box(g, 0, 3.1, -9.92, 17, 0.6, 0.1, col, 1.2); world.phys.box(q[0], y + 2, q[1], 17, 4, 6, yaw); F.box(g, 12.5, 0, 9, 0.3, 6.5, 0.3, COL.steel); const r = B.draw([['BENZİN', def.fuel || '53,40'], ['MOTORİN', '54,10'], ['LPG', '27,90']], 'white', 256, 1), t = F.at(12.5, 9.2); F.box(g, 12.5, 3.6, 9, 3, 3, 0.3, COL.dark, 0, { bottom: true }); B.put(t[0], y + 3.7, t[1], yaw, 2.8, 2.8, r); lamps.push([x, y, z, 1.6, 1]); world.spots.push({ kind: 'gas', x, z, y, gy: yaw });
  }
  function quarterNames() { const seen = new Map(); for (const e of net.edges) { if (e.type === 'highway' || e.len < 60) continue; let was = null; for (let s = e.trimA + 12; s < e.len - e.trimB - 12; s += 12) { net.at(e, s, 0, o); const q = L.quarterAt(o.x, o.z); if (q && was !== null && was !== q && (seen.get(q.id) || 0) < 3) { const p = net.at(e, s, e.spec.w / 2 + 1.6, {}); if (!p.flag) { const yaw = Math.atan2(-p.tx, -p.tz), g = K.cell(p.x, p.z).prop; for (const a of [-1, 1]) g.box(p.x + Math.cos(yaw) * a, p.y, p.z - Math.sin(yaw) * a, 0.08, 2.9, 0.08, COL.steel); B.put(p.x, p.y + 2.1, p.z, yaw, 2.6, 0.8, B.draw([q.n[1]], 'town', 256, 0.31)); seen.set(q.id, (seen.get(q.id) || 0) + 1); } } was = q || 0; } } }
  yield 0.84; yield* K.flush(scene); yield* horizon(world, def); { const m = new THREE.Mesh(asphalt.build(), M.junction); m.receiveShadow = true; if (asphalt.count) scene.add(m); } yield 0.93;
  streetKit(world, rng, late, face); B.flush(world);
  // Nothing grows on the pitch or under the stands.
  for (const a of world.arenas || []) { const c = Math.cos(a.yaw), s = Math.sin(a.yaw); for (let i = trees.length - 1; i >= 0; i--) { const p = trees[i][0] - a.x, q = trees[i][2] - a.z; if (Math.abs(p * c - q * s) < a.ha + 3 && Math.abs(p * s + q * c) < a.hc + 3) trees.splice(i, 1); } }
  world.spots.push(...world.ghostSpots); void clamp; void smoothstep; yield 1;
}
const grid = (x, z, w, d, yaw, n) => { const cs = Math.cos(yaw), sn = Math.sin(yaw), r = []; for (let i = 0; i <= n + 1; i++) for (let j = 0; j <= n + 1; j++) { const a = (i / (n + 1) - 0.5) * w, c = (j / (n + 1) - 0.5) * d; r.push([x + cs * a + sn * c, z - sn * a + cs * c]); } return r; };
