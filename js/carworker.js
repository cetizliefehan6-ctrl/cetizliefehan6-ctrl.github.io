// Runs beside the page: fetches a car file, unpacks it and hands the finished arrays over, so the game never waits for a car.
import { read, unpack } from './carfile.js';

onmessage = async ({ data: { id, url } }) => {
  try {
    let t = 0; const d = await unpack(await read(url, (n) => { const now = performance.now(); if (now - t > 60) { t = now; postMessage({ id, n }); } })), hand = new Set(Object.values(d.imgs));
    for (const p of d.parts) for (const k of ['pos', 'nor', 'uv', 'col', 'dat', 'ix']) if (p[k]) hand.add(p[k].buffer); postMessage({ id, d }, [...hand]);
  } catch (e) { postMessage({ id, err: String(e?.message || e) }); }
};
postMessage({ up: true });
