// Car sound, synthesised: every cylinder firing is a pressure pulse sent through exhaust pipes; four loops at different revs are cross-faded.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SR = 24000;
// cyl: moments of firing in one cycle (two turns) and the exhaust bank; gears: speed at the red line in each gear, m/s
const V8 = [0, 1, 0, 0, 1, 0, 1, 1].map((b, i) => [i / 8, b]), I4 = [0, 1, 2, 3].map(i => [i / 4, 0]), I6 = [0, 1, 2, 3, 4, 5].map(i => [i / 6, i & 1]);
const E = {
  v8: { cyl: V8, un: [1, .66], idle: 760, red: 6300, gears: [23, 40, 58, 79, 103], pipe: [.0061, .0079], fb: .52, tau: .0042, hiss: .42, lp: 3900, knock: 0, gain: .5, whine: .26, pop: 1, ref: [800, 1700, 3200, 5400] },
  i6: { cyl: I6, un: [1, .92], idle: 720, red: 6200, gears: [18, 31, 46, 64, 88], pipe: [.0043, .0046], fb: .4, tau: .0026, hiss: .3, lp: 3400, knock: 0, gain: .34, whine: 0, pop: .25, ref: [800, 1700, 3200, 5400] },
  i4: { cyl: I4, un: [1, 1], idle: 800, red: 6200, gears: [16, 29, 44, 63, 88], pipe: [.0052, .0052], fb: .42, tau: .003, hiss: .34, lp: 3200, knock: 0, gain: .33, whine: 0, pop: .2, ref: [800, 1700, 3200, 5400] },
  p4: { cyl: I4, un: [1, .9], idle: 820, red: 5900, gears: [15, 27, 42, 60, 84], pipe: [.0067, .0072], fb: .5, tau: .0036, hiss: .2, lp: 2900, knock: 0, gain: .34, whine: 0, pop: .35, ref: [800, 1700, 3200, 5000] },   // Prius: a plain petrol four with a slightly rorty exhaust
  d4: { cyl: I4, un: [1, 1], idle: 780, red: 4300, gears: [10, 18, 28, 40, 58], pipe: [.0066, .0066], fb: .36, tau: .0024, hiss: .5, lp: 3700, knock: .55, gain: .36, whine: .32, pop: 0, ref: [800, 1500, 2500, 3800] },
  d6: { cyl: I6, un: [1, .95], idle: 620, red: 2500, gears: [5, 9, 14, 20, 28], pipe: [.0102, .0108], fb: .42, tau: .0036, hiss: .5, lp: 2700, knock: .5, gain: .5, whine: .4, pop: 0, ref: [640, 1000, 1500, 2200] },
};
const KIND = { hellcat: 'v8', c203: 'i6', van: 'd4', marshrutka: 'd4', bus: 'd6', suv: 'i6', prius: 'p4' };

/** one loop of an engine running at `rpm` */
export function loop(e, rpm, seed = 1) {
  let q = seed * 7919 + rpm; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, cyc = 120 / rpm, n = Math.max(6, Math.round(1.5 / cyc)), N = Math.round(n * cyc * SR), B = [new Float32Array(N), new Float32Array(N)], T = cyc * SR, hi = rpm / e.red;
  const each = e.cyl.map(() => .93 + rnd() * .14); let lp = 0;
  for (let c = 0; c < n; c++) for (let i = 0; i < e.cyl.length; i++) {
    const [ph, b] = e.cyl[i], A = e.un[b] * each[i] * (.9 + rnd() * .2), t0 = (c + ph + (rnd() - .5) * .006) * T, at = .0005 * SR, tau = e.tau * SR * (1 - .35 * hi), L = Math.min(N, Math.round(tau * 7)), o = B[b], kf = 1500 + rnd() * 500;
    for (let k = 0; k < L; k++) { const x = k / tau, env = (1 - Math.exp(-k / at)) * Math.exp(-x), w = rnd() * 2 - 1; lp += (w - lp) * .5; const v = env * (1 - x * .55) + lp * e.hiss * Math.exp(-x * .7) * (.5 + hi * .6) + (e.knock ? e.knock * Math.sin(k / SR * 6.283 * kf) * Math.exp(-k / (.0011 * SR)) : 0); o[((Math.round(t0) + k) % N + N) % N] += A * v; }
  }
  const out = new Float32Array(N); for (const b of [0, 1]) {                                   // each bank has its own pipe: a comb with losses
    const d = Math.round(e.pipe[b] * SR), y = new Float32Array(N), s = B[b]; let l = 0; for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const p = y[(i - d + N * 4) % N]; l += (p - l) * .42; y[i] = s[i] - e.fb * l; } for (let i = 0; i < N; i++) out[i] += y[i];
  }
  const f = 1 - Math.exp(-6.283 * e.lp * (.55 + hi * .75) / SR), h = 1 - Math.exp(-6.283 * 38 / SR); let a = 0, b2 = 0, dc = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) { const v = out[i]; if (r) { a += (v - a) * f; b2 += (a - b2) * f; dc += (b2 - dc) * h; B[0][i] = b2 - dc; } else { a += (v - a) * f; b2 += (a - b2) * f; dc += (b2 - dc) * h; } }
  let ms = 0; for (let i = 0; i < N; i++) ms += B[0][i] ** 2; const g = .30 / Math.sqrt(ms / N); for (let i = 0; i < N; i++) out[i] = Math.tanh(B[0][i] * g * 1.5) / 1.25; return out;
}

