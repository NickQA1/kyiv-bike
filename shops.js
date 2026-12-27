// Street shops near the rider: a shopfront under every mapped sign, and dressed facades for supermarkets and big stores.
import { ShopKit, KIND, S_, chainOf } from './shopkit.js';
import { ground, hash } from './terrain.js';
import { centre, hug } from './lm_malls.js';
import { slabs } from './lm_district.js';
import { LMS } from './landmarks.js';

const FOOD = /атб|сільпо|новус|novus|фора|маркет|market|продукт|м.?ясо|м.?ясн|овоч|фрукт|хліб|пекарн|bakery|вино|wine|алко|пиво|beer|риба|food|кулин|roshen|рошен|солод|цукер/i, SH = /взут|shoe|сумк|bag|інтертоп|intertop|ecco|sport|nike|adidas|puma/i, TE = /техн|comfy|фокстрот|алло|apple|store|mobile|phone|комп|цитрус|електр|світл|київстар|vodafone|lifecell/i, BO = /книг|book|іграш|toy|канц|подарун|зоо|zoo|дит|мебл|jysk|декор|дім|home|буд/i, FL = /квіт|flower|флор|garden|сад/i, PH = /аптек|pharm|космет|brocard|єва|eva|prostor|watsons|оптик|beauty|салон|barber|перук|nail|стомат|dent|клін|мед|лаб/i;
const kind = o => { const s = o.s; return FL.test(s) ? KIND.flowers : FOOD.test(s) ? KIND.food : PH.test(s) ? KIND.beauty : SH.test(s) ? KIND.shoes : TE.test(s) ? KIND.tech : BO.test(s) ? KIND.gift : [KIND.cafe, hash(o.id, 5) < .6 ? KIND.fashion : KIND.gift, KIND.cafe, KIND.shoes, KIND.gift, KIND.beauty, KIND.beauty, KIND.tech][o.c]; };
const FR = ['#2b2e31', '#4a3527', '#dedbd3', '#23402f', '#3a2f45', '#5d6468', '#6b2f22', '#1f3550'], AW = [['#b3363a', '#f4efe4'], ['#2f6a4c', '#f4efe4'], ['#2c4f86', '#f1f1ec'], ['#c98a2e', '#f7efdc'], ['#3a3d41', '#d9d4c8']];

