// What sliding tyres leave behind: rubber marks on the road and smoke.
import * as THREE from './lib/three.module.js';
import { surface } from './terrain.js';

const LIFE = 90;                                                // seconds a mark stays
/** Rubber marks: a ring of quads, four wheels write into it */
export class Marks {
  constructor(scene, n = 2400) {
    this.n = n; this.i = 0; this.w = Array.from({ length: 10 }, () => ({ on: false })); const g = this.g = new THREE.BufferGeometry(), ix = new Uint32Array(n * 6); for (let i = 0; i < n; i++) ix.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n * 16), 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); for (const k of ['position', 'aM']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.u = { uT: { value: 0 } };                              // aM: strength, time laid, across -1..1, along in m
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec4 aM;varying vec4 vM;varying float vD;void main(){vM=aM;vec4 v=modelViewMatrix*vec4(position,1.);vD=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `uniform float uT;varying vec4 vM;varying float vD;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){float x=vM.z,age=uT-vM.y;float e=smoothstep(1.,.72,abs(x)),rib=mix(1.,.62+.38*smoothstep(.12,.3,abs(fract(x*2.5+.5)-.5)),smoothstep(30.,8.,vD));float n=.72+.28*mix(h(floor(vec2(x*7.,vM.w*9.))),.5,smoothstep(6.,25.,vD));float a=vM.x*e*rib*n*(1.-smoothstep(${LIFE - 30}.,${LIFE}.,age))*smoothstep(260.,140.,vD);if(a<.004)discard;gl_FragColor=vec4(.018,.017,.016,min(a*1.05,.9));}` }));
    this.m.frustumCulled = false; this.m.renderOrder = 1; scene.add(this.m); this.lo = n; this.hi = -1;
  }
  /** wheel k at x, z sliding with strength s 0..1; half width hw; heading of travel dx, dz */
  put(k, x, z, y, s, hw, dx, dz, t, still) {
    const w = this.w[k]; if (s < .06) { w.on = false; return; } const d = Math.hypot(dx, dz) || 1, nx = dz / d * hw, nz = -dx / d * hw;
    const P = () => { const Y = (a, b) => surface(a, b, y) + .022; return [x - nx, Y(x - nx, z - nz), z - nz, x + nx, Y(x + nx, z + nz), z + nz, s]; };
    if (!w.on) { w.on = true; w.x = x; w.z = z; w.l = w.l || 0; w.p = P(); w.t = t; if (still) this.patch(x, z, y, dx / d, dz / d, hw, s, t); return; }
    const m = Math.hypot(x - w.x, z - w.z); if (m > 4) { w.on = false; return; } if (m < .16) { if (still && t - w.t > .35) { w.t = t; this.patch(x, z, y, dx / d, dz / d, hw, .35, t); } return; }
    const q = P(); this.quad([...w.p.slice(0, 6), ...q.slice(0, 6)], [w.p[6], w.p[6], s, s], t, w.l, w.l + m); w.p = q; w.x = x; w.z = z; w.l += m; w.t = t;
  }
  patch(x, z, y, dx, dz, hw, s, t) { const e = []; for (const f of [-.17, .17]) for (const g of [-1, 1]) { const a = x + dx * f + dz * hw * g, b = z + dz * f - dx * hw * g; e.push(a, surface(a, b, y) + .022, b); } this.quad(e, [s, s, s, s], t, 0, .34); }
  quad(p, s, t, l0, l1) { const i = this.i++ % this.n, a = this.g.attributes; a.position.array.set(p, i * 12); a.aM.array.set([s[0], t, -1, l0, s[1], t, 1, l0, s[2], t, -1, l1, s[3], t, 1, l1], i * 16); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); }
  update(t) { this.u.uT.value = t; if (this.hi < 0) { this.g.setDrawRange(0, Math.min(this.i, this.n) * 6); return; } const a = this.g.attributes; for (const [k, c] of [['position', 12], ['aM', 16]]) { a[k].addUpdateRange(this.lo * c, (this.hi - this.lo + 1) * c); a[k].needsUpdate = true; } this.lo = this.n; this.hi = -1; this.g.setDrawRange(0, Math.min(this.i, this.n) * 6); }
}

