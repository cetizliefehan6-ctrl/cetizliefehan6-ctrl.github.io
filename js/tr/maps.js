// All maps of the country. A town appears here only when it has really been built and driven.
import { landing } from './land.js';
import { graphing } from './kit.js';
import { LAND } from './viraj.js';
import { DISTRICTS } from './atlas.js';
import { readId, stretch } from './parca.js';
import small, { TOWNS } from './city/genel.js';
import real from './city/gercek.js';

const CITY = {
  istanbul: async () => (await import('./city/istanbul.js')).default,
  ankara: async () => (await import('./city/anadolu.js')).ankara,
  izmir: async () => (await import('./city/akdeniz.js')).izmir,
  bursa: async () => (await import('./city/marmara.js')).bursa,
  antalya: async () => (await import('./city/akdeniz.js')).antalya,
  trabzon: async () => (await import('./city/dogu.js')).trabzon,
  erzurum: async () => (await import('./city/dogu.js')).erzurum,
  gaziantep: async () => (await import('./city/dogu.js')).gaziantep,
  eskisehir: async () => (await import('./city/anadolu.js')).eskisehir,
  konya: async () => (await import('./city/anadolu.js')).konya,
  adana: async () => (await import('./city/akdeniz.js')).adana,
  mersin: async () => (await import('./city/akdeniz.js')).mersin,
  kayseri: async () => (await import('./city/anadolu.js')).kayseri,
  samsun: async () => (await import('./city/dogu.js')).samsun,
  diyarbakir: async () => (await import('./city/dogu.js')).diyarbakir,
  van: async () => (await import('./city/dogu.js')).van,
  balikesir: async () => (await import('./city/marmara.js')).balikesir,
  sakarya: async () => (await import('./city/marmara.js')).sakarya,
  kocaeli: async () => (await import('./city/marmara.js')).kocaeli,
};
// All towns stand on their real road map (city/gercek.js). The nineteen above also have a drawing of their own, which gives the landmarks and is the fallback; the other provinces have a short row each, and the districts come from the map alone.
export const DRAWN = Object.keys(CITY), SMALL = [...Object.keys(TOWNS), ...DISTRICTS.filter((q) => !q.in).map((q) => q.id)], READY = [...DRAWN, ...SMALL];
// Reads the description and prepares what every builder needs: the land and the road graph.
// `ends` is what a country road finds at its two ends when that is not the town itself. With `lazy` the last part of the work is left to `finish`, which does it in steps.
// How far a road of a town may be moved: not into the water, a stadium or a famous place.
export const roomOf = (def) => { const l = [...(def.arenas || []).map((a) => [a.at[0], a.at[1], a.R]), ...(def.landmarks || []).filter((q) => q.at && !q.water && q.k !== 'stadium' && q.k !== 'bridge').map((q) => [q.at[0], q.at[1], Math.hypot(...(q.size || [30, 30])) / 2 + 9])]; return (x, z) => { let d = def.L?.shore ? def.L.shore(x, z) - 16 : 1e4; for (const q of l) d = Math.min(d, Math.hypot(x - q[0], z - q[1]) - q[2] - 12); return d; }; };
export function* finish(def) { if (def && !def.G) { def.L = yield* landing(def); yield 0; def.G = yield* graphing(def.roads(), null, def.road ? LAND : undefined, def.road ? null : roomOf(def)); } return def; }
export async function loadMap(id, ends = {}, lazy = false) {
  if (!id || id === 'home') return null; let def;
  if (id.startsWith('yol:')) { const q = readId(id); if (!q) return null; def = await stretch(q.r, q.i, ends); if (!def) return null; } else { if (CITY[id]) { const own = await CITY[id](); def = await real(id, own).catch((e) => { console.warn('map', id, e); return own; }); } else if (TOWNS[id]) def = await real(id).catch(() => small(id)); else if (SMALL.includes(id)) def = await real(id); else return null; }
  if (!lazy) for (const _ of finish(def)) void _; return def;
}