function front(k, o) {                                         // local frame: sign centre on the wall, +z to the street, y = 0 at the wall base
  const h = (a, b = 1) => hash(Math.round(o.x * 10) + a * 131, Math.round(o.z * 10) + b), w = o.w + .1, top = 3.16, ch = chainOf(o.s), c = ch ? ch[1] : FR[h(1) * FR.length | 0], kd = kind(o), open = h(2) < .1 ? .05 : .3 + h(3) * .7, W = (u, Y, e = 0) => [u - w / 2, Y, e], dw = w < 2.3 ? .85 : 1.05, side = h(4) < .5, y0 = Math.max(o.gl, o.gr) + .02 - o.y0, low = Math.min(o.gl, o.gr) - .3 - o.y0;
  if (top - y0 < 1.9) return;
  k.slab('paint', W, 0, low, w, y0 + .1, .3, '#77746e'); k.slab('paint', W, 0, top - .02, w, top + .86, .13, ch || h(5) < .6 ? c : '#2b2e31'); k.slab('paint', W, 0, y0, .13, top, .2, c); k.slab('paint', W, w - .13, y0, w, top, .2, c); k.slab('paint', W, .13, top - .16, w - .13, top, .19, c);
  const a = side ? .13 : w - .13 - dw, b = a + dw, x0 = side ? b + .09 : .13, x1 = side ? w - .13 : a - .09, dt = Math.min(top - .16, y0 + 2.5);
  // door
  k.bay(W, a, y0 + .1, b, dt, .1, kd, open); if (dt < top - .2) k.bay(W, a, dt + .06, b, top - .16, .1, kd, open); const m = h(6) < .5 ? '#c9ced1' : c; for (const [p, q, r, s] of [[a, y0 + .1, a + .07, dt], [b - .07, y0 + .1, b, dt], [a, dt - .02, b, dt + .07], [a, y0 + .1, b, y0 + .3]]) k.slab('paint', W, p, q, r, s, .16, m); { const u = side ? b - .16 : a + .13; k.slab('paint', W, u, y0 + .95, u + .035, y0 + 1.5, .22, '#e3e6e7'); } if (side) k.slab('paint', W, b, y0, b + .09, top - .16, .2, c); else k.slab('paint', W, a - .09, y0, a, top - .16, .2, c);
  // display window
  if (x1 - x0 > .5) { const pl = kd === KIND.cafe ? .55 : .38; k.slab('paint', W, x0, y0, x1, y0 + pl, .22, c); k.bay(W, x0, y0 + pl, x1, top - .16, .1, kd, open); const n = Math.max(1, Math.round((x1 - x0) / 1.7)); for (let i = 1; i < n; i++) { const u = x0 + (x1 - x0) * i / n; k.slab('paint', W, u - .025, y0 + pl, u + .025, top - .16, .15, c); } if (h(7) < .4) k.slab('paint', W, x0, top - .75, x1, top - .7, .15, c); }
  // striped awning
  if (k.hi && !ch && w > 2.3 && (o.c < 2 || o.c === 6) && h(8) < .5) { const [p, q] = AW[h(9) * AW.length | 0], n = Math.max(5, Math.round(w / .36)), Y = top - .02, d = 1.05; for (let i = 0; i < n; i++) { const u = w * i / n, v = w * (i + 1) / n, C = i % 2 ? p : q; k.quad('paint', W(u, Y - .5, d), W(v, Y - .5, d), W(v, Y, .16), W(u, Y, .16), C); k.quad('paint', W(u, Y - .7, d), W(v, Y - .7, d), W(v, Y - .5, d), W(u, Y - .5, d), C); } for (const u of [.03, w - .03]) k.poly('paint', [W(u, Y - .5, d), W(u, Y, .16), W(u, Y - .5, .16)], p); }
  // lamps over the sign, plants by the door
  if (k.hi && w > 2) for (const f of w > 4 ? [.2, .5, .8] : [.3, .7]) { k.slab('paint', W, w * f - .02, top + .9, w * f + .02, top + .94, .5, '#2b2e31'); k.lit = 1.5; k.box('paint', w * f - w / 2, top + .8, .5, .12, .12, .12, '#fff0cf', { bottom: true }); k.lit = 0; }
  if (k.hi && (kd === KIND.cafe || kd === KIND.flowers) && w > 2.6) for (const u of kd === KIND.flowers ? [x0 + .4, (x0 + x1) / 2, x1 - .4] : [x0 + .35, x1 - .35]) { k.lathe('paint', u - w / 2, y0 - .05, .62, [[.16, 0], [.22, .42], [.18, .43]], ['#8a5a3c', '#5d6468', '#d9d4c8'][h(u) * 3 | 0], 7); for (let i = 0; i < 4; i++) k.lathe('paint', u - w / 2 + (h(i, 9) - .5) * .2, y0 + .32 + i * .1, .62 + (h(i, 8) - .5) * .18, [[0, 0], [.2, .13], [.13, .28], [0, .34]], kd === KIND.flowers && i > 1 ? ['#e77a9b', '#f6e27a', '#d94848'][h(i, 7) * 3 | 0] : ['#4e8a4a', '#3a6b3b'][i % 2], 6); }
}

