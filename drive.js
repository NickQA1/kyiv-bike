// Everything one can sit in: cars standing at fixed addresses, parked ones, passing ones, and those left behind by the player.
import * as THREE from './lib/three.module.js';
import { Fleet, parkOne, KINDS, OWNER_COL } from './cars.js';
import { ground, surface, collide, rails, secAt } from './terrain.js';
import { LMS } from './landmarks.js';
import { tyres, fresh } from './tyres.js';
import { Ram, strike, touch, inertia, mass } from './ram.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot;
// top and reverse speed m/s, acceleration, driver's eye (x left, y up, z forward), chase camera distance and height, accusative name
const A = (top, acc, eye, name, cam = [6.2, 1.55], rev = 15) => ({ top, acc, eye, name, cam, rev });
export const SPEC = {
  hellcat: A(97.6, 17, [.38, 1.19, -.40], 'Dodge Challenger', [6.6, 1.55], 19), c203: A(83.4, 11, [.36, 1.18, -.30], 'Mercedes'), sedan: A(83.4, 9.5, [.36, 1.23, -.30], 'авто'), hatch: A(83.4, 9.5, [.36, 1.26, -.25], 'авто', [5.8, 1.55]), suv: A(83.4, 9.5, [.38, 1.45, -.25], 'позашляховик', [6.6, 1.8]),
  prius: A(61.2, 10, [.36, 1.20, -.02], 'Prius', [6, 1.55], 14), taxi: A(83.4, 9.5, [.36, 1.23, -.30], 'таксі'), van: A(56, 6, [.42, 1.78, 1.15], 'фургон', [8, 2.3]), marshrutka: A(53, 6, [.42, 1.78, 1.15], 'маршрутку', [8, 2.3]), bus: A(24, 2, [.55, 1.98, 4.45], 'автобус', [14, 3.4], 6), trolley: A(24, 2.2, [.55, 1.98, 4.45], 'тролейбус', [14, 3.4], 6),
};
const HOMES = [{ lm: 'home_b15', kind: 'c203', color: OWNER_COL, plate: 'VOVAN' }, { lm: 'home_y12', kind: 'hellcat', color: '#050506', plate: 'NICK' }];
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);

