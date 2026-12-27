// Riding together: a room by link, friends seen on the bike, in a car or on foot, shared races and deliveries.
// The one who opens the room passes everyone's state on; browsers talk to each other directly over WebRTC (PeerJS finds them).
import * as THREE from './lib/three.module.js';
import { surface, collide } from './terrain.js';
import { SPEC } from './drive.js';
import { Bike } from './bike.js';
import { Crowd } from './people.js';

const PRE = 'kyivbike1-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', COL = ['#e5343d', '#2f7de0', '#2fae5f', '#f08a1c', '#a64fd6', '#17a7a7'], MAX = COL.length, RATE = 80, KIND = Object.keys(SPEC), PLATE = ['', 'VOVAN', 'NICK'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), now = () => performance.now(), r2 = v => Math.round(v * 100) / 100, num = v => typeof v === 'number' && Number.isFinite(v);
const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} ._’'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Гість';
const code = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), km = d => d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d / 10) * 10 + ' м';
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const V = new THREE.Vector3();
let lib = null; const peerjs = () => lib ||= new Promise((ok, no) => { if (self.Peer) return ok(); const s = document.createElement('script'); s.src = './lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('lib')); }; document.head.append(s); });
// n, ts, mode, kind, colour, plate, x, y, z, yaw, vx, vz, w, v, steer, run, flags, run id, progress, finish, cargo
const F = { NOS: 1, BRAKE: 2, BACK: 4, AWAY: 8, AIR: 16, FISH: 32 }, LEN = 21;
const valid = s => Array.isArray(s) && s.length === LEN && s.every((v, i) => i === 4 ? /^#[0-9a-f]{6}$/i.test(v) : num(v)) && KIND[s[3]] && s[2] >= 0 && s[2] <= 3 && Math.abs(s[6]) < 1e5 && Math.abs(s[8]) < 1e5 && Math.abs(s[7]) < 1e3 && Math.abs(s[10]) < 200 && Math.abs(s[11]) < 200 && Math.abs(s[12]) < 12;

/** a friend as seen here */
class Mate {
  constructor(K, id, nm, c) { Object.assign(this, { K, id, nm, c, s: null, off: 1e15, lat: 0, x: 0, y: 0, z: 0, a: 0, fresh: 1 }); this.el = mk('div', 'mate'); this.el.style.setProperty('--c', c); this.el.append(mk('b', '', nm), mk('i')); this.el.hidden = true; K.names.append(this.el); }
  take(s, lat) { if (this.s && s[0] <= this.s[0]) return; const t = now() - s[1]; this.off = Math.min(this.off + .6, t); this.s = s; this.lat = clamp(lat, 0, 400); if (s[17]) this.K.note(this.id, s); }
  get mode() { return this.s ? this.s[2] : 3; }
  step(dt) {
    const s = this.s, K = this.K, S = K.S; if (!s || s[2] === 3) { this.hide(); return; }
    const age = clamp((now() - this.off - s[1] + this.lat) / 1000, 0, .45), h = s[9] + s[12] * age, m = s[12] * age / 2, c = Math.cos(m), q = Math.sin(m), vx = s[10] * c + s[11] * q, vz = s[11] * c - s[10] * q, tx = s[6] + vx * age, tz = s[8] + vz * age, far = hyp(tx - this.x, tz - this.z);
    if (this.fresh || far > 14 + hyp(vx, vz) * .5) { this.x = tx; this.z = tz; this.a = h; this.y = s[7]; this.fresh = 1; } else { const k = 1 - Math.exp(-dt * 9); this.x += vx * dt; this.z += vz * dt; this.x += (tx - this.x) * k; this.z += (tz - this.z) * k; this.a += s[12] * dt; this.a += wrap(h - this.a) * k; this.y += (s[7] - this.y) * Math.min(1, dt * 12); }
    this.d = hyp(this.x - S.x, this.z - S.z); const near = this.d < 430, md = s[2]; if (md !== this.md) { this.md = md; this.fresh = 1; }
    if (md === 1) this.car(dt, s, near, vx, vz); else if (this.e) { this.e.v = this.e.pvx = this.e.pvz = 0; if (hyp(this.e.x - this.x, this.e.z - this.z) > 220) this.drop(); }
    if (md === 0 && near) this.bike(dt, s); else if (this.b) { const g = this.b.g; if (md === 0) g.visible = false; else { this.b.body.visible = false; g.visible = hyp(g.position.x - this.x, g.position.z - this.z) < 150; } }
    if (K.crowd) K.crowd.set(this.slot, this.x, this.y, this.z, this.a, s[13], md === 2 && near && this.d > .7, clamp(s[15], 0, 1), 0, 0, !!(s[16] & F.AIR)); this.fresh = 0;
  }
  car(dt, s, near, vx, vz) {
    const K = this.K, G = K.gar, kind = KIND[s[3]], key = kind + s[4] + s[5]; if (!near && !this.e) return;
    if (this.key !== key) { this.drop(); this.key = key; const e = this.e = G.make(kind, s[4], PLATE[s[5]] || ''); e.home = e.moved = true; e.pal = this; e.f.dark = e.f.snowy = false; e.f.driver[0] = 1; e.f.on[0] = 1; G.list.push(e); this.fresh = 1; }
    const e = this.e; Object.assign(e, { x: this.x, z: this.z, a: this.a, v: s[13], pvx: vx, pvz: vz, pw: s[12] }); if (!near) return; if (this.fresh || Math.abs(e.y - s[7]) > 2.5) e.y = s[7]; e.f.steer[0] = clamp(s[14], -.55, .55); e.f.stop[0] = s[16] & F.BRAKE ? 1 : 0; e.f.stop[1] = s[16] & F.BACK ? 1 : 0; G.pose(e, this.fresh ? 1 : Math.min(1, dt * 22)); this.y = e.y;
  }
  drop() { const e = this.e; if (!e) return; const l = this.K.gar.list, i = l.indexOf(e); if (i >= 0) l.splice(i, 1); e.ram = null; e.f.dispose(); this.e = null; this.key = ''; }
  bike(dt, s) {
    if (!this.b) { this.b = new Bike(this.K.scene, this.c, true); this.b.g.traverse(o => { if (o.material) o.material.userData.dry = true; }); } const b = this.b, sy = Math.sin(this.a), cy = Math.cos(this.a), y = f => surface(this.x + sy * f, this.z + cy * f, this.y), p = clamp(Math.atan2(y(-.6) - y(.6), 1.2), -.4, .4); this.pit = this.fresh ? p : this.pit + (p - this.pit) * Math.min(1, dt * 7); const l = clamp(-s[14] * clamp(s[13], 0, 12) * .085, -.42, .42); this.lean = this.fresh ? l : this.lean + (l - this.lean) * Math.min(1, dt * 5);
    b.g.visible = this.d > .9; b.body.visible = true; b.g.position.set(this.x, this.y, this.z); b.g.rotation.set(this.pit, this.a, this.lean); b.update(dt, clamp(s[13], -3, 14), clamp(s[14], -.6, .6) * .9, s[13] > .5 && s[15] > 0);
  }
  hide() { this.drop(); if (this.b) this.b.g.visible = false; if (this.K.crowd) this.K.crowd.set(this.slot, 0, 0, 0, 0, 0, false); this.d = null; }
  label(cam, W, H) {
    const e = this.el; let on = this.d != null && this.d > 2.5; if (on) { V.set(this.x, this.y + (this.md === 1 ? 2.25 : 2.35), this.z).project(cam); on = V.z < 1 && Math.abs(V.x) < 1.02 && V.y > -1.05 && V.y < 1.3; } if (e.hidden === on) e.hidden = !on; if (!on) return;
    const t = (this.s[16] & F.AWAY ? 'пауза' : '') || (this.d > 40 ? km(this.d) : ''); if (t !== this.tx) e.lastChild.textContent = this.tx = t; e.style.transform = `translate(${((V.x + 1) / 2 * W).toFixed(1)}px,${Math.max((1 - V.y) / 2 * H, 40).toFixed(1)}px) translate(-50%,-100%)`;
  }
  free() { this.hide(); this.el.remove(); if (this.b) { this.K.scene.remove(this.b.g); this.b.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); } }
}

export class Coop {
  /** K: scene, q, S, gar, race, job, app, box (panel), and what the game can do: startRace, startJob, visit, hint, big, beep, still, env, setEnv, open, races, orders, soon */
  constructor(K) {
    Object.assign(this, K); this.M = new Map(); this.me = -1; this.host = false; this.on = false; this.links = new Map(); this.n = 0; this.nm = ''; try { this.nm = localStorage.getItem('kyiv-name') || ''; } catch { }
    this.names = mk('div'); this.names.id = 'mates'; K.app.querySelector('#labels').after(this.names); this.ask = mk('div'); this.ask.id = 'ask'; this.ask.hidden = true; this.ask.setAttribute('role', 'alertdialog'); K.app.append(this.ask); this.col = COL[0]; this.msg = '';
    const u = new URLSearchParams(location.search); this.want = code(u.get('room')); this.asked = u.has('co'); setInterval(() => this.beat(), RATE); setInterval(() => this.slow(), 1000); addEventListener('pagehide', () => this.leave(true)); this.panel();
  }
  get size() { return this.M.size + (this.on ? 1 : 0); }
  get link() { return location.origin + location.pathname + '?room=' + this.code; }
  url(c) { try { history.replaceState(null, '', location.pathname + (c ? '?room=' + c : '')); } catch { } }

  // ---------- connecting
  say(m, bad) { this.msg = m || ''; this.bad = bad; this.panel(); }
  async peer(id) {
    await peerjs(); return new Promise((ok, no) => { const p = new self.Peer(id, { debug: 0, ...self.__peer }); const t = setTimeout(() => { p.destroy(); no(Object.assign(new Error('slow'), { type: 'network' })); }, 15000); p.once('open', () => { clearTimeout(t); ok(p); }); p.once('error', e => { clearTimeout(t); if (!p.open) { p.destroy(); no(e); } }); });
  }
  why(e) { return ({ 'peer-unavailable': 'Кімнати з таким кодом зараз немає.', 'unavailable-id': 'Кімната з таким кодом уже відкрита.', direct: 'Не вдалося з’єднатися з кімнатою напряму. Спробуйте іншу мережу, наприклад Wi-Fi замість мобільної.', full: 'У кімнаті вже ' + MAX + ' гравців, місць немає.', 'browser-incompatible': 'Цей браузер не вміє з’єднувати гравців. Спробуйте Chrome, Edge або Safari.' })[e?.type] || 'Немає зв’язку із сервером, що з’єднує гравців. Перевірте інтернет і спробуйте ще раз.'; }
  name(v) { this.nm = clean(v); try { localStorage.setItem('kyiv-name', this.nm); } catch { } }
  async create(c) {
    if (this.busy) return; this.busy = 1; this.say('Відкриваю кімнату…'); c = code(c) || Array.from(crypto.getRandomValues(new Uint8Array(6)), v => ABC[v % ABC.length]).join('');
    try { const p = this.p = await this.peer(PRE + c); this.begin(c, true, 0); p.on('connection', l => this.guest(l)); p.on('disconnected', () => setTimeout(() => this.p === p && !p.destroyed && p.disconnected && p.reconnect(), 1500)); p.on('error', () => { }); this.busy = 0; this.say(''); return true; }
    catch (e) { this.busy = 0; this.say(this.why(e), 1); this.err = e?.type; return false; }
  }
  async join(c, quiet) {
    c = code(c); if (this.busy || c.length < 6) { if (c.length < 6) this.say('Код кімнати має шість знаків.', 1); return false; } this.busy = 1; if (!quiet) this.say('Заходжу в кімнату…'); let p;
    try {
      p = await this.peer(); await new Promise((ok, no) => {
        const l = p.connect(PRE + c, { reliable: false, serialization: 'json' }), t = setTimeout(() => no({ type: 'direct' }), 15000), bad = e => { clearTimeout(t); no(e); }; p.on('error', bad);
        l.on('open', () => l.send({ t: 'hi', nm: this.nm })); l.on('data', m => { if (!m || typeof m !== 'object') return; if (m.t === 'no') return bad({ type: 'full' }); if (m.t === 'in' && num(m.id) && !this.on) { clearTimeout(t); this.p = p; this.begin(c, false, m.id); this.links.set(0, { l, at: now(), lat: 0 }); ok(); } if (this.on && this.p === p) this.fromHost(m); });
        l.on('close', () => this.on && this.p === p ? this.lost() : bad({ type: 'direct' }));
      }); this.busy = 0; this.say(''); return true;
    } catch (e) { p?.destroy(); this.busy = 0; if (!quiet) { this.want = c; this.err = e?.type; this.say(this.why(e), 1); } this.err = e?.type; return false; }
  }
  begin(c, host, me) { this.code = c; this.host = host; this.me = me; this.on = true; this.col = COL[me % MAX]; this.want = ''; this.err = ''; this.env0 = null; this.url(c); this.app.classList.add('coop'); if (!host && this.S.m !== 'car' && Math.abs(this.S.v) < 1 && this.started()) { const S = this.S, p = { x: S.x + Math.cos(S.yaw) * 1.6 * me, z: S.z - Math.sin(S.yaw) * 1.6 * me }; collide(p, .6); S.x = p.x; S.z = p.z; } this.crowd ||= new Crowd(this.scene, this.q, MAX, ['jacket', 'hoodie']); }
  leave(quiet) { if (!this.on) return; this.cast({ t: 'bye' }); this.end(); this.url(''); if (!quiet) this.say('Ви вийшли з кімнати.'); }
  end() { const p = this.p; this.p = null; this.on = false; this.links.clear(); for (const m of this.M.values()) m.free(); this.M.clear(); this.me = -1; this.prop = null; this.close(); this.release(); setTimeout(() => p?.destroy(), 150); this.app.classList.remove('coop'); if (this.crowd) this.crowd.update(this.t || 0); this.panel(); }
  /** the room's owner is gone: the next one in line opens the same room again, the others come back to it */
  async lost() {
    if (!this.on || this.host || this.back) return; this.back = 1; const c = this.code, rank = [...this.M.keys(), this.me].filter(i => i > 0).sort((a, b) => a - b).indexOf(this.me); this.end(); this.hint('Зв’язок з кімнатою перервався, відновлюю…', 5000); let ok = false;
    for (let k = 0; k < 9 && !ok; k++) { ok = k >= rank * 3 && (k - rank * 3) % 3 === 0 ? await this.create(c) : false; if (!ok) ok = await this.join(c, true); if (!ok) await new Promise(r => setTimeout(r, 1800)); }
    this.back = 0; if (ok) this.hint('Кімната знову працює', 2200); else { this.want = c; this.say('Кімната закрилася. Можна відкрити її знову з тим самим кодом.', 1); this.hint('Кімната закрилася', 3000); }
  }
  // the owner's side
  guest(l) {
    let id = 0, cnt = 0, t0 = now(); l.on('data', m => {
      if (!m || typeof m !== 'object' || !this.on) return; if (now() - t0 > 1000) { t0 = now(); cnt = 0; } if (++cnt > 70) return;
      if (m.t === 'hi' && !id) { for (id = 1; this.links.has(id); id++); if (id >= MAX) { l.send({ t: 'no' }); setTimeout(() => l.close(), 400); id = 0; return; } this.links.set(id, { l, at: now(), lat: 0 }); this.add(id, clean(m.nm), COL[id]); l.send({ t: 'in', id }); this.roster(); this.env0 = null; return; }
      const k = this.links.get(id); if (!k || k.l !== l) return; k.at = now();
      if (m.t === 's' && valid(m.s)) this.M.get(id)?.take(m.s, k.lat); else if (m.t === 'e' && m.m && typeof m.m === 'object') { this.cast({ t: 'e', f: id, m: m.m }, id); this.hear(id, m.m); } else if (m.t === 'pi' && num(m.a)) l.send({ t: 'po', a: m.a }); else if (m.t === 'po' && num(m.a)) k.lat = this.half(k, m.a); else if (m.t === 'bye') this.gone(id);
    }); l.on('close', () => { if (this.links.get(id)?.l === l) this.gone(id); }); l.on('error', () => { });
  }
  half(k, a) { const r = clamp((now() - a) / 2, 0, 400); return k.lat ? k.lat * .7 + r * .3 : r; }
  gone(id) { const m = this.M.get(id); this.links.get(id)?.l.close(); this.links.delete(id); if (!m) return; this.left(id); if (this.host) this.roster(); }
  roster() { this.cast({ t: 'ro', l: [[0, this.nm], ...[...this.M.values()].map(m => [m.id, m.nm])] }); this.panel(); }
  cast(m, but) { for (const [i, k] of this.links) if (i !== but && k.l.open) try { k.l.send(m); } catch { } }
  // the guest's side
  fromHost(m) {
    const k = this.links.get(0); if (k) k.at = now();
    if (m.t === 'ro' && Array.isArray(m.l)) { const ids = new Set(); for (const e of m.l.slice(0, MAX)) { if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] < 0 || e[0] >= MAX) continue; ids.add(e[0]); if (e[0] !== this.me && !this.M.has(e[0])) this.add(e[0], clean(e[1]), COL[e[0]]); } for (const i of [...this.M.keys()]) if (!ids.has(i)) this.left(i); this.panel(); }
    else if (m.t === 'w' && Array.isArray(m.p)) { for (const e of m.p.slice(0, MAX)) if (Array.isArray(e) && valid(e[2]) && num(e[1])) this.M.get(e[0])?.take(e[2], e[1] + (k?.lat || 0)); if (Array.isArray(m.v)) this.setEnv(m.v); }
    else if (m.t === 'e' && m.m && typeof m.m === 'object') this.hear(m.f ?? 0, m.m); else if (m.t === 'pi' && num(m.a)) k?.l.send({ t: 'po', a: m.a }); else if (m.t === 'po' && num(m.a) && k) k.lat = this.half(k, m.a); else if (m.t === 'bye') this.lost();
  }
  add(id, nm, c) { const m = new Mate(this, id, nm, c); m.slot = [...Array(MAX).keys()].find(i => ![...this.M.values()].some(o => o.slot === i)); const C = new THREE.Color(c); if (this.crowd) this.crowd.p[m.slot].c1 = C.toArray(); this.M.set(id, m); this.hint(nm + ': тепер у кімнаті', 2600); this.beep(660, .15); this.panel(); }
  left(id) { const m = this.M.get(id); if (!m) return; m.free(); this.M.delete(id); if (this.run?.recs[id] && !this.run.recs[id].fin) this.run.recs[id].out = 1; this.hint(m.nm + ': більше не в кімнаті', 2600); const p = this.prop; if (p?.by === id) { this.close(); this.prop = null; if (this.hold) this.release(); } else if (p?.st) { delete p.st[id]; this.count(); } this.panel(); }

  // ---------- what goes out
  pack() {
    const S = this.S, G = this.gar.me, car = S.m === 'car' && G, still = this.still(), t = now(), dt = (t - (this.pt || 0)) / 1000, w = still || dt > .5 ? 0 : clamp(wrap(S.yaw - (this.py ?? S.yaw)) / Math.max(dt, .02), -4, 4), s = Math.sin(S.yaw), c = Math.cos(S.yaw), vf = still ? 0 : car ? G.t.vf : S.v, vl = still || !car ? 0 : G.t.vl; this.pt = t; this.py = S.yaw; const R = this.run, a = R && (R.type === 'race' ? this.race : this.job), on = a?.on && a.co?.id === R.id;
    return [++this.n, r2(t), !this.started() ? 3 : car ? 1 : S.m === 'foot' ? 2 : 0, car ? Math.max(0, KIND.indexOf(G.kind)) : 0, car ? G.f.color(0) : '#ffffff', car ? Math.max(0, PLATE.indexOf(this.plate(G))) : 0, r2(S.x), r2(S.y + (S.m === 'foot' ? S.j : 0)), r2(S.z), Math.round(wrap(S.yaw) * 1e3) / 1e3, r2(s * vf + c * vl), r2(c * vf - s * vl), r2(w), r2(vf), r2(car ? G.f.steer[0] : S.steer), S.m === 'foot' ? r2(this.runs()) : this.pedals() ? 1 : 0,
      (car && this.race.using ? F.NOS : 0) | (car && G.f.stop[0] ? F.BRAKE : 0) | (car && G.f.stop[1] ? F.BACK : 0) | (still ? F.AWAY : 0) | (S.j > 0 ? F.AIR : 0), on ? R.id : 0, on && R.type === 'race' ? r2(this.race.prog) : 0, on && this.race.state === 'end' && R.type === 'race' ? r2(this.race.ft) : 0, on && R.type === 'job' ? r2(this.job.ok) : 0];
  }
  beat() {
    if (!this.on) return; const s = this.pack(); if (!this.host) { const k = this.links.get(0); if (k?.l.open && (k.l.dataChannel?.bufferedAmount || 0) < 2e4) k.l.send({ t: 's', s }); return; }
    const v = this.env(), key = v.join(), all = [[0, 0, s], ...[...this.M.values()].filter(m => m.s).map(m => [m.id, Math.round(this.links.get(m.id)?.lat || 0), m.s])], ev = key !== this.env0 || this.n % 40 === 0; this.env0 = key; for (const [i, k] of this.links) if (k.l.open && (k.l.dataChannel?.bufferedAmount || 0) < 3e4) k.l.send({ t: 'w', p: all.filter(e => e[0] !== i), ...(ev ? { v } : {}) });
  }
  slow() {
    if (!this.on) return; const t = now(); if (t - (this.st || t) > 4000) for (const k of this.links.values()) k.at = t; this.st = t; this.cast({ t: 'pi', a: t }); for (const [i, k] of [...this.links]) if (t - k.at > 9000) this.host ? this.gone(i) : this.lost();
    const p = this.prop; if (p?.mine) { p.T++; this.count(); } else if (p && ++p.T > 75) { this.close(); this.prop = null; } if (this.hold && ++this.hold > 60) this.release(); if (!this.box.closest('#places').hidden) { this.dist(); this.soon(); }
  }
  tell(m) { if (this.host) this.cast({ t: 'e', f: 0, m }); else this.cast({ t: 'e', m }); }

  // ---------- together: a race or a delivery
  async propose(type, r) {
    if (!this.on) return; if (!this.M.size) return this.hint('У кімнаті поки лише ви. Надішліть друзям посилання', 3500); if (this.prop) return this.hint('Зачекайте, запрошення вже надіслано', 2000); this.open(false);
    this.prop = { id: 1 + Math.floor(Math.random() * 1e9), type, n: r.n, r, mine: 1, by: this.me, T: 0, st: Object.fromEntries([...this.M.keys()].map(i => [i, '?'])), ph: 'ask' }; this.tell({ k: 'ask', id: this.prop.id, type, n: r.n }); this.wait();
  }
  wait() { const p = this.prop, l = Object.entries(p.st).filter(([, v]) => v === '?').map(([i]) => this.M.get(+i)?.nm).filter(Boolean); this.card((p.type === 'race' ? 'Гонка «' : 'Доставка «') + p.n + '»', l.length ? 'Чекаємо на відповідь: ' + l.join(', ') : 'Готуємо старт…', [['Скасувати', () => { this.tell({ k: 'off', id: p.id }); this.prop = null; this.close(); }, 'alt']]); }
  count() {
    const p = this.prop; if (!p?.mine) return; const v = Object.entries(p.st);
    if (p.ph === 'ask') { if (v.some(([, a]) => a === '?') && p.T < 30) return this.wait(); const yes = v.filter(([, a]) => a === 'y').map(([i]) => +i); if (!yes.length) { this.tell({ k: 'off', id: p.id }); this.prop = null; this.close(); this.hint('Цього разу ніхто не приєднався', 2600); return; } p.ph = 'load'; p.T = 0; p.grid = [this.me, ...yes]; p.st = Object.fromEntries(p.grid.map(i => [i, 'l'])); this.tell({ k: 'load', id: p.id, type: p.type, n: p.n, g: p.grid }); this.enter(p.id, p.type, p.r, p.grid); return; }
    if (p.ph === 'load' && (v.every(([, a]) => a !== 'l') || p.T > 50)) { if (p.st[this.me] !== 'r') { if (p.T > 50 || p.st[this.me] === 'o') { this.tell({ k: 'go', id: p.id }); this.prop = null; } return; } this.tell({ k: 'go', id: p.id }); this.prop = null; setTimeout(() => this.release(), clamp(Math.max(0, ...[...this.links.values()].map(k => k.lat)), 0, 300)); }
  }
  async enter(id, type, r, grid) {
    this.close(); this.run = { id, type, grid, recs: {} }; for (const i of grid) if (i !== this.me) { const m = this.M.get(i); if (m) this.run.recs[i] = { nm: m.nm, col: m.c, prog: 0, fin: 0, kind: '', ok: 0 }; } this.hold = 1; const co = { id, slot: Math.max(0, grid.indexOf(this.me)), col: this.col, mates: () => Object.values(this.run?.id === id ? this.run.recs : {}), served: k => this.tell({ k: 'stop', id, i: k }) };
    await (type === 'race' ? this.startRace(r, co) : this.startJob(r, co)); const a = type === 'race' ? this.race : this.job, ok = a.on && a.co === co; if (!ok) this.hold = 0; else if (this.hold) this.hint('Чекаємо, поки всі завантажаться…', 60000); this.tell({ k: ok ? 'ready' : 'out', id }); if (this.prop?.id === id && this.prop.mine) { this.prop.st[this.me] = ok ? 'r' : 'o'; this.count(); } if (ok && !this.hold) this.release();
  }
  release() { const was = this.hold; this.hold = 0; const a = this.race.on && this.race.co ? this.race : this.job.on && this.job.co ? this.job : null; if (!a?.hold) return; a.hold = false; this.hint('', 1); if (a === this.job) { this.big('Поїхали!'); this.beep(880, .4); } void was; }
  /** a friend's place in the shared run, from the state that arrives anyway */
  note(id, s) { const R = this.run, c = R?.recs[id]; if (!c || R.id !== s[17]) return; c.seen = 1; c.prog = s[18]; c.kind = KIND[s[3]]; c.ok = s[20]; if (s[19] > 0) c.fin = s[19]; }
  async hear(f, m) {
    const p = this.prop, who = this.M.get(f); if (!who || !num(m.id)) return;
    if (m.k === 'ask' && (m.type === 'race' || m.type === 'job') && typeof m.n === 'string') {
      if (p || this.hold || this.fishing() || !this.started()) return this.tell({ k: 'n', id: m.id }); const l = await (m.type === 'race' ? this.races() : this.orders()).catch(() => []), r = l.find(r => r.n === m.n); if (!r) return this.tell({ k: 'n', id: m.id }); this.prop = { id: m.id, type: m.type, r, by: f, T: 0 }; this.beep(784, .25);
      this.card(who.nm + ' кличе: ' + (m.type === 'race' ? 'гонка «' : 'доставка «') + r.n + '»', m.type === 'race' ? r.km + ' км, змагаєтеся між собою' : r.km + ' км, точки закриваєте разом', [['Їду', () => { this.tell({ k: 'y', id: m.id }); this.card('«' + r.n + '»', 'Чекаємо на решту…', []); }], ['Не зараз', () => { this.tell({ k: 'n', id: m.id }); this.prop = null; this.close(); }, 'alt']]);
    } else if (p?.mine && m.id === p.id && p.st[f] !== undefined) { if (p.ph === 'ask' && (m.k === 'y' || m.k === 'n')) p.st[f] = m.k; else if (p.ph === 'load' && (m.k === 'ready' || m.k === 'out')) p.st[f] = m.k === 'ready' ? 'r' : 'o'; this.count(); }
    else if (p && !p.mine && f === p.by && m.id === p.id) { if (m.k === 'off') { this.prop = null; this.close(); this.hint('Запрошення скасовано', 2000); } else if (m.k === 'load' && Array.isArray(m.g)) { const g = m.g.filter(i => Number.isInteger(i) && i >= 0 && i < MAX).slice(0, MAX); if (g.includes(this.me)) this.enter(p.id, p.type, p.r, g); else { this.prop = null; this.close(); } } else if (m.k === 'go') { this.prop = null; this.release(); } }
    if (m.k === 'out' && this.run?.id === m.id && this.run.recs[f]) this.run.recs[f].out = 1;
    if (m.k === 'stop' && Number.isInteger(m.i) && this.job.on && this.job.co?.id === m.id) for (let i = 0; i < 12 && this.job.on && this.job.state === 'go' && this.job.k <= m.i; i++) this.job.serve(who.nm);
  }
  card(h, t, b) { const e = this.ask, k = h + t + b.length; if (this.ck === k && !e.hidden) return; this.ck = k; const w = mk('div'); w.append(mk('b', '', h), mk('span', '', t)); e.replaceChildren(w, ...b.map(([n, f, c]) => { const x = mk('button', c || '', n); x.onclick = f; return x; })); e.hidden = false; }
  close() { this.ask.hidden = true; this.ck = ''; }

  // ---------- every frame
  step(dt, time) {
    this.t = time; if (!this.on) return; for (const m of this.M.values()) m.step(dt); const R = this.run; if (R) for (const [i, c] of Object.entries(R.recs)) if (c.seen && !c.fin && !c.out && this.M.get(+i)?.s?.[17] !== R.id) c.out = 1;
    if (R?.type === 'race' && this.race.co?.id === R.id && this.race.state === 'end' && this.race.told) { const k = Object.values(R.recs).map(c => c.fin + '/' + c.out).join(); if (k !== R.key) { const f = R.key !== undefined; R.key = k; if (f) this.race.show(); } }
  }
  late(cam, W, H) { if (!this.on) return; this.crowd.update(this.t, cam); for (const m of this.M.values()) m.label(cam, W, H); }
  /** friends on the small map: the canvas is turned so that the rider looks up */
  mini(c, sc) {
    const S = this.S, t = S.yaw + Math.PI, C = Math.cos(t), Z = Math.sin(t); for (const m of this.M.values()) { if (m.d == null) continue; const gx = m.x - S.x, gz = m.z - S.z; let px = (gx * C - gz * Z) * sc, py = (gx * Z + gz * C) * sc, r = 9; const far = hyp(px, py + 18); if (far > 116) { const d = hyp(px, py), u = px / d, v = py / d, q = -18 * v + Math.sqrt((18 * v) ** 2 + 118 * 118 - 324); px = u * q; py = v * q; r = 7; } c.setTransform(1, 0, 0, 1, 132, 150); c.fillStyle = m.c; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); c.stroke(); }
  }
  map(c, at) { c.font = '700 14px "Golos Text",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; for (const m of this.M.values()) { if (m.d == null) continue; const [x, y] = at(m.x, m.z), w = c.measureText(m.nm).width + 14; c.fillStyle = m.c; c.beginPath(); c.roundRect(x + 12, y - 13, w, 26, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillText(m.nm, x + 19, y + .5); } }

  // ---------- the panel
  panel() {
    const o = this.box, p = t => mk('p', '', t), btn = (t, f, c = 'big') => { const b = mk('button', c, t); b.onclick = f; return b; }, st = this.msg ? p(this.msg) : null; if (st) { st.className = this.bad ? 'co-m bad' : 'co-m'; st.setAttribute('role', 'status'); }
    const chip = document.getElementById('cochip'); if (chip) { chip.hidden = !this.on; chip.textContent = 'Разом: ' + this.size; }
    if (!this.on) {
      const f = document.activeElement?.id, w = mk('label', '', 'Ваше ім’я'), i = mk('input'), g = mk('div', 'co-j'), c = mk('input'); i.id = 'co-n'; i.maxLength = 14; i.value = this.nm; i.autocomplete = 'nickname'; i.placeholder = 'Як вас підписати'; i.oninput = () => { this.nm = i.value; }; w.append(i); const nm = () => this.name(i.value || 'Гість'); c.id = 'co-c'; c.maxLength = 6; c.autocomplete = 'off'; c.setAttribute('autocapitalize', 'characters'); c.placeholder = 'Код'; c.setAttribute('aria-label', 'Код кімнати'); c.value = this.want || ''; const go = () => { nm(); this.enterRoom(c.value); }; c.onkeydown = e => { if (e.key === 'Enter') go(); }; g.append(c, btn('Зайти', go, 'big alt'));
      const mkRoom = btn('Створити кімнату', () => { nm(); this.create(); }), open = this.want && this.err === 'peer-unavailable' ? btn('Відкрити кімнату ' + this.want + ' знову', () => { nm(); this.create(this.want); }, 'big alt') : null; for (const b of [mkRoom, g.lastChild, open]) if (b) b.disabled = !!this.busy;
      o.replaceChildren(...[mk('h2', '', 'Грати разом'), p(this.want ? 'Вас кличуть у кімнату. Впишіть ім’я й натисніть «Зайти».' : 'До шести гравців в одному Києві: бачите одне одного, їздите поруч, ганяєтеся й розвозите замовлення.'), w, ...(this.want ? [g, st, open, mk('h3', '', 'Або своя кімната'), mkRoom] : [mkRoom, st, mk('h3', '', 'Є код від друга?'), g])].filter(Boolean)); if (f && f.startsWith('co-')) document.getElementById(f)?.focus(); return;
    }
    const h = mk('div', 'co-k'), l = mk('div', 'co-l'); h.append(mk('span', '', 'Код кімнати'), mk('b', '', this.code)); const share = btn(this.touch && navigator.share ? 'Надіслати посилання' : 'Скопіювати посилання', async () => { try { if (this.touch && navigator.share) return void await navigator.share({ title: 'Київ на велосипеді', url: this.link }); await navigator.clipboard.writeText(this.link); share.textContent = 'Скопійовано'; setTimeout(() => share.textContent = 'Скопіювати посилання', 1600); } catch (e) { if (e?.name === 'AbortError') return; const i = mk('input'); i.id = 'co-u'; i.readOnly = true; i.value = this.link; share.replaceWith(i); i.select(); } });
    this.rows = new Map(); for (const m of [null, ...this.M.values()]) { const r = mk('div', 'co-p'), d = mk('i'), t = mk('span'), s = mk('small'); d.style.background = m ? m.c : this.col; t.append(mk('b', '', m ? m.nm : this.nm + ' (ви)'), s); r.append(d, t); if (m) { this.rows.set(m, s); r.append(btn('Поруч', () => this.to(m), '')); r.lastChild.title = 'Опинитися поруч'; } else s.textContent = this.host ? 'кімната ваша' : ''; l.append(r); }
    const two = mk('div', 'co-t'); two.append(btn('Гонка разом', () => this.tab('rc'), 'big'), btn('Доставка разом', () => this.tab('dl'), 'big')); o.replaceChildren(...[mk('h2', '', 'Ви в кімнаті'), h, share, st, l, this.M.size ? two : p('Надішліть посилання друзям. Щойно хтось зайде, побачите ім’я тут і точку на мапі.'), btn('Вийти з кімнати', () => this.leave(), 'big alt')].filter(Boolean)); this.dist();
  }
  dist() { for (const [m, s] of this.rows || []) { const t = m.mode === 3 ? 'ще на головному екрані' : (['на велосипеді', 'в авто', 'пішки'][m.mode] || '') + (m.d != null ? (m.d < 15 ? ', поруч' : ', ' + km(m.d) + ' від вас') : ''); if (s.textContent !== t) s.textContent = t; } }
  async enterRoom(c) { return await this.join(c); }
  to(m) { if (m.d == null) return this.hint('Ще завантажується', 1500); this.visit(m.x - Math.sin(m.a) * 7, m.z - Math.cos(m.a) * 7, [m.x, m.z]); }
  /** called when the ride begins */
  ride() { if (this.want && this.nm) { this.open(true); this.tab('co'); this.join(this.want).then(ok => ok && this.open(false)); } else if (this.want || this.asked) { this.open(true); this.tab('co'); } }
}
