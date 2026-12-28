// Ramming: any vehicle that gets hit becomes a loose body that slides, spins, bounces off walls and hits others.
import * as THREE from './lib/three.module.js';
import { ground, surface, collide, rails } from './terrain.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot, MASS = { hatch: 1.25, sedan: 1.5, taxi: 1.5, c203: 1.5, hellcat: 2, suv: 2.1, van: 2.5, marshrutka: 2.9, bus: 11, trolley: 11 };
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1);
export const inertia = (m, hl, hw) => m * (hl * hl + hw * hw) / 3, mass = k => MASS[k] || 1.5;
/** impulse between bodies A and B at px, pz; n points from B to A. Returns the closing speed, 0 when they already part */
export function strike(A, B, px, pz, nx, nz, e = .22) {
  const ax = px - A.x, az = pz - A.z, bx = px - B.x, bz = pz - B.z, ux = A.vx + A.w * az - B.vx - B.w * bz, uz = A.vz - A.w * ax - B.vz + B.w * bx, vn = ux * nx + uz * nz; if (vn >= 0) return 0;
  const inv = (x, z) => 1 / A.m + 1 / B.m + (az * x - ax * z) ** 2 / A.I + (bz * x - bx * z) ** 2 / B.I, add = (x, z, j) => { A.vx += x * j / A.m; A.vz += z * j / A.m; A.w += (az * x - ax * z) * j / A.I; B.vx -= x * j / B.m; B.vz -= z * j / B.m; B.w -= (bz * x - bx * z) * j / B.I; };
  const j = -(1 + (vn < -1.5 ? e : 0)) * vn / inv(nx, nz); add(nx, nz, j); const tx = -nz, tz = nx, vt = ux * tx + uz * tz; add(tx, tz, clamp(-vt / inv(tx, tz), -.3 * j, .3 * j)); B.j = (B.j || 0) + j / B.m; B.jx = nx; B.jz = nz; return -vn;
}
/** circle x, z, r against the box of vehicle c: null, or the way out for the circle (n), depth and touching point */
export function touch(x, z, r, c, hl, hw) {
  const dx = x - c.x, dz = z - c.z, s = Math.sin(c.a), k = Math.cos(c.a), f = dx * s + dz * k, l = dx * k - dz * s, qf = clamp(f, -hl, hl), ql = clamp(l, -hw, hw); let nf = f - qf, nl = l - ql, d = hyp(nf, nl), D;
  if (d > r) return null; if (d > 1e-4) { nf /= d; nl /= d; D = r - d; } else { const a = hl - Math.abs(f), b = hw - Math.abs(l); if (a < b) { nf = Math.sign(f || 1); nl = 0; D = a + r; } else { nl = Math.sign(l || 1); nf = 0; D = b + r; } }
  return { nx: nf * s + nl * k, nz: nf * k - nl * s, d: D, px: c.x + qf * s + ql * k, pz: c.z + qf * k - ql * s };
}

