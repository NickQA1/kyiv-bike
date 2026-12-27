// Building kit for hand-made landmarks: a few shared materials, simple solids, windows with real recesses.
// Local axes of a landmark: x, z on the ground, y up; metres. Colours are css strings or [r,g,b] linear.
import * as THREE from './lib/three.module.js';
import { hash } from './terrain.js';
import { canvas, photo } from './textures.js';
import { U, hook, weather } from './city.js';

const cc = new Map(); export const lin = h => { if (Array.isArray(h)) return h; let c = cc.get(h); if (!c) { const q = new THREE.Color(h); cc.set(h, c = [q.r, q.g, q.b]); } return c; };
export const dim = (c, k) => lin(c).map(v => v * k);
class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.i = []; }
  v(p, n, u, c, l) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); this.c.push(c[0], c[1], c[2]); this.l.push(l); return this.p.length / 3 - 1; }
}
let M = null;
function mats() {
  if (M) return M; const c = canvas(1024), g = c.getContext('2d'); g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 300; i++) { const x = hash(i, 1) * 1024, y = hash(i, 2) * 1024, l = 60 + hash(i, 3) * 380, w = 2 + hash(i, 4) * 14, k = hash(i, 5) < .7 ? '80,74,66' : '255,255,255', G = g.createLinearGradient(0, y, 0, y + l); G.addColorStop(0, `rgba(${k},.045)`); G.addColorStop(1, `rgba(${k},0)`); g.fillStyle = G; g.fillRect(x, y, w, l); g.fillRect(x, y - 1024, w, l); }
  for (let i = 0; i < 20000; i++) { g.fillStyle = hash(i, 6) < .5 ? 'rgba(0,0,0,.04)' : 'rgba(255,255,255,.06)'; g.fillRect(hash(i, 7) * 1024, hash(i, 8) * 1024, 2, 2); }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const r = canvas(256), h = r.getContext('2d'); h.fillStyle = '#ddd'; h.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { h.fillStyle = '#8a8a8a'; h.fillRect(i * 64, 0, 3, 256); h.fillStyle = '#fff'; h.fillRect(i * 64 + 3, 0, 4, 256); } const seam = new THREE.CanvasTexture(r); seam.wrapS = seam.wrapT = THREE.RepeatWrapping; seam.colorSpace = THREE.SRGBColorSpace; seam.anisotropy = 8;
  const lamp = (m, key, k = 1) => hook(m, key, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit;varying float vL;varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=lit;vWp=(modelMatrix*vec4(position,1.)).xyz;'); }, s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;varying float vL;varying vec3 vWp;').replace('#include <opaque_fragment>', `outgoingLight+=uNight*vL*vec3(1.,.70,.38)*(${k === 1 ? '.10+diffuseColor.rgb*.75' : '.35+diffuseColor.rgb'});\n#include <opaque_fragment>`); weather(s); });
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), nv = new THREE.Vector2(.7, .7), t = 'm';
  return M = {
    wall: lamp(S({ map, normalMap: photo('n_plaster', t), normalScale: nv, roughness: .9 }), 'kw'),       // plaster, stone, concrete
    brick: lamp(S({ map: brickMap(), normalMap: photo('n_brick', t), normalScale: new THREE.Vector2(1, 1), roughness: .92 }), 'kb'),
    paint: lamp(S({ roughness: .5 }), 'kp'),                                                              // joinery, metal parts, plastic
    roof: lamp(S({ map: seam, roughness: .42, metalness: .35 }), 'kr'),                                   // standing-seam sheet
    metal: lamp(S({ roughness: .28, metalness: .9 }), 'km'),                                              // steel, titanium, bronze
    gold: lamp(S({ roughness: .2, metalness: 1 }), 'kg'),                                                 // use colour '#ffc24a'
    glass: lamp(S({ roughness: .04, envMapIntensity: 1.25 }), 'kgl', 2),                                  // opaque, reflective; colour = the dim interior
  };
}
function brickMap() { const c = canvas(512), g = c.getContext('2d'); g.fillStyle = '#b9b2aa'; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 24; r++) for (let k = -1; k < 8; k++) { const h = 512 / 24, w = 512 / 8, v = 190 + hash(r * 9 + (k + 8) % 8, 3) * 60; g.fillStyle = `rgb(${v},${v * .97},${v * .95})`; g.fillRect(k * w + (r % 2) * w / 2 + 2, r * h + 2, w - 4, h - 4); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const UV = { wall: 4, brick: 1.9, roof: 2.4 };          // metres per texture repeat

export class Kit {
  constructor(hi = true) { this.hi = hi; this.b = {}; this.s = [new THREE.Matrix4()]; this.lit = 0; this.id = 0; }
  get m() { return this.s[this.s.length - 1]; }
  // nested placement: k.at(x, y, z, angleY, () => { ... })
  at(x, y, z, a, f, sx = 1, sy = sx, sz = sx) { const q = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(sx, sy, sz)); this.s.push(this.m.clone().multiply(q)); f(); this.s.pop(); }
  matrix(q, f) { this.s.push(this.m.clone().multiply(q)); f(); this.s.pop(); }
  rnd() { return hash(++this.id, 41); }
  buf(mt) { return this.b[mt] ||= new Buf(); }
  // flat polygon (convex, any winding: give an outward hint or keep counter-clockwise seen from outside)
  poly(mt, pts, col, lit = this.lit) {
    const b = this.buf(mt), c = lin(col), v = pts.map(p => new THREE.Vector3(...p).applyMatrix4(this.m)), n = new THREE.Vector3(); for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; n.x += (p.y - q.y) * (p.z + q.z); n.y += (p.z - q.z) * (p.x + q.x); n.z += (p.x - q.x) * (p.y + q.y); } n.normalize();
    const S = UV[mt] || 1, tx = Math.abs(n.y) > .85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(n.z, 0, -n.x).normalize(), ty = new THREE.Vector3().crossVectors(n, tx), k = b.p.length / 3; for (const p of v) b.v([p.x, p.y, p.z], [n.x, n.y, n.z], [p.dot(tx) / S, p.dot(ty) / S], c, lit); for (let i = 1; i + 1 < v.length; i++) b.i.push(k, k + i, k + i + 1);
  }
  quad(mt, a, b, c, d, col, lit) { this.poly(mt, [a, b, c, d], col, lit); }
  // box centred at cx,cz standing on y
  box(mt, cx, y, cz, w, h, d, col, o = {}) { const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, Y = y + h; this.quad(mt, [x0, y, z1], [x1, y, z1], [x1, Y, z1], [x0, Y, z1], col); this.quad(mt, [x1, y, z0], [x0, y, z0], [x0, Y, z0], [x1, Y, z0], col); this.quad(mt, [x1, y, z1], [x1, y, z0], [x1, Y, z0], [x1, Y, z1], col); this.quad(mt, [x0, y, z0], [x0, y, z1], [x0, Y, z1], [x0, Y, z0], col); if (o.top !== false) this.quad(mt, [x0, Y, z1], [x1, Y, z1], [x1, Y, z0], [x0, Y, z0], o.topCol || col); if (o.bottom) this.quad(mt, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], col); }
  // vertical prism over a plan outline [[x,z],...]; top: 'flat' | false
  prism(mt, pl, y0, y1, col, o = {}) { let A = 0; for (let i = 0; i < pl.length; i++) { const p = pl[i], q = pl[(i + 1) % pl.length]; A += p[0] * q[1] - q[0] * p[1]; } const P = A > 0 ? pl.slice().reverse() : pl; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; if (!o.open || i < P.length - 1) this.quad(mt, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], col); } if (o.top !== false) this.cap(o.topMat || mt, P, y1, o.topCol || col); if (o.bottom) this.cap(mt, P, y0, col, true); }
  cap(mt, pl, y, col, down) { const V = pl.map(p => new THREE.Vector2(p[0], p[1])); for (const f of THREE.ShapeUtils.triangulateShape(V, [])) { const t = f.map(i => [pl[i][0], y, pl[i][1]]), cr = (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2]); this.poly(mt, (cr < 0) === !down ? t : t.reverse(), col); } }
  // moulding / cornice band that follows a closed plan outline, profile [[out, y], ...] bottom to top
  band(mt, pl, prof, col) { let A = 0; for (let i = 0; i < pl.length; i++) { const p = pl[i], q = pl[(i + 1) % pl.length]; A += p[0] * q[1] - q[0] * p[1]; } const P = A > 0 ? pl.slice().reverse() : pl, n = P.length, off = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], e = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }, u = e(a, p), v = e(p, b), s = [u[0] + v[0], u[1] + v[1]], w = Math.max(.4, (s[0] * s[0] + s[1] * s[1]) / 2); return [s[0] / w, s[1] / w]; }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let k = 0; k + 1 < prof.length; k++) { const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], q = (t, o, y) => [P[t][0] + off[t][0] * o, y, P[t][1] + off[t][1] * o]; this.quad(mt, q(i, o0, y0), q(j, o0, y0), q(j, o1, y1), q(i, o1, y1), col); } } }
  // body of revolution, profile [[radius, y], ...] bottom to top; smooth
  lathe(mt, cx, y, cz, prof, col, seg = 24, o = {}) { const b = this.buf(mt), c = lin(col), lit = o.lit ?? this.lit, a0 = o.from || 0, a1 = o.to ?? Math.PI * 2, nm = new THREE.Matrix3().getNormalMatrix(this.m), R = Math.max(...prof.map(p => p[0])), S = UV[mt] || 1, rows = []; prof.forEach(([r, h], k) => { const hard = o.hard, p0 = prof[Math.max(0, k - 1)], p1 = prof[Math.min(prof.length - 1, k + 1)], row = (A, B) => { const dr = B[0] - A[0], dy = B[1] - A[1], m = Math.hypot(dr, dy) || 1, t = []; for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, C = Math.cos(a), s = Math.sin(a), v = new THREE.Vector3(cx + C * r, y + h, cz + s * r).applyMatrix4(this.m), n = new THREE.Vector3(C * dy / m, -dr / m, s * dy / m).applyMatrix3(nm).normalize(); t.push(b.v([v.x, v.y, v.z], [n.x, n.y, n.z], [i / seg * Math.max(1, Math.round((a1 - a0) * R / S)), h / S], c, lit)); } return t; }; if (hard) { if (k) rows.push([row(p0, prof[k]), 1]); if (k + 1 < prof.length) rows.push([row(prof[k], p1), 0]); } else rows.push([row(p0, p1), 1]); }); for (let k = 1; k < rows.length; k++) if (rows[k][1]) { const A = rows[k - 1][0], B = rows[k][0]; for (let i = 0; i < seg; i++) b.i.push(A[i], B[i], B[i + 1], A[i], B[i + 1], A[i + 1]); } }
  // classical column: base, shaft with entasis, simple capital
  column(mt, x, y, z, r, h, col, seg = 14) { this.lathe(mt, x, y, z, [[r * 1.45, 0], [r * 1.45, r * .4], [r * 1.2, r * .75], [r, r * .95], [r * 1.02, h * .35], [r * .84, h - r * 1.5], [r * 1.05, h - r * 1.1], [r * 1.35, h - r * .45]], col, seg); this.box(mt, x, y + h - r * .45, z, r * 2.9, r * .45, r * 2.9, col); }
  // tube along a 3-D path
  tube(mt, pts, r, col, seg = 8) { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), g = new THREE.TubeGeometry(cv, Math.max(1, (pts.length - 1) * (pts.length > 2 ? 4 : 1)), r, seg); this.geo(mt, g, col); }
  // any THREE geometry (modelled around the local origin); m = optional Matrix4
  geo(mt, g, col, m) { const b = this.buf(mt), c = lin(col), k = b.p.length / 3, T = m ? this.m.clone().multiply(m) : this.m, nm = new THREE.Matrix3().getNormalMatrix(T), P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(T); const p = [v.x, v.y, v.z]; v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.v(p, [v.x, v.y, v.z], uv ? [uv.getX(i), uv.getY(i)] : [0, 0], c, this.lit); } if (g.index) for (const i of g.index.array) b.i.push(k + i); else for (let i = 0; i < P.count; i++) b.i.push(k + i); }
  // A wall from plan point A to B (outside is on the right-hand side walking from B to A, i.e. counter-clockwise seen from outside: A left, B right)
  // with openings {u, y, w, h, arch, kind:'win'|'door'|'niche', parts, rows, frame, trim, sill, depth}: u = centre along the wall
  wall(mt, A, B, y0, y1, col, ops = [], o = {}) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = -uz, nz = ux, P = (u, y, d = 0) => [A[0] + ux * u + nx * d, y, A[1] + uz * u + nz * d], xs = [...new Set([0, L, ...ops.flatMap(p => [p.u - p.w / 2, p.u + p.w / 2])].map(v => +Math.min(L, Math.max(0, v)).toFixed(3)))].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1], m = (a + b) / 2, c = ops.filter(p => m > p.u - p.w / 2 && m < p.u + p.w / 2).sort((p, q) => p.y - q.y); let y = y0; for (const p of c) { if (p.y > y + .001) this.quad(mt, P(a, y), P(b, y), P(b, p.y), P(a, p.y), col); y = Math.max(y, p.y + p.h); } if (y < y1 - .001) this.quad(mt, P(a, y), P(b, y), P(b, y1), P(a, y1), col); }
    for (const p of ops) this.opening(mt, P, p, col); }
  opening(mt, P, p, col) {
    const { u, y, w, h } = p, D = -(p.depth ?? .22), a = u - w / 2, b = u + w / 2, r = w / 2, ar = p.arch ? Math.min(r, h) : 0, sp = y + h - ar, n = this.hi ? 10 : 6, arc = d => { const q = []; for (let i = 0; i <= n; i++) { const t = Math.PI - Math.PI * i / n; q.push(P(u + Math.cos(t) * r, sp + Math.sin(t) * ar, d)); } return q; }, trim = p.trim && lin(p.trim), fr = p.frame || '#ecebe6', dark = dim(col, .82);
    if (ar) { const f = arc(0), g = arc(D); for (let i = 0; i < n; i++) { const mid = i < n / 2 ? P(a, y + h) : P(b, y + h); this.poly(mt, [f[i], f[i + 1], mid].reverse(), col); this.quad(mt, g[i], g[i + 1], f[i + 1], f[i], dark); } this.poly(mt, [f[n / 2], P(b, y + h), P(a, y + h)].reverse().reverse(), col); }
    else this.quad(mt, P(a, y + h, D), P(b, y + h, D), P(b, y + h), P(a, y + h), dark);
    this.quad(mt, P(a, y), P(a, y, D), P(a, sp, D), P(a, sp), dark); this.quad(mt, P(b, y, D), P(b, y), P(b, sp), P(b, sp, D), dark); this.quad(mt, P(a, y), P(b, y), P(b, y, D), P(a, y, D), dark);
    const back = (m, c, lit) => { if (ar) this.poly(m, [P(a, y, D), P(b, y, D), ...arc(D).reverse()], c, lit); else this.quad(m, P(a, y, D), P(b, y, D), P(b, y + h, D), P(a, y + h, D), c, lit); };
    if (p.kind === 'niche') back(mt, dim(col, .92)); else if (p.kind === 'door') { back('paint', p.color || '#4a3324'); if (this.hi) { this.rect(P, u - .03, y, u + .03, sp, D + .03, '#2a1c14'); for (const s of [-1, 1]) for (const k of [.12, .55]) this.rect(P, u + s * w * .25 - w * .16, y + h * k, u + s * w * .25 + w * .16, y + h * (k + .32), D + .025, dim(p.color || '#4a3324', 1.35)); } }
    else { const t = this.rnd(); back('glass', p.glass || (t < .55 ? [.035, .04, .045] : t < .85 ? [.16, .15, .13] : [.10, .08, .06]), this.rnd() > .5 ? .4 + this.rnd() * .6 : 0);
      if (this.hi || w > 2) { const np = p.parts ?? Math.max(1, Math.round(w / .8)), nr = p.rows ?? Math.max(1, Math.round(h / 1.5)), f = .035 + w * .012; for (let i = 0; i <= np; i++) { const x = a + w * i / np, e = i === 0 ? f : i === np ? -f : 0, top = ar ? sp + ar * Math.sqrt(Math.max(0, 1 - ((x + e - u) / r) ** 2)) : y + h; this.rect(P, x + e - f, y, x + e + f, top, D + .05, fr); } for (let j = 0; j <= nr; j++) { const Y = y + (ar && j === nr ? h - ar : h * j / nr); if (Y > sp + .01 && ar) continue; const e = j === 0 ? f : j === nr && !ar ? -f : 0; this.rect(P, a, Y + e - f, b, Y + e + f, D + .055, fr); } } }
    if (trim) { const t = p.trimW || .16, d = .07; this.slab(mt, P, a - t, y, a, sp, d, trim); this.slab(mt, P, b, y, b + t, sp, d, trim); if (ar) { const O = i => { const q = Math.PI - Math.PI * i / n; return [Math.cos(q), Math.sin(q)]; }; for (let i = 0; i < n; i++) { const [c0, s0] = O(i), [c1, s1] = O(i + 1), q = (c, s, R, d_) => P(u + c * R, sp + s * (R - r + ar), d_); this.quad(mt, q(c0, s0, r, d), q(c1, s1, r, d), q(c1, s1, r + t, d), q(c0, s0, r + t, d), trim); this.quad(mt, q(c0, s0, r + t, d), q(c1, s1, r + t, d), q(c1, s1, r + t, 0), q(c0, s0, r + t, 0), trim); } } else this.slab(mt, P, a - t, y + h, b + t, y + h + t * 1.2, d * 1.4, trim); }
    if (p.sill !== false && p.kind !== 'door') this.slab(mt, P, a - .1, y - .12, b + .1, y, .12, trim || dim(col, 1.05));
  }
  rect(P, x0, y0, x1, y1, d, col, mt = 'paint') { this.quad(mt, P(x0, y0, d), P(x1, y0, d), P(x1, y1, d), P(x0, y1, d), col); }
  slab(mt, P, x0, y0, x1, y1, d, col) { this.quad(mt, P(x0, y0, d), P(x1, y0, d), P(x1, y1, d), P(x0, y1, d), col); this.quad(mt, P(x0, y1, d), P(x1, y1, d), P(x1, y1), P(x0, y1), col); this.quad(mt, P(x0, y0), P(x1, y0), P(x1, y0, d), P(x0, y0, d), col); this.quad(mt, P(x0, y0), P(x0, y0, d), P(x0, y1, d), P(x0, y1), col); this.quad(mt, P(x1, y0, d), P(x1, y0), P(x1, y1), P(x1, y1, d), col); }
  // Orthodox cross standing on y, height h, arms along local x
  cross(x, y, z, h, mt = 'gold', col = '#ffc24a') { const t = h * .035; this.box(mt, x, y, z, t * 2, h, t * 2, col); this.box(mt, x, y + h * .66, z, h * .5, t * 2, t * 2, col); this.box(mt, x, y + h * .82, z, h * .24, t * 2, t * 2, col); this.box(mt, x, y + h * .34, z, h * .26, t * 2, t * 2, col); this.lathe(mt, x, y - h * .04, z, [[0, -h * .06], [h * .07, 0], [0, h * .07]], col, 10); }
  // baroque (pear) dome: ring radius r, height h
  pear(mt, x, y, z, r, h, col, seg = 32) { this.lathe(mt, x, y, z, [[r, 0], [r * 1.09, h * .06], [r * 1.12, h * .15], [r * 1.05, h * .27], [r * .86, h * .4], [r * .62, h * .5], [r * .42, h * .58], [r * .3, h * .66], [r * .24, h * .74]], col, seg); }
  helmet(mt, x, y, z, r, h, col, seg = 32) { this.lathe(mt, x, y, z, [[r, 0], [r * 1.02, h * .12], [r * .97, h * .3], [r * .82, h * .5], [r * .58, h * .68], [r * .3, h * .82], [r * .1, h * .93], [0, h]], col, seg); }
  get triangles() { return Object.values(this.b).reduce((s, b) => s + b.i.length / 3, 0); }
  // meshes placed in the world
  finish(x, y, z, a = 0) { const G = new THREE.Group(), ms = mats(); for (const [mt, b] of Object.entries(this.b)) { if (!b.i.length) continue; const g = new THREE.BufferGeometry(), F = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)); F('position', b.p, 3); F('normal', b.n, 3); F('uv', b.u, 2); F('color', b.c, 3); F('lit', b.l, 1); g.setIndex(b.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, ms[mt]); m.castShadow = m.receiveShadow = true; G.add(m); } G.position.set(x, y, z); G.rotation.y = a; G.updateMatrixWorld(true); G.traverse(o => { o.matrixAutoUpdate = false; }); return G; }
}
