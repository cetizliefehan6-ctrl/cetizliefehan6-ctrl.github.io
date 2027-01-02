// Graphics settings: four presets, and single settings that can be moved away from the preset one by one.
import { QUALITY, L } from './config.js';

const lv = ['mini', 'low', 'medium', 'high', 'ultra'], from = (...ks) => Object.fromEntries(lv.map((k) => [k, Object.fromEntries(ks.map((q) => [q, QUALITY[k][q]]))]));
const NAMES = { off: ['Off', 'Kapalı'], mini: ['Lightest', 'En hafif'], low: ['Low', 'Düşük'], medium: ['Medium', 'Orta'], high: ['High', 'Yüksek'], ultra: ['Ultra', 'Ultra'], r50: ['50%', '%50'], r67: ['67%', '%67'], r80: ['80%', '%80'], r100: ['100%', '%100'], x2: ['2×', '2×'], x4: ['4×', '4×'], x8: ['8×', '8×'], few: ['Few', 'Az'], some: ['Normal', 'Normal'], many: ['Many', 'Çok'] };
// Every option holds the values it writes over the preset. The memory of the card is the limit for the resolution, not the wish.
export const OPTIONS = {
  res: { n: ['Render resolution', 'Çizim çözünürlüğü'], v: { r50: { part: 0.5, px: 9, mp: 9 }, r67: { part: 0.67, px: 9, mp: 9 }, r80: { part: 0.8, px: 9, mp: 9 }, r100: { part: 1, px: 9, mp: 9 } } },
  shadow: { n: ['Shadow quality', 'Gölge kalitesi'], v: { off: { shadow: 0, far: null, ao: false }, low: { shadow: 1024, shR: 36, far: null, ao: false }, medium: { shadow: 2048, shR: 0, far: QUALITY.medium.far, ao: false }, high: { shadow: 3072, shR: 0, far: QUALITY.high.far, ao: true }, ultra: { shadow: 4096, shR: 0, far: QUALITY.ultra.far, ao: true } } },
  tex: { n: ['Texture quality', 'Doku kalitesi'], v: from('tk', 'anis') },
  view: { n: ['View distance', 'Görüş mesafesi'], v: from('view', 'props', 'trees', 'treeNear', 'grass') },
  refl: { n: ['Reflections', 'Yansıma kalitesi'], h: ['On wet roads', 'Islak yolda'], v: { off: { ssr: 0 }, medium: { ssr: 14 }, high: { ssr: 26 } } },
  mir: { n: ['Mirrors', 'Dikiz aynaları'], h: ['Sharpness and how often they are redrawn', 'Netlik ve yenilenme sıklığı'], v: { off: { mir: 0 }, low: { mir: 1 }, medium: { mir: 2 }, high: { mir: 3 }, ultra: { mir: 4 } } },
  aa: { n: ['Anti-aliasing', 'Kenar yumuşatma'], v: { off: { msaa: 0 }, x2: { msaa: 2 }, x4: { msaa: 4 }, x8: { msaa: 8 } } },
  peds: { n: ['People on the street', 'Yaya yoğunluğu'], v: { off: { peds: 0 }, few: { peds: 12 }, some: { peds: 28 }, many: { peds: 48 } } },
};
export const optName = (k) => L(...NAMES[k]);
export const newGp = () => ({ t: { q: null, o: {} }, d: { q: null, o: {} } });
export function cleanGp(r) { const o = newGp(); for (const k in o) { const s = r?.[k]; if (!s || typeof s !== 'object') continue; if (s.q === 'auto' || QUALITY[s.q]) o[k].q = s.q; for (const n in OPTIONS) if (Object.hasOwn(OPTIONS[n].v, s.o?.[n])) o[k].o[n] = s.o[n]; } return o; }
// The values to draw with: the preset, then the single settings, then what the device cannot do.
export function resolve(name, o, dev) {
  const q = { part: 0, ...QUALITY[name], ssr: QUALITY[name].ssr ? 26 : 0 }; if (dev.coarse) q.tk = Math.min(2, q.tk); for (const k in o) Object.assign(q, OPTIONS[k]?.v[o[k]]); q.msaa = Math.min(q.msaa, dev.samples); q.shadow = Math.min(q.shadow, dev.size); q.anis = Math.min(q.anis, dev.anis); if (dev.soft) { q.px = 0.75; q.part = 0; q.msaa = 0; } return q;
}
