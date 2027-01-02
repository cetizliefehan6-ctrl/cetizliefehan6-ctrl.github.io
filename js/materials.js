// Shared materials and the shader patch that gives every surface the same fog, night lighting and wetness.
import * as THREE from 'three';
import { longShadows } from './golge.js';
import { CELL, HALF, WORLD } from './config.js';
import * as T from './textures.js';

// Uniforms shared by the whole world. Weather and sky write to these once per frame.
export const G = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uFogCol: { value: new THREE.Color(0.6, 0.7, 0.8) }, uFogSun: { value: new THREE.Color(1, 0.8, 0.6) },
  uFog: { value: new THREE.Vector4(0.0009, 0.012, 0, 0.00012) }, // ground density, height falloff, base height, uniform haze
  uNight: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uSnowR: { value: new THREE.Vector4(0, 0, 0, 0) }, /* snow cover of main roads, side streets, pavements; height of the heaps */ uIce: { value: new THREE.Vector4(0, 0, 0, 0) }, /* ice, melting, fallen leaves, snow on parked cars */ uPlow: { value: null }, uSeason: { value: new THREE.Vector4(0, 0, 0, 0) }, uDry: { value: 0 }, /* 1 = steppe */ // x autumn, y winter, z spring
  uWind: { value: new THREE.Vector4(1, 0, 0.3, 0) }, // x, z, strength
  uHeadP: { value: new THREE.Vector3() }, uHeadD: { value: new THREE.Vector3(0, 0, -1) }, uHeadR: { value: new THREE.Vector3(1, 0, 0) }, uHeadC: { value: new THREE.Color(0, 0, 0) }, uHeadB: { value: 0 }, // player's headlamps
  uLampMap: { value: null }, uNoise: { value: null }, uGrainN: { value: null }, uHeight: { value: null },
  // Two maps can be in sight at once. A line parts them (uSeam: direction, distance); beyond it a point is looked up in the other map (uSeamT) and the other picture (uLay).
  uSeam: { value: new THREE.Vector4(0, 0, 1, 0) }, uSeamT: { value: new THREE.Vector4(1, 0, 0, 0) }, uLay: { value: new THREE.Vector2(0, 1) },
  // From the coordinates of this map to coordinates that never change, for patterns that must not jump when one map takes over from the other.
  uFrame: { value: new THREE.Vector4(1, 0, 0, 0) },
};
// Puts the lamp map (S by S, four bytes) or the height map (four half floats) of one world into its layer of the shared picture.
export function putLayer(name, layer, data, S) {
  const u = G[name], t = u.value; if (t.image.width !== S) { const n = new THREE.DataArrayTexture(new data.constructor(S * S * 8), S, S, 2); n.type = data instanceof Uint8Array ? THREE.UnsignedByteType : THREE.HalfFloatType; n.format = THREE.RGBAFormat; n.minFilter = n.magFilter = THREE.LinearFilter; n.image.data.set(data, layer * S * S * 4); n.needsUpdate = true; u.value = n; t.dispose(); return; }
  t.image.data.set(data, layer * S * S * 4); t.addLayerUpdate(layer); t.needsUpdate = true;
}
// Things every map uses in the same form are made once and kept.
const kept = new Map(); export const shared = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
export const had = (k) => kept.get(k);
export const M = {};   // materials
export const TX = {};  // textures that several systems share

