// All maps of the country. A town appears here only when it has really been built and driven.
import { landing } from './land.js';
import { graphing } from './kit.js';
import { LAND } from './viraj.js';
import { corridor } from './corridor.js';
import { ROADS } from './atlas.js';
import small, { TOWNS } from './city/genel.js';
import real from './city/gercek.js';

const CITY = {
  istanbul: () => import('./city/istanbul.js'),
  ankara: () => import('./city/ankara.js'),
  izmir: () => import('./city/izmir.js'),
  bursa: () => import('./city/bursa.js'),
  antalya: () => import('./city/antalya.js'),
  trabzon: () => import('./city/trabzon.js'),
  erzurum: () => import('./city/erzurum.js'),
  gaziantep: () => import('./city/gaziantep.js'),
  eskisehir: () => import('./city/eskisehir.js'),
  konya: () => import('./city/konya.js'),
  adana: () => import('./city/adana.js'),
  mersin: () => import('./city/mersin.js'),
  kayseri: () => import('./city/kayseri.js'),
  samsun: () => import('./city/samsun.js'),
  diyarbakir: () => import('./city/diyarbakir.js'),
  van: () => import('./city/van.js'),
  mugla: () => import('./city/mugla.js'),
  balikesir: () => import('./city/balikesir.js'),
  sakarya: () => import('./city/sakarya.js'),
  kocaeli: () => import('./city/kocaeli.js'),
};
// All towns stand on their real road map (city/gercek.js). The twenty above also have a drawing of their own, which gives the landmarks and is the fallback; the other sixty-one have a short row each.
export const DRAWN = Object.keys(CITY), SMALL = Object.keys(TOWNS), READY = [...DRAWN, ...SMALL];
// Muğla keeps its drawing: it shows the old town and Bodrum together, which lie forty kilometres apart.
const OWN = new Set(['mugla']);
// Reads the description and prepares what every builder needs: the land and the road graph.
// `ends` is what a country road finds at its two ends when that is not the town itself. With `lazy` the last part of the work is left to `finish`, which does it in steps.
// How far a road of a town may be moved: not into the water, a stadium or a famous place.
export const roomOf = (def) => { const l = [...(def.arenas || []).map((a) => [a.at[0], a.at[1], a.R]), ...(def.landmarks || []).filter((q) => q.at && !q.water && q.k !== 'stadium' && q.k !== 'bridge').map((q) => [q.at[0], q.at[1], Math.hypot(...(q.size || [30, 30])) / 2 + 9])]; return (x, z) => { let d = def.L?.shore ? def.L.shore(x, z) - 16 : 1e4; for (const q of l) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2] - 12); return d; }; };
export function* finish(def) { if (def && !def.G) { def.L = yield* landing(def); yield 0; def.G = yield* graphing(def.roads(), null, def.road ? LAND : undefined, def.road ? null : roomOf(def)); } return def; }
export async function loadMap(id, ends = {}, lazy = false) {
  if (!id || id === 'home') return null; let def;
  if (id.startsWith('yol:')) { const r = ROADS.find((q) => q.id === id.slice(4)); if (!r) return null; def = await corridor(r, ends); } else { if (CITY[id]) { const own = (await CITY[id]()).default; def = OWN.has(id) ? own : await real(id, own).catch((e) => { console.warn('map', id, e); return own; }); } else if (TOWNS[id]) def = await real(id).catch(() => small(id)); else return null; }
  if (!lazy) for (const _ of finish(def)) void _; return def;
}
