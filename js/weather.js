// Day-night cycle, sky dome, clouds, weather states, rain, lightning and the environment light they produce.
import * as THREE from 'three';
import { LongShadow } from './golge.js';
import { SkyLight } from './warm.js';
import { G, FOG_GLSL, MAP_GLSL, TX } from './materials.js';
import { L } from './config.js';
import { MAP } from './tr/active.js';
import { START, civil, daylight, dateFor, dateText, feels, leaves, seasonOf, sky, spot, sunAt } from './iklim.js';
import { Ground, age, cleanGround, level, newGround } from './zemin.js';
import { clamp, clamp01, damp, lerp, smoothstep, RNG } from './util.js';

// `rain` is how much falls from the sky, `cold` marks the states that need frost.
export const WEATHER = {
  sunny:    { name: ['Sunny', 'Güneşli'],                 cover: 0.32, fog: 0.00030, haze: 0.00007, sun: 1.0,  rain: 0,    wind: 0.35, dark: 0.0 },
  partly:   { name: ['Partly cloudy', 'Parçalı bulutlu'], cover: 0.5,  fog: 0.00038, haze: 0.00009, sun: 0.82, rain: 0,    wind: 0.45, dark: 0.08 },
  cloudy:   { name: ['Cloudy', 'Bulutlu'],                cover: 0.68, fog: 0.00055, haze: 0.00012, sun: 0.4,  rain: 0,    wind: 0.6,  dark: 0.3 },
  drizzle:  { name: ['Light rain', 'Hafif yağmurlu'],     cover: 0.84, fog: 0.0011,  haze: 0.00024, sun: 0.18, rain: 0.24, wind: 0.55, dark: 0.44 },
  rainy:    { name: ['Heavy rain', 'Sağanak yağmurlu'],   cover: 0.92, fog: 0.0018,  haze: 0.00032, sun: 0.09, rain: 0.66, wind: 0.9,  dark: 0.57 },
  stormy:   { name: ['Stormy', 'Fırtınalı'],              cover: 1.0,  fog: 0.0026,  haze: 0.00045, sun: 0.04, rain: 1.0,  wind: 1.75, dark: 0.78 },
  foggy:    { name: ['Foggy', 'Sisli'],                   cover: 0.74, fog: 0.0125,  haze: 0.00070, sun: 0.22, rain: 0,    wind: 0.15, dark: 0.25 },
  sleet:    { name: ['Sleet', 'Karla karışık yağmurlu'],  cover: 0.9,  fog: 0.0019,  haze: 0.00034, sun: 0.12, rain: 0.42, wind: 0.75, dark: 0.5, cold: 0.6 },
  snow:     { name: ['Light snow', 'Hafif karlı'],        cover: 0.86, fog: 0.0019,  haze: 0.00040, sun: 0.24, rain: 0.42, wind: 0.4,  dark: 0.2, cold: -2 },
  blizzard: { name: ['Heavy snow', 'Yoğun karlı'],        cover: 1.0,  fog: 0.0052,  haze: 0.00080, sun: 0.1,  rain: 1.0,  wind: 1.25, dark: 0.24, cold: -4 },
  frost:    { name: ['Frost and ice', 'Don ve buzlanma'], cover: 0.3,  fog: 0.00050, haze: 0.00016, sun: 0.9,  rain: 0,    wind: 0.2,  dark: 0.0, cold: -6 },
};
export const SEASONS = { spring: ['Spring', 'İlkbahar'], summer: ['Summer', 'Yaz'], autumn: ['Autumn', 'Sonbahar'], winter: ['Winter', 'Kış'] };
// Sky colour keys by the sine of the sun's elevation.
const KEYS = [
  [-0.30, [0.0035, 0.0060, 0.0150], [0.014, 0.019, 0.036], [0, 0, 0]],
  [-0.12, [0.012, 0.022, 0.060], [0.07, 0.062, 0.09], [0, 0, 0]],
  [-0.02, [0.045, 0.080, 0.190], [0.52, 0.25, 0.15], [1.2, 0.36, 0.10]],
  [0.06, [0.075, 0.145, 0.360], [0.92, 0.50, 0.24], [3.5, 1.50, 0.52]],
  [0.20, [0.080, 0.185, 0.450], [0.80, 0.66, 0.50], [6.0, 3.90, 2.05]],
  [0.45, [0.060, 0.180, 0.500], [0.50, 0.66, 0.84], [7.4, 6.30, 4.80]],
  [1.00, [0.050, 0.165, 0.500], [0.46, 0.64, 0.86], [8.2, 7.30, 5.95]],
];

