// Car handling, taken from the same author's game «Ключ від міста»: speed along the nose, side slip that the tyres eat up,
// and "bite", the share of the turn that the direction of travel follows (1 on grip, near 0 with the handbrake on). No rendering here.
// Body frame: vf forward, vl to the left, w yaw rate (+ turns left), m/s and rad/s.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot, ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const fresh = () => ({ vf: 0, vl: 0, w: 0, Vr: 0, ax: 0, ay: 0, st: 0, slide: 0, spin: 0, lock: 0, burn: 0, drift: 0, slipF: 0, bite: 1, pw: 0, rs: 0, bt: 0 });
/** P.ice 0..1: a snowy road. P: base, mu, acc, top, rev, heavy. I: gas, brake, hand 0..1, st -1..1 (+ left), back = reverse gear, slope (sin of the climb) */
export function tyres(c, dt, I, P) {
  const n = Math.max(1, Math.ceil(dt / .017)), h = dt / n; for (let i = 0; i < n; i++) step(c, h, I, P);
  const v = hyp(c.vf, c.vl), side = c.burn > .5 ? c.rs * (7 + Math.min(8, v)) : Math.abs(c.vl); c.spin = Math.max(0, c.Vr - c.vf);
  c.slide = clamp(Math.max((side - 2.6) / 5, I.hand > .1 && v > 2 && !P.heavy ? .3 + v / 40 : 0), 0, 1); c.lock = I.brake > .8 && !I.back && v > 9 && c.burn < .5 ? 1 : 0; c.slipF = c.lock * .5; c.drift = 1 - c.bite; return c;
}
function step(c, h, I, P) {
  const ice = P.ice || 0;
  const v0 = c.vf, v = hyp(c.vf, c.vl), hand = I.hand > .1 && !P.heavy, burn = !P.heavy && I.gas > .1 && (I.brake > .1 || (hand && v < 5 && c.vf > -1));
  if (burn) {                                              // both pedals: the rear wheels spin, the front ones hold the car or steer the slide
    c.rs = ease(c.rs, 1, 5, h); c.st = ease(c.st, I.st, 9, h);
    if (v > 7) { c.vf *= Math.exp(-.55 * h); c.vl *= Math.exp(-.5 * h); c.w = ease(c.w, c.st * 2.5 / (1 + Math.max(0, v - 25) * .03), 4, h); c.bite = .12; }
    else { c.vf = ease(c.vf, Math.abs(c.st) * 2.6, 2.4, h); c.w = ease(c.w, c.st * 3.1 * c.rs, 3.2, h); c.vl = ease(c.vl, -1.35 * c.w, 7, h); }
    if (v > 7) turn(c, c.w * h); c.burn = 1; c.bt += h; c.Vr = c.vf + 21 * c.rs;
  } else {
    c.burn = 0; let boost = 1; if (c.rs > .01) { c.rs = ease(c.rs, 0, 2.2, h); if (c.bt > .7 && I.gas > 0) boost = 1 + c.rs * .9; if (c.rs < .05) c.bt = 0; }      // a launch after a burnout
    if (I.back) c.vf -= (P.acc * 1.15 + 3) * clamp((1.02 + c.vf / P.rev) * 3, 0, 1) * h;
    else if (I.brake > 0) { const d = (P.heavy ? 9 - 4 * ice : 26 - 16.5 * ice) * I.brake * h; c.vf = Math.abs(c.vf) < d ? 0 : c.vf - Math.sign(c.vf) * d; }
    else if (I.gas > 0) c.vf += P.acc * (1 - .42 * ice / (1 + Math.abs(c.vf) * .03)) * boost * I.gas * h * Math.min(1, 1 + .04 * P.top / P.acc - c.vf / P.top) * (c.vf < 0 ? 2.4 : 1);      // settles exactly at the top speed
    c.vf *= Math.exp(-((I.gas > 0 || I.back ? .04 : P.heavy ? .25 : .5) + (hand ? .7 : 0)) * h); if (!I.back) c.vf -= I.slope * 2.5 * h * (Math.abs(c.vf) > .4 || I.gas > 0 ? 1 : 0);
    c.st = ease(c.st, I.st, P.heavy ? 5 : 9, h);
    const want = c.st * clamp(c.vf / 7, -1, 1) * (P.heavy ? 1.15 : 2.35) / (1 + Math.abs(c.vf) * .032) * (hand ? 1.45 : 1); c.w = ease(c.w, want, (hand ? 6 : P.heavy ? 5 : 10) * (1 - .35 * ice), h);
    c.vl *= Math.exp(-7.5 * (1 - .66 * ice) * (P.mu / 1.42) * (.34 + .66 * c.bite) * h); c.bite = hand ? ease(c.bite, .12, 14, h) : ease(c.bite, 1 - ice * (P.heavy ? .3 : .74) * clamp(Math.abs(c.w * c.vf) / 13 - .12 + (I.brake > .5 ? .12 : 0), 0, 1), 2.6 - .9 * ice, h);
    turn(c, c.w * h * (1 - c.bite)); if (!I.gas && !I.back && hyp(c.vf, c.vl) < .16) { c.vf = c.vl = 0; c.w *= .8; }
    c.Vr = hand && v > 1 ? 0 : c.vf + (21 * c.rs + ice * 7 * clamp(1 - Math.abs(c.vf) / 16, 0, 1)) * (I.gas > 0 ? 1 : 0);
  }
  c.ax = ease(c.ax, clamp((c.vf - v0) / Math.max(h, 1e-4), -26, 26), 7, h); c.ay = ease(c.ay, c.w * c.vf, 7, h);
}
// the nose turns by t while the car keeps travelling the old way
function turn(c, t) { const s = Math.sin(t), k = Math.cos(t), f = c.vf; c.vf = f * k + c.vl * s; c.vl = c.vl * k - f * s; }
