// Acoustics of a duct: pipes, chambers, packed silencers and bricks in a row, solved the way exhaust engineers do it (transfer matrices), so that
// changing a real part of an exhaust changes the sound for the same reason it does on a real car.
const RHO = 0.5, PI = Math.PI;
export const area = (mm) => (PI * (mm / 1000) ** 2) / 4;

/* Elements, from the engine to the open end:
   { p: length m, d: mm, c: speed of sound, a: loss }        a pipe
   { v: litres, l: length m, pack: dB per metre at 1.5 kHz } a chamber, empty or packed with wool
   { wool: length m, d: mm, pack }                           a straight pipe through packing
   { r: resistance, m: mass }                                a brick of a catalyst or a turbine wheel
   { side: Hz, v: litres, q }                                a resonator on a side branch
   Fills `H` (real, imaginary) with the pressure outside per unit of flow at the engine side, for bins 0..n of width df. */
export function solve(el, tip, n, df, H, src = 1.4) {
  const S0 = area(el.find((e) => e.d)?.d || tip), Z0 = (RHO * 520) / S0, Zs = Z0 * src, a = tip / 2000, St = area(tip);
  const E = el.map((e) => {
    if (e.r !== undefined) return { t: 2, r: e.r * Z0, m: (e.m || 0) * Z0 };
    if (e.side) { const w = 2 * PI * e.side, C = (e.v / 1000) / (RHO * 500 * 500); return { t: 3, M: 1 / (w * w * C), C, R: (1 / (w * C)) / (e.q || 6) }; }
    const c = e.c || 480, L = e.p ?? e.wool ?? e.l, S = e.v ? e.v / 1000 / e.l : area(e.d); return { t: 1, L, c, Z: (RHO * c) / S, a: e.a ?? 0.12, k: ((e.pack || 0) / 8.686) };
  });
  for (let i = 1; i <= n; i++) {
    const f = i * df, w = 2 * PI * f, sf = Math.sqrt(f / 1000); let Ar = 1, Ai = 0, Br = 0, Bi = 0, Cr = 0, Ci = 0, Dr = 1, Di = 0;
    for (const e of E) {
      let ar, ai, br, bi, cr, ci;
      if (e.t === 1) {
        const x = (w / e.c) * e.L, q = f / 1500, y = (e.a * sf + e.k * (q ** 1.3 / (0.35 + 0.65 * q ** 1.9))) * e.L, ch = y > 12 ? Math.exp(12) / 2 : Math.cosh(y), sh = y > 12 ? ch : Math.sinh(y), co = Math.cos(x), si = Math.sin(x);
        ar = co * ch; ai = si * sh; /* sin(x - iy) = si ch - i co sh ; times i */ const pr = co * sh, pi = si * ch; br = e.Z * pr; bi = e.Z * pi; cr = pr / e.Z; ci = pi / e.Z;
        const Nr = Ar * ar - Ai * ai + Br * cr - Bi * ci, Ni = Ar * ai + Ai * ar + Br * ci + Bi * cr, Mr = Ar * br - Ai * bi + Br * ar - Bi * ai, Mi = Ar * bi + Ai * br + Br * ai + Bi * ar, Or = Cr * ar - Ci * ai + Dr * cr - Di * ci, Oi = Cr * ai + Ci * ar + Dr * ci + Di * cr, Pr = Cr * br - Ci * bi + Dr * ar - Di * ai, Pi = Cr * bi + Ci * br + Dr * ai + Di * ar;
        Ar = Nr; Ai = Ni; Br = Mr; Bi = Mi; Cr = Or; Ci = Oi; Dr = Pr; Di = Pi;
      } else if (e.t === 2) { const zr = e.r, zi = e.m * (f / 1000); Br += Ar * zr - Ai * zi; Bi += Ar * zi + Ai * zr; Dr += Cr * zr - Ci * zi; Di += Cr * zi + Ci * zr; }
      else { const zr = e.R, zi = w * e.M - 1 / (w * e.C), g = zr * zr + zi * zi, yr = zr / g, yi = -zi / g; Ar += Br * yr - Bi * yi; Ai += Br * yi + Bi * yr; Cr += Dr * yr - Di * yi; Ci += Dr * yi + Di * yr; }
    }
    // The open end: a piston of air that radiates, and gives back most of the low notes.
    const ka = (w / 400) * a, Zc = (RHO * 420) / St, zr = Zc * Math.min(1, 0.25 * ka * ka + 0.02), zi = Zc * (ka < 1.5 ? 0.61 * ka : 1.37 / ka);
    let dr = Ar * zr - Ai * zi + Br + Zs * (Cr * zr - Ci * zi + Dr), di = Ar * zi + Ai * zr + Bi + Zs * (Cr * zi + Ci * zr + Di); const g = dr * dr + di * di; dr /= g; di /= -g; const q = (Zs * f) / 500; /* outside pressure follows the rate of change of the flow */
    H[2 * i] = -di * q; H[2 * i + 1] = dr * q;
  }
  H[0] = H[1] = 0; return H;
}
