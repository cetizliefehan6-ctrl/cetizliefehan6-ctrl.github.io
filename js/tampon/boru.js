// The Beetle: its wings and apron stay, only what hangs in front of them changes.
import { bar } from './on.js';
import { clamp, lerp } from './yuzey.js';

const Y = (c, f) => lerp(c.S.d.b, c.S.d.t[0], f);
// The bar follows a plain arc in front of the wings, not their gaps.
function arc(c, y, reach, out) { const z0 = c.S.base(0.05, y)[2], w = 0.74; return Array.from({ length: 6 }, (_, i) => { const t = (i / 5) * reach; return [t * w, y - 0.01 * t * t, z0 + c.sg * (out - 0.2 * t ** 3.2 * (c.sg < 0 ? 1.15 : 0.95))]; }); }
export function krom(c) { const y = Y(c, 0.2), P = arc(c, y, 1, 0.13), s = c.sh; for (const o of [0, 0.045]) s.tube(P.map((p) => [p[0], p[1] + o, p[2]]), 0.024, 'chrome', 6); s.tube([[P[2][0], y - 0.06, P[2][2] + c.sg * 0.02], [P[2][0], y + 0.02, P[2][2] + c.sg * 0.03], [P[2][0], y + 0.11, P[2][2] + c.sg * 0.015]], 0.017, 'chrome', 5); return { y: 0 }; }
export function boru(c) { const y = Y(c, 0.22), P = arc(c, y, 1, 0.1), s = c.sh; for (const i of [1, 3]) { const p = P[i], z = p[2], w = 0.045; s.tube([[p[0] - w, y - 0.09, z - c.sg * 0.05], [p[0] - w, y - 0.02, z], [p[0] - w, y + 0.12, z], [p[0] - w * 0.4, y + 0.165, z], [p[0] + w * 0.4, y + 0.165, z], [p[0] + w, y + 0.12, z], [p[0] + w, y - 0.02, z], [p[0] + w, y - 0.09, z - c.sg * 0.05]], 0.013, 'chrome', 4); s.tube([[p[0] - w, y + 0.04, z], [p[0] + w, y + 0.04, z]], 0.011, 'chrome', 2); s.tube([[p[0], y + 0.04, z], [p[0], y + 0.035, z - c.sg * 0.14]], 0.012, 'black', 2); } return { y: 0 }; }
export function ralli(c) { const y = Y(c, 0.3), P = arc(c, y, 0.86, 0.12), s = c.sh; s.tube(P, 0.021, 'black', 6); s.tube([[P[3][0], y, P[3][2]], [P[3][0], y - 0.12, P[3][2] - c.sg * 0.05], [P[3][0] - 0.1, y - 0.16, P[3][2] - c.sg * 0.12]], 0.015, 'black', 4); s.tube([[P[3][0], y - 0.12, P[3][2] - c.sg * 0.05], [0, y - 0.12, P[0][2] - c.sg * 0.05]], 0.015, 'black', 3); const lamp = (x, r, mat, up) => { const z = lerp(P[0][2], P[3][2], clamp(x / P[3][0], 0, 1) ** 2), b = c.S.base(x, y)[2]; s.lamp(x, y + up, r, { mat, ring: 'black', out: (z - b) * c.sg + 0.03, deep: 0.06, ahead: 1 }); }; if (c.sg < 0) { lamp(0.13, 0.075, 'lamp', 0.085); lamp(0.33, 0.075, 'yellow', 0.085); } else lamp(0.3, 0.045, 'work', 0.055); return { y: 0 }; }
export function duz() { return { y: 0 }; }
void bar;
