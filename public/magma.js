// Cinder's body: your model from cinder/, with moves written for its joints. Same layout as hero.js.
import * as T from 'three';
import { Model } from './cinder/cinder.js';
import { flair, still } from './flair.js';
const { sin, cos, max, min, abs, PI, exp } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ez = t => t * t * (3 - 2 * t);
const J = ['hips', 'torso', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
const STANCE = { hips: [5, -10, 0], torso: [9, 6, 0], head: [-9, 6, 0], armL: [-24, 0, 22], foreL: [-62, 0, 0], armR: [-8, 0, -24], foreR: [-54, 0, 0], legL: [-24, 6, 10], shinL: [28, 0, 0], legR: [6, -10, -13], shinR: [22, 0, 0] };
const CROSS = { hips: [16, 0, 0], torso: [22, 0, 0], head: [6, 0, 0], armL: [-52, 0, -6], foreL: [-104, 0, 0], armR: [-52, 0, 6], foreR: [-104, 0, 0], legL: [-46, 0, 12], shinL: [62, 0, 0], legR: [-14, 0, -12], shinR: [60, 0, 0] };
const FLEX = { hips: [-6, 0, 0], torso: [-13, 0, 0], head: [-12, 0, 0], armL: [-22, 0, 60], foreL: [-52, 0, 0], armR: [-22, 0, -60], foreR: [-52, 0, 0], legL: [-24, 0, 20], shinL: [26, 0, 0], legR: [-8, 0, -20], shinR: [26, 0, 0] };
const AIMQ = { hips: [6, 14, 0], torso: [6, 20, 0], head: [-6, -26, 0], armR: [-86, 0, 2], foreR: [-4, 0, 0], armL: [-62, -30, -4], foreL: [-66, 20, 0], legL: [-14, 0, 8], shinL: [20, 0, 0], legR: [16, 0, -14], shinR: [18, 0, 0] };
const REAR = { hips: [-12, 0, 0], torso: [-14, 0, 0], head: [-12, 0, 0], armL: [-94, 0, 30], foreL: [-56, 0, 0], armR: [-94, 0, -30], foreR: [-56, 0, 0], legL: [-40, 0, 6], shinL: [66, 0, 0], legR: [-12, 0, -6], shinR: [58, 0, 0] };
const SLAM = { hips: [24, 0, 0], torso: [26, 0, 0], head: [-14, 0, 0], armL: [-44, 0, 10], foreL: [-4, 0, 0], armR: [-44, 0, -10], foreR: [-4, 0, 0], legL: [-66, 0, 16], shinL: [88, 0, 0], legR: [4, 0, -14], shinR: [96, 0, 0] };
export class Hero {
  constructor() {
    const him = this.him = new Model(); this.g = him.g; this.g.rotation.order = 'YXZ'; this.cur = Object.fromEntries(J.map(k => [k, [0, 0, 0]])); this.p = 0; this.run = 0; this.act = null; this.lift = 0; this.fall = 0; this.time = 0; this.glow = 1; this.fist = { L: .4, R: .4 }; this.idle = 0; this.kick = 0; this.fl = still();
    this.u = { uHurt: { value: 0 }, uMolten: { value: 0 }, uFlow: { value: 0 } }; const s = him.surfaces.material; Object.assign(s.uniforms, this.u);
    s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uHurt,uMolten,uFlow;void main(){').replace('gl_FragColor=vec4(c,1.);', '{float q=sin(vO.x*5.+sin(vO.y*4.-uFlow*5.)*2.)*sin(vO.y*3.5-uFlow*4.+vO.z*4.);vec3 l=mix(vec3(.95,.30,.04),vec3(1.,.82,.28),smoothstep(-.1,.8,q));c=mix(c,l,uMolten);}c=mix(c,vec3(.9,.1,.08),uHurt*.5);gl_FragColor=vec4(c,1.);');
    this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') { o.castShadow = true; o.receiveShadow = false; } });
  }
  play(name, time, o = {}) { this.act = { name, t: 0, time, ...o }; this.idle = 0; }
  // one of the crystals off his arm, flying along way. Null while it grows back
  spit(i, way) { this.kick = 1; const f = this.him.launch(i, new T.Vector3(...way)); return f && f.crystal; }
  hand(side) { return this.him.j[side > 0 ? 'handL' : 'handR'].getWorldPosition(new T.Vector3()); }
  set ink(v) { this.g.traverse(o => { if (o.name === 'ink') o.visible = v; }); }
  set shadow(v) { this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') o.castShadow = v; }); }
  // sink: 0 standing, 1 melted into the ground
  update(dt, { x, y, z, yaw, speed, sink = 0, shell = 0, hurt, dead, cloth = true }) {
    const cur = this.cur, P = {}, set = (o, w = 1) => { for (const k in o) { const a = P[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (o[k][i] - a[i]) * w; } }; this.time += dt; const b = sin(this.time * 1.9), r = this.run += ((speed > .5 ? 1 : 0) - this.run) * (1 - exp(-13 * dt)); this.p += dt * 2 * PI * (.32 + speed * .09); const s = sin(this.p), c = cos(this.p), fl = this.fl = still(); this.kick *= exp(-11 * dt);
    set(STANCE); P.torso[0] += b * 2; P.armL[2] += b * 3; P.armR[2] -= b * 3; P.foreL[0] += b * 3; P.foreR[0] -= b * 3; let up = 0, rate = 20, heat = 1 + .12 * b, fist = .75;
    // a charging run, shoulders rolling, fists pumping
    if (r > .01) { set({ hips: [14, -11 * s, 4 * c], torso: [18, 16 * s, -4 * c], head: [-16, -6 * s, 0], legL: [-20 - 42 * s, 0, 3], shinL: [20 + 62 * max(0, c), 0, 0], legR: [-20 + 42 * s, 0, -3], shinR: [20 + 62 * max(0, -c), 0, 0], armL: [-8 + 44 * s, 0, 20], foreL: [-82, 0, 0], armR: [-8 - 44 * s, 0, -20], foreR: [-82, 0, 0] }, r); up = r * .34 * abs(c); fist = 1; }
    this.idle = this.act || speed > .5 || dead || sink ? 0 : this.idle + dt; if (this.idle > 6.5) this.play('stoke', 2.1);
    const a = this.act; if (a) { a.t += dt / a.time; const t = a.t, w = clamp(min(t * 7, (1 - t) * 3.5)); if (t >= 1) this.act = null; else {
      if (a.name === 'bolt') { const k = a.side, me = k > 0 ? 'L' : 'R', o = k > 0 ? 'R' : 'L', q = ez(clamp((t - .34) / .14)); rate = 38; heat = 1.8; fist = 1; const hook = a.style === 1; set({ hips: [8 + 6 * q, k * (24 - 46 * q), 0], torso: [2 + 14 * q, k * (30 - 60 * q), k * (hook ? -8 : 0)], head: [-10, k * (-28 + 56 * q), 0], ['arm' + me]: hook ? [-66 - 8 * q, k * (30 - 62 * q), k * (58 - 40 * q)] : [30 - 118 * q, 0, k * (22 - 18 * q)], ['fore' + me]: [hook ? -82 + 30 * q : -112 + 108 * q, 0, 0], ['arm' + o]: [-30 + 44 * q, 0, -k * 26], ['fore' + o]: [-96, 0, 0], legL: [-30, 4, 10], shinL: [34, 0, 0], legR: [14, -6, -14], shinR: [28, 0, 0] }, w); if (a.style === 2) { fl.spin = -k * 2 * PI * ez(clamp(t / .5)); up = 1.2 * sin(PI * clamp(t / .6)); } fl.back = -.7 * sin(PI * clamp((t - .3) * 1.8)); }
      if (a.name === 'needles') { rate = 36; heat = 2; set(AIMQ, w); fl.back = .5 * this.kick; }
      if (a.name === 'shell') { rate = 30; heat = 2; fist = 1; set(t < .42 ? CROSS : FLEX, clamp(min(t * 8, (1 - t) * 4))); up = t > .42 ? .7 * sin(PI * clamp((t - .42) / .3)) : 0; }
      if (a.name === 'burst') { rate = 40; heat = 2; fist = 0; set(t < .22 ? CROSS : FLEX, clamp((1 - t) * 4)); up = 2.2 * sin(PI * clamp((t - .15) / .6)); fl.spin = 2 * PI * ez(clamp((t - .15) / .5)); }
      if (a.name === 'dive') { rate = 34; heat = 2; set({ hips: [10, 0, 0], torso: [16, 0, 0], armL: [-92, 0, 12], foreL: [-16, 0, 0], armR: [-92, 0, -12], foreR: [-16, 0, 0] }); fl.spin = 5 * t * t; }
      if (a.name === 'erupt') { rate = 38; heat = 2; fist = 1; const q = ez(clamp(t / .5)); set({ hips: [-8, 0, 0], torso: [-12, -26 + 40 * q, 0], head: [-14, 0, 0], armR: [-94, 0, -8], foreR: [-20, 0, 0], armL: [26, 0, 34], foreL: [-60, 0, 0], legL: [-56, 0, 6], shinL: [84, 0, 0], legR: [16, 0, -8], shinR: [24, 0, 0] }, clamp((1 - t) * 3)); up = 3.6 * sin(PI * clamp(t / .8)); fl.spin = -2 * PI * ez(clamp(t / .7)); }
      if (a.name === 'volcano') { heat = 2; fist = 1; const hit = t > .42; rate = hit ? 50 : 18; set(hit ? SLAM : REAR, clamp((1 - t) * 4)); up = hit ? 0 : 3 * sin(PI * clamp(t / .46)); if (hit) P.torso[1] = 3 * sin(t * 90) * (1 - t); }
      if (a.name === 'stoke') { rate = 14; heat = 1 + sin(PI * t); fist = t < .5 ? .1 : 1; set({ torso: [4, 0, 0], head: [10 - 26 * ez(clamp((t - .5) * 4)), 0, 0], armR: [-58, 0, 2], foreR: [-84, 0, 0], armL: [-58, 0, -2], foreL: [-84, 0, 0] }, w); P.torso[1] = 14 * sin(t * 12) * w; }
    } }
    P.armR[0] += 10 * this.kick; P.torso[0] -= 7 * this.kick;
    const k = 1 - exp(-rate * dt); for (const j of J) { const w = P[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) cur[j][i] += (w[i] - cur[j][i]) * k; } for (const j of J) this.him.turn(j, ...cur[j]); for (const q of ['L', 'R']) { this.fist[q] += (fist - this.fist[q]) * k; this.him.fingers(q, this.fist[q]); }
    const h = cur.hips[0], leg = q => { const u = (h + cur['leg' + q][0]) * D, v = u + cur['shin' + q][0] * D; return 1.97 * cos(u) + 1.36 * cos(v); }, low = max(leg('L'), leg('R')); for (const q of ['L', 'R']) this.him.turn('foot' + q, clamp(-(h + cur['leg' + q][0] + cur['shin' + q][0]), -25, 25));
    this.lift += (up - this.lift) * (1 - exp(-28 * dt)); const hips = this.him.j.hips; hips.position.copy(hips.rest); hips.position.y -= 3.33 - low; this.fall += ((dead ? 1 : 0) - this.fall) * (1 - exp(-7 * dt)); this.g.position.set(x, y + this.lift + this.fall * .7 - sink * 9.2, z); this.g.rotation.set(-PI / 2 * .96 * this.fall, yaw, 0); flair(this.g, fl, yaw);
    this.glow += ((dead ? 0 : heat) - this.glow) * (1 - exp(-12 * dt)); this.him.burn = this.glow; const u = this.u; u.uHurt.value = hurt; u.uFlow.value += dt; u.uMolten.value += ((sink > 0 || a?.name === 'dive' ? .9 : shell > 0 ? .16 : 0) - u.uMolten.value) * (1 - exp(-16 * dt)); this.g.visible = sink < .99; this.him.settle(); if (cloth) { for (const n in this.him.cloths) this.him.cloths[n].floor = y - sink * 9.2; this.him.live(dt); }
  }
}
