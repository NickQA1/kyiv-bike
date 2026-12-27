// Bridges: textured decks, real glass panels, railings, steel and supports.
import * as THREE from './lib/three.module.js';
import { world, ground, hash, surface, inRoad, railed, SKIRT, SKIRT_H } from './terrain.js';
import { canvas } from './textures.js';
import { U, hook, weather } from './city.js';

const DEG = Math.PI / 180;
function grain(g, w, h, n, a) { for (let i = 0; i < n; i++) { const v = hash(i, 1) < .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${a * hash(i, 4)})`; const s = 1 + hash(i, 5) * 2.4; g.fillRect(hash(i, 2) * w, hash(i, 3) * h, s, s); } }
function tex(w, h, draw, srgb = true) { const c = canvas(w, h), g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
// u runs across the strip, v along the bridge, 8 m per repeat
const bikeSign = (g, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = 'rgba(245,245,240,.92)'; g.lineWidth = 3.4; g.lineCap = g.lineJoin = 'round'; for (const k of [-16, 16]) { g.beginPath(); g.arc(k, 10, 11, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-16, 10); g.lineTo(-6, -8); g.lineTo(11, -8); g.lineTo(0, 10); g.lineTo(-16, 10); g.moveTo(0, 10); g.lineTo(-8, -14); g.moveTo(-13, -14); g.lineTo(-3, -14); g.moveTo(16, 10); g.lineTo(9, -17); g.lineTo(16, -18); g.stroke(); g.restore(); };
const T = {
  walk: () => tex(256, 1024, (g, w, h) => { g.fillStyle = '#a7a8a5'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { g.fillStyle = `rgba(${hash(x, y) < .5 ? '255,255,255' : '40,40,45'},${.03 + hash(y, x) * .05})`; g.fillRect(x * 128, y * 256, 128, 256); } grain(g, w, h, 26000, .2); g.strokeStyle = 'rgba(50,52,55,.75)'; g.lineWidth = 3; for (let y = 0; y <= 1024; y += 256) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = 'rgba(70,74,78,.9)'; for (let y = 0; y < 1024; y += 128) for (const x of [10, w - 14]) g.fillRect(x, y + 60, 5, 5); }),
  cycle: () => tex(256, 1024, (g, w, h) => { g.fillStyle = '#8d5148'; g.fillRect(0, 0, w, h); grain(g, w, h, 30000, .22); g.fillStyle = 'rgba(240,240,234,.92)'; g.fillRect(4, 0, 9, h); g.fillRect(w - 13, 0, 9, h); bikeSign(g, 128, 300, 2.5); g.strokeStyle = 'rgba(40,24,22,.55)'; g.lineWidth = 3; for (const y of [2, 512]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }),
  foot: () => tex(512, 1024, (g, w, h) => { g.fillStyle = '#98938a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) { g.fillStyle = `rgba(${hash(y, 7) < .5 ? '255,245,230' : '30,28,26'},${.04 + hash(y, 8) * .07})`; g.fillRect(0, y * 64, w, 64); } grain(g, w, h, 40000, .22); g.fillStyle = 'rgba(38,36,34,.7)'; for (let y = 0; y < 1024; y += 128) g.fillRect(0, y, w, 4); g.fillStyle = 'rgba(60,56,52,.35)'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h); }),
  steel: () => tex(128, 512, (g, w, h) => { g.fillStyle = '#d6dadb'; g.fillRect(0, 0, w, h); grain(g, w, h, 5000, .08); g.fillStyle = 'rgba(70,78,84,.5)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 256, w, 2); g.fillStyle = 'rgba(80,88,94,.6)'; for (let y = 16; y < h; y += 32) for (const x of [8, 116]) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 100, w, 28); }),
  conc: () => tex(128, 512, (g, w, h) => { g.fillStyle = '#b3b0a8'; g.fillRect(0, 0, w, h); grain(g, w, h, 14000, .2); g.fillStyle = 'rgba(60,58,54,.35)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 256, w, 2); }),
};

class Rib {                                                  // one mesh per bridge and material
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  v(p, n, u, v) { this.p.push(...p); this.n.push(...n); this.u.push(u, v); return this.p.length / 3 - 1; }
  quad(a, b, c, d, n, uv) { const k = [a, b, c, d].map((p, i) => this.v(p, n, uv[i][0], uv[i][1])); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  // oriented box between two points: half width w, half height h
  bar(a, b, w, h) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1; d.divideScalar(L); const s = Math.abs(d.y) > .98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(d.z, 0, -d.x).normalize(), t = new THREE.Vector3().crossVectors(d, s), P = (q, i, j) => [q[0] + s.x * w * i + t.x * h * j, q[1] + s.y * w * i + t.y * h * j, q[2] + s.z * w * i + t.z * h * j]; for (const [i, j, k, l] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { const n = [(i + k) / 2, (j + l) / 2], N = [s.x * n[0] + t.x * n[1], s.y * n[0] + t.y * n[1], s.z * n[0] + t.z * n[1]]; this.quad(P(a, i, j), P(a, k, l), P(b, k, l), P(b, i, j), N, [[0, 0], [1, 0], [1, L / 4], [0, L / 4]]); } }
  mesh(mat, sh) { if (!this.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = sh; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}

/** carriageway: n lanes, w metres between the kerbs; one-way or split by a double line */
const ROADS = {}; function road(n, w, ow) {
  const k = n + (ow ? 'o' : 't'); return ROADS[k] ??= tex(1024, 1024, (g, W, h) => { const m = W / w; g.fillStyle = '#626264'; g.fillRect(0, 0, W, h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${hash(i, 3) < .5 ? '20,20,22' : '150,148,144'},${.03 + hash(i, 5) * .05})`; g.fillRect(hash(i, 1) * W, hash(i, 2) * h, 60 + hash(i, 6) * 240, 80 + hash(i, 7) * 300); } grain(g, W, h, 90000, .2);
    const e = .35, L = (w - 2 * e) / n; g.fillStyle = 'rgba(26,26,28,.13)'; for (let i = 0; i < n; i++) for (const q of [.27, .73]) g.fillRect((e + L * (i + q) - .22) * m, 0, .44 * m, h); g.fillStyle = 'rgba(236,236,228,.9)'; const line = (x, y0, y1) => g.fillRect((x - .07) * m, y0 * h, .14 * m, (y1 - y0) * h); line(e - .12, 0, 1); line(w - e + .12, 0, 1); for (let i = 1; i < n; i++) { const x = e + L * i; if (!ow && n > 2 && i * 2 === n) { line(x - .14, 0, 1); line(x + .14, 0, 1); } else line(x, .1, .56); } g.strokeStyle = 'rgba(24,24,26,.5)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { let x = hash(i, 11) * W, y = hash(i, 12) * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += (hash(i, j + 20) - .5) * 60, y += 18 + hash(i, j + 40) * 30); g.stroke(); } });
}
let M = null; function mats() {
  const D = THREE.DoubleSide, lam = (map, way) => hook(new THREE.MeshStandardMaterial({ roughness: .75, map, side: D }), way ? 'deckr' : 'deck', null, s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;'); weather(s, way); }); M = {}; for (const k in T) M[k] = lam(T[k]());
  M.lam = lam; M.joint = new THREE.MeshStandardMaterial({ color: '#2c2e31', roughness: .5, metalness: .5 });
  M.floor = new THREE.MeshPhongMaterial({ color: '#a9d3da', specular: '#dff0f8', shininess: 70, transparent: true, opacity: .46, side: D, depthWrite: false });
  M.pane = new THREE.MeshPhongMaterial({ color: '#b9d8dc', specular: '#e8f4fa', shininess: 120, transparent: true, opacity: .24, side: D, depthWrite: false });
  M.led = hook(new THREE.MeshStandardMaterial({ roughness: .75, color: '#e9edee', side: D }), 'led', null, s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <opaque_fragment>', 'outgoingLight+=vec3(.55,.78,1.)*uNight*1.6;\n#include <opaque_fragment>'); weather(s); });
}
/** a pier must not stand on a lower deck or in a carriageway */
const deckBelow = (x, z, y) => { const g = ground(x, z); if (inRoad(x, z, .5) > 0) return true; for (let h = g + 2; h < y - 3; h += 1.4) if (surface(x, z, h) > g + 1) return true; return false; };
export function buildDeck(d) {
    if (!M) mats(); const out = [];
    const n = d.y.length, P = i => [d.p[i * 2], d.y[i], d.p[i * 2 + 1]], N = [], S = [0], o = d.w / 2, R = {}, r = k => R[k] ??= new Rib(), UP = [0, 1, 0], DN = [0, -1, 0];
    for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(d.p[i * 2] - d.p[i * 2 - 2], d.p[i * 2 + 1] - d.p[i * 2 - 1]));
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), x = d.p[b * 2] - d.p[a * 2], z = d.p[b * 2 + 1] - d.p[a * 2 + 1], l = Math.hypot(x, z) || 1; N.push([z / l, -x / l]); }     // averaged side vectors: no gaps on bends
    const at = (i, s, h) => { const p = P(i), q = N[i]; return [p[0] + q[0] * s, p[1] + h, p[2] + q[1] * s]; };
    const flat = (k, s0, s1, h, nn = UP) => { for (let i = 0; i + 1 < n; i++) r(k).quad(at(i, s0, h), at(i, s1, h), at(i + 1, s1, h), at(i + 1, s0, h), nn, [[0, S[i] / 8], [1, S[i] / 8], [1, S[i + 1] / 8], [0, S[i + 1] / 8]]); };
    const wall = (k, s, h0, h1) => { for (let i = 0; i + 1 < n; i++) { const q = N[i], f = Math.sign(s) || 1; r(k).quad(at(i, s, h0), at(i, s, h1), at(i + 1, s, h1), at(i + 1, s, h0), [q[0] * f, 0, q[1] * f], [[0, S[i] / 4], [1, S[i] / 4], [1, S[i + 1] / 4], [0, S[i + 1] / 4]]); } };
    const along = (k, s, h, w, t) => { for (let i = 0; i + 1 < n; i++) r(k).bar(at(i, s, h), at(i + 1, s, h), w, t); };
    const every = (step, f) => { for (let s = step / 2, i = 0; s < S[n - 1]; s += step) { while (i + 2 < n && S[i + 1] < s) i++; const t = (s - S[i]) / (S[i + 1] - S[i] || 1), a = P(i), b = P(i + 1), q = N[i], w = N[i + 1], c = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t), e = [q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t]; f((x, h) => [c[0] + e[0] * x, c[1] + h, c[2] + e[1] * x], c, s, e); } };
    if (d.glass) {
      const g = .95; flat('cycle', -o + .12, -g, 0); flat('walk', g, o - .12, 0); flat('floor', -g, g, 0);                      // cycle lane | glass floor | pavement
      for (const s of [-g, g]) along('steel', s, -.03, .07, .06); for (const s of [-1, 1]) { along('steel', s * (o - .06), -.42, .12, .5); wall('pane', s * (o - .06), .12, 1.12); along('led', s * (o - .06), 1.17, .045, .035); }
      flat('steel', -o, -g, -.3, DN); flat('steel', g, o, -.3, DN); every(2, (q, c, s) => { r('steel').bar(q(-g, -.09), q(g, -.09), .05, .05); for (const k of [-1, 1]) r('steel').bar(q(k * (o - .06), 0), q(k * (o - .06), 1.15), .03, .03); });
      every(4, q => r('steel').bar(q(-o, -.75), q(o, -.75), .1, .14)); along('steel', 0, -1.9, .32, .3); every(8, q => { for (const k of [-1, 1]) r('steel').bar(q(0, -1.8), q(k * (o - .2), -.8), .09, .09); });
      every(36, (q, c) => { const y = ground(c[0], c[2]); if (c[1] - y > 5) for (const k of [-1, 1]) { const f = q(k * 2.6, 0); r('steel').bar([f[0], ground(f[0], f[2]) - 1, f[2]], q(k * .3, -2), .34, .34); } });
    } else {
      const car = !d.ped, kw = car ? .42 : .16, x = o - kw, n_ = Math.max(1, Math.round((2 * x - .7) / 3.5)), rd = car ? 'road' + n_ + (d.ow ? 'o' : 't') : 'foot'; if (car && !M[rd]) M[rd] = M.lam(road(n_, 2 * x, d.ow), true);
      const SL = S[n - 1], pt = (s, side, h) => { let i = 0, a = 0, b = n - 1; while (b - a > 1) { i = (a + b) >> 1; if (S[i] <= s) a = i; else b = i; } const t = Math.min(1, Math.max(0, (s - S[a]) / (S[a + 1] - S[a] || 1))), p = at(a, side, h), q = at(a + 1, side, h); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };
      const thick = (car ? 1.15 : .6), runs = [[1, d.rail[0]], [-1, d.rail[1]]], cuts = (a, b) => [a, ...S.filter(s => s > a + .05 && s < b - .05), b];
      flat(rd, -x, x, 0); flat('conc', -o, o, -thick, DN);
      for (const [f, l] of runs) {
        for (let i = 0; i + 1 < n; i++) r('conc').quad(at(i, f * x, 0), at(i, f * o, 0), at(i + 1, f * o, 0), at(i + 1, f * x, 0), UP, [[0, S[i] / 4], [.4, S[i] / 4], [.4, S[i + 1] / 4], [0, S[i + 1] / 4]]);
        wall('conc', f * o, -thick, 0);
        for (let k = 0; k < l.length; k += 2) {
          const c = cuts(Math.max(0, l[k]), Math.min(SL, l[k + 1])), A = c[0], B = c[c.length - 1]; if (B - A < 1) continue; const kh = car ? .24 : .1, xm = f * (o - kw / 2);
          for (let i = 0; i + 1 < c.length; i++) { const u = c[i], v = c[i + 1]; r('conc').bar(pt(u, xm, kh / 2), pt(v, xm, kh / 2), kw / 2, kh / 2); if (car) { r('steel').bar(pt(u, f * (o - .3), .62), pt(v, f * (o - .3), .62), .035, .15); r('conc').bar(pt(u, f * (o + .04), -.16), pt(v, f * (o + .04), -.16), .1, .2); } r('steel').bar(pt(u, f * (o - .1), 1.12), pt(v, f * (o - .1), 1.12), .05, .04); r('steel').bar(pt(u, f * (o - .1), .8), pt(v, f * (o - .1), .8), .022, .022); if (!car) for (const h of [.55, .3]) r('steel').bar(pt(u, f * (o - .1), h), pt(v, f * (o - .1), h), .022, .022); }
          const m = Math.max(1, Math.round((B - A) / 2)); for (let i = 0; i <= m; i++) { const s = A + (B - A) * i / m; r('steel').bar(pt(s, f * (o - .1), kh), pt(s, f * (o - .1), 1.12), .035, .035); if (car && i % 2 === 0) r('steel').bar(pt(s, f * (o - .26), kh), pt(s, f * (o - .26), .74), .045, .045); }
          if (car) for (const s of [A, B]) r('conc').bar(pt(s, xm, 0), pt(s, xm, .8), kw / 2 + .03, .3);           // end posts
          if (car && B - A > 60) for (let s = A + (f > 0 ? 12 : 28); s < B - 6; s += 32) { r('steel').bar(pt(s, f * (o + .12), -.3), pt(s, f * (o + .12), 7.6), .08, .08); const L_ = pt(s, f * (o - 1.6), 7.8); (d.lampP ??= []).push(L_[0], L_[1], L_[2]); r('steel').bar(pt(s, f * (o + .12), 7.6), pt(s, f * (o - 1.7), 7.9), .045, .045); r('led').bar(pt(s, f * (o - 1.2), 7.8), pt(s, f * (o - 2), 7.93), .14, .05); }
        }
      }
      const low = p => { const g = ground(p[0], p[2]), h = p[1] - g; return h > .04 && h < SKIRT_H; }, down = (p, ux, uz) => { let w = .5; for (; w < 9.2; w += .35) if (p[1] - Math.max(0, w - .3) * SKIRT <= ground(p[0] + ux * w, p[2] + uz * w)) break; return [p[0] + ux * w, p[1] - (w - .3) * SKIRT - .04, p[2] + uz * w]; };      // the slopes that surface() drives on
      for (const [f, sd] of [[1, 0], [-1, 1]]) { let a = null; const m = Math.ceil(SL / 1.5); for (let i = 0; i <= m; i++) { const s = SL * i / m, p = pt(s, f * o, 0); let b = null; if (low(p) && !railed(d, s, sd)) { const q = pt(s, 0, 0), l = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1; b = [p, down(p, (p[0] - q[0]) / l, (p[2] - q[2]) / l)]; } if (a && b) r('conc').quad(a[0], a[1], b[1], b[0], UP, [[0, 0], [1, 0], [1, .4], [0, .4]]); a = b; } }
      for (const [s, t, j] of [[0, Math.min(1, SL), 0], [SL, Math.max(SL - 1, 0), 1]]) { if (d.joint[j]) continue; const e = pt(s, 0, 0), v = pt(t, 0, 0), l = Math.hypot(e[0] - v[0], e[2] - v[2]) || 1, ux = (e[0] - v[0]) / l, uz = (e[2] - v[2]) / l; let a = null; for (let i = 0; i <= 6; i++) { const p = pt(s, -o + d.w * i / 6, 0), b = low(p) ? [p, down(p, ux, uz)] : null; if (a && b) { const u = (i - 1) / 6, w = i / 6, L = Math.hypot(b[1][0] - b[0][0], b[1][2] - b[0][2]) / 8; r(rd).quad(a[0], a[1], b[1], b[0], UP, [[u, 0], [u, L], [w, L], [w, 0]]); } a = b; } }
      if (car) { for (const s of [.3, SL - .3]) if (SL > 12) r('joint').bar(pt(s, -x, .006), pt(s, x, .006), .16, .006); for (let s = 42; s < SL - 20; s += 42) r('joint').bar(pt(s, -x, .006), pt(s, x, .006), .1, .006); }
      const gn = car ? Math.max(2, Math.round(d.w / 2.8)) : 1; for (let k = 0; k < gn; k++) { const q = gn > 1 ? -o + 1 + (d.w - 2) * k / (gn - 1) : 0; for (let i = 0; i + 1 < n; i++) if (d.y[i] - ground(d.p[i * 2], d.p[i * 2 + 1]) > 5.7) r('conc').bar(at(i, q, -thick - .45), at(i + 1, q, -thick - .45), car ? .3 : .4, .5); }
      every(28, (q, c) => { const y = ground(c[0], c[2]), h = c[1] - y; if (h < 5.2) return; const b = Math.min(o * .62, 4.2), top = c[1] - thick - .95; r('conc').bar(q(-o + .5, -thick - 1.3), q(o - .5, -thick - 1.3), .7, .38); for (const v of d.w > 7 ? [-b, b] : [0]) { const f = q(v, 0); if (deckBelow(f[0], f[2], c[1])) continue; r('conc').bar([f[0], y - (d.L > 350 ? 7 : 2), f[2]], [f[0], top - .3, f[2]], .6, .75); } });
    }
    for (const k in R) { const m = R[k].mesh(M[k], k !== 'floor' && k !== 'pane'); if (m) { if (k === 'floor' || k === 'pane') m.renderOrder = 2; out.push(m); } } return out;
}
