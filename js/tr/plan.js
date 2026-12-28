// Short way of writing a town: quarters by name, main roads, exits. Everything else follows from it.
import { quarter } from './kit.js';
import { BY } from './atlas.js';

const HW = { free: true, ramp: true };
// Motorway or ring road that other roads may join.
export const H = (pts, o = {}) => ['highway', pts, { ...HW, ...o }];
export const A = (pts, n, o = {}) => ['avenue', pts, { ramp: true, n: n && (Array.isArray(n) ? n : [n, n]), ...o }];
export const S = (pts, n, o = {}) => ['coast', pts, { ramp: true, n: n && (Array.isArray(n) ? n : [n, n]), ...o }];
export const R = (pts, n, o = {}) => ['rural', pts, { ramp: true, n: n && (Array.isArray(n) ? n : [n, n]), ...o }];
export function town(d) {
  const at = BY.get(d.id), Q = Object.entries(d.Q).map(([id, q]) => ({ id, ...q, n: Array.isArray(q.n) ? q.n : [q.n, q.n] })), exits = {};
  for (const [id, [x, z, ...to]] of Object.entries(d.exits)) exits[id] = { at: [x, z], node: `X_${id}`, to: to.length ? to : [id] };
  // A main road whose end lies on an exit point carries that exit's name.
  const name = (p) => { for (const [id, x] of Object.entries(exits)) if (Math.hypot(p[0] - x.at[0], p[1] - x.at[1]) < 3) return `X_${id}`; return undefined; };
  // Mountain roads end at a car park with a view.
  const tops = d.roads.filter((r) => r[2]?.open && !r[2].gate).map((r) => ({ kind: 'park', at: r[1][r[1].length - 1], w: 42, d: 24, on: ['rural'] }));
  return { ...d, lots: [...(d.lots || []), ...tops], city: at.p, n: [at.n, at.n], region: at.r, alt: at.alt, quarters: Q, exits, solar: d.solar ?? ['akdeniz', 'ege', 'guneydogu'].includes(at.r), palms: d.palms ?? ['akdeniz', 'ege'].includes(at.r), roads: () => [...d.roads.map(([t, p, o]) => [t, p, { ...o, from: name(p[0]), to: name(p[p.length - 1]) }]), ...Q.flatMap((q) => quarter(q))] };
}
