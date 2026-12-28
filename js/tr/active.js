// Which map is loaded. `cur` is null for the home city, whose layout is written directly in terrain.js, roads.js, places.js and city.js.
// Every other map is a plain description that the same builders read.
export const MAP = { cur: null, id: 'home' };
export const useMap = (def) => { MAP.cur = def; MAP.id = def?.id || 'home'; return def; };
// The home city has no description of its own; this is what the country needs to know about it.
export const HOME = { id: 'meridian', exits: { antalya_serik: { at: [1466, 0], node: 'X_antalya', to: ['antalya_serik'], from: 'meridian' } } };
export const exitsNow = () => (MAP.cur || HOME).exits || {};
// Places of the home city keep their positions while another map is loaded, but far outside it, so nothing there is ever near the player.
export const AWAY = 60000;
export const away = (x) => x > AWAY / 2;
