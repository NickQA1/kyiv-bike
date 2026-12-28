// Trees, street furniture, traffic, walkers.
import * as THREE from './lib/three.module.js';
import { onRail } from './rails.js';
import { world, dec, hash, ground, waterAt, surface, nearestRoad, beside, underDeck, inRoad, wallGrid, near as near_, levels, deckY } from './terrain.js';
import { buildTrees } from './trees.js';
import { Fleet } from './cars.js';
import { Crowd } from './people.js';
import { U, hook } from './city.js';
import { parkKit, parkLists, blooms } from './outdoors.js';
import { bumper, struck, tumble, pose } from './knock.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
// merge boxes/cylinders with vertex colours into one geometry
export function merge(list) {
  const p = [], n = [], c = [], ix = []; for (const [g0, col, m] of list) { const g = g0.index ? g0 : g0, k = p.length / 3; if (m) g.applyMatrix4(m); const a = g.attributes.position, b = g.attributes.normal; COL.set(col); for (let i = 0; i < a.count; i++) { p.push(a.getX(i), a.getY(i), a.getZ(i)); n.push(b.getX(i), b.getY(i), b.getZ(i)); c.push(COL.r, COL.g, COL.b); } if (g.index) for (const i of g.index.array) ix.push(i + k); else for (let i = 0; i < a.count; i++) ix.push(i + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
export const T = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s), Sp = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);

let cells = [], own = null, scn = null;                      // distance-culled instance groups, made on first sight
function chunked(geo, mat, list, size, max, min = 0, shadow = false) {
  const m = new Map(), O = world.frame; for (const e of list) { const k = Math.floor((e.x - O[0]) / size) + ',' + Math.floor((e.z - O[1]) / size); (m.get(k) || m.set(k, []).get(k)).push(e); }
  for (const [k, l] of m) { const [i, j] = k.split(',').map(Number); cells.push({ own, on: false, im: null, l, geo, mat, shadow, x: O[0] + (i + .5) * size, z: O[1] + (j + .5) * size, max, min, r: size * .5 }); }
}
function born(c) { const l = c.l, im = c.im = new THREE.InstancedMesh(c.geo, c.mat, l.length); l.forEach((e, q) => { M4.compose(P.set(e.x, e.y, e.z), Q.setFromAxisAngle(UP, e.a || 0), S.set(e.s || 1, e.h || e.s || 1, e.s || 1)); im.setMatrixAt(q, M4); if (e.c) im.setColorAt(q, COL.set(e.c)); }); im.computeBoundingSphere(); im.castShadow = c.shadow; im.receiveShadow = false; im.matrixAutoUpdate = false; }
const kill = c => { if (c.on) scn.remove(c.im); c.on = false; if (c.im) { c.im.dispose(); c.im = null; } };
export function cull(x, z, k) { blooms(U.uSnow.value < .5); for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z); const v = d < c.max * k + c.r && d >= (c.min ? c.min * k + c.r : 0); if (v !== c.on) { if (v && !c.im) born(c); c.on = v; scn[v ? 'add' : 'remove'](c.im); } else if (!v && c.im && d > c.max * k + 260) kill(c); } }
const drop = o => { const s = o instanceof Set ? o : new Set([o]); cells = cells.filter(c => { if (!s.has(c.own)) return true; kill(c); return false; }); };

