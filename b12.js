// Борщагівська, 12: a 16-storey panel tower, modelled by hand from photographs of the real one.
// Local axes: +x south along the slab, +y up, +z towards the west façade.
import * as THREE from './lib/three.module.js';
import { hash, ground } from './terrain.js';
import { canvas, photo } from './textures.js';
import { U, hook, weather } from './city.js';

const CX = -3772.55, CZ = 266.85, SX = .2851, SZ = .9585, HL = 20.3, HW = 6.8, F0 = 3.2, FH = 2.93, N = 15, TOP = F0 + N * FH;
export const custom = p => Math.abs(p[0] / 100 + 3760.23) < .1 && Math.abs(p[1] / 100 - 284.36) < .1;   // its outline in the map data

class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.i = []; }
  quad(a, b, c, d, col, lit = 0) {                          // counter-clockwise seen from outside
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], m = Math.hypot(...n) || 1, k = this.p.length / 3, ho = Math.abs(n[1]) / m > .7;
    const L = Math.hypot(e[0], e[2]) || 1, tx = e[0] / L, tz = e[2] / L; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(n[0] / m, n[1] / m, n[2] / m); this.u.push(...(ho ? [q[0] / 4, q[2] / 4] : [(q[0] * tx + q[2] * tz) / 4, q[1] / 4])); this.c.push(...col); this.l.push(lit); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // a wall-aligned bar between plan points A and B, from depth o0 to o1 (outwards)
  bar(A, B, y0, y1, o0, o1, col, ends = true) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L, P = (q, o, y) => [q[0] + nx * o, y, q[1] + nz * o];
    this.quad(P(A, o1, y0), P(B, o1, y0), P(B, o1, y1), P(A, o1, y1), col); this.quad(P(A, o1, y1), P(B, o1, y1), P(B, o0, y1), P(A, o0, y1), col); this.quad(P(A, o0, y0), P(B, o0, y0), P(B, o1, y0), P(A, o1, y0), col);
    if (ends) { this.quad(P(A, o0, y0), P(A, o1, y0), P(A, o1, y1), P(A, o0, y1), col); this.quad(P(B, o1, y0), P(B, o0, y0), P(B, o0, y1), P(B, o1, y1), col); }
  }
  pane(A, B, y0, y1, o, col, lit) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L * o, nz = (B[0] - A[0]) / L * o; this.quad([A[0] + nx, y0, A[1] + nz], [B[0] + nx, y0, B[1] + nz], [B[0] + nx, y1, B[1] + nz], [A[0] + nx, y1, A[1] + nz], col, lit); }
  mesh(mat, M) { const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('color', this.c, 3); F('lit', this.l, 1); g.setIndex(this.i); g.applyMatrix4(M); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, dim = (c, k) => c.map(v => v * k);
const PANEL = lin('#d3cfc4'), SEAM = lin('#8b877e'), PEB = lin('#a39a8c'), WHITE = lin('#ecebe6'), WOOD = lin('#6d4630'), DARK = lin('#2a2725'), GAS = lin('#d8b23c'), CONC = lin('#aaa59a'), TILE = lin('#b99a72');
const SIDE = ['#e6dfc9', '#eeece5', '#d9cda6', '#8d979c', '#c9c6bd', '#efe9d8'].map(lin);

export function buildB12(scene) {
  const W = new Geo(), G = new Geo(), R = new Geo(); let id = 0; const rnd = () => hash(++id, 77);
  // side: 1 west, -1 east. Plan points in façade coordinates (u to the viewer's right, o outwards)
  const at = s => (u, o) => [s * u, s * (HW + o)];
  const interior = () => { const r = rnd(); return r < .45 ? dim(lin('#ffffff'), .035 + rnd() * .04) : r < .8 ? dim(lin(['#d9d2c4', '#e9e6df', '#c7b9a2', '#bfc7cc'][rnd() * 4 | 0]), .32 + rnd() * .22) : dim(lin(['#8c6a50', '#6d7f8a', '#93735f'][rnd() * 3 | 0]), .25); };
  const lit = () => rnd() > .55 ? .35 + rnd() * .65 : 0;
  function frame(A, B, y0, y1, o, col, parts, vent = .3) {   // window joinery and glass
    const mix = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], L = Math.hypot(B[0] - A[0], B[1] - A[1]), w = .055 / L, on = lit(); R.bar(A, B, y0, y0 + .06, o, o + .06, col, false); R.bar(A, B, y1 - .06, y1, o, o + .06, col, false);
    for (let i = 0; i <= parts; i++) { const t = i / parts; R.bar(mix(Math.max(0, t - w / 2)), mix(Math.min(1, t + w / 2)), y0, y1, o, o + .065, col, false); }
    for (let i = 0; i < parts; i++) G.pane(mix(i / parts), mix((i + 1) / parts), y0, y1, o + .02, i ? interior() : interior(), on); if (vent && rnd() < .5) R.bar(mix(0), mix(1 / parts), y1 - (y1 - y0) * vent - .03, y1 - (y1 - y0) * vent + .03, o, o + .06, col, false);
  }
  function windowCell(P, u0, u1, y0, wu, wh, sill, parts) {  // one panel with a real opening 0.2 m deep
    const c = (u0 + u1) / 2, a = c - wu / 2, b = c + wu / 2, y1 = y0 + FH, s = y0 + sill, t = s + wh, D = -.2, col = dim(PANEL, .93 + rnd() * .1), q = (u, y, o = 0) => { const p = P(u, o); return [p[0], y, p[1]]; };
    W.quad(q(u0, y0), q(u1, y0), q(u1, s), q(u0, s), col); W.quad(q(u0, t), q(u1, t), q(u1, y1), q(u0, y1), col); W.quad(q(u0, s), q(a, s), q(a, t), q(u0, t), col); W.quad(q(b, s), q(u1, s), q(u1, t), q(b, t), col);
    W.quad(q(a, s), q(a, s, D), q(a, t, D), q(a, t), dim(col, .9)); W.quad(q(b, s, D), q(b, s), q(b, t), q(b, t, D), dim(col, .9)); W.quad(q(a, t, D), q(b, t, D), q(b, t), q(a, t), dim(col, .7)); R.bar(P(a - .05, D), P(b + .05, D), s - .03, s, 0, .29, dim(CONC, .8), true);
    const old = rnd() < .3; frame(P(a, D), P(b, D), s, t, .02, old ? WOOD : WHITE, parts); seams(P, u0, u1, y0);
    if (wu > 1 && rnd() < .17) ac(P, rnd() < .5 ? a - .1 : b - .7, s - .75);
  }
  const seams = (P, u0, u1, y0) => { W.bar(P(u0, 0), P(u1, 0), y0 - .035, y0 + .035, 0, .012, SEAM, false); W.bar(P(u0 - .02, 0), P(u0 + .02, 0), y0, y0 + FH, 0, .01, SEAM, false); };
  const ac = (P, u, y) => { R.bar(P(u, .08), P(u + .78, .08), y, y + .55, 0, .3, dim(WHITE, .85)); R.bar(P(u + .08, .38), P(u + .5, .38), y + .06, y + .48, 0, .012, dim(DARK, 1.6), false); R.bar(P(u + .1, 0), P(u + .14, 0), y - .05, y, 0, .4, DARK); R.bar(P(u + .62, 0), P(u + .66, 0), y - .05, y, 0, .4, DARK); };
  const solid = (P, u0, u1, y0, y1, col = dim(PANEL, .94 + rnd() * .08), o = 0) => W.bar(P(u0, o), P(u1, o), y0, y1, 0, .001, col, false);
  function loggia(P, pts, y0) {                             // pts: outline of the slab edge, façade coordinates
    const y1 = y0 + FH, n = pts.length, E = pts.map(q => P(...q)), mode = rnd(), open = mode > .9, wood = mode > .58 && mode < .9, fr = wood ? (rnd() < .5 ? WOOD : lin('#8a5a3c')) : open ? WOOD : WHITE, side = rnd() < .5 ? PEB : SIDE[rnd() * SIDE.length | 0], pan = side !== PEB && rnd() < .7, h = 1.02, u0 = pts[0][0], u1 = pts[n - 1][0];
    const q = (u, y, o) => { const p = P(u, o); return [p[0], y, p[1]]; };
    for (let i = 0; i + 2 < n; i++) { for (const [y, f] of [[y0 + .1, 0], [y0 - .09, 1]]) { const a = q(pts[0][0], y, 0), t = [q(pts[i][0], y, pts[i][1]), q(pts[i + 1][0], y, pts[i + 1][1]), q(pts[i + 2][0], y, pts[i + 2][1])]; W.quad(...(f ? [t[0], t[2], t[1], t[1]] : [t[0], t[1], t[2], t[2]]), dim(CONC, f ? .8 : 1)); if (i === 0 && !a) return; } }
    // back wall, seen through open or clear glazing
    solid(P, u0, u1, y0, y1, dim(PANEL, .5), .02);
    for (let i = 0; i + 1 < n; i++) {
      const A = E[i], B = E[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .05) continue; W.bar(A, B, y0 - .09, y0 + .1, -.12, .02, dim(CONC, .92), false);
      if (pan) for (let k = 0; k < 7; k++) R.bar(A, B, y0 + .1 + k * h / 7, y0 + .1 + (k + .9) * h / 7, -.02, .035, dim(side, .97 + .03 * (k % 2)), false); W.bar(A, B, y0 + .1, y0 + .1 + h, -.06, pan ? -.01 : .02, side, false); R.bar(A, B, y0 + .1 + h, y0 + .16 + h, -.08, .05, dim(fr, .95), false);
      if (!open) frame(A, B, y0 + .16 + h, y1 - .3, -.03, fr, Math.max(1, Math.round(L / .72)), .3); if (!open || i) W.bar(A, B, y1 - .3, y1 - .09, -.05, .03, pan ? side : dim(fr, .9), false);
    }
    if (open) { const c = (u0 + u1) / 2; frame(P(c - .8, .03), P(c + .8, .03), y0 + .5, y0 + 2.2, 0, WHITE, 2, 0); }
    if (rnd() < .12) dish(P, u0 + .2, y0 + 1.5, .9); if (rnd() < .16) ac(P, u1 - .5, y0 + .3);
  }
  const dish = (P, u, y, o) => { const c = P(u, o + .35), g = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.push([c[0] + Math.cos(a) * .4, y + Math.sin(a) * .4, c[1] + Math.cos(a) * .12]); } for (let i = 0; i < 12; i++) { R.quad([c[0], y, c[1] - .1], g[i], g[(i + 1) % 12], g[(i + 1) % 12], dim(WHITE, .8)); R.quad([c[0], y, c[1] - .1], g[(i + 1) % 12], g[i], g[i], dim(WHITE, .7)); } R.bar(P(u - .02, o - .1), P(u + .02, o - .1), y - .03, y + .02, 0, .5, DARK); };
  const louvre = (P, u0, u1, y0) => { const c = (u0 + u1) / 2, q = [c - .42, c + .42]; solid(P, u0, q[0], y0, y0 + FH); solid(P, q[1], u1, y0, y0 + FH); solid(P, q[0], q[1], y0, y0 + .5); solid(P, q[0], q[1], y0, y0 + FH, dim(DARK, .5), -.25); for (let k = 0; k < 9; k++) R.bar(P(q[0], -.1), P(q[1], -.1), y0 + .5 + k * .26, y0 + .62 + k * .26, 0, .1, lin('#7a7068'), false); seams(P, u0, u1, y0); };

  // ---- the two long façades, column by column
  const west = [['L', 3.3, [[0, 1.25], [3.3, .5]]], ['w', 2.8, 1.35], ['w', 2.9, 1.9], ['w', 2.8, 1.35], ['B', 6], ['s', 1.55], ['v', 1.9], ['s', 1.55], ['B', 6], ['w', 2.8, 1.35], ['w', 2.9, 1.9], ['w', 2.8, 1.35], ['L', 3.3, [[0, .5], [3.3, 1.25]]]];
  const half = [['w', 3.2, 1.45], ['C', 4.6], ['w', 3.1, 1.9], ['w', 3.1, 1.9], ['D', 4.2], ['s', 2.1]], east = [...half, ...half.slice().reverse()];
  for (const [s, cols] of [[1, west], [-1, east]]) {
    const P = at(s); let u = -HL; for (let ci = 0; ci < cols.length; ci++) {
      const [t, w, a] = cols[ci], v = u + w, mir = s < 0 && ci > 5; for (let f = 0; f < N; f++) {
        const y = F0 + f * FH; if (t === 'w') windowCell(P, u, v, y, a, 1.5, .85, a > 1.6 ? 3 : 2); else if (t === 's') windowCell(P, u, v, y, .7, .95, 1.2, 1); else if (t === 'v') louvre(P, u, v, y);
        else { let p; if (t === 'L') { const [[, o0], [, o1]] = a; p = [[u + .05, 0], [u + .05, o0], [v - .05, o1], [v - .05, 0]]; } else if (t === 'B') p = [[u + .05, 0], [u + .05, .55], [u + w / 2, 1.3], [v - .05, .55], [v - .05, 0]]; else if (t === 'C') { p = [[0, 0], [0, .15], [2, .95], [2.05, 1.3], [w, 1.3], [w, 0]]; p = mir ? p.map(([x, o]) => [v - x, o]).reverse() : p.map(([x, o]) => [u + x, o]); } else p = [[u, 0], [u, .7], [u + w / 2, 1.15], [v, .7], [v, 0]]; loggia(P, p, y); }
      } u = v;
    }
    // ground floor: white render, barred shop-height windows, plinth
    const door = s > 0; for (let k = 0; k < 9; k++) { const a = -HL + (s > 0 ? 0 : 3.6) + k * 4.1, b = Math.min(a + 4.1, s > 0 ? HL - 3.6 : HL); if (b - a < .5) continue; const mid = door && k === 4, y = 0; solid(P, a, b, -3, .35, dim(CONC, .75)); if (mid) continue; const c = (a + b) / 2, wd = Math.min(1.35, (b - a) / 2 - .5), q = (u, y, o = 0) => { const p = P(u, o); return [p[0], y, p[1]]; }, col = dim(WHITE, .86); if (wd < .4) { solid(P, a, b, .35, F0, col); continue; }
      W.quad(q(a, .35), q(b, .35), q(b, 1), q(a, 1), col); W.quad(q(a, 2.65), q(b, 2.65), q(b, F0), q(a, F0), col); W.quad(q(a, 1), q(c - wd, 1), q(c - wd, 2.65), q(a, 2.65), col); W.quad(q(c + wd, 1), q(b, 1), q(b, 2.65), q(c + wd, 2.65), col); W.quad(q(c - wd, 1), q(c - wd, 1, -.2), q(c - wd, 2.65, -.2), q(c - wd, 2.65), col); W.quad(q(c + wd, 1, -.2), q(c + wd, 1), q(c + wd, 2.65), q(c + wd, 2.65, -.2), col); frame(P(c - wd, -.2), P(c + wd, -.2), 1, 2.65, 0, k % 3 ? WHITE : WOOD, 3); if (k % 2) for (let g = 0; g <= 14; g++) R.bar(P(c - wd + g * wd / 7 - .01, .02), P(c - wd + g * wd / 7 + .01, .02), 1, 2.65, 0, .02, DARK); }
    if (door) { const a = -HL + 16.4, b = a + 4.1; for (const [x0, x1] of [[a, a + .9], [b - .9, b]]) W.bar(P(x0, 0), P(x1, 0), -.5, F0 - .3, 0, 1.7, TILE); solid(P, a + .9, b - .9, -.5, F0, dim(PANEL, .55), .02); R.bar(P(a + 1.3, .05), P(b - 1.3, .05), 0, 2.15, 0, .07, lin('#4b3a32')); R.bar(P(a + 1.45, .12), P(a + 1.5, .12), .9, 1.3, 0, .05, dim(WHITE, .7)); W.bar(P(a - .4, 0), P(b + .4, 0), F0 - .3, F0 - .05, 0, 2.5, CONC); for (let k = 0; k < 3; k++) W.bar(P(a + .9, 0), P(b - .9, 0), -1.2, -.02 - k * .17, 0, 1.7 + k * .33, CONC); }
    // yellow gas main under the first floor
    R.bar(P(-HL, .1), P(HL - (s > 0 ? 3 : 0), .1), F0 - .02, F0 + .05, 0, .07, GAS);
  }
  // ---- blank end walls: two bays of panels, joints, the service riser in the middle
  for (const s of [1, -1]) {
    const P = (u, o) => [s * (HL + o), -s * u]; for (let f = -1; f < N; f++) { const y = F0 + f * FH; if (f < 0) { if (s < 0) { solid(P, -HW, HW, -3, F0, dim(WHITE, .84)); windowish(P, 2.6); } continue; } for (const k of [-1, 0]) solid(P, k * HW, (k + 1) * HW, y, y + FH, dim(PANEL, .96 + rnd() * .13)); W.bar(P(-HW, 0), P(HW, 0), y - .05, y + .05, 0, .014, dim(SEAM, s > 0 ? .95 : .85), false); }
    R.bar(P(-.17, 0), P(.17, 0), F0 - .3, TOP, 0, .09, lin(s > 0 ? '#b3b0cc' : '#c9b06c')); if (s > 0) legs(P);
  }
  function windowish(P, u) { frame(P(u, .02), P(u + .9, .02), 2.1, 2.7, 0, WOOD, 1, 0); R.bar(P(u - 2.6, .02), P(u - .8, .02), .1, 1.5, 0, .35, lin('#7c5a4c')); }
  function legs(P) {                                        // the south end stands on slanted concrete piers
    const D = 3.5, q = (u, y, o) => { const p = P(u, o); return [p[0], y, p[1]]; }, Y = 2.35, pier = (a0, a1, b0, b1) => { for (const [o, f] of [[0, 0], [-.7, 1]]) { const v = [q(b0, -3, o), q(b1, -3, o), q(a1, Y, o), q(a0, Y, o)]; W.quad(...(f ? v.reverse() : v), CONC); } W.quad(q(b0, -3, -.7), q(b0, -3, 0), q(a0, Y, 0), q(a0, Y, -.7), dim(CONC, .9)); W.quad(q(b1, -3, 0), q(b1, -3, -.7), q(a1, Y, -.7), q(a1, Y, 0), dim(CONC, .9)); };
    W.bar(P(-HW, -.7), P(HW, -.7), Y, F0, 0, .7, CONC); pier(-HW, -3.9, -HW, -5.7); pier(3.9, HW, 5.7, HW); pier(-1.7, 1.7, -.75, .75); solid(P, -HW, HW, -3, F0, dim(CONC, .62), -D); W.quad(q(-HW, F0, -D), q(HW, F0, -D), q(HW, F0, 0), q(-HW, F0, 0), dim(CONC, .5));
    for (const [u, c] of [[-4.2, '#a8362c'], [2.4, '#3c4f7a'], [4.1, '#a8362c']]) for (let k = 0; k < 7; k++) { const x = u + k * .28, y = 1 + hash(k, u * 7 | 0) * .5; R.bar(P(x, -D + .01), P(x + .05 + hash(k, 3) * .2, -D + .01), y, y + .1 + hash(k, 9) * .65, 0, .006, lin(c), false); }
  }
  // ---- roof
  { const q = (x, y, z) => [x, y, z], e = .12, A = [[-HL - e, HW + e], [HL + e, HW + e], [HL + e, -HW - e], [-HL - e, -HW - e]]; W.quad(q(-HL, TOP + .3, HW), q(HL, TOP + .3, HW), q(HL, TOP + .3, -HW), q(-HL, TOP + .3, -HW), lin('#4d4b4a')); for (let i = 0; i < 4; i++) { W.bar(A[i], A[(i + 1) % 4], TOP, TOP + 1.05, -.3, 0, dim(PANEL, .92)); W.bar(A[(i + 1) % 4], A[i], TOP + .3, TOP + 1.05, .3, .301, dim(PANEL, .7), false); R.bar(A[i], A[(i + 1) % 4], TOP + 1.05, TOP + 1.11, -.36, .06, lin('#6b6a69')); }
    const box = (x0, x1, z0, z1, h, c) => { const b = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; for (let i = 0; i < 4; i++) W.bar(b[i], b[(i + 1) % 4], TOP + .3, TOP + h, -.01, 0, c, false); W.quad(q(x0, TOP + h, z1), q(x1, TOP + h, z1), q(x1, TOP + h, z0), q(x0, TOP + h, z0), dim(c, .6)); }; box(-3.5, 3.5, -3, 3, 3.6, dim(PANEL, .85)); for (const x of [-14, -8, 9, 15]) box(x, x + 1.6, -1, 1, 1.7, dim(CONC, .9)); for (const [x, z, h] of [[-6, 2, 5], [6, -2, 6.5], [12, 3, 4]]) R.bar([x, z], [x + .05, z], TOP, TOP + h, 0, .05, DARK); }

  // ---- materials: concrete with stains, painted parts, glass
  const c = canvas(1024), g = c.getContext('2d'); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 420; i++) { const x = hash(i, 1) * 1024, y = hash(i, 2) * 1024, l = 60 + hash(i, 3) * 420, w = 2 + hash(i, 4) * 16, k = hash(i, 5) < .7 ? '70,66,60' : '255,255,255', G2 = g.createLinearGradient(0, y, 0, y + l); G2.addColorStop(0, `rgba(${k},.11)`); G2.addColorStop(1, `rgba(${k},0)`); g.fillStyle = G2; g.fillRect(x, y, w, l); g.fillRect(x, y - 1024, w, l); } for (let i = 0; i < 26000; i++) { g.fillStyle = hash(i, 6) < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(hash(i, 7) * 1024, hash(i, 8) * 1024, 1.5 + hash(i, 9) * 2, 1.5); }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const night = (m, key) => hook(m, key, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit;varying float vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=lit;'); }, s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;varying float vL;').replace('#include <opaque_fragment>', 'outgoingLight+=uNight*vL*vec3(1.,.68,.36)*(.35+diffuseColor.rgb);\n#include <opaque_fragment>'); weather(s); });
  const wm = new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap: photo('n_plaster', 'm'), normalScale: new THREE.Vector2(.7, .7), roughness: .92 }), rm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), gm = night(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .04, envMapIntensity: 1.25 }), 'b12g');
  const y = ground(CX - 4, CZ + 4) + .35, M = new THREE.Matrix4().makeBasis(new THREE.Vector3(SX, 0, SZ), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-SZ, 0, SX)).setPosition(CX, y, CZ); let t = 0; for (const [q, m] of [[W, wm], [R, rm], [G, gm]]) { scene.add(q.mesh(m, M)); t += q.i.length / 3; } return t;
}
