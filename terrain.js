// Data decoding, terrain height, bridges, spatial lookups.
export const world = {};
export const dec = (a, s = 10) => { const o = new Float32Array(a.length); let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o[i] = x / s; o[i + 1] = z / s; } return o; };
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

let K, SX0, SZ0, SS, NI, NJ, SG, CH;                        // city frame, loaded sectors by index, coarse heights
export const secIndex = (x, z) => { const i = Math.floor((x - SX0) / SS), j = Math.floor((z - SZ0) / SS); return i < 0 || j < 0 || i >= NI || j >= NJ ? -1 : j * NI + i; };
export const secAt = (x, z) => { const k = secIndex(x, z); return k < 0 ? null : SG[k]; };
const bil = (H, n, u, v) => { u = Math.min(Math.max(u, 0), n - 1.001); v = Math.min(Math.max(v, 0), H.length / n - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b; };
export function ground(x, z) { const k = secIndex(x, z), s = k < 0 ? null : SG[k]; return s ? bil(s.H, 231, (x - s.x0) / 16, (z - s.z0) / 16) : bil(CH, K.nx, (x - SX0) / 160, (z - SZ0) / 160); }
// The drawn ground has its vertices on the same 16 m lines as the heights, so wheels meet it exactly. A tile is 184 m, 11.5 cells: odd tiles start
// in the middle of a cell. A twisted cell is a curved sheet, so such tiles get a finer grid; heights along the lines are straight, so no seams open.
const LINES = [[0, 16, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 184], [0, 8, 24, 40, 56, 72, 88, 104, 120, 136, 152, 168, 184]];
export function tileLines(s, i, j, least = 1) {
  let t = 0; const a0 = Math.floor(i * 11.5), b0 = Math.floor(j * 11.5), H = s.H; for (let b = b0; b < Math.min(230, b0 + 12); b++) for (let a = a0; a < Math.min(230, a0 + 12); a++) { const k = b * 231 + a; t = Math.max(t, Math.abs(H[k] - H[k + 1] - H[k + 231] + H[k + 232])); }
  if (!s.rt) { s.rt = new Set(); for (const { p, w } of s.roadL || []) for (let q = 0; q + 3 < p.length; q += 2) { const l = Math.hypot(p[q + 2] - p[q], p[q + 3] - p[q + 1]), n = Math.ceil(l / 12) || 1; for (let k = 0; k <= n; k++) for (const u of [-w, w]) for (const v of [-w, w]) s.rt.add(Math.floor((p[q] + (p[q + 2] - p[q]) * k / n + u - s.x0) / 184) * 100 + Math.floor((p[q + 1] + (p[q + 3] - p[q + 1]) * k / n + v - s.z0) / 184)); } }
  const m = Math.max(least, t < (s.rt.has(i * 100 + j) ? .32 : 1.5) ? 1 : t < 1.5 || !s.rt.has(i * 100 + j) ? 2 : 4), cut = L => { const o = [0]; for (let q = 1; q < 13; q++) for (let k = 1; k <= m; k++) o.push(L[q - 1] + (L[q] - L[q - 1]) * k / m); return o; }; return [cut(LINES[i & 1]), cut(LINES[j & 1]), m];
}
export const coarse = (x, z) => bil(CH, K.nx, (x - SX0) / 160, (z - SZ0) / 160);
export const shores = s => s.shore ??= s.w.water.map(([l, ...rs]) => { const R = rs.map(r => dec(r)), b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < R[0].length; i += 2) { b[0] = Math.min(b[0], R[0][i]); b[1] = Math.min(b[1], R[0][i + 1]); b[2] = Math.max(b[2], R[0][i]); b[3] = Math.max(b[3], R[0][i + 1]); } return { l: l / 10, R, b }; });
// water level at a point inside a drawn shore line, -99 on dry land (the 16 m level map reaches 30 m past the shore, so it only rules places out)
export function waterAt(x, z) {
  const s = secAt(x, z); if (!s || s.LV[Math.min(230, Math.round((z - s.z0) / 16)) * 231 + Math.min(230, Math.round((x - s.x0) / 16))] < -900) return -99;
  shores(s);
  for (const { l, R, b } of s.shore) { if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; let c = false; for (const r of R) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; if (c) return l; } return -99;
}
/** water that stops a vehicle: never on a street, and never for one that is already in it, so there is always a way out */
export function wet(x, z, y) { const l = waterAt(x, z); if (l < -90 || y >= l + .15) return false; for (const s of roadGrid.at(x, z)) if (near(s, x, z).d < s[4].w / 2 + 1.5) return false; return true; }

