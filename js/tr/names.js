// What the line under the small map says while a drawn map is loaded: the road by name, else the quarter, else the kind of road.
import { MAP } from './active.js';
import { L } from '../config.js';
import { BY } from './atlas.js';

const KIND = { highway: ['Motorway', 'Otoyol'], coast: ['Coast road', 'Sahil yolu'], avenue: ['Avenue', 'Bulvar'], rural: ['Country road', 'Kır yolu'], street: ['Side street', 'Ara sokak'] };
export function townPlace(n, p, tr) {
  const m = MAP.cur, q = m.L.quarterAt(p.x, p.z), t = L(...m.n), road = n && n.dist < 16 ? (n.e.o?.n ? L(...n.e.o.n) : n.e.type === 'street' && q ? '' : L(...(m.road && n.e.type === 'highway' ? m.n : KIND[n.e.type]))) : '';
  if (m.road && n && n.e.type !== 'street') return `${BY.get(tr.goal).n} ${tr.left()} km`;
  return [q ? L(...q.n) : '', road].filter(Boolean).join(', ') || t;
}
