// Loads the detailed cars: compressed geometry with three levels of detail, plus the shaders that light, paint and dirty them.
import * as THREE from 'three';
import { CUT } from './tampon/index.js';
import { keen } from './textures.js';
import { HASH } from './carHash.js';
import { keep, read, sweep, unpack } from './carfile.js';
import { G, patch } from './materials.js';

/* ---------- files ---------- */
// Cars are unpacked in a worker. Where that is not allowed the page does it itself, a piece at a time with frames in between.
let helper, no = 0; const jobs = new Map(), pause = () => new Promise((f) => setTimeout(f, 0));
function worker() {
  if (helper !== undefined) return helper; helper = new Promise((ok) => {
    try { const w = new Worker(new URL('./carworker.js', import.meta.url), { type: 'module' }), t = setTimeout(() => ok(null), 6000); w.onerror = () => { clearTimeout(t); ok(null); for (const [id, j] of jobs) { jobs.delete(id); j.no(new Error('worker')); } helper = null; }; w.onmessage = ({ data: m }) => { if (m.up) { clearTimeout(t); ok(w); return; } const j = jobs.get(m.id); if (!j) return; if (m.n) j.on?.(m.n); else { jobs.delete(m.id); if (m.d) j.ok(m.d); else j.no(new Error(m.err)); } }; } catch { ok(null); }
  }); return helper;
}
const markOf = (url) => HASH[url.split('#')[0].replace(/^.*cars\//, '').replace('.json', '')]; let going = 0;
// Whether a car is being fetched for the screen right now.
export const busy = () => going > 0;
async function ask(w, o) { return new Promise((ok, bad) => { const id = ++no; jobs.set(id, { ok, no: bad, on: o.on }); delete o.on; w.postMessage({ id, ...o }); }); }
async function open(url, onP) {
  const mark = markOf(url), w = await worker(); going++; try {
    if (w) try { return await ask(w, { url: new URL(url, document.baseURI).href, mark, on: onP }); } catch (e) { if (e.message !== 'worker') throw e; }
    let t = performance.now(); return await unpack(await read(new URL(url, document.baseURI).href, onP, mark), async () => { if (performance.now() - t > 5) { await pause(); t = performance.now(); } });
  } finally { going--; }
}
// Puts a file on the device without opening it, and clears out the ones that have changed.
export async function stash(url) { const u = new URL(url, document.baseURI).href, mark = markOf(url), w = await worker(); try { return w ? (await ask(w, { url: u, mark, only: true })).ok : await keep(u, mark); } catch { return false; } }
export async function tidy() { const marks = Object.values(HASH), w = await worker(); try { if (w) await ask(w, { marks }); else await sweep(marks); } catch { /* next time */ } }
// Set by the game: takes a list of shapes and pictures and puts them on the graphics card in small portions.
export const card = { stage: null, warm: null };
// Returns { parts: [{ part, grp, geo, lod }], mats: { group: textures } }.
export async function loadCarFile(url, onP) {
  const d = await open(url, onP), at = (a, n, norm) => new THREE.BufferAttribute(a, n, norm), pics = {}; const parts = d.parts.map((p) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', at(p.pos, 3)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(p.nor, 4), 3, 0, true)); if (p.uv) geo.setAttribute('uv', at(p.uv, 2)); geo.setAttribute('vcol', at(p.col, 4, true)); geo.setAttribute('vdat', at(p.dat, 4, true));
    geo.setIndex(at(p.ix, 1)); geo.setDrawRange(...p.lod[0]); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.ball[0], p.ball[1], p.ball[2]), p.ball[3]); return { part: p.part, grp: p.grp, geo, lod: p.lod };
  });
  const tex = (i, srgb) => { if (i === null) return null; let t = pics[i]; if (!t) { t = pics[i] = new THREE.Texture(d.imgs[i]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; keen(t); t.needsUpdate = true; } return t; };
  const mats = {}; for (const k in d.mats) { const m = d.mats[k]; mats[k] = { map: tex(m.map, true), nor: tex(m.nor), mr: tex(m.mr), em: tex(m.em, true), alpha: m.alpha, pm: m.pm }; }
  if (card.stage) await card.stage([...Object.values(pics), ...parts.map((p) => p.geo)]); return { parts, mats };
}