export const MAP_GLSL = /* glsl */`
uniform highp sampler2DArray uLampMap, uHeight; uniform vec4 uSeam, uSeamT, uFrame; uniform vec2 uLay;
bool beyond(vec2 p) { return dot(p, uSeam.xy) > uSeam.z; }
vec2 inMap(vec2 p) { return beyond(p) ? vec2(p.x * uSeamT.x + p.y * uSeamT.y, p.y * uSeamT.x - p.x * uSeamT.y) + uSeamT.zw : p; }
vec3 mapAt(vec2 p) { return vec3(inMap(p) / ${WORLD.toFixed(1)} + .5, beyond(p) ? uLay.y : uLay.x); }
vec4 heightAt(vec2 p) { vec2 q = (inMap(p) + ${HALF.toFixed(1)}) / ${CELL.toFixed(1)}; return texture(uHeight, vec3((q + .5) / ${(WORLD / CELL + 1).toFixed(1)}, beyond(p) ? uLay.y : uLay.x)); }
vec2 steady(vec2 p) { return vec2(p.x * uFrame.x + p.y * uFrame.y, p.y * uFrame.x - p.x * uFrame.y) + uFrame.zw; }
vec2 steadyDir(vec2 p) { return vec2(p.x * uFrame.x + p.y * uFrame.y, p.y * uFrame.x - p.x * uFrame.y); }
`;
export const FOG_GLSL = /* glsl */`
uniform vec3 uSunDir, uFogCol, uFogSun; uniform vec4 uFog;
float fogAmount(vec3 ray) {
  float d = length(ray), dy = ray.y / max(d, .001), k = uFog.y, e = clamp(k * dy * d, -9., 60.);
  float path = abs(e) < .001 ? d : (1. - exp(-e)) / (k * dy);
  float f = uFog.x * exp(-k * clamp(cameraPosition.y - uFog.z, -10., 900.)) * path + uFog.w * d;
  return 1. - exp(-max(f, 0.));
}
vec3 fogColor3(vec3 dir) { float s = max(dot(dir, uSunDir), 0.); return mix(uFogCol, uFogSun, pow(s, 5.) * .75); }
`;
const VERT_PARS = 'varying vec3 vFogW;\n';
const VERT_MAIN = 'vFogW = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n';
const FRAG_PARS = 'varying vec3 vFogW;\n' + FOG_GLSL + MAP_GLSL + /* glsl */`
uniform float uNight, uWet, uRain, uTime, uSnow; uniform vec4 uSeason, uSnowR, uIce; uniform float uDry; uniform sampler2D uNoise, uGrainN, uPlow;
uniform vec3 uHeadP, uHeadD, uHeadR, uHeadC; uniform float uHeadB;
vec4 plowAt(vec2 u) { return u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. || beyond((u - .5) * ${WORLD.toFixed(1)}) ? vec4(0.) : texture2D(uPlow, u); }
// Low beam with a sharp cut-off, or full beam when uHeadB is 1.
vec3 headBeam(vec3 wp, vec3 wn) {
  if (uHeadC.r <= 0.) return vec3(0.);
  vec3 h = wp - uHeadP; float z = dot(h, uHeadD); if (z < .3 || z > 190.) return vec3(0.);
  vec3 up = cross(uHeadR, uHeadD); float x = dot(h, uHeadR), y = dot(h, up) / z, o = .62 / z; x /= z;
  vec2 lx = vec2(x - o, x + o); vec2 lb = exp(-lx * lx * 7.5); float cut = mix(-.012 + .02 * smoothstep(.02, .3, x), .22, uHeadB);
  float v = smoothstep(cut + .016, cut - .02, y) * (exp(-y * y * 26.) + .35 * exp(-y * y * 3.5));
  float at = 1. / (1. + z * .035 + z * z * .00095); vec3 L = -normalize(h);
  return uHeadC * (lb.x + lb.y) * v * at * (max(dot(wn, L), 0.) * .72 + .36) * smoothstep(190., 120., z);
}
`;
// The lamp map stores, for each spot on the ground, how much street lighting falls there and how high the ground is.
const LAMP = /* glsl */`
{
  vec3 wp = vFogW + cameraPosition; vec2 wq = steady(wp.xz);
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
  #ifdef WET_UP
    float wetUp = uWet * WET_K * smoothstep(.2, .9, wn.y);
    roughnessFactor = mix(roughnessFactor, roughnessFactor * .4, wetUp);
    diffuseColor.rgb *= 1. - .3 * wetUp;
  #endif
  vec4 lm = texture(uLampMap, mapAt(wp.xz));
  float lh = lm.b * 320. - 12.;
  #ifdef SNOW
    // Snow settles on whatever faces the sky, but not inside tunnels or under the ground. Roads and pavements have their own depth, wheel tracks and ploughed lanes.
    {
      float open = smoothstep(.42, .86, wn.y) * step(lh - wp.y, 4.) * step(-.4, wp.y), cv = uSnow, dirt = 0., rough = .86;
  #ifdef LEAVES
      // Fallen leaves gather in drifts; the sweeper takes them away.
      if (uIce.z > .02) { float ld = length(vFogW), clump = smoothstep(.35, .75, texture2D(uNoise, wq * .035).r + .25 * texture2D(uNoise, wq * .21).g); vec2 lc = wq * 5.2, li = floor(lc), lf = fract(lc) - .5; float h1 = fract(sin(dot(li, vec2(12.98, 78.23))) * 437.58), h2 = fract(h1 * 57.31), an = h2 * 6.28; vec2 q = lf - (vec2(h2, fract(h2 * 31.7)) - .5) * .5; q = vec2(q.x * cos(an) + q.y * sin(an), q.y * cos(an) - q.x * sin(an)) * vec2(1., 1.9); float amount = uIce.z * LEAVES * clump * (1. - plowAt(wp.xz / ${WORLD.toFixed(1)} + .5).g * .96), one = smoothstep(.3, .22, length(q)) * step(h1, amount * .75), far = smoothstep(16., 48., ld); vec3 lcol = mix(vec3(.3, .11, .025), vec3(.42, .27, .045), h2) * (.6 + .7 * fract(h1 * 91.7)); float k = mix(one, amount * .3, far) * open; diffuseColor.rgb = mix(diffuseColor.rgb, mix(lcol, vec3(.3, .17, .04), far), k * .92); roughnessFactor = mix(roughnessFactor, .8, k); }
  #endif
  #ifdef ROADK
      vec4 pw = plowAt(wp.xz / ${WORLD.toFixed(1)} + .5); cv = ROADK * (1. - .95 * pw.r);
    #ifdef LANES
      float la = abs(vMapUv.x - .5) * LANES.x - LANES.y, lt = abs(abs(mod(la, LANES.z) - LANES.z * .5) - .78), trk = smoothstep(.46, .14, lt) * step(0., la) * step(la, LANES.w); dirt = trk * .55; cv *= 1. - trk * .5 * (1. - .75 * smoothstep(.72, 1., cv));
      float ic = uIce.x * (1. - .85 * pw.b) * smoothstep(.3, .62, texture2D(uNoise, wq * .043).r + trk * .12) * open; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .245, .29), ic * .5); roughnessFactor = mix(roughnessFactor, .1, ic * .85); gReflect = max(gReflect, ic * .55);
    #endif
      dirt = max(dirt, .3) * smoothstep(1., .3, cv) + uIce.y * .5;
  #endif
  #ifdef WALKK
      cv = uSnowR.z; dirt = uIce.y * .3;
  #endif
      if (cv > .01) { float sn = texture2D(uNoise, wq * .19).g * .55 + texture2D(uNoise, wq * .047).r * .6, sk = smoothstep(1.12 - cv * 1.05, 1.42 - cv * 1.05, sn + SNOW) * open; vec3 sc = vec3(.6, .64, .71) * (.86 + .22 * sn); sc = mix(sc, vec3(.2, .19, .18), clamp(dirt, 0., .8) * (.55 + .5 * texture2D(uNoise, wq * .9).b)); diffuseColor.rgb = mix(diffuseColor.rgb, sc, sk); rough = mix(.86, .4, clamp(uIce.y * dirt * 1.4, 0., 1.)); roughnessFactor = mix(roughnessFactor, rough, sk);
  #ifdef ROADK
        gReflect *= 1. - sk;
  #endif
      }
    }
  #endif
  float fall = smoothstep(13., 0., abs(wp.y - lh)), matt = 1. - .78 * metalnessFactor * metalnessFactor; // bare metal mirrors a lamp, it does not light up like white paint
  totalEmissiveRadiance += diffuseColor.rgb * matt * mix(vec3(1., .62, .3), vec3(.72, .86, 1.), lm.g) * (lm.r * lm.r * LAMP_K * LAMP_OCC * uNight * fall * (.55 + .45 * wn.y));
  totalEmissiveRadiance += diffuseColor.rgb * matt * headBeam(wp, wn);
}
`;

