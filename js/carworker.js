// Runs beside the page: fetches a car file, unpacks it and hands the finished arrays over, so the game never waits for a car.
import { keep, read, sweep, unpack } from './carfile.js';

onmessage = async ({ data: { id, url, mark, only, marks } }) => {
  try {
    if (marks) { await sweep(marks); postMessage({ id, d: true }); return; } if (only) { postMessage({ id, d: { ok: await keep(url, mark) } }); return; }
    let t = 0; const d = await unpack(await read(url, (n) => { const now = performance.now(); if (now - t > 60) { t = now; postMessage({ id, n }); } }, mark)), hand = new Set(Object.values(d.imgs));
    for (const p of d.parts) for (const k of ['pos', 'nor', 'uv', 'col', 'dat', 'ix']) if (p[k]) hand.add(p[k].buffer); postMessage({ id, d }, [...hand]);
  } catch (e) { postMessage({ id, err: String(e?.message || e) }); }
};
postMessage({ up: true });