const SKY_FRAG = FOG_GLSL + /* glsl */`
uniform vec3 uZen, uHor, uSunCol, uMoonDir, uCloudLit, uCloudDark; uniform vec3 uGlow; uniform float uSnow, uCover, uTime, uNight, uDark, uFlash, uEnv; uniform vec4 uWind; uniform vec2 uDrift; uniform vec4 uFrame; uniform sampler2D uNoise; varying vec3 vD;
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float dens(vec2 p) { float a = texture2D(uNoise, p * .052).r, b = texture2D(uNoise, p * .17 + 3.1).g, c = texture2D(uNoise, p * .61 - uDrift * .08).g; return a * .62 + b * .27 + c * .13; }
vec2 turned(vec2 p) { return vec2(p.x * uFrame.x + p.y * uFrame.y, p.y * uFrame.x - p.x * uFrame.y); }
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 o = vec3(turned(d.xz), d.y).xzy;
  float s = max(dot(d, uSunDir), 0.);
  // Low sun: the sky is warm on its side and turns rose and blue on the other. After dark a glow lies over the roofs of a town.
  float low = smoothstep(.34, .02, abs(uSunDir.y - .02)) * (1. - uDark), az = dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)) * .5 + .5; vec3 lum = vec3(dot(uHor, vec3(.3, .5, .2)));
  vec3 hz = mix(uHor, mix(lum * vec3(.72, .8, 1.18), uHor * vec3(1.12, .98, .8), smoothstep(.12, .86, az)), low * .8); hz += vec3(.3, .1, .16) * lum * low * (1. - az) * smoothstep(.02, .16, y) * smoothstep(.42, .16, y);
  vec3 col = mix(hz, uZen, pow(y, .46)); col += uGlow * exp(-y * (uEnv > .5 ? 3.2 : 6.5));
  col += uFogSun * pow(s, 6.) * (uEnv > .5 ? .14 : .34) * (1. - uDark) * smoothstep(-.2, .1, d.y + .1);
  if (uEnv < .5) {
    vec3 sp = floor(o * 190.); float st = h13(sp); float tw = .6 + .4 * sin(uTime * 2.5 + st * 900.);
    vec3 fp = fract(o * 190.) - .5; col += vec3(.8, .88, 1.) * step(.9965, st) * smoothstep(.34, .0, length(fp)) * tw * uNight * uNight * 1.1 * smoothstep(.02, .2, d.y);
    float disc = smoothstep(.99985, .99993, s); col += uSunCol * (disc * 9. + pow(s, 900.) * 1.2 + pow(s, 90.) * .12) * (1. - uDark);
    float m = dot(d, uMoonDir), md = smoothstep(.99972, .99978, m); vec3 mt = normalize(d - uMoonDir * m + 1e-5); float cr = texture2D(uNoise, d.xy * 9.).g; col += vec3(.82, .87, 1.) * (md * (1.1 + .7 * cr) + pow(max(m, 0.), 700.) * .12 + pow(max(m, 0.), 40.) * .012) * uNight; void(mt);
  }
  if (d.y > .008) {
    vec2 p = o.xz / (d.y + .115) * 1.15 + uDrift; float n = dens(p), th = mix(.70, .27, uCover), a = smoothstep(th, th + .19, n);
    vec2 sd = normalize(turned(uSunDir.xz) + 1e-4) * .22; float shade = clamp((dens(p + sd) - n) * 3.4 + .5, 0., 1.);
    vec3 cc = mix(uCloudLit, uCloudDark, clamp(shade * .75 + smoothstep(th + .05, th + .42, n) * .55, 0., 1.)); cc += uFogSun * pow(s, 9.) * (1. - a * .75) * 1.1 * (1. - uDark); cc += vec3(.75, .8, 1.) * uFlash * (.35 + n);
    float cir = smoothstep(.5, .86, texture2D(uNoise, p * vec2(.022, .075) + uDrift * .015).r) * .3 * (1. - uCover); col = mix(col, uCloudLit * 1.05, cir * smoothstep(.02, .3, d.y));
    col = mix(col, cc, a * smoothstep(.008, .13, d.y) * .96);
  }
  if (uEnv > .5) { col = mix(col, uHor * (.28 + .42 * uSnow) + vec3(.012, .011, .01), smoothstep(.02, -.12, d.y)); }
  else { float fa = 1. - exp(-(uFog.x * 2600. + uFog.w * 5200.) * exp(-max(d.y, 0.) * 9.)); col = mix(col, fogColor3(d), clamp(fa * smoothstep(.55, -.02, d.y), 0., 1.)); }
  gl_FragColor = vec4(col, 1.);
}`.replace('void(mt);', '');

