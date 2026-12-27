// Everything here is drawn in code: facade bays, ground maps, leaves, noise.
import * as THREE from './lib/three.module.js';
import { world, dec, hash } from './terrain.js';
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// One array layer = one facade bay by one storey. R: plaster shade, G: glass, B: white joinery.
export const L = { HIST: 0, STAL: 1, SOV: 2, GLASS: 3, CHURCH: 4, PLAIN: 5, SHOP: 6, SHOP2: 7, HISTB: 8, STALB: 9, ROOF: 10, GOLD: 11, FLAT: 12 };
export function facades(K = 1) {
  const S = 256, D = S * K, N = 13, c = canvas(D), g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(D * D * 4 * N); g.scale(K, K);
  const R = (r, G, B, x, y, w, h) => { g.fillStyle = `rgb(${r},${G},${B})`; g.fillRect(x, y, w, h); };
  const grain = (a, n = 5000) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 255 : 0},0,0,${a})`; g.fillRect(Math.random() * S, Math.random() * S, 2, 2); } };
  const glass = (x, y, w, h, nx, ny) => {               // window with frame, sash bars and an inner shadow
    R(110, 0, 0, x - 5, y - 5, w + 10, h + 10); R(215, 0, 235, x - 3, y - 3, w + 6, h + 6);
    const pw = w / nx; for (let i = 0; i < nx; i++) for (let j = 0; j < ny.length; j++) { const y0 = y + h * (ny[j - 1] || 0), y1 = y + h * ny[j]; R(70, 255, 0, x + i * pw + 3, y0 + 3, pw - 6, y1 - y0 - 6); R(25, 200, 0, x + i * pw + 3, y0 + 3, pw - 6, 5); }
  };
  const balcony = y => { R(95, 0, 0, 34, y + 10, 188, 9); R(225, 0, 60, 30, y, 196, 11); g.strokeStyle = 'rgb(60,0,0)'; g.lineWidth = 3; for (let x = 38; x < 222; x += 11) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 52); g.stroke(); } R(60, 0, 0, 34, y - 56, 188, 5); };
  const draw = [
    () => { R(188, 0, 0, 0, 0, S, S); grain(.05); R(214, 0, 45, 66, 38, 124, 170); R(140, 0, 0, 66, 206, 124, 5); glass(84, 62, 88, 138, 2, [.3, 1]); R(228, 0, 70, 56, 28, 144, 13); R(120, 0, 0, 58, 41, 140, 5); R(230, 0, 60, 70, 204, 116, 10); R(120, 0, 0, 72, 214, 112, 5); g.fillStyle = 'rgb(222,0,60)'; g.beginPath(); g.moveTo(70, 27); g.lineTo(128, 6); g.lineTo(186, 27); g.fill(); R(170, 0, 0, 0, 236, S, 4); R(214, 0, 20, 0, 240, S, 9); R(140, 0, 0, 0, 249, S, 4); },
    () => { R(196, 0, 0, 0, 0, S, S); g.strokeStyle = 'rgb(158,0,0)'; g.lineWidth = 1.4; for (let y = 0; y <= S; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); for (let x = (y / 16 % 2) * 16; x < S; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); } } grain(.05); R(222, 0, 40, 62, 40, 132, 172); glass(78, 56, 100, 146, 3, [.28, 1]); R(228, 0, 50, 54, 208, 148, 10); R(125, 0, 0, 56, 218, 144, 6); R(226, 0, 50, 58, 30, 140, 10); R(130, 0, 0, 60, 40, 136, 4); },
    () => { R(190, 0, 0, 0, 0, S, S); grain(.07); R(128, 0, 0, 0, 0, S, 4); R(128, 0, 0, 0, 0, 4, S); glass(50, 70, 150, 116, 3, [1]); R(210, 0, 60, 44, 190, 162, 7); R(130, 0, 0, 46, 197, 158, 4); },
    () => { R(90, 0, 0, 0, 0, S, S); for (let i = 0; i < 2; i++) { R(60, 255, 0, i * 128 + 5, 8, 118, 168); R(95, 170, 0, i * 128 + 5, 184, 118, 66); } R(200, 0, 90, 0, 176, S, 5); },
    () => { R(205, 0, 0, 0, 0, S, S); grain(.03); R(226, 0, 50, 0, 0, 30, S); R(165, 0, 0, 30, 0, 6, S); R(226, 0, 50, 226, 0, 30, S); R(228, 0, 60, 88, 50, 80, 160); g.fillStyle = 'rgb(228,0,60)'; g.beginPath(); g.arc(128, 52, 40, Math.PI, 0); g.fill(); g.fillStyle = 'rgb(50,255,0)'; g.beginPath(); g.arc(128, 62, 24, Math.PI, 0); g.fill(); g.fillRect(104, 62, 48, 140); R(210, 0, 200, 126, 40, 4, 162); R(210, 0, 200, 104, 110, 48, 4); },
    () => { R(192, 0, 0, 0, 0, S, S); grain(.06, 9000); },
    () => { R(160, 0, 0, 0, 0, S, S); for (let y = 0; y < S; y += 32) R(118, 0, 0, 0, y, S, 4); R(112, 0, 0, 0, 226, S, 30); g.fillStyle = 'rgb(222,0,60)'; g.beginPath(); g.arc(128, 96, 78, Math.PI, 0); g.fill(); g.fillRect(50, 96, 156, 130); g.fillStyle = 'rgb(40,255,0)'; g.beginPath(); g.arc(128, 98, 64, Math.PI, 0); g.fill(); g.fillRect(64, 98, 128, 118); R(200, 0, 210, 125, 34, 6, 182); R(200, 0, 210, 64, 96, 128, 6); R(214, 0, 40, 0, 0, S, 14); R(110, 0, 0, 0, 14, S, 5); },
    () => { R(140, 0, 0, 0, 0, S, S); for (let y = 0; y < S; y += 42) R(104, 0, 0, 0, y, S, 3); for (let x = 0; x < S; x += 64) R(110, 0, 0, x, 0, 3, S); R(92, 0, 0, 0, 218, S, 38); R(210, 0, 50, 26, 40, 204, 180); R(45, 255, 0, 38, 54, 180, 164); R(80, 0, 40, 126, 54, 5, 164); R(80, 0, 40, 38, 92, 180, 5); R(216, 0, 40, 0, 0, S, 16); R(105, 0, 0, 0, 16, S, 6); },
    () => { draw[0](); balcony(222); }, () => { draw[1](); balcony(224); },
    () => { R(190, 0, 0, 0, 0, S, S); for (let x = 0; x < S; x += 32) { R(150, 0, 0, x, 0, 3, S); R(222, 0, 0, x + 3, 0, 3, S); } grain(.06); },
    () => { R(200, 0, 0, 0, 0, S, S); for (let x = 0; x < S; x += 32) R(165, 0, 0, x, 0, 2, S); }, () => { R(200, 0, 0, 0, 0, S, S); grain(.12, 14000); },
  ];
  // A holds relief: 1 trim, .85 wall plane, .3 joinery, 0 glass (0.26 m deep, see the façade shader)
  draw.forEach((f, i) => { g.clearRect(0, 0, S, S); f(); const d = g.getImageData(0, 0, D, D).data; for (let k = 0; k < d.length; k += 4) d[k + 3] = d[k + 1] > 100 ? 0 : d[k + 2] > 150 ? 80 : d[k + 2] > 12 || d[k] < 70 ? 255 : 217; out.set(d, i * D * D * 4); });
  const t = new THREE.DataArrayTexture(out, D, D, N); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// photographed surfaces (Poly Haven, CC0), packed as grey channels
export const photo = (n, d = 'o') => { const t = new THREE.TextureLoader().load(`./${d}/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
// tileable detail: R asphalt grain, G paving joints, B grass, A large blotches
export function detail() {
  const S = 512, d = new Uint8Array(S * S * 4), v = (n, s) => { const a = new Float32Array(n * n).map((_, i) => hash(i, s)); return (x, y) => { x = x / S * n; y = y / S * n; const i = x | 0, j = y | 0, f = x - i, g = y - j, q = (a_, b) => a[(b % n) * n + a_ % n], e = f * f * (3 - 2 * f), h = g * g * (3 - 2 * g); return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - h) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * h; }; };
  const n1 = v(256, 1), n2 = v(128, 2), n3 = v(8, 3), n4 = v(16, 4), n5 = v(32, 5);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = (y * S + x) * 4, row = y >> 6, ox = (x + (row % 2) * 32) % S, jx = Math.min(ox % 64, 64 - ox % 64), jy = Math.min(y % 64, 64 - y % 64), j = Math.min(jx, jy) < 2 ? .55 : 1, tone = .88 + .2 * hash((ox >> 6) + row * 9, 7);
    d[k] = 255 * (.35 + .5 * n1(x, y) * n2(x, y) + .3 * hash(x, y)); d[k + 1] = 255 * Math.min(1, j * tone * (.9 + .12 * n1(x, y)));
    d[k + 2] = 255 * (.25 + .45 * n1(x, y) + .3 * n2(x, y)); d[k + 3] = 255 * (.5 * n3(x, y) + .3 * n4(x, y) + .2 * n5(x, y));
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const GC = ['#74904e', '#66774a', '#a27b72', '#c3b8a6', '#7f8f62', '#c9a983', '#dccb9c', '#7a8757', '#69686a', '#6c5d47', '#8a8478', '#6f6e6d'];