export class Ram {
  constructor(scene, life, gar, hi) { Object.assign(this, { life, gar, b: [], hits: [] }); this.bits = new Bits(scene, hi ? 110 : 50, false); this.sparks = new Bits(scene, hi ? 70 : 30, true); }
  dims(c) { if (c.hl) return [c.hl, c.hw]; if (c.D) return [c.hl = (c.D.f - c.D.b) / 2, c.hw = c.D.w]; const [l, w] = c.vm ? this.life.traffic.f.size(c.i) : this.life.parked.f.size(c.s); return [l, w]; }
  /** the loose body of vehicle c, made on first contact */
  body(c) {
    if (c.tram) { const b = c.body; b.x = c.x; b.z = c.z; b.a = c.a; b.vx = Math.sin(c.a) * c.v; b.vz = Math.cos(c.a) * c.v; b.w = 0; return b; } if (c.pal) {                                             // a friend's car: its driver's own game works out what the hit did to it
      const [hl, hw] = this.dims(c), m = mass(c.kind), b = c.body ||= { c, kind: c.kind, m, I: inertia(m, hl, hw), hl, hw, col: c.f.color(0) }; return Object.assign(b, { x: c.x, z: c.z, y: c.y, a: c.a, vx: c.pvx || 0, vz: c.pvz || 0, w: c.pw || 0, h: 0, vy: 0, roll: 0, rr: 0, pit: 0, pr: 0, rest: 0, j: 0 });
    }
    if (c.ram) return c.ram; const [hl, hw] = this.dims(c), kind = c.kind || (c.vm ? this.life.traffic.f.kind(c.i) : this.life.parked.f.kind(c.s)), m = mass(kind), v = c.vm ? c.v : 0;
    const b = c.ram = { c, kind, m, I: inertia(m, hl, hw), hl, hw, x: c.x, z: c.z, y: c.y || ground(c.x, c.z), a: c.a, vx: Math.sin(c.a) * v, vz: Math.cos(c.a) * v, w: 0, h: 0, vy: 0, roll: 0, rr: 0, pit: 0, pr: 0, rest: 0, j: 0, col: c.f ? c.f.color(0) : (c.vm ? this.life.traffic : this.life.parked).f.color(c.vm ? c.i : c.s), sk: [0, 1, 2].find(i => !this.b.some(o => o.sk === i)) }; if (c.vm) c.v = 0; else if (c.f) { c.moved = true; c.v = 0; } this.b.push(b); return b;
  }
  /** what a hit does besides the impulse */
  feel(b, v, x, z, y) {
    const n = b.j; b.j = 0; b.rest = 0; const s = Math.sin(b.a), k = Math.cos(b.a), lat = -(b.jx * k - b.jz * s), lon = -(b.jx * s + b.jz * k); if (n > 1.5) { b.vy = Math.max(b.vy, Math.min(2.6, n * .17)); b.rr -= clamp(lat * n * .16, -2, 2); b.pr -= clamp(lon * n * .07, -.9, .9); } this.spark(x, y + .55, z, v, b.col);
  }
  spark(x, y, z, v, col) { if (v < 2.5) return; const now = performance.now(), l = this.hits; if (l.length < 4) l.push({ v, x, z }); if (now - (this.t0 || 0) < 90 && v < 9) return; this.t0 = now; const n = Math.min(16, 2 + v * .8); this.sparks.burst(x, y, z, n, v, ['#ffd58a', '#ff9d3c', '#fff1c8']); if (v > 5) this.bits.burst(x, y, z, n * .9, v * .7, [col, col, '#1a1c1e', '#dfe6ea', '#b8321f']); }
  step(dt, me, cam) {
    const all = this.b.length ? this.gar.around() : []; for (const b of this.b.slice()) {
      const c = b.c, far = hyp(b.x - me.x, b.z - me.z); if (c.ram !== b || c === this.gar.me || (!c.vm && !c.f && c.s < 0)) { if (c.ram === b) c.ram = null; this.b.splice(this.b.indexOf(b), 1); continue; }
      if (c.vm && (far > 320 || b.rest > 25 && (far > 90 || (b.x - me.x) * Math.sin(me.yaw) + (b.z - me.z) * Math.cos(me.yaw) < -12))) { c.ram = null; c.x = 1e6; c.y = null; this.life.traffic.f.set(c.i, M, false); this.b.splice(this.b.indexOf(b), 1); continue; }
      let v = hyp(b.vx, b.vz); if (v < .12 && Math.abs(b.w) < .08 && !b.h && !b.vy && Math.abs(b.roll) + Math.abs(b.pit) < .004) { b.vx = b.vz = b.w = 0; b.rest += dt; continue; }
      const s0 = Math.sin(b.a), k0 = Math.cos(b.a); let f = b.vx * s0 + b.vz * k0, l = b.vx * k0 - b.vz * s0; const g = b.h > .05 ? .15 : 1, dz = (q, d) => Math.sign(q) * Math.max(0, Math.abs(q) - d); { const q = hyp(f * .5, l) || 1; f = dz(f, dt * g * (2.2 + 2 * Math.abs(f * .5) / q)); l = dz(l, dt * g * 7.5 * (.35 + .65 * Math.abs(l) / q)); } b.vx = f * s0 + l * k0; b.vz = f * k0 - l * s0; b.w = dz(b.w, dt * g * (1.6 + Math.abs(b.w) * .5)); b.slide = Math.abs(l); v = hyp(b.vx, b.vz);
      const N = Math.max(1, Math.ceil(v * dt / .4)), nr = b.hl > 4 ? 5 : 3, R = b.hw + .04, deck = b.y - ground(b.x, b.z) > .5;
      for (let n = 0; n < N; n++) { const x0 = b.x, z0 = b.z; b.x += b.vx * dt / N; b.z += b.vz * dt / N; b.a += b.w * dt / N; const s = Math.sin(b.a), k = Math.cos(b.a);
        if (b.y - surface(b.x, b.z, b.y) > .9) { b.x = x0; b.z = z0; b.vx *= -.2; b.vz *= -.2; }      // the parapet holds: nothing drops off a bridge
        for (let i = 0; i < nr; i++) { const o = (b.hl - R) * (i / (nr - 1) * 2 - 1), w = { x: b.x + s * o, z: b.z + k * o }, x = w.x, z = w.z; if (deck ? rails(w, b.y, b.hw * .5) : collide(w, R)) { const dx = w.x - x, dz = w.z - z, d = hyp(dx, dz); if (d > 1e-5) { b.x += dx; b.z += dz; const nx = dx / d, nz = dz / d, W = { x: 0, z: 0, vx: 0, vz: 0, w: 0, m: 1e9, I: 1e9 }, q = strike(b, W, x - nx * R, z - nz * R, nx, nz, .3); if (q > 2.5) this.spark(x - nx * R, b.y + .5, z - nz * R, q, b.col); } }
          for (const o2 of all) { if (o2 === c || Math.abs(o2.x - x) > 9 || Math.abs(o2.z - z) > 9) continue; const [hl, hw] = this.dims(o2), t = touch(b.x + s * o, b.z + k * o, R, o2, hl, hw); if (!t) continue; const B = this.body(o2), sh = B.m / (B.m + b.m); b.x += t.nx * t.d * sh; b.z += t.nz * t.d * sh; B.x = o2.x -= t.nx * t.d * (1 - sh); B.z = o2.z -= t.nz * t.d * (1 - sh); const q = strike(b, B, t.px, t.pz, t.nx, t.nz); if (q > 1) this.feel(B, q, t.px, t.pz, b.y); if (B.c.vm || !B.c.f) this.show(B); } } }
      b.y = surface(b.x, b.z, b.y); if (b.vy || b.h) { b.vy -= 9.8 * dt; b.h += b.vy * dt; if (b.h <= 0) { b.h = 0; b.vy = b.vy < -1.6 ? -b.vy * .25 : 0; } } const T = dt / 2; for (let i = 0; i < 2; i++) { b.rr += (-70 * b.roll - 6 * b.rr) * T; b.roll += b.rr * T; b.pr += (-80 * b.pit - 7 * b.pr) * T; b.pit += b.pr * T; } b.roll = clamp(b.roll, -.28, .28); b.pit = clamp(b.pit, -.14, .14); this.show(b);
    }
    this.bits.update(dt); this.sparks.update(dt);
  }
  /** pose of a loose body, on the slope it stands on */
  show(b) {
    const c = b.c; if (c.tram || c.pal) return; c.x = b.x; c.z = b.z; c.a = b.a; c.y = b.y; const s = Math.sin(b.a), k = Math.cos(b.a), h = b.hl * .6, y = (f, l) => { const v = surface(b.x + s * f + k * l, b.z + k * f - s * l, b.y); return Math.abs(v - b.y) < 1.3 ? v : b.y; }, yf = y(h, 0), yb = y(-h, 0), rl = Math.atan2(y(0, b.hw) - y(0, -b.hw), 2 * b.hw);
    M.compose(P.set(b.x, (yf + yb) / 2 + b.h + Math.abs(b.roll) * b.hw * .5, b.z), Q.setFromEuler(E.set(-Math.atan2(yf - yb, 2 * h) + b.pit, b.a, clamp(rl, -.3, .3) + b.roll, 'YXZ')), S); if (c.f) { c.f.set(0, M, true); c.M = (c.M || new THREE.Matrix4()).copy(M); } else (c.vm ? this.life.traffic : this.life.parked).f.set(c.vm ? c.i : c.s, M, true);
  }
}