// Trees: mapped ones plus woods and parks filled in from a 4 m mask, 80 m cell by cell around the camera.
export class Woods {
  constructor(q) { this.q = q; this.c = new Map(); }
  add(s) { const t = dec(s.w.trees), m = s.tr = new Map(); for (let i = 0; i < t.length; i += 2) { const k = Math.min(45, Math.floor((t[i] - s.x0) / 80)) + ',' + Math.min(45, Math.floor((t[i + 1] - s.z0) / 80)); (m.get(k) || m.set(k, []).get(k)).push(t[i], t[i + 1], 0); } }
  remove(s) { const d = new Set(); for (const [k, c] of this.c) if (c.s === s) { d.add(c); this.c.delete(k); } drop(d); }
  list(s, i, j) { const o = (s.tr.get(i + ',' + j) || []).slice(), M = s.TM, D = [0, 16 / 75, 16 / 200, 16 / 185, 16 / 105], n0 = o.length, u = this.q.hi ? 1 : .6; for (let b = 0; b < 20; b++) for (let a = 0; a < 20; a++) { const m = M[(j * 20 + b) * 920 + i * 20 + a]; if (!m) continue; const x = s.x0 + i * 80 + a * 4, z = s.z0 + j * 80 + b * 4; if (hash(x, z) > D[m] * u) continue; const X = x + .4 + 3.2 * hash(x + 1, z), Z = z + .4 + 3.2 * hash(x, z + 1); let ok = true; for (let q = 0; q < n0 && ok; q += 3) ok = Math.abs(o[q] - X) + Math.abs(o[q + 1] - Z) > 4; if (ok) o.push(X, Z, 1); } const c = []; for (let q = 0; q < o.length; q += 3) if (inRoad(o[q], o[q + 1], .35) <= 0 && !onRail(o[q], o[q + 1], 2.4)) c.push(o[q], o[q + 1], o[q + 2]); return c; }
  update(x, z, n) {
    const R = this.q.treeFar + 40, want = []; for (const [k, c] of this.c) if (Math.hypot(c.x - x, c.z - z) > R + 220) { (this.dead ??= new Set()).add(c); this.c.delete(k); } if (this.dead?.size) { drop(this.dead); this.dead.clear(); }
    for (const s of world.secs) { if (!s.tr || x < s.x0 - R || x > s.x0 + 3680 + R || z < s.z0 - R || z > s.z0 + 3680 + R) continue; const i0 = Math.max(0, Math.floor((x - R - s.x0) / 80)), i1 = Math.min(45, Math.floor((x + R - s.x0) / 80)), j0 = Math.max(0, Math.floor((z - R - s.z0) / 80)), j1 = Math.min(45, Math.floor((z + R - s.z0) / 80)); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = s.id + ',' + i + ',' + j; if (this.c.has(k)) continue; const X = s.x0 + i * 80 + 40, Z = s.z0 + j * 80 + 40, d = Math.hypot(X - x, Z - z); if (d < R) want.push([d, k, s, i, j, X, Z]); } }
    if (want.length > n) want.sort((a, b) => a[0] - b[0]); for (const [, k, s, i, j, X, Z] of want.slice(0, n)) { const c = { s, x: X, z: Z }; this.c.set(k, c); const l = this.list(s, i, j); if (l.length) { own = c; buildTrees(l, this.q, chunked); } } return want.length - n;
  }
}

