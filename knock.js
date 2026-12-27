// Walkers that get hit: they fly off, tumble, lie for a moment, get up and walk on.
import * as THREE from './lib/three.module.js';
import { ground, collide, surface } from './terrain.js';

const H = .88, UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), X = new THREE.Vector3(), W = new THREE.Quaternion(), T = new THREE.Quaternion(), Mx = new THREE.Matrix4();
const floor = (x, z, y) => Math.max(ground(x, z), surface(x, z, y) ?? -1e9);
/** what the player hits with this frame: a box in its own frame, and its velocity */
export function bumper(S, gar) {
  const s = Math.sin(S.yaw), c = Math.cos(S.yaw); if (S.m === 'car') { const e = gar.me, t = e.t; return { x: S.x, z: S.z, y: S.y, s, c, f: e.D.f + .3, b: e.D.b - .2, w: e.D.w + .28, vx: s * t.vf + c * t.vl, vz: c * t.vf - s * t.vl, min: 2.6, k: 1 }; }
  if (S.m === 'bike') return { x: S.x, z: S.z, y: S.y, s, c, f: 1.1, b: -.8, w: .5, vx: s * S.v, vz: c * S.v, min: 4.5, k: .55 }; return null;
}
export function struck(v, x, z, y, a, h) {                   // true and sets v.r when the box runs into a person standing at x, z
  const V = Math.hypot(h.vx, h.vz); if (V < h.min || Math.abs(y - h.y) > 2) return 0; const dx = x - h.x, dz = z - h.z, l = dx * h.s + dz * h.c, d = dx * h.c - dz * h.s; if (l > h.f || l < h.b || Math.abs(d) > h.w) return 0;
  const r = Math.random, side = d / h.w * (1 + V * .10) * h.k, up = Math.min(8.5, 1.6 + V * .19) * h.k + r() * .6, q = new THREE.Quaternion().setFromAxisAngle(UP, a);
  const ax = new THREE.Vector3(h.vz, 0, -h.vx).normalize().multiplyScalar(-(1.5 + Math.min(9, V * .32)) * h.k); ax.y = (r() - .5) * 5 * h.k; ax.x += (r() - .5) * 1.5; ax.z += (r() - .5) * 1.5;
  v.r = { x, z, y: y + H, vx: h.vx * .92 * (h.k + .15) + h.c * side, vz: h.vz * .92 * (h.k + .15) - h.s * side, vy: up, q, w: ax, t: 0, lie: 0, a, got: 0 }; return V;
}
export function tumble(r, dt) {                              // one step of the fall; true once back on the feet
  r.t += dt; const g = floor(r.x, r.z, r.y);
  if (r.got > 0) { r.got += dt / 1.3; const k = Math.min(1, r.got), e = k * k * (3 - 2 * k); T.setFromAxisAngle(UP, r.a); r.q.slerpQuaternions(r.q0, T, e); r.y = g + .13 + (H - .13) * e; return k >= 1; }
  const n = Math.max(1, Math.ceil(dt / .012)), d = dt / n;
  for (let i = 0; i < n; i++) {
    r.vy -= 9.81 * d; const p = { x: r.x + r.vx * d, z: r.z + r.vz * d }, px = p.x, pz = p.z; if (r.y < g + 6) collide(p, .35); const nx = p.x - px, nz = p.z - pz, nl = Math.hypot(nx, nz); if (nl > 1e-4) { const u = (r.vx * nx + r.vz * nz) / nl; if (u < 0) { r.vx -= 1.35 * u * nx / nl; r.vz -= 1.35 * u * nz / nl; r.w.multiplyScalar(.7); } } r.x = p.x; r.z = p.z; r.y += r.vy * d;
    const l = r.w.length(); if (l > .01) r.q.premultiply(W.setFromAxisAngle(A.copy(r.w).divideScalar(l), l * d)); A.copy(UP).applyQuaternion(r.q); const low = g + .13 + Math.abs(A.y) * .7;
    if (r.y < low) { r.y = low; if (r.vy < 0) r.vy = r.vy < -1.6 ? -r.vy * .3 : 0; const f = Math.exp(-d * 5.5); r.vx *= f; r.vz *= f; r.w.multiplyScalar(Math.exp(-d * 4)); r.lie += d;
      X.set(A.x, 0, A.z); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); T.setFromUnitVectors(A, X); W.identity().slerp(T, Math.min(1, d * 7)); r.q.premultiply(W); }                  // topples flat
  }
  if (r.lie > 2.6 && Math.hypot(r.vx, r.vz) < .4) { r.got = 1e-3; r.q0 = r.q.clone(); A.set(0, 0, 1).applyQuaternion(r.q); X.copy(UP).applyQuaternion(r.q); r.a = Math.atan2(X.x, X.z); }
  return false;
}
export function pose(r, s) { A.set(0, -H, 0).applyQuaternion(r.q); return Mx.compose(X.set(r.x + A.x, r.y + A.y, r.z + A.z), r.q, new THREE.Vector3(s, s, s)).elements; }