/* ---------- shading ---------- */
// Surface codes baked into the geometry; the first block can be recoloured, the lamps follow the lighting state.
export const CODE = { rim: 1, cal: 2, head: 3, drl: 4, tail: 5, brake: 6, ind: 7, rev: 8, rear: 9, seat: 10, trim: 11, cap: 12, tip: 13, grille: 14, amb: 15, screen: 16, carbon: 17, skin: 18 };
// Wheels carry `whl`: their tyres flatten where they meet the road and bulge beside it. uHub: hub position and squash; uHubR: radius; uUpW: the car's up.
const VP = 'attribute vec4 vcol, vdat; attribute float whl; varying vec3 vOP, vON; varying vec4 vCol, vDat; uniform vec4 uHub[4]; uniform vec4 uHubR; uniform vec3 uUpW;\n', VB = 'vOP = position; vCol = vcol; vDat = vdat;\n if (whl > .5) { vec3 hw = modelMatrix[3].xyz; int hi = 0; float hd = 1e9; for (int i = 0; i < 4; i++) { float d = distance(hw, uHub[i].xyz); if (d < hd) { hd = d; hi = i; } } float sq = uHub[hi].w, R = uHubR[hi]; if (hd < .3 && sq > 0.) { vec3 up = normalize((vec4(uUpW, 0.) * modelMatrix).xyz); float h = -dot(position, up), pen = max(0., h - (R - sq)); transformed += up * pen; transformed.x += sign(position.x) * exp(-pow((h - R) / .085, 2.)) * sq * .5 * smoothstep(.04, .09, abs(position.x)); } }\n', VN = 'vON = normal;\n';
const SRGB = 'vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }\n';
const DIRT = '{ float dn = texture2D(uNoise, vOP.zy * .6 + vOP.x * .3).r, dn2 = texture2D(uNoise, vOP.zy * 2.7 + vOP.x * 1.9).g; float du = uDust * (.35 + .65 * smoothstep(1.1, .25, vOP.y)) * smoothstep(.12, .75, dn + dn2 * .3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .235, .18), clamp(du, 0., 1.) * .82 * OUTER); float mu = smoothstep(.02, .3, uMud * (1.25 - vOP.y) + (dn2 - .5) * .55 * uMud + (dn - .5) * .5 * uMud - .22); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .058, .036), mu * .96 * OUTER); if (uSnowC > .01) { snz = smoothstep(.62, .88, vON.y) * smoothstep(.1, .5, uSnowC * 1.5 - .75 + texture2D(uNoise, vOP.xz * .8).r * .7 + dn2 * .4) * OUTER * step(.45, vOP.y) * (1. - uCab); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .64, .71), snz); }';
// Interpolated values can leave 0..1 at triangle edges, and a power of a negative number is not a number: clamp first.
const AO = 'float aoV = clamp(vCol.a, 0., 1.), aoF = uCab > 0. ? mix(aoV, mix(.52, pow(aoV + .05, .38), .62), uCab) : aoV; reflectedLight.indirectDiffuse *= aoF * (1. + 2.3 * uCab); if (uCab > 0.) aoF = mix(aoF, aoV * .75, uCab); float dv0 = saturate(dot(geometryNormal, geometryViewDir)); float aoS = clamp(pow(max(dv0 + aoF, 1e-4), exp2(-12. * material.roughness - 1.)) - 1. + aoF, 0., 1.) * smoothstep(.0, .4, aoF); reflectedLight.indirectSpecular *= aoS; float aoD = mix(.22, 1., smoothstep(.02, .22, aoF)); reflectedLight.directDiffuse *= aoD; reflectedLight.directSpecular *= aoD;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect *= smoothstep(.02, .55, aoF);\n#endif\n';
export function sharedUniforms() {
  return { uFlake: { value: 0 }, uPearl: { value: new THREE.Color('#000') }, uStripe: { value: 0 }, uStripeC: { value: new THREE.Color('#fff') }, uDust: { value: 0 }, uMud: { value: 0 }, uSnowC: { value: 0 }, uWear: { value: 0 }, uTint: { value: Array.from({ length: 20 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uTintP: { value: Array.from({ length: 20 }, () => new THREE.Vector2(0.3, 0.5)) }, uLampA: { value: new THREE.Vector4(0, 0, 0, 0) }, uLampB: { value: new THREE.Vector4(0, 0, 0, 0) }, uHeadCol: { value: new THREE.Color('#f4f8ff') }, uAmb: { value: new THREE.Color('#ff8a4a') }, uScreen: { value: 1 }, uCab: { value: 0 }, uAmbY: { value: 0 }, uHub: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) }, uHubR: { value: new THREE.Vector4(0.33, 0.33, 0.33, 0.33) }, uUpW: { value: new THREE.Vector3(0, 1, 0) }, uPC: { value: new THREE.Color('#fff') }, uCutT: { value: null }, uCutF: { value: new THREE.Vector4() }, uCutR: { value: new THREE.Vector4() } };
}
// A car whose bumper has been changed leaves the old one out: compiled in only for such cars.
export function cutting(m, on) { if (!!m.defines?.CUT === on) return; m.defines = { ...(m.defines || {}) }; if (on) m.defines.CUT = ''; else delete m.defines.CUT; m.needsUpdate = true; }
const CUTP = `#ifdef CUT\n${CUT}#endif\n`, CUTB = '#ifdef CUT\nif (CUTW cutOff(vOP)) discard;\n#endif\n';
export function cutDepth(U) { const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uCutT: U.uCutT, uCutF: U.uCutF, uCutR: U.uCutR }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP;\n${CUT}`).replace('#include <map_fragment>', 'if (cutOff(vOP)) discard;\n#include <map_fragment>'); }; m.customProgramCacheKey = () => 'cutD'; return m; }
const CODES = SRGB + /* glsl */`
varying vec3 vOP, vON; varying vec4 vCol, vDat; float gCode = 0., snz = 0.; uniform vec4 uTint[20]; uniform vec2 uTintP[20]; uniform vec4 uLampA, uLampB; uniform vec3 uHeadCol, uAmb; uniform float uScreen, uCab, uAmbY, uDust, uMud, uSnowC, uWear;
// Twill weave, two over and two under, projected along the main axis of the surface.
vec4 weave(vec3 p, vec3 n) { vec3 a = abs(n); vec2 q = (a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy) / .0042; vec2 w = fwidth(q); float fade = 1. - smoothstep(.35, 1.1, max(w.x, w.y)); vec2 c = floor(q), f = fract(q) - .5; float over = step(2., mod(c.x + c.y, 4.)); vec2 d = over > .5 ? vec2(f.x, 0.) : vec2(0., f.y); return vec4(d * fade, over, fade); }
// Grilles: honeycomb, diamonds, cooler fins, slats. How much of a point is metal; far away the pattern gives way to its average.
float grille(vec3 p, float k) { vec2 q = p.xy; float d, a; if (k < .5) { q /= .017; const vec2 s = vec2(1., 1.7320508); vec2 u = mod(q, s) - s * .5, v = mod(q + s * .5, s) - s * .5, w = dot(u, u) < dot(v, v) ? u : v; w = abs(w); d = .5 - max(dot(w, normalize(s)), w.x); a = .34; } else if (k < 1.5) { q /= .024; vec2 u = abs(fract(vec2(q.x + q.y * 1.7, q.x - q.y * 1.7)) - .5); d = .5 - max(u.x, u.y); a = .3; } else if (k < 2.5) { float y = fract(q.y / .019), x = fract(q.x / .0042 + floor(q.y / .019) * .5); float f = fwidth(q.x / .0042); return y < .34 ? .95 : mix(.12 + .55 * step(.45, x), .42, smoothstep(.3, .9, f)); } else { d = min(fract(q.y / .021), 1. - fract(q.y / .021)); a = .36; } float f = fwidth(k < .5 ? q.x : k < 1.5 ? q.x : q.y / .021), m = 1. - smoothstep(.1 - f * .5, .1 + f * .5 + .001, d); return mix(m, a, smoothstep(.35, 1.1, f)); }
`;
// The common material: one draw call can hold every plain and lamp surface of a panel.
export function uberMaterial(U, t = null) {
  const T = !!t, m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1 }); if (T) { m.map = t.map; if (t.nor) m.normalMap = t.nor; if (t.mr) { m.roughnessMap = m.metalnessMap = t.mr; } if (t.alpha === 'MASK') m.alphaTest = 0.45; if (t.alpha === 'BLEND') { m.transparent = true; m.forceSinglePass = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; } }
  const em = T && t.em, pm = T && t.pm && !!t.mr; const un = { ...U, uEmis: { value: em || null } }; // pm: the red channel of the roughness picture says where a painted panel is, and the colour picture holds only its shading there
  return patch(m, { key: 'caru' + (em ? 'E' : '') + (T ? 'T' : '') + (pm ? 'P' : ''), wet: true, occ: 'mix(smoothstep(.0, .45, vCol.a), .05 + .13 * vCol.a, uCab)', wetK: '(OUTER * (1. - uCab))', snow: -1, uniforms: un, vPars: VP, vBegin: VB, vNormal: VN, fPars: CODES + (em ? 'uniform sampler2D uEmis;\n' : '') + (pm ? 'uniform vec3 uPC;\n' : '') + '#define OUTER smoothstep(.16, .34, vCol.a)\n' + CUTP,
    fColor: /* glsl */`gCode = floor(vDat.z * 255. / 8. + .5);
#ifdef CUT
if (gCode != 13. && vDat.w < .4 && cutOff(vOP)) discard;
#endif
 int ci = int(gCode); ${pm ? 'diffuseColor.rgb = mix(diffuseColor.rgb, uPC * diffuseColor.r * 1.36, texture2D(roughnessMap, vRoughnessMapUv).r * step(gCode, .5));' : ''} diffuseColor.rgb *= toLin(vCol.rgb); vec4 tn = uTint[ci]; if (tn.a > 0.) { float l = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb = mix(diffuseColor.rgb, tn.rgb * ${T ? 'clamp(.35 + l * tn.a * 6., .3, 1.7)' : '1.'}, step(.001, tn.a)); }
      if (gCode == 19.) { float gm = grille(vOP, vDat.w * 255. - 128.); diffuseColor.rgb = mix(vec3(.0022), diffuseColor.rgb, gm); }
      vec4 wv = vec4(0.); if (gCode == 17.) { wv = weave(vOP, vON); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.006), vec3(.028), wv.z), wv.w); } if (uCab > 0.) diffuseColor.rgb += uCab * .026 * (1. - smoothstep(0., .09, dot(diffuseColor.rgb, vec3(.33))));\n` + DIRT + ' }',
    fRough: /* glsl */`{ roughnessFactor *= vDat.y; if (uTint[ci].a > 0.) roughnessFactor = uTintP[ci].x; roughnessFactor = clamp(roughnessFactor, .045, 1.); roughnessFactor = mix(roughnessFactor, .92, max(snz, clamp(uDust * .6 + uMud, 0., 1.) * OUTER * step(vOP.y, 1.2))); }`,
    fNormal: 'if (wv.w > .01) normal = normalize(normal + mat3(viewMatrix) * vec3(wv.x * .5, 0., wv.y * .5) * wv.w);',
    fMetal: 'metalnessFactor *= vDat.x; if (uTint[ci].a > 0.) metalnessFactor = uTintP[ci].y; metalnessFactor *= 1. - snz;',
    fEmissive: /* glsl */`{ vec3 E = ${em ? 'texture2D(uEmis, vMapUv).rgb' : 'diffuseColor.rgb'}; float L = dot(E, vec3(.33)), gx = ${T && !em ? 'smoothstep(.05, .3, max(E.r, max(E.g, E.b)))' : '1.'}, sd = vOP.x < 0. ? uLampB.x : uLampB.y; vec3 am = vec3(1., .34, .02);
      if (gCode == 3.) totalEmissiveRadiance += uHeadCol * (${em ? 'L' : '.25 + L'}) * uLampA.x; else if (gCode == 4.) totalEmissiveRadiance += (${em ? 'E * uHeadCol' : `uHeadCol * (.3 + L) * (.02 + gx)`}) * (uLampA.y ${em ? '+ uLampA.x * .8' : ''}) * (1. - sd) + am * (.2 + L) * gx * sd * 4.;
      else if (gCode == 5.) totalEmissiveRadiance += vec3(1., .02, .015) * (.25 + ${em ? 'E.r' : 'L * 2.'}) * (uLampA.z + uLampA.w * .6); else if (gCode == 6.) totalEmissiveRadiance += vec3(1., .02, .015) * (.4 + L * 2.) * uLampA.w; else if (gCode == 7.) totalEmissiveRadiance += am * (.5 + L) * sd * 5.; else if (gCode == 8.) totalEmissiveRadiance += vec3(.95, .97, 1.) * uLampB.z;
      else if (gCode == 9.) { ${em ? 'float wh = min(E.r, min(E.g, E.b)); totalEmissiveRadiance += vec3(1., .03, .02) * max(E.r - wh, 0.) * ((uLampA.z + uLampA.w) * (1. - sd)) + am * max(E.r - wh, 0.) * sd * 4. + vec3(wh) * uLampB.z * 2.;' : 'totalEmissiveRadiance += gx * (vec3(1., .02, .015) * (.25 + L * 2.) * (uLampA.z + uLampA.w) * (1. - sd) + am * (.3 + L) * sd * 4.);'} }
      else if (gCode == 15.) totalEmissiveRadiance += uAmb * (.12 + uAmbY * 1.6); else if (gCode == 16.) totalEmissiveRadiance += E * uScreen${em ? ' * .9' : T ? ' * .4 * smoothstep(.1, .5, L) * (1. - metalnessFactor)' : ' * .22'}; if (uCab > 0.) totalEmissiveRadiance += (diffuseColor.rgb + .09 * (1. - L)) * uAmb * (uAmbY * uCab * .15 * (.3 + vCol.a) * (1. - metalnessFactor) * smoothstep(.9, .78, abs(vOP.x)) * smoothstep(.9, .3, L)); }`, fAO: AO });
}
export function paintMaterial(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 0.95, side: THREE.DoubleSide });
  return patch(m, { key: 'paintR', wet: true, occ: 'smoothstep(.0, .4, vCol.a)', wetK: 'OUTER', uniforms: U, vPars: VP, vBegin: VB, vNormal: VN, fPars: 'varying vec3 vOP, vON; varying vec4 vCol, vDat; float gDirt = 0., snz = 0.; uniform float uCab, uFlake, uStripe, uDust, uMud, uSnowC, uWear; uniform vec3 uPearl, uStripeC; uniform vec4 uTint[20]; uniform vec2 uTintP[20]; float gCap = 0.;\n#define OUTER smoothstep(.12, .3, vCol.a)\n' + CUTP,
    fColor: CUTB.replace('CUTW', 'vDat.w < .4 &&') + 'gCap = uTint[18].a * step(17.5, vDat.z * 255. / 8.) * step(vDat.z * 255. / 8., 18.5); diffuseColor.rgb = mix(diffuseColor.rgb, uTint[18].rgb, gCap); if (uStripe > .5 && gCap < .5) { float ax = abs(vOP.x); float m = uStripe < 1.5 ? step(.06, ax) * step(ax, .24) : uStripe < 2.5 ? step(ax, .20) : step(.34, ax) * step(ax, .40); diffuseColor.rgb = mix(diffuseColor.rgb, uStripeC, m * step(.3, vOP.y) * smoothstep(.12, .3, vON.y + step(abs(vON.x), .35) * .4)); }\n' + DIRT + ' float sc = smoothstep(.62, .7, texture2D(uNoise, vec2(vOP.z * .35, vOP.y * 9. + vOP.x * 5.)).g) * uWear * step(.35, dn); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .42, .43), sc * .55); gDirt = max(max(max(du, mu) * OUTER, uWear * .5), snz); }',
    fMetal: 'metalnessFactor = mix(metalnessFactor, uTintP[18].y, gCap) * (1. - snz);', fRough: 'roughnessFactor = mix(mix(roughnessFactor, uTintP[18].x, gCap), .92, gDirt);', fCoat: '#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - gDirt * .92;\n#endif\n',
    fNormal: 'if (uFlake > .01) { float fd = length(vFogW); vec3 fl = texture2D(uGrainN, vOP.zy * 9. + vOP.x * 7.).xyz * 2. - 1.; normal = normalize(normal + vec3(fl.xy, 0.) * .016 * uFlake * smoothstep(6., 1.5, fd)); } float gFr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.5); diffuseColor.rgb = mix(diffuseColor.rgb, uPearl, gFr * .8 * step(.01, uPearl.r + uPearl.g + uPearl.b));', fAO: AO });
}
export function glassMaterials(U) {
  const g = (o, k) => { const m = new THREE.MeshPhysicalMaterial({ metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...o }); return patch(m, { key: k, snow: -1, uniforms: U || {}, vPars: 'varying vec3 vOP;\n', vBegin: 'vOP = position;\n', fPars: 'varying vec3 vOP;\n' + CUTP, fColor: CUTB.replace('CUTW', '') }); };
  return { glass: g({ color: '#0b1013', roughness: 0.04, opacity: 0.66, envMapIntensity: 1.35 }, 'cglass'), lens: g({ color: '#dfe6ea', roughness: 0.03, opacity: 0.1, envMapIntensity: 1.2 }, 'clens'), red: g({ color: '#7a0508', roughness: 0.05, opacity: 0.5, envMapIntensity: 1.1 }, 'cred') };
}

// The coloured light under a car.
export const glowMaterial = () => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(0, 0, 0) }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 v; void main(){ float d = length(max(abs(v) - vec2(.32, .62), 0.) / vec2(.68, .38)); vec2 s = 1. - smoothstep(vec2(.3, .6), vec2(.62, .9), abs(v)); gl_FragColor = vec4(c * pow(max(1. - d, 0.), 2.4), .72 * k * s.x * s.y); }', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
// One small sample of every kind of surface that occurs in the car files, so their shaders can be built while the game loads and not when such a car turns up.
export function carSamples() {
  const o = new THREE.Group(), U = sharedUniforms(), g = new THREE.BufferGeometry(), t = (s) => { const x = new THREE.DataTexture(new Uint8Array(4), 1, 1); x.colorSpace = s ? THREE.SRGBColorSpace : THREE.NoColorSpace; return x; }, c = t(true), n = t(), put = (m) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; o.add(q); };
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['vcol', 4], ['vdat', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * s), s));
  put(glowMaterial()); put(uberMaterial(U, null)); const matt = paintMaterial(U); matt.clearcoat = 0; put(paintMaterial(U)); put(matt); for (const m of Object.values(glassMaterials())) put(m); for (const a of ['OPAQUE', 'MASK']) for (const nor of [n, null]) for (const mr of [n, null]) put(uberMaterial(U, { map: c, nor, mr, em: null, alpha: a })); put(uberMaterial(U, { map: c, nor: null, mr: null, em: null, alpha: 'BLEND' })); put(uberMaterial(U, { map: c, nor: null, mr: null, em: c, alpha: 'OPAQUE' })); put(uberMaterial(U, { map: null, nor: n, mr: null, em: null, alpha: 'OPAQUE' })); put(uberMaterial(U, { map: c, nor: n, mr: n, em: null, alpha: 'OPAQUE', pm: true })); return o;
}

/* ---------- cache ---------- */
const files = new Map(); let tick = 0;
export function fetchCar(name, onP) { let f = files.get(name); if (!f) { f = { data: null, on: new Set(), t: 0 }; f.p = loadCarFile(`cars/${name.replace(/-(wheel|steer)$/, '-parts')}.json${/-(wheel|steer)$/.test(name) ? '#' + name.slice(-5) : ''}`, (n) => { f.n = n; for (const c of f.on) c(n); }).then((d) => { f.data = d; f.on.clear(); return d; }, (e) => { files.delete(name); throw e; }); files.set(name, f); } if (onP && !f.data) f.on.add(onP); f.t = ++tick; return f; }
const weigh = (d) => { let n = 0; for (const p of d.parts) for (const k in p.geo.attributes) n += (p.geo.attributes[k].data || p.geo.attributes[k]).array.byteLength; for (const p of d.parts) n += p.geo.index.array.byteLength; const s = new Set(); for (const m in d.mats) for (const q of ['map', 'nor', 'mr', 'em']) { const t = d.mats[m][q]; if (t && !s.has(t)) { s.add(t); n += t.image.width * t.image.height * 5.4; } } return n / 1048576; };
// Frees the cars that have not been used for longest until the rest fits into `max` megabytes of graphics memory. `keep` holds names in use.
export function trim(max, keep) { const l = [...files].filter(([k, f]) => f.data && !keep.has(k)).sort((a, b) => a[1].t - b[1].t); let n = 0; for (const [, f] of files) if (f.data) n += f.mb ||= weigh(f.data); for (const [k, f] of l) { if (n <= max) break; for (const p of f.data.parts) { p.geo.dispose(); for (const g of p.pool || []) g.dispose(); } for (const m in f.data.mats) for (const q of ['map', 'nor', 'mr', 'em']) f.data.mats[m][q]?.dispose(); files.delete(k); n -= f.mb; } }
void G;