// `side` says how much a piece of junction belongs to side streets; geometry without it counts as a main road.
export function patch(mat, { key = '', uniforms = {}, vPars = '', vBegin = '', vNormal = '', lampK = 6.5, fPars = '', fColor = '', fRough = '', fCoat = '', fNormal = '', fEmissive = '', fEnd = '', fMetal = '', fAO = '', occ = '1.', wetK = '1.', matte = 0, lamp = true, wet = false, snow = null, road = '', lanes = null, walk = false, leaves = 0 } = {}) {
  if (snow === null) snow = wet ? 0.55 : -1; if (/^(car|cglass|clens|cred|inner|rim|disc|paint|traffic|tips)/.test(key)) snow = -1;
  if (road === 'mix') { vPars += 'attribute float side; varying float vSide;\n'; vBegin += ' vSide = side;\n'; fPars += 'varying float vSide;\n'; }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}${vPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vBegin}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vNormal}`)
      .replace('#include <fog_vertex>', VERT_MAIN);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n#define LAMP_K ${lampK.toFixed(1)}\n#define LAMP_OCC ${occ}\n#define WET_K ${wetK}\n${wet ? '#define WET_UP\n' : ''}${snow > -1 ? `#define SNOW ${snow.toFixed(2)}\n` : ''}${road ? `#define ROADK ${{ main: 'uSnowR.x', side: 'uSnowR.y', mix: 'mix(uSnowR.x, uSnowR.y, clamp(vSide, 0., 1.))' }[road]}\n` : ''}${lanes ? `#define LANES vec4(${lanes.map((v) => v.toFixed(2)).join(', ')})\n` : ''}${walk ? '#define WALKK\n' : ''}${leaves ? `#define LEAVES ${leaves.toFixed(2)}\n` : ''}${FRAG_PARS}${fPars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fColor}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${fRough}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${fMetal}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${fAO}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fNormal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${lamp ? LAMP : ''}${fEmissive}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${matte ? `material.specularColor *= ${(1 - matte).toFixed(2)}; material.specularF90 = ${(1 - matte).toFixed(2)};` : ''}${fCoat}`)
      .replace('#include <fog_fragment>', `{ vec3 fd = normalize(vFogW); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor3(fd), fogAmount(vFogW)); }\n${fEnd}`);
  };
  mat.customProgramCacheKey = () => key + (lamp ? 'L' + lampK : '') + (wet ? 'W' : '') + matte + 'S' + snow + road + (lanes || '') + (walk ? 'w' : '') + leaves;
  return mat;
}
const std = (o) => new THREE.MeshStandardMaterial(o);

