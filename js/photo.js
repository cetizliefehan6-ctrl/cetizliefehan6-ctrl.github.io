// Photo mode: a free camera with lens, focus, exposure and film looks, plus the gallery of pictures taken.
import * as THREE from 'three';
import { L } from './config.js';
import { Pipeline } from './postfx.js';
import { POSES, strike } from './poses.js';
import { PT } from './sculpt.js';
import { clamp, damp } from './util.js';

const $ = (s, r = document) => r.querySelector(s);
// saturation, contrast, vignette, tint
export const FILMS = { none: [['Clean', 'Sade'], 1.06, 0.16, 0.52, [1, 1, 1]], vivid: [['Vivid', 'Canlı'], 1.4, 0.34, 0.5, [1, 1, 1.02]], warm: [['Golden', 'Altın'], 1.1, 0.2, 0.7, [1.13, 1.0, 0.82]], cool: [['Night blue', 'Gece mavisi'], 0.95, 0.28, 0.8, [0.86, 0.98, 1.2]], fade: [['Faded', 'Soluk'], 0.68, -0.18, 0.4, [1.06, 1.02, 0.94]], mono: [['Black and white', 'Siyah beyaz'], 0, 0.45, 0.9, [1, 1, 1]] };
const DB = 'streetdrive3d', KEEP = 12;
export class PhotoMode {
  constructor(game) { this.g = game; this.list = []; this.p = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.roll = 0; this.fov = 45; this.ev = 0; this.ap = 0; this.focus = 6; this.film = 'none'; this.mv = { x: 0, y: 0, z: 0 }; this.restore(); }
  get on() { return this.g.state === 'photo'; }
  open() {
    const g = this.g, c = g.camera; if (g.missions.active && g.missions.active.m.type !== 'photo') { g.ui.pop(L('Finish the mission first', 'Önce görevi bitir'), ''); return; } if (g.player.cockpit.group.visible) g.player.cockpit.show(false); const m = g.me; this.anchor = m.clone(); if (g.rig.cockpit && !g.onFoot) { const y = g.player.ph.yaw + 0.6; this.p.set(m.x + Math.sin(y) * 6, m.y + 1.5, m.z + Math.cos(y) * 6); this.yaw = y; this.pitch = -0.1; } else { this.p.copy(c.position); const e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ'); this.yaw = e.y; this.pitch = e.x; } this.v = this.p.clone(); this.vy = this.yaw; this.vp = this.pitch; this.roll = 0; this.fov = clamp(c.fov, 20, 75); this.vf = this.fov; this.ev = 0; this.ap = 0; this.film = 'none'; this.pose = ''; this.mood = 'calm'; this.focus = this.p.distanceTo(m); g.state = 'photo'; /* the camera is free now: everybody has to be there */ g.sight.look(c); g.traffic.render(true); g.peds.write(); g.sites.folk(0); g.audio.enable(false); g.input.release(); this.pipe = new Pipeline(g.renderer, { ...g.q, msaa: 4, ao: g.q.ao || g.quality === 'medium', ssr: g.q.ssr, dof: true }); this.pipe.setSize(innerWidth, innerHeight, g.out); g.ui.show('photo'); g.audio.ui('ok');
  }
  close() { this.pipe?.dispose(); this.pipe = null; const g = this.g; if (this.pose && this.pose !== 'lean') this.pose = ''; g.walker.fig.feel('calm'); g.rig.snap(); g.play(); }
  drag(dx, dy) { const k = this.fov / 70; this.yaw -= dx * 0.62 * k; this.pitch = clamp(this.pitch - dy * 0.62 * k, -1.5, 1.5); }
  zoom(d) { this.set('fov', clamp(this.fov * (1 + d * 1.4), 12, 100)); const i = $('#ph-fov'); if (i) { i.value = this.fov; i.parentElement.querySelector('output').textContent = this.fmt('fov'); } }
  set(k, v) { this[k] = v; }
  fmt(k) { return { fov: `${Math.round(18 / Math.tan((this.fov * Math.PI) / 360))} mm`, focus: `${this.focus.toFixed(1)} m`, ap: this.ap ? `f/${(16 / (1 + this.ap * 1.05)).toFixed(1)}` : 'f/22', ev: `${this.ev > 0 ? '+' : ''}${this.ev.toFixed(1)}`, roll: `${Math.round((this.roll * 180) / Math.PI)}°` }[k]; }
  // Focuses on whatever is under a point of the screen, given in -1..1.
  focusAt(x = 0, y = 0) { const g = this.g, c = g.camera, d = new THREE.Vector3(x, y, 0.5).unproject(c).sub(c.position).normalize(), R = g.world.R, h = g.world.physics.castRay(new R.Ray(c.position, d), 900, true); const f = d.dot(c.getWorldDirection(new THREE.Vector3())); this.focus = clamp((h ? h.timeOfImpact : 400) * f, 0.5, 400); let b = null; for (const q of g.peds.a) { const v = new THREE.Vector3(q.x, q.y + 1.2, q.z).sub(c.position), t = v.dot(d); if (t > 0 && t < this.focus && v.addScaledVector(d, -t).length() < 0.6) { this.focus = t * f; b = q; } } void b; const i = $('#ph-focus'); if (i) { i.value = Math.log2(this.focus); i.parentElement.querySelector('output').textContent = this.fmt('focus'); } if (this.ap === 0) { this.ap = 4; const a = $('#ph-ap'); if (a) { a.value = 4; a.parentElement.querySelector('output').textContent = this.fmt('ap'); } } }
  update(dt) {
    const g = this.g, k = g.input.k, w = g.input.stick, m = this.mv, sp = (g.input.shift ? 9 : 3.2) * dt; let f = (k.up ? 1 : 0) - (k.down ? 1 : 0) + w.y, s = (k.right ? 1 : 0) - (k.left ? 1 : 0) + w.x, u = (k.hand ? 1 : 0) - (k.low ? 1 : 0) + m.y; const gp = g.input.raw; if (gp) { f -= gp.ly0; s += gp.lx0; u += gp.up; this.drag(gp.lx * dt * 2, gp.ly * dt * 2); } const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch); this.p.x += (-sy * cp * f + cy * s) * sp; this.p.z += (-cy * cp * f - sy * s) * sp; this.p.y += (Math.sin(this.pitch) * f + u) * sp; const d = this._d ||= new THREE.Vector3(); d.subVectors(this.p, this.anchor); if (d.length() > 60) this.p.copy(this.anchor).add(d.setLength(60)); const gy = g.world.groundAt(this.p.x, this.p.z) + 0.2; if (this.p.y < gy && this.anchor.y > gy - 3) this.p.y = gy;
    this.v.lerp(this.p, 1 - Math.exp(-dt * 9)); this.vy = damp(this.vy, this.yaw, 12, dt); this.vp = damp(this.vp, this.pitch, 12, dt); this.vf = damp(this.vf, this.fov, 10, dt); const c = g.camera; c.position.copy(this.v); c.rotation.set(this.vp, this.vy, this.roll, 'YXZ'); c.fov = this.vf; c.near = 0.08; if (c.view) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  render() {
    const g = this.g, F = this.pipe.fin, f = FILMS[this.film]; F.uExp.value = g.weather.exposure * (1 + g.weather.shelter * 0.25) * 2 ** this.ev; F.uSat.value = f[1]; F.uCon.value = f[2]; F.uVig.value = f[3]; F.uTint.value.set(...f[4]); F.uAp.value = this.ap; F.uFocus.value = this.focus; this.pipe.render(g.scene, g.camera);
  }
  // On foot the character holds a pose for the picture.
  dress(a, v) { const w = this.g.walker; if (a === 'mood') { this.mood = v; w.fig.feel(v); } else { this.pose = v; if (v === 'lean') w.lean(); else if (w.act?.at) w.stop(); } }
  figure(dt) { const w = this.g.walker, f = w.fig; if (!w.on) return; w.t += dt; if (w.act?.at) { const q = w.act; w.pos.set(...q.at); w.yaw = q.yaw; f.mesh.position.copy(w.pos); f.mesh.rotation.y = w.yaw; } f.idle(1); const k = w.act?.at ? w.act.k : this.pose; if (k) strike(f, k, POSES[k].s ? POSES[k].s * 0.5 : 1); f.show(PT.phone, !!POSES[k]?.tel); f.pose(dt, 10); }
  keep(blob, w, h) { const g = this.g; this.list.unshift({ blob, url: URL.createObjectURL(blob), w, h }); while (this.list.length > KEEP) URL.revokeObjectURL(this.list.pop().url); const d = g.save.data; d.stats.photos = (d.stats.photos || 0) + 1; if (d.stats.photos % 5 === 1) g.career.xp(15); this.store(); return this.list[0]; }
  // A tall studio picture of the character.
  async portrait(room) { const g = this.g, r = g.renderer, W = 900, H = 1200, P = new Pipeline(r, { ...g.q, msaa: 4 }), c = room.cam; r.setSize(W, H, false); P.setSize(W, H, 1); c.clearViewOffset(); c.aspect = W / H; c.fov = 26; const h = room.fig.outfit.h; c.position.set(0, 1.35 * h, -3.1); c.lookAt(0, 1.12 * h, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); room.render(P); const pr = new Promise((f) => g.canvas.toBlob(f, 'image/jpeg', 0.93)); P.dispose(); g.resize(true); const b = await pr; if (b) this.keep(b, W, H); }
  // Takes the picture straight from the frame that is on screen.
  async shoot() {
    const g = this.g; g.audio.enable(true); g.audio.click(2600, 0.3); g.audio.click(1500, 0.25); setTimeout(() => { if (this.on) g.audio.enable(false); }, 300); this.render(); const c = g.canvas; const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.93)); if (!blob) { g.ui.pop(L('The picture could not be taken', 'Fotoğraf çekilemedi'), ''); return null; } const q = this.keep(blob, c.width, c.height); const fl = $('#fade'); fl.className = 'flash'; void fl.offsetWidth; fl.classList.add('go'); g.ui.pop(L('Picture saved to your phone', 'Fotoğraf telefona kaydedildi'), ''); g.missions.photoTaken?.(g.camera); if (this.on) g.events.photoTaken(g.camera); return q;
  }
  /* ---------- gallery ---------- */
  idb(mode, fn) { return new Promise((res) => { const t0 = setTimeout(() => res(null), 2500), end = (v) => { clearTimeout(t0); res(v); }; try { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onerror = () => end(null); q.onsuccess = () => { try { const db = q.result, t = db.transaction('s', mode), r = fn(t.objectStore('s')); t.oncomplete = () => { end(r.result ?? null); db.close(); }; t.onerror = t.onabort = () => { end(null); db.close(); }; } catch { end(null); } }; } catch { end(null); } }); }
  store() { return this.idb('readwrite', (s) => s.put(this.list.map((q) => ({ blob: q.blob, w: q.w, h: q.h })), 'photos')); }
  async restore() { const l = await this.idb('readonly', (s) => s.get('photos')); if (Array.isArray(l)) for (const q of l.slice(0, KEEP)) if (q?.blob instanceof Blob && !this.list.some((o) => o.blob === q.blob)) this.list.push({ blob: q.blob, url: URL.createObjectURL(q.blob), w: +q.w || 0, h: +q.h || 0 }); }
  view(i) { this.vi = i; this.g.ui.photoView(this.list[i], i); }
  remove(i) { const q = this.list.splice(i, 1)[0]; if (q) URL.revokeObjectURL(q.url); this.store(); }
  // Hands the picture to the device: through the page host when it offers downloads, otherwise as an ordinary link.
  async save(i) {
    const q = this.list[i], n = `street-drive-${i + 1}.jpg`, ui = this.g.ui; if (!q) return; const ok = () => ui.pop2(L('Picture saved', 'Fotoğraf kaydedildi')), no = () => ui.pop2(L('Not saved. You can also hold the picture to keep it.', 'Kaydedilmedi. Resme basılı tutarak da saklayabilirsin.')); if (window.claude?.use) { try { const d = await Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 4000))]); if (d) { await d.save({ filename: n, data: q.blob }); ok(); return; } } catch { no(); return; } no(); return; } const a = document.createElement('a'); a.href = q.url; a.download = n; document.body.append(a); a.click(); a.remove(); ok();
  }
}
