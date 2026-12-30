// Ivory's body: your model from ivory/, with moves written for its joints. Same layout as hero.js.
import * as T from 'three';
import { Model } from './ivory/kaia.js';
import { flair, still } from './flair.js';
const { sin, cos, max, min, abs, PI, exp } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ez = t => t * t * (3 - 2 * t);
const J = ['hips', 'torso', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
const STANCE = { hips: [4, -14, 0], torso: [8, 6, 0], head: [-8, 8, 0], armL: [-34, 0, 16], foreL: [-62, 0, 0], armR: [10, 0, -26], foreR: [-46, 0, 0], legL: [-30, 6, 8], shinL: [34, 0, 0], legR: [8, -12, -12], shinR: [26, 0, 0] };
const GUARD = { hips: [8, 0, 0], torso: [10, 0, 0], head: [-8, 0, 0], armL: [-62, 0, -4], foreL: [-88, 0, 0], armR: [-62, 0, 4], foreR: [-88, 0, 0], legL: [-42, 10, 16], shinL: [50, 0, 0], legR: [-8, -10, -16], shinR: [44, 0, 0] };
const YANK = { hips: [-8, 0, 0], torso: [-10, 20, 0], head: [2, -10, 0], armR: [30, 0, -30], foreR: [-108, 0, 0], armL: [-40, 0, 26], foreL: [-40, 0, 0], legL: [-40, 0, 10], shinL: [30, 0, 0], legR: [14, 0, -10], shinR: [40, 0, 0] };
const ROAR = { hips: [-6, 0, 0], torso: [-12, 0, 0], head: [-12, 0, 0], armL: [16, 0, 56], foreL: [-28, 0, 0], armR: [16, 0, -56], foreR: [-28, 0, 0], legL: [-26, 0, 16], shinL: [30, 0, 0], legR: [-4, 0, -16], shinR: [26, 0, 0] };
export class Hero {
  constructor() {
    const him = this.him = new Model(); this.g = him.g; this.g.rotation.order = 'YXZ'; this.cur = Object.fromEntries(J.map(k => [k, [0, 0, 0]])); this.p = 0; this.run = 0; this.act = null; this.lift = 0; this.fall = 0; this.time = 0; this.glow = 1; this.fl = still(); this.empty = { L: 0, R: 0 }; this.spin = { L: 0, R: 0 };
    this.u = { uHurt: { value: 0 }, uStorm: { value: 0 }, uFlow: { value: 0 } }; const s = him.surfaces.material; Object.assign(s.uniforms, this.u);
    s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uHurt,uStorm,uFlow;void main(){').replace('gl_FragColor=vec4(c,1.);', 'c=mix(c,vec3(.25,1.,.62),uStorm*(.55+.25*sin(vO.y*5.-uFlow*12.))*smoothstep(.4,.95,1.-max(dot(n,v),0.)));c=mix(c,vec3(.9,.1,.08),uHurt*.5);gl_FragColor=vec4(c,1.);');
    this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') { o.castShadow = true; o.receiveShadow = false; } });
  }
  play(name, time, o = {}) { this.act = { name, t: 0, time, ...o }; }
  // a real kunai out of her hand. Another is there a moment later
  knife(side, back = .16) { const k = side > 0 ? 'L' : 'R', g = this.him.thrown(k); this.him.hold(k, false); this.empty[k] = back; return g; }
  set ink(v) { this.g.traverse(o => { if (o.name === 'ink') o.visible = v; }); }
  set shadow(v) { this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') o.castShadow = v; }); }
  update(dt, { x, y, z, yaw, speed, guard = 0, storm = 0, loaded = 0, hurt, dead, cloth = true }) {
    const cur = this.cur, P = {}, set = (o, w = 1) => { for (const k in o) { const a = P[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (o[k][i] - a[i]) * w; } }; this.time += dt; const b = sin(this.time * 2), r = this.run += ((speed > .5 ? 1 : 0) - this.run) * (1 - exp(-15 * dt)); this.p += dt * 2 * PI * (.35 + speed * .1); const s = sin(this.p), c = cos(this.p);
    set(STANCE); P.torso[0] += b * 1.5; P.armL[0] += b * 2; P.foreL[0] -= b * 3; let up = 0, rate = 22, heat = 1 + .1 * b; const fl = this.fl = still();
    if (r > .01) { set({ hips: [15, -7 * s, 2 * c], torso: [20, 11 * s, 0], head: [-16, -5 * s, 0], legL: [-20 - 42 * s, 0, 2], shinL: [20 + 64 * max(0, c), 0, 0], legR: [-20 + 42 * s, 0, -2], shinR: [20 + 64 * max(0, -c), 0, 0], armL: [30 + 8 * s, 0, 18], foreL: [-16, 0, 0], armR: [30 - 8 * s, 0, -18], foreR: [-16, 0, 0] }, r); up = r * .25 * abs(c); }
    // idle hands spin a kunai. In her stance both of them whirl
    for (const [k, q] of [['L', 1], ['R', -1]]) { const n = this.time % 7; if (guard > 0) this.spin[k] += dt * 1900 * q; else if (k === 'R' && r < .2 && !this.act && n > 4.6 && n < 6.4) { this.spin[k] += dt * 1300; set({ armR: [-58, 0, -12], foreR: [-70, 0, 0], head: [2, -14, 0], torso: [2, -8, 0] }, clamp(min((n - 4.6) * 5, (6.4 - n) * 5))); } else this.spin[k] = Math.round(this.spin[k] / 360) * 360 + (this.spin[k] - Math.round(this.spin[k] / 360) * 360) * exp(-14 * dt); this.him.turn('kunai' + k, ((this.spin[k] % 360) + 540) % 360 - 180); if (this.empty[k] > 0 && (this.empty[k] -= dt) <= 0) this.him.hold(k); }
    if (guard > 0) { set(GUARD); const w = this.time * 5.5; P.torso[1] = 28 * sin(w); P.armL[2] += 34 * max(0, sin(w)); P.armR[2] -= 34 * max(0, -sin(w)); P.armL[0] -= 20 * sin(w); P.armR[0] += 20 * sin(w); P.hips[2] = 7 * sin(w); rate = 26; heat = 1.7; }
    const a = this.act; if (a) { a.t += dt / a.time; const t = a.t, w = clamp(min(t * 8, (1 - t) * 3.5)); if (t >= 1) this.act = null; else {
      if (a.name === 'throw') { const k = a.side, me = k > 0 ? 'L' : 'R', o = k > 0 ? 'R' : 'L', q = ez(clamp((t - a.at + .1) / .13)); rate = max(34, 12 / a.time); set({ torso: [4 + 10 * q, k * (26 - 50 * q), 0], head: [-6, k * (-18 + 36 * q), 0], ['arm' + me]: [-46 - 40 * q, 0, k * (44 - 42 * q)], ['fore' + me]: [-108 + 102 * q, 0, 0], ['hand' + me]: [-24 + 24 * q, 0, 0], ['arm' + o]: [16, 0, -k * 34], ['fore' + o]: [-60, 0, 0] }, w); const wound = ez(clamp(t / max(.1, a.at)));
        // three more ways to throw: a backhand from across her body, an underhand flick, and a full turn for the fifth
        if (a.style === 1) set({ torso: [8, -k * (34 - 62 * q), 0], ['arm' + me]: [-62 - 20 * q, -k * (34 - 40 * q), k * (-6 + 34 * q)], ['fore' + me]: [-112 + 104 * q, 0, 0], ['hand' + me]: [20 - 40 * q, 0, 0] }, w); if (a.style === 2) { set({ torso: [20 - 24 * q, k * (18 - 30 * q), 0], ['arm' + me]: [38 - 124 * q, 0, k * 10], ['fore' + me]: [-34 + 28 * q, 0, 0], legL: [-46, 0, 8], shinL: [54, 0, 0], legR: [4, 0, -10], shinR: [44, 0, 0] }, w * (1 - r)); up = .5 * q * (1 - t); } if (a.style === 3) { fl.spin = k * 2 * PI * (ez(clamp(t / .62)) - 0); up = 1.7 * sin(PI * clamp(t / .7)); set({ legL: [-40, 0, 6], shinL: [70, 0, 0], legR: [-20, 0, -6], shinR: [76, 0, 0] }, w); heat = 2.2; } fl.back = -.45 * sin(PI * clamp((t - a.at) * 2.4)) * (wound > .5 ? 1 : 0); if (r < .5) set({ hips: [5 + 5 * q, k * (12 - 22 * q), 0] }, w); }
      if (a.name === 'fling') { fl.flip = 2 * PI * ez(clamp(t / .78)); up = 3.4 * sin(PI * clamp(t / .82)); const q = ez(clamp((t - .28) / .14)); rate = 36; heat = 2; set({ hips: [4 + 14 * q, -20 + 34 * q, 0], torso: [-10 + 30 * q, -30 + 56 * q, 0], head: [-8, 18 - 30 * q, 0], armR: [-60 - 26 * q, 0, -58 + 56 * q], foreR: [-112 + 108 * q, 0, 0], armL: [-70 + 90 * q, 0, 30], foreL: [-20 - 40 * q, 0, 0], legL: [-70, 0, 6], shinL: [94, 0, 0], legR: [-58, 0, -6], shinR: [98, 0, 0] }, w); }
      if (a.name === 'yank') { rate = 38; heat = 2; set(YANK, w); fl.spin = -2 * PI * ez(clamp((t - .1) / .6)); fl.back = 1.3 * sin(PI * clamp(t * 1.1)); up = 1.1 * sin(PI * clamp(t / .7)); }
      if (a.name === 'load') { fl.spin = 2 * PI * ez(t); up = .9 * sin(PI * t); rate = 28; heat = 2; set({ armL: [-58, 0, -4], foreL: [-84, 0, 0], armR: [-58, 0, 4], foreR: [-84, 0, 0], torso: [2, 0, 0] }, w * (1 - r)); }
      if (a.name === 'roar') { rate = 24; heat = 2.4; set(t < .55 ? { hips: [0, 0, 0], torso: [6, 0, 0], armL: [-40, 0, -5], foreL: [-108, 0, 0], armR: [-40, 0, 5], foreR: [-108, 0, 0], legL: [-60, 0, 2], shinL: [92, 0, 0], legR: [-40, 0, -2], shinR: [90, 0, 0] } : ROAR, w); up = 4.6 * sin(PI * clamp(t / .82)); fl.spin = 6 * PI * ez(clamp(t / .72)); }
      if (a.name === 'parry') { fl.spin = a.side * 2 * PI * ez(t); fl.back = .8 * sin(PI * t); rate = 44; heat = 2.4; const k = a.side; set({ torso: [6, k * 28, 0], ['arm' + (k > 0 ? 'R' : 'L')]: [-80, 0, 0], ['fore' + (k > 0 ? 'R' : 'L')]: [-12, 0, 0] }, w); }
    } }
    if (storm > 0 || loaded) heat = max(heat, storm > 0 ? 1.9 + .3 * sin(this.time * 16) : 1.6);
    const k = 1 - exp(-rate * dt); for (const j of J) { const w = P[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) cur[j][i] += (w[i] - cur[j][i]) * k; } for (const j of J) this.him.turn(j, ...cur[j]);
    const h = cur.hips[0], leg = q => { const u = (h + cur['leg' + q][0]) * D, v = u + cur['shin' + q][0] * D; return 1.7 * cos(u) + 1.72 * cos(v); }, low = max(leg('L'), leg('R')); for (const q of ['L', 'R']) this.him.turn('foot' + q, clamp(-(h + cur['leg' + q][0] + cur['shin' + q][0]), -25, 25));
    this.lift += (up - this.lift) * (1 - exp(-26 * dt)); const hips = this.him.j.hips; hips.position.copy(hips.rest); hips.position.y -= 3.42 - low; this.fall += ((dead ? 1 : 0) - this.fall) * (1 - exp(-7 * dt)); this.g.position.set(x, y + this.lift + this.fall * .7, z); this.g.rotation.set(-PI / 2 * .96 * this.fall, yaw, 0); flair(this.g, fl, yaw);
    this.glow += ((dead ? 0 : heat) - this.glow) * (1 - exp(-12 * dt)); this.him.heat = this.glow; this.u.uHurt.value = hurt; this.u.uFlow.value += dt; this.u.uStorm.value += ((storm > 0 ? 1 : 0) - this.u.uStorm.value) * (1 - exp(-8 * dt)); this.him.settle(); if (cloth) { for (const n in this.him.cloths) this.him.cloths[n].floor = y; this.him.live(dt); }
  }
}
