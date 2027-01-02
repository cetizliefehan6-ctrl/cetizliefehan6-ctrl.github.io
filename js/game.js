// Game loop and glue: owns every system, the current screen state, and the rules that connect them.
import { gez } from './tr/ziyaret.js';
import { Ahead } from './onden.js';
import { follow } from './direksiyon.js';
import { FirstSteps } from './firststeps.js';
import { Gallery } from './gallery.js';
import { repaintTrees } from './vegetation.js';
import { Sight, Reach, splitWide } from './cull.js';
import { bundle, useBundles, checkBundles } from './bundle.js';
import { Mobile } from './mobile.js';
import * as THREE from 'three';
import RAPIER from 'rapier';
import { Stager, twins } from './warm.js';
import { resolve } from './gfx.js';
import { Perf } from './perf.js';
import { DriveMode } from './drivemode.js';
import { Assist } from './asistan.js';
import { useNoise } from './yuzey.js';
import { lampsOf } from './lambalar.js';
import { Showcase } from './showcase.js';
import { Economy } from './economy.js';
import { RealMarket } from './realmarket.js';
import { Intro } from './intro.js';
import { WIPE } from './windscreen.js';
import { SHOPS } from './districts.js';
import { Fronts } from './autopark.js';
import { Indoors } from './interiors.js';
import { local } from './cloud.js';
import { QUALITY, SPOT, VEHICLES, L, lang, BOUND, VEHICLE_ORDER } from './config.js';
import { M, G, GlowSet, initMaterials } from './materials.js';
import { freeCanvases, later, repaint, setAnisotropy, setDetail, useCard, workOn } from './textures.js';
import { World } from './world.js';
import { Weather } from './weather.js';
import { Pipeline } from './postfx.js';
import { PlayerCar, Particles, SkidMarks } from './vehicle.js';
import { MotoPhysics } from './motoPhysics.js';
import { VehiclePhysics } from './vehiclePhysics.js';
import { Traffic } from './traffic.js';
import { CameraRig } from './camera.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { Missions } from './missions.js';
import { Navigation } from './navigation.js';
import { Garage } from './garage.js';
import { SaveSystem } from './saveSystem.js';
import { UI } from './ui.js';
import { Flames } from './flames.js';
import { clamp, clamp01, damp, fmtMoney, smoothstep } from './util.js';
import { RIM_SRC, carValue, defaultCar } from './customization.js';
import { SHAPE } from './carData.js';
import { fetchCar, card as carCard, carSamples, trim } from './carAssets.js';
import { loadLate, loadTraffic, standIn } from './trafficModels.js';
import { Maintenance } from './maintenance.js';
import { Walker } from './walker.js';
import { Pedestrians } from './pedestrians.js';
import { CAR_LEVEL, Career } from './career.js';
import { Bank } from './bank.js';
import { Admin } from './admin.js';
import { Business } from './business.js';
import { Insurance } from './insurance.js';
import { Auction } from './auction.js';
import { Belediye } from './belediye.js';
import { Cones } from './cones.js';
import { Team } from './team.js';
import { Police } from './police.js';
import { Club } from './club.js';
import { Marine } from './boats.js';
import { CityEvents } from './events.js';
import { Roadside } from './roadside.js';
import { Sites } from './sites.js';
import { Trip } from './trip.js';
import { PhotoMode } from './photo.js';
import { Closet } from './closet.js';
import { STYLE } from './styleui.js';
import { HOMES } from './properties.js';
import { cityDist, shoreDist } from './terrain.js';
import { AWAY, MAP, away, useMap } from './tr/active.js';
import { loadMap } from './tr/maps.js';
import { Travel } from './tr/travel.js';
import { MatchNights } from './tr/stadium.js';
import { Beams } from './beams.js';
import { dryness } from './tr/far.js';
import { Live } from './live/live.js';
import { Roads } from './yol/yol.js';

const STEP = 1 / 120;
class Drift { // scores slides: longer, faster and wider angles are worth more, and contact loses the chain
  constructor(g) { this.g = g; this.reset(); } reset() { this.cur = 0; this.banked = 0; this.gap = 0; this.t = 0; this.mult = 1; }
  update(dt, ph) { const b = Math.abs(ph.beta) * 57.3, on = b > 11 && ph.speed > 7.5 && !ph.air && ph.fwdV > 0; if (on) { this.t += dt; this.gap = 0; this.mult = 1 + Math.min(3, Math.floor(this.t / 2.5)) * 0.5; this.cur += dt * ph.speed * Math.min(b, 55) * 0.62 * this.mult; } else if (this.cur > 0) { this.gap += dt; if (this.gap > 1.1) this.bank(); } }
  bank() { const c = this.cur; if (c > 0) { this.banked += c; const d = this.g.save.data.stats; d.drift = Math.max(d.drift, c); d.slide = (d.slide || 0) + c; if (!this.g.missions.active && c > 400) { const m = Math.round(Math.min(400, c / 22) * (this.g.club?.is('side') ? 1.25 : 1)); this.g.earn(m); this.g.ui.pop(`${L('Drift', 'Drift')} ${Math.round(c).toLocaleString('en-US')}`, `+${fmtMoney(m)}`); } } this.cur = 0; this.t = 0; this.gap = 0; this.mult = 1; }
  lose() { if (this.cur > 300) this.g.ui.pop(L('Drift lost', 'Drift bozuldu'), ''); this.cur = 0; this.t = 0; this.gap = 0; this.mult = 1; }
}

const HEAVY = new Set(['c7', 'e46', 'f500', 'g63', 'giulia', 'gls', 'golf', 'golfb', 'hako', 'ken', 'm5', 'mini', 'p504', 's', 'tr6']), SLIM = new Set(['m3', 'e60', 'lada', 'sl3', 'baleno', 'cloud', 's800', 'pgt', 'beetle', 'cayenne', 'cls', 'm340', 'nsx', 'r34', 'f850', 'mx5', 'p959', 'bravo', 'cafe', 'cb11', 'cub', 'ds200', 'dt125', 'duke', 'fat', 'glide', 'herald', 'hyper', 'izh', 'kx300', 'mt07', 'nc7', 'r3', 'rod', 'v4', 'vino', 'ybr']);
export class Game {
  constructor(canvas) { this.canvas = canvas; this.state = 'loading'; this.time = 0; this.focus = new THREE.Vector3(); this.viewDir = new THREE.Vector3(0, 0, -1); this.acc = 0; this.frame = 0; this.pins = 0; this.ft = 1 / 60; this.VehiclePhysics = VehiclePhysics; this.MotoPhysics = MotoPhysics; this.saveT = 20; this.nearT = 0; this.city = 0; this.sea = 0; this.nature = 0; }
  get settings() { return this.save?.data?.settings; }

