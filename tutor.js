// First ride: short tasks, each one ends when the player has done it. Shown once; the start screen offers it again.
import * as THREE from './lib/three.module.js';
import { ground, surface, nearestRoad, collide } from './terrain.js';
const KEY = 'kyiv-tutor', wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const mark = () => { try { localStorage.setItem(KEY, '1'); } catch { } };
// text: [title, on a keyboard, on a phone]; [W] becomes a key cap
const STEPS = [
  { id: 'ride', t: ['Рушайте', '[W] або [↑]: крутити педалі. [Shift]: швидше', 'Потягніть лівий стік угору. Жовта кнопка: швидше'], go: s => s.dist > 14 },
  { id: 'turn', t: ['Повертайте', '[A] і [D] або [←] і [→]: кермо', 'Ведіть стік ліворуч і праворуч'], go: s => s.turn > .45 },
  { id: 'look', t: ['Роздивіться навколо', 'Тягніть мишею по екрану або тримайте [Q] чи [E]', 'Ведіть пальцем по правій половині екрана'], go: s => s.look > .9 },
  { id: 'board', t: ['Сідайте в авто', 'Під’їдьте впритул до помаранчевого Challenger під стрілкою і натисніть [Enter]', 'Під’їдьте впритул до помаранчевого Challenger під стрілкою і торкніться «Сісти»'], go: s => s.m === 'car' },
  { id: 'drive', t: ['Натисніть на газ', '[W]: газ, [Shift]: нітро. Розженіться до 60 км/год', 'Кнопка «Газ» або стік угору, синя кнопка: нітро. Розженіться до 60 км/год'], go: s => s.v > 16.6 },
  { id: 'drift', t: ['Дрифт', 'Тримайте [W] і [S] разом, а [A] чи [D] задають бік', 'Тримайте «Газ» і нижню кнопку «Дрифт», стіком задайте бік'], go: s => s.burn > 1.1 },
  { id: 'out', t: ['Вийдіть з авто', 'Гальмуйте клавішею [S], а коли авто стане, натисніть [Enter]', 'Зупиніться кнопкою «Гальмо» і торкніться «Вийти»'], go: s => s.m !== 'car' },
  { id: 'map', t: ['Гонки й доставки на мапі', 'Відкрийте мапу: клацніть круглу мінімапу або натисніть [G]', 'Відкрийте мапу: торкніться круглої мінімапи'], go: s => s.map },
  { id: 'end', t: ['Готово, місто ваше', 'Угорі праворуч вкладки «Гонки» і «Доставка»: оберіть і вирушайте. [G] закриває мапу', 'Угорі праворуч вкладки «Гонки» і «Доставка»: оберіть і вирушайте. Хрестик закриває мапу'], go: s => !s.map },
];