// ---------- supermarkets and stores: [walls, belt, letters, panel behind letters, piers]
const ANY = [[['#d8d5cc', '#cfcbc0'], '#3a3e42', '#ffffff', '#3a3e42'], [['#5a6066', '#525960'], '#c9ced1', '#ffffff', '#33383d'], [['#c9b79a', '#c0ad8e'], '#5b4632', '#fff0cf', '#5b4632'], [['#e6e8e8', '#dadede'], '#2f6a8a', '#ffffff', '#2f6a8a'], [['#a65a3e', '#9c5338'], '#33302d', '#ffe9c4', '#33302d'], [['#dfe0dc', '#d5d7d2'], '#7a2f3a', '#ffffff', '#7a2f3a'], [['#70808a', '#687882'], '#e6e8e8', '#ffffff', '#2c3b45'], [['#e4dccb', '#dad1be'], '#3f6b4a', '#ffffff', '#3f6b4a']];
// a chain supermarket on the ground floor of another building: [name, brand, x dm, z dm, facing degrees, width dm]; local frame like front()
function chain(k, s, gl, gr) {
  const w = s[5] / 10, [cl, belt, ink, pan] = S_[s[1]], W = (u, Y, e = 0) => [u - w / 2, Y, e], y0 = Math.max(gl, gr) + .04, low = Math.min(gl, gr) - .3, gh = Math.max(3, y0 + 2.6), top = gh + 1.15, kd = s[1] === 'mcd' ? KIND.cafe : s[1] === 'leroy' ? KIND.gift : KIND.food, dw = Math.min(3, w * .34), n = Math.max(1, Math.round((w - dw) / 2 / 2.5)), sw = (w - dw) / 2 / n;
  k.slab('paint', W, 0, low, w, y0 + .12, .34, '#6f7274'); k.slab('paint', W, 0, gh, w, top, .3, pan); k.slab('paint', W, 0, gh - .14, w, gh, .55, belt); k.slab('paint', W, 0, top, w, top + .08, .42, belt);
  for (const x0 of [0, (w + dw) / 2]) for (let i = 0; i < n; i++) { const u = x0 + i * sw, v = u + sw; k.slab('paint', W, u, y0, v, y0 + .42, .28, cl[0]); k.bay(W, u + .1, y0 + .42, v - .1, gh - .14, .12, i === n - 1 && x0 && n > 1 ? KIND.cafe : kd, .7); for (const e of [u, v - .1]) k.slab('paint', W, e, y0, e + .1, gh - .14, .24, belt); }
  const a = (w - dw) / 2, dt = Math.min(gh - .14, y0 + 2.45); k.bay(W, a, y0 + .12, a + dw, gh - .14, .12, kd, 1); for (const [p, q, r, t] of [[a, y0, a + .09, gh - .14], [a + dw - .09, y0, a + dw, gh - .14], [a, dt - .05, a + dw, dt + .05], [a + dw / 2 - .05, y0, a + dw / 2 + .05, dt], [a + dw / 4 - .02, y0, a + dw / 4 + .02, dt], [a + dw * .75 - .02, y0, a + dw * .75 + .02, dt]]) k.slab('paint', W, p, q, r, t, .22, '#d3d8da');
  k.slab('paint', W, a - .3, gh - .3, a + dw + .3, gh - .14, 1.2, belt);
  k.text(s[1] === 'mcd' ? s[0] : s[0].toUpperCase(), 0, gh + .2, .33, .75, ink, { max: w * .82, lit: 1.3, depth: .1 });
}
function dress(k, s) {
  const [n, br, b, h, m, f, p] = s, tall = { epi: 11, metro: 9.5, leroy: 10, auchan: 10.5 }[br] || 0, H = Math.max(tall, h / 10 + .12), sd = hash(p[0], p[1]), [cl, belt, ink, pan] = S_[br] || br && S_.fuel || ANY[sd * ANY.length | 0], gh = H < 5.4 ? H - .25 : Math.min(br === 'epi' || br === 'metro' ? 5 : 4.6, H * .75), cx = s.x, cz = s.z, y0 = b / 10, g = (u, v) => ground(cx + u, cz + v) - y0, big = H - gh > 1.8, d = { p, c: [cx, cz], f, m }, N = p.length / 2, len = i => Math.hypot(p[i * 2] - p[(i + 1) % N * 2], p[i * 2 + 1] - p[(i + 1) % N * 2 + 1]) / 10, L = len(m), dw = Math.min(10, Math.max(3.4, L * .3)), alt = [...Array(N).keys()].filter(i => i !== m && +f[i] && len(i) > 9).sort((a, c) => len(c) - len(a))[0], food = br && !['epi', 'leroy', 'jysk', 'tech'].includes(br);
  const sl = slabs(3.2, [[gh - .1, H - .1, cl, .15]]), T = (k, l, W, i, lod) => { k.quad('wall', W(0, -.5, .1), W(l, -.5, .1), W(l, H, .1), W(0, H, .1), cl[1]); if (big) sl(k, l, W, i, lod); };
  const K = centre(k, d, 0, g, { sheath: 1, lid: tall > h / 10, H, gh, tile: T, cap: belt, over: .35, belt, pier: cl[0], few: br === 'mcd' ? .12 : food || br ? .45 : .2, bay: 4.6, kinds: br === 'mcd' ? [KIND.cafe] : food ? [KIND.food, KIND.food, KIND.food, KIND.cafe] : br === 'epi' || br === 'leroy' ? [KIND.gift, KIND.tech, KIND.flowers] : null, ads: s[7] ? null : [Math.min(4.4, (H - gh) * 1.1), Math.min(4, (H - gh) - 1.3), food ? .3 : .4, 5], doors: [[m, .5, dw + 1]], free: [[m, .5, 34], [alt ?? m, .5, 34]] });
  K.door(m, .5, dw, Math.min(gh + (big ? .2 : 0), 4.8), { deep: 1.3, cd: 2, canopy: gh > 4, kd: br === 'mcd' ? KIND.cafe : food ? KIND.food : KIND.gift, col: belt });
  const up = n.length > 3 && !br || br === 'mcd' ? n : n.toUpperCase(), hh = big ? Math.min(tall ? 3.4 : 2.6, (H - gh) * .42, (L * .8) / (up.length * .72)) : Math.min(1.5, (L * .8) / (up.length * .72)), put = (i, q) => { if (q < .45) return; big ? K.sign(i, .5, up, gh + (H - gh - q) * .45, q, ink, { bg: pan, max: len(i) * .8 }) : K.roof(i, .5, up, q, br === 'mcd' ? '#ffc72c' : ink === '#ffffff' ? pan : ink, { up: .6, e: .5, max: len(i) * .85 }); }; put(m, hh); if (alt != null) put(alt, Math.min(hh, len(alt) * .8 / (up.length * .72)));
}

