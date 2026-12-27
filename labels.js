// Names in the city: street names on the road, shop signs, house plates, building names, map labels from above.
import * as THREE from './lib/three.module.js';
import { LMS } from './landmarks.js';
import { ground } from './terrain.js';
import { canvas } from './textures.js';
import { onMall } from './lm_malls.js';
import { chainOf } from './shopkit.js';

const FF = '"Exo 2","Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif';
const PAL = [['#7a2f1d', '#fff3dc'], ['#1f3f77', '#ffffff'], ['#4b2a55', '#ffe9c4'], ['#22262c', '#ffd35a'], ['#23573f', '#f2fff4'], ['#0d7a5f', '#ffffff'], ['#8a3a63', '#fff0f6'], ['#2d3a46', '#ffffff']];
const DOT = ['#e07b1f', '#2f74d8', '#8d52b8', '#c23b7a', '#4b8f3a', '#d23c3c', '#c2559a', '#5a6b7d'];
export const shorten = n => n.replace(/^вулиця /, 'вул. ').replace(/ вулиця$/, ' вул.').replace(/^проспект /, 'просп. ').replace(/ проспект$/, ' просп.').replace(/^бульвар /, 'бул. ').replace(/ бульвар$/, ' бул.').replace(/^провулок /, 'пров. ').replace(/ провулок$/, ' пров.');
const geoP = new THREE.PlaneGeometry(1, 1);
const near2 = (a, b, x, z) => (a - x) * (a - x) + (b - z) * (b - z);