let F = null;
function kits() {
  const DK = '#2b3330', WD = '#8a6742'; F = { mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }) };
  F.lamp = merge([[Cy(.13, .2, .8), DK, T(0, .4, 0)], [Cy(.05, .085, 6, 8), DK, T(0, 3.4, 0)], [B(.07, .07, 1.5), DK, T(0, 6.2, .5)], [B(.05, .05, .9), DK, T(0, 5.9, .35, -.7)], [Cy(.2, .1, .16, 10), DK, T(0, 6.22, 1.2)], [Sp(.17), '#fff3d8', T(0, 6.06, 1.2)]]);
  F.post = merge([[B(.34, 1.02, .34), '#a39c93', T(0, .51, 0)], [B(.42, .1, .42), '#b5aea4', T(0, 1.05, 0)]]);
  F.quay = merge([[Cy(.17, .24, .5, 10), DK, T(0, .25, 0)], [Cy(.1, .15, .3, 10), DK, T(0, .65, 0)], [Cy(.045, .075, 3, 8), DK, T(0, 2.2, 0)], [Sp(.09), DK, T(0, 3.2, 0)], [B(1.1, .05, .05), DK, T(0, 3.35, 0)], ...[-.5, .5].flatMap(x => [[Cy(.03, .03, .24, 6), DK, T(x, 3.46, 0)], [Sp(.17, 12, 9), '#fff6e2', T(x, 3.72, 0)]]), [Cy(.035, .035, .6, 6), DK, T(0, 3.8, 0)], [Sp(.2, 12, 9), '#fff6e2', T(0, 4.2, 0)]]);
  F.bench = merge([...[-.18, -.02, .14].map(z => [B(1.8, .05, .12), WD, T(0, .46, z)]), [B(1.8, .1, .04), WD, T(0, .66, -.27, -.2)], [B(1.8, .1, .04), WD, T(0, .82, -.31, -.2)], [B(.07, .46, .45), DK, T(-.75, .23, 0)], [B(.07, .46, .45), DK, T(.75, .23, 0)]]);
  F.bin = merge([[Cy(.22, .18, .8, 10), '#3b4a45', T(0, .45, 0)], [Cy(.25, .25, .06, 10), DK, T(0, .87, 0)]]);
  F.signal = merge([[Cy(.06, .08, 3.2), DK, T(0, 1.6, 0)], [B(.32, .95, .26), '#1b1f1e', T(0, 3, .12)], [Sp(.1), '#ff4a3a', T(0, 3.3, .24)], [Sp(.1), '#6b5320', T(0, 3, .24)], [Sp(.1), '#1e5a33', T(0, 2.7, .24)]]);
  F.stop = merge([[B(4, .1, 1.6), '#2f5fa8', T(0, 2.5, 0)], [B(3.8, 2.1, .05), '#9fb8bd', T(0, 1.35, -.7)], [B(.08, 2.5, .08), DK, T(-1.9, 1.25, .6)], [B(.08, 2.5, .08), DK, T(1.9, 1.25, .6)], [B(2.6, .08, .4), WD, T(0, .5, -.4)], [B(1, 2, .1), '#e8e4da', T(2.05, 1.3, 0, 0, Math.PI / 2)]]);
  F.glow = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying float f;void main(){vec4 v=modelViewMatrix*vec4(position,1.);f=exp(-length(v)*.0022);gl_Position=projectionMatrix*v;gl_PointSize=clamp(1100./-v.z,2.5,90.);}', fragmentShader: 'uniform float uNight;varying float f;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-r,0.),2.6)+smoothstep(.22,.1,r);gl_FragColor=vec4(vec3(1.,.74,.42)*a*uNight*f,1.);}' });
}
export function* furnish(s, q) {
  if (!F) kits(); const w = s.w, set = a => { own = s; return a; }, pts = function* (a) { const o = []; for (let i = 0; i < a.length; i += 2) { const x = a[i] / 10, z = a[i + 1] / 10, r = nearestRoad(x, z, 24); o.push({ x, z, y: ground(x, z), a: r ? Math.atan2(r.px - x, r.pz - z) : 0 }); if (i % 600 === 598) yield; } return o; };
  for (const [k, g] of [['lamps', .55], ['signal', .5], ['bench', .7], ['bin', .5], ['stop', 1.3]]) { const a = w[k], o = []; for (let i = 0; i < a.length; i += 2) { const p = beside(a[i] / 10, a[i + 1] / 10, g); if (p && waterAt(p[0], p[1]) < ground(p[0], p[1]) + .1 && !(k === 'lamps' && underDeck(p[0], p[1], 7.5))) o.push(Math.round(p[0] * 10), Math.round(p[1] * 10)); if (i % 300 === 298) yield; } w[k] = o; }       // nothing stands on the carriageway
  const pk = w.grn ? parkLists(s, q, beside) : null; yield; if (pk) { for (const [k, g, m, sh] of parkKit()) if (pk[k]?.length) { set(); chunked(g.g, g.m, pk[k], 80, m * (q.hi ? 1 : .55), g.min ? g.min * (q.hi ? 1 : .55) : 0, sh); } yield; }
  const lamps = yield* pts(w.lamps); set(); chunked(F.lamp, F.mat, lamps, 80, q.prop, 0, true); yield;
  set(); chunked(F.post, F.mat, s.qpost, 80, q.prop * 1.6); chunked(F.quay, F.mat, s.qlamp.filter(l => !l.p), 80, q.prop * 1.5, 0, true); chunked(F.bench, F.mat, s.qbench.map(b => ({ ...b, a: b.a })), 80, q.prop * .8, 0, true); const nl = lamps.length;
  const gl = new Float32Array((nl + s.qlamp.length) * 3); s.qlamp.forEach((l, i) => { gl.set([l.x, l.y + (l.p ? 3.62 : 3.95), l.z], (nl + i) * 3); }); lamps.forEach((l, i) => { gl[i * 3] = l.x + Math.sin(l.a) * 1.2; gl[i * 3 + 1] = l.y + 6.05; gl[i * 3 + 2] = l.z + Math.cos(l.a) * 1.2; }); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(gl, 3)); s.glow = new THREE.Points(pg, F.glow); s.glow.frustumCulled = false; s.glow.visible = U.uNight.value > .01; scn.add(s.glow);
  for (const [k, g, m, sh] of [['bench', F.bench, .7, true], ['bin', F.bin, .6], ['signal', F.signal, 1], ['stop', F.stop, 1]]) { const l = yield* pts(w[k]); set(); chunked(g, F.mat, l, 80, q.prop * m, 0, !!sh); yield; }
}