/** Tyre smoke: soft puffs that grow, rise and drift away */
export class Smoke {
  constructor(scene, n = 220) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ t: 9, T: 1 })); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['aP', 'aS']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    this.u = { uC: { value: new THREE.Color(1, 1, 1) } };      // aP: place, size; aS: opacity, turn, seed
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 aP,aS;varying vec2 vU;varying vec3 vS;varying float vD;void main(){vS=aS.xzw;float c=cos(aS.y),s=sin(aS.y);vU=position.xy;vec4 v=viewMatrix*vec4(aP.xyz,1.);v.xy+=mat2(c,s,-s,c)*position.xy*aP.w;vD=-v.z;gl_Position=projectionMatrix*v;}',
      fragmentShader: `uniform vec3 uC;varying vec2 vU;varying vec3 vS;varying float vD;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(vU);if(r>1.)discard;vec2 q=vU*2.2+vS.y*37.;float f=n(q)*.6+n(q*2.3)*.4;float a=smoothstep(1.,.15,r+(f-.5)*.75)*vS.x*smoothstep(.4,2.2,vD);if(a<.003)discard;gl_FragColor=vec4(uC*(.80+.22*f+.10*vU.y),a);\n#include <colorspace_fragment>\n}` }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m);
  }
  puff(x, y, z, vx, vz, k) { const p = this.p[this.i++ % this.n], r = Math.random; Object.assign(p, { t: 0, T: 1.3 + r() * 1.7 * (.5 + k), x: x + (r() - .5) * .3, y: y + .12, z: z + (r() - .5) * .3, vx: vx + (r() - .5) * 1.3, vy: .35 + r() * .7, vz: vz + (r() - .5) * 1.3, s: .22 + r() * .16, g: 1.1 + r() * 1.1, a: (.07 + r() * .10) * k, r: r() * 6.28, w: (r() - .5) * .8, q: r() }); }
  /** light 0..1 of the time of day */
  update(dt, light, cam) {
    let n = 0; const P = this.g.attributes.aP.array, A = this.g.attributes.aS.array, L = []; for (const p of this.p) { if (p.t >= p.T) continue; p.t += dt; const d = Math.exp(-dt * 1.5); p.vx *= d; p.vz *= d; p.vy *= Math.exp(-dt * .5); p.x += (p.vx + .25) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; L.push(p); p.d = (p.x - cam.position.x) ** 2 + (p.z - cam.position.z) ** 2; } L.sort((a, b) => b.d - a.d);
    for (const p of L) { const u = Math.min(1, p.t / p.T); P.set([p.x, p.y + p.s * .4, p.z, p.s + p.g * Math.sqrt(u) * 1.15], n * 4); A.set([p.a * Math.min(1, u * 9) * (1 - u) ** 1.4 * 1.5, p.r, p.q, 0], n * 4); n++; }
    this.g.instanceCount = n; this.m.visible = n > 0; this.g.attributes.aP.needsUpdate = this.g.attributes.aS.needsUpdate = true; const c = .10 + .78 * light; this.u.uC.value.setRGB(c * .98, c * .98, c);
  }
}

/** one frame of traces under the driven car. e = vehicle, c = its tyre state */
export function traces(fx, e, c, dt, t, light, cam, ram) {
  if (e) {
    const s = Math.sin(e.a), k = Math.cos(e.a), D = e.D, hx = D.w - .14, vx = s * c.vf + k * c.vl, vz = k * c.vf - s * c.vl, v = Math.hypot(vx, vz), hw = e.kind === 'hellcat' ? .15 : .115; fx.q = (fx.q || 0) + dt * (c.slide > .25 ? (6 + 34 * c.slide * Math.min(1, (c.spin + v) / 12)) * fx.k : 0);
    for (let i = 0; i < 4; i++) { const f = (i < 2 ? D.az[1] : D.az[0]), l = i % 2 ? -hx : hx, A = c.vf - l * c.w, B = c.vl + f * c.w, ux = s * A + k * B, uz = k * A - s * B, still = A * A + B * B < 1.2, x = e.x + s * f + k * l, z = e.z + k * f - s * l, q = i < 2 ? c.slide : c.slipF * .7; fx.marks.put(i, x, z, e.y, q < .12 ? 0 : .3 + q * .7, hw, still ? s : ux, still ? k : uz, t, still && i < 2); if (i < 2) e.wp = [...(i ? e.wp : []), x, z]; }
    while (fx.q > 1) { fx.q--; const i = Math.random() < .5 ? 0 : 2, b = c.spin * .16; fx.smoke.puff(e.wp[i], e.y, e.wp[i + 1], vx * .25 - s * b, vz * .25 - k * b, .35 + .65 * c.slide); }
  } else for (let i = 0; i < 4; i++) fx.marks.w[i].on = false;
  for (let i = 0; i < 3; i++) { const b = ram?.b.find(b => b.sk === i), q = b && !b.h && (b.vx || b.vz) ? Math.min(1, (b.slide - .8) / 3) : 0; for (const g of [0, 1]) { const s = b ? Math.sin(b.a) : 0, k = b ? Math.cos(b.a) : 1, f = b ? b.hl * .6 * (g ? 1 : -1) : 0; if (q > .1) fx.marks.put(4 + i * 2 + g, b.x + s * f, b.z + k * f, b.y, .3 + q * .5, .12, b.vx, b.vz, t, false); else fx.marks.w[4 + i * 2 + g].on = false; } if (q > .3 && Math.random() < dt * 22 * fx.k) fx.smoke.puff(b.x, b.y, b.z, b.vx * .3, b.vz * .3, q * .7); }
  fx.marks.update(t); fx.smoke.update(dt, light, cam);
}