/** no way through a deck from below: on the ground, with less than a car's height left under the slab, it is a wall */
export function lowDeck(x, z, cy) {
  if (cy > ground(x, z) + .3) return false; for (const d of decksAt(x, z)) { let q = null, k = 0; for (let i = 0; i + 3 < d.p.length; i += 2) { if (Math.abs(x - d.p[i]) > 40 || Math.abs(z - d.p[i + 1]) > 40) continue; const o = near([d.p[i], d.p[i + 1], d.p[i + 2], d.p[i + 3]], x, z); if (!q || o.d < q.d) { q = o; k = i / 2; } } if (!q || q.d > d.w / 2 - .1 || (q.t === 0 && k === 0 || q.t === 1 && k === d.y.length - 2) && q.d > .05) continue; const h = d.y[k] + (d.y[k + 1] - d.y[k]) * q.t - cy; if (h < .8 || h >= 1.6) continue;
    const i = k * 2, dx = d.p[i + 2] - d.p[i], dz = d.p[i + 3] - d.p[i + 1], l = Math.hypot(dx, dz) || 1, at = d.S[k] + l * q.t; if ((at < 26 || at > d.L - 26) && roadGrid.at(x, z).some(r => r[4].c <= 6 && near(r, x, z).d < r[4].w / 2 && Math.abs((r[2] - r[0]) * dz - (r[3] - r[1]) * dx) / l / (Math.hypot(r[2] - r[0], r[3] - r[1]) || 1) < .5)) continue; return true;       // a slip road that runs together with the deck at its foot
  } return false;
}

// uniform grid of line segments: used for roads (street names) and walls (collisions)
class Grid {
  constructor(c) { this.c = c; this.m = new Map(); }
  key(i, j) { return i * 4096 + j; }
  add(x0, z0, x1, z1, data, pad = 0) {
    const c = this.c, s = [x0, z0, x1, z1, data];
    for (let i = Math.floor((Math.min(x0, x1) - pad) / c); i <= Math.floor((Math.max(x0, x1) + pad) / c); i++)
      for (let j = Math.floor((Math.min(z0, z1) - pad) / c); j <= Math.floor((Math.max(z0, z1) + pad) / c); j++) {
        const k = this.key(i, j); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(s);
      }
  }
  at(x, z) { return this.m.get(this.key(Math.floor(x / this.c), Math.floor(z / this.c))) || []; }
}
export const near = (s, x, z) => { const dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz; const t = l ? Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / l)) : 0; const px = s[0] + dx * t, pz = s[1] + dz * t; return { d: Math.hypot(x - px, z - pz), px, pz, t }; };

