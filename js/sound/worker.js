// Builds engine sounds beside the game, so that nothing stops on the screen while it happens.
import { build } from './synth.js';
import { ENGINES } from './engines.js';
import { dressUp } from './real.js';
postMessage({ up: 1 });
onmessage = ({ data: { id, key, ex, o } }) => {
  try {
    const g = o.raw ? dressUp(key, ex, o) : build(ENGINES[key], ex, o); let r; while (!(r = g.next()).done); const v = r.value, list = [...v.pops]; for (const l of v.layers) for (const k of ['on', 'off', 'air', 'mech']) if (l[k]) list.push(l[k]); postMessage({ id, v }, list.map((a) => a.buffer));
  } catch (e) { postMessage({ id, err: String(e?.message || e) }); }
};
