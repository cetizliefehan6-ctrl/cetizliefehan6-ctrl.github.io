// What a deal with another player changes in this player's save.
import { L, VEHICLES } from './config.js';
import { enter } from './bank.js';
import { cleanCar } from './customization.js';

const name = (id) => VEHICLES[id]?.name || '';
const WHY = { sold: ['Sold', 'Satış'], outbid: ['Bid returned', 'Teklif iadesi'], refused: ['Offer returned', 'Teklif iadesi'], refund: ['Offer returned', 'Teklif iadesi'] };

// Puts the outcome of a deal into a save: money through the books, cars out of or into the garage. Works on plain data, so that it can also be done while the game is still loading.
export function landDeal(d, p, r, { day = d.day || 0, hour = d.hour || 0, room = null } = {}) {
  const cars = d.cars; if (p.do === 'list') { const i = cars.findIndex((c) => c.vin === p.vin); if (i >= 0) { cars.splice(i, 1); if (d.cur > i) d.cur--; } } const into = (q) => { const c = q && !cars.some((x) => x.vin === q.vin) ? cleanCar({ ...q, rent: 0, shop: null, loan: 0 }) : null; if (!c) return; const l = c.prov?.[c.prov.length - 1]; if (l && !l.d) l.d = day; c.at = room?.() || c.at || 'home'; cars.push(c); };
  if (r.got) for (const g of r.got) { if (g.a) enter(d, g.a, L(...(WHY[g.why] || WHY.refund)), 'cars', day, hour); into(g.car); } else { if (r.a) enter(d, r.a, p.do === 'list' ? L('Advert fee', 'İlan ücreti') : p.do === 'buy' ? name(r.car?.id) : L('Offer on the market', 'Pazar teklifi'), p.do === 'list' ? 'fee' : 'cars', day, hour); into(r.car); }
}
