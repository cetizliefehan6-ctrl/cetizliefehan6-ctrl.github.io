// Rendering pipeline: HDR scene, ambient occlusion, wet-road reflections, bloom, tone mapping and colour grade.
// Nothing here blurs the picture: there is no motion blur, and depth of field exists only in photo mode.
// When the scene is drawn with fewer pixels than the screen has, the last pass enlarges it with a cubic filter.
// The adaptive scale only draws into a smaller corner of the same targets: changing it allocates nothing, so it can follow the load without a hitch.
import * as THREE from 'three';
import { G, TX } from './materials.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const RECON = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uPI, uVI, uP, uV; uniform vec2 uPx, uK, uE;
#define AT(t, u) texture2D(t, min(u, uE) * uK)
vec3 viewPos(vec2 uv) { float z = AT(tDepth, uv).r; vec4 p = uPI * vec4(vec3(uv, z) * 2. - 1., 1.); return p.xyz / p.w; }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
export class Pipeline {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.scale = 1; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const hf = { type: THREE.HalfFloatType, generateMipmaps: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { ...hf, samples: q.msaa }); if (q.ao || q.ssr || q.dof) { this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); }
    this.bl = []; /* light needs no alpha: half the memory and half the traffic of the other format */ const gf = renderer.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, generateMipmaps: false, depthBuffer: false } : { ...hf, depthBuffer: false }; for (let i = 0; i < 5; i++) this.bl.push(new THREE.WebGLRenderTarget(4, 4, gf)); this.up = []; for (let i = 0; i < 4; i++) this.up.push(new THREE.WebGLRenderTarget(4, 4, gf)); if (q.ao) { this.ao = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false }); }
    const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), mk = (u, f, d = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, defines: d });
    this.rec = U({ tDepth: this.main.depthTexture || null, uPI: new THREE.Matrix4(), uVI: new THREE.Matrix4(), uP: new THREE.Matrix4(), uV: new THREE.Matrix4(), uPx: new THREE.Vector2(), uK: new THREE.Vector2(1, 1), uE: new THREE.Vector2(1, 1) });
    this.mDown = mk(U({ t: null, uT: new THREE.Vector2(), uFirst: 0, uK: new THREE.Vector2(1, 1), uE: new THREE.Vector2(1, 1) }), 'uniform sampler2D t; uniform vec2 uT, uK, uE; uniform float uFirst; varying vec2 vUv; vec3 s(vec2 o){ vec3 c = texture2D(t, min(vUv + o * uT, uE) * uK).rgb; if (uFirst > .5) { if (any(isnan(c))) c = vec3(0.); c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.7, l) / (1. + l * .06); } return c; } float w(vec3 c){ return uFirst > .5 ? 1. / (1. + max(c.r, max(c.g, c.b))) : 1.; } void main(){ vec3 a = s(vec2(0.)), b = s(vec2(-1.)), d = s(vec2(1.)), e = s(vec2(1., -1.)), f = s(vec2(-1., 1.)); float wa = w(a) * 4., wb = w(b), wd = w(d), we = w(e), wf = w(f); /* single bright pixels count for less, so nothing glitters */ gl_FragColor = vec4((a * wa + b * wb + d * wd + e * we + f * wf) / (wa + wb + wd + we + wf), 1.); }');
    this.mUp = mk(U({ t: null, b: null, uT: new THREE.Vector2(), uQ: 0.7, uK: new THREE.Vector2(1, 1), uE: new THREE.Vector2(1, 1), uKB: new THREE.Vector2(1, 1) }), 'uniform sampler2D t, b; uniform vec2 uT, uK, uE, uKB; uniform float uQ; varying vec2 vUv; vec3 s(float x, float y) { return texture2D(t, min(vUv + vec2(x, y) * uT, uE) * uK).rgb; } void main(){ vec3 c = s(-2., 0.) + s(2., 0.) + s(0., 2.) + s(0., -2.); c += 2. * (s(1., 1.) + s(-1., -1.) + s(1., -1.) + s(-1., 1.)); gl_FragColor = vec4(c / 12. * uQ + texture2D(b, vUv * uKB).rgb, 1.); }');
    if (q.ao) this.mAO = mk(this.rec, RECON + /* glsl */`varying vec2 vUv;
      void main() {
        vec3 p = viewPos(vUv); if (-p.z > 140.) { gl_FragColor = vec4(1.); return; }
        vec3 n = normalize(cross(dFdx(p), dFdy(p))); float R = .75 + min(-p.z * .03, 1.6), a0 = mod(mod(gl_FragCoord.x - .5, 4.) * 5. + mod(gl_FragCoord.y - .5, 4.) * 7. + floor(mod(gl_FragCoord.y - .5, 4.) * .5) * 3., 16.) * .3927, occ = 0.; /* sixteen turns in every 4 x 4 block, which the reading side averages exactly */ float sr = R * uP[1][1] / -p.z * .5; sr = min(sr, .16);
        for (int i = 0; i < 10; i++) { float t = (float(i) + .5) / 10.; float a = a0 + float(i) * 2.4; vec2 o = vec2(cos(a), sin(a)) * t * sr; o.x *= uPx.x / uPx.y; vec3 v = viewPos(vUv + o) - p; float l = length(v); occ += max(dot(v, n) - .02 * -p.z * .1 - .02, 0.) / (l + .001) * smoothstep(R * 1.8, R * .3, l); }
        gl_FragColor = vec4(mix(clamp(1. - occ * .21, 0., 1.), 1., smoothstep(70., 140., -p.z)));
      }`);
    this.fin = { ...this.rec, ...U({ tC: null, tB: null, tA: null, uKA: new THREE.Vector2(1, 1), uKB: new THREE.Vector2(1, 1), uExp: 1, uBloom: 0.075, uSat: 1.1, uFade: 0, uDrops: 0, uTint: new THREE.Vector3(1, 1, 1), uDmg: 0, uCinema: 0, uFocus: 6, uAp: 0, uCon: 0.3, uVig: 0.34 }), uTime: G.uTime, uWet: G.uWet, uNoise: G.uNoise, uFogCol: G.uFogCol, uNight: G.uNight };
    this.mFin = mk(this.fin, RECON + /* glsl */`
      uniform sampler2D tC, tB, tA, uNoise; uniform vec2 uKA, uKB; uniform float uExp, uBloom, uSat, uTime, uFade, uWet, uDrops, uDmg, uCinema, uNight, uFocus, uAp, uCon, uVig; uniform vec3 uTint, uFogCol; varying vec2 vUv;
      vec3 aces(vec3 v) { v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / b), 0., 1.); }
      #ifdef SSR
      // Marches the mirrored view ray over the depth buffer. The scene's alpha channel says how wet each road pixel is.
      vec3 reflectRoad(vec3 c, vec2 uv, float wet) {
        vec3 p = viewPos(uv); vec3 w = (uVI * vec4(p, 1.)).xyz; vec3 cam = uVI[3].xyz; vec3 V = normalize(w - cam);
        vec3 nn = texture2D(uNoise, w.xz * .37).rgb - .5; vec3 N = normalize(vec3(nn.r * .045, 1., nn.g * .045)); vec3 Rw = reflect(V, N); if (Rw.y < .004) return c; vec3 R = mat3(uV) * Rw;
        float st = .35 + -p.z * .03, j = ign(gl_FragCoord.xy + fract(uTime) * 7.), t = st * (.4 + j); vec3 hit = vec3(0.); float ok = 0.; vec2 h = uv;
        for (int i = 0; i < MARCH; i++) { vec3 q = p + R * t; vec4 s = uP * vec4(q, 1.); if (s.w < .05) break; h = s.xy / s.w * .5 + .5; if (h.x < 0. || h.x > 1. || h.y > 1. || h.y < 0.) break; float d = viewPos(h).z - q.z; if (d > .05 && d < 1.5 + t * .42) { ok = 1.; break; } t += st; st *= MARCH > 20 ? 1.17 : 1.34; }
        float F = .03 + .97 * pow(1. - clamp(dot(-V, N), 0., 1.), 4.6); float edge = smoothstep(0., .12, h.x) * smoothstep(1., .88, h.x) * smoothstep(1., .82, h.y); vec2 bl = uPx * (2. + t * .10) * (1.6 - wet);
        if (ok > .5) { hit = min((AT(tC, h).rgb * 2. + AT(tC, h + vec2(0., 3.) * bl).rgb + AT(tC, h - vec2(0., 3.) * bl).rgb + AT(tC, h + bl).rgb + AT(tC, h - bl).rgb) / 6., vec3(2.6)); hit /= 1. + max(hit.r, max(hit.g, hit.b)) * .5; /* a lamp in the wet is a sheen, not a spark */ return mix(c, hit, clamp(F * 1.35 + .05, 0., .9) * wet * edge * smoothstep(120., 40., -p.z)); }
        return c;
      }
      #endif
      #ifdef DOF
      float coc(vec2 u) { float z = max(.05, -viewPos(u).z); return clamp(abs(1. / z - 1. / uFocus) * uAp * .42 - .02, 0., 1.); }
      // A golden-angle disc. Sharp neighbours in front of a blurred pixel are left out, so edges in focus stay clean.
      vec3 lens(vec2 u, vec3 c0) { float r0 = coc(u), z0 = -viewPos(u).z; vec3 s = c0; float w = 1.; float R = .02, a0 = ign(gl_FragCoord.xy) * 6.283; for (int i = 1; i <= 56; i++) { float t = sqrt(float(i) / 56.), a = a0 + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * t * R; o.x *= uPx.x / uPx.y; vec2 v = u + o; float rs = coc(v), zs = -viewPos(v).z; float rad = zs > z0 - .3 ? min(r0, max(rs, r0 * .35)) : rs; float k = smoothstep(t - .12, t + .04, rad); vec3 q = min(AT(tC, v).rgb, vec3(30.)); k *= 1. + min(max(q.r, max(q.g, q.b)), 6.) * .25; s += q * k; w += k; } return s / w; }
      #endif
      void main() {
        vec2 uv = vUv, q = uv - .5;
        // Water on the windscreen. The glass wrote its height into the spare channel; every slope bends the view like a small lens, upside down, so that lamps and tail lights twinkle in the drops.
        float rim = 0., lit = 0.; if (uDrops > .5) { float h0 = AT(tC, uv).a; if (h0 > 7.5) { vec2 e = uPx; float hl = max(AT(tC, uv - vec2(e.x, 0.)).a - 8., 0.), hr = max(AT(tC, uv + vec2(e.x, 0.)).a - 8., 0.), hd = max(AT(tC, uv - vec2(0., e.y)).a - 8., 0.), hu = max(AT(tC, uv + vec2(0., e.y)).a - 8., 0.); vec2 s = -vec2(hr - hl, hu - hd) * .5, n = s / sqrt(1. + dot(s, s)), k = n * (.08 + .2 * length(n)) * vec2(uPx.x / uPx.y, 1.);
          #ifdef SSR
            k *= clamp(-viewPos(uv).z * .55 - .6, .06, 1.); // what lies right behind the glass, like the wiper itself, is hardly bent
          #endif
          // The bent view may only come from outside: where it would fall on the roof lining or the dashboard it bends less.
          for (int i = 0; i < 3; i++) { vec2 t = clamp(uv - k, vec2(.001), vec2(.999)); if (AT(tC, t).a > 1.5) { uv = t; break; } k *= .42; } float l = length(n); rim = smoothstep(.6, 1., l); rim = max(rim, smoothstep(.25, .9, n.y) * .6); lit = smoothstep(.78, .98, n.y * .85 - n.x * .4) * .6 + smoothstep(.3, .95, -n.y) * .75; } }
        vec4 src = AT(tC, uv); vec3 c = src.rgb; if (any(isnan(c))) c = vec3(0.); c = min(c, vec3(200.));
        // One lone pixel far brighter than everything round it is a sparkle, not a light. It is brought down to its neighbours.
        { float hi = max(c.r, max(c.g, c.b)); if (hi > .5) { vec3 n1 = AT(tC, uv + vec2(uPx.x, 0.)).rgb, n2 = AT(tC, uv - vec2(uPx.x, 0.)).rgb, n3 = AT(tC, uv + vec2(0., uPx.y)).rgb, n4 = AT(tC, uv - vec2(0., uPx.y)).rgb; vec3 m = max(max(n1, n2), max(n3, n4)); float nb = max(m.r, max(m.g, m.b)); if (hi > nb * 2. + .3) c *= (nb * 2. + .3) / hi; } }
        #ifdef SSR
          float wet = src.a > 7.5 ? 0. : src.a > 1.5 ? clamp(5. - src.a, 0., 1.) : 1. - src.a; if (wet > .02 && uWet > .02) c = reflectRoad(c, uv, wet);
        #endif
        c = c * (1. - rim * .5) + lit * (uFogCol * .55 + .01);
        #ifdef AO
          // One block of the half-size shading. Parts at another depth count for little, so no dark rim runs round the car.
          { vec2 S = uPx * 2., m = floor(uv / S + .5) * S; float z0 = -viewPos(uv).z, ao = 0., ws = 0.; for (int i = 0; i < 4; i++) { vec2 u = m + vec2(i == 0 || i == 3 ? -S.x : S.x, i < 2 ? -S.y : S.y); float k = 1. / (.02 + abs(-viewPos(u).z - z0) / z0); ao += texture2D(tA, u * uKA).r * k; ws += k; } c *= mix(1., ao / ws, .88); }
        #endif
        #ifdef DOF
          if (uAp > .001) { vec3 bl = lens(uv, c); c = mix(c, bl, smoothstep(0., .09, max(coc(uv), coc(uv + uPx * 5.) * .4))); }
        #endif
        c += texture2D(tB, uv * uKB).rgb * uBloom;
        c *= uExp * uTint; c = aces(c * 1.12);
        // Grade: cool shadows, warm highlights, a gentle S-curve.
        float l = dot(c, vec3(.2126, .7152, .0722)); { float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); c = mix(vec3(l), c, uSat * (1. + .3 * (1. - (mx - mn) / max(mx, .02)) * smoothstep(.0, .12, mx - mn))); } /* pale colours gain more than strong ones, greys stay grey */ c += (vec3(-.005, .0005, .007) * (1. - smoothstep(0., .4, l)) + vec3(.016, .005, -.014) * smoothstep(.45, 1., l)); c = mix(c, c * c * (3. - 2. * c), uCon);
        c *= 1. - dot(q, q) * uVig; c.r += uDmg * dot(q, q) * .9;
        c = pow(max(c, 0.), vec3(1. / 2.2)); c += (ign(gl_FragCoord.xy) - .5) / 255.; /* just enough to hide colour steps in the sky */
        c *= 1. - uFade; if (uCinema > 0.) c *= step(abs(q.y), .5 - .09 * uCinema); gl_FragColor = vec4(c, 1.);
      }`, { ...(q.ssr ? { SSR: 1, MARCH: Math.round(+q.ssr === 1 ? 26 : q.ssr) } : {}), ...(q.ao ? { AO: 1 } : {}), ...(q.dof ? { DOF: 1 } : {}) });
    this.ldr = null; this.OW = this.OH = 0;
    // Catmull-Rom with its overshoot cut off, so edges come out clean and without halos.
    this.mUps = mk(U({ t: null, uS: new THREE.Vector2(), uT: new THREE.Vector2() }), `uniform sampler2D t; uniform vec2 uS, uT; varying vec2 vUv;
      void main() {
        vec2 p = vUv * uS, c = floor(p - .5) + .5, f = p - c, f2 = f * f, f3 = f2 * f, w0 = -.5 * f3 + f2 - .5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1., w2 = -1.5 * f3 + 2. * f2 + .5 * f, w3 = .5 * f3 - .5 * f2, w12 = w1 + w2;
        vec2 a = max(c - 1., .5) / uT, b = min(c + w2 / w12, uS - .5) / uT, d = min(c + 2., uS - .5) / uT;
        vec3 s = texture2D(t, b).rgb * w12.x * w12.y + texture2D(t, vec2(b.x, a.y)).rgb * w12.x * w0.y + texture2D(t, vec2(a.x, b.y)).rgb * w0.x * w12.y + texture2D(t, vec2(d.x, b.y)).rgb * w3.x * w12.y + texture2D(t, vec2(b.x, d.y)).rgb * w12.x * w3.y; s /= w12.x * w12.y + w12.x * w0.y + w0.x * w12.y + w3.x * w12.y + w12.x * w3.y;
        ivec2 i = ivec2(c), m = ivec2(uS) - 1; vec3 n0 = texelFetch(t, clamp(i, ivec2(0), m), 0).rgb, n1 = texelFetch(t, clamp(i + ivec2(1, 0), ivec2(0), m), 0).rgb, n2 = texelFetch(t, clamp(i + ivec2(0, 1), ivec2(0), m), 0).rgb, n3 = texelFetch(t, clamp(i + 1, ivec2(0), m), 0).rgb;
        gl_FragColor = vec4(clamp(s, min(min(n0, n1), min(n2, n3)), max(max(n0, n1), max(n2, n3))), 1.);
      }`);
  }
  // `pr` picture pixels per layout pixel are drawn; the screen gets `out` of them. Both round the same way, or the whole picture would be resampled by a hair.
  setSize(w, h, pr, out = pr) {
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); this.OW = Math.round(w * out); this.OH = Math.round(h * out);
    if (W !== this.fw || H !== this.fh) { this.fw = W; this.fh = H; this.main.setSize(W, H); if (this.ao) this.ao.setSize(Math.max(1, W >> 1), Math.max(1, H >> 1)); let a = W >> 1, b = H >> 1; this.bl.forEach((t, i) => { t.setSize(Math.max(2, a), Math.max(2, b)); if (i < 4) this.up[i].setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }); this.ldr?.dispose(); this.ldr = null; } this.fit();
  }
  // Marks the corner of every target that is in use at the present scale.
  fit() {
    const k = this.scale, W = (this.W = Math.max(2, Math.round(this.fw * k))), H = (this.H = Math.max(2, Math.round(this.fh * k))); this.up2 = W !== this.OW || H !== this.OH; if (!this.up2) { this.ldr?.dispose(); this.ldr = null; } else if (!this.ldr) this.ldr = new THREE.WebGLRenderTarget(this.fw, this.fh, { depthBuffer: false, generateMipmaps: false });
    const set = (t, w, h) => { t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = k < 1; t.kx = w / t.width; t.ky = h / t.height; t.aw = w; t.ah = h; }; set(this.main, W, H); if (this.ldr) set(this.ldr, W, H); if (this.ao) set(this.ao, Math.min(this.ao.width, Math.max(1, W >> 1)), Math.min(this.ao.height, Math.max(1, H >> 1))); let a = W >> 1, b = H >> 1; this.bl.forEach((t, i) => { const w = Math.min(t.width, Math.max(2, a)), h = Math.min(t.height, Math.max(2, b)); set(t, w, h); if (i < 4) set(this.up[i], w, h); a >>= 1; b >>= 1; });
    const E = (u, t) => { u.uK.value.set(t.kx, t.ky); u.uE.value.set(1 - 0.5 / t.aw, 1 - 0.5 / t.ah); }; if (k === 1) { this.rec.uK.value.set(1, 1); this.rec.uE.value.set(1, 1); } else E(this.rec, this.main); this.rec.uPx.value.set(1 / W, 1 / H); this.edge = E; this.fin.uKB.value.set(this.up[0].kx, this.up[0].ky); if (this.ao) this.fin.uKA.value.set(this.ao.kx, this.ao.ky); this.mUps.uniforms.uS.value.set(W, H); this.mUps.uniforms.uT.value.set(this.fw, this.fh);
  }
  // Asks for the shaders of all passes without drawing. The targets of the pipeline in use (`like`) stand in for its own, which need not exist yet.
  compile(like) {
    const r = this.r, old = r.getRenderTarget(), one = (m, t) => { if (!m) return; this.quad.material = m; r.setRenderTarget(t); r.compile(this.sc, this.cam); }; one(this.mDown, like.bl[0]); one(this.mUp, like.bl[0]); one(this.mAO, like.ao || like.bl[0]); one(this.mFin, null); one(this.mFin, like.ldr || like.bl[0]); one(this.mUps, null); r.setRenderTarget(old);
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.patient = true; try { r.render(scene, cam); } finally { r.patient = false; }
    this.rec.uPI.value.copy(cam.projectionMatrixInverse); this.rec.uVI.value.copy(cam.matrixWorld); this.rec.uP.value.copy(cam.projectionMatrix); this.rec.uV.value.copy(cam.matrixWorldInverse);
    if (this.ao) { this.pass(this.mAO, this.ao); this.fin.tA.value = this.ao.texture; } const D = this.mDown.uniforms, U = this.mUp.uniforms;
    let src = this.main; this.bl.forEach((t, i) => { D.t.value = src.texture; D.uFirst.value = i ? 0 : 1; D.uT.value.set(1 / src.aw, 1 / src.ah); this.edge(D, src); this.pass(this.mDown, t); src = t; });
    for (let i = 3; i >= 0; i--) { U.t.value = src.texture; U.b.value = this.bl[i].texture; U.uKB.value.set(this.bl[i].kx, this.bl[i].ky); U.uT.value.set(0.5 / src.aw, 0.5 / src.ah); this.edge(U, src); U.uQ.value = 0.85; this.pass(this.mUp, this.up[i]); src = this.up[i]; }
    this.fin.tC.value = this.main.texture; this.fin.tB.value = src.texture; if (!this.up2) { this.pass(this.mFin, null); return; } this.pass(this.mFin, this.ldr); this.mUps.uniforms.t.value = this.ldr.texture; this.pass(this.mUps, null);
  }
  dispose() { this.quad.geometry.dispose(); for (const t of [this.main, this.ldr, this.ao, ...this.bl, ...this.up]) if (t) { t.depthTexture?.dispose(); t.dispose(); } for (const m of [this.mDown, this.mUp, this.mAO, this.mFin, this.mUps]) m?.dispose(); }
}
void TX;
