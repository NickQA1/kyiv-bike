// First-person cockpit: handlebar, levers, cables, bell, speed display and two gloved hands. Origin = the bike's head point (0,.92,.36); +z forward, y up.
// Hands: MakeHuman base mesh (CC0), posed and painted by src/people_grip.py + src/people_hand.py. Fabric and leather relief: Poly Haven (CC0).
import * as THREE from './lib/three.module.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0);
let D = null;
const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export async function loadCockpit(q = {}) {
  if (D) return D; const tl = new THREE.TextureLoader(), tx = (n, srgb ) => tl.loadAsync(n.startsWith('data:') ? n : './m/' + n).then(t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const [j, c, n, r, sc, sn, sr] = await Promise.all([fetch('./m/hand_l.json').then(r => { if (!r.ok) throw new Error('hand_l.json ' + r.status); return r.json(); }), tx('hand_c.webp', true), tx('hand_n.webp'), tx('hand_r.webp'), tx('hand_sc.webp', true), tx('hand_sn.webp'), tx('data:image/webp;base64,UklGRrYAAABXRUJQVlA4IKoAAAAQCACdASpAAAABPp1Oo00lpKMiIogAsBOJZ27dXmygGglZX+AMeQmzzMfTXxEH018RB9NfEQfTXxEFoiUVsotrUjW7o4sx9MAAAP7vzp/9ej/89H/56P9X30fcypKErLAVL6yHPavHx5qNDSEYejYw9Gxh8d6/Zf+S2BsnOe3WQ1rm6p44JbiPcT2NcYnjra3xHwXDwPUpRC3JEAtLabt/QBu36yS5tSAAAA==')]);
  return D = { j, c, n, r, sc, sn, sr, hi: q.hi !== false };
}
// both sides in one geometry: the right one is the mirrored left one
function pair(m) {
  const p = new Int16Array(bin(m.p)), n = new Int8Array(bin(m.n)), t = new Uint16Array(bin(m.t)), c = new Uint8Array(bin(m.c)), ix = new Uint16Array(bin(m.i)), N = p.length / 3, P = new Float32Array(N * 6), Q = new Float32Array(N * 6), U = new Float32Array(N * 4), C = new Float32Array(N * 6), I = new Uint32Array(ix.length * 2);
  for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) { const s = k ? -1 : 1, o = (k * N + i) * 3; for (let a = 0; a < 3; a++) { P[o + a] = (p[i * 3 + a] * m.s + m.o[a]) * (a ? 1 : s); Q[o + a] = n[i * 3 + a] / 127 * (a ? 1 : s); C[o + a] = (c[i] / 255) ** 1.3; } U[(k * N + i) * 2] = t[i * 2] / 65535; U[(k * N + i) * 2 + 1] = t[i * 2 + 1] / 65535; }
  for (let i = 0; i < ix.length; i += 3) { I.set([ix[i], ix[i + 1], ix[i + 2]], i); I.set([ix[i] + N, ix[i + 2] + N, ix[i + 1] + N], ix.length + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
function join(l) {
  let n = 0, k = 0; for (const g of l) { n += g.attributes.position.count; k += g.index ? g.index.count : g.attributes.position.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint32Array(k); let a = 0, b = 0;
  for (const g of l) { const c = g.attributes.position.count; P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); if (g.index) for (const i of g.index.array) I[b++] = i + a; else for (let i = 0; i < c; i++) I[b++] = i + a; a += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// tube with an elliptical, varying section swept along a smooth curve; size(t) -> [half width sideways, half height along `up`]
function sweep(pts, size, seg, rad, up = Y) {
  const c = pts.getPoint ? pts : new THREE.CatmullRomCurve3(pts, false, 'centripetal'), P = [], I = []; let u = up.clone();
  for (let i = 0; i <= seg; i++) { const t = i / seg, p = c.getPointAt(t), T = c.getTangentAt(t); u.addScaledVector(T, -u.dot(T)).normalize(); const s = T.clone().cross(u), [w, h] = size(t); for (let j = 0; j <= rad; j++) { const a = j / rad * 2 * Math.PI, q = p.clone().addScaledVector(s, Math.cos(a) * w).addScaledVector(u, Math.sin(a) * h); P.push(q.x, q.y, q.z); if (i && j) { const k = (i - 1) * (rad + 1) + j - 1, m = k + rad + 1; I.push(k, m, k + 1, k + 1, m, m + 1); } } }
  for (const e of [0, seg]) { const o = P.length / 3, p = c.getPointAt(e / seg); P.push(p.x, p.y, p.z); const b = e * (rad + 1); for (let j = 0; j <= rad; j++) P.push(P[(b + j) * 3], P[(b + j) * 3 + 1], P[(b + j) * 3 + 2]); for (let j = 1; j <= rad; j++) e ? I.push(o, o + j + 1, o + j) : I.push(o, o + j, o + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a = i * (rad + 1), b = a + rad, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}
const place = (g, p, y, z) => { y = y.clone().normalize(); const a = (z || (Math.abs(y.y) > .9 ? V(0, 0, 1) : Y)).clone(); a.addScaledVector(y, -a.dot(y)).normalize(); g.applyMatrix4(new THREE.Matrix4().makeBasis(y.clone().cross(a), y, a).setPosition(p)); return g; };
const mirror = g => { const m = g.clone(), p = m.attributes.position, n = m.attributes.normal; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); } if (!m.index) m.setIndex([...Array(p.count).keys()]); const x = m.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i + 1]; x[i + 1] = x[i + 2]; x[i + 2] = t; } return m; };
const lathe = (r, n) => new THREE.LatheGeometry(r.map(a => new THREE.Vector2(...a)), n);
function slab(w, h, d, r, b, s) { const x = new THREE.Shape(), a = w / 2 - b, c = h / 2 - b; x.moveTo(-a + r, -c); x.lineTo(a - r, -c); x.quadraticCurveTo(a, -c, a, -c + r); x.lineTo(a, c - r); x.quadraticCurveTo(a, c, a - r, c); x.lineTo(-a + r, c); x.quadraticCurveTo(-a, c, -a, c - r); x.lineTo(-a, -c + r); x.quadraticCurveTo(-a, -c, -a + r, -c); return new THREE.ExtrudeGeometry(x, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: s, curveSegments: s * 2 }).translate(0, 0, -d / 2 + b); }
export class Cockpit {
  constructor() {
    if (!D) throw new Error('await loadCockpit(q) first'); const { j, hi } = D, G = this.group = new THREE.Group(), g = V(...j.grip), d = V(...j.axis), fw = V(0, 0, 1).addScaledVector(d, -d.z).normalize(), up = fw.clone().cross(d).normalize(); if (up.y < 0) up.negate();
    const R = hi ? 16 : 9, at = (a, f = 0, u = 0) => g.clone().addScaledVector(d, a).addScaledVector(fw, f).addScaledVector(up, u), blk = [], rub = [], chr = [], both = (l, x) => l.push(x, mirror(x));
    const S = (c, r, m, o) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }); this.mats = { black: S('#17181b', .36, .55), rubber: S('#1b1c1e', .82, 0), chrome: S('#cfd2d6', .2, 1) };
    // bar: flat centre clamp, gentle rise, swept-back ends
    const half = [at(-.078), at(0), at(.09), V(.15, .264, .032), V(.075, .251, .042), V(.03, .249, .043)], path = [...half, ...half.slice().reverse().map(p => V(-p.x, p.y, p.z))];
    blk.push(sweep(path, t => { const k = 1 - Math.min(1, Math.max(0, (Math.abs(t - .5) - .045) / .06)), r = .0111 + .0044 * k * k * (3 - 2 * k); return [r, r]; }, hi ? 64 : 34, R));
    // grips: ribbed rubber, a flange and a clamp ring
    const L = .158, prof = [[.0158, 0], [.0195, .001], [.0205, .003], [.0195, .0055], [.0162, .0065]]; for (let i = 0, n = hi ? 30 : 10; i <= n; i++) { const y = .009 + i / n * (L - .013); prof.push([.0156 + (hi && i % 2 ? .0009 : .0004), y]); } prof.push([.0168, L - .003], [.0165, L], [.002, L + .0015]);
    both(rub, place(lathe(prof.reverse().map(([a, b]) => [a, L - b]), R + 2), at(-.076), d)); both(chr, place(lathe([[.0112, .0], [.0182, .0], [.0188, .001], [.0188, .009], [.0182, .01], [.0112, .01]], R + 2), at(.083), d));
    // brake levers
    const pv = at(.117, .03, -.006); both(blk, place(lathe([[.011, 0], [.0168, .0005], [.0175, .002], [.0175, .013], [.0168, .0145], [.011, .015]], R), at(.107), d)); both(blk, sweep([at(.1145, .008, 0), at(.117, .022, -.003), at(.121, .036, -.007)], t => [.0085 - .0015 * t, .0075], 6, hi ? 10 : 7)); both(blk, sweep([at(.146, .026, -.003), at(.13, .03, -.005), at(.112, .034, -.008)], t => [.0072 + .001 * Math.sin(t * 3), .0066], 6, hi ? 10 : 7));
    both(blk, sweep([pv, at(.098, .050, -.006), at(.066, .066, -.006), at(.02, .071, -.007), at(-.026, .070, -.008), at(-.046, .075, -.006), at(-.053, .081, -.003)], t => [.0042 + .0016 * Math.sin(Math.min(1, t * 1.15) * Math.PI) + (t > .93 ? .0012 : 0), .0062 + .0022 * Math.sin(t * Math.PI) - .001 * t], hi ? 26 : 12, hi ? 10 : 7, up));
    both(chr, place(new THREE.CylinderGeometry(.0034, .0034, .017, 8), at(.116, .036, -.008), up)); both(chr, place(new THREE.CylinderGeometry(.0026, .0026, .003, 6), at(.1145, .0, .0178), up)); both(chr, place(lathe([[.001, 0], [.0044, 0], [.0044, .009], [.0034, .010], [.0034, .016], [.0012, .017]], 10), at(.146, .026, -.003), d.clone().add(fw.clone().multiplyScalar(.12))));
    // cables run from the levers in front of the stem down to the head tube
    const cab = (s, k) => { const m = p => V(p.x * s, p.y, p.z), a = m(at(.160, .028, -.003)), b = m(at(.185, .034, .001)); return sweep([a, b, V(s * .085, .286 - k * .01, .104 + k * .012), V(s * .042, .232, .140 + k * .008), V(s * .022, .07, .130), V(s * .028, -.09, .105)], () => [.0026, .0026], hi ? 30 : 16, hi ? 7 : 5); }; rub.push(cab(1, 0), cab(-1, 1));
    // stem, spacers, steerer
    const ax = V(0, 1, -.21).normalize(), st = V(0, .173, -.005); blk.push(place(new THREE.CylinderGeometry(.0165, .0165, .37, R), V(0, -.01, .0335), ax)); blk.push(place(lathe([[.0005, .1055], [.0145, .105], [.0165, .1035], [.0165, .1], [.0195, .099], [.0205, .0965], [.0205, .052], [.0195, .0505], [.0178, .05], [.0178, .036], [.0168, .0355], [.0178, .035], [.0178, .02]].reverse(), R + 4), st.clone().addScaledVector(ax, -.02), ax));
    blk.push(sweep([V(0, .220, -.014), V(0, .234, .012), V(0, .247, .038)], t => [.0165 - .002 * Math.sin(t * Math.PI), .0155], 8, R)); blk.push(new THREE.CylinderGeometry(.0208, .0208, .046, R + 4).rotateZ(Math.PI / 2).translate(0, .249, .043)); chr.push(place(new THREE.CylinderGeometry(.0042, .0046, .003, 8), st.clone().addScaledVector(ax, .0865), ax)); for (const s of [-1, 1]) for (const u of [-1, 1]) chr.push(place(new THREE.CylinderGeometry(.0027, .0027, .004, 6), V(s * .0155, .249 + u * .0145, .043 + .0165), V(0, 0, 1)));
    // bell on the left side of the stem
    const bp = V(.083, .252, .041), bu = V(.12, 1, -.42).normalize(); blk.push(place(lathe([[.0112, 0], [.0145, 0], [.0145, .011], [.0112, .011]], R), bp.clone().add(V(-.0055, 0, 0)), X)); blk.push(place(new THREE.CylinderGeometry(.007, .009, .018, 10), bp.clone().addScaledVector(bu, .018), bu));
    const dome = []; for (let i = 0; i <= (hi ? 10 : 6); i++) { const a = i / (hi ? 10 : 6) * Math.PI / 2; dome.push([Math.cos(a) * .0245 + .0002, Math.sin(a) * .0175 + .003]); } chr.push(place(lathe([[.0215, .001], [.0252, 0], [.0256, .0015], ...dome], hi ? 28 : 16), bp.clone().addScaledVector(bu, .023), bu)); blk.push(place(lathe([[.0044, 0], [.0044, .002], [.0030, .0035], [.0002, .004]], 10), bp.clone().addScaledVector(bu, .0435), bu)); blk.push(sweep([V(.083, .264, .020), V(.092, .277, .006), V(.105, .286, .0)], t => [.0028 + .002 * t, .0022], 6, 7)); 
    // speed display on an out-front mount
    const sp = this.pose = V(0, .291, .078), su = V(0, .80, -.60).normalize(), sv = V(0, .60, .80).normalize(), W = .066, H = .094, mk = (geo, o) => geo.applyMatrix4(new THREE.Matrix4().makeBasis(V(-1, 0, 0), sv, su).setPosition(sp.clone().addScaledVector(su, o))); blk.push(mk(slab(W, H, .015, .010, .003, hi ? 3 : 1), 0)); blk.push(sweep([V(.027, .251, .046), V(.024, .259, .068), V(.012, .274, .084), V(0, .282, .086)], () => [.0055, .0035], 8, 7)); blk.push(mk(new THREE.CylinderGeometry(.014, .016, .008, 14).rotateX(Math.PI / 2), -.0105));
    for (const s of [-1, 1]) rub.push(mk(slab(.013, .005, .004, .0015, .0008, 1).translate(s * .017, -H / 2 + .0068, 0), .0078));
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 352; this.ctx = cv.getContext('2d'); this.tx = new THREE.CanvasTexture(cv); this.tx.colorSpace = THREE.SRGBColorSpace; this.tx.anisotropy = 8; this.lcd = new THREE.MeshStandardMaterial({ color: '#000000', roughness: .14, metalness: 0, emissive: '#ffffff', emissiveMap: this.tx, emissiveIntensity: .9 }); const face = new THREE.PlaneGeometry(W - .009, H - .021).translate(0, .0035, 0), F = new THREE.Mesh(mk(face, .00765), this.lcd); G.add(F);
    // gloves and sleeves
    const lv = hi ? 1 : 0, gl = this.mats.glove = new THREE.MeshStandardMaterial({ map: D.c, normalMap: D.n, roughnessMap: D.r, roughness: 1, vertexColors: true }); gl.normalScale.set(1.1, 1.1);
    this.mats.sleeve = new THREE.MeshStandardMaterial({ map: D.sc, normalMap: D.sn, roughnessMap: D.sr, roughness: 1, vertexColors: true });
    const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; G.add(o); return o; }; this.bar = [add(join(blk), this.mats.black), add(join(rub), this.mats.rubber), add(join(chr), this.mats.chrome), F]; this.rodArm = () => [pair(j['rodh' + lv]), pair(j['rods' + lv])]; this.hands = [add(pair(j['hand' + lv]), gl), add(pair(j['sleeve' + lv]), this.mats.sleeve)];
    let n = 0; G.traverse(o => { if (o.isMesh) { o.frustumCulled = false; n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } }); this.triangles = n; this.screen(0, '0,0'); this.night(0);
  }
  setSteer(a) { this.group.rotation.y = a; }
  /** km: speed, dist: distance text, deg (optional): compass heading in degrees */
  screen(km, dist, deg) {
    const c = this.ctx, key = km + '|' + dist + '|' + (deg == null ? '' : Math.round(deg / 5)); if (key === this.key) return; this.key = key; c.fillStyle = '#0a1016'; c.fillRect(0, 0, 256, 352); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#f4f7f8'; c.font = '700 158px system-ui,sans-serif'; c.fillText(km, 128, 150, 236); c.font = '600 36px system-ui,sans-serif'; c.fillStyle = '#8fb4d6'; c.fillText('км/год', 128, 196); c.fillStyle = '#2b3a47'; c.fillRect(18, 216, 220, 3); c.fillStyle = '#ffd23e';
    c.font = '700 66px system-ui,sans-serif'; const h = deg == null ? null : ['Пн', 'ПнСх', 'Сх', 'ПдСх', 'Пд', 'ПдЗх', 'Зх', 'ПнЗх'][Math.round(((deg % 360) + 360) % 360 / 45) % 8]; c.fillText(dist ?? '', 128, 286, 230); c.font = '600 34px system-ui,sans-serif'; c.fillStyle = '#8fb4d6'; c.fillText(h ? 'км · ' + h : 'км', 128, 332); this.tx.needsUpdate = true;
  }
  /** 0 = day, 1 = night: dims the display so that it does not glare */
  night(l) { this.lcd.emissiveIntensity = 1.25 - .8 * l; }
  dispose() { this.group.traverse(o => o.geometry?.dispose()); Object.values(this.mats).forEach(m => m.dispose()); this.lcd.dispose(); this.tx.dispose(); }
}
