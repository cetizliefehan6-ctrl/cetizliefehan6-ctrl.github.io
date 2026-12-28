// The light of the headlamps in rain, fog and snow: two soft cones that are only there when something in the air can catch them.
import * as THREE from 'three';
import { G, FOG_GLSL } from './materials.js';
import { clamp01, damp } from './util.js';

export class Beams {
  constructor(game) {
    this.g = game; this.k = 0; const P = [], U = [], I = [], S = 14, N = 6; // an open cone along -z, one unit long and wide
    for (const o of [-1, 1]) for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) { const a = (i / S) * Math.PI * 2, t = j / N; P.push(Math.cos(a), Math.sin(a), t); U.push(o, t); }
    for (let c = 0; c < 2; c++) for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) { const a = c * (N + 1) * (S + 1) + j * (S + 1) + i, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    // Seen along the beam a cone has no body, so a few soft discs stand across it as well.
    const nd = P.length / 3; for (const o of [-1, 1]) for (let j = 0; j < 8; j++) { const t = (j + 0.6) / 8, b = P.length / 3; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(a, c, t); U.push(o * 3, t); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } void nd;
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); this.u = { uK: { value: 0 }, uL: { value: 26 } };
    const m = new THREE.ShaderMaterial({ uniforms: { ...G, ...this.u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'uniform vec3 uHeadP, uHeadD, uHeadR; uniform float uL; varying vec3 vN, vW; varying float vT; varying vec2 vQ; void main() { float disc = step(2., abs(uv.x)), t = position.z, r = (.07 + t * uL * .17) * (1. + disc * .5); vQ = mix(vec2(9.), position.xy, disc); vec3 up = cross(uHeadR, uHeadD), n = uHeadR * position.x + up * position.y; vec3 w = uHeadP + uHeadR * sign(uv.x) * .62 + uHeadD * (.12 + t * uL) + uHeadR * position.x * r * 1.5 + up * position.y * r * .5 - up * t * uL * .012; vN = n; vW = w; vT = t; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: FOG_GLSL + 'uniform sampler2D uNoise; uniform float uK, uTime, uHeadB; uniform vec3 uHeadD; varying vec3 vN, vW; varying float vT; varying vec2 vQ; void main() { vec3 v = normalize(vW - cameraPosition); float al = abs(dot(uHeadD, v)), e = abs(dot(normalize(vN), v)); float a = pow(e, 1.7) * pow(max(1. - vT, 0.), 1.8) * smoothstep(0., .02, vT); if (vQ.x < 5.) { float r2 = dot(vQ, vQ); a = exp(-r2 * 4.2) * smoothstep(1., .6, r2) * pow(max(1. - vT, 0.), 1.1) * al * al * .3 * smoothstep(.6, 2.2, length(vW - cameraPosition)); } a *= .72 + .56 * texture2D(uNoise, vW.xz * .06 + vec2(uTime * .05, vW.y * .1)).r; gl_FragColor = vec4(vec3(.82, .9, 1.), a * uK * (1. + uHeadB * .5)); }' });
    this.m = new THREE.Mesh(q, m); this.m.frustumCulled = false; this.m.renderOrder = 20; this.m.visible = false; this.m.userData.far = true;
  }
  update(dt) {
    const g = this.g, w = g.weather, on = G.uHeadC.value.r > 0.02 && !g.weather.shelter, air = clamp01((w.cur.fog - 0.0012) * 90 + w.cur.rain * 0.34 * (1 - w.shelter) + (w.snowing > 0.5 && w.cur.rain > 0.06 ? 0.3 : 0)); this.k = damp(this.k, on ? air * (0.1 + 0.9 * G.uNight.value) : 0, 3, dt); if (this.m.parent !== g.scene) g.scene.add(this.m); this.m.visible = this.k > 0.01; this.u.uK.value = this.k * 0.85; this.u.uL.value = 24 + 14 * G.uHeadB.value;
  }
}
