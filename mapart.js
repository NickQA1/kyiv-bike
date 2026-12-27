// The big map as a clean drawn plan: one style for the stored tiles (src/maptiles.mjs) and for the live close-up.
import { world, dec } from './terrain.js';
import { canvas } from './textures.js';

export const LAND = '#eeece4', TS = 7360, TN = 3072;
const WATER = '#9fcbe4', GROUND = ['#cfe3b6', '#bcd9a0', '#e2c4a8', '#e6e0d2', '#cfe3b6', '#efd9b4', '#f3e7bd', '#c9dfae', '#dcdcda', '#ddd6bd'];
const ROAD = [['#f6b94f', '#cf8f2c', 2.2], ['#fbd471', '#d3a43e', 1.8], ['#fdeaa8', '#cbb46a', 1.5], ['#ffffff', '#c3bfb4', 1.2], ['#ffffff', '#c3bfb4', 1.2], ['#ffffff', '#c9c5ba', .9]];
const ring = (p, a) => { for (let i = 0; i < a.length; i += 2) p[i ? 'lineTo' : 'moveTo'](a[i], a[i + 1]); p.closePath(); };
const line = a => { const p = new Path2D(); for (let i = 0; i < a.length; i += 2) p[i ? 'lineTo' : 'moveTo'](a[i], a[i + 1]); return p; };
let sea = null;
function items(s) {                                         // one path per colour and sector: quick to stroke at any zoom
  if (s.plan) return s.plan; const w = s.w, o = { g: new Map(), wat: new Path2D(), b: new Path2D(), low: new Map(), r: new Map(), foot: new Path2D(), step: new Path2D() };
  for (const q of w.ground) { let p = o.g.get(q[0]); if (!p) o.g.set(q[0], p = []); const t = new Path2D(); for (const r of q[1]) ring(t, dec(r)); p.push(t); }
  for (const [, ...rs] of w.water) for (const r of rs) ring(o.wat, dec(r));
  for (const r of s.roadL) { if (r.c > 6) { (r.c === 10 ? o.step : o.foot).addPath(line(r.p)); continue; } const c = Math.min(r.c, 6), k = c * 100 + Math.round(r.w); let p = o.r.get(k); if (!p) o.r.set(k, p = new Path2D()); p.addPath(line(r.p)); }
  for (const b of w.bld) ring(o.b, dec(b[0][0], 100));
  const c = canvas(920), g = c.getContext('2d'), d = g.createImageData(920, 920); for (let i = 0; i < s.TM.length; i++) if (s.TM[i]) { d.data[i * 4] = 178; d.data[i * 4 + 1] = 212; d.data[i * 4 + 2] = 150; d.data[i * 4 + 3] = 235; } g.putImageData(d, 0, 0); o.wood = c;
  return s.plan = o;
}
export function plan(ctx, x0, z0, size, px, secs) {
  const k = px / size, l = secs.filter(s => s.x0 < x0 + size && s.x0 + 3680 > x0 && s.z0 < z0 + size && s.z0 + 3680 > z0).map(s => [s, items(s)]);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = LAND; ctx.fillRect(0, 0, px, px); ctx.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); ctx.lineJoin = ctx.lineCap = 'round'; ctx.setLineDash([]); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  for (const [s, o] of l) ctx.drawImage(o.wood, s.x0, s.z0, 3680, 3680);
  for (const [, o] of l) for (const [t, ps] of o.g) { ctx.fillStyle = GROUND[t]; for (const p of ps) ctx.fill(p, 'evenodd'); }
  if (!sea) { sea = new Path2D(); for (const [, ...rs] of world.core.water) for (const r of rs) ring(sea, dec(r, 1)); } ctx.fillStyle = WATER; ctx.fill(sea, 'evenodd'); for (const [, o] of l) ctx.fill(o.wat, 'evenodd');
  if (k > .3) { ctx.strokeStyle = '#fbf9f3'; ctx.lineWidth = Math.max(2, 1 / k); for (const [, o] of l) ctx.stroke(o.foot); ctx.strokeStyle = '#d9a58f'; ctx.setLineDash([.6, .5]); ctx.lineCap = 'butt'; ctx.lineWidth = 2.6; for (const [, o] of l) ctx.stroke(o.step); ctx.setLineDash([]); ctx.lineCap = 'round'; }
  const pass = (test, casing) => { for (let c = 6; c >= 0; c--) { const [f, e, m] = ROAD[Math.min(c, 5)]; ctx.strokeStyle = casing ? e : f; for (const [, o] of l) for (const [q, p] of o.r) if (Math.floor(q / 100) === c) { ctx.lineWidth = Math.max(q % 100, m / k) + (casing ? 1.6 / k : 0); ctx.stroke(p); } } };
  pass(0, true); pass(0, false);
  ctx.fillStyle = '#d3ccc0'; ctx.strokeStyle = '#aba292'; ctx.lineWidth = Math.min(.8, .8 / k); for (const [, o] of l) { ctx.fill(o.b); if (k > .35) ctx.stroke(o.b); }
  for (const casing of [true, false]) for (const d of world.decks) { if (d.b[0] > x0 + size || d.b[2] < x0 || d.b[1] > z0 + size || d.b[3] < z0) continue; const c = d.ped ? null : ROAD[d.w > 14 ? 0 : d.w > 9 ? 1 : 3]; ctx.lineCap = 'butt'; ctx.strokeStyle = casing ? '#8d8778' : c ? c[0] : '#fbf9f3'; ctx.lineWidth = Math.max(d.w, 1.2 / k) + (casing ? 2 / k : 0); ctx.stroke(d.plan ||= line(d.p)); }
  ctx.lineCap = 'round';
}

// stored tiles: 2 x 2 sectors each, decoded small while zoomed out, a handful kept
const got = new Map(); let n = 0, small = false;
export const smallTiles = v => { small = v; };           // phones: full-size tiles take 38 MB each
export function tiles(L, T, R, B, fine, redraw) {
  const [X, Z] = world.frame, out = [], have = tiles.have ||= new Set(world.core.sectors.map(([i, j]) => (i >> 1) + '_' + (j >> 1)));
  for (let i = Math.floor((L - X) / TS); i <= Math.floor((R - X) / TS); i++) for (let j = Math.floor((T - Z) / TS); j <= Math.floor((B - Z) / TS); j++) {
    const id = i + '_' + j; if (!have.has(id)) continue; const want = id + (fine ? 'f' : 'c'); let e = got.get(want);
    if (!e) { got.set(want, e = { t: 0, im: null }); const o = e; fetch(`./o/map_${id}.webp`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { const p = small ? (fine ? 2048 : 1024) : fine ? TN : TN / 2; return createImageBitmap(b, { resizeWidth: p, resizeHeight: p, resizeQuality: 'high' }); }).then(im => { o.im = im; redraw(); }).catch(() => setTimeout(() => got.delete(want), 1500)); }
    e.t = ++n; const im = e.im || got.get(id + (fine ? 'c' : 'f'))?.im; if (im) out.push([im, X + i * TS, Z + j * TS]);
  }
  for (const [f, max] of small ? [['f', 2], ['c', 6]] : [['f', 5], ['c', 12]]) { const a = [...got].filter(([k, e]) => k.endsWith(f) && e.im).sort((p, q) => p[1].t - q[1].t); while (a.length > max && a[0][1].t < n - (small ? 6 : 14)) { const [k, e] = a.shift(); e.im.close(); got.delete(k); } }
  return out;
}
export function dropTiles() { for (const e of got.values()) e.im?.close(); got.clear(); }