export function prepare(sec) {                          // paths once per sector, with bounds, by paint layer
  const world = sec.w, mk = (pts, close, holes = []) => { const p = new Path2D(), b = [1e9, 1e9, -1e9, -1e9]; [pts, ...holes].forEach((q, h) => { for (let i = 0; i < q.length; i += 2) { p[i ? 'lineTo' : 'moveTo'](q[i], q[i + 1]); if (!h) { b[0] = Math.min(b[0], q[i]); b[1] = Math.min(b[1], q[i + 1]); b[2] = Math.max(b[2], q[i]); b[3] = Math.max(b[3], q[i + 1]); } } if (close) p.closePath(); }); return { p, b }; };
  const Y = Array.from({ length: 9 }, () => []), st = (l, o, c, w, dash, cap = 'round') => Y[l].push({ ...o, c, w, dash, cap, pad: w });
  const rd = sec.roadL.map(r => ({ r, o: mk(r.p) })), side = [6, 4.5, 3.5, 2.6, 2.6, 1.5];
  for (const { r, o } of rd) { if (r.c < 6) { st(0, o, '#aaa298', r.w + side[r.c] * 2); st(4, o, r.stone ? '#7c736a' : r.c > 3 ? '#76716c' : '#616164', r.w); } else if (r.c > 6) { if (r.stone === 2) { st(2, o, '#6f675c', r.w + .62); st(2, o, '#cfc8ba', r.w + .46); st(2, o, '#6f675c', r.w + .1); Y[3].unshift({ ...o, c: '#b7a596', w: r.w, cap: 'round', pad: r.w }); } else st(2, o, r.c === 10 ? '#a59d92' : r.c === 12 ? '#a08c6c' : '#bdb3a3', r.w); } else st(3, o, '#6b6a6c', r.w); } Y[4].reverse();
  for (const q of world.ground) { const o = mk(dec(q[1][0]), true, q[1].slice(1).map(h => dec(h))); Y[1].push({ ...o, c: GC[q[0]], fill: 1, pad: 1 }); if (q[0] < 3 && q[1][0].length) st(1, o, '#97907f', .22); }
  wear(rd, mk, Y[5]);
  for (const [k, p] of world.marks) st(6, mk(dec(p)), 'rgba(236,236,236,.9)', k ? .3 : .15, k ? null : [3, 4.5], 'butt');
  for (const p of world.zebra) st(7, mk(dec(p)), 'rgba(240,240,240,.93)', 3.6, [.5, .62], 'butt');
  for (const b of world.bld) if (b[10] !== null) { const o = mk(dec(b[0][0], 100), true); st(8, o, 'rgba(30,26,24,.13)', 3.2); st(8, o, 'rgba(30,26,24,.2)', 1.3); Y[8].push({ ...o, c: '#77716a', fill: 1, pad: 0 }); }
  return sec.items = Y;
}
// patches, tar seams, stains and manholes: what makes a street look used
function wear(rd, mk, items) {
  let n = 0; const add = (pts, c) => { const o = mk(pts, true); items.push({ ...o, c, fill: 1, pad: 0, fine: 1 }); };
  for (const { r, o } of rd) {
    if (r.c > 5 || r.stone || r.w < 4) continue; const p = r.p; if (r.w > 6) items.push({ ...o, c: 'rgba(38,38,42,.3)', w: .07, cap: 'butt', pad: 1, fine: 1 });
    for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; if (L < 6) continue;
      for (let t = 3; t < L - 3; t += 7) { n++; const h = hash(n, 1), s = (hash(n, 2) - .5) * (r.w - 2), x = p[i] + ux * t - uz * s, z = p[i + 1] + uz * t + ux * s;
        if (h < .22) { const l = 1.2 + hash(n, 3) * 3.4, w = .5 + hash(n, 4) * .9, q = (a, b) => [x + ux * a * l - uz * b * w, z + uz * a * l + ux * b * w]; add([...q(-1, -1), ...q(1, -1), ...q(1, 1), ...q(-1, 1)], hash(n, 5) < .65 ? 'rgba(44,44,48,.42)' : 'rgba(142,139,134,.32)'); }
        else if (h < .62) { const R = .25 + hash(n, 3) * .7, q = []; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, m = R * (.6 + .6 * hash(n + k, 6)); q.push(x + Math.cos(a) * m, z + Math.sin(a) * m); } add(q, 'rgba(26,24,24,.2)'); }
        else if (h > .9) for (const [R, c] of [[.42, 'rgba(120,117,112,.8)'], [.35, 'rgba(48,45,44,.95)'], [.27, 'rgba(78,73,70,.9)']]) { const q = []; for (let k = 0; k < 14; k++) q.push(x + Math.cos(k / 14 * 6.283) * R, z + Math.sin(k / 14 * 6.283) * R); add(q, c); } } }
  }
}
export function paint(ctx, x0, z0, size, px, secs = world.secs, clear = true) {
  const k = px / size, l = secs.filter(s => s.x0 < x0 + size + 20 && s.x0 + 3700 > x0 && s.z0 < z0 + size + 20 && s.z0 + 3700 > z0); for (const s of l) if (!s.items) prepare(s);
  ctx.setTransform(1, 0, 0, 1, 0, 0); if (clear) { ctx.fillStyle = '#a39c90'; ctx.fillRect(0, 0, px, px); } ctx.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); ctx.lineJoin = 'round';
  for (let y = 0; y < 9; y++) for (const s of l) for (const i of s.items[y]) {
    if (i.fine && k < 3) continue;
    if (i.b[0] - i.pad > x0 + size || i.b[2] + i.pad < x0 || i.b[1] - i.pad > z0 + size || i.b[3] + i.pad < z0) continue;
    if (i.fill) { ctx.fillStyle = i.c; ctx.fill(i.p, 'evenodd'); } else { if (i.w * k < .35) continue; ctx.strokeStyle = i.c; ctx.lineWidth = i.w; ctx.lineCap = i.cap; ctx.setLineDash(i.dash || []); ctx.stroke(i.p); }
  }
}
const lampC = canvas(2), lampS = canvas(32); let lampT = null;
export function lampMap(x0, z0, size, px) {                 // night light on the streets, a window that moves with the rider
  const c = lampC, g = c.getContext('2d'), k = px / size, R = 25; if (c.width !== px) { c.width = c.height = px; const q = lampS.getContext('2d'), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgb(130,130,130)'); r.addColorStop(.35, 'rgb(68,68,68)'); r.addColorStop(1, '#000'); q.fillStyle = r; q.fillRect(0, 0, 32, 32); lampT = new THREE.CanvasTexture(c); lampT.flipY = false; }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, px, px); g.globalCompositeOperation = 'lighter';
  for (const s of world.secs) { const l = s.w.lamps; for (let i = 0; i < l.length; i += 2) { const x = l[i] / 10 - x0, z = l[i + 1] / 10 - z0; if (x > R && z > R && x < size - R && z < size - R) g.drawImage(lampS, (x - R) * k, (z - R) * k, 2 * R * k, 2 * R * k); } }
  for (const s of world.secs) for (const { x, z, p } of s.qlamp || []) if ((g.globalAlpha = p ? .5 : 1) && x - x0 > R && z - z0 > R && x - x0 < size - R && z - z0 < size - R) g.drawImage(lampS, (x - x0 - R) * k, (z - z0 - R) * k, 2 * R * k, 2 * R * k);
  g.globalAlpha = 1; for (const d of world.decks) if (d.lampP) for (let i = 0; i < d.lampP.length; i += 3) { const x = d.lampP[i] - x0, z = d.lampP[i + 2] - z0; if (x > R && z > R && x < size - R && z < size - R) g.drawImage(lampS, (x - R) * k, (z - R) * k, 2 * R * k, 2 * R * k); }
  lampT.needsUpdate = true; return lampT;
}
