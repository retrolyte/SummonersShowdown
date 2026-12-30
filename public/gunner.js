// Crypt's body: your model from crypt/, with moves written for its joints and his own guns. Same layout as hero.js.
import * as T from 'three';
import { Model } from './crypt/crypt.js';
import { flair, still } from './flair.js';
const { sin, cos, max, min, abs, PI, exp } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ez = t => t * t * (3 - 2 * t);
const J = ['hips', 'torso', 'head', 'jaw', 'hat', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
const STANCE = { hips: [2, -8, 0], torso: [6, 4, 0], head: [-4, 5, 0], hat: [2, 0, 0], armR: [-20, 0, -16], foreR: [-32, 0, 0], armL: [4, 0, 16], foreL: [-34, 0, 0], legL: [-14, 6, 8], shinL: [14, 0, 0], legR: [4, -8, -9], shinR: [12, 0, 0] };
const LEVEL = { hips: [5, 0, 0], torso: [6, 8, 0], head: [-4, -6, 0], armR: [-66, 0, -5], foreR: [-5, 0, 0], armL: [-56, -20, -3], foreL: [-34, 28, 0], legL: [-26, 4, 8], shinL: [26, 0, 0], legR: [12, -8, -10], shinR: [16, 0, 0] };
const SCOPE = { hips: [2, -6, 0], torso: [6, 6, 0], head: [2, -4, 4], hat: [-8, 0, 0], armR: [-57, 0, -4], foreR: [-14, 0, 0], armL: [-66, -20, -4], foreL: [-28, 30, 0], legL: [-64, 4, 8], shinL: [84, 0, 0], legR: [2, -6, -6], shinR: [92, 0, 0] };
const CALLUP = { hips: [-4, 0, 0], torso: [-9, -10, 0], head: [-10, 0, 0], armL: [-88, 0, 36], foreL: [-34, 0, 0], handL: [-34, 0, 0], armR: [-6, 0, -26], foreR: [-30, 0, 0] };
const PUSH = { hips: [14, 0, 0], torso: [18, 12, 0], head: [-10, 0, 0], armL: [-60, 0, 20], foreL: [-12, 0, 0], handL: [24, 0, 0], armR: [16, 0, -30], foreR: [-40, 0, 0], legL: [-46, 0, 10], shinL: [52, 0, 0], legR: [6, 0, -8], shinR: [40, 0, 0] };
const BREECH = { torso: [12, 6, 0], head: [12, -6, 0], armR: [-44, 0, 2], foreR: [-46, 0, 0], armL: [-48, -20, -3], foreL: [-66, 26, 0] };
export class Hero {
  constructor() {
    const him = this.him = new Model(); this.g = him.g; this.g.rotation.order = 'YXZ'; this.cur = Object.fromEntries(J.map(k => [k, [0, 0, 0]])); this.p = 0; this.run = 0; this.act = null; this.lift = 0; this.fall = 0; this.time = 0; this.glow = 1; this.kick = 0; this.gun = 'cannon'; this.bored = 0; this.fl = still();
    this.u = { uHurt: { value: 0 }, uGone: { value: 0 } }; const s = him.surfaces.material; Object.assign(s.uniforms, this.u); const dots = 'if(uGone>.02&&fract(sin(dot(floor(gl_FragCoord.xy/2.),vec2(12.9898,78.233)))*43758.5)<uGone)discard;';
    s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uHurt,uGone;void main(){' + dots).replace('gl_FragColor=vec4(c,1.);', 'c=mix(c,vec3(.35,1.,.95),uGone*.9);c=mix(c,vec3(.9,.1,.08),uHurt*.5);gl_FragColor=vec4(c,1.);');
    const i = him.surfaces.ink; i.uniforms.uGone = this.u.uGone; i.fragmentShader = i.fragmentShader.replace('void main(){', 'uniform float uGone;void main(){' + dots);
    this.g.traverse(o => { if (o.isMesh && o.name !== 'ink' && !/flash|flame/.test(o.parent?.name || '')) { o.castShadow = true; o.receiveShadow = false; } });
  }
  play(name, time, o = {}) { this.act = { name, t: 0, time, ...o }; this.bored = 0; }
  // which gun is in his hands
  take(gun) { if (gun === this.gun) return; this.gun = gun; if (gun === 'rifle') { this.him.carry('cannon', 'none'); this.him.carry('rifle', 'R'); } else { this.him.carry('rifle', 'back'); this.him.carry('cannon', 'R'); } }
  shoot() { this.kick = 1; return this.him.fire(this.gun).at; }
  set ink(v) { this.g.traverse(o => { if (o.name === 'ink') o.visible = v; }); }
  set shadow(v) { this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') o.castShadow = v; }); }
  update(dt, { x, y, z, yaw, speed, scope = 0, gone = 0, hurt, dead, cloth = true }) {
    this.u.uGone.value = gone; this.g.visible = gone < .98; const cur = this.cur, P = {}, set = (o, w = 1) => { for (const k in o) { const a = P[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (o[k][i] - a[i]) * w; } }; this.time += dt; const b = sin(this.time * 1.6), r = this.run += ((speed > .5 ? 1 : 0) - this.run) * (1 - exp(-12 * dt)); this.p += dt * 2 * PI * (.32 + speed * .088); const s = sin(this.p), c = cos(this.p); this.kick *= exp(-9 * dt);
    set(STANCE); P.torso[0] += b * 1.4; P.armL[2] += b * 2; P.foreR[0] += b * 2; let up = 0, rate = 18, heat = 1 + .1 * b, twirl = 0; const fl = this.fl = still();
    // a long, loose-boned stride with the gun carried low
    if (r > .01) { set({ hips: [9, -8 * s, 4 * c], torso: [12, 9 * s, -3 * c], head: [-10, -4 * s, 3 * c], hat: [-4 + 3 * c, 0, 0], legL: [-14 - 34 * s, 0, 2], shinL: [14 + 52 * max(0, c), 0, 0], legR: [-14 + 34 * s, 0, -2], shinR: [14 + 52 * max(0, -c), 0, 0], armL: [4 + 26 * s, 0, 14], foreL: [-34, 0, 0], armR: [-18 - 12 * s, 0, -14], foreR: [-40, 0, 0] }, r); up = r * .2 * abs(c); }
    this.bored = this.act || speed > .5 || scope || dead || gone ? 0 : this.bored + dt; if (this.bored > 7) this.play('laugh', 1.6);
    if (scope > 0) { set(SCOPE); rate = 16; heat = 1.7; }
    const a = this.act; if (a) { a.t += dt / a.time; const t = a.t, w = clamp(min(t * 7, (1 - t) * 3.5)); if (t >= 1) this.act = null; else {
      if (a.name === 'level') { rate = 34; heat = 1.5; const e = clamp(min(t * 9, (1 - t) * 3.5)); set(LEVEL, e);
        // from the hip, then one-handed out of a full turn
        if (a.style === 1) set({ hips: [8, 34, 0], torso: [4, 20, -4], head: [-4, -46, 0], armR: [-44, -30, -8], foreR: [-24, 0, 0], armL: [16, 0, 48], foreL: [-44, 0, 0], legL: [-40, 0, 12], shinL: [46, 0, 0], legR: [16, 0, -14], shinR: [26, 0, 0] }, e); if (a.style === 2) { fl.spin = 2 * PI * ez(clamp(t / .36)); up = .8 * sin(PI * clamp(t / .4)); set({ armL: [14, 0, 56], foreL: [-30, 0, 0], armR: [-62, 0, -4], foreR: [-6, 0, 0] }, e); } }
      if (a.name === 'swap') { rate = 24; set(BREECH, w * (r > .5 ? .8 : 1)); P.handL = [20 * sin(t * 22) * w, 0, 0]; twirl = -720 * ez(clamp(t / .7)); up = .4 * sin(PI * t); }
      if (a.name === 'call') { rate = 22; heat = 2; set(CALLUP, w); set({ armL: [-88 + 10 * sin(t * 30), 0, 40 + 10 * sin(t * 23)], armR: [-70 + 10 * sin(t * 27), 0, -46], foreR: [-50, 0, 0], hips: [-6, 0, 0] }, w); up = t < .3 ? 1.3 * sin(PI * t / .3) : 0; P.jaw = [14 + 10 * sin(t * 40), 0, 0]; }
      if (a.name === 'grasp') { rate = 28; heat = 2; const q = ez(clamp((t - .42) / .2)); set(PUSH, w); set({ armL: [-86, 0, 24], foreL: [-50, 0, 0], handL: [-36, 0, 0], hips: [2, 0, 0], torso: [-2, -6, 0] }, w * q); up = 1.5 * sin(PI * clamp(t / .3)); set({ legL: [-60, 0, 14], shinL: [84, 0, 0], legR: [6, 0, -12], shinR: [94, 0, 0] }, w * (t < .4 ? clamp(t * 6) : 1 - q)); }
      if (a.name === 'laugh') { heat = 1.6; const h = .5 + .5 * sin(this.time * 17); set({ torso: [-6 - 3 * h, 0, 0], head: [-10 + 4 * h, 0, 0] }, w); P.jaw = [(8 + 16 * h) * w, 0, 0]; }
      if (a.name === 'tip') { rate = 18; heat = 1.6; const q = ez(clamp(min(t * 5, (1 - t) * 4))); set({ torso: [10, -8, 0], head: [12, 8, 0], hat: [14, 0, 0], armL: [-92, 14, -4], foreL: [-112, 0, 0], handL: [-20, 0, 0], armR: [6, 0, -28], foreR: [-20, 0, 0] }, q); P.jaw = [10 * q, 0, 0]; }
      if (a.name === 'blown') { rate = 40; heat = 2.4; set({ hips: [-12, 0, 0], torso: [-14, 0, 0], head: [-6, 0, 0], armR: [-88, 0, -14], foreR: [-30, 0, 0], armL: [-20, 0, 58], foreL: [-30, 0, 0], legL: [-50, 0, 10], shinL: [30, 0, 0], legR: [20, 0, -10], shinR: [50, 0, 0] }, w); fl.back = 3.4 * ez(clamp(t * 4)) * (1 - ez(clamp((t - .55) * 2.4))); up = 1.4 * sin(PI * clamp(t * 2.4)); }
      if (a.name === 'rise') { fl.spin = 4 * PI * ez(clamp(t / .7)); up = 2.4 * sin(PI * clamp(t / .8)); heat = 2; rate = 20; set({ torso: [-10, 0, 0], head: [-12, 0, 0], armL: [-20, 0, 54], foreL: [-30, 0, 0], armR: [-20, 0, -54], foreR: [-30, 0, 0] }, w); P.jaw = [24 * w, 0, 0]; }
    } }
    fl.back += 1.1 * this.kick; const K = this.kick, q0 = P.armR; q0[0] -= 16 * K; P.torso[0] -= 9 * K; P.foreR[0] -= 14 * K; P.head[0] -= 4 * K;
    const k = 1 - exp(-rate * dt); for (const j of J) { const w = P[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) cur[j][i] += (w[i] - cur[j][i]) * k; } for (const j of J) this.him.turn(j, ...cur[j]); if (twirl) this.him.turn('handR', cur.handR[0] + twirl, 0, 0);
    const h = cur.hips[0], leg = q => { const u = (h + cur['leg' + q][0]) * D, v = u + cur['shin' + q][0] * D; return 1.65 * cos(u) + 1.7 * cos(v); }, low = max(leg('L'), leg('R')); for (const q of ['L', 'R']) this.him.turn('foot' + q, clamp(-(h + cur['leg' + q][0] + cur['shin' + q][0]), -25, 25));
    this.lift += (up - this.lift) * (1 - exp(-24 * dt)); const hips = this.him.j.hips; hips.position.copy(hips.rest); hips.position.y -= 3.35 - low; this.fall += ((dead ? 1 : 0) - this.fall) * (1 - exp(-7 * dt)); this.g.position.set(x, y + this.lift + this.fall * .7, z); this.g.rotation.set(-PI / 2 * .96 * this.fall, yaw, 0); flair(this.g, fl, yaw);
    this.glow += ((dead ? 0 : heat) - this.glow) * (1 - exp(-10 * dt)); this.him.heat = this.glow; this.u.uHurt.value = hurt; this.him.settle(); if (cloth) { for (const n in this.him.cloths) this.him.cloths[n].floor = y; this.him.live(dt); }
  }
}
