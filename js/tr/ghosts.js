// While another map is loaded, the home city still exists on paper: its businesses run, its shops have addresses. All of its places are kept
// at their real spot, moved far away as a whole, so nothing there can be reached or seen from here, and navigation knows it is another town.
import HOME from './homeplaces.js';
import { AWAY } from './active.js';
import { LAYOUT, lapOf } from '../raceway.js';

const num = (v) => typeof v === 'number', move = (v) => {
  if (Array.isArray(v)) return v.length >= 2 && v.length <= 6 && num(v[0]) && num(v[1]) ? [v[0] + AWAY, ...v.slice(1)] : v.map(move);
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = (k === 'x' || k === 'gx') && num(v[k]) ? v[k] + AWAY : move(v[k]); return o; } return v;
};
export function ghosts(w) {
  const h = move(HOME); w.sites = h.sites; w.places = h.places; w.shopSlots = h.shopSlots; w.home = h.home; w.zero = h.zero; w.pier = h.pier; w.bays = {}; w.ghostSpots = h.spots.map((s) => ({ ...s, away: true })); w.siteMeshes = [];
  const laps = {}; w.raceway = { away: true, get laps() { for (const k in LAYOUT) laps[k] ||= lapOf(k); return laps; }, inside: () => false, crowd() {}, treeSet() {}, clips: [], mid: [], pit: { p: [] }, surface: () => null };
}
