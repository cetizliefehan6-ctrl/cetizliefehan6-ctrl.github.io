// Famous places can be reached: a stone path leads from the nearest street to each of them, a brown sign stands where it begins, and at its end there is room to stop and a board that tells the story.
// Places that stand far outside get a lane wide enough for a car.
import { BILGI } from './bilgi.js';
import { L } from '../config.js';
import { MAP } from './active.js';
import { C } from './build.js';
import { Plots } from './land.js';
import { clamp } from '../util.js';

const STONE = C('#b9ad98'), WOOD = C('#5a3a20'), DARK = C('#2b2d30'), FARR = 95;
const nameOf = (s) => (Array.isArray(s.n) ? s.n : [s.n, s.n]);
/* generator, like every builder of a town */
export function* ziyaret(world, K, B, plots, def) {
  const { net, terrain } = world, S = world.sights || [], land = def.L, wet = (x, z) => land.shore(x, z) < 3 || land.river(x, z) < 4, H = (x, z) => terrain.height(x, z); let n = 0, seen = 0;
  for (const s of [...S, ...S]) {
    if (s.water || s.at || def.road) continue; const second = ++seen > S.length; if (++n % 4 === 0) yield 0.11; const w = s.W || [s.w, s.w], R = Math.max(...w) / 2, cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    // where the line from (x, z) meets the outline of the place
    const rim = (x, z) => { const dx = x - s.x, dz = z - s.z, a = dx * cs - dz * sn, b = dx * sn + dz * cs, k = Math.min((w[0] / 2 + 1.5) / Math.max(1e-3, Math.abs(a)), (w[1] / 2 + 1.5) / Math.max(1e-3, Math.abs(b))); return k >= 1 ? null : [s.x + dx * k, s.z + dz * k]; };
    let done = null; if (second) { const o = S.filter((q) => q.at && q !== s).map((q) => [Math.hypot(q.at[0] - s.x, q.at[2] - s.z), q]).sort((a, b) => a[0] - b[0])[0]; if (!o || o[0] > R + 260) continue; const [ax, ay, az] = o[1].at, b = rim(ax, az); if (!b) continue; const len = Math.hypot(b[0] - ax, b[1] - az); done = { e: null, a: { x: ax, y: ay - 0.05, z: az }, b, len, ux: (b[0] - ax) / (len || 1), uz: (b[1] - az) / (len || 1), wd: 3.4 }; }
    else for (const pass of [0, 1]) for (const r of [R + 45, R + 120, R + 320, R + 1100]) {
      if (done || (pass && r > R + 400)) break; const best = new Map(); net.hash.each(s.x, s.z, r, (q) => { const e = q.e; if (e.type === 'highway' || e.flag[q.k] || e.dead) return; const d = Math.hypot(e.x[q.k] - s.x, e.z[q.k] - s.z), k = `${e.id}:${q.k >> 3}`; if (!best.has(k) || best.get(k)[0] > d) best.set(k, [d, e, q.k]); });
      for (const [, e, k] of [...best.values()].sort((a, b) => a[0] - b[0]).slice(0, 16)) {
        const sk = clamp(k * e.ds, e.trimA + 7, Math.max(e.trimA + 7, e.len - e.trimB - 7)), c = net.at(e, sk, 0, {}), side = -(s.x - c.x) * c.tz + (s.z - c.z) * c.tx >= 0 ? 1 : -1, a = net.at(e, sk, side * (e.spec.w / 2 + 0.2), {}), b = rim(a.x, a.z); if (!b) { done = { e, sk, side, a, b: [a.x, a.z], len: 0 }; break; }
        const len = Math.hypot(b[0] - a.x, b[1] - a.z), ux = (b[0] - a.x) / (len || 1), uz = (b[1] - a.z) / (len || 1), wd = len > FARR ? 6 : 3.4, m = Math.max(1, Math.round(len / 6)); let ok = true;
        for (let i = 1; i < m && ok; i++) { const x = a.x + ux * (i / m) * len, z = a.z + uz * (i / m) * len; if (wet(x, z) || !plots.free(Plots.box(x, z, wd, 5, Math.atan2(ux, uz)))) ok = false; /* the second time round it may cross another street */ else if (!pass && i * 6 > 14) { const q = net.nearest(x, z, 9); if (q && q.e !== e && q.dist < q.e.spec.w / 2 + 1) ok = false; } } if (ok) { done = { e, sk, side, a, b, len, ux, uz, wd }; break; }
      }
    }
    if (!done) continue; const { e, sk, side, a, b, len, ux, uz, wd } = done, nm = nameOf(s), far = len > FARR;
    if (len > 3) { // the path itself, laid on the ground in short pieces
      const m = Math.max(1, Math.ceil(len / 3.5)), px = -uz, pz = ux, row = (i) => { const t = i / m, x = a.x + ux * t * len, z = a.z + uz * t * len, o = []; for (const q of [-1, 0, 1]) { const X = x + px * q * wd / 2, Z = z + pz * q * wd / 2; o.push([X, Math.max(H(X, Z), i === 0 ? a.y - 0.02 : -99) + 0.07, Z]); } o[1][1] = Math.max(o[1][1], (o[0][1] + o[2][1]) / 2 - 0.02); return o; }; let p = row(0);
      for (let i = 1; i <= m; i++) { const q = row(i), on = net.nearest(q[1][0], q[1][2], 9); if (e && on && on.e !== e && on.dist < on.e.spec.w / 2 + 1.2) { p = q; continue; } const g = K.cell(q[1][0], q[1][2]).pave, uv = (Q) => Q.flatMap((c) => [c[0] / 2.4, c[2] / 2.4]); for (const j of [0, 1]) { const Q = [p[j], p[j + 1], q[j + 1], q[j]]; g.quad(...Q, STONE, 0, uv(Q)); } p = q; }
      for (let d = 6; d < len; d += 12) world.footprints.push([a.x + ux * d, a.z + uz * d, 13, 13, wd + 3, 12, Math.atan2(ux, uz)]); for (let d = 2.5; d < len; d += 5) plots.add(Plots.box(a.x + ux * d, a.z + uz * d, wd + 0.8, 6, Math.atan2(ux, uz)));
    }
    // the place to stop at, in front of it
    const r = far ? 11 : Math.min(6, 2.4 + len * 0.25), cx = len ? b[0] - ux * Math.min(len * 0.5, far ? r * 0.9 : 1) : a.x, cz = len ? b[1] - uz * Math.min(len * 0.5, far ? r * 0.9 : 1) : a.z, y = H(cx, cz) + 0.08; if (len > 8) { const g = K.cell(cx, cz).pave; const rings = r > 7 ? 5 : 2, seg = 20, f = (t, k) => { const A = (t / seg) * 6.2832, q = Math.max(0.25, (r * k) / rings), X = cx + Math.cos(A) * q, Z = cz + Math.sin(A) * q; return [X, H(X, Z) + 0.1, Z]; }; for (let k = 0; k < rings; k++) for (let i = 0; i < seg; i++) { const Q = [f(i, k), f(i + 1, k), f(i + 1, k + 1), f(i, k + 1)]; g.quad(...Q, STONE, 0, Q.flatMap((c) => [c[0] / 2.4, c[2] / 2.4])); } world.footprints.push([cx, cz, r * 2 + 4, r * 2 + 4, r * 2 + 4, r * 2 + 4, 0]); plots.add(Plots.box(cx, cz, r * 2, r * 2, 0)); }
    // a low board with the name beside the end of the path
    if (B) { const ox = len ? -uz : 0, oz = len ? ux : 0, bx = cx + ox * (Math.min(r, 4) + 0.3), bz = cz + oz * (Math.min(r, 4) + 0.3), yw = len ? Math.atan2(-ux, -uz) : s.yaw, by = H(bx, bz), g = K.cell(bx, bz).prop; for (const q of [-0.62, 0.62]) g.box(bx + Math.cos(yw) * q, by + 0.55, bz - Math.sin(yw) * q, 0.07, 1.1, 0.07, WOOD, 0, yw); g.box(bx, by + 1.32, bz, 1.5, 0.66, 0.05, WOOD, 0, yw); B.put(bx, by + 1.02, bz, yw, 1.42, 0.6, B.draw([nm[1]], 'brown', 256, 0.42));
      if (e && len > 16) { const fw = [ [1, e.spec.w / 2 + 1.1], [-1, -(e.spec.w / 2 + 1.1)] ]; for (const [dir, off] of fw) { const at = clamp(sk - dir * 13, 3, e.len - 3), o = net.at(e, at, off, {}); if (o.flag) continue; const yS = Math.atan2(-dir * o.tx, -dir * o.tz), right = dir * side > 0, t = B.draw([right ? [`${nm[1]}`, `${Math.round(len / 10) * 10} m ▶`] : [`◀ ${nm[1]}`, `${Math.round(len / 10) * 10} m`]], 'brown', 512, 0.2); if (!t) break; const gy = H(o.x, o.z), q = K.cell(o.x, o.z).prop; for (const k2 of [-0.9, 0.9]) q.box(o.x + Math.cos(yS) * k2, gy + 1.2, o.z - Math.sin(yS) * k2, 0.08, 2.4, 0.08, DARK, 0, yS); q.box(o.x, gy + 2.15, o.z, 2.3, 0.52, 0.05, DARK, 0, yS); B.put(o.x, gy + 1.92, o.z, yS, 2.2, 0.44, t); } } }
    s.at = [cx, y, cz, r]; s.len = len;
  }
}
// What can be done where one stands now: get out of the car, or read the board and walk round.
export function gez(g, p, foot, slow) {
  const S = g.world?.sights; if (!S || g.tr.road) return null; for (const s of S) { if (!s.at || Math.abs(p.y - s.at[1]) > 6) continue; const d = Math.hypot(p.x - s.at[0], p.z - s.at[2]), nm = L(...nameOf(s)); if (foot ? d > Math.max(5, s.at[3] + 2) : d > Math.max(16, s.at[3] + 8) || !slow) continue; if (!foot) return { t: L(`${nm}: get out and look round`, `${nm}: inip gez`), f: () => g.action('vehicle') }; return { t: L(`${nm}: read the board`, `${nm}: tabelayı oku`), f: () => card(g, s) }; } return null;
}
const EN = [[/MÖ (.+)/, '$1 BC'], ['yüzyıl sonu', 'century, late'], ['yüzyıl', 'century'], ['Roma dönemi', 'Roman'], ['Hellenistik dönem', 'Hellenistic'], ['İlk kule', 'First tower'], ['İlk century', 'First centuries'], ['lar', ''], ['bin', 'millennium'], ['sonrası', 'and later'], ['Mayıs', 'May']], when = (t) => L(EN.reduce((a, [x, y]) => a.replace(x, y), t), t);
function card(g, s) {
  const n = nameOf(s), b = BILGI[n[1]], d = g.save.data.tr, k = `${d.map}|${n[1]}`, first = !(d.kart ||= []).includes(k), at = L(...(MAP.cur?.n || ['', ''])); if (first) { d.kart.push(k); g.career.xp(30); g.earn?.(25, L('Travel diary', 'Gezi defteri'), 'drive', `gez:${k}`); g.persist?.(); }
  const body = b ? `<b>${when(b[0])}</b>${b[0] ? ' · ' : ''}${at}<br><br>${L(b[2], b[1])}` : `${at}`; g.ui.info(L(...n), `${body}<br><br><small>${first ? L('Written into your travel diary · +30 XP', 'Gezi defterine yazıldı · +30 XP') : L('Already in your travel diary', 'Gezi defterinde var')} · ${d.kart.length} ${L('places', 'yer')}</small>`);
}
