// The long shadows of houses and trees further off. The sun's own shadow map is fine and lies close round the player; this one is coarse, reaches some hundred metres
// and holds only what never moves, so it is drawn anew only after a stretch of road and not in every picture.
import * as THREE from 'three';

// Where the fine map ends the coarse one takes over. The second light gives no light of its own, its shadow belongs to the first.
export function longShadows() {
  const C = THREE.ShaderChunk, t = C.lights_fragment_begin, a = t.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = t.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )'); if (a < 0 || b < a || t.includes('LONG_SHADOW')) return; let d = t.slice(a, b);
  const i = d.indexOf('directLight.color *='), j = d.indexOf(';', i) + 1, one = d.slice(i, j), G = (k) => `getShadow( directionalShadowMap[ ${k} ], directionalLightShadows[ ${k} ].shadowMapSize, directionalLightShadows[ ${k} ].shadowIntensity, directionalLightShadows[ ${k} ].shadowBias, directionalLightShadows[ ${k} ].shadowRadius, vDirectionalShadowCoord[ ${k} ] )`;
  const two = `/* LONG_SHADOW */
		#if ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
		if ( directLight.visible && receiveShadow ) { vec2 nsc = abs( vDirectionalShadowCoord[ 0 ].xy / vDirectionalShadowCoord[ 0 ].w - .5 ); if ( max( nsc.x, nsc.y ) < .47 + .025 * interleavedGradientNoise( gl_FragCoord.xy ) ) directLight.color *= ${G(0)}; else directLight.color *= ${G(1)}; }
		#else
		${one}
		#endif`;
  d = d.slice(0, i) + two + d.slice(j); d = d.replace(/RE_Direct\(([^;]*)\);/, '#if !( ( UNROLLED_LOOP_INDEX == 1 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 ) )\n\t\tRE_Direct($1);\n\t\t#endif'); C.lights_fragment_begin = t.slice(0, a) + d + t.slice(b);
}

export class LongShadow {
  constructor(scene, sun) {
    this.sun = sun; this.scene = scene; const l = (this.light = new THREE.DirectionalLight('#000', 0)); l.castShadow = false; l.visible = false; l.shadow.autoUpdate = false; l.shadow.bias = -0.0009; l.shadow.normalBias = 0.35; l.shadow.radius = 1.6; l.shadow.camera.near = 10; l.shadow.camera.far = 1500; scene.add(l, l.target);
    this.box = new THREE.Object3D(); this.at = new THREE.Vector3(1e9, 0, 0); this.d = new THREE.Vector3(); this.R = 0; this.n = 0; this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.o = new THREE.Vector3();
  }
  // `far`: [points of the map, metres to each side], or nothing at all on the lower settings.
  set(far) {
    const l = this.light, on = !!far && this.sun.castShadow; l.castShadow = l.visible = on; this.at.x = 1e9; if (!on) { l.shadow.map?.dispose(); l.shadow.map = null; return; } const [n, R] = far, c = l.shadow.camera; if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); l.shadow.map?.dispose(); l.shadow.map = null; } c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix(); this.R = R;
  }
  // What stands still: houses, walls and fences, posts and trees. Cars, people and everything else that moves would leave its shadow lying in the road.
  still(world) {
    const out = [], take = (m) => { if (m.isMesh && m.castShadow && m.visible && !m.isInstancedMesh && !m.userData.live && (m.isBundle || !m.matrixAutoUpdate)) out.push(m); }; for (const a of this.scene.children) { if (a.isMesh) take(a); else if (a.isGroup && a.visible && !a.userData.live && a.children.length > 8) for (const b of a.children) { if (b.isMesh) take(b); } }
    for (const m of world?.veg?.cover() || []) if (m.visible && m.castShadow) out.push(m); for (const q of world?.props?.list || []) if (q.m.visible && q.m.castShadow && q.r > 1.7) out.push(q.m); return out;
  }
  // three.js draws its shadow maps in the middle of a picture; ours is done right behind them.
  hook(r) {
    if (this.r === r) return; this.r = r; const M = r.shadowMap, f = M.render; M.render = (lights, scene, cam) => { f.call(M, lights, scene, cam); if (!this.list || scene !== this.scene || !M.enabled || !M.autoUpdate) return; const l = this.light; this.box.children = this.list; this.list = null; l.shadow.needsUpdate = true; f.call(M, [l], this.box, cam); l.shadow.needsUpdate = false; this.box.children = []; };
  }
  // `dir` points to the sun. Draws only when the player has come a good way since the last time, or the sun has.
  look(r, world, p, fwd, dir) {
    const l = this.light; if (!l.castShadow) return; const dx = p.x - this.at.x, dz = p.z - this.at.z, kids = this.scene.children.length, go = dx * dx + dz * dz > (this.R * 0.2) ** 2 || this.d.dot(dir) < 0.99997 || Math.abs(kids - this.n) > 5; if (!go) return; this.at.copy(p); this.d.copy(dir); this.n = kids;
    const R = this.R, px = (2 * R) / l.shadow.mapSize.x, t = l.target.position.set(p.x + fwd.x * R * 0.3, p.y, p.z + fwd.z * R * 0.3); l.position.copy(t).addScaledVector(dir, 700); const m = this.m.lookAt(l.position, t, l.up), v = this.v.copy(t).applyMatrix4(m.clone().invert()), o = this.o.set(Math.round(v.x / px) * px - v.x, Math.round(v.y / px) * px - v.y, 0).applyMatrix4(m); t.add(o); l.position.add(o); l.updateMatrixWorld(); l.target.updateMatrixWorld();
    this.hook(r); this.list = this.still(world);
  }
}