// ---------- moving things
const track = p => { const s = [0]; for (let i = 2; i < p.length; i += 2) s.push(s[s.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return { p, s, L: s[s.length - 1] }; };
export function along(t, d, o) { let a = 0, b = t.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; t.s[m] > d ? b = m : a = m; } const k = Math.min(1, Math.max(0, (d - t.s[a]) / (t.s[b] - t.s[a] || 1))), dx = t.p[b * 2] - t.p[a * 2], dz = t.p[b * 2 + 1] - t.p[a * 2 + 1]; o.x = t.p[a * 2] + dx * k; o.z = t.p[a * 2 + 1] + dz * k; o.a = Math.atan2(dx, dz); return o; }
export { track }; const NIL = { p: [0, -3e4, 0, -3e4 + .01], s: [0, .01], L: .01, b: [0, 0, 0, 0] };
const box = t => { const p = t.p; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.min(b, p[i + 1]); c = Math.max(c, p[i]); d = Math.max(d, p[i + 1]); } t.b = [a, b, c, d]; return t; }, close = (tr, me, r) => tr.filter(t => me.x > t.b[0] - r && me.x < t.b[2] + r && me.z > t.b[1] - r && me.z < t.b[3] + r);
const DIR = new THREE.Vector3(0, 0, 1);
export class Traffic {
  constructor(scene, q) {
    this.cap = 1e9; this.vs = 1; this.tr = world.secs.flatMap(s => s.cars); this.near = this.tr; this.n = 0; const n = q.cars; this.v = []; this.f = new Fleet(scene, q, n, undefined, U);
    for (let i = 0; i < n; i++) { const t = NIL, k = this.f.kind(i); this.v.push({ i, t, d: hash(i, 1) * t.L, v: 0, vm: 7 + hash(i, 2) * 4, bus: k === 'bus' || k === 'trolley', x: 0, z: 0, a: 0, y: null }); }
  }
  take(v) { v.ram = null; v.t = NIL; v.d = v.v = 0; v.x = 0; v.z = -3e4; v.y = 0; this.f.set(v.i, M4, false); }
  /** levels of a line, worked out once and again when more of the city has loaded */
  lay(t) { if (t.vs !== this.vs) { const r = levels(t.L, (d, o) => along(t, d, o)); t.lv = r.lv; t.gap = r.gap; t.vs = this.vs; } return t; }
  fits(t, v) { return this.lay(t).gap > (this.f.kind(v.i) === 'trolley' ? 5.8 : v.bus ? 3.5 : 2.4); }
  /** where a line ends: a smooth curve to another line close by, or null */
  link(v, R = 9, rest = 90) {
    const t = v.t, e = along(t, t.L, {}), ux = Math.sin(e.a), uz = Math.cos(e.a); let b = null;
    for (const o of this.near) { if (e.x < o.b[0] - R || e.x > o.b[2] + R || e.z < o.b[1] - R || e.z > o.b[3] + R || o.gap !== undefined && !this.fits(o, v)) continue; const p = o.p; for (let i = 0; i + 3 < p.length; i += 2) { if (Math.min(p[i], p[i + 2]) > e.x + R || Math.max(p[i], p[i + 2]) < e.x - R || Math.min(p[i + 1], p[i + 3]) > e.z + R || Math.max(p[i + 1], p[i + 3]) < e.z - R) continue; const q = near_([p[i], p[i + 1], p[i + 2], p[i + 3]], e.x, e.z), l = o.s[i / 2 + 1] - o.s[i / 2] || 1, d = o.s[i / 2] + l * q.t, co = ((p[i + 2] - p[i]) * ux + (p[i + 3] - p[i + 1]) * uz) / l; if (q.d > R || o.L - d < rest) continue; const c = q.d + (1 - co) * 6 + Math.random(); if ((!b || c < b.c) && this.fits(o, v)) b = { c, o, d, co, D: q.d }; } }
    if (!b) return R < 40 ? this.link(v, R < 20 ? 22 : 45, 30) : this.back(t, e); const turn = b.co < .8, d1 = b.d + (turn ? 4 : 16), g = along(b.o, d1, {}), D = Math.hypot(g.x - e.x, g.z - e.z), m = turn ? Math.max(4, D * .7) : D * .35, ax = e.x + ux * m, az = e.z + uz * m, bx = g.x - Math.sin(g.a) * m, bz = g.z - Math.cos(g.a) * m, p = [];
    for (let i = 0; i <= 14; i++) { const k = i / 14, q = 1 - k; p.push(q * q * q * e.x + 3 * q * q * k * ax + 3 * q * k * k * bx + k * k * k * g.x, q * q * q * e.z + 3 * q * q * k * az + 3 * q * k * k * bz + k * k * k * g.z); } const r = track(p); r.next = [b.o, d1]; r.turn = turn; r.vs = this.vs; r.lv = undefined; r.gap = 99; return r;
  }
  /** nothing goes on from here: turn round and take the other side of the same road */
  back(t, e) {
    if (t.L < 60) return null; const p = [], n = t.p.length, w = 3.5; for (let i = n - 2; i >= 0; i -= 2) { const a = Math.max(0, i - 2), b = Math.min(n - 2, i + 2), dx = t.p[b] - t.p[a], dz = t.p[b + 1] - t.p[a + 1], l = Math.hypot(dx, dz) || 1; p.push(t.p[i] + dz / l * w, t.p[i + 1] - dx / l * w); }
    const o = track(p), g = along(o, 0, {}), ux = Math.sin(e.a) * 6, uz = Math.cos(e.a) * 6, c = []; for (let i = 0; i <= 14; i++) { const k = i / 14, q = 1 - k, A = q * q * (q + 3 * k), B = k * k * (k + 3 * q), m = 3 * q * k; c.push(A * e.x + B * g.x + m * ux, A * e.z + B * g.z + m * uz); }
    const r = track(c); r.next = [o, 0]; r.turn = true; r.vs = this.vs; r.gap = 99; return r;
  }
  /** could the player notice a vehicle appear or vanish at x, z */
  seen(x, z, me, r = Math.hypot(x - me.x, z - me.z)) { return r < 70 || r < 400 && ((x - me.x) * DIR.x + (z - me.z) * DIR.z) / r > .25; }
  update(dt, me, cam) {
    const T0 = this.near.length; if (this.n-- <= 0) { this.n = 40; this.near = close(this.tr, me, 420); } if (!this.last || Math.hypot(me.x - this.last.x, me.z - this.last.z) > 150 || !T0 && this.near.length) this.open = 30; this.last = { x: me.x, z: me.z }; this.open = Math.max(0, (this.open || 0) - 1); if (cam?.getWorldDirection) cam.getWorldDirection(DIR); const h = Math.hypot(DIR.x, DIR.z) || 1; DIR.x /= h; DIR.z /= h;
    const e = new THREE.Euler(), T_ = this.near; for (const v of this.v) { if (v.ram) continue; if (v.i >= this.cap) { if (v.z > -2e4) this.take(v); continue; }
      let go = v.vm, hold = 0; const fx = Math.sin(v.a), fz = Math.cos(v.a), look = (x, z, l, w) => { const dx = x - v.x, dz = z - v.z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (f > 0 && f < l + 9 && s < 2) { const c = Math.max(0, (f - l) * .9); if (c < go) { go = c; hold = w; } } };
      look(me.x, me.z, (v.bus ? 8.5 : 4.5) + (me.L || 0), 1); if (this.ob) for (const o of this.ob) if (Math.abs(o.x - v.x) < 26 && Math.abs(o.z - v.z) < 26) look(o.x, o.z, (v.bus ? 8.5 : 5) + (o.bus ? 6 : 2), 1);
      if (v.y === null || v.t === NIL || Math.abs(v.x - me.x) > 620 || Math.abs(v.z - me.z) > 620 || v.stuck && !this.seen(v.x, v.z, me)) { let ok = false; for (let k = 0; T_.length && k < 4; k++) { const t = T_[Math.random() * T_.length | 0], d = Math.random() * Math.max(0, t.L - 40); along(t, d, P); const r = Math.hypot(P.x - me.x, P.z - me.z); if (r < 540 && (this.open ? r > 25 : r > 120 && !this.seen(P.x, P.z, me, r)) && this.fits(t, v)) { v.t = t; v.d = d; v.v = v.vm; v.a = P.a; v.x = P.x; v.z = P.z; v.y = null; v.plan = undefined; v.stuck = false; ok = true; break; } } if (!ok) { if (!v.stuck) this.take(v); if (v.t === NIL) continue; } }
      if (!(v.w >= 5)) for (const o of this.v) if (o !== v && Math.abs(o.x - v.x) < 22 && Math.abs(o.z - v.z) < 22 && Math.cos(o.a - v.a) > .3) { if (v.i < o.i && (v.x - o.x) * Math.sin(o.a) + (v.z - o.z) * Math.cos(o.a) > 0) continue; look(o.x, o.z, (v.bus ? 8 : 4) + (o.bus ? 6.5 : 2.6), o.hold || o.stuck ? 1 : 0); }      // of two that see each other ahead the lower number goes
      v.hold = hold && go < 1; v.w = v.w >= 5 ? v.w + dt > 8 ? 0 : v.w + dt : v.v < .3 && !v.hold && !v.stuck ? (v.w || 0) + dt : 0;      // nobody blocks it for real: after 5 s it drives on for 3 s
      const left = v.t.L - v.d; if (!v.t.next && left < 34) { if (v.plan === undefined) v.plan = this.link(v); if (!v.plan) go = Math.min(go, Math.sqrt(Math.max(0, left - 1) * 4)); else if (v.plan.turn) go = Math.min(go, 3.5 + left * .3); } else if (v.t.turn) go = Math.min(go, 3.5);
      v.v += Math.max(-9 * dt, Math.min(2.4 * dt, go - v.v)); v.d += v.v * dt; if (v.d >= v.t.L) { const o = v.d - v.t.L; if (v.t.next) { v.d = v.t.next[1] + o; v.t = v.t.next[0]; v.plan = undefined; } else if (v.plan) { v.t = v.plan; v.d = o; v.plan = undefined; } else v.d = v.t.L; } v.stuck = v.plan === null && v.t.L - v.d < 3;
      along(v.t, v.d, P); let da = P.a - v.a; da = Math.atan2(Math.sin(da), Math.cos(da)); v.a += da * Math.min(1, dt * (v.t.turn ? 9 : 5)); v.x = P.x; v.z = P.z;
      const t = v.t.next ? v.t : this.lay(v.t), g = ground(v.x, v.z), id = t.lv ? t.lv[Math.round(v.d / 3)] : -1, cy = t.next ? v.y ?? g : id >= 0 ? deckY(id, v.x, v.z) ?? g : g + .9, g1 = t.lv === null ? g : surface(v.x, v.z, cy), gy = t.lv === null ? g : surface(v.x, v.z, g1 + .85);      // a deck edge up to 1.6 m high is climbed, not driven into
      if (v.y === null) v.y = gy; else { const s = (v.v * .4 + .8) * dt; v.y += Math.max(-s, Math.min(s, gy - v.y)); } const b = v.bus ? 3 : 1.4, sx = Math.sin(v.a) * b, sz = Math.cos(v.a) * b, H = (x, z) => { const y = t.lv === null ? ground(x, z) : surface(x, z, gy); return Math.abs(y - gy) < 1.3 ? y : gy; }, yf = H(v.x + sx, v.z + sz), yb = H(v.x - sx, v.z - sz);
      M4.compose(P.set(v.x, v.y + (yf + yb) / 2 - gy, v.z), Q.setFromEuler(e.set(-Math.atan2(yf - yb, 2 * b), v.a, 0, 'YXZ')), S.setScalar(1)); this.f.set(v.i, M4, true);
    } this.f.night(U.uNight.value); this.f.flush(cam);
  }
}
// (Traffic.take and Parked.take: the player drives off in that vehicle)
// Cars left along side streets: the nearest spots borrow slots of one shared fleet.
export class Parked {
  constructor(scene, q) {
    this.n = q.parked; this.q = q; this.f = new Fleet(scene, q, this.n, ['sedan', 'hatch', 'suv', 'hellcat', 'c203', 'suv', 'van', 'sedan', 'hatch', 'sedan', 'c203'], U); this.f.driver.fill(0); this.f.dark = this.f.snowy = true; this.slot = Array(this.n).fill(null); this.v = []; this.R = q.hi ? 190 : 110;
  }
  *add(sec) {
    let k = 0, n = 0; const g = new Map(), near = near_;
    for (const r of sec.roadL) { if (++n % 60 === 0) yield; if (r.c < 2 || r.c > 5 || r.w < 4) continue; const p = r.p; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; if (L < 22) continue;
      for (const s of [1, -1]) for (let t = 10; t < L - 10; t += 6.1) { k++; if (hash(k >> 2, 7) > .5 || hash(k, 8) > .72) continue; const o = r.w / 2 + .55, x = p[i] + ux * t - uz * o * s, z = p[i + 1] + uz * t + ux * o * s; if (sec.walls.at(x, z).some(w => near(w, x, z).d < 1.6)) continue; const m = nearestRoad(x, z, 12, q => q !== r && q.c < 7); if (m && m.d < m.r.w / 2 + 2.2) continue; const e = { x, z, a: Math.atan2(ux, uz) + (s > 0 ? Math.PI : 0), s: -1 }, c = Math.floor(x / 100) + ',' + Math.floor(z / 100); (g.get(c) || g.set(c, []).get(c)).push(e); } } } for (const [x, z, a] of sec.w.park || []) { const c = Math.floor(x / 100) + ',' + Math.floor(z / 100); (g.get(c) || g.set(c, []).get(c)).push({ x, z, a, s: -1 }); } sec.park = g;
  }
  update(me, cam) {
    const R = this.R, o = new THREE.Euler(); for (let i = 0; i < this.n; i++) { const e = this.slot[i]; if (e && Math.hypot(e.x - me.x, e.z - me.z) > R + 25) { e.s = -1; e.ram = null; this.slot[i] = null; this.f.set(i, M4, false); } }
    const c = [], I = Math.floor(me.x / 100), J = Math.floor(me.z / 100); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const S_ of world.secs) for (const e of S_.park?.get((I + i) + ',' + (J + j)) || []) { if (e.s >= 0 || e.gone) continue; const d = Math.hypot(e.x - me.x, e.z - me.z); if (d < R) c.push([d, e]); }
    c.sort((a, b) => a[0] - b[0]); let i = 0; for (const [, e] of c) { while (i < this.n && this.slot[i]) i++; if (i >= this.n) break; const fx = Math.sin(e.a) * 1.4, fz = Math.cos(e.a) * 1.4, y0 = ground(e.x - fx, e.z - fz), y1 = ground(e.x + fx, e.z + fz), sx = Math.cos(e.a) * .8, sz = -Math.sin(e.a) * .8; M4.compose(P.set(e.x, (y0 + y1) / 2, e.z), Q.setFromEuler(o.set(-Math.atan2(y1 - y0, 2.8), e.a, Math.atan2(ground(e.x + sx, e.z + sz) - ground(e.x - sx, e.z - sz), 1.6), 'YXZ')), S.setScalar(1)); this.f.set(i, M4, true); this.slot[i] = e; e.s = i; }
    this.v = this.slot.filter(e => e && Math.abs(e.x - me.x) < 48 && Math.abs(e.z - me.z) < 48); this.dirty = true;
  }
  take(i) { const e = this.slot[i]; e.ram = null; e.s = -1; e.gone = true; this.slot[i] = null; this.v = this.v.filter(o => o !== e); this.f.set(i, M4, false); }
  flush(cam) { this.f.night(U.uNight.value); this.f.flush(cam); }
}
export class Walkers {
  constructor(scene, q) {
    this.tr = world.secs.flatMap(s => s.walk); this.near = this.tr; this.n = 0; this.v = []; for (let i = 0; i < q.walk; i++) { const t = NIL; this.v.push({ t, d: hash(i, 2) * t.L * 2, v: hash(i, 7) < .08 ? 0 : 1 + hash(i, 3) * .6, o: (hash(i, 4) - .5) * 1.6 }); }
    this.c = new Crowd(scene, q, q.walk);
  }
  update(dt, me, cam, gar) { const hit = me.L !== undefined && dt > 0 ? bumper(me, gar) : null; if (this.n-- <= 0) { this.n = 40; this.near = close(this.tr, me, 200); } const T_ = this.near; if (!this.v[0]?.t) return; this.v.forEach((v, i) => { if (v.r) { const r = v.r; if (Math.abs(r.x - me.x) > 260 || Math.abs(r.z - me.z) > 260) { v.r = null; v.x = undefined; } else { const up = tumble(r, dt); v.x = r.x; v.z = r.z; this.c.set(i, r.x, r.y - .9, r.z, r.a, 0, true); this.c.p[i].m = pose(r, this.c.p[i].s).slice(); if (up) { v.gx = r.x; v.gz = r.z; v.ga = r.a; v.r = null; v.back = 1; } return; } } if (Math.abs(v.x - me.x) > 260 || Math.abs(v.z - me.z) > 260 || v.x === undefined) for (let k = 0; T_.length && k < 5; k++) { const t = T_[Math.random() * T_.length | 0]; if (Math.hypot(t.p[0] - me.x, t.p[1] - me.z) < 240) { v.t = t; v.d = Math.random() * t.L * 2; break; } } v.d = (v.d + v.v * dt) % (v.t.L * 2); const back = v.d > v.t.L; along(v.t, back ? 2 * v.t.L - v.d : v.d, P); const a = P.a + (back ? Math.PI : 0); let x = P.x + Math.cos(a) * v.o, z = P.z - Math.sin(a) * v.o; let a_ = a, sp = v.v; if (v.back) { const ex = x - v.gx, ez = z - v.gz, e = Math.hypot(ex, ez), st = 1.9 * dt; if (e < .3 || e > 80) v.back = 0; else { v.gx += ex / e * Math.min(e, st); v.gz += ez / e * Math.min(e, st); x = v.gx; z = v.gz; a_ = Math.atan2(ex, ez); sp = 1.9; } } v.x = x; v.z = z; if (hit) { const V = struck(v, x, z, ground(x, z), a_, hit); if (V) { v.back = 0; this.hit?.(V); this.count = (this.count || 0) + 1; } } const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), R = me.r || 1.4; if (d < R && d > .01 && !v.r) { x = me.x + dx / d * R; z = me.z + dz / d * R; } this.c.set(i, x, ground(x, z), z, a_, sp, true); }); this.c.update(U.uTime.value, cam); }
}
// sector hooks
export const paths = s => { s.cars = s.w.cars.map(c => box(track(dec(c)))); s.walk = s.w.walk.map(c => box(track(dec(c)))); s.w.cars = s.w.walk = null; };
export const retrack = l => { for (const [o, k] of [[l.traffic, 'cars'], [l.walkers, 'walk']]) { o.tr = world.secs.flatMap(s => s[k] || []); o.n = 0; o.vs = (o.vs || 0) + 1; } };
export function unfurnish(s) { drop(s); if (s.glow) { scn.remove(s.glow); s.glow.geometry.dispose(); s.glow = null; } }
export const setScene = s => { scn = s; };
export const buildLife = (scene, q) => ({ traffic: new Traffic(scene, q), parked: new Parked(scene, q), walkers: new Walkers(scene, q) });
