// An electric drive: the whine of the poles, the teeth of the reduction gear and the hum of the inverter, all tied to the speed of the shaft.
export function motorLoop(rpm, on) {
  const sr = 24000, f0 = rpm / 60, n = Math.max(8, Math.round(1.6 * f0)), N = Math.round((n / f0) * sr), d = new Float32Array(N), P = [[1, 0.1], [6, 0.34], [12, 0.2], [17, 0.3], [23, 0.12], [34, 0.1]], hi = on ? 1 : 0.55;
  for (let i = 0; i < N; i++) { const t = i / sr; let y = 0; for (const [k, g] of P) { const f = f0 * k; if (f < 9000) y += Math.sin(2 * Math.PI * f * t + (k > 5 ? 0.35 * Math.sin(2 * Math.PI * f0 * t) : 0)) * g * (k > 1 ? hi : 1) * Math.min(1, 1400 / f + 0.25); } d[i] = y * 0.42; } return d;
}
