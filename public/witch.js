// Ember's body: your model from ember/, with moves written for its joints. Same layout as hero.js.
import * as T from 'three';
import { Model } from './ember/solara.js';
import { flair, still } from './flair.js';
const { sin, cos, max, min, abs, PI, exp } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ez = t => t * t * (3 - 2 * t);
const J = ['hips', 'torso', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
const STANCE = { torso: [-2, 0, 0], head: [-2, 0, 0], armL: [-40, 0, 14], foreL: [-62, 0, 0], handL: [-24, 0, 0], armR: [6, 0, -20], foreR: [-30, 0, 0], handR: [-10, 0, 0], legL: [-6, 0, 3], shinL: [8, 0, 0], legR: [3, 0, -4], shinR: [6, 0, 0] };
const RITE = { hips: [-6, 0, 0], torso: [-10, 0, 0], head: [-9, 0, 0], armL: [-52, 0, 56], foreL: [-34, 0, 0], handL: [-30, 0, 0], armR: [-52, 0, -56], foreR: [-34, 0, 0], handR: [-30, 0, 0], legL: [-14, 0, 2], shinL: [36, 0, 0], legR: [6, 0, -2], shinR: [30, 0, 0] };
const DRAW = { torso: [-6, 0, 0], armL: [-34, 0, 20], foreL: [-104, 0, 0], armR: [-34, 0, -20], foreR: [-104, 0, 0] }, THRUST = { hips: [8, 0, 0], torso: [14, 0, 0], head: [-10, 0, 0], armL: [-80, 0, 8], foreL: [-6, 0, 0], handL: [-34, 0, 0], armR: [-80, 0, -8], foreR: [-6, 0, 0], handR: [-34, 0, 0], legL: [-24, 0, 4], shinL: [22, 0, 0], legR: [14, 0, -4], shinR: [10, 0, 0] };
const POINT = { torso: [2, 14, 0], armR: [-78, 0, -6], foreR: [-8, 0, 0], handR: [-6, 0, 0], armL: [8, 0, 30], foreL: [-40, 0, 0] }, YANK = { hips: [-6, 0, 0], torso: [-8, -22, 0], armR: [22, 0, -34], foreR: [-106, 0, 0], armL: [-30, 0, 30], foreL: [-70, 0, 0], legL: [-20, 0, 4], shinL: [18, 0, 0] };
const LOWCALL = { hips: [16, 0, 0], torso: [20, 0, 0], head: [8, 0, 0], armL: [-20, 0, 40], foreL: [-20, 0, 0], armR: [-20, 0, -40], foreR: [-20, 0, 0], legL: [-40, 0, 6], shinL: [60, 0, 0], legR: [4, 0, -6], shinR: [46, 0, 0] }, CALL = { hips: [-8, 0, 0], torso: [-12, 0, 0], head: [-10, 0, 0], armL: [-78, 0, 44], foreL: [-22, 0, 0], handL: [-30, 0, 0], armR: [-78, 0, -44], foreR: [-22, 0, 0], handR: [-30, 0, 0] };
export class Hero {
  constructor() {
    const him = this.him = new Model(); this.g = him.g; this.g.rotation.order = 'YXZ'; this.cur = Object.fromEntries(J.map(k => [k, [0, 0, 0]])); this.p = 0; this.run = 0; this.act = null; this.lift = 0; this.fall = 0; this.time = 0; this.glow = 1; this.fl = still();
    this.u = { uHurt: { value: 0 }, uRite: { value: 0 } }; const s = him.surfaces.material; Object.assign(s.uniforms, this.u);
    s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uHurt,uRite;void main(){').replace('gl_FragColor=vec4(c,1.);', 'c=mix(c,vec3(1.,.30,.08),uRite*.75*smoothstep(.35,.95,1.-max(dot(n,v),0.)));c=mix(c,vec3(.9,.1,.08),uHurt*.5);gl_FragColor=vec4(c,1.);');
    this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') { o.castShadow = true; o.receiveShadow = false; } });
  }
  play(name, time, o = {}) { this.act = { name, t: 0, time, ...o }; }
  set ink(v) { this.g.traverse(o => { if (o.name === 'ink') o.visible = v; }); }
  set shadow(v) { this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') o.castShadow = v; }); }
  // where a spell leaves her hand
  hand(side = 1) { return this.him.j[side > 0 ? 'handL' : 'handR'].getWorldPosition(new T.Vector3()); }
  update(dt, { x, y, z, yaw, speed, rite = 0, hurt, dead, cloth = true }) {
    const cur = this.cur, P = {}, set = (o, w = 1) => { for (const k in o) { const a = P[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (o[k][i] - a[i]) * w; } }; this.time += dt; const b = sin(this.time * 1.7), r = this.run += ((speed > .5 ? 1 : 0) - this.run) * (1 - exp(-12 * dt)); this.p += dt * 2 * PI * (.3 + speed * .085); const s = sin(this.p), c = cos(this.p);
    set(STANCE); P.armL[0] += b * 3; P.foreL[0] -= b * 5; P.torso[0] += b; P.armR[2] -= b * 2; let up = .1 + .08 * b, rate = 16, heat = 1 + .12 * b; const fl = this.fl = still();
    // she sweeps along, arms trailing, the dress doing most of the work
    if (r > .01) set({ hips: [9, -5 * s, 0], torso: [8, 7 * s, 0], head: [-9, -2 * s, 0], legL: [-8 - 24 * s, 0, 2], shinL: [12 + 36 * max(0, c), 0, 0], legR: [-8 + 24 * s, 0, -2], shinR: [12 + 36 * max(0, -c), 0, 0], armL: [16 + 8 * s, 0, 26], foreL: [-30, 0, 0], handL: [10, 0, 0], armR: [16 - 8 * s, 0, -26], foreR: [-30, 0, 0], handR: [10, 0, 0] }, r); up += r * (.5 + .22 * sin(this.p)); if (r > .01) P.hips[2] = 5 * s * r;
    // left alone, she lifts off the ground and turns a flame over in her hand
    this.still = this.act || speed > .5 || rite > 0 || dead ? 0 : (this.still || 0) + dt; { const w = clamp((this.still - 3) / 1.2); if (w > 0) { set({ armL: [-62 + 5 * b, 0, 20], foreL: [-66, 0, 0], handL: [-34 + 10 * b, 0, 0], armR: [-20, 0, -44], foreR: [-46, 0, 0], handR: [-26, 0, 0], head: [4, 14, 0], legL: [-12, 0, 2], shinL: [30, 0, 0], legR: [2, 0, -2], shinR: [24, 0, 0] }, w); up += w * (.75 + .25 * b); heat += .5 * w; } }
    if (rite > 0) { set(RITE); up = 2.3 + .3 * sin(this.time * 5); P.hips[1] = 24 * sin(this.time * 2.6); P.armL[0] += 16 * sin(this.time * 5); P.armR[0] -= 16 * sin(this.time * 5); rate = 9; heat = 1.8 + .5 * sin(this.time * 14); }
    const a = this.act; if (a) { a.t += dt / a.time; const t = a.t, q = ez(clamp((t - .32) / .2)), w = clamp(min(t * 6, (1 - t) * 3.5)); if (t >= 1) this.act = null; else {
      if (a.name === 'bolt') { const k = a.side, me = k > 0 ? 'L' : 'R', o = k > 0 ? 'R' : 'L'; rate = 30; heat = 1.6; set({ hips: [2 + 5 * q, k * (-8 + 14 * q), 0], torso: [-4 + 12 * q, k * (22 - 40 * q), 0], head: [-4, k * (-16 + 28 * q), 0], ['arm' + me]: [-10 - 68 * q, 0, k * (44 - 40 * q)], ['fore' + me]: [-96 + 88 * q, 0, 0], ['hand' + me]: [-30 + 24 * q, 0, 0], ['arm' + o]: [14, 0, -k * 28] }, w);
        // and a backhand sweep, an upward cast, and a twirl
        if (a.style === 1) set({ torso: [6, -k * (30 - 58 * q), 0], ['arm' + me]: [-66, -k * (34 - 44 * q), k * (-6 + 46 * q)], ['fore' + me]: [-92 + 80 * q, 0, 0] }, w); if (a.style === 2) { set({ torso: [10 - 22 * q, k * 8, 0], head: [-10, 0, 0], ['arm' + me]: [20 - 112 * q, 0, k * 10], ['fore' + me]: [-50 + 40 * q, 0, 0], ['hand' + me]: [30 - 60 * q, 0, 0] }, w); up += .8 * q * (1 - t); } if (a.style === 3) { fl.spin = k * 2 * PI * ez(clamp(t / .6)); up += 1.6 * sin(PI * clamp(t / .75)); set({ ['arm' + o]: [-30, 0, -k * 56] }, w); heat = 2.4; } fl.back = -.4 * sin(PI * clamp((t - .3) * 1.8)); }
      if (a.name === 'pulse') { rate = 30; heat = 2.3; set(DRAW, w); set(THRUST, w * q); fl.spin = 2 * PI * ez(clamp(t / .4)); up += 1.5 * sin(PI * clamp(t / .55)); fl.back = 1.1 * ez(clamp((t - .36) * 4)) * (1 - t) * 1.6; }
      if (a.name === 'bond') { rate = 28; heat = 1.9; set(POINT, w); P.armR = [-78 + 26 * cos(t * 26) * (1 - q), 26 * sin(t * 26) * (1 - q), -6]; up += .7 * sin(PI * t); }
      if (a.name === 'yank') { rate = 34; heat = 2; set(t < .22 ? POINT : YANK, w); fl.spin = -2 * PI * ez(clamp((t - .2) / .6)); fl.back = 1.2 * sin(PI * clamp((t - .15) * 1.2)); up += 1.2 * sin(PI * clamp(t)); }
      if (a.name === 'summon') { rate = 14; heat = 2.4; set(t < .35 ? LOWCALL : CALL, clamp((1 - t) * 4)); up = t < .35 ? 0 : 3.6 * sin(PI * clamp((t - .35) / .65)); fl.spin = 4 * PI * ez(clamp((t - .3) / .6)); }
      if (a.name === 'flinch') { rate = 34; heat = .15; set(LOWCALL, w); fl.back = 2 * sin(PI * clamp(t * 1.1)); }
    } }
    const k = 1 - exp(-rate * dt); for (const j of J) { const w = P[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) cur[j][i] += (w[i] - cur[j][i]) * k; } for (const j of J) this.him.turn(j, ...cur[j]);
    const h = cur.hips[0], leg = q => { const u = (h + cur['leg' + q][0]) * D, v = u + cur['shin' + q][0] * D; return 1.5 * cos(u) + 2.07 * cos(v); }, low = max(leg('L'), leg('R')); for (const q of ['L', 'R']) this.him.turn('foot' + q, clamp(-(h + cur['leg' + q][0] + cur['shin' + q][0]) + (rite > 0 ? 24 : 0), -25, 25));
    this.lift += (up - this.lift) * (1 - exp(-9 * dt)); const hips = this.him.j.hips; hips.position.copy(hips.rest); hips.position.y -= 3.57 - low; this.fall += ((dead ? 1 : 0) - this.fall) * (1 - exp(-7 * dt)); this.g.position.set(x, y + this.lift + this.fall * .7, z); this.g.rotation.set(-PI / 2 * .96 * this.fall, yaw, 0); flair(this.g, fl, yaw);
    this.glow += ((dead ? 0 : heat) - this.glow) * (1 - exp(-10 * dt)); this.him.heat = this.glow; this.u.uHurt.value = hurt; this.u.uRite.value += ((rite > 0 ? 1 : 0) - this.u.uRite.value) * (1 - exp(-6 * dt)); this.him.settle(); if (cloth) { this.him.cloths.dress.floor = y; this.him.live(dt); }
  }
}
