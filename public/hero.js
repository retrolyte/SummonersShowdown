// Viper's body: your model from vesper.js, untouched, with moves written for its joints. Angles are degrees from neutral (see HANDOFF.md).
import * as T from 'three';
import { Model } from './vesper.js';
import { STUFF } from './look.js';
const { sin, cos, max, min, abs, PI, exp } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ez = t => t * t * (3 - 2 * t);
const JOINTS = ['hips', 'torso', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const STANCE = { hips: [5, 0, 0], torso: [9, 0, 0], head: [-9, 0, 0], armL: [-6, 0, 24], foreL: [-52, 0, 0], armR: [-2, 0, -24], foreR: [-58, 0, 0], legL: [-28, 8, 8], shinL: [36, 0, 0], legR: [2, -10, -12], shinR: [30, 0, 0] };
const LUNGE = { hips: [22, 0, 0], torso: [22, 0, 0], head: [-14, 0, 0], armR: [-78, 0, 2], foreR: [-6, 0, 0], armL: [30, 0, 44], foreL: [-14, 0, 0], legL: [-66, 0, 4], shinL: [62, 0, 0], legR: [20, 0, -4], shinR: [26, 0, 0] };
const COIL = { hips: [8, 0, 0], torso: [20, 0, 0], head: [-12, 0, 0], armL: [-46, 0, -5], foreL: [-104, 0, 0], armR: [-46, 0, 5], foreR: [-104, 0, 0], legL: [-70, 10, 10], shinL: [92, 0, 0], legR: [0, -8, -8], shinR: [86, 0, 0] };
const LEAP = { hips: [6, 0, 0], torso: [-8, 0, 0], head: [6, 0, 0], armL: [24, 0, 58], foreL: [-60, 0, 0], armR: [24, 0, -58], foreR: [-60, 0, 0], legL: [-66, 0, 6], shinL: [88, 0, 0], legR: [-24, 0, -8], shinR: [80, 0, 0] };
const SLAM = { hips: [22, 0, 0], torso: [24, 0, 0], head: [-14, 0, 0], armL: [-66, 0, -4], foreL: [-10, 0, 0], armR: [-66, 0, 4], foreR: [-10, 0, 0], legL: [-68, 6, 14], shinL: [70, 0, 0], legR: [16, -6, -16], shinR: [50, 0, 0] };
const COAT = { torso: [4, 0, 0], head: [6, 0, 0], armL: [-50, 0, -5], foreL: [-80, 0, 0], armR: [-60, 0, 5], foreR: [-66, 0, 0] };
export class Hero {
  constructor() {
    const him = this.him = new Model(); this.g = him.g; this.g.rotation.order = 'YXZ'; this.cur = Object.fromEntries(JOINTS.map(k => [k, [0, 0, 0]])); this.p = 0; this.run = 0; this.act = null; this.u = { uGhost: { value: 0 }, uVenom: { value: 0 }, uHurt: { value: 0 }, uFlow: { value: 0 } }; this.lift = 0; this.fall = 0;
    // three extra touches on her own look: half-seen while hidden, venom on the claws, and a flash when hurt
    const s = him.surfaces.material; Object.assign(s.uniforms, this.u); const dots = 'if(uGhost>.02&&fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25))+.125)<uGhost)discard;';
    s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uGhost,uVenom,uHurt,uFlow;void main(){' + dots).replace('gl_FragColor=vec4(c,1.);', `if(k==${STUFF.blade}||k==${STUFF.gem}||k==${STUFF.gemlit}){float q=.5+.5*sin(vO.y*9.+uFlow*7.);c=mix(c,mix(vec3(.12,.42,.03),vec3(.62,1.,.12),q),uVenom);}c=mix(c,vec3(.25,.75,.55)*(.35+c),uGhost*.7);c=mix(c,vec3(.9,.1,.08),uHurt*.5);gl_FragColor=vec4(c,1.);`);
    const i = him.surfaces.ink; i.uniforms.uGhost = this.u.uGhost; i.fragmentShader = i.fragmentShader.replace('void main(){', 'uniform float uGhost;void main(){' + dots);
    this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') { o.castShadow = true; o.receiveShadow = false; } });
  }
  play(name, time, o = {}) { this.act = { name, t: 0, time, ...o }; }
  set ink(v) { this.g.traverse(o => { if (o.name === 'ink') o.visible = v; }); }
  set shadow(v) { this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') o.castShadow = v; }); }
  update(dt, { x, y, z, yaw, speed, hidden, venom, hurt, dead, cloth = true }) {
    const cur = this.cur, T0 = {}, set = (o, w = 1) => { for (const k in o) { const a = T0[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (o[k][i] - a[i]) * w; } };
    this.time = (this.time || 0) + dt; this.run += ((speed > .5 ? 1 : 0) - this.run) * (1 - exp(-14 * dt)); this.p += dt * 2 * PI * (.35 + speed * .1); const b = sin(this.time * 2.1), r = this.run, s = sin(this.p), c = cos(this.p); set(STANCE); T0.torso[0] += b * 1.6; T0.armL[2] += b * 2; T0.armR[2] -= b * 2; T0.foreL[0] += b * 3;
    // running: a low sprint, arms swept back
    if (r > .01) set({ hips: [13, -7 * s, 3 * c], torso: [19, 10 * s, 0], head: [-14, -4 * s, 0], legL: [-20 - 40 * s, 0, 2], shinL: [22 + 62 * max(0, c), 0, 0], legR: [-20 + 40 * s, 0, -2], shinR: [22 + 62 * max(0, -c), 0, 0], armL: [20 + 14 * s, 0, 24], foreL: [-38, 0, 0], armR: [20 - 14 * s, 0, -24], foreR: [-38, 0, 0] }, r);
    let rate = 22, hop = r * .28 * abs(c), up = 0; const a = this.act; if (a) { a.t += dt / a.time; const t = a.t; if (t >= 1 && !a.keep) this.act = null; else {
      if (a.name === 'slash') { const k = a.side, me = k > 0 ? 'L' : 'R', w = clamp(min(t * 6, (1 - t) * 3.5)), q = ez(clamp((t - .28) / .26)); rate = 34; set({ hips: [12, k * (-14 + 24 * q), 0], torso: [6 + 16 * q, k * (30 - 60 * q), 0], head: [-10, k * (-24 + 48 * q), 0], ['arm' + me]: [-30 - 46 * q, k * (20 - 50 * q), k * (56 - 60 * q)], ['fore' + me]: [-78 + 70 * q, 0, 0], ['arm' + (k > 0 ? 'R' : 'L')]: [22, 0, -k * 34] }, w); }
      if (a.name === 'lunge') { set(LUNGE); rate = 40; up = .5 * sin(PI * clamp(t)); }
      if (a.name === 'coil') { set(COIL); T0.head[1] = 32 * sin(this.time * 1.8); rate = 14; }
      if (a.name === 'leap') { const q = t * a.time / a.air; if (q < .82) { set(LEAP); up = 5.2 * sin(PI * clamp(q)); rate = 26; } else { set(SLAM); up = q < 1 ? 5.2 * sin(PI * q) : 0; rate = 44; } }
      if (a.name === 'coat') { const w = clamp(min(t * 6, (1 - t) * 4)); set(COAT, w); T0.foreL[0] += 26 * sin(t * 14) * w; T0.foreR[0] -= 26 * sin(t * 14) * w; rate = 26; }
    } }
    const k = 1 - exp(-rate * dt); for (const j of JOINTS) { const w = T0[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) cur[j][i] += (w[i] - cur[j][i]) * k; }
    // knees decide how low the hips sit, and ankles keep the soles level
    const h = cur.hips[0], leg = q => { const u = (h + cur['leg' + q][0]) * D, v = u + cur['shin' + q][0] * D; return 1.5 * cos(u) + 2.07 * cos(v); }, low = max(leg('L'), leg('R')); for (const q of ['L', 'R']) cur['foot' + q][0] = clamp(-(h + cur['leg' + q][0] + cur['shin' + q][0]), -25, 25);
    for (const j of JOINTS) this.him.turn(j, ...cur[j]); this.lift += (up - this.lift) * (up ? 1 : 1 - exp(-30 * dt)); const hips = this.him.j.hips; hips.position.y = hips.rest.y - (3.57 - low) + hop;
    this.fall += ((dead ? 1 : 0) - this.fall) * (1 - exp(-7 * dt)); this.g.position.set(x, y + this.lift + this.fall * .7, z); this.g.rotation.set(-PI / 2 * .96 * this.fall, yaw, 0);
    const u = this.u, to = (o, v, q) => o.value += (v - o.value) * (1 - exp(-q * dt)); to(u.uGhost, hidden ? .55 : 0, 12); to(u.uVenom, venom ? 1 : 0, 10); u.uHurt.value = hurt; u.uFlow.value += dt;
    this.him.settle(); if (cloth) { for (const n in this.him.cloths) this.him.cloths[n].floor = y; this.him.live(dt); }
  }
}