export class Garage {
  constructor(scene, q, U, life) { Object.assign(this, { scene, q, U, life, list: [], me: null }); this.ram = new Ram(scene, life, this, q.hi); }
  make(kind, color, plate, pn = 0) { const f = parkOne(this.scene, this.q, M.identity(), this.U, kind, color, plate || ''); f.pn[0] = pn; f.snowy = true; f.beam = true; f.stop = new Float32Array(2); return { f, kind, t: fresh(), D: f.dims(0), bus: kind === 'bus' || kind === 'trolley', x: 0, z: 0, y: 0, a: 0, v: 0, pitch: 0, roll: 0, steer: 0 }; }
  /** put the wheels on the road and hand the pose to the renderer */
  pose(e, k = 1) {
    const s = Math.sin(e.a), c = Math.cos(e.a), h = e.D.base / 2, w = e.D.w * .8, y = (f, l) => surface(e.x + s * f + c * l, e.z + c * f - s * l, e.y), y0 = y(0, 0), ok = v => Math.abs(v - y0) < 1.3 ? v : y0, yf = ok(y(h, 0)), yb = ok(y(-h, 0)), d = Math.abs((yf + yb) / 2 - ground(e.x, e.z)) > .5; e.y += ((yf + yb) / 2 - e.y) * k; e.pitch += (Math.atan2(yf - yb, e.D.base) - e.pitch) * k; e.roll += ((d ? 0 : clamp(Math.atan2(y(0, w) - y(0, -w), 2 * w), -.3, .3)) - e.roll) * k;
    e.M = (e.M || new THREE.Matrix4()).compose(P.set(e.x, e.y, e.z), Q.setFromEuler(E.set(-e.pitch - (e.dive || 0), e.a, e.roll + (e.lean || 0), 'YXZ')), ONE); e.f.set(0, e.M, true);
  }
  update(me, cam) {
    for (const H of HOMES) {
      const l = LMS.find(l => l.id === H.lm), c = Math.cos(l.angle), s = Math.sin(l.angle), { u, v, a } = l.car, x = l.x + u * c + v * s, z = l.z - u * s + v * c, e = H.e; if (e && e === this.me) continue;
      if (e?.moved && hyp(e.x - me.x, e.z - me.z) > 600) { e.moved = false; e.m = null; } if (e?.moved) continue; if (hyp(x - me.x, z - me.z) > 420) continue; const sec = secAt(x, z); if (!sec || e?.m === sec) continue;
      const n = H.e ||= this.make(H.kind, H.color, H.plate); n.ram = null; if (!e) this.list.push(n); Object.assign(n, { x, z, a: l.angle + a, y: ground(x, z), m: sec, v: 0 }); this.pose(n);
    }
    for (const e of this.list) { const n = hyp(e.x - me.x, e.z - me.z) < 420; if (n && e.f.on[0] === 0) e.f.on[0] = 1; if (!n) e.f.on[0] = 0; if (n || e.shown) e.f.flush(cam); e.shown = n; }
    this.life.traffic.ob = this.list.filter(e => e !== this.me && !e.ram && hyp(e.x - me.x, e.z - me.z) < 300).concat(this.ram.b.map(b => b.c), this.trams || []);
  }
  home(i) { return HOMES[i].e; }
  /** all vehicles the player may touch */
  around() { return [...(this.trams || []), ...this.life.traffic.v, ...this.life.parked.v, ...this.list.filter(e => e !== this.me)]; }
  /** nearest vehicle within reach of a person at x, z */
  find(x, z, reach = 1.9) {
    let b = null; const see = (c, o) => { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 100) return; const s = Math.sin(c.a), k = Math.cos(c.a), f = Math.abs(dx * s + dz * k) - (c.bus ? 6.1 : 2.4), l = Math.abs(dx * k - dz * s) - (c.bus ? 1.25 : .92), d = hyp(Math.max(f, 0), Math.max(l, 0)); if (d < reach && (!b || d < b.d)) b = { d, ...o }; };
    for (const e of this.list) if (e !== this.me && !e.pal) see(e, { e, kind: e.kind }); const p = this.life.parked; for (const c of p.v) if (c.s >= 0) see(c, { slot: c.s, c, kind: p.f.kind(c.s) }); const t = this.life.traffic; for (const v of t.v) if (v.v < 3) see(v, { v, kind: t.f.kind(v.i) }); return b;
  }
  enter(n) {
    let e = n.e; if (!e) { const F = n.v ? this.life.traffic : this.life.parked, i = n.v ? n.v.i : n.slot, c = n.v || n.c; e = this.make(n.kind, F.f.color(i), '', F.f.pn[i]); Object.assign(e, { x: c.x, z: c.z, a: c.a, y: n.v ? c.y : ground(c.x, c.z) }); F.take(n.v || i); this.list.push(e); while (this.list.filter(e => !e.home && !HOMES.some(H => H.e === e)).length > 6) { const k = this.list.findIndex(o => o !== e && !o.home && !HOMES.some(H => H.e === o)); this.list[k].f.dispose(); this.list.splice(k, 1); } }
    e.moved = true; e.v = 0; e.steer = 0; e.t = fresh(); e.ram = null; this.me = e; e.f.dark = e.f.snowy = false; this.pose(e); return e;
  }
  /** leaves the vehicle where it is; returns a free spot beside the driver's door */
  exit() {
    const e = this.me; this.me = null; e.v = 0; e.lean = e.dive = 0; e.f.free = null; e.f.dark = true; e.f.stop.fill(0); e.f.driver[0] = 0; this.pose(e); for (const s of [1, -1]) for (const f of [e.bus ? 4 : 0, -2, 2]) { const w = (e.D.w + .6) * s, p = { x: e.x + Math.cos(e.a) * w + Math.sin(e.a) * f, z: e.z - Math.sin(e.a) * w + Math.cos(e.a) * f }, x = p.x, z = p.z; collide(p, .36); if (hyp(p.x - x, p.z - z) < .25) return p; } return { x: e.x + Math.cos(e.a) * (e.D.w + .6), z: e.z - Math.sin(e.a) * (e.D.w + .6) };
  }
  /** pushes a circle out of other vehicles; true when it touched one */
  bump(p, r) {
    let hit = false; for (const c of this.around()) { const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 120) continue; const s = Math.sin(c.a), k = Math.cos(c.a), f = dx * s + dz * k, l = dx * k - dz * s, hl = (c.tram ? c.hl : c.bus ? 6 : 2.35) + r, hw = (c.tram || c.bus ? 1.25 : .92) + r, a = hl - Math.abs(f), b = hw - Math.abs(l); if (a <= 0 || b <= 0) continue; hit = true; if (b < a) { const t = b * Math.sign(l || 1); p.x += k * t; p.z -= s * t; } else { const t = a * Math.sign(f || 1); p.x += s * t; p.z += k * t; } } return hit;
  }
  /** one step of the driven vehicle. I: gas, brake, hand 0..1, st -1..1 (+ left), boost, back = reverse gear; K = speed multiplier */
  drive(dt, S, I, K, deck) {
    const e = this.me, sp = SPEC[e.kind], c = e.t; if (S.v !== e.v) { const k = Math.abs(e.v) > .01 ? clamp(S.v / e.v, 0, 1) : 0; c.vf = S.v; c.vl *= k; c.w *= k; }
    const p0 = { base: e.D.base, h: e.D.h * .3, mu: (e.bus ? .78 : sp.cam[0] > 7 ? 1.12 : 1.42) * Math.min(1.35, Math.sqrt(K)), acc: sp.acc * (I.nos ? 1.7 : 1), top: sp.top * (I.nos && e.kind === 'prius' ? 1.273 : 1), rev: sp.rev, heavy: e.bus, ice: deck === undefined ? 0 : this.ice || 0 };
    tyres(c, dt, { ...I, brake: e.bus ? Math.max(I.brake, I.hand) : I.brake, hand: e.bus ? 0 : I.hand, slope: Math.sin(e.pitch) }, p0); S.yaw += c.w * dt; S.steer = c.st * .5; const v = hyp(c.vf, c.vl), s0 = Math.sin(S.yaw), c0 = Math.cos(S.yaw); const B = { x: S.x, z: S.z, vx: s0 * c.vf + c0 * c.vl, vz: c0 * c.vf - s0 * c.vl, w: c.w, m: mass(e.kind) * (e.bus ? 1 : 1.7) }, near = this.around().filter(o => Math.abs(o.x - S.x) < 24 && Math.abs(o.z - S.z) < 24); B.I = inertia(B.m, (e.D.f - e.D.b) / 2, e.D.w); let ram = 0;
    const q = Math.min(1, dt * 8); e.lean = (e.lean || 0) + (clamp(c.ay * .0034, -.036, .036) - (e.lean || 0)) * q; e.dive = (e.dive || 0) + (clamp(c.ax * .0022 + c.burn * .008, -.018, .018) - (e.dive || 0)) * q;
    e.f.steer[0] = clamp(c.st * .5 - (c.vf > 3 ? Math.atan2(c.vl, c.vf) * -.6 : 0), -.55, .55); e.f.free = clamp(c.Vr / e.D.r * dt, -1.35, 1.35); e.f.stop[1] = c.vf < -.3 || I.back ? 1 : 0; e.f.stop[0] = (I.brake > .1 || I.hand) && !e.f.stop[1] ? 1 : 0; this.skid = v;
    const p = { x: S.x, z: S.z }, R = e.D.w + .06, o0 = e.D.b + R, o1 = e.D.f - R, m = e.bus ? 5 : 3, N = Math.max(1, Math.ceil(v * dt / .4)); let nx = 0, nz = 0, tq = 0;
    for (let n = 0; n < N; n++) {
      p.x += B.vx * dt / N; p.z += B.vz * dt / N;
      for (let i = 0; i < m; i++) { const o = o0 + (o1 - o0) * i / (m - 1), s = Math.sin(S.yaw), k = Math.cos(S.yaw), w = { x: p.x + s * o, z: p.z + k * o }, x = w.x, z = w.z, h = deck ? rails(w, S.y, e.D.w * .55) : collide(w, R); for (const o2 of near) { if (Math.abs(o2.x - x) > 9 || Math.abs(o2.z - z) > 9) continue; const [hl, hw] = this.ram.dims(o2), t = touch(p.x + s * o, p.z + k * o, R - .05, o2, hl, hw); if (!t) continue; const b = this.ram.body(o2), sh = b.m / (b.m + B.m); p.x += t.nx * t.d * sh; p.z += t.nz * t.d * sh; b.x = o2.x -= t.nx * t.d * (1 - sh); b.z = o2.z -= t.nz * t.d * (1 - sh); b.rest = 0; B.x = p.x; B.z = p.z; const v = strike(B, b, t.px, t.pz, t.nx, t.nz); if (v > 1) this.ram.feel(b, v, t.px, t.pz, S.y); else b.j = 0; ram = Math.max(ram, v); } if (!h) continue; const dx = w.x - x, dz = w.z - z, d = hyp(dx, dz); if (d < 1e-5) continue; p.x += dx; p.z += dz; nx += dx / d; nz += dz / d; if (Math.abs(o) > .5) { const t = (dx * k - dz * s) / o; S.yaw += clamp(t * .5, -.04, .04); tq += clamp(t * 3, -.5, .5); } }
    }
    let vx = B.vx, vz = B.vz; const d = hyp(nx, nz); if (ram) { const s = Math.sin(S.yaw), k = Math.cos(S.yaw); c.vf = vx * s + vz * k; c.vl = vx * k - vz * s; c.w = clamp(B.w, -3, 3); c.Vr = Math.min(c.Vr, Math.max(c.vf, 0) + 4); }
    if (d > .01) {                       // off the wall: the speed into it is lost, a little comes back, the rest scrapes along
      nx /= d; nz /= d; const n = vx * nx + vz * nz; if (n < 0) { const b = n < -4 ? 1.22 : 1; vx -= nx * n * b; vz -= nz * n * b; const f = Math.max(0, 1 + n * .03) * (1 - dt * .8); vx *= f; vz *= f; if (n < -3) { this.crash = -n; this.ram.spark(S.x - nx * e.D.w + Math.sin(S.yaw) * e.D.f * .7, S.y + .5, S.z - nz * e.D.w + Math.cos(S.yaw) * e.D.f * .7, -n, e.f.color(0)); } } const s = Math.sin(S.yaw), k = Math.cos(S.yaw); c.vf = vx * s + vz * k; c.vl = vx * k - vz * s; c.w = clamp(c.w * .7 + tq, -2.5, 2.5);
    }
    S.v = c.vf; S.x = p.x; S.z = p.z; S.sp = hyp(c.vf, c.vl);
  }
}
