// The city arrives in 3680 m sectors around the rider; work is cut into small steps between frames.
import { world, decode, index, enter, leave } from './terrain.js';
import { prepare } from './textures.js';
import { river, SEC } from './city.js';
import { quays, buildQuays, dropQuays } from './outdoors.js';
import { paths, furnish, unfurnish, retrack } from './life.js';

const raw = new Map(); let seq = 0;                          // decoded sector files, shared by the ride and the big map
export function fetchSector(i, j) {
  const id = i + '_' + j; let e = raw.get(id); if (e) { e.t = ++seq; return e.p; }
  e = { t: ++seq, s: null }; e.p = fetch(`./s/${id}.json`).then(r => { if (!r.ok) throw new Error('Район не завантажився.'); return r.json(); }).then(w => e.s = decode(w, i, j)).catch(x => { raw.delete(id); throw x; }); raw.set(id, e);
  if (raw.size > 9) { const old = [...raw].filter(([, o]) => o.s && !o.s.busy).sort((a, b) => a[1].t - b[1].t)[0]; if (old) raw.delete(old[0]); } return e.p;
}
export const known = () => [...raw.values()].map(e => e.s).filter(Boolean);
export class Stream {
  constructor(p, q) { this.p = p; this.q = q; this.wait = new Set(); this.jobs = []; this.R = q.hi ? 1550 : 1000; this.on = null; }
  dist(i, j, x, z) { const [X, Z] = world.frame, a = X + i * SEC, b = Z + j * SEC; return Math.hypot(Math.max(a - x, 0, x - a - SEC), Math.max(b - z, 0, z - b - SEC)); }
  *load(s) {
    const { city, gnd, life, lab, woods } = this.p; yield* index(s); if (!s.items) prepare(s); yield; quays(s); enter(s); yield* gnd.add(s); river(this.p.scene, s); yield; buildQuays(this.p.scene, s); yield; yield* city.add(s); woods.add(s); yield; yield* furnish(s, this.q); yield; yield* life.parked.add(s); paths(s); retrack(life); lab.add(s); yield; s.ready = true; this.on?.();
  }
  drop(s) { const { city, gnd, life, lab, woods, scene } = this.p; leave(s); gnd.remove(s); city.remove(s); woods.remove(s); unfurnish(s); dropQuays(scene, s); lab.remove(s); for (const m of s.wat || []) { scene.remove(m); m.geometry.dispose(); } s.busy = s.ready = false; s.items = s.roads = s.walls = s.park = s.tr = null; raw.delete(s.id); retrack(life); this.on?.(); }
  want(x, z) {                                              // ask for sectors in reach, let go of those left behind
    const [, , , NI] = world.frame; for (const s of world.secs.slice()) if (s.ready && this.dist(s.i, s.j, x, z) > (this.q.hi ? 2250 : 1700) + Math.max(0, this.R - 1550)) this.drop(s);
    for (const [i, j] of world.core.sectors) { const id = i + '_' + j, d = this.dist(i, j, x, z); if (d > this.R || this.wait.has(id) || world.secs.some(s => s.id === id)) continue; this.wait.add(id); fetchSector(i, j).then(s => { if (s.busy || this.dist(i, j, ...this.at) > this.R + 500) return; s.busy = true; this.jobs.push({ s, it: this.load(s) }); }, () => new Promise(r => setTimeout(r, 2500))).finally(() => this.wait.delete(id)); }
  }
  step(ms) {
    const t = performance.now(); while (this.jobs.length && performance.now() - t < ms) { this.jobs.sort((a, b) => this.dist(a.s.i, a.s.j, ...this.at) - this.dist(b.s.i, b.s.j, ...this.at)); if (this.jobs.length > 1 && this.jobs.some(j => j.go)) this.jobs.sort((a, b) => (b.go ? 1 : 0) - (a.go ? 1 : 0)); const j = this.jobs[0]; j.go = true; if (j.it.next().done) this.jobs.shift(); }
  }
  update(x, z, v = 0) { this.R = (this.q.hi ? 1550 : 1000) + Math.min(1400, Math.abs(v) * 14); this.at = [x, z]; this.want(x, z); }
  ready(x, z, r = 0) { for (const [i, j] of world.core.sectors) if (this.dist(i, j, x, z) <= r) { const s = world.secs.find(s => s.i === i && s.j === j); if (!s?.ready) return false; } return true; }
}