// ---------- petrol stations and restaurants with their grounds; positions come from stores.json, local frame: site centre, y = height above G0
const GRADE = [['95', '59.90'], ['95+', '62.90'], ['ДП', '58.90'], ['ГАЗ', '34.90']];
const rim = p => { const n = p.length / 2, q = [...Array(n).keys()].map(i => [p[i * 2] / 10, p[i * 2 + 1] / 10]); let A = 0; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } return A > 0 ? q.reverse() : q; };   // seen from outside every wall runs left to right
function totem(k, t, col, name, fuel, o) {
  const [wl, belt, ink, pan] = col, H = fuel ? 7.4 : 10.5, W = 2.1, D = .42;
  k.at(t[0] - o.x, o.g(t[0], t[1]), t[1] - o.z, t[2], () => {
    k.box('paint', 0, -.4, 0, W + .3, .75, D + .3, '#8b8d8f');
    if (fuel) { k.box('paint', 0, .3, 0, W, H - .3, D, '#2b2f34'); k.box('paint', 0, H - 2.1, 0, W + .12, 2.1, D + .1, pan); k.box('paint', 0, H - 2.3, 0, W + .12, .2, D + .1, belt); k.box('paint', 0, .35, 0, W + .06, .5, D + .06, belt); }
    else { for (const x of [-.55, .55]) k.box('paint', x, .3, 0, .22, H - 2.6, .22, '#4a4e52'); k.box('paint', 0, H - 2.4, 0, 2.7, 2.4, D, '#c8202a'); k.box('paint', 0, H - 3.3, 0, 2.7, .8, D, '#3a332d'); }
    for (const a of [0, Math.PI]) k.at(0, 0, 0, a, () => { const z = D / 2 + .07;
      if (!fuel) { k.text('M', 0, H - 2.15, z, 1.75, '#ffc72c', { lit: 1.6, depth: .12 }); k.text(name, 0, H - 3.1, z, .4, '#ffffff', { lit: 1.2, depth: .06, max: 2.45 }); return; }
      k.text(name, 0, H - 1.3, z, .62, ink, { lit: 1.5, depth: .08, max: W * .92 });
      GRADE.forEach(([n, p], i) => { const y = H - 3.15 - i * .82; k.slab('paint', (u, Y, e = 0) => [u, Y, D / 2 + e], -W / 2 + .1, y - .12, W / 2 - .1, y + .6, .03, '#15181b'); k.text(n, -.55, y, z, .4, '#ffffff', { lit: 1, flat: true, max: .8 }); k.text(p, .42, y, z, .42, i === 3 ? '#7dff8a' : '#ffd24a', { lit: 1.8, flat: true, max: 1 }); }); });
  });
}
function station(k, s, o) {
  const col = S_[s.k] || S_.fuel, [, belt, , pan] = col, ink = col[2], hi = k.hi;
  for (const [h, b, p] of s.c) { const y1 = b / 100 + h / 10 - o.y + .03, y0 = y1 - .95, q = rim(p).map(([x, z]) => [x - o.x, z - o.z]), n = q.length;
    const E = q.map((a, i) => { const c = q[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); return { a, c, L, W: (u, Y, e = 0) => [a[0] + (c[0] - a[0]) * u / L - (c[1] - a[1]) / L * e, Y, a[1] + (c[1] - a[1]) * u / L + (c[0] - a[0]) / L * e] }; });
    k.cap('paint', q, y0 + .03, '#f1f3f4', true); k.lit = .5; for (const { L, W } of E) if (L > .3) k.slab('paint', W, -.1, y0, L + .1, y1, .1, pan); k.lit = 0; for (const { L, W } of E) if (L > .3) { k.slab('paint', W, -.14, y0 - .03, L + .14, y0 + .13, .15, belt); k.slab('paint', W, -.14, y1 - .06, L + .14, y1 + .02, .15, '#d5d9dc'); }
    for (const e of E.filter(e => e.L > 6).sort((a, c) => c.L - a.L).slice(0, 4)) k.at(...e.W(e.L / 2, y0 + .24, .12), Math.atan2(-(e.c[1] - e.a[1]) / e.L, (e.c[0] - e.a[0]) / e.L), () => k.text(s.n, 0, 0, 0, .52, ink, { lit: 1.5, depth: .1, max: e.L * .7 }));
    if (hi) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const f = q.flat(); k.lit = 2.2; for (let x = x0 + 2; x < x1; x += 4.2) for (let z = z0 + 2; z < z1; z += 4.2) if ([[.6, .6], [-.6, .6], [.6, -.6], [-.6, -.6]].every(([a, b]) => inPoly(f, x + a, z + b))) k.box('paint', x, y0 - .02, z, .7, .06, .7, '#fff8e6', { bottom: true }); k.lit = 0; }
  }
  s.i.forEach(([X, Z, a, l], n) => { const y = o.g(X, Z), top = Math.min(...s.c.map(c => c[1] / 100 + c[0] / 10 - .95)) - o.y; k.at(X - o.x, y, Z - o.z, a, () => {
    k.box('paint', 0, -.35, 0, 1.15, .5, l, '#c3c6c8'); for (const e of [-1, 1]) { k.box('paint', 0, .1, e * (l / 2 - .22), .3, top - y - .1, .3, '#dfe3e6'); k.box('paint', 0, .15, e * (l / 2 - .22), .36, 1, .36, belt); }
    for (const z of l > 3.6 ? [-l * .18, l * .18] : [0]) k.at(0, .15, z, 0, () => {
      k.box('paint', 0, 0, 0, .56, 1.5, .86, '#eceff1'); k.box('paint', 0, 1.5, 0, .6, .42, .92, pan); k.box('paint', 0, 0, 0, .6, .22, .9, '#3a3e42');
      for (const f of [1, -1]) k.at(0, 0, 0, f * Math.PI / 2, () => { k.lit = 1.2; k.slab('paint', (u, Y, e = 0) => [u, Y, .28 + e], -.27, 1.08, .27, 1.4, .02, '#1b3d4c'); k.lit = 0; if (!hi) return; ['#2f9b4f', '#e2b51f', '#2b2e31'].forEach((c, i) => { const u = -.27 + i * .27; k.slab('paint', (v, Y, e = 0) => [v, Y, .28 + e], u - .07, .62, u + .07, .94, .1, c); k.tube('paint', [[u, .72, .38], [u + .03, .3, .52], [u + .06, .24, .46], [u + .1, .9, .3]], .018, '#1d1f21', 5); }); });
    });
    if (hi) k.at(0, .15, 0, 0, () => { if (n % 2) k.box('paint', .32, 0, 0, .3, .62, .3, '#4b5157'); else { k.box('paint', .3, 0, 0, .34, .5, .3, belt); k.box('paint', .3, .5, 0, .3, .2, .26, '#9fd3ea'); } });
  }); });
  if (s.t) totem(k, s.t, col, s.n, true, o);
}
function yard(k, s, o) {   // the restaurant's own ground: terrace, play corner, order board, bikes, flowers
  const on = (t, f) => { if (t) k.at(t[0] - o.x, o.g(t[0], t[1]), t[1] - o.z, t[2], f); }, hi = k.hi, WD = '#8a6242', DK = '#3a3d40';
  on(s.te, () => {
    for (let x = -4; x <= 4.01; x += 2) k.box('paint', x, -.1, 2.35, .07, .95, .07, DK); k.box('paint', 0, .8, 2.35, 8.1, .06, .09, WD); for (const x of [-4, 4]) k.box('paint', x, -.1, 0, .09, .95, 4.6, '#5f7f4c');
    for (let i = 0; i < 3; i++) for (let j = 0; j < (hi ? 2 : 1); j++) { const x = -2.6 + i * 2.6, z = -1.05 + j * 2; k.lathe('paint', x, .02, z, [[.24, 0], [.05, .05], [.05, .7], [.4, .71], [.4, .75], [0, .75]], WD, 10); for (const e of [-1, 1]) { k.box('paint', x + e * .72, .42, z, .4, .05, .4, '#c8202a'); k.box('paint', x + e * .9, .42, z, .05, .45, .4, '#c8202a'); if (hi) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box('paint', x + e * .72 + a * .16, 0, z + b * .16, .03, .42, .03, DK); }
      if ((i + j) % 2 === 0) { k.box('paint', x, .75, z, .05, 1.65, .05, '#d9dcde'); k.lathe('paint', x, 2.15, z, [[1.25, 0], [1.22, .05], [0, .5]], i % 2 ? '#ffc72c' : '#c8202a', 8); } }
  });
  on(s.pl, () => {
    const P = [[-1.2, -1], [1.2, -1], [1.2, 1], [-1.2, 1]]; for (const [x, z] of P) k.box('paint', x, 0, z * .9 - .8, .13, 2.9, .13, '#2f6fb2'); k.box('paint', 0, 1.35, -.8, 2.5, .1, 1.9, '#ffc72c'); k.poly('paint', [[-1.4, 2.8, .25], [1.4, 2.8, .25], [1.4, 3.6, -.8], [-1.4, 3.6, -.8]], '#c8202a'); k.poly('paint', [[1.4, 2.8, -1.85], [-1.4, 2.8, -1.85], [-1.4, 3.6, -.8], [1.4, 3.6, -.8]], '#c8202a');
    k.quad('paint', [-.45, .25, 2.4], [.45, .25, 2.4], [.45, 1.45, .1], [-.45, 1.45, .1], '#e9b21a'); for (const x of [-.5, .5]) k.quad('paint', [x, .2, 2.4], [x, .55, 2.4], [x, 1.8, .1], [x, 1.4, .1], '#c8202a'), k.quad('paint', [x, .55, 2.4], [x, .2, 2.4], [x, 1.4, .1], [x, 1.8, .1], '#c8202a');
    for (let i = 0; i < 5; i++) k.box('paint', -1.75, .2 + i * .27, -1.6 + i * .1, .9, .06, .2, WD); for (const [x, c] of [[-2.2, '#2f9b4f'], [2.2, '#2f6fb2']]) { k.box('paint', x, 0, 1.6, .1, .45, .1, DK); k.box('paint', x, .45, 1.6, .28, .35, .85, c); }
    if (hi) for (const z of [-2.5, 2.5]) for (let x = -3; x <= 3.01; x += .5) k.box('paint', x, 0, z, .06, .75, .06, ['#c8202a', '#ffc72c', '#2f9b4f', '#2f6fb2'][Math.abs(Math.round(x * 2)) % 4]);
  });
  on(s.me, () => { k.box('paint', 0, -.2, 0, 3.3, .4, .5, '#8b8d8f'); k.box('paint', 0, .2, 0, 3.2, 2.1, .24, DK); for (let i = 0; i < 3; i++) { k.ad((u, Y, e = 0) => [u, Y, .12 + e], -1.52 + i * 1.03, .45, -.54 + i * 1.03, 1.9, .02, i + 1, 1.1); k.at(0, 0, 0, Math.PI, () => k.ad((u, Y, e = 0) => [u, Y, .12 + e], -1.52 + i * 1.03, .45, -.54 + i * 1.03, 1.9, .02, i + 4, 1.1)); } k.text('МакДрайв', 0, 1.98, .14, .22, '#ffc72c', { lit: 1.4, flat: true }); });
  on(s.bk, () => { for (let i = 0; i < 4; i++) k.tube('paint', [[-1.2 + i * .8, 0, -.4], [-1.2 + i * .8, .75, -.35], [-1.2 + i * .8, .75, .35], [-1.2 + i * .8, 0, .4]], .03, '#9ea4a8', 6); });
  for (const f of s.fl || []) on(f, () => { k.box('paint', 0, -.2, 0, 3.4, .65, .9, '#6a5647'); for (let i = 0; i < (hi ? 11 : 5); i++) { const x = -1.5 + i * (hi ? .3 : .75), z = (hash(i, s.x) - .5) * .5; k.lathe('paint', x, .4, z, [[0, 0], [.2, .1], [.16, .26], [0, .34]], i % 3 ? '#4e8a4a' : ['#d94848', '#f6d23a'][i % 2], 6); } });
  if (s.t) totem(k, s.t, S_.mcd, s.n, false, o);
}
const inPoly = (p, x, z) => { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
export const SITES = [], siteColour = k => k === 'mcd' ? ['#c8202a', '#ffc72c'] : [(S_[k] || S_.fuel)[3], (S_[k] || S_.fuel)[2]];   // for the map

export class Shops {
  constructor(scene, q, lab) { this.scene = scene; this.q = q; this.lab = lab; this.C = 48; this.cells = new Map(); this.st = []; this.si = []; this.live = new Map(); lab.skip = o => this.taken(o);
    fetch('./o/stores.json').then(r => { if (!r.ok) throw new Error('stores ' + r.status); return r.json(); }).then(l => { const t = l.at(-1); if (t.sites) { l.pop(); for (const [x, z] of t.pins) SITES.push({ k: 'mcd', n: "McDonald's", x, z }); for (const s of t.sites) { if (s.s) { s.s[7] = 1; l.push(s.s); } s.r += 14; this.si.push(s); SITES.push(s); } } for (const s of l) { if (s.length === 6) { s.x = s[2] / 10; s.z = s[3] / 10; s.r = s[5] / 20; s.a = s[4] * Math.PI / 180; continue; } const p = s[6], n = p.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += p[i * 2]; z += p[i * 2 + 1]; } s.x = Math.round(x / n / 10); s.z = Math.round(z / n / 10); s.r = 0; for (let i = 0; i < n; i++) s.r = Math.max(s.r, Math.hypot(p[i * 2] / 10 - s.x, p[i * 2 + 1] / 10 - s.z)); } this.st = l; }).catch(e => console.warn(e.message)); }
  taken(o) { return o.tk ??= this.st.length ? this.st.some(s => Math.abs(s.x - o.x) < s.r + 3 && Math.abs(s.z - o.z) < s.r + 3 && (s[6] ? hug(s[6], o.x, o.z, 1.2) : this.over(s, o))) : null; }
  over(s, o) { const c = Math.cos(s.a), n = Math.sin(s.a), X = o.x - s.x, Z = o.z - s.z; return Math.abs(X * n + Z * c) < 2.5 && Math.abs(X * c - Z * n) < s.r + o.w / 2 + .1; }
  free(G) { this.scene.remove(G); G.traverse(o => o.geometry?.dispose()); }
  update(x, z, n = 1) {
    const r = this.q.hi ? 110 : 66, R = this.q.hi ? 280 : 150, C = this.C, by = new Map(), want = [];
    this.lab.around(x, z, r + C, o => { if (o.t !== 'sign' || this.taken(o) || (o.hm ??= LMS.some(l => Math.abs(l.x - o.x) < 55 && Math.abs(l.z - o.z) < 55 && Math.hypot(l.x - o.x, l.z - o.z) < 55))) return; const k = Math.floor(o.x / C) + ',' + Math.floor(o.z / C); (by.get(k) || by.set(k, []).get(k)).push(o); });
    for (const [k, c] of this.cells) { const l = by.get(k), d = Math.hypot(c.x - x, c.z - z); if (d > r + C || !l && d < r || l && d < r && l.length !== c.n) { this.free(c.G); this.cells.delete(k); } }
    for (const [k, l] of by) if (!this.cells.has(k)) { const [i, j] = k.split(',').map(Number), cx = (i + .5) * C, cz = (j + .5) * C, d = Math.hypot(cx - x, cz - z); if (d < r) want.push([d, () => { const kit = new ShopKit(this.q.hi), y = ground(cx, cz); for (const o of l) { const s = Math.sin(o.a), c = Math.cos(o.a), y0 = Math.max(o.y, ground(o.x + s, o.z + c) - .4), e = o.w / 2; o.y0 = y0; o.gl = ground(o.x - c * e + s * .3, o.z + s * e + c * .3); o.gr = ground(o.x + c * e + s * .3, o.z - s * e + c * .3); kit.at(o.x - cx, y0 - y, o.z - cz, o.a, () => front(kit, o)); } const G = kit.finish(cx, y, cz); G.traverse(m => { m.castShadow = false; }); this.scene.add(G); this.cells.set(k, { G, x: cx, z: cz, n: l.length }); }]); }
    for (const s of this.st) { const d = Math.hypot(s.x - x, s.z - z) - s.r, L = this.live.get(s); if (L && d > R + 60) { this.free(L); this.live.delete(s); } else if (!L && d < R) want.push([d + 20, () => { const kit = new ShopKit(this.q.hi); let G; if (s[6]) { dress(kit, s); G = kit.finish(s.x, s[2] / 10, s.z); } else { const c = Math.cos(s.a), n = Math.sin(s.a), e = s.r, y = ground(s.x + n, s.z + c); kit.at(0, 0, 0, s.a, () => chain(kit, s, ground(s.x - c * e + n * .5, s.z + n * e + c * .5) - y, ground(s.x + c * e + n * .5, s.z - n * e + c * .5) - y)); G = kit.finish(s.x, y, s.z); G.traverse(m => { m.castShadow = false; }); } this.scene.add(G); this.live.set(s, G); }]); }
    for (const s of this.si) { const d = Math.hypot(s.x - x, s.z - z) - s.r, L = this.live.get(s), F = this.q.hi ? 330 : 190; if (L && d > F + 60) { this.free(L); this.live.delete(s); } else if (!L && d < F) want.push([d, () => { const kit = new ShopKit(this.q.hi), y = ground(s.x, s.z), o = { x: s.x, z: s.z, y, g: (a, b) => ground(a, b) - y }; (s.k === 'mcd' ? yard : station)(kit, s, o); const G = kit.finish(s.x, y, s.z); this.scene.add(G); this.live.set(s, G); }]); }
    want.sort((a, b) => a[0] - b[0]); for (const w of want.slice(0, n)) w[1](); return want.length - n;
  }
}