export class Tutor {
  /** el: the card; app: gets the class tut-<step>, which lights up the right button; g: { S, look, scene, touch, gar(), mapOpen(), enter(e), openMap(), focus() } */
  constructor(el, app, g) {
    Object.assign(this, { el, app, g, on: false, i: 0 }); el.innerHTML = '<div class="th"><b></b><small></small></div><p aria-live="polite"></p><div class="tb2"><button class="nx"></button><button class="sk">Пропустити навчання</button></div>';
    const q = s => el.querySelector(s); this.q = { b: q('b'), n: q('small'), p: q('p'), nx: q('.nx'), sk: q('.sk') }; this.q.nx.onclick = () => { this.skip(); g.focus(); }; this.q.sk.onclick = () => { this.stop(); g.focus(); };
  }
  start() { this.on = true; this.car = null; this.show(0); }
  stop() { if (!this.on) return; mark(); this.on = false; this.el.hidden = true; this.app.classList.remove('tut', this.cls); if (this.pin) this.pin.visible = false; }
  show(i) {
    if (i >= STEPS.length) return this.stop(); const s = STEPS[this.i = i], { b, n, p, nx, sk } = this.q, end = s.id === 'end'; this.app.classList.remove(this.cls || 'x'); this.app.classList.add('tut', this.cls = 'tut-' + s.id); this.el.hidden = false; this.el.classList.remove('ok');
    b.textContent = s.t[0]; n.textContent = end ? '' : `${i + 1} з ${STEPS.length - 1}`; p.innerHTML = s.t[this.g.touch ? 2 : 1].replace('60 км', '60&nbsp;км').replace(/\[(.+?)\](: \S+|[,.])?/g, '<span><kbd>$1</kbd>$2</span>').replace(/ (і|чи|або) <span>/g, ' $1&nbsp;<span>'); nx.textContent = end ? 'Зрозуміло' : 'Далі'; sk.hidden = end;
    this.z = { d0: this.g.S.dist, dist: 0, turn: 0, look: 0, burn: 0, yaw: this.g.S.yaw }; this.wait = 0; if (end) mark();
  }
  /** the button "Далі": does the step for the player where the next one needs it */
  skip() { const id = STEPS[this.i].id; if (id === 'end') return this.stop(); if (id === 'board' && this.place()) this.g.enter(this.car); if (id === 'map') this.g.openMap(); this.show(this.i + 1); }
  /** parks the car by the kerb, some way ahead */
  place() {
    const { S } = this.g, gar = this.g.gar(); if (!gar) return false; const c = this.car; if (c && gar.list.includes(c) && Math.hypot(c.x - S.x, c.z - S.z) < 90) return true;
    let to = null; for (let d = 24; d < 74 && !to; d += 5) for (const da of [0, .35, -.35, .8, -.8, 3.14]) {
      const x = S.x + Math.sin(S.yaw + da) * d, z = S.z + Math.cos(S.yaw + da) * d, r = nearestRoad(x, z, 14, r => r.c <= 5 && r.w > 5); if (!r) continue; const a = Math.abs(wrap(r.ang - S.yaw)) > Math.PI / 2 ? r.ang + Math.PI : r.ang, o = r.r.w / 2 - 1.5;
      const p = { x: r.px - Math.cos(a) * o, z: r.pz + Math.sin(a) * o }, x0 = p.x, z0 = p.z; collide(p, 1.6); if (Math.hypot(p.x - x0, p.z - z0) > .3 || Math.abs(surface(x0, z0, S.y) - ground(x0, z0)) > .3 || gar.find(x0, z0, 4) || Math.hypot(x0 - S.x, z0 - S.z) < 12) continue; to = { x: x0, z: z0, a }; break;
    }
    if (!to) to = { x: S.x + Math.sin(S.yaw) * 14, z: S.z + Math.cos(S.yaw) * 14, a: S.yaw };
    if (!c || !gar.list.includes(c)) { this.car = gar.make('hellcat', '#e8641b', ''); this.car.mine = this.car.moved = true; gar.list.push(this.car); } Object.assign(this.car, to, { y: ground(to.x, to.z), v: 0 }); gar.pose(this.car); return true;
  }
  step(dt, time, gl) {
    if (!this.on) return; const { S, look, g } = { ...this.g, g: this.g }, z = this.z, id = STEPS[this.i].id, t = S.m === 'car' ? g.gar().me.t : null; z.dist = S.dist - z.d0; z.turn += Math.abs(wrap(S.yaw - z.yaw)); z.yaw = S.yaw;
    const ly = look.yaw + look.pitch + gl; if (look.drag || Math.abs(gl) > .05) z.look += Math.abs(ly - (z.ly ?? ly)); z.ly = ly; if (t?.burn > .5) z.burn += dt; z.m = S.m; z.v = S.m === 'car' ? S.sp || 0 : S.v; z.map = g.mapOpen();
    if (S.m === 'car' ? this.i < 4 : (id === 'drive' || id === 'drift')) return this.show(S.m === 'car' ? 4 : 7);      // the player went ahead: follow
    if (z.map && this.i < 7) { this.el.hidden = true; return; } if (this.i < 7) this.el.hidden = false;
    if (id === 'board') { this.place(); if (!this.pin) { const m = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.15, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd23e', fog: false })); g.scene.add(this.pin = m); } if (this.car) { this.pin.visible = true; this.pin.position.set(this.car.x, this.car.y + 2.7 + Math.sin(time * 3.4) * .18, this.car.z); this.pin.rotation.y = time * 1.3; const m = Math.round(Math.hypot(this.car.x - S.x, this.car.z - S.z)); if (m !== this.m) { this.m = m; this.q.n.textContent = `${this.i + 1} з ${STEPS.length - 1} · до авто ${m} м`; } } } else if (this.pin) this.pin.visible = false;
    if (this.wait) { this.wait -= dt; if (this.wait <= 0) this.show(this.i + 1); } else if (STEPS[this.i].go(z)) { if (id === 'board' || id === 'map' || id === 'end' || id === 'out') this.show(this.i + 1); else { this.wait = .8; this.el.classList.add('ok'); } }
  }
}