export class CarSound {
  constructor(ac) {
    this.ac = ac; const G = (v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; }, F = (t, f, q = .7) => { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; }; this.G = G;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18; comp.connect((ac.out || ac.destination)); const out = this.out = G(0); out.connect(comp);
    const ar = ac.sampleRate, ir = ac.createBuffer(2, ar * .9, ar); for (const c of [0, 1]) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) { l += ((Math.random() * 2 - 1) - l) * .2; d[i] = l * Math.exp(-i / ar * 6.5) * (i > ar * .012 ? 1 : 0); } } const rv = ac.createConvolver(); rv.buffer = ir; const wet = G(.32); out.connect(rv).connect(wet).connect(comp);   // walls of the street
    const nb = ac.createBuffer(1, SR * 3, SR), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = nb; const noise = () => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.start(0, Math.random() * 3); return s; };
    this.eng = G(0); this.tone = F('lowpass', 3000); this.eng.connect(this.tone).connect(out);
    // whine of the supercharger, the turbo or the electric motor
    this.wg = G(0); this.w1 = ac.createOscillator(); this.w2 = ac.createOscillator(); this.w1.type = 'triangle'; const w2 = G(.35); this.w1.connect(this.wg); this.w2.connect(w2).connect(this.wg); this.wg.connect(out); this.w1.start(); this.w2.start();
    // squeal: two rough tones whose pitch trembles, and scrubbing rubber
    this.sq = G(0); const tr = noise(), tl = F('lowpass', 24), td = G(420); tr.connect(tl).connect(td); this.so = [1, 1.337, 2.02].map((k, i) => { const o = ac.createOscillator(); o.type = 'sawtooth'; td.connect(o.detune); const g = G([.5, .34, .13][i]); o.connect(g).connect(this.sq); o.start(); o.k = k; return o; }); this.sb = F('bandpass', 1000, 1.6); this.sq.connect(this.sb); const sn = noise(), sbp = F('bandpass', 1150, 3), sng = G(.9); sn.connect(sbp).connect(sng).connect(this.sq); this.sv = G(1); const am = noise(), al = F('lowpass', 13), ag = G(3.2); am.connect(al).connect(ag).connect(this.sv.gain); this.sb.connect(this.sv).connect(out);
    this.rub = G(0); this.rf = F('lowpass', 700); noise().connect(this.rf).connect(this.rub).connect(out);
    this.road = G(0); this.rl = F('lowpass', 300); noise().connect(this.rl).connect(this.road).connect(out); this.wind = G(0); this.wf = F('bandpass', 700, .5); noise().connect(this.wf).connect(this.wind).connect(out);
    this.lay = null; this.gear = 0; this.rpm = 0; this.cut = 0; this.cool = 0; this.cache = {};
  }
  /** picks the engine and starts it */
  start(kind) {
    this.stop(); this.kind = kind; this.el = kind === 'trolley'; const k = KIND[kind] || 'i4', e = this.e = E[k], ac = this.ac, t = ac.currentTime; this.gear = 0; this.rpm = 0; this.g0 = 0; this.born = t + (this.el ? .1 : .75);
    if (!this.el) { const b = this.cache[k] ||= e.ref.map((r, i) => { const s = loop(e, r, i + 1), a = ac.createBuffer(1, s.length, SR); a.copyToChannel(s, 0); return a; }); this.lay = b.map((a, i) => { const s = ac.createBufferSource(), g = this.G(0); s.buffer = a; s.loop = true; s.connect(g).connect(this.eng); s.start(); return { s, g, r: e.ref[i] }; }); this.crank(t + .12); }
    this.hit(t, 95, .5, .09); this.hit(t + .015, 210, .22, .05);          // the door
  }
  crank(t) { const o = this.ac.createOscillator(), g = this.G(0), f = this.ac.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 1.2; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(215, t + .5); for (let i = 0; i < 6; i++) { g.gain.setValueAtTime(.24, t + i * .095); g.gain.linearRampToValueAtTime(.09, t + i * .095 + .07); } g.gain.linearRampToValueAtTime(0, t + .62); o.connect(f).connect(g).connect(this.out); o.start(t); o.stop(t + .65); }
  stop() { if (this.lay) for (const l of this.lay) { l.s.stop(this.ac.currentTime + .3); } this.lay = null; this.kind = null; }
  hit(t, f, g, d) { const o = this.ac.createOscillator(), a = this.G(0); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .5, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + d * 1.6); o.connect(a).connect(this.out); o.start(t); o.stop(t + d * 1.7); }
  burst(t, f, q, g, d) { const s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(), a = this.G(0); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b).connect(a).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + d + .02); }
  crash(v) { const t = this.ac.currentTime, k = clamp(v / 14, .12, 1); this.hit(t, 78, .9 * k, .22); this.burst(t, 420, .8, 1.3 * k, .22); this.burst(t + .01, 2300, 2.5, .55 * k, .16 + k * .2); if (v > 7) for (let i = 0; i < 5; i++) this.burst(t + .06 + Math.random() * .35, 3000 + Math.random() * 3500, 9, .3 * k, .08); }
  /** c = tyre state, gas 0..1, on = audible, inside = heard from the driver's seat */
  update(dt, c, gas, on, inside) {
    const t = this.ac.currentTime, P = (p, v, k = .05) => p.setTargetAtTime(v, t, k); P(this.out.gain, on ? .85 : 0, .06); if (!on || !this.kind) return; const e = this.e, v = Math.hypot(c.vf, c.vl), wh = Math.abs(c.Vr); let load = gas;
    if (this.el) { const f = 90 + wh * 46; P(this.w1.frequency, f); P(this.w2.frequency, f * 2.98); P(this.wg.gain, clamp(wh / 3, 0, 1) * (.03 + .05 * gas)); P(this.eng.gain, 0); }
    else {
      const G = e.gears, top = i => G[Math.min(i, G.length - 1)]; this.cool -= dt; this.cut -= dt; if (this.cool < 0 && !c.burn_) { const r = wh / top(this.gear); if (r > (gas > .6 ? .95 : .42 + gas * .5) && this.gear < G.length - 1) { this.gear++; this.cool = .45; this.cut = .17; } else if (this.gear > 0 && wh / top(this.gear - 1) < (gas > .6 ? .78 : .3)) { this.gear--; this.cool = .35; this.cut = .08; } }
      if (this.cut > 0) load *= .15; let r = wh / top(this.gear) * e.red; const clutch = e.idle * (1 + .015 * Math.sin(t * 9)) + (this.gear === 0 ? gas * e.red * .2 : 0); r = Math.max(r, clutch); if (r > e.red * .97) r = e.red * (.94 + .04 * Math.sin(t * 70));
      if (t < this.born) r = 0; else if (t < this.born + .5) r = Math.max(r, e.idle * (1 + 1.3 * Math.sin((t - this.born) * 6.28))); this.rpm += (r - this.rpm) * Math.min(1, dt * (r > this.rpm ? 13 : 8)); const n = this.rpm, x = Math.log(Math.max(n, 300));
      this.lay.forEach((l, i) => { const a = this.lay, lo = i ? Math.log(a[i - 1].r) : -9, me = Math.log(l.r), hi = i < 3 ? Math.log(a[i + 1].r) : 99, w = x < me ? (i ? clamp((x - lo) / (me - lo), 0, 1) : 1) : (i < 3 ? clamp((hi - x) / (hi - me), 0, 1) : 1); P(l.g.gain, Math.sqrt(w), .03); P(l.s.playbackRate, clamp(n / l.r, .25, 2.5), .02); });
      const k = n / e.red; P(this.eng.gain, t < this.born ? 0 : e.gain * (.42 + .3 * k + .55 * load) * (inside ? .8 : 1), .04); P(this.tone.frequency, (inside ? 900 : 1500) + load * 3200 + k * 1800, .05);
      P(this.w1.frequency, n * e.whine + 1, .03); P(this.w2.frequency, n * e.whine * 1.51 + 1, .03); P(this.wg.gain, e.whine ? .075 * load * k * k + .006 * k : 0, .05);
      if (e.pop && this.g0 > .5 && gas < .2 && k > .5) for (let i = 0; i < 3 + 7 * e.pop; i++) this.burst(t + .08 + Math.random() * .7, 180 + Math.random() * 500, 1.1, e.pop * (.2 + Math.random() * .5), .035 + Math.random() * .04);
    } this.g0 = gas;
    const m = v + c.spin * .7, sl = Math.max(c.slide, c.slipF * .8) * clamp((m - 1.5) / 5, 0, 1), f = 640 + clamp(m, 0, 30) * 13 + c.slide * 90; this.so.forEach(o => P(o.frequency, f * o.k, .08)); P(this.sb.frequency, f * 1.5, .1); P(this.sq.gain, sl * sl * .15 * (c.burn > .5 && v < 5 ? .62 : 1), .06); P(this.rub.gain, sl * .34, .07); P(this.rf.frequency, 500 + m * 40, .1);
    P(this.road.gain, clamp(v * .010, 0, .24), .1); P(this.rl.frequency, 130 + v * 14, .1); P(this.wind.gain, clamp((v - 9) ** 2 * .00009, 0, .16), .15); P(this.wf.frequency, 400 + v * 18, .2);
  }
}
