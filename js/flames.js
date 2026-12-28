// Fire from the exhaust: short tongues of burning fuel at every pipe, in step with the bangs one hears.
import * as THREE from 'three';

const N = 12, V = `attribute vec4 fl; varying vec2 vU; varying float vK; varying float vS; void main() { vU = uv; vK = fl.x; vS = fl.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
  F = `varying vec2 vU; varying float vK; varying float vS; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float y = vU.y, x = abs(vU.x - 0.5) * 2.0, w = n(vec2(vU.x * 5.0 + vS, y * 4.0 - vS * 3.0)), e = mix(0.55, 0.95, smoothstep(0.0, 0.3, y)) * (1.0 - y * y) + (w - 0.5) * 0.35 * y * (1.0 - y); float a = smoothstep(e, e * 0.25, x) * (1.0 - smoothstep(0.55, 1.0, y + (w - 0.5) * 0.4)) * vK; if (a < 0.01) discard; vec3 c = mix(vec3(0.35, 0.55, 1.6), vec3(2.6, 1.5, 0.45), smoothstep(0.05, 0.35, y)); c = mix(c, vec3(2.4, 0.55, 0.1), smoothstep(0.45, 0.95, y)); gl_FragColor = vec4(c * a, a); }`;
export class Flames {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), P = [], U = [], I = []; for (const r of [0, Math.PI / 2]) { const c = Math.cos(r), s = Math.sin(r), b = P.length / 3; for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { P.push(x * c, x * s, y); U.push(x + 0.5, y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); this.at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('fl', this.at);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), N); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 6; this.mesh.userData.stay = true; scene.add(this.mesh); this.a = []; this.next = 0; this.t = 0;
    this.p = new THREE.Vector3(); this.d = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.Z = new THREE.Vector3(0, 0, 1);
  }
  // k 0..1: how big the bang was. Pipes on both sides do not always light together.
  fire(car, k) { if (!car.pipes) return; for (const e of car.pipes) if (Math.random() < 0.8) this.a[(this.next = (this.next + 1) % N)] = { e, car, k: k * (0.7 + 0.5 * Math.random()), t: 0, l: 0.07 + 0.06 * Math.random(), s: Math.random() * 40 }; this.t = 0.2; }
  update(dt) {
    if (this.t <= 0) { this.mesh.visible = false; return; } this.t -= dt; let n = 0; for (let i = 0; i < N; i++) { const f = this.a[i]; if (!f || (f.t += dt) > f.l) continue; const u = f.t / f.l, G = f.car.group; this.p.set(f.e.x, f.e.y, f.e.z).applyQuaternion(G.quaternion).add(G.position); this.d.set(...f.e.d).normalize().applyQuaternion(G.quaternion); this.q.setFromUnitVectors(this.Z, this.d); const w = Math.max(0.035, f.e.r) * (2.4 + 1.6 * u) * (0.8 + 0.5 * f.k); this.s.set(w, w, (0.16 + 0.42 * f.k) * (0.55 + 0.6 * Math.sin(u * Math.PI))); this.mesh.setMatrixAt(n, this.m.compose(this.p, this.q, this.s)); this.at.setXYZW(n, (1 - u * u) * Math.min(1.2, 0.6 + f.k), f.s + f.t * 30, 0, 0); n++; }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.at.needsUpdate = true;
  }
}