// Wet tarmac: puddles from noise, falling-drop ripples, and a reflectivity mask in alpha for the reflection pass.
const ROAD = {
  snow: 0.04, leaves: 0.4,
  fPars: 'float gReflect = 0.;\n',
  fRough: /* glsl */`
    vec3 rp = vFogW + cameraPosition; rp.xz = steady(rp.xz);
    float pud = texture2D(uNoise, rp.xz * .021).r * .65 + texture2D(uNoise, rp.xz * .0077).g * .5;
    pud = smoothstep(.60, .70, pud) * smoothstep(.15, .85, uWet);
    float soak = uWet * (.72 + .28 * texture2D(uNoise, rp.xz * .13).g);
    roughnessFactor = mix(roughnessFactor, mix(.34, .03, pud), soak);
    float rnd = length(vFogW), rs = (texture2D(uNoise, rp.xz * .63).b - .5) * .36; if (rnd < 22.) rs += (texture2D(uNoise, rp.zx * 1.83 + .37).b - .5) * .62 * smoothstep(22., 5., rnd); // stones in the tarmac, seen from close by
    diffuseColor.rgb *= mix(1., mix(.5, .32, pud), soak) * (1. + rs * (1. - pud));
    gReflect = soak * mix(.42, 1., pud);`,
  fNormal: /* glsl */`
    {
      float nd = length(vFogW);
      vec2 gn = (texture2D(uGrainN, rp.xz * .9).xy * 2. - 1.) * .13 * smoothstep(60., 8., nd); if (nd < 26.) gn += (texture2D(uGrainN, rp.xz * 4.1).xy * 2. - 1.) * .3 * smoothstep(26., 4., nd);
      vec2 off = gn * (1. - pud * .97);
      if (uRain > .02) { vec3 r1 = texture2D(uGrainN, rp.xz * .55 + vec2(uTime * .31, uTime * .57)).xyz * 2. - 1.; off += r1.xy * .16 * uRain * (.25 + pud) * smoothstep(45., 5., nd); }
      normal = normalize(normal + mat3(viewMatrix) * vec3(off.x, 0., off.y));
    }`,
  fEnd: 'gl_FragColor.a = 1. - gReflect;',
};

