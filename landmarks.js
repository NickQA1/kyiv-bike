// Hand-made landmarks: full model near the rider, a light one further away.
import * as THREE from './lib/three.module.js';
import { ground, secAt } from './terrain.js';
import { ShopKit } from './shopkit.js';
import church from './lm_church.js';
import monument from './lm_monument.js';
import civic from './lm_civic.js';
import district from './lm_district.js';
import home from './lm_home.js';
import malls from './lm_malls.js';

export const LMS = [...monument, ...church, ...civic, ...district, ...home, ...malls];
for (const l of LMS) l.cp = l.clearPoly ? l.clearPoly.flat() : null;
export class Landmarks {
  constructor(scene, q) { this.scene = scene; this.q = q; this.s = new Map(LMS.map(l => [l.id, { l, g: [null, null], on: -1, sec: null }])); this.r0 = q.hi ? 430 : 230; this.r1 = q.hi ? 1900 : 1250; }
  free(e, k) { const G = e.g[k]; if (!G) return; if (e.on === k) { this.scene.remove(G); e.on = -1; } G.traverse(o => o.geometry?.dispose()); e.g[k] = null; }
  build(e, k) { const l = e.l, a = l.angle || 0, c = Math.cos(a), s = Math.sin(a), y = ground(l.x, l.z), kit = new ShopKit(this.q.hi); l.build(kit, k, (u, v) => ground(l.x + u * c + v * s, l.z - u * s + v * c) - y); e.g[k] = kit.finish(l.x, y, l.z, a); e.sec = secAt(l.x, l.z); }
  update(x, z, n = 1) {                                      // at most n models per call, nearest first
    const want = []; for (const e of this.s.values()) {
      const d = Math.hypot(e.l.x - x, e.l.z - z), far = e.l.far ? (this.q.hi ? 3500 : 2800) : this.r1, sec = secAt(e.l.x, e.l.z); if (sec !== e.sec) { this.free(e, 0); this.free(e, 1); }     // the ground under it changed
      const r0 = e.l.near ? this.q.hi ? e.l.near : e.l.near * .6 : this.r0; if (d > r0 + (e.l.near ? 35 : 120)) this.free(e, 0); if (d > far + 200) this.free(e, 1); const k = d < r0 || e.g[0] ? 0 : d < far && (sec || e.l.far) ? 1 : -1; if (k >= 0 && !e.g[k]) want.push([k ? d + 300 : d, e, k]);
      const v = k === 0 && !e.g[0] ? (e.g[1] ? 1 : -1) : k; if (v !== e.on) { if (v >= 0 && !e.g[v]) continue; if (e.on >= 0) this.scene.remove(e.g[e.on]); if (v >= 0) this.scene.add(e.g[v]); e.on = v; }
    }
    want.sort((a, b) => a[0] - b[0]); for (const [, e, k] of want.slice(0, n)) { this.build(e, k); if (e.on >= 0) this.scene.remove(e.g[e.on]); this.scene.add(e.g[k]); e.on = k; } return want.length - n;
  }
}