export class Labels {
  constructor(scene, q) {
    this.scene = scene; this.q = q; this.cache = new Map(); this.live = new Map(); this.sprites = []; this.on = true; this.k = 1; this.C = 120; this.grid = new Map(); this.mode = ''; this.n = 0;
  }
  add(sec) {
    const data = sec.w, mine = sec.lab = new Set(), add = (t, x, z, o) => { const k = Math.floor(x / this.C) + ',' + Math.floor(z / this.C); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); o.t = t; o.x = x; o.z = z; o.id = ++this.n; o.sec = sec; mine.add(k); l.push(o); };
    for (const s of data.signs) if (!onMall(s[0] / 10, s[1] / 10)) add('sign', s[0] / 10, s[1] / 10, { a: s[2] * Math.PI / 180, w: s[3] / 10, c: s[4], s: s[5], y: s[6] / 10 });
    for (const s of data.plates) add('plate', s[0] / 10, s[1] / 10, { a: s[2] * Math.PI / 180, s: s[3] < 0 ? '' : data.names[s[3]], num: s[4], y: s[5] / 10 });
    const hand = (x, z) => LMS.some(l => Math.abs(l.x - x) < 55 && Math.abs(l.z - z) < 55 && Math.hypot(l.x - x, l.z - z) < 55);
    for (const b of data.blds) { if (hand(b[0] / 10, b[1] / 10)) continue; add('bld', b[0] / 10, b[1] / 10, { y: b[2] / 10, s: b[3], num: b[4] }); if (b.length > 5 && b[3]) add('front', b[5] / 10, b[6] / 10, { a: b[7] * Math.PI / 180, y: b[8] / 10, h: b[9] / 10, l: b[10] / 10, s: b[3] }); }
    const seen = new Map(); for (const r of sec.roadL) {                               // one label roughly every 110 m of a named street
      if (r.n < 0 || r.c > 7) continue; const p = r.p, n = p.length / 2, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1])); const L = S[n - 1]; if (L < 16) continue;
      const m = Math.max(1, Math.round(L / 120)); for (let k = 0; k < m; k++) { const at = d => { let i = 0; while (i + 2 < n && S[i + 1] < d) i++; const t = (d - S[i]) / (S[i + 1] - S[i] || 1); return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t]; }, d = L * (k + .5) / m, c = at(d), a = at(Math.max(0, d - 7)), b = at(Math.min(L, d + 7)), o = seen.get(r.n) || seen.set(r.n, []).get(r.n); if (o.some(e => near2(e[0], e[1], ...c) < 85 * 85)) continue; o.push(c); add('road', c[0], c[1], { a: Math.atan2(b[0] - a[0], b[1] - a[1]), w: r.w, s: r.nm, c: r.c }); }
    }
  }
  remove(sec) { for (const [id, l] of [...this.live]) if (l.o.sec === sec) this.drop(id); this.clearSprites(); for (const k of sec.lab || []) { const l = this.grid.get(k).filter(o => o.sec !== sec); l.length ? this.grid.set(k, l) : this.grid.delete(k); } }
  tex(key, w, h, draw) {                                      // small texture cache, oldest unused go first
    let e = this.cache.get(key); if (e) { this.cache.delete(key); this.cache.set(key, e); e.u++; return e; }
    const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; e = { t, u: 1, w, h }; this.cache.set(key, e);
    if (this.cache.size > (this.q.hi ? 420 : 200)) for (const [k, o] of this.cache) if (!o.u) { o.t.dispose(); this.cache.delete(k); if (this.cache.size <= 160) break; } return e;
  }
  fit(g, s, w, px, wt = 700) { g.font = `${wt} ${px}px ${FF}`; const m = g.measureText(s).width; if (m > w) { px = Math.max(8, px * w / m); g.font = `${wt} ${px}px ${FF}`; } return px; }
  plane(e, w, h, o, y, out) { const m = new THREE.Mesh(geoP, new THREE.MeshBasicMaterial({ map: e.t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.scale.set(w, h, 1); m.position.set(o.x + Math.sin(o.a) * out, y, o.z + Math.cos(o.a) * out); m.rotation.y = o.a; return m; }
  make(o, top, zb) {
    let e, m; const K = this.q.hi ? 1 : .7, R = v => Math.round(v);
    if (o.t === 'sign') { const h = .66, H = R(96 * K), W = R(Math.min(1024, H * o.w / h)); e = this.tex('s' + o.c + o.s + W, W, H, (g, w, h) => { const b = chainOf(o.s), [bg, fg] = b ? [b[3], b[2]] : PAL[o.c]; g.fillStyle = bg; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, h * .14); g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; this.fit(g, o.s, w - h * .5, h * .62, 800); g.fillText(o.s, w / 2, h * .54); }); m = this.plane(e, o.w, h, o, Math.max(o.y, ground(o.x + Math.sin(o.a), o.z + Math.cos(o.a)) - .4) + 3.55, .16); }
    else if (o.t === 'plate') { const st = shorten(o.s), W = o.s ? 1.7 : .8, h = .62, H = R(128 * K); e = this.tex('p' + o.s + o.num, R(H * W / h), H, (g, w, h) => { g.fillStyle = '#184a94'; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, h * .1); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = h * .035; g.beginPath(); g.roundRect(h * .06, h * .06, w - h * .12, h * .88, h * .07); g.stroke(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; if (st) { this.fit(g, st, w - h * .35, h * .3, 600); g.fillText(st, w / 2, h * .28); } this.fit(g, o.num, w - h * .3, h * (st ? .48 : .6), 800); g.fillText(o.num, w / 2, h * (st ? .68 : .53)); }); m = this.plane(e, W, h, o, Math.max(o.y, ground(o.x + Math.sin(o.a), o.z + Math.cos(o.a)) - .3) + 2.55, .14); }
    else if (o.t === 'front') { const h = .95, w0 = Math.max(2.4, Math.min(o.l - .8, o.s.length * .5 + .8)), H = R(112 * K), W = R(Math.min(1400, H * w0 / h)); if (o.l < 4) return null; e = this.tex('f' + o.s + W, W, H, (g, w, h) => { g.fillStyle = 'rgba(28,24,20,.86)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9b45a'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#f6dc9a'; g.textAlign = 'center'; g.textBaseline = 'middle'; this.fit(g, o.s, w - h * .5, h * .56, 700); g.fillText(o.s, w / 2, h * .54); }); m = this.plane(e, w0, h, o, o.y + Math.max(4.7, o.h - 1.5), .2); }
    else if (o.t === 'road') {
      const s = shorten(o.s), two = !top && s.length > 13 && s.includes(' '); let ln = [s]; if (two) { const w = s.split(' '); let b = 1, bd = 99; for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < bd) { bd = d; b = i; } } ln = [w.slice(0, b).join(' '), w.slice(b).join(' ')]; }
      const H = R(88 * K), W0 = Math.max(...ln.map(l => l.length)) * H * .58 + H * .6, W = R(Math.min(1400, W0)); e = this.tex((top ? 't' : 'r') + ln.join('|'), W, H * ln.length, (g, w) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; ln.forEach((l, i) => { this.fit(g, l, w - H * .3, H * .74, 800); if (top) { g.strokeStyle = 'rgba(16,24,36,.85)'; g.lineWidth = H * .16; g.strokeText(l, w / 2, H * (i + .53)); } g.fillStyle = top ? '#fff' : 'rgba(250,250,244,.9)'; g.fillText(l, w / 2, H * (i + .53)); }); });
      let len, wid, dir = o.a; if (top) { wid = 2.6 * zb; len = wid * W / H; dir = o.a; } else { len = Math.min(Math.max(2.4, o.w * .62), W / H * 1.15, 11); wid = len * H * ln.length / W * 2.6; dir = o.a + Math.PI / 2; }   // along the street from above, across the lane for the rider
      const N = top ? 12 : 4, tx = Math.sin(dir), tz = Math.cos(dir), ux = tz, uz = -tx, p = [], uv = [], ix = []; for (let j = 0; j <= 2; j++) for (let i = 0; i <= N; i++) { const a = (i / N - .5) * len, b = (j / 2 - .5) * wid, x = o.x + tx * a + ux * b, z = o.z + tz * a + uz * b; p.push(x, ground(x, z) + (top ? .35 : .07), z); uv.push(i / N, j / 2); if (i < N && j < 2) { const k = j * (N + 1) + i; ix.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeBoundingSphere(); m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: e.t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.userData = { ux, uz, flip: false }; m.renderOrder = 1;
    }
    if (!m) return null; m.userData.e = e; m.updateMatrix(); m.matrixAutoUpdate = false; this.scene.add(m); return m;
  }
  drop(id) { const l = this.live.get(id); if (l.m) { this.scene.remove(l.m); l.m.userData.e.u--; l.m.material.dispose(); if (l.o.t === 'road') l.m.geometry.dispose(); } this.live.delete(id); }
  around(x, z, r, f) { const c = this.C; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) for (const o of this.grid.get(i + ',' + j) || []) { const d = near2(o.x, o.z, x, z); if (d < r * r) f(o, Math.sqrt(d)); } }
  update(x, z, cam, top, zoom, W, H, n = 5) {
    const zb = top ? Math.min(6, Math.max(1, Math.round(zoom * 2.4))) : 0, md = top ? 't' + zb : 'r'; if (md !== this.mode) { this.mode = md; for (const [id, l] of [...this.live]) if (l.o.t === 'road') this.drop(id); }
    if (!this.on) { for (const id of [...this.live.keys()]) this.drop(id); this.clearSprites(); return 0; }
    const hi = this.q.hi, r = top ? { road: Math.min(900, 190 + 200 * zoom), sign: zoom < .7 ? 70 : 0, plate: 0, front: 0 } : hi ? { road: 170, sign: 105, plate: 62, front: 170 } : { road: 130, sign: 70, plate: 42, front: 120 }, want = [];
    for (const [id, l] of [...this.live]) if (Math.sqrt(near2(l.o.x, l.o.z, x, z)) > (r[l.o.t] || 0) + 25) this.drop(id);
    this.around(x, z, Math.max(...Object.values(r)), (o, d) => { if (d < (r[o.t] || 0) && !this.live.has(o.id) && !(o.t === 'sign' && this.skip?.(o))) want.push([d, o]); }); want.sort((a, b) => a[0] - b[0]); for (const [, o] of want.slice(0, n)) this.live.set(o.id, { o, m: this.make(o, top, zb) });
    const fw = cam.getWorldDirection(new THREE.Vector3()); if (Math.abs(fw.y) > .97) fw.set(0, 1, 0).applyQuaternion(cam.quaternion);
    for (const { o, m } of this.live.values()) if (o.t === 'road' && m) { const flip = m.userData.ux * fw.x + m.userData.uz * fw.z < 0; if (flip !== m.userData.flip) { m.userData.flip = flip; const a = m.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, 1 - a.getX(i), 1 - a.getY(i)); a.needsUpdate = true; } }
    if (top) this.mapLabels(x, z, cam, zoom, W, H); else this.clearSprites(); return want.length - n;
  }
  clearSprites() { for (const s of this.sprites) { this.scene.remove(s); s.userData.e.u--; s.material.dispose(); } this.sprites = []; }
  mapLabels(x, z, cam, zoom, W, H) {                           // screen-space decluttered names over the roofs
    const c = [], v = new THREE.Vector3(), rad = Math.min(620, 110 + 170 * zoom), f = 2 * Math.tan(cam.fov * Math.PI / 360) / H; this.around(x, z, rad, (o, d) => { if (o.t === 'bld' && (o.s || zoom < 1.7) || o.t === 'sign' && zoom < 1.3) c.push([(o.t === 'bld' && o.s ? 0 : o.t === 'sign' ? 90 : 160) + d, o]); }); c.sort((a, b) => a[0] - b[0]);
    const used = [], next = [], old = new Map(this.sprites.map(s => [s.userData.id, s])), max = this.q.hi ? 75 : 38;
    for (const [, o] of c) { if (next.length >= max) break; const y = o.t === 'sign' ? o.y + 5 : o.y + 2; v.set(o.x, y, o.z).project(cam); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue; const s = o.t === 'sign' ? o.s : o.s || o.num, px = o.s ? (this.q.hi ? 21 : 18) : 17, w = s.length * px * .55 + px * (o.t === 'sign' ? 1.5 : .8), X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H; if (used.some(u => Math.abs(u[0] - X) < (u[2] + w) / 2 + 4 && Math.abs(u[1] - Y) < (u[3] + px) / 2 + 3)) continue; used.push([X, Y, w, px]);
      let sp = old.get(o.id); if (sp) old.delete(o.id); else { const D = 2, e = this.tex('m' + o.t + (o.c ?? '') + s, Math.round(w * D), px * D, (g, w, h) => { const dot = o.t === 'sign'; g.fillStyle = dot ? 'rgba(255,255,255,.93)' : o.s ? 'rgba(20,34,54,.88)' : 'rgba(24,74,148,.92)'; g.beginPath(); g.roundRect(0, 0, w, h, h * .28); g.fill(); if (dot) { g.fillStyle = DOT[o.c]; g.beginPath(); g.arc(h * .52, h / 2, h * .25, 0, 7); g.fill(); } g.fillStyle = dot ? '#1a2430' : '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; const l = dot ? h * .9 : h * .3; this.fit(g, s, w - l - h * .3, h * .7, 600); g.fillText(s, l + (w - l - h * .3) / 2, h * .54); }); sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.t, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false })); sp.position.set(o.x, y, o.z); sp.renderOrder = 5; sp.userData = { id: o.id, e, w, px }; this.scene.add(sp); }
      sp.scale.set(sp.userData.w * f, sp.userData.px * f, 1); next.push(sp); }
    for (const s of old.values()) { this.scene.remove(s); s.userData.e.u--; s.material.dispose(); } this.sprites = next;
  }
}
