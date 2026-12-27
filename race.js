// Street races: real routes, rivals on the racing line, countdown, laps, nitro, gates, arrows on the road and the results.
import * as THREE from './lib/three.module.js';
import { ground, surface, wallGrid, near, secAt } from './terrain.js';
import { SPEC } from './drive.js';
import { strike, touch, mass, inertia } from './ram.js';
import { fresh } from './tyres.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = 4, LINE = 60;
const store = { get: k => { try { return JSON.parse(localStorage.getItem('kyiv-race') || '{}')[k]; } catch { return null; } }, set: (k, v) => { try { const o = JSON.parse(localStorage.getItem('kyiv-race') || '{}'); o[k] = v; localStorage.setItem('kyiv-race', JSON.stringify(o)); } catch { } } };
export const clock = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(1).padStart(4, '0').replace('.', ','); };
let LIST = null;
export async function races() { if (LIST) return LIST; const r = await fetch('./o/races.json'); if (!r.ok) throw new Error('races'); const l = await r.json(); for (const e of l) { e.p = e.p.map(v => v / 10); let L = 0; for (let i = 2; i < e.p.length; i += 2) L += hyp(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]); e.L = L; e.km = (L * e.laps / 1000).toFixed(1).replace('.', ','); } return LIST = l; }
export const best = n => store.get(n);

/** evenly spaced, smoothed line with headings, bend and the speed a good driver holds */
export function course(r) {
  const p = r.p, S = [0]; for (let i = 2; i < p.length; i += 2) S.push(S[S.length - 1] + hyp(p[i] - p[i - 2], p[i + 1] - p[i - 1])); const L0 = S[S.length - 1], n = Math.floor(L0 / STEP), X = new Float32Array(n), Z = new Float32Array(n), up = new Uint8Array(n);
  for (let i = 0, k = 0; i < n; i++) { const s = i * L0 / n; while (S[k + 1] < s) k++; const t = (s - S[k]) / (S[k + 1] - S[k] || 1); X[i] = p[k * 2] + (p[k * 2 + 2] - p[k * 2]) * t; Z[i] = p[k * 2 + 1] + (p[k * 2 + 3] - p[k * 2 + 1]) * t; up[i] = r.b.some(b => s > b[0] - 6 && s < b[1] + 6) ? 1 : 0; }
  const at = i => r.loop ? (i % n + n) % n : clamp(i, 0, n - 1), W = [.06, .12, .2, .24, .2, .12, .06];
  for (let k = 0; k < 2; k++) { const A = X.slice(), B = Z.slice(); for (let i = 0; i < n; i++) { if (!r.loop && (i < 3 || i > n - 4)) continue; let x = 0, z = 0; for (let j = -3; j < 4; j++) { const w = W[j + 3], q = at(i + j); x += A[q] * w; z += B[q] * w; } X[i] = x; Z[i] = z; } }
  const a = new Float32Array(n), c = new Float32Array(n), v = new Float32Array(n), h = L0 / n; for (let i = 0; i < n; i++) { const p0 = at(i - 1), p1 = at(i + 1); a[i] = Math.atan2(X[p1] - X[p0], Z[p1] - Z[p0]); }
  for (let i = 0; i < n; i++) { let m = 0; for (let j = -1; j < 2; j++) m += wrap(a[at(i + j + 1)] - a[at(i + j - 1)]); c[i] = m / 3 / (2 * h); v[i] = Math.min(90, Math.sqrt(11.5 / Math.max(Math.abs(c[i]), 1e-4))); }
  for (let k = 0; k < (r.loop ? 2 : 1); k++) for (let i = n - 1; i >= 0; i--) { const q = at(i + 1); v[i] = Math.min(v[i], Math.sqrt(v[q] * v[q] + 2 * 9.5 * h)); }
  return { n, h, X, Z, a, c, v, up, at, L: L0, loop: r.loop, /** place at distance s, o metres to the left */
    pos(s, o, t) { const f = s / h, i = Math.floor(f), k = f - i, A = at(i), B = at(i + 1), da = wrap(a[B] - a[A]); t.a = a[A] + da * k; t.x = X[A] + (X[B] - X[A]) * k + Math.cos(t.a) * o; t.z = Z[A] + (Z[B] - Z[A]) * k - Math.sin(t.a) * o; t.c = c[A]; t.v = v[A]; t.up = up[A]; t.i = A; return t; } };
}
/** height of the road there: on bridges the deck, elsewhere the ground */
export function road(x, z, up, y) { const g = ground(x, z); if (!up) return surface(x, z, y ?? g); for (let h = 26; h > .5; h -= 1.4) { const q = surface(x, z, g + h); if (q > g + .4) return q; } return g; }