  async init(progress) {
    if (!this.save) { this.save = new SaveSystem(); await this.save.load(); } const st = this.settings; lang.cur = st.lang; { /* the own car comes while the town is still being built */ const c = this.save.data.cars[this.save.data.cur]; if (c) { fetchCar(c.id).p.catch(() => {}); fetchCar(c.id + '-wheel').p.catch(() => {}); } } await RAPIER.init(); progress(0.03, 'land');
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false })); r.autoClear = false; r.info.autoReset = false; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(1); useCard(r); useBundles(r); this.stage = new Stager(r); carCard.warm = (o) => (this.last && this.pipe ? this.stage.add(this.stage.jobs(o, this.camera, this.scene, this.pipe.main, { shapes: false })) : null); carCard.stage = (l) => { const p = this.stage.add(l, true); return this.last ? p : this.drain(); }; this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost(); }); this.canvas.addEventListener('webglcontextrestored', () => setTimeout(() => this.recover(), 60));
    this.quality = this.wanted(); this.q = this.resolved(this.quality); void st; setAnisotropy(this.q.anis); setDetail(this.q.tk); r.shadowMap.enabled = this.q.shadow > 0; try { await Promise.race([document.fonts.load('700 40px "Barlow Condensed"'), new Promise((f) => setTimeout(f, 1500))]); } catch { /* fallback font is fine */ }
    initMaterials(); useNoise(G.uNoise.value); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(56, 1, 0.3, 6500); this.weather = new Weather(this.scene, r, this.q); this.base = new Set(this.scene.children); await this.buildMap((this.noLoop && new URLSearchParams(location.search).get('map')) || this.save.data.tr?.map, progress, true);
    splitWide(this.scene); if (this.packs) bundle(this.scene); this.spawnCar(); { const size = SHAPE[this.rec.id].bytes; /* a short wait for the own car; on a slow line the game starts with its plain shape */ this.carBytes = (n) => progress(0.91 + 0.04 * Math.min(1, n / size), 'cars'); await Promise.race([this.player.model.loaded, new Promise((f) => setTimeout(f, 6000))]); this.carBytes = null; } this.resize(); addEventListener('resize', () => this.resize()); addEventListener('pagehide', () => { this.persist(); this.bye(); }); for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => this.audio.unlock(), { passive: true }); this.toMenu(true); for (let i = 0; i < 90; i++) this.traffic.spawn(true); await this.warm((p) => progress(0.95 + 0.05 * p, 'cars')); this.last = performance.now(); this.ready = true; progress(1, 'cars'); (this.ahead = new Ahead(this)).start();
    if (this.save.status === 'corrupt') this.ui.toast(L('Save data was damaged', 'Kayıt verisi bozulmuş'), L('A new game was prepared for you', 'Senin için yeni bir oyun hazırlandı')); if (this.save.status === 'recovered') this.ui.toast(L('Save restored', 'Kayıt kurtarıldı'), L('One copy was damaged, so the backup was used', 'Bir kopya bozuktu, yedek kullanıldı')); if (!this.noLoop) this.run();
  }
  // One map and everything that lives on it. `first` also makes what stays for the whole session: sound, screens, the books, the garage.
  async buildMap(id, progress, first = false) {
    useMap(await loadMap(id)); G.uDry.value = dryness(MAP.cur); this.world = new World(this.scene, this.q, this.renderer); this.world.sky = this.weather; await this.world.build((p, k) => progress(0.03 + p * 0.85, k));
    if (first) { this.admin = new Admin(this); this.audio = new GameAudio(); }
    this.carGlow = new GlowSet(420, this.scene, 0.42);
    this.fx = new Particles(this.scene); this.flames = new Flames(this.scene);
    this.skids = new SkidMarks(this.scene);
    if (first) { this.mobile = new Mobile(this); this.ui = new UI(this); this.input = new Input(this); }
    this.nav = new Navigation(this.world); this.nav.lead = (x, l) => this.tr.lead(x, l);
    if (first) { await loadTraffic(); setTimeout(loadLate, 5000); }
    progress(0.9, 'cars');
    this.traffic = new Traffic(this);
    if (first) { this.rig = new CameraRig(this); this.career = new Career(this); this.steps = new FirstSteps(this); this.biz = new Business(this); this.eco = new Economy(this); this.gallery = new Gallery(this); this.real = new RealMarket(this); this.intro = new Intro(this); this.ins = new Insurance(this); this.auction = new Auction(this); }
    this.newMissions();
    this.drift = new Drift(this);
    progress(0.91, 'cars');
    await new Promise((f) => setTimeout(f, 0));
    if (first) { this.pipe = new Pipeline(this.renderer, this.q); this.perf = new Perf(this); this.mode = new DriveMode(this); this.garage = new Garage(this); this.maint = new Maintenance(this); }
    if (first) { this.tr = new Travel(this); this.matches = new MatchNights(this); this.beams = new Beams(this); }
    this.trip = new Trip(this);
    this.walker = new Walker(this);
    this.sight = new Sight(this); this.reach = new Reach();
    this.peds = new Pedestrians(this);
    this.sites = new Sites(this);
    this.fronts = new Fronts(this);
    this.show = new Showcase(this); this.live ||= new Live(this);
    this.indoor = new Indoors(this);
    if (first) { this.photo = new PhotoMode(this); }
    this.cones = new Cones(this); this.yol = new Roads(this); this.belediye = new Belediye(this); this.assist = new Assist(this);
    if (first) { this.team = new Team(this); }
    this.police = new Police(this);
    this.help = new Roadside(this);
    if (first) { this.club = new Club(this); }
    this.events = new CityEvents(this);
    this.marine = new Marine(this);
    if (first) { this.closet = new Closet(this); this.bank = new Bank(this); this.weather.onSeason = (s) => { this.save.data.season = s; this.ui.toast(this.career.season(), { spring: L('The snow is gone and the trees are green again', 'Kar kalktı, ağaçlar yeniden yeşerdi'), summer: L('Long warm days', 'Uzun, sıcak günler'), autumn: L('Leaves are turning', 'Yapraklar sararıyor'), winter: L('Snow on the roads. Winter tyres help', 'Yollarda kar var. Kış lastiği işe yarar') }[s]); this.ui.notify(this.career.season(), L('A new season has begun', 'Yeni mevsim başladı'), 'sky'); }; }
    this.applySettings(true);
    if (first) { this.weather.onThunder = (d, k) => this.audio.thunder(d, k); }
    this.traffic.onHorn = (c) => { const dx = c.x - this.focus.x, dz = c.z - this.focus.z; this.audio.carHorn(0, Math.hypot(dx, dz)); };
  }
  // The marks of the missions belong to the present map only.
  newMissions() { const S = this.scene, n = S.children.length; this.missions = new Missions(this); for (const o of S.children.slice(n)) o.userData.mission = true; }
  // Phones, and the lower settings anywhere: pieces with the same surface are drawn with one order.
  get packs() { return this.coarse || !!this.q?.reach; }
  get coarse() { return matchMedia('(pointer: coarse)').matches; }
  detect() { const m = this.coarse, c = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8; let gpu = ''; try { const g = this.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); gpu = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch { /* not exposed */ } if (/swiftshader|llvmpipe|software/i.test(gpu)) { this.soft = true; return 'low'; } if (m) return /apple|adreno \(tm\) (6[4-9]|[78])|mali-g(7[7-9]|[6-9]1[05]|[6-9]2[05])|immortalis|xclipse/i.test(gpu) || (c >= 8 && mem >= 6) ? 'medium' : 'low'; if (/rtx|radeon rx [67-9]|apple m[1-9]/i.test(gpu)) return 'high'; return /intel/i.test(gpu) && !/arc/i.test(gpu) ? 'medium' : 'high'; }
  // Graphics settings belong to the kind of device: what a desktop computer can draw would stop a tablet.
  get gp() { return this.settings.gp[this.coarse ? 't' : 'd']; }
  wanted() { const w = this.gp.q ?? this.settings.quality; if (w !== 'auto') return w; if (!this.autoQ) { const d = this.detect(), k = String(local.get('sd3d.auto') || '').split('>'); this.autoQ = k[0] === d && QUALITY[k[1]] ? k[1] : d; } return this.autoQ; }
  resolved(name) { const c = this.renderer.capabilities; return resolve(name, this.gp.o, { coarse: this.coarse, samples: c.maxSamples, size: c.maxTextureSize, anis: c.getMaxAnisotropy(), soft: this.soft && (this.gp.q ?? this.settings.quality) === 'auto' /* no graphics chip: the processor paints every pixel */ }); }
  // Applies the preset and the single settings at once. Only what really changed is touched.
  setQuality(name = this.wanted(), ready = false) {
    if (!QUALITY[name]) return; const o = { ...this.q }, n = this.resolved(name), r = this.renderer, ch = (...k) => k.some((x) => o[x] !== n[x]); this.quality = name; Object.assign(this.q, n);
    if (ch('anis')) setAnisotropy(n.anis); if (ch('tk')) { setDetail(n.tk); this.stage.add(repaint()); }
    if (ch('shR', 'shadow', 'far')) this.weather.shadowSize(n); if (ch('shadow')) { const s = this.weather.sun, on = n.shadow > 0; r.shadowMap.enabled = s.castShadow = this.garage.key.castShadow = on; if (this.closet?.key) this.closet.key.castShadow = on; if (on) { s.shadow.mapSize.set(n.shadow, n.shadow); s.shadow.map?.dispose(); s.shadow.map = null; } } if (ch('far', 'shadow')) this.weather.long.set(n.far);
    if (this.pipe && ch('msaa', 'ao', 'ssr')) { const k = this.pipe.scale; this.pipe.dispose(); this.pipe = new Pipeline(r, this.q); this.pipe.scale = k; } if (ch('view')) this.world.terrain.view = n.view; if (ch('trees', 'treeNear', 'grass', 'msaa')) this.world.veg.setQuality(this.q); if (ch('rain')) this.weather.rain.geometry.instanceCount = Math.min(n.rain, this.weather.rain.geometry.attributes.io.count);
    this.slow = 0; this.ad = null; this.resize(true); if (this.last && !ready && (!!o.shadow !== !!n.shadow || !!o.far !== !!n.far || !!o.msaa !== !!n.msaa)) this.prepare(); this.ui?.settingsChanged?.();
  }
  // New shaders are made ready before the next picture is drawn. The last picture stays on the screen meanwhile.
  async prepare() {
    if (this.hold) { this.hold = 2; return; } this.hold = 1; const S = this.stage, main = this.pipe.main, l = [...S.jobs(this.scene, this.camera, this.scene, main, { shapes: false })]; if (this.garage.scene) l.push(...S.jobs(this.garage.scene, this.garage.cam, this.garage.scene, main, { shapes: false })); if (this.noLoop) { this.hold = 0; return; }
    for (const f of l) if (typeof f === 'function') f(); this.pipe.compile(this.pipe); await this.linked(15000); const again = this.hold === 2; this.hold = 0; if (again) this.prepare();
  }
  // Waits until the graphics driver has built every shader that was asked for.
  async linked(max) { const t = performance.now(); while (performance.now() - t < max && this.renderer.info.programs.some((p) => !p.isReady())) await new Promise((f) => setTimeout(f, 16)); }
  async drain(on) { const S = this.stage, n = S.q.length || 1; while (S.q.length) { S.run(16, 4e7); on?.(1 - S.q.length / n); await new Promise((f) => setTimeout(f, 0)); } }
  // The whole world goes to the graphics card while the loading screen is still up. It used to arrive in the first picture and then piece by piece during the drive, and every piece stopped the game.
  async warm(on) {
    M.moreWalls(); M.stone(); /* the walls of other towns: painted now, not on the way there */ later.on = true; workOn(1e9);
    const S = this.stage, r = this.renderer, main = this.pipe.main, room = this.garage.scene, cars = carSamples(), far = standIn('m3', this.rec.look).group, g = new THREE.Group(); this.step(1 / 60); /* the light of the sky decides which shaders are needed */ g.add(cars, far); g.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    twins(this.scene); twins(room); S.add([...S.jobs(this.scene, this.camera, this.scene, main), ...S.jobs(g, this.camera, this.scene, main, { shapes: false })]); if (!this.soft) S.add([...S.jobs(room, this.garage.cam, room, main), ...S.jobs(g, this.garage.cam, room, main, { shapes: false }), ...S.jobs(this.player.model.group, this.garage.cam, room, main, { shapes: false })]); await this.drain((p) => on(p * 0.7)); this.pipe.compile(this.pipe); await this.linked(15000); on(0.85);
    // One picture of each place with a sample of everything in it: this builds the shaders for the shadows as well.
    if (!this.soft) { room.add(g); r.setRenderTarget(main); r.render(room, this.garage.cam); r.setRenderTarget(null); room.remove(g); } if (!this.player) return; this.scene.add(g); g.position.copy(this.player.pos); this.step(1 / 60); this.draw(); /* asks for the shaders of the shadows */ await this.linked(8000); if (this.player) this.draw(); this.scene.remove(g); this.pin(); on(1); freeCanvases();
  }
  // The library throws a shader away when the last material that uses it goes, and a car takes all of its own along: every change of car had to build them anew.
  // Shaders that were built once stay.
  pin() { for (const p of this.renderer.info.programs) if (!p.held) { p.held = true; p.usedTimes++; }
  }
  applySettings(first = false) {
    const s = this.settings; if (lang.cur !== s.lang && this.ui) this.ui.mi = null; lang.cur = s.lang; document.documentElement.lang = s.lang; if (!first) { const w = this.wanted(); if (w !== this.quality) this.setQuality(w); } if (first) this.world.veg.setQuality(this.q); Object.assign(this.audio.vol, { master: s.master, engine: s.engine, effects: s.effects, ambience: s.ambience }); this.audio.applyVol(); if (this.traffic.density0) this.traffic.density0 = s.traffic; else this.traffic.density = s.traffic; this.rig.dist = s.camDist; this.weather.speed = s.dayLen > 0 && !this.admin.c.freeze ? 24 / s.dayLen : 0; this.weather.auto = s.weather === 'auto'; this.weather.seasonAuto = s.season === 'auto'; this.weather.step = s.calStep; if (first) this.weather.load(this.save.data); if (s.season !== 'auto' && this.weather.season !== s.season) this.weather.setSeason(s.season, !this.inGame); if (s.weather !== 'auto' && this.weather.state !== s.weather) this.weather.set(s.weather); if (this.player) { this.player.ph.assist = s.assist; this.player.ph.auto = s.trans === 'auto'; } this.ui.settingsChanged?.();
  }
  // `dpr` is what the 3D picture is drawn with, `out` what the canvas holds. The canvas matches the screen pixel for pixel wherever the device allows it.
  resize(force) { const w = innerWidth, h = innerHeight; if (!w || !h) return; const nat = devicePixelRatio || 1, fit = (mp) => Math.sqrt((mp * 1e6) / (w * h)), dpr = Math.min(nat * (this.q.part || 1), this.q.px, fit(this.q.mp)), out = Math.max(dpr, Math.min(nat, fit(Math.max(5, this.q.mp)))); this.renderer.setSize(Math.round(w * out), Math.round(h * out), false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.pipe.setSize(w, h, dpr, out); this.dpr = dpr; this.out = out; this.ui.layout?.(); void force; }

  /* ---------- cars and progress ---------- */
  get onFoot() { const w = this.walker; return !!w && (w.on || !!w.seq); }
  // Where the player is right now, on foot or in the car.
  get me() { return this.onFoot ? this.walker.pos : this.player.pos; }
  get rec() { return this.show?.td?.c || this.save.data.cars[this.save.data.cur]; }
  // How much geometry the detailed cars show: 0 everything, 1 medium, 2 light.
  // The car one drives is looked at all the time, so it keeps its middle level even on a phone, unless that is very large (HEAVY). On the lightest setting only small ones do (SLIM).
  carLod(show = false) { const q = this.quality, id = this.rec.id, big = !show && (id === 's' || id === 'm5'); return q === 'ultra' ? 0 : q === 'high' ? (big ? 1 : 0) : q === 'medium' ? (show ? 0 : 1) : show ? 1 : q === 'low' ? (HEAVY.has(id) ? 2 : 1) : SLIM.has(id) ? 1 : 2; }
  // Drops car files that nothing on screen uses, keeping a few of the latest ones for quick switching.
  trimCars() { const keep = new Set(); for (const m of [this.player?.model, this.garage?.car, this.show?.m]) if (m) { const l = m.look; keep.add(m.id); keep.add(m.id + '-wheel'); keep.add(m.id + '-steer'); keep.add(RIM_SRC(l.rim, m.id) + '-wheel'); } trim({ low: 90, medium: 140, high: 220, ultra: 400 }[this.quality] * (this.coarse ? 0.6 : 1), keep); }
  spawnCar(at = null) { this.walker?.inside(); const p = at || (this.player ? { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z, yaw: this.player.ph.yaw } : null); if (this.player) { this.pin(); this.player.dispose(); } this.player = new PlayerCar(this, this.rec); this.assist?.reset(); this.admin?.force?.(); this.mode?.apply(1); this.ui?.modeDraw(); this.player.model.then(() => { this.trimCars(); }); this.audio.upT = this.rec.up.turbo; const s = this.settings; this.player.ph.assist = s.assist; this.player.ph.auto = s.trans === 'auto'; this.player.ph.onShift = (d) => this.audio.shift(d); this.audio.setCar(this.rec.id, this.rec.look.ex); if (p) this.teleport(p.x, p.y, p.z, p.yaw); }
  teleport(x, y, z, yaw) { if (MAP.cur && away(x)) { if (this.tr.busy) return; this.tr.go('home', { title: ['Meridian', L('Back home', 'Eve dönüş')] }).then(() => this.teleport(x - AWAY, y, z, yaw)); return; } this.walker?.inside(); this.traffic?.clearAt(x, z, 11); this.focus.set(x, y, z); this.world.updatePools(x, z); this.world.physics.step(); const pl = this.player; pl.place(x, y, z, yaw); pl.ph.vPre = null; this.trailer?.jump(); this.rig.snap(); this.acc = 0; this.focus.copy(pl.pos); }
  earn(n, why = '', cat = 'drive', ref = '') { return this.bank.move(Math.abs(n), why, { cat, ref }); } spend(n, why = '', cat = 'life', ref = '', item = '') { return this.bank.spend(n, why, { cat, ref, item }); }
  persist() { this.note(); if (this.save?.data?.started && this.player) this.save.save(); }
  // Puts what is happening right now into the save: the car's state, the place, the hour.
  note() { const d = this.save?.data; if (!d || !this.player || !d.started) return; this.player.save(); if (this.state === 'driving' || this.state === 'paused' || this.inGame) { if (!this.missions.active && this.player.ph.upright > 0.5) d.pos = { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z, yaw: this.player.ph.yaw }; d.hour = this.weather.hour; d.day = this.weather.day; d.season = this.weather.season; d.weather = this.weather.state; if (!this.tr.busy) { d.sky = this.weather.store(); d.sky.jobs = this.belediye?.store() || []; } } }
  buyCar(id, { price = this.eco.price(id), paint = '' } = {}) { const d = this.save.data; if (VEHICLES[id].admin && !this.admin.on) { this.ui.noAdmin(); return false; } if (this.career.level < CAR_LEVEL[id]) { this.ui.toast(L('Not yet', 'Henüz değil'), L(`Opens at level ${CAR_LEVEL[id]}`, `Seviye ${CAR_LEVEL[id]} ile açılır`)); return false; } const at = this.career.room(); if (!at) { this.audio.ui('no'); this.ui.toast(L('No free parking bay', 'Boş park yeri yok'), L('Buy another garage or add a bay', 'Yeni bir garaj al ya da yer ekle')); return false; } if (!this.spend(price, VEHICLES[id].name, 'cars', '', `car:${id}`)) return false; this.eco.book(id, price, 8, 1, 'new', L('You', 'Sen')); const nc = defaultCar(id); nc.at = at; if (paint) nc.look.paint = paint; d.cars.push(nc); this.career.xp(80 + CAR_LEVEL[id] * 30); this.audio.ui('buy'); this.missions.collection(); this.persist(); this.save.save(); return true; }
  sellCar(i) { const d = this.save.data; if (d.cars.filter((c) => !c.rent).length < 2 || i === d.cur || d.cars[i].rent || d.cars[i].shop) return false; const nm = VEHICLES[d.cars[i].id].name, v = Math.round(carValue(d.cars[i]) * 0.55); if (this.eco.d.m[d.cars[i].id]) this.eco.d.m[d.cars[i].id].w += 0.6; d.cars.splice(i, 1); if (d.cur > i) d.cur--; this.earn(v, nm, 'cars'); this.audio.ui('buy'); this.save.save(); return true; }
  selectCar(i) { if (this.show.td) this.show.finish(); const d = this.save.data; if (i === d.cur || !d.cars[i]) return; if (d.cars[i].shop) { this.audio.ui('no'); this.ui.toast(L('That car is at the workshop', 'O araç serviste'), L(`Ready in ${Math.max(1, Math.ceil(d.cars[i].shop.t - this.career.clock))} h`, `${Math.max(1, Math.ceil(d.cars[i].shop.t - this.career.clock))} saat sonra hazır`)); return; } this.player.save(); d.cur = i; this.carDirty = true; this.save.save(); }
  refreshCar() { this.spawnCar(); this.carDirty = false; this.traffic.contactReset?.(); }
  // First drive: in lane on Avenue Zero, looking through downtown to the red bridge.
  startSpot() { if (MAP.cur) return this.world.start(...(MAP.cur.centre || [0, 0])); const n = this.world.net, e = n.edgeBetween('c_1_3', 'c_2_3'), d = e.a.id === 'c_1_3' ? 1 : -1, o = n.at(e, d > 0 ? 34 : e.len - 34, d * (e.spec.median / 2 + e.spec.laneW * 0.5), {}); return { x: o.x, y: o.y, z: o.z, yaw: Math.atan2(-o.tx * d, -o.tz * d) }; }
  newGame(create = false) { if (MAP.cur && !this.noLoop) { this.tr.go('home', { title: ['Meridian', L('A new start', 'Yeni bir başlangıç')] }).then(() => this.newGame(create)); return; } this.save.reset(); this.save.data.started = true; this.weather.fresh(); this.inGame = false; this.applySettings(); this.walker.fig.set(this.save.data.outfit); this.weather.settle(); this.spawnCar(); this.missions.stop(); const h = this.startSpot(); this.teleport(h.x, h.y + 0.1, h.z, h.yaw); this.weather.envT = 0; this.settle(); this.save.save(); if (create) { this.openStyle('create'); return; } this.welcome(); }
  welcome() { this.play(); this.ui.toast(L('Welcome to the city', 'Şehre hoş geldin'), this.ui.touch ? L('Your Punto is yours. Follow the coloured rings to missions; the first steps on the phone pay too.', 'Punto senin. Renkli halkalar görevlere götürür; telefondaki İlk adımlar da para kazandırır.') : L('Your Punto is yours. Follow the coloured rings to missions, M opens the map; the first steps on the phone pay too.', 'Punto senin. Renkli halkalar görevlere götürür, M haritayı açar; telefondaki İlk adımlar da para kazandırır.'), 7); }
  resume() { const d = this.save.data; if (!d.started) return this.newGame(); if (!this.inGame) { this.weather.load(d); this.belediye.load(d); if (this.settings.weather !== 'auto') this.weather.set(this.settings.weather, true); if (this.carDirty) this.refreshCar(); const p = d.pos || this.startSpot(); this.teleport(p.x, p.y + 0.15, p.z, p.yaw); this.weather.envT = 0; this.catchUp(); } this.play(); if (this.biz.d.away) { this.state = 'paused'; this.audio.enable(false); this.ui.show('away'); } }
  // The time since the last visit, worked through once.
  catchUp() { const E = this.save.data.eco, t = E.at, gap = this.sync?.gap; if (this.sync) this.sync.gap = undefined; E.at = Date.now(); if (t > 0 && E.cit.length) this.biz.absent(gap ?? Date.now() - t); this.settle(); }
  // Brings the companies, the economy and the names on the buildings up to date before the first picture.
  settle() { this.biz.update(); this.eco.update(); this.fronts.update(); }
  play() { if (this.tr?.busy) return; this.inGame = true; this.mobile.start(); this.state = 'driving'; this.ui.show('hud'); this.audio.enable(true); this.input.release(); if (this.carDirty) this.refreshCar(); this.rig.dist = this.settings.camDist; this.player.ph.running = this.player.engineOn; }
  // Ignition. The starter turns for a moment before the engine catches.
  // What only a motorcycle asks of the game: air that moves, a clutch in the rider's hand, an engine that can stall.
  rideAids(ph, pl, wv, i) {
    const open = this.weather.shelter > 0.5 ? 0 : 1, k = wv.z * 7.2 * open; ph.wv.x = wv.x * k; ph.wv.z = wv.y * k; ph.wind.x = ph.wind.z = 0; ph.manual = this.settings.clutch === 'manual' && !ph.auto && !ph.free; document.body.classList.toggle('clutch', ph.manual && !this.onFoot); i.clutchA = this.input.clutchA;
    if (ph.stall) { ph.stall = false; pl.engineOn = false; this.audio.click(260, 0.3); this.ui.pop(L('Stalled', 'Motor stop etti'), L('Pull the clutch and start again', 'Debriyajı çek, yeniden çalıştır')); } if (ph.grind > 0.2) { ph.grind = 0.19; this.audio.grind?.(); this.ui.pop(L('Pull the clutch first', 'Önce debriyajı çek'), this.input.used === 'key' ? 'Q' : ''); }
  }
  // Where one listens from: -1 straight behind the car, 1 straight in front.
  hearSide(pl, cam) { const x = cam.position.x - pl.pos.x, z = cam.position.z - pl.pos.z, d = Math.hypot(x, z) || 1; return clamp((x * pl.fwd.x + z * pl.fwd.z) / d, -1, 1); }
  toggleEngine(on = !this.player.engineOn) { const p = this.player; if (on === p.engineOn || p.startT > 0) return; if (on && p.ph.manual && p.ph.gear > 0 && p.ph.lever < 0.5) { if (!(this.tellC > this.time)) { this.tellC = this.time + 4; this.ui.pop(L('Pull the clutch or choose neutral', 'Debriyajı çek ya da boşa al'), ''); } return; } if (on && p.ph.s.elec) { if (p.ph.fuel > 0 && p.ph.cond > 0.03) { this.audio.tone?.(880, 0.05, 0.12); this.audio.tone?.(1320, 0.05, 0.16, { when: 0.12 }); p.startT = 0.3; } else this.ui.pop(L('The battery is empty', 'Batarya bitti'), ''); return; } if (on) { const ok = p.ph.fuel > 0 && p.ph.cond > 0.03; this.audio.starter(ok); if (ok) p.startT = 0.72; else this.ui.pop(L('The engine will not start', 'Motor çalışmıyor'), ''); } else { p.engineOn = false; p.ph.running = false; this.audio.click(900, 0.2); } }
  pause() { if (this.state !== 'driving') return; this.state = 'paused'; this.persist(); this.audio.enable(false); this.input.release(); this.ui.show('pause'); }
  toMenu(first = false) { if (!first) this.persist(); this.missions.stop(); this.inGame = false; this.state = 'menu'; this.audio.enable(false); const l = this.world.net.lots.find((q) => q.kind === 'beach') || this.world.net.lots[0] || this.world.start(); if (this.rig.cockpit) { this.player.cockpit.show(false); } this.menuYaw = Math.atan2(-l.nx, -l.nz) + 0.75; this.teleport(l.x, l.y + 0.12, l.z, this.menuYaw); this.weather.setHour(18.05); this.weather.set('sunny', true); this.weather.envT = 0; this.ui.show('menu'); }
  // Garages belong to a property. Cars that arrive are kept there while there is room.
  openGarage(mode = 'garage', spot = null) {
    if (this.show.td) this.show.finish(); this.show.drop();
    this.from = this.state === 'driving' ? 'driving' : this.inGame ? 'paused' : 'menu'; const r = this.rec, c = this.career; this.footIn = this.onFoot; this.gspot = spot; if (this.inGame) { this.player.save(); this.persist(); } if (spot?.home) { c.home = spot.home; if (!r.rent && r.at !== spot.home && !this.footIn && c.free(spot.home) > 0) r.at = spot.home; } else if (this.from === 'menu') c.home = this.save.data.homes[r.at] ? r.at : 'home'; this.carIn = r; this.lookIn = JSON.stringify([r.look, r.up, r.cond]); this.state = 'garage'; this.audio.enable(false); this.garage.setMode(mode); this.garage.dress(c.home); this.ui.show(mode);
  }
  closeGarage() {
    this.show.stop();
    this.garage.close(); this.save.save(); if (this.from === 'menu') { if (this.carDirty) { this.refreshCar(); this.toMenu(true); } else { this.state = 'menu'; this.ui.show('menu'); } return; } const same = this.carIn === this.rec; if (this.footIn && same) { const dirty = this.carDirty || this.lookIn !== JSON.stringify([this.rec.look, this.rec.up, this.rec.cond]); this.carDirty = false; if (dirty) this.ui.refit(); this.play(); return; } if (this.footIn || !same) { const s = this.gspot; this.spawnCar(); this.carDirty = false; if (s) this.teleport(s.x, s.y + 0.15, s.z, (s.yaw ?? 0) + (s.kind === 'garage' ? 0 : Math.PI)); this.play(); return; } this.carDirty = true; this.play();
  }
  /* ---------- dressing rooms ---------- */
  openStyle(kind, spot = null, from = '') { this.styleFrom = from || (this.state === 'garage' ? 'garage' : 'play'); this.styleSpot = spot; if (this.inGame) this.persist(); this.state = 'style'; this.audio.enable(false); this.input.release(); this.ui.styleOpen(kind); this.closet.open(STYLE[kind].set, this.ui.styleShown()); this.ui.styleInit(); }
  closeStyle() { const f = this.styleFrom, k = this.ui.sk; this.closet.close(); this.save.save(); if (k === 'create') { this.welcome(); return; } if (f === 'garage') { this.state = 'garage'; this.ui.show('garage'); return; } if (f === 'place') { this.state = 'paused'; this.ui.show('place'); return; } this.play(); }
  /* ---------- services that act on the world ---------- */
  // A valet brings one of the player's cars to where they stand; the car left behind goes home.
  valet(i) { if (this.show.td) this.show.finish(); const d = this.save.data, me = this.me.clone(), foot = this.onFoot, st = this.world.start(), n = this.world.net.nearest(me.x, me.z, 300) || this.world.net.nearest(st.x, st.z, 300); if (!n) return; this.player.save(); if (i !== d.cur) { this.selectCar(i); this.spawnCar(); this.carDirty = false; } const s = clamp(n.s, n.e.trimA + 5, n.e.len - n.e.trimB - 5), dir = n.side >= 0 ? 1 : -1, o = this.world.net.at(n.e, s, dir * (n.e.spec.w / 2 - 1.5), {}); this.teleport(o.x, o.y + 0.15, o.z, Math.atan2(-o.tx * dir, -o.tz * dir)); if (foot && Math.hypot(o.x - me.x, o.z - me.z) < 160) { this.walker.freezeCar(true); this.walker.spawn(me.x, me.y + 0.05, me.z, this.walker.yaw); } this.ui.pop(L('Your car has arrived', 'Aracın geldi'), VEHICLES[this.rec.id].name); this.persist(); }
  // Hours pass at once: sleeping at the hotel.
  passTime(h) { this.weather.skip(h); this.traffic.clearAt(this.me.x, this.me.z, 400); this.peds.clear(); this.peds.first = true; }
  // The car rolls through the wash while brushes and foam do their work.
  startWash(polish) { const w = this.world.wash; this.play(); if (!w) { /* petrol stations of other towns wash by hand */ this.ui.fade(); this.passTime(0.4); this.washed(polish); return; } this.teleport(w.x, w.y + 0.12, w.z + w.len / 2 + 1, 0); this.washing = { t: 0, polish, d0: this.rec.dirt, m0: this.rec.mud }; w.on = 1; }
  wash(dt) { const s = this.washing, w = this.world.wash, pl = this.player, r = this.rec; s.t += dt; const k = clamp01((s.t - 0.6) / 5.4); r.dirt = s.d0 * (1 - k); r.mud = s.m0 * (1 - k); this.fxT = (this.fxT || 0) - dt; if (this.fxT <= 0 && k < 1) { this.fxT = 0.05; for (let i = 0; i < 2; i++) { const a = (Math.random() - 0.5) * 2, b = (Math.random() - 0.5) * 4; this.fx.emit(pl.pos.x + a, pl.pos.y + 0.4 + Math.random() * 1.2, pl.pos.z + b, a * 0.6, 0.2, 0.3, 0.12, 0.5, 0.8, [0.95, 0.98, 1], 0.4); } this.audio.burst && this.audio.ok() && Math.random() < 0.4 && this.audio.burst({ f: 2600, q: 0.6, g: 0.07, d: 0.2, a: 0.03 }); } const sp = pl.ph.speed, goal = pl.pos.z > w.z - w.len / 2 - 4 ? 3.3 : 0; if (goal && s.t < 14) return { throttle: sp < goal ? 0.34 : 0, brake: sp > goal + 0.6 ? 0.25 : 0, steer: clamp((w.x - pl.pos.x) * 0.3 + Math.atan2(-pl.fwd.x, -pl.fwd.z) * 1.2, -0.4, 0.4), hand: 0, analog: true }; this.washing = null; w.on = 0; this.washed(s.polish); return null; }
  washed(polish) { const r = this.rec, st = this.save.data.stats; r.dirt = r.mud = 0; if (polish) r.paintC = 1; st.washes = (st.washes || 0) + 1; this.career.xp(15); this.ui.pop(L('Spotless', 'Tertemiz'), ''); this.audio.ui('check'); this.persist(); }
  exit() { this.persist(); this.sync?.flush(); this.audio.enable(false); this.state = 'exit'; this.ui.show('exit'); try { window.close(); } catch { /* browsers may refuse */ } }
  onHidden() { if (this.state === 'driving') this.pause(); else this.persist(); this.bye(); }
  // The page is going away or into the background: one last save, sent so that it still arrives.
  bye() { const S = this.sync; if (S?.run && !S.busy) S.flush(null, true); }
  // Swaps the whole world state for another version of the save and goes back to the menu.
  swap() { this.missions.stop(); this.inGame = false; lang.cur = this.settings.lang; this.applySettings(); this.walker.fig.set(this.save.data.outfit); this.carDirty = false; this.spawnCar(); this.toMenu(true); }

  action(a) {
    if (this.ui.key?.(a)) return true; if (this.state === 'driving') { const ph = this.player.ph; switch (a) { case 'camera': if (this.onFoot) { const w = this.walker; w.dist = w.dist < 2.6 ? 3.4 : w.dist < 4.4 ? 5.6 : 2; } else { this.rig.next(); this.ui.camLabel(); } return true; case 'vehicle': if (this.walker.boat) { const q = this.marine.prompt(); if (q?.f) q.f(); else this.ui.pop(q?.t || L('Head for a pier or a beach to land', 'Karaya çıkmak için bir iskeleye ya da kumsala yanaş'), ''); } else if (!this.onFoot) this.walker.leave(); else if (!this.walker.enter() && !this.walker.seq) this.ui.pop(L('Your car is not here', 'Aracın burada değil'), this.ui.farCar()); return true; case 'ignition': if (!this.onFoot) this.toggleEngine(); return true; case 'indL': case 'indR': { const p = this.player, k = a === 'indL' ? -1 : 1; p.ind = p.ind === k ? 0 : k; p.indT = 0; return true; } case 'hazard': this.player.hazard = !this.player.hazard; return true; case 'wipers': this.ui.pop(L(...WIPE[this.player.screen.next()]), ''); return true; case 'washer': if (!this.onFoot) this.ui.washer(); return true; case 'parts': this.ui.toggleParts(); return true; case 'mode': if (!this.onFoot) this.mode.next(); return true; case 'drive': this.ui.driveToggle(); return true; case 'cruise': this.assist.toggle(); return true; case 'ccUp': this.assist.step(5); return true; case 'ccDown': this.assist.step(-5); return true; case 'trip': if (!this.onFoot) { this.trip.next(this.rig.cockpit); this.audio.ui('tick'); this.ui.tripShow(); } return true; case 'pause': this.pause(); return true; case 'phone': this.ui.openPhone(); return true; case 'photo': this.photo.open(); return true; case 'padUp': return this.action('lights'); case 'padDown': return this.action('map'); case 'reset': this.reset(); return true; case 'interact': this.interact(); return true; case 'gearUp': case 'gearDown': if (ph.auto) return true; if (ph.two && (ph.s.cvt || ph.s.elec)) { this.ui.pop(L('This one has no gears', 'Bunda vites yok'), ''); return true; } ph.shift(a === 'gearUp' ? 1 : -1); return true; case 'trans': this.settings.trans = ph.auto ? 'manual' : 'auto'; ph.auto = !ph.auto; if (ph.auto && ph.gear === 0) ph.gear = 1; this.ui.pop(ph.auto ? L('Automatic', 'Otomatik') : L('Manual', 'Manuel'), ph.auto ? '' : L('X up, Z down', 'X artır, Z azalt')); return true; case 'lights': this.player.headMode = (this.player.headMode + 1) % 3; this.ui.pop([L('Lights off', 'Farlar kapalı'), L('Lights automatic', 'Farlar otomatik'), L('Full beam', 'Uzun far')][this.player.headMode], ''); return true; case 'map': this.state = 'paused'; this.audio.enable(false); this.input.release(); this.ui.show('map'); return true; } } return false;
  }
  reset() { if (this.walker.boat && !this.missions.active) { const k = this.marine.on; this.marine.board(k.k, k.rented); return; } if (this.onFoot) { this.ui.pop(L('Get in the car first', 'Önce araca bin'), ''); return; } const r = this.missions.resetPoint(), p = this.player.pos; if (r) return this.teleport(r.x, r.y + 0.15, r.z, r.yaw); const n = this.world.net.nearest(p.x, p.z); if (!n) return; const s = clamp(n.s, n.e.trimA + 3, n.e.len - n.e.trimB - 3), h = this.world.net.at(n.e, s, 0, {}), f = this.player.fwd, d = f.x * h.tx + f.z * h.tz >= 0 ? 1 : -1, o = this.world.net.at(n.e, s, d * (n.e.spec.median / 2 + n.e.spec.laneW * 0.5), {}); this.teleport(o.x, o.y + 0.15, o.z, Math.atan2(-o.tx * d, -o.tz * d)); this.drift.lose(); }
  // What the interact key would do right now.
  prompt() {
    if (this.washing || this.walker.seq) return null; if (this.indoor.on) return this.indoor.prompt(); const act = this.missions.active, foot = this.onFoot, p = this.me, ph = this.player.ph, slow = foot || ph.speed < 4; if (act) return act.ev?.prompt?.() || null; if (this.walker.boat) return this.marine.prompt();
    if (this.show.seat) return this.show.prompt(); const sc = foot && this.show.prompt(); if (sc) return sc; const m = this.missions.near(p); if (m) { const lv = m.lv || 1; if (lv > this.career.level) return { t: L(`${m.name[0]}: level ${lv}`, `${m.name[1]}: seviye ${lv}`), f: null }; if (foot && m.type !== 'photo') return { t: L(`${m.name[0]}: come back with your car`, `${m.name[1]}: aracınla gel`), f: null }; return { t: L(`Start ${m.name[0]}`, `${m.name[1]} başlat`), f: () => this.ui.missionCard(m) }; }
    for (const s of this.world.spots) {
      if (s.kind === 'parking' || Math.abs(p.y - s.y) > 4 || Math.hypot(p.x - s.x, p.z - s.z) > (s.kind === 'gas' ? 10 : 7)) continue; const nm = s.home ? L(...HOMES[s.home].name) : s.name || L(...SPOT[s.kind][3]); if (s.kind === 'wash' && foot) return { t: L('Bring your car to wash it', 'Yıkamak için aracını getir'), f: null }; if (!slow) return { t: L(`${nm}: stop to enter`, `${nm}: girmek için dur`), f: null };
      if (s.kind === 'garage') return this.save.data.homes[s.home] ? foot ? { t: L(`Go into ${nm}`, `${nm}: eve gir`), f: () => this.indoor.enter(s.home) } : { t: L(`Enter ${nm}`, `${nm}: içeri gir`), f: () => this.openGarage('garage', s) } : { t: L(`View ${nm}`, `${nm}: mülkü incele`), f: () => this.ui.openPlace(s) }; if (s.kind === 'shop') { const q = this.eco.d.shops[s.slot]; return q ? { t: q.open ? `${q.n} ${L(...SHOPS[q.k].n)}` : L('Empty shop', 'Boş dükkân'), f: () => { this.ui.mkRep = ''; this.ui.openPlace(s); } } : null; } if (s.kind === 'tune') return foot ? { t: L('Come with your car', 'Aracınla gel'), f: null } : { t: L('Enter the tuning garage', 'Modifiye servisine gir'), f: () => this.openGarage('garage', s) }; if (s.kind === 'gate') return { t: L('Drive into Türkiye', 'Türkiye yollarına çık'), f: () => this.ui.openTravel({ at: 'meridian', to: ['antalya'] }) }; if (s.kind === 'rest') return { t: L('Take a break', 'Mola ver'), f: () => this.ui.openRest(s) }; if (s.kind === 'dealer') return { t: L('Enter dealership', 'Galeriye gir'), f: () => this.openGarage('dealer', s) }; return { t: s.kind === 'gas' ? L('Refuel', 'Yakıt al') : `${nm}`, f: () => this.ui.openPlace(s) };
    }
    const ev = this.events.prompt(p, foot, slow); if (ev) return ev; const gz = gez(this, p, foot, slow); if (gz) return gz;
    if (foot) { if (this.walker.act?.at) return { t: L('Get up', 'Kalk'), f: () => this.walker.stop() }; if (this.walker.nearCar()) return { t: this.player.bike ? L('Get on the bike', 'Motosiklete bin') : L('Get in the car', 'Araca bin'), f: () => this.walker.enter() }; const n = this.peds.nearest(p.x, p.z); if (n) return { t: L('Say hello', 'Selam ver'), f: () => this.peds.greet(n) }; const b = this.world.props.benches.find((q) => Math.abs(q[0] - p.x) < 1.5 && Math.abs(q[2] - p.z) < 1.5 && Math.abs(q[1] - p.y) < 1.5); if (b) return { t: L('Sit down', 'Otur'), f: () => this.walker.bench(b) }; return null; }
    if (ph.tyres.hurt && slow) { const free = this.ins.plan(this.rec)?.cover; return { t: free ? L('Fit the spare wheel, insured', 'Yedek lastiği tak, sigortalı') : L(`Fit the spare wheel, ${fmtMoney(60)}`, `Yedek lastiği tak, ${fmtMoney(60)}`), f: () => this.spare(!free) }; }
    if (this.help.job) return null; if (ph.cond <= 0.03 && slow) return { t: L('Call roadside assistance', 'Yol yardımı çağır'), f: () => this.ui.openHelp() }; if (ph.fuel <= 0 && slow) return { t: L('Call roadside assistance', 'Yol yardımı çağır'), f: () => this.ui.openHelp() }; return null;
  }
  // Roadside tyre change: a quarter of an hour and new air in all four.
  spare(pay) { if (pay) this.bank.move(-60, L('Tyre change', 'Lastik değişimi'), { cat: 'care', part: true }); this.passTime(0.25); this.maint.log(this.rec, 'air', pay ? 60 : 0); this.maint.fix('air', this.rec); this.audio.ui('wrench'); this.ui.fade(); this.ui.toast(L('Tyre changed', 'Lastik değişti'), L('All four are at the right pressure', 'Dört lastik de doğru basınçta')); this.persist(); }
  interact() { const p = this.prompt(); if (p?.f) { this.audio.ui('ok'); p.f(); } }
  // While a desk is open the camera looks into the hall, beside the panel.
  deskView(dt) { const d = this.desk, c = this.camera, i = this.ui.inset(), W = innerWidth, H = innerHeight, a = Math.sin((d.t += dt) * 0.16) * 0.12, dx = d.eye[0] - d.look[0], dz = d.eye[2] - d.look[2], s = Math.sin(a), k = Math.cos(a); c.position.set(d.look[0] + dx * k - dz * s, d.eye[1], d.look[2] + dx * s + dz * k); c.up.set(0, 1, 0); c.fov = c.aspect < 0.9 ? 74 : 56; c.near = 0.2; c.setViewOffset(W, H, (i.r - i.l) / 2, (i.b - i.t) / 2, W, H); c.lookAt(...d.look); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
  closeDesk() { if (!this.desk) return; this.desk = null; this.camera.clearViewOffset(); this.rig.snap(); }
  drag(dx, dy) { if (this.state === 'photo') this.photo.drag(dx, dy); else if (this.state === 'style') this.closet.drag(dx, dy); else if (this.state === 'garage') this.garage.drag(dx, dy); else if (this.state === 'driving') { if (this.show.seat) this.show.drag(dx, dy); else if (this.onFoot) this.walker.orbit(dx, dy); else this.rig.orbit(dx, dy); } } zoom(d) { if (this.state === 'photo') this.photo.zoom(d); else if (this.state === 'style') this.closet.zoom(d); else if (this.state === 'garage') this.garage.zoom(d); else if (this.state === 'driving' && this.onFoot) this.walker.zoom(d); else if (this.state === 'driving') { this.rig.zoom(d); this.settings.camDist = this.rig.dist; } }
  onImpact(im) { if (im.side && im.dv < 2.2) this.audio.scrape(clamp01(im.dv / 2.2)); if (!im.side && im.dv < 2) return; if (im.side) this.missions.jobKnock(im.dv); this.audio.impact(im.dv, true); if (im.side) { if (this.settings.shake) this.rig.kick(Math.min(1, im.dv / 9)); this.hurt = Math.min(1, (this.hurt || 0) + im.dv / 14); if (im.dv > 1.5) this.drift.lose(); } }

  // The browser can take the graphics card away. Progress is stored at once, and the picture is rebuilt when the card comes back.
  lost() { if (this.state === 'lost') return; this.was = this.state; if (this.inGame && this.state !== 'garage') this.persist(); this.audio?.enable(false); this.state = 'lost'; this.ui?.fatal(L('The graphics driver stopped', 'Grafik sürücüsü durdu'), L('Your progress is saved. The game tries to come back by itself. If it does not, reload the page.', 'İlerlemen kayıtlı. Oyun kendiliğinden geri gelmeyi deniyor. Gelmezse sayfayı yenile.')); }
  recover() { if (this.state !== 'lost') return; const w = this.was; this.stage.seen = new WeakSet(); for (const f of repaint()) f(); repaintTrees(this.renderer); this.weather.envKey = ''; this.weather.envT = 0; this.weather.light.lost(); this.weather.updateEnv(); this.garage.studioLight(); this.renderer.shadowMap.needsUpdate = true; if (w === 'photo') { this.photo.pipe?.dispose(); this.photo.pipe = null; this.rig.snap(); } if (w === 'garage') this.garage.close(); if (w === 'style') this.closet.close(); this.last = performance.now(); if (this.inGame) { if (this.carDirty) this.refreshCar(); this.state = 'driving'; this.ui.show('hud'); this.pause(); } else if (w === 'loading') this.state = 'loading'; else { this.state = 'menu'; this.ui.show('menu'); } }

  /* ---------- frame ---------- */
  // The automatic setting changes in the middle of a drive. Its shaders are built beside the running game, as if the new setting were already on, and the change is made when the last one is ready.
  async ease(name) {
    if (this.easing) return; this.easing = true; const n = this.resolved(name), r = this.renderer, S = this.stage, sun = this.weather.sun, on = n.shadow > 0, P = new Pipeline(r, { ...this.q, ...n }), cars = carSamples(), main = this.pipe.main;
    const as = (f) => () => { const c = sun.castShadow, e = r.shadowMap.enabled, far = this.weather.long.light, v = far.visible, l = this.world?.veg?.cover() || [], a = l.map((m) => m.alphaToCoverage); sun.castShadow = r.shadowMap.enabled = on; far.visible = far.castShadow = on && !!n.far; for (const m of l) m.alphaToCoverage = !!n.msaa; try { f(); } finally { sun.castShadow = c; r.shadowMap.enabled = e; far.visible = far.castShadow = v; l.forEach((m, i) => (m.alphaToCoverage = a[i])); } f(); /* and back to the shader in use */ };
    try { await S.add([...S.jobs(this.scene, this.camera, this.scene, main, { shapes: false }), ...S.jobs(cars, this.camera, this.scene, main, { shapes: false })].filter((f) => typeof f === 'function').map(as)); P.compile(this.pipe); await this.linked(25000); this.pin(); } finally { P.dispose(); this.easing = false; }
    if (this.wanted() === name && this.quality !== name) { this.pipe.scale = 1; this.setQuality(name, true); }
  }
  run() { const f = (t) => { requestAnimationFrame(f); if (!this.mobile.skip(t)) this.tick(t); }; requestAnimationFrame(f); }
  tick(t) {
    const raw = Math.min(0.25, Math.max(0.0005, (t - this.last) / 1000)), a = performance.now(); this.last = t; this.intro.follow(this.state); if (this.state === 'travel' && this.world) this.stage.run(4); if (this.state === 'lost' || this.state === 'travel') return; this.ft = damp(this.ft, raw, 3, raw); this.adapt(raw); const slow = (['paused', 'exit', 'loading'].includes(this.state) && !this.desk) || (this.state === 'phone' && !this.phoneLive); if (slow && (this.skip = !this.skip)) { this.perf.add(raw, this.perf.work || 0); return; } this.step(Math.min(raw * (slow ? 2 : 1), 0.1)); if (!this.hold) this.draw(); this.perf.add(raw, performance.now() - a);
  }
  // Fewer pixels only when that really makes frames quicker. A screen held at 30 frames, or a frame that waits for the processor,
  // gains nothing from a softer picture, so then the full size comes back. If that is not enough, the automatic setting goes one step down.
  adapt(raw) {
    if (!this.settings.adaptive || !this.pipe || this.hold || this.easing || this.state === 'loading' || this.state === 'photo') return; if (this.calm > 0) { this.calm -= raw; this.slow = 0; return; } /* the first moments in a new place say nothing about the device */ this.adT = (this.adT || 0) + raw; if (this.adT < 0.75) return; this.adT = 0; const f = this.ft, p = this.pipe, A = (this.ad ||= { from: 0, hold: 0 }), lo = this.q.lo, s0 = p.scale; if (this.mobile.pace(f, s0 <= lo + 0.01 || !!A.hold) && f < 1 / 28) { this.slow = 0; if (s0 < 1 && f < 1 / 29) this.rescale(Math.min(1, s0 + 0.05)); return; } let s = s0; A.hold = Math.max(0, A.hold - 1);
    A.top = Math.min(1, (A.top ?? 1) + 0.002); A.bad = f > 1 / 50 ? (A.bad || 0) + 1 : 0; if (A.from) { if (f > A.from * 0.9) { s = 1; A.hold = 80 * 4 ** Math.min(3, A.no = (A.no || 0) + 1); } else A.no = 0; A.from = 0; } else if (A.bad > 2 && s > lo && !A.hold) { A.bad = 0; A.from = f; A.top = Math.max(lo, s - 0.05); s = lo; } else if (f < 1 / 54 && s + 0.02 < A.top && s < 1 && !A.hold) s = Math.min(A.top, s + 0.05);
    if (s > 0.95) s = 1; if (s !== s0) this.rescale(s); this.slow = f > 1 / 27 && !A.from && (s <= lo || A.hold) ? (this.slow || 0) + 1 : 0; if (this.slow > 8 && (this.gp.q ?? this.settings.quality) === 'auto') { const o = ['mini', 'low', 'medium', 'high', 'ultra'], i = o.indexOf(this.quality); if (i > 0) { this.autoQ = o[i - 1]; local.set('sd3d.auto', `${this.detect()}>${this.autoQ}`); this.ease(this.autoQ); } this.slow = 0; }
  }
  rescale(s) { this.pipe.scale = s; this.pipe.fit(); }
  step(dt) {
    if (this.tr?.busy) { if (this.world) this.stage.run(); return; }
    this.live?.update(dt);
    this.stage.run(); workOn(this.state === 'driving' ? 2 : 6); if (++this.pins % 60 === 0) this.pin();
    this.time += dt; const pl = this.player, phone = this.state === 'phone', desk = this.state === 'paused' && this.desk, st = (phone && this.phoneLive) || desk ? 'driving' : this.state; if (st === 'photo') { this.studio(dt); return; } if (st === 'garage') { this.show.hum(dt); this.garage.update(dt, this.ui.inset()); this.input.update(dt); return; } if (st === 'style') { this.closet.update(dt, this.ui.inset()); this.input.update(dt); this.ui.update(dt); return; } const live = st === 'driving' || st === 'menu'; this.input.update(dt); if (!live) { this.ui.update(dt); return; }
    if (st === 'driving' && !phone && !desk) { this.tr.flow.update(dt); if (this.tr.busy) return; } G.uTime.value = (G.uTime.value + dt) % 7200; this.frame++; const w = this.world, ph = pl.ph; this.carGlow.begin();
    // Shelter: under a hill there is no rain and sound echoes.
    if (this.frame % 5 === 0) { const q = this.me, n = w.net.nearest(q.x, q.z, 24), fl = n && n.dist < 14 && n.e.flag[clamp(Math.round(n.s / n.e.ds), 0, n.e.n - 1)] === 2 && Math.abs(q.y - n.y) < 5; this.roofed = !!w.roofAt?.(q.x, q.y, q.z); this.inTunnel = !!fl; this.city = damp(this.city, smoothstep(260, 0, cityDist(q.x, q.z)), 2, dt * 5); this.weather.town = 0.25 + 0.75 * this.city; const sd = shoreDist(q.x, q.z); this.sea = damp(this.sea, smoothstep(210, 20, sd), 2, dt * 5); this.nature = damp(this.nature, clamp01(1 - this.city * 1.2), 2, dt * 5); this.street = n; }
    this.weather.shelter = damp(this.weather.shelter, this.inTunnel || this.roofed ? 1 : 0, 5, dt);
    if (st === 'driving') { this.admin.update(); const i = (this.washing && this.wash(dt)) || this.input.state, lock = this.missions.locked || phone || desk; const inp = lock ? { throttle: 0, brake: 0, steer: i.steer, hand: 1, analog: i.analog } : i; ph.wet = G.uWet.value; ph.noRest = !!this.trailer; const wv = G.uWind.value, k = this.weather.shelter > 0.5 ? 0 : Math.max(0, wv.z - 0.7) * 420; ph.wind.x = wv.x * k; ph.wind.z = wv.y * k; if (ph.two) this.rideAids(ph, pl, wv, i); if (pl.startT > 0) { pl.startT -= dt; if (pl.startT <= 0) { pl.engineOn = true; ph.running = true; ph.rpm = ph.s.idle * 1.5; if (ph.two) { ph.we = ph.rpm / 9.549; ph.stall = false; } } } else if (!pl.engineOn && !this.onFoot && i.throttle > 0.25) this.toggleEngine(true); this.traffic.update(dt); const ped = this.assist.drive(inp, dt); ph.guide = follow(this); this.acc = Math.min(this.acc + dt, 0.1); let n = 0; const world = w.physics; world.timestep = STEP; while (this.acc >= STEP && n < 12) { ph.step(STEP, ped); this.trailer?.step(STEP); world.step(); ph.after(STEP); this.trailer?.after(STEP); this.acc -= STEP; n++; } if (n === 12) this.acc = 0; this.nearT -= dt; if (this.nearT <= 0) { this.nearT = 0.12; const q = this.me; w.updatePools(q.x, q.z); }
      pl.update(dt, this.acc / STEP); if (this.trailer) { this.trailer.sync(); this.sites.loads = this.trailer.items; } else if (this.sites.loads.length) this.sites.loads = []; if (!this.show.seat) this.walker.update(dt); this.peds.update(dt); this.belediye.update(dt); this.maint.update(dt); this.mode.update(dt); this.trip.update(dt); this.tr.update(dt); this.matches.update(dt); this.beams.update(dt); if (this.tr.busy) return; this.career.update(dt); this.steps.update(dt); this.biz.update(); this.eco.update(); this.ins.update(dt); this.auction.sync(); this.auction.update(dt); this.cones.update(dt); this.police.update(dt); this.yol.update(dt); this.help.update(dt); if (this.frame % 90 === 0) { this.gallery.hello(); this.fronts.update(); this.team.update(); this.police.deadlines(); this.club.update(); } this.events.update(dt); const me = this.me; this.focus.copy(me); this.drift.update(dt, ph); this.nearMiss(dt); const d = this.save.data; d.stats.dist += ph.speed * dt; this.rec.dist += ph.speed * dt; d.stats.top = Math.max(d.stats.top, ph.speed * 3.6); d.stats.time += dt; if (!this.onFoot && (pl.pos.y < -1.6 && w.terrain.height(pl.pos.x, pl.pos.z) < -0.4 || pl.pos.y < -30)) { this.ui.pop(L('Into the water', 'Suya düştün'), L('Back to the road', 'Yola dönülüyor')); if (!ph.god) ph.cond = Math.max(0.05, ph.cond - 0.08); this.reset(); } if (Math.max(Math.abs(pl.pos.x), Math.abs(pl.pos.z)) > BOUND - 45 && !(this.tr.flow.near?.dist < 160)) this.ui.warn(L('End of the map. Turn around', 'Haritanın sonu. Geri dön')); else if (!this.missions.active && !this.police.case && !this.help.job) this.ui.warn(''); this.missions.update(dt); if (this.nav.update(dt, me) === 'arrived') { this.ui.pop(L('You have arrived', 'Hedefe ulaştın'), ''); this.audio.ui('check'); } this.saveT -= dt; if (this.saveT <= 0) { this.saveT = 20; this.persist(); } this.rig.update(dt, this.input.back); if (desk) this.deskView(dt); else if (this.show.seat) this.show.view(this.camera, dt); if (pl.cockpit.group.visible || pl.cockpit.always) pl.cockpit.update(dt, ph, { cam: this.camera.position, hi: pl.headMode === 2, hand: ph.hand, left: pl.hazard || pl.ind < 0, right: pl.hazard || pl.ind > 0, svc: this.maint.due(this.rec), mode: this.mode.tag, odo: this.rec.dist, dark: G.uNight.value > 0.4, day: 1 - G.uNight.value * 0.75, lamps: lampsOf(this), trip: this.trip, time: this.weather.timeLabel(), weather: this.weather.label(), map: (x, cx, cy, z) => this.nav.draw(x, cx, cy, z, pl.pos, ph.yaw, [], null, 330) }); }
    else { ph.running = false; this.traffic.update(dt); this.acc = Math.min(this.acc + dt, 0.05); let n = 0; w.physics.timestep = STEP; while (this.acc >= STEP && n++ < 6) { ph.step(STEP, { throttle: 0, brake: 0, steer: 0, hand: 1 }); w.physics.step(); ph.after(STEP); this.acc -= STEP; } pl.update(dt, 1); this.focus.copy(pl.pos); this.walker.fig.mesh.visible = false; this.peds.update(dt); this.rig.cinematic(dt, pl.pos, this.menuYaw || 0); }
    const cam = this.camera; cam.getWorldDirection(this.viewDir); this.sight.look(cam); if (this.reach.k !== this.q.reach) this.reach.set(this.q.reach); this.reach.update(dt, this.scene, cam); checkBundles(this.q.reach); this.traffic.render(); this.peds.write(); this.sites.update(dt); this.show.update(dt); this.indoor.update(dt); this.marine.update(dt); this.fx.update(dt, cam.position); this.weather.update(dt, cam.position, pl.vel, false); this.weather.shadowFocus(this.onFoot ? this.walker.pos : pl.pos, this.viewDir, this.world); w.update(dt, cam.position, pl.pos); this.carGlow.end(); this.sound(dt); this.ui.update(dt);
    const f = this.pipe.fin; this.hurt = damp(this.hurt || 0, 0, 2.5, dt); f.uDmg.value = this.hurt * 0.5; f.uExp.value = damp(f.uExp.value, this.weather.exposure * (1 + this.weather.shelter * 0.25), 3, dt); f.uDrops.value = pl.screen.on ? 1 : 0; if (this.weather.shelter > 0.3) this.weather.hemi.intensity += this.weather.shelter * 0.5 * G.uNight.value; if (this.later) { const f2 = this.later; this.later = null; f2(); }
  }
  // Photo mode holds the world still.
  studio(dt) {
    const pl = this.player, cam = this.camera; this.input.update(dt); this.frame++; this.nightNow = G.uNight.value; this.photo.update(dt); if (this.state !== 'photo') return; this.photo.figure(dt);
    cam.getWorldDirection(this.viewDir); this.weather.update(1e-5, cam.position, pl.vel, false); this.weather.shadowFocus(this.onFoot ? this.walker.pos : pl.pos, this.viewDir, this.world); this.world.update(1e-5, cam.position, pl.pos); this.ui.update(dt); const f = this.pipe.fin; f.uExp.value = this.weather.exposure; f.uDmg.value = 0; f.uDrops.value = pl.screen.on ? 1 : 0;
  }
  nearMiss(dt) { if (this.onFoot) return; const ph = this.player.ph, p = this.player.pos; this.nmT = (this.nmT || 0) - dt; if (ph.speed < 19 || this.nmT > 0) return; for (const c of this.traffic.cars) { if (c.state !== 'lane') continue; const dx = c.x - p.x, dz = c.z - p.z; if (dx * dx + dz * dz > 40) continue; const r = this.player.right, s = Math.abs(dx * r.x + dz * r.z), f = Math.abs(dx * this.player.fwd.x + dz * this.player.fwd.z), rel = Math.hypot(this.player.vel.x + Math.sin(c.yaw) * c.v, this.player.vel.z + Math.cos(c.yaw) * c.v); if (s > 1.7 && s < 3 && f < 1.6 && rel > 13) { this.nmT = 1.4; if (!this.missions.active) this.earn(20); this.ui.pop(L('Near miss', 'Kıl payı'), this.missions.active ? '' : `+${fmtMoney(20)}`); return; } } }
  sound(dt) {
    const pl = this.player, ph = pl.ph, cam = this.camera, near = []; if (this.audio.on) { const rx = -this.viewDir.z, rz = this.viewDir.x; for (const c of this.traffic.cars) { const dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = Math.hypot(dx, dz); if (d > 62) continue; const vx = -Math.sin(c.yaw) * c.v - pl.vel.x, vz = -Math.cos(c.yaw) * c.v - pl.vel.z; near.push({ d, v: Math.abs(c.v), pan: clamp((dx * rx + dz * rz) / Math.max(6, d), -1, 1) * 0.8, rv: d > 1 ? (vx * dx + vz * dz) / d : 0 }); } for (const c of this.live?.near || []) { const dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = Math.hypot(dx, dz); if (d < 62) near.push({ d, v: Math.abs(c.sp), pan: clamp((dx * rx + dz * rz) / Math.max(6, d), -1, 1) * 0.8, rv: 0 }); } near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, 4); }
    this.audio.update(dt, { snd: ph.M.snd, pop: ph.M.pop, sport: ph.M.snd > 1.02, side: this.hearSide(pl, cam), boat: this.state === 'driving' ? this.marine.sound() : null, ph: this.state === 'driving' ? this.show.ph || ph : null, far: this.show.ph ? 1 : this.onFoot ? clamp01(1.05 - pl.pos.distanceTo(cam.position) / 26) ** 2 : 1, skid: pl.skid || 0, spin: pl.spin || 0, dust: pl.dust || 0, wet: G.uWet.value, rain: this.weather.cur.rain, wind: this.weather.cur.wind, cockpit: pl.cockpit.group.visible || !!this.show.seat, wipe: this.state === 'driving' && pl.cockpit.group.visible ? pl.screen.voice : null, shelter: this.weather.shelter, horn: this.input.horn && this.state === 'driving', city: this.city, sea: this.sea, nature: this.nature, night: G.uNight.value, near }); { const q = this.audio.popped; if (q) { this.audio.popped = 0; if (this.state === 'driving' && !this.show.ph && !this.onFoot && (this.audio.bang > 1.4 || (this.audio.bang > 0.9 && q > 0.5))) this.flames.fire(pl.model, clamp01(q * (this.audio.bang > 2.5 ? 1.1 : 0.75))); } this.flames.update(dt); }
  }
  draw() {
    if ((this.state === 'menu' || this.state === 'exit') && this.intro.skip(this.frame)) return; const r = this.renderer; r.info.reset(); if (this.state === 'garage') { this.garage.render(this.pipe); return; } if (this.state === 'style') { this.closet.render(this.pipe); return; } if (this.state === 'exit') return; if (this.state === 'photo') { this.photo.render(); return; }
    { const t = performance.now(), dt = Math.min(0.1, (t - (this.drawn || t)) / 1000) || 0.016, m = this.player.mirrors; this.drawn = t; const S = this.scene; /* a mirror has already worked out where everything stands */ S.matrixWorldAutoUpdate = !m.render(this.camera, dt); this.pipe.render(S, this.camera); S.matrixWorldAutoUpdate = true; m.overlay(); }
  }
}
export { VEHICLE_ORDER };