export class Weather {
  constructor(scene, renderer, q) {
    this.scene = scene; this.renderer = renderer; this.q = q; this.turn = 0; this.hour = 17.6; this.speed = 1; this.auto = true; this.state = 'sunny'; this.timer = 150; this.cur = { ...WEATHER.sunny }; this.flash = 0; this.flashT = 6; this.onThunder = null; this.shelter = 0; this.wet = 0; this.exposure = 1; this.rng = new RNG(5); this.day = 0; this.season = 'summer'; this.seasonAuto = true; this.air = 20; this.snowing = 0; this.last = this.hour; this.date = START; this.step = 8; this.salt = 0; this.ground = new Ground(); this.towns = {}; this.at = ''; this.done = 0; this.look = 0; this.tForce = null; this.wind = 8; this.help = 1; this.q0 = null;
    this.u = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3() }, uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() }, uCover: { value: 0.3 }, uDark: { value: 0 }, uFlash: { value: 0 }, uDrift: { value: new THREE.Vector2(3, 7) }, uGlow: { value: new THREE.Color(0, 0, 0) } }; this.town = 1;
    const mk = (env) => new THREE.ShaderMaterial({ uniforms: { ...G, ...this.u, uEnv: { value: env } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });
    const g = new THREE.SphereGeometry(1, 48, 32); this.dome = new THREE.Mesh(g, mk(0)); this.dome.frustumCulled = false; this.dome.renderOrder = 10; scene.add(this.dome);
    this.envScene = new THREE.Scene(); const ed = new THREE.Mesh(g, mk(1)); ed.frustumCulled = false; this.envScene.add(ed); this.light = new SkyLight(renderer, this.envScene); this.envT = 0; this.envKey = '';
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = q.shadow > 0; this.shadowSize(q); { const c = this.sun.shadow.camera; c.near = 10; c.far = 520; } this.sun.shadow.mapSize.set(q.shadow || 512, q.shadow || 512); this.sun.shadow.bias = -0.00035; this.sun.shadow.normalBias = 0.06; scene.add(this.sun, this.sun.target); this.long = new LongShadow(scene, this.sun); this.long.set(q.far);
    this.hemi = new THREE.HemisphereLight('#8fa9d0', '#3a332a', 0.1); scene.add(this.hemi); this.makeRain(); this.makeBolt();
  }
  makeRain() {
    const n = this.q.rain, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = Math.random(); g.setAttribute('io', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n; this.rainU = { uVel: { value: new THREE.Vector3() }, uAmt: { value: 0 }, uLit: { value: new THREE.Color() }, uFall: { value: new THREE.Vector3() }, uFallS: { value: new THREE.Vector3() }, uVelS: { value: new THREE.Vector3() }, uSn: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: { ...G, ...this.rainU }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 io; uniform vec3 uVel, uFall, uVelS, uFallS; uniform float uAmt, uSn, uTime; varying float vA, vK; varying vec2 vU; void main(){ float k = step(fract(io.w * 7.31 + io.x), uSn * 1.001 - .0005); vK = k; vec3 B = mix(vec3(46., 26., 46.), vec3(26., 16., 26.), k); vec3 p = mod(io.xyz * B + mix(uFall, uFallS, k) * (.85 + .3 * io.w) - cameraPosition, B) - B * .5; vec3 w = p + cameraPosition; vec3 V = mix(uVel, uVelS, k), dir = normalize(V); vec3 side = normalize(cross(dir, -p)); float len = mix(min(1.5, .32 + length(V) * .018), .045 + length(V) * .004, k); w.xz += k * .35 * vec2(sin(uTime * 1.3 + io.x * 40.), cos(uTime * 1.1 + io.z * 40.)); w += side * position.x * mix(.0085, .027 + .02 * io.y, k) * (1. + length(p) * .035) - dir * position.y * len; vU = position.xy; vA = step(io.w, uAmt) * smoothstep(mix(23., 13., k), mix(12., 8., k), length(p)) * smoothstep(.6, 2.6, length(p)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: 'uniform vec3 uLit; varying float vA, vK; varying vec2 vU; void main(){ float a = vA * mix((1. - vU.x * vU.x) * sin(vU.y * 3.14159) * .34, smoothstep(1., .25, length(vec2(vU.x, vU.y * 2. - 1.))) * .8, vK); gl_FragColor = vec4(uLit, a); }' });
    this.rain = new THREE.Mesh(g, m); this.rain.frustumCulled = false; this.rain.renderOrder = 30; this.rain.visible = false; this.scene.add(this.rain);
    // Splashes sit on the ground around the car.
    const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); const k = Math.round(n / 4), so = new Float32Array(k * 4); for (let i = 0; i < k * 4; i++) so[i] = Math.random(); sg.setAttribute('io', new THREE.InstancedBufferAttribute(so, 4)); sg.instanceCount = k;
    const sm = new THREE.ShaderMaterial({ uniforms: { ...G, ...this.rainU }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: m.blending, blendSrc: m.blendSrc, blendDst: m.blendDst, blendSrcAlpha: m.blendSrcAlpha, blendDstAlpha: m.blendDstAlpha,
      vertexShader: MAP_GLSL + 'attribute vec4 io; uniform float uTime, uAmt; varying vec2 vU; varying float vT; void main(){ float t = uTime * 2.6 + io.z * 17.; float cyc = floor(t); vT = fract(t); vec2 j = fract(io.xy + vec2(.618, .381) * cyc); vec2 p = mod(j * 34. - cameraPosition.xz, vec2(34.)) - 17. + cameraPosition.xz; float h = heightAt(p).r; vU = position.xz; vec3 w = vec3(p.x, h + .385, p.y) + position * (.03 + .13 * vT); if (io.w > uAmt) w.y = -900.; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: 'uniform vec3 uLit; varying vec2 vU; varying float vT; void main(){ float r = length(vU); float a = smoothstep(.55, .85, r) * smoothstep(1., .88, r) * (1. - vT) * .55; gl_FragColor = vec4(uLit, a); }' });
    this.splash = new THREE.Mesh(sg, sm); this.splash.frustumCulled = false; this.splash.renderOrder = 6; this.splash.visible = false; this.scene.add(this.splash);
  }
  makeBolt() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 80), 3)); this.bolt = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(9, 10, 14), fog: false })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.scene.add(this.bolt); }
  strike(cam) {
    const a = this.rng.range(0, 6.28), d = this.rng.range(500, 1500), p = this.bolt.geometry.attributes.position, x0 = cam.x + Math.cos(a) * d, z0 = cam.z + Math.sin(a) * d; let x = x0, y = 420, z = z0, i = 0; const seg = (ax, ay, az, bx, by, bz) => { if (i > 78) return; p.setXYZ(i++, ax, ay, az); p.setXYZ(i++, bx, by, bz); };
    while (y > 0 && i < 70) { const nx = x + this.rng.range(-22, 22), ny = y - this.rng.range(12, 26), nz = z + this.rng.range(-22, 22); seg(x, y, z, nx, ny, nz); if (this.rng.chance(0.25)) seg(x, y, z, x + this.rng.range(-50, 50), y - 34, z + this.rng.range(-50, 50)); x = nx; y = ny; z = nz; }
    while (i < 80) p.setXYZ(i++, x, y, z); p.needsUpdate = true; this.flash = 1; this.boltT = 0.16; if (this.onThunder) this.onThunder(d / 340, clamp01(1.3 - d / 1500));
  }
  // Hours since the save began, the place whose weather is shown and the day of the year there.
  get t() { return this.day * 24 + this.hour; }
  get place() { if (this.pid !== MAP.id || !this.pl) { this.pid = MAP.id; this.pl = spot(MAP.id); } return this.pl; }
  doy(t = this.t) { const k = this.day - Math.floor(t / 24); if (this.dk !== this.date || !this.dc) { this.dk = this.date; this.dc = new Map(); } let d = this.dc.get(k); if (d === undefined) this.dc.set(k, (d = civil(this.date - k * this.step).doy)); return d + (t / 24 - Math.floor(t / 24)); }
  // The sky over a place at an hour; what the player or the administrator has fixed only holds where he is.
  read(p = this.place, t = this.t, here = p === this.place) {
    const q = sky(p, t, this.doy(t), this.salt); if (!here) return q; if (this.tForce !== null) { q.T = this.tForce + (q.T - sky(p, Math.floor(t / 24) * 24 + 15, this.doy(t), this.salt).T) * 0.5; }
    if (!this.auto) { const W = WEATHER[this.state]; q.s = this.state; q.T = this.tForce !== null ? q.T : W.cold !== undefined ? Math.min(q.T, W.cold) : W.rain > 0 ? Math.max(q.T, 4) : q.T; q.inten = this.state === 'blizzard' || this.state === 'stormy' ? 0.9 : 0.5; q.wet = W.rain > 0; q.snow = { sleet: 0.5, snow: 1.2, blizzard: 4 }[this.state] || 0; q.rain = { drizzle: 0.8, sleet: 1, rainy: 4.5, stormy: 9 }[this.state] || 0; q.wind = 6 + W.wind * 26; q.clear = W.sun; } else if (this.tForce !== null) { if (q.wet) q.s = q.T > 2.6 ? (['snow', 'sleet', 'blizzard'].includes(q.s) ? 'rainy' : q.s) : q.T > 0.4 ? 'sleet' : q.inten > 0.62 ? 'blizzard' : 'snow'; q.snow = q.s === 'snow' ? 1 : q.s === 'blizzard' ? 3.5 : q.s === 'sleet' ? 0.4 : 0; if (q.snow) q.rain = q.s === 'sleet' ? 1 : 0; }
    return q;
  }
  set(name, instant = false) { if (!WEATHER[name]) name = 'sunny'; this.state = name; this.look = 0; if (instant) this.settle(); }
  // Everything at once as it has to be now: after loading, travelling or sleeping.
  settle() { const q = this.now(), W = WEATHER[this.state]; this.cur = { ...W }; this.tone(q, this.cur); this.air = q.T; this.wet = W.rain > 0 && q.T > 0 ? 1 : 0; this.snowing = q.T < 0.4 ? 1 : q.T < 2.6 ? 0.5 : 0; this.envKey = ''; this.trees(1); this.ground.T = q.T; this.ground.show(0, true); }
  now() { const q = this.read(); this.q0 = q; this.wind = q.wind; if (this.auto) this.state = q.s; return q; }
  tone(q, w) { if (this.auto && w.rain > 0) w.rain = clamp(w.rain * (0.72 + 0.6 * q.inten), 0.12, 1); w.wind = clamp(q.wind / 26, 0.12, 2.2); return w; }
  trees(k) { const v = leaves(this.place, this.doy()), u = G.uSeason.value; u.x += (v.autumn - u.x) * k; u.y += (v.bare - u.y) * k; u.z += (v.spring - u.z) * k; this.fallen = v.fallen; }
  label() { return L(...WEATHER[this.state].name); }
  get cal() { if (this.ck !== this.date) { this.ck = this.date; this.cc = civil(this.date); } return this.cc; }
  dateLabel(year = false) { return dateText(this.cal, year); }
  feels() { return Math.round(feels(this.air, this.wind, this.cur.rain > 0.1)); }
  sunTimes() { return daylight(this.place, this.doy()); }
  // Turns the calendar to the next date of a season; the weekday stays right.
  setSeason(s, now = false) { if (!SEASONS[s]) return; const mid = { spring: 3, summer: 6, autumn: 9, winter: 0 }[s]; if (this.season !== s || seasonOf(this.cal.m) !== s) { let n = this.date; while (civil(n).m !== mid) n += 7; this.setDate(n + 7); } this.season = s; if (now) this.trees(1); }
  setDate(n) { while (((civil(n).w - this.day) % 7 + 7) % 7) n++; this.date = n; this.season = seasonOf(civil(n).m); this.dk = 0; this.look = 0; this.past(); }
  newDay() { this.day++; const old = this.season; this.date += this.step; if (!this.seasonAuto) while (seasonOf(this.cal.m) !== this.season) this.date -= 7; this.season = seasonOf(this.cal.m); if (this.season !== old) this.onSeason?.(this.season); this.onDay?.(this.cal); }
  // Sets the clock without counting a new day.
  setHour(h) { this.hour = this.last = ((h % 24) + 24) % 24; this.look = 0; this.done = Math.min(this.done, this.t); }
  // Lets several hours go by at once, with whatever weather they bring.
  skip(hours) { let h = this.hour + hours; while (h >= 24) { h -= 24; this.newDay(); } this.hour = this.last = h; this.run(); this.envT = 0; this.settle(); }
  tempLabel(T = this.air) { return `${Math.round(T)}°`; }
  // Brings the ground up to the present hour, at most ten days in steps of an hour.
  run() { const S = this.ground.S, p = this.place, t1 = this.t; let t = Math.max(this.done, t1 - 240); if (t1 - t > 0.5) this.ground.grid.reset(); while (t < t1 - 1e-6) { const dh = Math.min(1, t1 - t), m = t + dh / 2, d = this.doy(m), q = this.read(p, m), h = ((m % 24) + 24) % 24; age(S, dh, q, h, sunAt(p, d, h)[1], this.help, leaves(p, d).fallen); t += dh; } this.done = t1; }
  // The ground of a place that has not been seen yet: from the weather of the last ten days.
  past() { this.ground.S = newGround(); this.done = this.t - (this.auto ? 240 : 14); this.run(); }
  // Drives over the line into the next map: the ground stays as wet or white as it is, the sky changes in its own time. `yaw` is how the next map lies turned.
  cross(yaw) { this.keep(); this.at = MAP.id; this.look = 0; this.turn = Math.atan2(Math.sin(this.turn - yaw), Math.cos(this.turn - yaw)); this.envKey = ''; this.envNow = true; }
  // Called when another map is loaded.
  enter() { this.turn = 0; this.keep(); this.at = MAP.id; const r = this.towns[MAP.id]; this.ground.grid.reset(); if (r && r.t <= this.t && this.t - r.t < 240) { this.ground.S = cleanGround(r); this.done = r.t; this.run(); } else this.past(); this.look = 0; this.settle(); }
  keep() { if (!this.at) return; const S = this.ground.S, o = { t: Math.round(this.done * 100) / 100 }; for (const k in S) o[k] = Math.round(S[k] * 100) / 100; this.towns[this.at] = o; const ks = Object.keys(this.towns); if (ks.length > 90) delete this.towns[ks.sort((a, b) => this.towns[a].t - this.towns[b].t)[0]]; }
  // The record in the save file.
  store() { this.keep(); return { date: this.date, salt: this.salt, T: Math.round(this.air * 10) / 10, state: this.state, tf: this.tForce, towns: this.towns }; }
  load(d) { const k = d.sky || {}; this.day = d.day; this.salt = k.salt || 0; this.date = k.date || dateFor(d.day, d.season); while (((this.cal.w - this.day) % 7 + 7) % 7) this.date++; this.season = seasonOf(this.cal.m); this.towns = k.towns || {}; this.tForce = k.tf ?? null; this.dk = 0; this.at = ''; this.setHour(d.hour); }
  // A new life starts on a fine summer evening.
  fresh() { this.day = 0; this.tForce = null; this.towns = {}; this.at = ''; this.date = START; this.season = 'summer'; this.dk = 0; this.setHour(17.4); const p = spot('meridian'); for (let n = 0; n < 400; n++) { this.salt = 1 + Math.floor(Math.random() * 9000); if ([17.5, 19.5, 21.5].every((h) => ['sunny', 'partly'].includes(sky(p, h, this.doy(h), this.salt).s))) break; } }
  // Days until the next season begins.
  daysLeft() { let n = 1; while (n < 100 && seasonOf(civil(this.date + n * this.step).m) === this.season) n++; return n; }
  get level() { return level(this.ground.S); }
  // Seven days ahead, or today: read from the same waves as the weather itself.
  // Whether a driver has to reckon with ice: frost with damp or packed snow on the road, or what the frost has made of it already.
  iceRisk() { const S = this.ground.S; return this.air < 3 && this.shelter < 0.5 && (S.i > 0.12 || (this.air < 0.6 && (G.uWet.value > 0.12 || S.s > 0.3 || S.m > 0.1))); }
  forecast(n = 7, p = this.place) {
    const out = []; for (let k = 0; k < n; k++) { let hi = -99, lo = 99, ch = 0, sn = 0, wd = 0; const c = {}, D = (this.day + k) * 24, d0 = civil(this.date + k * this.step); for (let h = k ? 0 : Math.floor(this.hour); h < 24; h += 2) { const q = sky(p, D + h, d0.doy + h / 24, this.salt); hi = Math.max(hi, q.T); lo = Math.min(lo, q.T); ch = Math.max(ch, q.chance); if (q.snow || (q.T < 1 && q.chance > 20)) sn = Math.max(sn, q.chance); wd = Math.max(wd, q.wind); const w = h > 6 && h < 22 ? 2 : 1; c[q.s] = (c[q.s] || 0) + (q.wet ? 1.6 : 1) * w; } out.push({ c: d0, hi: Math.round(hi), lo: Math.round(lo), chance: Math.round(ch / 10) * 10, snow: Math.round(sn / 10) * 10, wind: Math.round(wd), s: Object.keys(c).sort((a, b) => c[b] - c[a])[0] }); } return out;
  }
  hours(n = 12) { const out = []; for (let k = 1; k <= n; k++) { const t = Math.floor(this.t) + k * 2, q = this.read(this.place, t); out.push({ h: ((t % 24) + 24) % 24, T: Math.round(q.T), s: q.s, chance: Math.round(q.chance / 10) * 10 }); } return out; }
  // Air temperature follows date, hour, height and weather. Snow and ice come and go with it.
  climate(dt, cam) {
    if (this.hour < this.last - 12) this.newDay(); this.last = this.hour; if ((this.look -= dt) <= 0) { this.look = 0.3; this.now(); if (this.at !== MAP.id) this.enter(); }
    const q = this.q0, T = q.T - Math.max(0, cam.y - 14) * 0.012; this.air = damp(this.air, T, 0.25, dt || 1); this.trees(Math.min(1, dt * 0.06)); this.snowing = damp(this.snowing, this.state === 'sleet' ? 0.5 : (this.auto ? this.air < 1.4 : q.snow > 0) ? 1 : 0, 0.5, dt || 1); this.rainU.uSn.value = smoothstep(0.08, 0.92, this.snowing);
    const dh = this.t - this.done; if (dh > 1.5 || dh < 0) { if (dh > 0) this.run(); else this.done = this.t; } else if (dh > 0.01) { const d = this.doy(), S = this.ground.S; age(S, dh, q, this.hour, this.sunY || 0, this.help, this.fallen || 0); this.ground.grid.fade(dh, q.snow, q.rain); this.done = this.t; void d; } this.ground.T = q.T; this.ground.show(dt);
  }
  update(dt, cam, vel, real) {
    this.hour = (this.hour + (dt * this.speed) / 60 + (this.extra || 0) + 24) % 24; this.extra = 0;
    this.climate(dt, cam); const w = this.tone(this.q0, { ...WEATHER[this.state] }), c = this.cur; for (const k of ['cover', 'fog', 'haze', 'sun', 'rain', 'wind', 'dark']) c[k] = damp(c[k], w[k], 0.11, dt);
    // Roads get wet from rain, from melting snow and from salt; they dry faster in the sun.
    const S = this.ground.S, liquid = c.rain * (1 - this.rainU.uSn.value), thaw = this.air > 0.3 || S.sa > 0.4 ? clamp01(S.m * 0.5 + S.s * 0.05 + S.p * 0.25 + S.i * 0.4) * 0.62 : 0, goal = Math.max(thaw, liquid > 0.05 ? Math.min(1, 0.5 + liquid) : this.rainU.uSn.value > 0.5 && c.rain > 0.06 ? 0.3 : 0); this.wet = this.wet < goal ? Math.min(goal, this.wet + dt * (0.008 + liquid * 0.07)) : Math.max(goal, this.wet - dt * (0.004 + 0.011 * c.sun * clamp01((this.air + 4) / 20)));
    // Sun and moon.
    const sv = sunAt(this.place, this.doy(), this.hour), tc = Math.cos(this.turn), ts = Math.sin(this.turn), sd = G.uSunDir.value.set(sv[0] * tc + sv[2] * ts, sv[1], sv[2] * tc - sv[0] * ts).normalize(), e = sd.y; this.sunY = e; { const a = -sv[0] / (Math.hypot(...sv) || 1) * 0.8, b = -0.55; this.u.uMoonDir.value.set(a * tc + b * ts, Math.max(0.35, -e * 0.8), b * tc - a * ts).normalize(); } const md = this.u.uMoonDir.value; if (this.turn) this.turn = Math.sign(this.turn) * Math.max(0, Math.abs(this.turn) - dt * 0.013); // a map may lie turned beside the last one: the sun then finds its true place again, slowly enough not to be seen
    let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++; const A = KEYS[i], B = KEYS[i + 1], t = clamp01((e - A[0]) / (B[0] - A[0])), mix = (k, out, m = 1) => out.setRGB(lerp(A[k][0], B[k][0], t) * m, lerp(A[k][1], B[k][1], t) * m, lerp(A[k][2], B[k][2], t) * m);
    const night = smoothstep(0.10, -0.10, e), nl = Math.max(night, c.dark * 0.62 * smoothstep(0.75, 0.2, e), smoothstep(0.35, 0.8, c.fog * 60) * 0.35); this.night = night; G.uNight.value = damp(G.uNight.value, nl, real ? 20 : 1.4, dt || 0.016);
    const zen = mix(1, this.u.uZen.value), hor = mix(2, this.u.uHor.value), sc = mix(3, G.uSunCol.value), gz = (zen.r + zen.g + zen.b) / 3, gh = (hor.r + hor.g + hor.b) / 3, D = c.dark, gr = clamp01(D * 1.15 + (c.cover - 0.6) * 0.6 + smoothstep(0.002, 0.011, c.fog) * 0.42);
    zen.lerp(new THREE.Color(gz * 1.15, gz * 1.22, gz * 1.32).multiplyScalar(1 + gr * 0.25), gr * 0.92).multiplyScalar(1 - D * 0.62); hor.lerp(new THREE.Color(gh * 0.92, gh * 0.97, gh * 1.03), gr * 0.9).multiplyScalar(1 - D * 0.55);
    if (night > 0) { const k = night * (0.012 + 0.02 * c.cover); hor.r += k * 1.25; hor.g += k * 0.9; hor.b += k * 0.62; }
    this.u.uGlow.value.setRGB(0.052, 0.036, 0.024).multiplyScalar(night * this.town * (0.55 + 0.9 * c.cover)); const fl = this.flash; sc.multiplyScalar(c.sun); G.uFogCol.value.copy(hor).lerp(zen, 0.16).multiplyScalar(0.96); G.uFogCol.value.addScalar(fl * 0.25); G.uFogSun.value.copy(hor).lerp(sc, 0.2 * (1 - D)).multiplyScalar(1 + 0.25 * (1 - D)); zen.addScalar(fl * 0.18);
    const day = smoothstep(-0.12, 0.25, e); this.u.uCloudLit.value.copy(hor).lerp(sc, 0.16 * (1 - D * 0.8)).multiplyScalar(1.12 - D * 0.35).addScalar(0.004); this.u.uCloudDark.value.copy(zen).lerp(hor, 0.55).multiplyScalar(0.72 - D * 0.3);
    G.uFog.value.set(c.fog, 0.0125, 4, c.haze); G.uWet.value = this.wet; G.uRain.value = c.rain * (1 - this.shelter); this.u.uCover.value = c.cover; this.u.uDark.value = clamp01(D * 1.2 + (c.cover > 0.7 ? 0.25 : 0)); this.u.uFlash.value = fl;
    const wa = 0.7 + Math.sin(G.uTime.value * 0.021) * 0.5 - this.turn; G.uWind.value.set(Math.cos(wa), Math.sin(wa), c.wind * (0.8 + 0.25 * Math.sin(G.uTime.value * 0.63) + 0.15 * Math.sin(G.uTime.value * 1.7)), 0); this.u.uDrift.value.x += dt * (0.004 + 0.011 * c.wind) * Math.cos(wa); this.u.uDrift.value.y += dt * (0.004 + 0.011 * c.wind) * Math.sin(wa);
    // Direct light: the sun, then the moon once it is dark.
    const useMoon = e < -0.03, dir = useMoon ? md : sd, L0 = this.sun; if (useMoon) { L0.color.setRGB(0.55, 0.68, 1); L0.intensity = smoothstep(-0.03, -0.16, e) * 0.46 * (1 - c.cover * 0.55); } else { const m = Math.max(sc.r, sc.g, sc.b, 1e-3); L0.color.setRGB(sc.r / m, sc.g / m, sc.b / m); L0.intensity = m * smoothstep(-0.03, 0.05, e); } L0.intensity += fl * 1.6;
    this.dir = dir; this.hemi.intensity = lerp(0.06, 0.05, day) + night * (0.52 + 0.14 * this.town) + fl * 0.5; this.hemi.color.setRGB(0.5, 0.62, 1).lerp(new THREE.Color(1, 1, 1), day);
    this.exposure = lerp(1.27, 1.9, night) * (1 + D * 0.66 * (1 - night)) * (1 + smoothstep(0.55, 0.05, Math.abs(e - 0.08)) * 0.38); this.scene.environmentIntensity = lerp(0.92, 0.72, day * c.sun); /* under a clear sky the shade is darker than under clouds */
    // Storm flashes.
    this.flash = Math.max(0, fl - dt * (fl > 0.6 ? 5 : 2.2)); if (this.boltT > 0) { this.boltT -= dt; this.bolt.visible = this.boltT > 0; } if (c.dark > 0.68 && this.state === 'stormy') { this.flashT -= dt; if (this.flashT <= 0) { this.flashT = 4 + Math.random() * 11; this.strike(cam); } }
    // Rain is drawn relative to the camera, so it streaks towards you at speed.
    const amt = c.rain * (1 - this.shelter), sno = this.rainU.uSn.value; this.rain.visible = amt > 0.02; this.splash.visible = amt > 0.02 && sno < 0.9; if (amt > 0.02) { const wv = G.uWind.value, U = this.rainU, vx = wv.x * wv.z * 4.5, vz = wv.y * wv.z * 4.5; for (const [f, v, fs] of [[U.uFall.value, U.uVel.value, 19], [U.uFallS.value, U.uVelS.value, 2.6]]) { f.x = (f.x + vx * dt) % 46000; f.y = (f.y - fs * dt) % 26000; f.z = (f.z + vz * dt) % 46000; v.set(vx - vel.x, -fs - vel.y, vz - vel.z); } U.uAmt.value = clamp01(amt); U.uLit.value.copy(G.uFogCol.value).multiplyScalar(1.5).addScalar(0.05 + 0.12 * night); }
    this.envT -= dt || 1; const key = `${Math.round(this.hour * 6)}|${Math.round(c.cover * 12)}|${Math.round(c.dark * 10)}|${Math.round(G.uSnow.value * 5)}`; if (this.envNow) { this.envNow = false; this.envKey = key; this.envT = 1.6; this.light.list.length = 0; this.updateEnv(); } else if (key !== this.envKey && this.envT <= 0) { this.envKey = key; this.envT = 1.6; if (this.light.rt) this.light.plan(); else this.updateEnv(); } this.light.step(2);
  }
  updateEnv() { this.scene.environment = this.light.full(); }
  // Shadows follow the car in whole texels, which keeps their edges still.
  // How far around the player shadows are drawn. Phones on the lower settings have them close by, where they are seen.
  shadowSize(q) { const c = this.sun.shadow.camera, R = q.shR || (q.far ? (q.shadow > 3000 ? 72 : 58) : q.shadow > 3000 ? 95 : 75); if (R === this.shR) return; this.shR = R; c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix(); }
  shadowFocus(p, fwd, world) {
    const s = this.sun, R = this.shR, tx = p.x + fwd.x * R * 0.42, tz = p.z + fwd.z * R * 0.42; const d = this.dir; s.target.position.set(tx, p.y, tz); s.position.set(tx + d.x * 260, p.y + d.y * 260, tz + d.z * 260); s.updateMatrixWorld(); s.target.updateMatrixWorld();
    if (!s.castShadow) return; if (world) this.long.look(this.renderer, world, p, fwd, d); const px = (2 * R) / s.shadow.mapSize.x, m = new THREE.Matrix4().lookAt(s.position, s.target.position, s.up), im = m.clone().invert(), v = s.target.position.clone().applyMatrix4(im), o = new THREE.Vector3(Math.round(v.x / px) * px - v.x, Math.round(v.y / px) * px - v.y, 0).applyMatrix4(m); s.position.add(o); s.target.position.add(o); s.updateMatrixWorld(); s.target.updateMatrixWorld();
  }
  timeLabel() { const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
}
void TX;