const all = f => ({ at: (x, z) => { let o = null, many = false; for (const s of world.secs) if (x > s.x0 - 60 && x < s.x0 + SS + 60 && z > s.z0 - 60 && z < s.z0 + SS + 60) { const l = s[f].at(x, z); if (l.length) { if (!o) o = l; else { o = many ? o : o.slice(); many = true; o.push(...l); } } } return o || []; } });
export const roadGrid = all('roads'), wallGrid = all('walls');
const rle = (a, n) => { const o = new Int16Array(n); let k = 0; for (let i = 0; i < a.length; i += 2) { o.fill(a[i + 1], k, k + a[i]); k += a[i]; } return o; };
// at the edge of the city the fine heights run into the coarse ones beyond, without a cliff
function rim(s) {
  const no = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && !(s.i + a >= 0 && s.i + a < NI && s.j + b >= 0 && s.j + b < NJ && world.has.has((s.j + b) * NI + s.i + a))) no.push([a, b]); if (!no.length) return;
  for (let j = 0; j < 231; j++) for (let i = 0; i < 231; i++) { if (i > 8 && i < 222 && j > 8 && j < 222) continue; let d = 9; for (const [a, b] of no) d = Math.min(d, Math.max(a < 0 ? i : a ? 230 - i : 0, b < 0 ? j : b ? 230 - j : 0)); if (d < 8) { const t = d / 8, k = t * t * (3 - 2 * t), q = j * 231 + i; s.H[q] = s.H[q] * k + coarse(s.x0 + i * 16, s.z0 + j * 16) * (1 - k); } }
}
// raw sector file -> decoded roads, heights, water levels, tree mask (enough for the map; grids come when it is ridden)
export function decode(w, i, j) {
  const s = { i, j, id: i + '_' + j, x0: SX0 + i * SS, z0: SZ0 + j * SS, w }; let h = 0; s.H = Float32Array.from(w.h, v => (h += v) / 100); s.LV = rle(w.lv, 231 * 231); s.TM = rle(w.tm, 920 * 920); w.h = w.lv = w.tm = null; rim(s);
  s.roadL = w.roads.map(r => ({ c: r[0], w: r[1] / 10, n: r[2], nm: r[2] < 0 ? '' : w.names[r[2]], stone: r[3], p: dec(r[4]) })); w.roads = null; return s;
}
export function* index(s) {
  s.roads = new Grid(24); s.walls = new Grid(16); let n = 0; for (const r of s.roadL) { for (let i = 0; i + 3 < r.p.length; i += 2) s.roads.add(r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r, 12); if (++n % 500 === 0) yield; }
  for (const q of s.w.solid) { const p = dec(q), m = p.length; for (let i = 0; i < m; i += 2) s.walls.add(p[i], p[i + 1], p[(i + 2) % m], p[(i + 3) % m], 1, 1.5); if (++n % 500 === 0) yield; } s.w.solid = null;
}
export function enter(s) { SG[s.j * NI + s.i] = s; world.secs.push(s); } export function leave(s) { SG[s.j * NI + s.i] = null; world.secs.splice(world.secs.indexOf(s), 1); }
export let deckG = null;
export function init(c) {
  K = c; [SX0, SZ0, SS, NI, NJ] = c.s; SG = Array(NI * NJ).fill(null); let h = 0; CH = Float32Array.from(c.h, v => (h += v) / 10); Object.assign(world, { secs: [], core: c, frame: c.s, world: [SX0, SZ0, SX0 + SS * NI, SZ0 + SS * NJ], has: new Set(c.sectors.map(s => s[1] * NI + s[0])), tour: c.tour });
  world.major = c.major.map(m => ({ c: m[0], nm: m[1] < 0 ? '' : c.names[m[1]], p: dec(m[2], 1) })); deckG = new Map();
  world.decks = c.bridges.map((b, id) => {
    let p = dec(b.p), y = b.y.map(v => v / 100); { const q = [], h = [], N = y.length; for (let i = 0; i < N; i++) { const k = h.length; if (k && Math.hypot(p[i * 2] - q[k * 2 - 2], p[i * 2 + 1] - q[k * 2 - 1]) < .6) { if (i < N - 1) continue; if (k > 1) { q.length -= 2; h.length--; } } q.push(p[i * 2], p[i * 2 + 1]); h.push(y[i]); } p = Float32Array.from(q); y = h; }
    const n = p.length / 2, nm = b.n < 0 ? '' : c.names[b.n]; let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, p[i * 2]); x1 = Math.max(x1, p[i * 2]); z0 = Math.min(z0, p[i * 2 + 1]); z1 = Math.max(z1, p[i * 2 + 1]); }
    const glass = /над Володимирським/.test(nm), m = (n >> 1) * 2, d = { id, p, y, w: glass ? 6 : b.w, glass, ow: b.o, rail: [b.l, b.r].map(l => l.map(v => v / 10)), ped: b.ped, n: nm, L, x: p[m], z: p[m + 1], b: [x0 - 20, z0 - 20, x1 + 20, z1 + 20] };
    const seen = new Set(); for (let i = 0; i + 3 < p.length; i += 2) for (let a = Math.floor((Math.min(p[i], p[i + 2]) - 18) / 64); a <= Math.floor((Math.max(p[i], p[i + 2]) + 18) / 64); a++) for (let e = Math.floor((Math.min(p[i + 1], p[i + 3]) - 18) / 64); e <= Math.floor((Math.max(p[i + 1], p[i + 3]) + 18) / 64); e++) { const k = a * 4096 + e; if (!seen.has(k)) { seen.add(k); let l = deckG.get(k); if (!l) deckG.set(k, l = []); l.push(d); } } d.S = [0]; for (let i = 1; i < n; i++) d.S.push(d.S[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1])); return d;
  });
  for (const d of world.decks) d.joint = [0, d.p.length - 2].map(e => (deckG.get(Math.floor(d.p[e] / 64) * 4096 + Math.floor(d.p[e + 1] / 64)) || []).some(o => { if (o === d) return false; for (let i = 0; i + 3 < o.p.length; i += 2) if (near([o.p[i], o.p[i + 1], o.p[i + 2], o.p[i + 3]], d.p[e], d.p[e + 1]).d < .8) return true; return false; }));
}
/** where a deck lies low and has no railing its edge slopes down to the ground: no steps to drive over */
export const SKIRT = .25, SKIRT_H = 2.2;
export const railed = (d, s, side) => { const r = d.rail[side]; for (let k = 0; k < r.length; k += 2) if (s > r[k] - .2 && s < r[k + 1] + .2) return true; return false; };
// a street that goes under the deck here (deck direction ux, uz): its cars must not be led up the side of the deck
const under = (x, z, ux, uz) => { for (const s of roadGrid.at(x, z)) { if (s[4].c > 6 || near(s, x, z).d > s[4].w / 2 + 1) continue; const a = s[2] - s[0], b = s[3] - s[1], l = Math.hypot(a, b) || 1; if (Math.abs(a * uz - b * ux) / l > .37) return true; } return false; };
const NONE = [], decksAt = (x, z) => deckG.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)) || NONE;
// surface under the wheels; cy = current height, so one can ride both over and under a bridge
export function surface(x, z, cy) {
  let g = ground(x, z), best = g, sk = null;
  for (const d of decksAt(x, z)) {
    let q = null, k = 0; for (let i = 0; i + 3 < d.p.length; i += 2) { if (Math.abs(x - d.p[i]) > 40 || Math.abs(z - d.p[i + 1]) > 40) continue; const o = near([d.p[i], d.p[i + 1], d.p[i + 2], d.p[i + 3]], x, z); if (!q || o.d < q.d) { q = o; k = i / 2; } }      // the nearest stretch only: its neighbours would make steps
    if (!q || q.d > d.w / 2 + 9) continue; let y = d.y[k] + (d.y[k + 1] - d.y[k]) * q.t, ov = q.d - d.w / 2; const i = k * 2, dx = d.p[i + 2] - d.p[i], dz = d.p[i + 3] - d.p[i + 1], l = Math.hypot(dx, dz) || 1, end = k === 0 && q.t === 0 ? 0 : k === d.y.length - 2 && q.t === 1 ? 1 : -1;
    if (end >= 0 && !d.joint[end]) ov = Math.max(Math.abs((x - q.px) * dx + (z - q.pz) * dz) / l, Math.abs((x - q.px) * dz - (z - q.pz) * dx) / l - d.w / 2);
    if (ov > .3) { if ((end < 0 && railed(d, d.S[k] + l * q.t, (x - q.px) * dz - (z - q.pz) * dx > 0 ? 0 : 1))) continue; if (y > g + .01 && !(y > g + .8 && under(x, z, dx / l, dz / l))) (sk ??= []).push(y, y - (ov - .3) * SKIRT); continue; }
    if (y - cy < .8 && cy - y < 1.6 && y > best) best = y;             // no climbing onto a deck from below
  }
  if (sk) { const b = best; for (let i = 0; i < sk.length; i += 2) if (sk[i] - b < SKIRT_H && sk[i + 1] > best && sk[i + 1] - cy < .8 && cy - sk[i + 1] < 1.6) best = sk[i + 1]; }
  return best;
}
// railings: while the ground is well below, keep the rider between the edges of the deck they are on
const onDeckAt = (d, x, z) => { let q = null, k = 0; for (let i = 0; i + 3 < d.p.length; i += 2) { if (Math.abs(x - d.p[i]) > 40 && Math.abs(x - d.p[i + 2]) > 40 || Math.abs(z - d.p[i + 1]) > 40 && Math.abs(z - d.p[i + 3]) > 40) continue; const o = near([d.p[i], d.p[i + 1], d.p[i + 2], d.p[i + 3]], x, z); if (!q || o.d < q.d) { q = o; k = i / 2; } } return q && { d: q.d, y: d.y[k] + (d.y[k + 1] - d.y[k]) * q.t, k, end: k === 0 && q.t === 0 || k === d.y.length - 2 && q.t === 1 }; };
export const deckY = (id, x, z) => onDeckAt(world.decks[id], x, z)?.y;
/** which level a traffic line runs on: lv[i] = deck id or -1 every 3 m, gap = lowest clearance under the bridges it passes. at(d, o) gives a point of the line */
export function levels(L, at) {
  const n = Math.ceil(L / 3) + 1, C = [], o = {}, lv = new Int16Array(n).fill(-1); let any = false, gap = 99;
  for (let i = 0; i < n; i++) { at(Math.min(L, i * 3), o); const g = ground(o.x, o.z), ux = Math.sin(o.a), uz = Math.cos(o.a), c = [{ y: g, id: -1, k: 0 }]; for (const d of decksAt(o.x, o.z)) { const q = onDeckAt(d, o.x, o.z); if (!q || q.end || q.d > d.w / 2 + .3 || q.y < g - .6) continue; const j = q.k * 2, dx = d.p[j + 2] - d.p[j], dz = d.p[j + 3] - d.p[j + 1], cr = Math.abs(dx * uz - dz * ux) / (Math.hypot(dx, dz) || 1), p = cr < .5 && q.d < d.w / 2; if (p && q.y > g + .4) c[0].k = .25; c.push({ y: Math.max(q.y, g), id: d.id, k: p ? 0 : 3 + cr * 3, in: q.d < d.w / 2 - .3 }); any = true; } C.push(c); }
  if (!any) return { lv: null, gap };
  for (let i = 0; i < n; i++) for (const c of C[i]) { if (!i) { c.c = c.k; continue; } c.c = 1e9; for (const b of C[i - 1]) { const v = b.c + c.k + Math.max(0, Math.abs(c.y - b.y) - .35) * 14; if (v < c.c) { c.c = v; c.b = b; } } }      // the smoothest ride through all the levels
  let c = C[n - 1].reduce((a, b) => b.c < a.c ? b : a); for (let i = n - 1; i >= 0; i--) { lv[i] = c.id; for (const e of C[i]) if (e.in && e.y - c.y > 1.7) gap = Math.min(gap, e.y - c.y); c = c.b; } return { lv, gap };
}
export function rails(p, cy, ex = 0) {
  let best = null; for (const d of decksAt(p.x, p.z)) for (let i = 0; i + 3 < d.p.length; i += 2) {
    const q = near([d.p[i], d.p[i + 1], d.p[i + 2], d.p[i + 3]], p.x, p.z), y = d.y[i / 2] + (d.y[i / 2 + 1] - d.y[i / 2]) * q.t; if (Math.abs(y - cy) > 2.2) continue; q.dk = d; q.i = i;
    const m = Math.max(.3, d.w / 2 - .45 - ex), over = q.d - m; if (!best || over < best.over) best = { over, q, m, y };
  }
  if (!best || best.over <= 0 || best.over > 6 || ground(p.x, p.z) > Math.max(cy, best.y) - .45) return false; { const { dk: d, i } = best.q, dx = d.p[i + 2] - d.p[i], dz = d.p[i + 3] - d.p[i + 1], sd = (p.x - best.q.px) * dz - (p.z - best.q.pz) * dx > 0 ? 0 : 1; if (!d.S) { d.S = [0]; for (let k = 2; k < d.p.length; k += 2) d.S.push(d.S[k / 2 - 1] + Math.hypot(d.p[k] - d.p[k - 2], d.p[k + 1] - d.p[k - 1])); } const s = d.S[i / 2] + Math.hypot(dx, dz) * best.q.t, r = d.rail[sd]; let c = false; for (let k = 0; k < r.length; k += 2) if (s > r[k] - .2 && s < r[k + 1] + .2) c = true; if (!c && surface(p.x, p.z, cy) > cy - 1) return false; }
  p.x = best.q.px + (p.x - best.q.px) / best.q.d * best.m; p.z = best.q.pz + (p.z - best.q.pz) / best.q.d * best.m; return true;
}
/** height of the lowest deck over a place, or 1e9 */
export function deckOver(x, z, pad = 0) { let y = 1e9; for (const d of decksAt(x, z)) for (let i = 0; i + 3 < d.p.length; i += 2) { const q = near([d.p[i], d.p[i + 1], d.p[i + 2], d.p[i + 3]], x, z); if (q.d < d.w / 2 + pad) y = Math.min(y, d.y[i / 2] + (d.y[i / 2 + 1] - d.y[i / 2]) * q.t); } return y; }
/** a deck low enough over this spot for a post of height h to stick through it */
export function underDeck(x, z, h) { const g = ground(x, z); for (const d of decksAt(x, z)) for (let i = 0; i + 3 < d.p.length; i += 2) { const q = near([d.p[i], d.p[i + 1], d.p[i + 2], d.p[i + 3]], x, z), t = d.y[i / 2] + (d.y[i / 2 + 1] - d.y[i / 2]) * q.t - g; if (q.d < d.w / 2 + .5 && t > .3 && t < h) return true; } return false; }
export function nearestRoad(x, z, max = 24, test) {
  let b = null; for (const s of roadGrid.at(x, z)) { if (test && !test(s[4])) continue; const q = near(s, x, z), d = q.d; if (d < max && (!b || d < b.d)) b = { ...q, r: s[4], ang: Math.atan2(s[2] - s[0], s[3] - s[1]) }; }
  return b;
}
/** how deep a point stands in a carriageway widened by gap, m; 0 or less = clear */
export function inRoad(x, z, gap = 0) { let m = -9; for (const s of roadGrid.at(x, z)) { const r = s[4]; if (r.c > 6 || r.w < 2.5) continue; const o = r.w / 2 + gap - near(s, x, z).d; if (o > m) m = o; } return m; }
/** the nearest place beside the carriageway for a post that the map puts on it; null when there is none within 16 m */
export function beside(x, z, gap) {
  if (inRoad(x, z, gap) <= 0) return [x, z]; for (let r = .5; r <= 16; r += .5) for (let i = 0; i < 16; i++) { const a = i * .3927 + r, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (inRoad(X, Z, gap) <= 0 && !wallGrid.at(X, Z).some(w => near(w, X, Z).d < .5)) return [X, Z]; } return null;
}
/** when p is inside a house, moves it just outside the nearest wall */
export function stepOut(p) {
  const in_ = (q, x, z) => { let c = false; for (let i = 0, n = q.length, j = n - 2; i < n; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
  const s = secAt(p.x, p.z); if (!s?.w?.bld) return false; const B = []; for (const b of s.w.bld) if (b[2] < 20 && Math.abs(b[0][0][0] / 100 - p.x) < 260 && Math.abs(b[0][0][1] / 100 - p.z) < 260) B.push(b[0].map(r => dec(r, 100)));
  const house = (x, z) => B.find(r => r.filter(q => in_(q, x, z)).length % 2 === 1), tight = (x, z) => [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].some(([u, v]) => house(x + u, z + v)); let moved = false;
  for (let k = 0; k < 6; k++) { const h = house(p.x, p.z); if (!h) break; const C = []; for (const q of h) for (let i = 0, n = q.length; i < n; i += 2) { const a = q[i], b = q[i + 1], c = q[(i + 2) % n], d = q[(i + 3) % n], L = Math.hypot(c - a, d - b); if (L < .3) continue; const t = Math.max(0, Math.min(1, ((p.x - a) * (c - a) + (p.z - b) * (d - b)) / L / L)), x = a + (c - a) * t, z = b + (d - b) * t; for (const e of [1, -1]) C.push([Math.hypot(x - p.x, z - p.z), x - (d - b) / L * 1.8 * e, z + (c - a) / L * 1.8 * e]); }
    C.sort((a, b) => a[0] - b[0]); const o = C.find(c => !tight(c[1], c[2])); if (!o) break; p.x = o[1]; p.z = o[2]; moved = true; }
  if (house(p.x, p.z)) for (let i = 1; i < 400; i++) { const a = i * 2.4, r = 1.6 * Math.sqrt(i) * 1.6, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!tight(x, z)) { p.x = x; p.z = z; moved = true; break; } }
  return moved;
}
export function collide(p, r) {
  let hit = false;
  for (let k = 0; k < 2; k++) for (const s of wallGrid.at(p.x, p.z)) { const q = near(s, p.x, p.z); if (q.d < r && q.d > 1e-5) { p.x = q.px + (p.x - q.px) / q.d * r; p.z = q.pz + (p.z - q.pz) / q.d * r; hit = true; } }
  return hit;
}
