// Everything that can be owned besides cars: garages, their upgrades and decoration.
export const HOMES = {
  home:    { name: ['Block Street garage', 'Blok Sokak garajı'],     kind: ['Rented unit downtown', 'Merkezde bir birim'], price: 0, level: 1, slots: 3, size: 1 },
  suburb:  { name: ['Maple House', 'Akçaağaç Evi'],                  kind: ['House with a double garage', 'Çift garajlı ev'], price: 45000, level: 2, slots: 2, size: 0 },
  harbour: { name: ['Dock Warehouse', 'Rıhtım Deposu'],              kind: ['Warehouse by the quay', 'Rıhtımda depo'], price: 120000, level: 4, slots: 6, size: 2 },
  villa:   { name: ['Cliff Villa', 'Yamaç Villası'],                 kind: ['Sea-view villa', 'Deniz manzaralı villa'], price: 260000, level: 6, slots: 4, size: 1 },
  tower:   { name: ['Meridian Penthouse', 'Meridyen Çatı Katı'],     kind: ['Hotel penthouse with car lift', 'Araç asansörlü otel çatı katı'], price: 480000, level: 9, slots: 5, size: 1 },
  hangar:  { name: ['Airfield Hangar', 'Havaalanı Hangarı'],         kind: ['Private hangar on the apron', 'Apronda özel hangar'], price: 750000, level: 12, slots: 8, size: 2 },
};
export const HOME_ORDER = Object.keys(HOMES);
export const HOME_UP = { space: { name: ['Extra bays', 'Ek park yeri'], desc: ['One more parking bay per step', 'Her adımda bir araçlık yer'], cost: [9000, 18000, 36000] }, tools: { name: ['Workshop tools', 'Atölye aletleri'], desc: ['5% off parts and repairs per step', 'Her adımda parça ve onarımda %5 indirim'], cost: [6000, 14000, 30000] } };
export const DECOR = {
  floor: { name: ['Floor', 'Zemin'], cost: 1200, o: { concrete: ['Concrete', 'Beton'], epoxy: ['Grey epoxy', 'Gri epoksi'], checker: ['Checkerboard', 'Damalı'], tile: ['White tile', 'Beyaz karo'], wood: ['Oak', 'Meşe'] } },
  wall: { name: ['Walls', 'Duvarlar'], cost: 900, o: { grey: ['Grey', 'Gri'], white: ['White', 'Beyaz'], brick: ['Brick red', 'Tuğla'], navy: ['Navy', 'Lacivert'], green: ['Racing green', 'Yarış yeşili'], black: ['Black', 'Siyah'] } },
  light: { name: ['Lighting', 'Aydınlatma'], cost: 700, o: { warm: ['Warm', 'Sıcak'], day: ['Daylight', 'Gün ışığı'], cool: ['Cool', 'Soğuk'], neon: ['Neon', 'Neon'] } },
  corner: { name: ['Corner', 'Köşe'], cost: 1800, o: { none: ['Empty', 'Boş'], lounge: ['Leather lounge', 'Deri koltuk'], arcade: ['Arcade', 'Oyun makineleri'], plants: ['Plants', 'Bitkiler'] } },
  sign: { name: ['Back wall', 'Arka duvar'], cost: 600, o: { neon: ['Neon sign', 'Neon tabela'], flags: ['Race flags', 'Yarış bayrakları'], none: ['Bare', 'Boş'] } },
  trophies: { name: ['Trophy shelf', 'Kupa rafı'], cost: 1500, o: { off: ['None', 'Yok'], on: ['Shelf with your medals', 'Madalyalarınla raf'] } },
};
export const defaultDecor = () => ({ floor: 'concrete', wall: 'grey', light: 'warm', corner: 'none', sign: 'neon', trophies: 'off' });
export const newHome = () => ({ space: 0, tools: 0, decor: defaultDecor() });
export function cleanHomes(raw) {
  const r = { home: newHome() }; if (!raw || typeof raw !== 'object') return r; for (const k of HOME_ORDER) { const h = raw[k]; if (!h || typeof h !== 'object') continue; const o = (r[k] = newHome()); for (const u in HOME_UP) if (typeof h[u] === 'number' && isFinite(h[u])) o[u] = Math.min(3, Math.max(0, Math.round(h[u]))); for (const d in DECOR) if (typeof h.decor?.[d] === 'string' && Object.hasOwn(DECOR[d].o, h.decor[d])) o.decor[d] = h.decor[d]; } return r;
}