/** flying bits of plastic and glass, or sparks */
class Bits {
  constructor(scene, n, hot) { this.hot = hot; this.i = 0; this.p = Array.from({ length: n }, () => ({ t: 1, T: 0 })); this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), hot ? new THREE.MeshBasicMaterial({ toneMapped: false }) : new THREE.MeshStandardMaterial({ roughness: .45 }), n); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); this.m.frustumCulled = false; this.m.visible = false; this.m.count = 0; scene.add(this.m); this.c = new THREE.Color(); }
  burst(x, y, z, n, v, cols) { const r = Math.random; for (let i = 0; i < n; i++) { const p = this.p[this.i++ % this.p.length], a = r() * 6.28, s = (.4 + r()) * Math.min(this.hot ? 7 : 4.5, 1.2 + v * .35); Object.assign(p, { t: 0, T: this.hot ? .25 + r() * .4 : 5 + r() * 5, x, y: y - .2 + r() * .4, z, g: null, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1 + r() * (this.hot ? 3 : 3.4), rx: r() * 6, ry: r() * 6, sx: this.hot ? .012 : .03 + r() * .13, sy: this.hot ? .012 : .008 + r() * .03, sz: this.hot ? .10 + r() * .12 : .02 + r() * .09, c: cols[r() * cols.length | 0], w: (r() - .5) * 22 }); } }
  update(dt) {
    let n = 0; for (const p of this.p) { if (p.t >= p.T) continue; p.t += dt; p.g ??= surface(p.x, p.z, p.y - .5); p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.g + .015) { p.y = p.g + .015; if (p.vy < -1) { p.vy *= -.32; p.vx *= .55; p.vz *= .55; p.w *= .5; } else { p.vy = 0; const k = Math.exp(-dt * 6); p.vx *= k; p.vz *= k; p.w = 0; p.rx = 0; } } p.rx += p.w * dt; const k = Math.min(1, (p.T - p.t) * (this.hot ? 6 : 1.5)); if (this.hot) { P.set(p.vx, p.vy, p.vz).normalize(); Q.setFromUnitVectors(Z, P); } else Q.setFromEuler(E.set(p.rx, p.ry, 0, 'YXZ')); M.compose(P.set(p.x, p.y, p.z), Q, S2.set(p.sx * k, p.sy * k, p.sz * k)); this.m.setMatrixAt(n, M); this.m.setColorAt(n, this.c.set(p.c)); n++; }
    this.m.count = n; this.m.visible = n > 0; if (n) this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
const Z = new THREE.Vector3(0, 0, 1), S2 = new THREE.Vector3();
