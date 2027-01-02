// Unpacks a car file into plain arrays and pictures. It knows nothing of the 3D library, so it can run in a worker beside the game.
import { MeshoptDecoder } from '../vendor/meshopt_decoder.js';

// The wheel and the steering wheel of a car share the file <id>-parts.json, asked for as `...-parts.json#wheel`: {"n":[length, length],"wheel":...,"steer":...}. Whoever asks second gets what the first one fetched.
const twins = new Map();
async function half(url, key, mark) {
  let p = twins.get(url); if (p) twins.delete(url); else { p = take(url, null, mark); twins.set(url, p); const drop = () => { if (twins.get(url) === p) twins.delete(url); }; p.catch(drop); setTimeout(drop, 20000); }
  const b = new Uint8Array(await p), m = /^\{"n":\[(\d+),(\d+)\],"wheel":/.exec(new TextDecoder().decode(b.subarray(0, 60))), a = m[0].length, w = +m[1]; return key === 'wheel' ? b.subarray(a, a + w) : b.subarray(a + w + 9, a + w + 9 + +m[2]);
}
export async function read(url, onP, mark) { const cut = url.indexOf('#'); return cut > 0 ? half(url.slice(0, cut), url.slice(cut + 1), mark) : new Uint8Array(await take(url, onP, mark)); }
// Every file is kept on the device under its fingerprint. The first visit fetches it, all later ones find it there; where a browser allows no store it is simply fetched.
const STORE = 'sd3d-cars'; let box; const shelf = () => (box ??= (async () => { try { return globalThis.caches ? await globalThis.caches.open(STORE) : null; } catch { return null; } })()), tag = (url, mark) => `${url}?h=${mark}`;
async function take(url, onP, mark) {
  const c = mark ? await shelf() : null; if (c) try { const r = await c.match(tag(url, mark)); if (r) return await r.arrayBuffer(); } catch { /* fetched below */ }
  const r = await fetch(url, mark ? { cache: 'no-cache' } : undefined); if (!r.ok) throw new Error(`${url} ${r.status}`); let b; if (!onP || !r.body) b = await r.arrayBuffer();
  else { const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onP(n); } const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } b = o.buffer; }
  if (c) try { await c.put(tag(url, mark), new Response(b.slice(0), { headers: { 'Content-Type': 'application/json' } })); } catch { /* no room left: it still plays */ } return b;
}
// Only brings a file here; true when it is on the device afterwards.
export async function keep(url, mark) { const c = await shelf(); if (c) try { if (await c.match(tag(url, mark))) return true; } catch { /* go on */ } try { await take(url, null, mark); return true; } catch { return false; } }
// Throws away the copies of files that have changed since.
export async function sweep(marks) { const c = await shelf(); if (!c) return; try { for (const r of await c.keys()) if (!marks.includes(r.url.split('?h=')[1])) await c.delete(r); } catch { /* nothing lost */ } }
const image = async (bytes) => { const b = new Blob([bytes], { type: 'image/webp' }); try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { if (typeof Image === 'undefined') throw e; return await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = no; i.src = u; }); } };
const b64 = (s) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < o.length; i++) o[i] = t.charCodeAt(i); return o; };
const inflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
function sphere(P) {
  const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) { const v = P[i + j]; if (v < a[j]) a[j] = v; if (v > b[j]) b[j] = v; }
  const c = a.map((v, j) => (v + b[j]) / 2); let m = 0; for (let i = 0; i < P.length; i += 3) m = Math.max(m, (P[i] - c[0]) ** 2 + (P[i + 1] - c[1]) ** 2 + (P[i + 2] - c[2]) ** 2); return [...c, Math.sqrt(m)];
}
// The files are glTF 2.0 JSON with geometry and pictures in one embedded buffer, which is deflated when it is marked `z`. `rest` is awaited between the pieces; the page uses it to let frames through.
export async function unpack(bytes, rest = null) {
  const J = JSON.parse(new TextDecoder().decode(bytes)); if (rest) await rest(); const uri = J.buffers[0].uri; let bin = b64(uri.slice(uri.indexOf(',') + 1)); J.buffers[0].uri = ''; if (J.buffers[0].z) bin = await inflate(bin); await MeshoptDecoder.ready; if (rest) await rest();
  const view = (i) => { const v = J.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; if (!x) return bin.slice(v.byteOffset, v.byteOffset + v.byteLength); const out = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, bin.subarray(x.byteOffset, x.byteOffset + x.byteLength), x.mode, x.filter); return out; };
  const parts = []; for (const m of J.meshes) {
    const A = m.primitives[0].attributes, E = m.extras, S = J.nodes[0].scale[0] / 32767; let acc = J.accessors[A.POSITION], q = new Int16Array(view(acc.bufferView).buffer); const n = acc.count, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = q[i * 4 + j] * S;
    acc = J.accessors[A.NORMAL]; const nb = view(acc.bufferView).buffer, nor = acc.componentType === 5122 ? new Int16Array(nb) : new Int8Array(nb); let uv = null;
    if (A.TEXCOORD_0 !== undefined) { q = new Uint16Array(view(J.accessors[A.TEXCOORD_0].bufferView).buffer); uv = new Float32Array(n * 2); const k = E.uv; for (let i = 0; i < n; i++) { uv[i * 2] = k[0] + (q[i * 2] / 65535) * k[2]; uv[i * 2 + 1] = k[1] + (q[i * 2 + 1] / 65535) * k[3]; } }
    const ix = E.lod.map((a) => { const c = J.accessors[a], b = view(c.bufferView).buffer; return c.componentType === 5123 ? new Uint16Array(b) : new Uint32Array(b); }), all = new ix[0].constructor(ix[0].length + ix[1].length + ix[2].length), lod = []; let o = 0; for (const a of ix) { all.set(a, o); lod.push([o, a.length]); o += a.length; }
    parts.push({ part: E.part, grp: E.grp, lod, pos, nor, uv, col: view(J.accessors[A.COLOR_0].bufferView), dat: view(J.accessors[A._DATA].bufferView), ix: all, ball: sphere(pos) }); if (rest) await rest();
  }
  const mats = {}, imgs = {}, need = (i) => { if (i === undefined) return null; imgs[i] ||= J.images[J.textures[i].extensions.EXT_texture_webp.source].bufferView; return i; }; for (const m of J.materials) { const b = m.pbrMetallicRoughness; mats[m.name] = { map: need(b.baseColorTexture?.index), nor: need(m.normalTexture?.index), mr: need(b.metallicRoughnessTexture?.index), em: need(m.emissiveTexture?.index), alpha: m.alphaMode || 'OPAQUE', pm: !!m.extras?.pm }; }
  await Promise.all(Object.keys(imgs).map(async (i) => { imgs[i] = await image(view(imgs[i])); })); return { parts, mats, imgs };
}