export function initMaterials() {
  longShadows();
  Object.assign(TX, T.groundTextures());
  TX.glow = T.glowTexture(); TX.asphalt = T.asphaltTexture(); TX.paving = T.pavingTexture(); TX.concrete = T.concreteTexture();
  G.uNoise.value = TX.noise; G.uGrainN.value = TX.grainN;
  const blank = (k, ty) => { const t = new THREE.DataArrayTexture(k, 1, 1, 2); t.type = ty; t.format = THREE.RGBAFormat; t.needsUpdate = true; return t; }; G.uLampMap.value = blank(new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255]), THREE.UnsignedByteType); G.uHeight.value = blank(new Uint16Array(8), THREE.HalfFloatType);

  M.junction = patch(std({ map: TX.asphalt, roughness: 0.93 }), { key: 'road', ...ROAD, road: 'mix' });
  M.roadPatch = ROAD;
  M.mark = patch(std({ color: '#dddcd6', roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), {
    key: 'mark', ...ROAD, road: 'mix', fColor: 'diffuseColor.rgb *= .62 + .5 * smoothstep(.38, .6, 1. - texture2D(uNoise, (vFogW + cameraPosition).xz * .31).g + .2);' });
  M.paving = patch(std({ map: TX.paving, roughness: 0.88 }), { key: 'paving', wet: true, snow: 0.12, walk: true, leaves: 1 });
  M.concrete = patch(std({ map: TX.concrete, roughness: 0.9, vertexColors: true }), { key: 'conc', wet: true });

  // Generic prop material: vertex colours, `aux` > 0 glows at night, `aux` < 0 always glows.
  const glowV = { vPars: 'attribute float aux; varying float vAux;\n', vBegin: 'vAux = aux;\n', fPars: 'varying float vAux;\n', fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * (vAux > 0. ? vAux * uNight : -vAux);' };
  M.prop = patch(std({ vertexColors: true, roughness: 0.62, metalness: 0.15 }), { key: 'prop', wet: true, ...glowV });
  M.propDouble = patch(std({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), { key: 'prop2', wet: true, ...glowV });

  // Building facades. uv counts bays and floors, so each window can decide for itself whether its light is on.
  const facadePatch = (f) => ({
    key: 'facade', wet: true, uniforms: { uMask: { value: f.mask } },
    vPars: 'attribute float aux; varying float vSeed; varying vec2 vCell;\n', vBegin: 'vSeed = aux; vCell = uv * 4.;\n',
    fPars: 'uniform sampler2D uMask; varying float vSeed; varying vec2 vCell; float gGlass = 0.; float hsh(vec2 p){ p = fract(p * vec2(.1031,.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\n',
    fRough: /* glsl */`
      gGlass = texture2D(uMask, vMapUv).r;
      float sd0 = floor(vSeed) + .5; vec2 wc = floor(vCell) + sd0 * vec2(37., 71.);
      float wh = hsh(wc), wh2 = hsh(wc + 19.7), wfar = smoothstep(.35, 1.1, max(fwidth(vCell.x), fwidth(vCell.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (.55 + .9 * wh2) + vec3(.16, .15, .13) * step(.72, wh2) * step(fract(vCell.y), .55 + wh * .4), gGlass * (1. - wfar));
      roughnessFactor = mix(roughnessFactor, .09 + wh2 * .05, gGlass);`,
    fEmissive: /* glsl */`
      { float p = .24 + .26 * fract(floor(vSeed) * .713), on = mix(step(wh, p), p, wfar);
        vec3 tint = mix(vec3(1., .66, .34), vec3(.78, .88, 1.), step(.66, wh2) * (1. - wfar) + .3 * wfar);
        float shade = mix(.45 + .55 * fract(vCell.y), .72, wfar);
        float fur = .72 + .28 * step(.3, fract(vCell.x * 3. + wh * 5.)) * step(fract(vCell.y), .5 + .4 * wh2); totalEmissiveRadiance += tint * (gGlass * on * shade * mix(fur, .85, wfar) * uNight * mix(.07 + .52 * wh2 * wh2, .24, wfar)); }`,
  });
  const wall = (i) => {
    const f = T.facade(i);
    return patch(std({ map: f.map, normalMap: f.normal, vertexColors: true, roughness: i === 0 ? 0.4 : 0.85, metalness: i === 0 ? 0.35 : 0.02 }), facadePatch(f));
  };
  M.facade = [0, 1, 2, 3, 4].map(wall); M.moreWalls = () => { for (const k of [5, 6]) M.facade[k] ||= wall(k); }; M.yore = (k) => (M.facade[k] ||= wall(k));
  // Monuments, castles and old mosques. aux 0: cut stone on everything that has the colour of stone; -1: rock; -2: plain; above 0 it glows like the other props.
  let stone = null; M.stone = () => (stone ||= patch(std({ vertexColors: true, roughness: 0.9 }), { key: 'stone', wet: true, uniforms: { uStone: { value: T.stoneTexture() } }, vPars: 'attribute float aux; varying float vAux; varying vec2 vUs; varying float vUp;\n', vBegin: 'vAux = aux; vUs = uv; vUp = normal.y;\n', fPars: 'uniform sampler2D uStone; varying float vAux; varying vec2 vUs; varying float vUp;\n',
    fColor: `{ vec3 c0 = diffuseColor.rgb; float on = smoothstep(.035, .08, c0.g) * step(c0.b, c0.r * 1.02) * smoothstep(.09, .16, c0.g / max(c0.r, .001)) * step(-.5, vAux) * step(vAux, .01) * mix(1., .4, smoothstep(.3, .6, abs(vUp)));
      if (on > .01) diffuseColor.rgb *= mix(vec3(1.), texture2D(uStone, vUs * .25).rgb * 1.75, on);
      if (vAux < -.5 && vAux > -1.5) { vec3 rp = vFogW + cameraPosition; rp.xz = steady(rp.xz); float a = texture2D(uNoise, vec2(rp.y * .11 + rp.x * .012, (rp.x + rp.z) * .021)).r, b = texture2D(uNoise, rp.xz * .09 + rp.y * .07).g, d = texture2D(uNoise, vec2((rp.x - rp.z) * .31, rp.y * .27)).b; diffuseColor.rgb *= .42 + .62 * a + .42 * b * b + .34 * d; } }`,
    fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * (vAux > 0. ? vec3(vAux) : vec3(.16, .118, .07)) * uNight;' }));
  const sh = T.shopTexture();
  M.shop = patch(std({ map: sh.map, vertexColors: true, roughness: 0.7 }), {
    key: 'shop', wet: true, uniforms: { uMask: { value: sh.mask }, uGlowT: { value: sh.glow } }, fPars: 'uniform sampler2D uMask, uGlowT;\n',
    fRough: 'roughnessFactor = mix(roughnessFactor, .1, texture2D(uMask, vMapUv).r);',
    fEmissive: 'totalEmissiveRadiance += texture2D(uGlowT, vMapUv).rgb * (.05 + .5 * uNight);' });
  M.billboard = patch(std({ map: T.billboardTexture(), roughness: 0.5 }), { key: 'bill', fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * uNight * .95;' });
  M.sign = patch(std({ map: T.signTexture(), roughness: 0.45, side: THREE.DoubleSide }), { key: 'sign', fColor: 'if (!gl_FrontFacing) diffuseColor.rgb = vec3(.36, .38, .40);', fEmissive: 'totalEmissiveRadiance += diffuseColor.rgb * uNight * .22;' });
  const tu = T.tunnelTexture();
  M.tunnel = patch(std({ map: tu.map, roughness: 0.6, side: THREE.DoubleSide }), {
    key: 'tunnel', lamp: false, uniforms: { uGlowT: { value: tu.glow } }, fPars: 'uniform sampler2D uGlowT;\n',
    fEmissive: 'float tl = texture2D(uGlowT, vMapUv).r; totalEmissiveRadiance += vec3(1., .82, .58) * tl * 5. + diffuseColor.rgb * vec3(1., .78, .52) * (.34 + .2 * sin(vMapUv.y * 12.566 - 1.57));' });
}

// Additive billboards for lamps, headlights and signals. One draw call per set.
export class GlowSet {
  constructor(max, scene, near = 1) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.col.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('ip', this.pos); g.setAttribute('ic', this.col); g.instanceCount = 0; this.g = g; this.max = max; this.n = 0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: TX.glow }, uGain: { value: 1 }, uNear: { value: near }, ...Object.fromEntries(['uSunDir', 'uFogCol', 'uFogSun', 'uFog'].map((k) => [k, G[k]])) },
      vertexShader: 'uniform float uNear; attribute vec4 ip; attribute vec3 ic; varying vec2 vU; varying vec3 vC, vR; void main(){ vU = position.xy * .5 + .5; vec4 gw = modelMatrix * vec4(ip.xyz, 1.), mv = viewMatrix * gw; vR = gw.xyz - cameraPosition; float d = -mv.z; vC = ic * mix(.4 + .6 * step(.99, uNear), 1., smoothstep(4., 40., d)); mv.xy += position.xy * ip.w * mix(uNear, 1. + d * .0045, smoothstep(5., 48., d)); mv.z += min(.35, d * .2); gl_Position = projectionMatrix * mv; }',
      fragmentShader: FOG_GLSL + 'uniform sampler2D map; uniform float uGain; varying vec2 vU; varying vec3 vC, vR; void main(){ float a = texture2D(map, vU).r; gl_FragColor = vec4(vC * a * uGain * (1. - fogAmount(vR)), 0.); }',
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b) { if (this.n >= this.max) return; const i = this.n++; this.pos.setXYZW(i, x, y, z, size); this.col.setXYZ(i, r, g, b); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.pos.needsUpdate = true; this.col.needsUpdate = true; } }
}
