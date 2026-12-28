// Where a town ends: direction boards, the name board, the toll plaza. Distances come from the national map.
import { BY, IL, other, roadOf, total, way } from './atlas.js';
import { C, COL } from './build.js';

const BIG = ['istanbul', 'ankara', 'izmir', 'bursa', 'antalya', 'adana', 'konya', 'gaziantep', 'trabzon', 'erzurum', 'samsun', 'diyarbakir', 'van', 'kayseri', 'eskisehir', 'mersin'];
// The next town behind an exit and the two nearest big cities on that way.
export function ahead(from, to) { const r = roadOf(from, to); if (!r) return []; const l = [[BY.get(to).n, r.km]]; const far = BIG.filter((b) => b !== from && b !== to).map((b) => [b, way(from, b)]).filter(([, w]) => w[0] === r).map(([b, w]) => [BY.get(b).n, total(w).km]).sort((a, b) => a[1] - b[1]); return [...l, ...far.slice(0, 2)].map(([n, k]) => [n, String(k)]); }
const at = (net, e, end, s, off) => net.at(e, end ? e.len - s : s, off * (end ? -1 : 1), {});
// `end` is 1 when the exit lies at the far end of the edge; s is measured from the exit inwards, `out` is +1 for traffic that leaves.
export function exitSigns({ net, B, K, late, world }, id, x) {
  if (x.sec !== undefined) return; /* the road simply goes on */ const n = net.nodes.get(x.node), q = n?.edges[0]; if (!q) return; const e = q.e, hw = e.spec.w / 2, from = x.from || world.mapId, to = x.to || [id];
  // Seen from the driver who leaves, the right-hand side is `-1` in coordinates that run inwards.
  const lines = to.flatMap((t) => ahead(from, t)).filter((l, i, a) => a.findIndex((m) => m[0] === l[0]) === i).slice(0, 4), kind = roadOf(from, to[0])?.k === 'o' ? 'motor' : 'state'; if (lines.length) for (const s of [760, 330]) {
    if (s > e.len - 60) continue; const c = at(net, e, q.end, s, -(hw + 1.8)), m = at(net, e, q.end, s, -hw * 0.5), f = q.end ? 1 : -1, tx = c.tx * f, tz = c.tz * f, yaw = Math.atan2(-tx, -tz); if (c.flag === 2) continue; late.bar([c.x, c.y - 1, c.z], [c.x, c.y + 8.6, c.z], 0.34, 0.34, COL.steel); const inn = at(net, e, q.end, s, -1.5); late.bar([c.x, c.y + 6.2, c.z], [inn.x, inn.y + 6.2, inn.z], 0.24, 0.24, COL.steel); late.bar([c.x, c.y + 8.2, c.z], [inn.x, inn.y + 8.2, inn.z], 0.24, 0.24, COL.steel); const w = 6.6, h = 1.15 * lines.length + 0.5; B.put(m.x - tx * 0.3, m.y + 5.7, m.z - tz * 0.3, yaw, w, h, B.draw(lines, kind, 512, h / w, x.road)); world.props.solid(c.x, c.y, c.z, 0.25, 8);
  }
  // At the beginning of a country road: what lies ahead for those who have just left the town behind.
  if (world.net && x.road !== undefined && s0(e) > 330) { const l = ahead(to[0], from); if (l.length) for (const s of [280]) { const c = at(net, e, q.end, s, hw + 1.8), m = at(net, e, q.end, s, hw * 0.5), inn = at(net, e, q.end, s, 1.5), f = q.end ? -1 : 1, tx = c.tx * f, tz = c.tz * f, yaw = Math.atan2(-tx, -tz); if (c.flag === 2) continue; late.bar([c.x, c.y - 1, c.z], [c.x, c.y + 8.6, c.z], 0.34, 0.34, COL.steel); for (const y of [6.2, 8.2]) late.bar([c.x, c.y + y, c.z], [inn.x, inn.y + y, inn.z], 0.24, 0.24, COL.steel); const w = 6.6, h = 1.15 * l.length + 0.5; B.put(m.x - tx * 0.3, m.y + 5.7, m.z - tz * 0.3, yaw, w, h, B.draw(l, kind, 512, h / w, x.road)); world.props.solid(c.x, c.y, c.z, 0.25, 8); } return; }
  const name = BY.get(from); if (name && s0(e) > 200) { const c = at(net, e, q.end, 150, hw + 3.4), f = q.end ? -1 : 1, yaw = Math.atan2(-c.tx * f, -c.tz * f); if (!c.flag) { for (const a of [-1.6, 1.6]) K.cell(c.x, c.z).prop.box(c.x + Math.cos(yaw) * a, c.y - 1.5, c.z - Math.sin(yaw) * a, 0.14, 5, 0.14, COL.steel); B.put(c.x, c.y + 1.6, c.z, yaw, 4.6, 2.1, B.draw([name.n.toLocaleUpperCase('tr'), `Rakım ${name.alt}`], 'town', 512, 2.1 / 4.6)); } }
}
const s0 = (e) => e.len;
// Names along a road between two towns: the next place, a tunnel, a river, the height of the pass. One board for each direction, on its right-hand side.
export function wayBoards({ net, B, late, world, def }) {
  const main = def.main || (net.edges.some((e) => e.type === 'highway') ? 'highway' : 'rural'), L = []; for (const e of net.edges) if (e.type === main && e.len > 120) for (let k = 0; k < e.n; k += 3) L.push([e.x[k], e, k * e.ds]);
  const near = (x) => { let b = null, d = 30; for (const q of L) if (Math.abs(q[0] - x) < d) { d = Math.abs(q[0] - x); b = q; } return b; };
  for (const q of def.board) for (const f of [1, -1]) {
    let hit = null; for (const o of [0, 30, -30, 60, 100]) { const p = near(q.x - f * (q.off + o)); if (!p || p[2] < p[1].trimA + 14 || p[2] > p[1].len - p[1].trimB - 14) continue; const c = net.at(p[1], p[2], 0, {}); if (c.flag !== 2) { hit = [p, c]; break; } } if (!hit) continue;
    const [[, e, s], c0] = hit, t = Math.sign(c0.tx) * f || 1, tx = c0.tx * t, tz = c0.tz * t, w = q.small ? 3.4 : 5.2, h = (q.small ? 0.95 : 1.25) * q.lines.length + 0.25;
    // The side that lies at the driver's right hand.
    const probe = net.at(e, s, 1, {}), r = (probe.x - c0.x) * -tz + (probe.z - c0.z) * tx > 0 ? 1 : -1, c = net.at(e, s, r * (e.spec.w / 2 + (c0.flag ? 0.7 : 2.2) + w / 2), {}), yaw = Math.atan2(-tx, -tz), cs = Math.cos(yaw), sn = Math.sin(yaw), y = c0.y + (q.small ? 1.7 : 2.3);
    for (const a of [-w * 0.36, w * 0.36]) late.bar([c.x + cs * a, c0.y - 1.6, c.z - sn * a], [c.x + cs * a, y + h, c.z - sn * a], 0.13, 0.13, COL.steel); B.put(c.x - tx * 0.12, y, c.z - tz * 0.12, yaw, w, h, B.draw(f < 0 && q.back ? q.back : q.lines, q.kind, q.small ? 384 : 512, h / w)); if (!c0.flag) world.props.solid(c.x, c0.y, c.z, 0.3, 3);
  }
}
// Toll plaza on motorways: a roof over both carriageways with the lane signs, two islands at the edge. The lanes themselves stay free.
export function tollGate({ net, K, B, late, world, plots }, id, x) {
  if (x.sec !== undefined) return; const n = net.nodes.get(x.node), q = n?.edges[0]; if (!q) return; const from = x.from || world.mapId, r = roadOf(from, (x.to || [id])[0]); if (!x.toll && r?.k !== 'o') return; const e = q.e, s = x.tollAt || Math.min(230, e.len * 0.4), c = at(net, e, q.end, s, 0), hw = e.spec.w / 2, yaw = Math.atan2(-c.tz, c.tx), g = K.cell(c.x, c.z).prop; if (c.flag) return; void late; void plots; void IL; void other;
  const F = K.frame(c.x, c.y, c.z, Math.atan2(c.tx, c.tz)), W = hw * 2 + 9; F.box(g, 0, 6.4, 0, W, 0.9, 13, COL.white, 0, { bottom: true }); for (const d of [-6.55, 6.55]) { F.box(g, 0, 6.5, d, W + 0.05, 0.6, 0.06, C('#0b6b3a'), 0.5); } for (const a of [-hw - 3, hw + 3]) { F.box(g, a, -1, 0, 1.4, 7.4, 9, COL.light); const p = F.at(a, 0); world.phys.box(p[0], c.y + 3, p[1], 1.6, 7, 9, yaw + Math.PI / 2); F.box(g, a, 0, 0, 2.4, 0.25, 12, C('#d9a51e')); } F.box(g, 0, 0.8, 0, 0.5, 5.6, 0.5, COL.steel); for (const a of [-hw * 0.72, -hw * 0.32, hw * 0.32, hw * 0.72]) for (const d of [-1, 1]) { if (Math.sign(a) === d) continue; F.box(g, a, 6.36, d * 3, 2.4, 0.06, 0.8, C('#fff6e0'), 2.4, { bottom: true }); }
  for (const f of [1, -1]) { const m = B.draw(['HGS / OGS', r ? `${r.a.n} – ${r.b.n}` : ''], 'motor', 512, 0.32), y = Math.atan2(c.tx, c.tz) + (f > 0 ? 0 : Math.PI), p = F.at(0, f * 6.75); B.put(p[0], c.y + 7.5, p[1], y, 8, 2.56, m); } world.lamps.push([c.x, c.y, c.z, 1.6, 1]); (world.tolls ||= []).push({ x: c.x, z: c.z, y: c.y, e, s: q.end ? e.len - s : s, r });
}