const NAMES = ['Остап', 'Мавка', 'Тарас', 'Леся', 'Богдан', 'Соломія', 'Назар'], KINDS = ['hellcat', 'c203', 'sedan', 'suv', 'hatch'], COL = ['#c8201d', '#1f5fd0', '#e9e6df', '#f2b417', '#1f8f52', '#7a3fc4', '#ef6c1a'], T = {}, V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), HID = new THREE.Matrix4().makeScale(0, 0, 0);
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** the flat yellow arrow that floats over the player's car and points along the route */
export function pointer() {
  const s = new THREE.Shape([[0, .66], [-.46, -.06], [-.17, .02], [-.17, -.5], [.17, -.5], [.17, .02], [.46, -.06]].map(p => new THREE.Vector2(...p))), m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffd23e', emissive: '#c98a00', emissiveIntensity: .55, roughness: .4, side: THREE.DoubleSide })); m.material.userData.dry = true; m.frustumCulled = false; return m;
}
/** turns it smoothly toward (x, z), h metres above the car; it leans toward the camera so that it reads from behind */
export function aim(m, S, x, z, h) { const a = Math.atan2(x - S.x, z - S.z); m.da = (m.da ?? a) + wrap(a - (m.da ?? a)) * .15; m.position.set(S.x, S.y + h, S.z); m.rotation.set(-.5 * Math.cos(wrap(m.da - S.yaw)), m.da, 0, 'YXZ'); }
export class Race {
  /** ui: element for the panels; say(text): hint; beep(f, dur) */
  constructor(scene, gar, life, S, ui) {
    Object.assign(this, { scene, gar, life, S, ui, on: false, state: '', riv: [], nitro: 1 }); this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    const arrow = paint(128, 128, (c, w) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(8, 104); c.lineTo(64, 30); c.lineTo(120, 104); c.lineTo(120, 66); c.lineTo(64, -8 + 0); c.lineTo(8, 66); c.closePath(); c.fill(); });
    const q = new THREE.PlaneGeometry(3, 2.2); q.rotateX(-Math.PI / 2); q.rotateY(Math.PI); this.arr = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ map: arrow, transparent: true, opacity: .62, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 24); this.arr.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(72).fill(1), 3); this.arr.renderOrder = 2;
    const sign = paint(256, 128, (c, w, h) => { c.fillStyle = '#c3141b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const x = 18 + i * 78; c.beginPath(); c.moveTo(x, 12); c.lineTo(x + 34, 12); c.lineTo(x + 68, 64); c.lineTo(x + 34, 116); c.lineTo(x, 116); c.lineTo(x + 34, 64); c.closePath(); c.fill(); } }); this.sign = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: sign, side: THREE.DoubleSide, roughness: .5, emissive: '#fff', emissiveMap: sign, emissiveIntensity: .25 }), 18);
    this.post = new THREE.InstancedMesh(new THREE.BoxGeometry(.09, 1.7, .09), new THREE.MeshStandardMaterial({ color: '#555b60', roughness: .6 }), 18); for (const m of [this.arr, this.sign, this.post]) { m.frustumCulled = false; this.g.add(m); }
    const beam = paint(4, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.95)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    this.beam = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 15, 14, 1, true).translate(0, 7.5, 0), new THREE.MeshBasicMaterial({ map: beam, color: '#ffd23e', transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; this.g.add(m); return m; });
    this.arch = this.gate(); this.g.add(this.arch); this.dir = pointer(); this.g.add(this.dir);
    this.fl = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.ConeGeometry(.085, 1, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: '#58b4ff', transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), k = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); k.scale.set(.5, .5, .55); m.add(k); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
  }
  gate() {
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: '#2b3036', metalness: .7, roughness: .4 }), ban = t => new THREE.MeshStandardMaterial({ map: paint(1024, 128, (c, w, h) => { c.fillStyle = '#0f1720'; c.fillRect(0, 0, w, h); for (let i = 0; i < 64; i++) for (let j = 0; j < 8; j++) if ((i < 14 || i > 49) && (i + j) % 2) { c.fillStyle = '#fff'; c.fillRect(i * 16, j * 16, 16, 16); } c.fillStyle = '#ffd23e'; c.font = '800 92px "Golos Text",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h / 2 + 6); }), roughness: .7, emissive: '#fff', emissiveIntensity: 0 });
    this.bS = ban('СТАРТ'); this.bF = ban('ФІНІШ'); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.5, 6.6, .5), steel); m.position.set(s, 3.3, 0); m.castShadow = true; g.add(m); } const b = this.ban = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, .3), this.bS); b.position.y = 6.2; b.castShadow = true; g.add(b); return g;
  }
  put(e, s, o) { this.C.pos(s, o, T); Object.assign(e, { x: T.x, z: T.z, a: T.a, v: 0, d: s, o, oT: o, y: road(T.x, T.z, T.up) }); return e; }
  /** the grid: r = race, the player's vehicle already in gar.me; co = a race with friends: { id, slot, col, mates() }, held until everyone has loaded */
  start(r, co = null) {
    this.stop(true); this.co = co; this.hold = !!co; this.told = false; const C = this.C = course(r); this.r = r; this.on = true; this.g.visible = true; this.state = 'count'; this.t = -4.2; this.time = 0; this.laps = r.laps; this.goal = r.loop ? C.L * r.laps : C.L - LINE - 45; this.nitro = 1; this.res = []; this.gone = 0; this.lapT = 0; this.lapN = 1; this.bl = null; this.shown = '';
    const top = SPEC[this.gar.me.kind].top; for (let i = 0; i < (co ? 0 : 5); i++) { const e = this.gar.make(KINDS[i % KINDS.length], COL[(i * 3 + r.n.length) % COL.length], ''); e.home = true; e.moved = true; e.rival = true; e.nm = NAMES[(i + r.n.length) % NAMES.length]; e.sk = [1.02, .985, .95, .915, .88][i]; e.top = Math.min(top * .97, 92) * (.93 + .07 * e.sk); e.wob = i * 2.1; this.put(e, LINE - 6 - i * 7.5, i % 2 ? -1.9 : 1.9); e.d0 = e.d; e.fin = 0; e.off = [0, 0, 0]; e.hit = 0; e.f.on[0] = 1; this.gar.list.push(e); this.gar.pose(e); this.riv.push(e); }
    const S = this.S, me = this.gar.me, slot = co ? co.slot : 5; this.put(me, LINE - 6 - slot * 7.5, slot % 2 ? -1.9 : 1.9); this.place(me); this.pi = this.C.at(Math.floor(me.d / C.h)); this.prog = me.d - LINE; this.life.traffic.cap = Math.round(this.life.traffic.v.length * .45); this.clear(S.x, S.z);
    // boards at the outside of sharp bends
    this.bends = []; for (let i = 0, l = -99; i < C.n; i++) if (Math.abs(C.c[i]) > .018 && Math.abs(C.c[i]) >= Math.abs(C.c[C.at(i - 1)]) && Math.abs(C.c[i]) >= Math.abs(C.c[C.at(i + 1)]) && i - l > 7) { l = i; for (const k of [-1, 1, 3]) this.bends.push([C.at(i + k), Math.sign(C.c[i])]); }
    this.dir.da = undefined; this.away = 0; this.draw(true); this.hud();
  }
  place(e) { Object.assign(this.S, { x: e.x, z: e.z, y: e.y, yaw: e.a, v: 0, sp: 0, steer: 0 }); e.t = fresh(); e.v = 0; e.ram = null; this.gar.pose(e); }
  clear(x, z) { for (const v of this.life.traffic.v) if (hyp(v.x - x, v.z - z) < 130) this.life.traffic.take(v); }
  stop(keep) { for (const e of this.riv) { const i = this.gar.list.indexOf(e); if (i >= 0) this.gar.list.splice(i, 1); e.ram = null; e.f.dispose(); } this.riv = []; this.on = false; this.hold = false; this.state = ''; this.g.visible = false; this.life.traffic.cap = 1e9; for (const f of this.fl) f.visible = false; if (!keep) this.ui.close(); }
  /** back on the road where the player left it */
  reset() { if (this.state !== 'go') return; const e = this.gar.me; this.put(e, this.pi * this.C.h, 0); this.place(e); this.clear(e.x, e.z); this.ui.snap(); }
  /** what the pedals may do now */
  gate_(I) { if (this.state === 'count') return { ...I, gas: 0, brake: 1, hand: 1, st: 0, back: false }; if (this.state === 'end') return { ...I, gas: 0, brake: .5, back: false }; return I; }
  /** nitro works in every drive: want = button held */
  boost(want, dt, gas) { const t = this.gar.me.t, use = want && gas > .1 && this.nitro > .02 && !this.dry && this.state !== 'count' && !this.gar.me.bus; if (this.nitro <= .03) this.dry = 1; if (this.nitro > .16 || !want) this.dry = 0; this.nitro = clamp(this.nitro + (use ? -dt / 3.6 : dt * (.035 + (t.drift > .5 && Math.abs(t.vl) > 3 ? .16 : 0))), 0, 1); return this.using = use ? 1 : 0; }
  flames(time) { const e = this.gar.me; for (let i = 0; i < 2; i++) { const f = this.fl[i]; f.visible = !!(e && this.using); if (!f.visible) continue; const l = .75 + .35 * Math.sin(time * 71 + i * 2) + .2 * Math.sin(time * 133); f.matrixAutoUpdate = false; f.matrix.copy(e.M).multiply(M.compose(V.set((i ? 1 : -1) * e.D.w * .52, .33, e.D.b - .02), Q.identity(), new THREE.Vector3(1, 1, l))); f.matrixWorldNeedsUpdate = true; } }
  step(dt, cam, time) {
    this.flames(time); if (!this.on) return; const C = this.C, S = this.S, p0 = this.t; if (!this.hold) this.t += dt;
    if (this.state === 'count') { const k = Math.ceil(-this.t); if (k !== Math.ceil(-p0) && k <= 3) { if (k > 0) { this.ui.big(String(k)); this.ui.beep(440, .16); } } if (this.t >= 0) { this.state = 'go'; this.ui.big('Старт!'); this.ui.beep(880, .5); } }
    if (this.state !== 'count') this.time += dt;
    // the player on the line
    if (this.state === 'go') {
      let b = 1e9, bi = this.pi; for (let j = -20; j <= 45; j++) { const i = C.at(this.pi + j), d = hyp(C.X[i] - S.x, C.Z[i] - S.z) + Math.max(0, Math.abs(j) - 12) * .4; if (d < b) { b = d; bi = i; } } this.away = hyp(C.X[bi] - S.x, C.Z[bi] - S.z); let di = bi - this.pi; if (C.loop) { if (di < -C.n / 2) di += C.n; if (di > C.n / 2) di -= C.n; }
      if (this.away < 38) { this.pi = bi; this.prog += di * C.h; } const back = S.v > 6 && Math.cos(S.yaw - C.a[bi]) < -.4; this.wrong = back ? (this.wrong || 0) + dt : 0;
      const msg = this.away > 38 ? 'far' : this.wrong > .8 ? 'back' : ''; if (msg !== this.shown) { this.shown = msg; this.ui.warn(msg === 'far' ? 'Ви з’їхали з траси' : msg ? 'Ви їдете назад' : ''); }
      if (C.loop) { const l = Math.floor(Math.max(0, this.prog) / C.L) + 1; if (l > this.lapN && l <= this.laps) { const t = this.time - this.lapT; this.bl = Math.min(this.bl ?? 1e9, t); this.lapT = this.time; this.lapN = l; this.ui.big(l === this.laps ? 'Останнє коло' : 'Коло ' + l); this.ui.beep(660, .2); } }
      if (this.prog >= this.goal) this.finish();
    }
    for (const e of this.riv) this.rival(e, dt); this.draw(); if ((this.hT = (this.hT || 0) + dt) > .1) { this.hT = 0; this.hud(); }
  }
  rival(e, dt) {
    const C = this.C, S = this.S, dist = hyp(e.x - S.x, e.z - S.z), shown = dist < 460; let prog = e.d - LINE;
    if (this.state === 'count') { if (shown) this.gar.pose(e, 1); return; }
    if (e.ram) {                                             // knocked loose: slides, then finds the road again
      e.hit += dt; const b = e.ram, v = hyp(b.vx, b.vz); if (e.hit < .55 || (v > 7 && e.hit < 2.6)) return; let q = 1e9, bi = 0; const i0 = Math.floor(e.d / C.h); for (let j = -14; j < 26; j++) { const i = C.at(i0 + j), d = hyp(C.X[i] - e.x, C.Z[i] - e.z); if (d < q) { q = d; bi = j; } }
      e.d = (i0 + bi) * C.h; C.pos(e.d, 0, T); e.o = clamp((e.x - T.x) * Math.cos(T.a) - (e.z - T.z) * Math.sin(T.a), -4, 4); e.oT = e.o * .5; C.pos(e.d, e.o, T); e.off = [e.x - T.x, e.z - T.z, wrap(e.a - T.a)]; e.v = clamp(b.vx * Math.sin(T.a) + b.vz * Math.cos(T.a), 0, 40); e.ram = null; e.hit = 0; prog = e.d - LINE;
    }
    C.pos(e.d + e.v * .25, 0, T); const gap = prog - this.prog, band = this.state === 'go' ? clamp(1 - gap / 900, .82, 1.16) : 1; let go = Math.min(T.v * e.sk * clamp(band, .9, 1.1), e.top * band) * (this.gar.ice ? .88 : 1), brake = this.gar.ice ? 6 : 11; if (e.fin) go = Math.min(go, 16);
    if (shown) {                                             // look ahead for cars and pick a side
      const s = Math.sin(e.a), k = Math.cos(e.a), reach = 9 + e.v * 1.15; let bl = null; const see = (x, z, v, w) => { const dx = x - e.x, dz = z - e.z, f = dx * s + dz * k, l = dx * k - dz * s; if (f > 1 && f < reach && Math.abs(l) < 2 + w && v < e.v + 1 && (!bl || f < bl.f)) bl = { f, l, v, w }; };
      for (const o of this.gar.around()) if (o !== e && Math.abs(o.x - e.x) < 90 && Math.abs(o.z - e.z) < 90) see(o.x, o.z, (o.vm || o.rival ? o.v : 0) * (Math.cos(o.a - e.a)), o.bus ? 1.4 : .95); see(S.x, S.z, S.v, .95);
      if (bl) { const L = e.o + bl.l, a = L + 2.2 + bl.w, b = L - 2.2 - bl.w, A = Math.abs(a) < 6.4, B = Math.abs(b) < 6.4; e.oT = A && (!B || Math.abs(a - e.o) < Math.abs(b - e.o)) ? a : B ? b : e.oT; if (Math.abs(e.oT - e.o) > .8 && bl.f < 7 + (e.v - bl.v) * .7) go = Math.min(go, Math.max(bl.v, 6)); e.keep = .8; } else if ((e.keep = (e.keep || 0) - dt) < 0) e.oT = clamp(-T.c * 90, -2.6, 2.6) * -1 + Math.sin(this.time * .3 + e.wob) * .9;
      for (const o of this.gar.around()) { if (o === e || o.ram || Math.abs(o.x - e.x) > 9 || Math.abs(o.z - e.z) > 9) continue; const [hl, hw] = this.gar.ram.dims(o); for (const q of [1.5, 0, -1.5]) { const t = touch(e.x + s * q, e.z + k * q, e.D.w, o, hl, hw); if (!t) continue; if (o.rival) { e.o += clamp(t.nx * k - t.nz * s, -1, 1) * t.d; if (t.nx * s + t.nz * k < -.6) e.v = Math.min(e.v, o.v * .96); } else if (e.v > 4) { const m = mass(e.kind) * 1.4, A = { x: e.x, z: e.z, vx: s * e.v, vz: k * e.v, w: 0, m, I: inertia(m, 2.3, .9) }, b = this.gar.ram.body(o), n = strike(A, b, t.px, t.pz, t.nx, t.nz); if (n > 1) { this.gar.ram.feel(b, n, t.px, t.pz, e.y); e.v = Math.max(e.v * .72, A.vx * s + A.vz * k); } this.gar.ram.show(b); } break; } }
    }
    const acc = (SPEC[e.kind].acc * .62 + 2.6) * (1 - .8 * clamp(e.v / e.top, 0, 1) ** 2); e.v += clamp(go - e.v, -brake * dt, acc * dt); e.v = Math.max(0, e.v); e.d += e.v * dt; if (!C.loop) e.d = Math.min(e.d, C.L - 2); const w = (e.o0 = e.o, clamp((e.oT - e.o) * 2.2, -1, 1) * Math.min(5, .5 + e.v * .16)); e.o += w * dt; if (!e.fin && e.d - LINE >= this.goal) { e.fin = this.time; this.res.push({ n: e.nm, t: this.time, k: e.kind }); }
    if (!shown) { C.pos(e.d, 0, T); e.x = T.x; e.z = T.z; e.a = T.a; e.y = null; return; }
    const f = Math.exp(-dt * 2.6); for (let i = 0; i < 3; i++) e.off[i] *= f; C.pos(e.d, e.o, T); const slip = clamp(T.c * e.v * e.v * .016, -.3, .3), pa = e.a; e.x = T.x + e.off[0]; e.z = T.z + e.off[1]; if (e.y === null) { e.y = road(e.x, e.z, T.up); e.a = T.a; } const want = T.a + e.off[2] + slip + Math.atan2(w, Math.max(e.v, 6)) * .8; e.a += wrap(want - e.a) * Math.min(1, dt * 9); e.lean = clamp(-T.c * e.v * e.v * .0036, -.045, .045) * -1; e.f.steer[0] = clamp(T.c * 2.8 * 1.3 - slip * .6 + w * .02, -.5, .5); if (Math.abs(road(e.x, e.z, T.up, e.y) - e.y) > 2) e.y = road(e.x, e.z, T.up); this.gar.pose(e, Math.min(1, dt * 22)); void pa;
  }
  rank() { let n = 1; if (this.co) { for (const m of this.co.mates()) if (!m.out && (m.fin ? this.state !== 'end' || m.fin < this.ft : m.prog > this.prog)) n++; return n; } for (const e of this.riv) if (e.fin || e.d - LINE > this.prog) n++; return n; }
  /** the table of a race with friends; those still on the way have no time yet */
  table() { return [{ n: 'Ви', t: this.ft, me: 1, k: this.gar.me?.kind }, ...this.co.mates().map(m => ({ n: m.nm, t: m.fin || null, out: m.out, k: m.kind, p: m.prog }))].sort((a, b) => (a.t ?? 1e9 - (a.p || 0)) - (b.t ?? 1e9 - (b.p || 0))); }
  show() { const l = this.co ? this.table() : this.res; this.told = true; this.ui.results(this.r, l.findIndex(e => e.me) + 1, l, this.rec, this.bl, this.co); }
  finish() {
    const place = this.rank(); this.state = 'end'; this.ft = this.time; this.res.push({ n: 'Ви', t: this.time, me: 1, k: this.gar.me.kind }); for (const e of this.riv) if (!e.fin) { const left = this.goal - (e.d - LINE), v = Math.max(12, (e.d - e.d0) / this.time); this.res.push({ n: e.nm, t: this.time + left / v, k: e.kind }); e.fin = this.time; } this.res.sort((a, b) => a.t - b.t);
    const old = store.get(this.r.n), rec = !old || this.time < old.t; store.set(this.r.n, { t: Math.min(this.time, old?.t ?? 1e9), p: this.co ? old?.p ?? 9 : Math.min(place, old?.p ?? 9) }); this.rec = rec; this.ui.big(place === 1 ? 'Перемога!' : place + ' місце'); this.ui.beep(place === 1 ? 1047 : 523, .8); this.ui.warn(''); setTimeout(() => this.on && this.state === 'end' && this.show(), 1700);
  }
  hud() { this.ui.hud({ place: this.state === 'end' && !this.co ? this.res.findIndex(r => r.me) + 1 : this.rank(), of: this.co ? 1 + this.co.mates().length : 6, lap: this.C.loop ? Math.min(this.lapN, this.laps) + '/' + this.laps : '', time: clock(this.time), k: clamp(this.prog / this.goal, 0, 1), me: this.co?.col, riv: this.co ? this.co.mates().filter(m => !m.out).map(m => [clamp(m.prog / this.goal, 0, 1), m.col]) : this.riv.map(e => [clamp((e.d - LINE) / this.goal, 0, 1), '#' + e.f.color(0).replace?.('#', '')]), left: Math.max(0, this.goal - this.prog) }); }
  draw(all) {
    { const C = this.C, S = this.S, i = C.at(this.pi + (this.away > 38 ? 0 : Math.max(2, Math.round((16 + (S.sp || 0) * .55) / C.h)))); aim(this.dir, S, C.X[i], C.Z[i], this.gar.me?.bus ? 3.9 : 2.5); this.dir.visible = this.state !== 'end' && this.ui.arrow(); }
    const C = this.C, S = this.S, now = this.pi, n = this.arr.count = this.arr.instanceMatrix.count, col = new THREE.Color(), every = 3; let k = 0; for (let j = Math.ceil((now + 3) / every); k < n; j++, k++) { const i = j * every; if (!C.loop && i >= C.n - 12) { this.arr.setMatrixAt(k, HID); continue; } const q = C.at(i), x = C.X[q], z = C.Z[q], y = road(x, z, C.up[q], C.up[q] ? undefined : S.y); const over = (S.sp || 0) - Math.sqrt(C.v[q] ** 2 + 2 * 9 * Math.max(0, (i - now) * C.h - 4)); M.compose(V.set(x, y + .06, z), Q.setFromEuler(E.set(-Math.atan2(ground(x + Math.sin(C.a[q]) * 2, z + Math.cos(C.a[q]) * 2) - ground(x, z), 2) * (C.up[q] ? 0 : 1), C.a[q], 0, 'YXZ')), ONE); this.arr.setMatrixAt(k, M); this.arr.setColorAt(k, over > 6 ? col.set('#ff3b30') : over > -2 ? col.set('#ffc62e') : col.set('#36d1ff')); } this.arr.instanceMatrix.needsUpdate = this.arr.instanceColor.needsUpdate = true;
    if (!all && (this.dn = (this.dn || 0) + 1) % 25) return;
    let m = 0; const N = this.sign.instanceMatrix.count, left = this.bends.map(b => [((b[0] - now) % C.n + C.n) % C.n, b]).filter(b => b[0] < 130).sort((a, b) => a[0] - b[0]); for (const [, [i, s]] of left) { if (m >= N) break; const a = C.a[i], o = -s * 8.5; let x = C.X[i] + Math.cos(a) * o, z = C.Z[i] - Math.sin(a) * o; if (!secAt(x, z)?.ready || C.up[i] || wallGrid.at(x, z).some(w => near(w, x, z).d < 1)) continue; const y = ground(x, z), A = a + s * Math.PI / 2 * .55 + Math.PI; M.compose(V.set(x, y + 1.9, z), Q.setFromEuler(E.set(0, A, 0)), new THREE.Vector3(s > 0 ? -1 : 1, 1, 1)); this.sign.setMatrixAt(m, M); M.compose(V.set(x, y + .7, z), Q, ONE); this.post.setMatrixAt(m, M); m++; } this.sign.count = this.post.count = m; this.sign.instanceMatrix.needsUpdate = this.post.instanceMatrix.needsUpdate = true;
    // light columns at the next checkpoint, the arch at the line
    const w = 7.2, step = Math.round(600 / C.h), ci = (Math.floor(now / step) + 1) * step, q = C.at(ci); this.beam.forEach((b, j) => { const o = (j ? 1 : -1) * w, x = C.X[q] + Math.cos(C.a[q]) * o, z = C.Z[q] - Math.sin(C.a[q]) * o; b.position.set(x, road(x, z, C.up[q]) - .2, z); b.visible = C.loop || ci < C.n - 20; });
    const last = C.loop ? this.lapN === this.laps && this.prog > C.L * .3 * (this.laps > 1 ? 0 : 1) : this.prog > 300, fi = C.at(Math.round((C.loop || !last ? LINE : LINE + this.goal) / C.h)); this.ban.material = last ? this.bF : this.bS; this.arch.position.set(C.X[fi], road(C.X[fi], C.Z[fi], C.up[fi]), C.Z[fi]); this.arch.rotation.y = C.a[fi]; this.arch.children[0].position.x = -w - .6; this.arch.children[1].position.x = w + .6; this.ban.scale.x = w * 2 + 1.7;
  }
}
