// Mire's body: your model from mire/, with moves written for its joints and his own tongue attacks played through mire/tongue.js.
import * as T from 'three';
import { Model } from './mire/mire.js';
const { sin, cos, max, min, abs, PI, exp } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ez = t => t * t * (3 - 2 * t);
const J = ['hips', 'torso', 'head', 'jaw', 'eyeL', 'eyeR', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
// both sides at once: z is mirrored
const both = o => { const r = {}; for (const k in o) { const [x, y, z] = o[k]; if (['arm', 'fore', 'hand', 'leg', 'shin', 'foot'].includes(k)) { r[k + 'L'] = [x, y, z]; r[k + 'R'] = [x, -y, -z]; } else r[k] = o[k]; } return r; };
const STANCE = both({ hips: [6, 0, 0], torso: [10, 0, 0], head: [-10, 0, 0], arm: [2, 0, 24], fore: [-34, 0, 0], hand: [8, 0, 0], leg: [-34, 8, 12], shin: [36, 0, 0], foot: [-2, 0, 0] });
const LOW = both({ hips: [14, 0, 0], torso: [16, 0, 0], head: [-16, 0, 0], arm: [30, 0, 22], fore: [-30, 0, 0], leg: [-58, 6, 12], shin: [60, 0, 0], foot: [2, 0, 0] });
const OPEN = both({ hips: [16, 0, 0], torso: [2, 0, 0], head: [-12, 0, 0], arm: [-52, 0, 44], fore: [-14, 0, 0], hand: [-22, 0, 0], leg: [24, 0, 18], shin: [8, 0, 0], foot: [26, 0, 0] });
const REACHF = both({ hips: [4, 0, 0], torso: [4, 0, 0], head: [-6, 0, 0], arm: [-46, 0, 26], fore: [-16, 0, 0], leg: [-56, 0, 14], shin: [26, 0, 0], foot: [-6, 0, 0] });
const FLOP = both({ hips: [-4, 0, 0], torso: [-8, 0, 0], head: [-14, 0, 0], arm: [-70, 0, 58], fore: [-8, 0, 0], leg: [22, 0, 25], shin: [30, 0, 0], foot: [28, 0, 0] });
const PUFF = both({ hips: [-6, 0, 0], torso: [-10, 0, 0], head: [-12, 0, 0], arm: [8, 0, 52], fore: [-44, 0, 0], leg: [-44, 10, 18], shin: [48, 0, 0], foot: [-2, 0, 0] });
const CROAK = both({ hips: [16, 0, 0], torso: [22, 0, 0], head: [-14, 0, 0], jaw: [26, 0, 0], arm: [33, 0, 46], fore: [-20, 0, 0], leg: [-50, 8, 16], shin: [50, 0, 0], foot: [0, 0, 0] });
const HAUL = both({ hips: [-16, 0, 0], torso: [-10, 0, 0], head: [6, 0, 0], arm: [-24, 0, 52], fore: [-40, 0, 0], leg: [-46, 8, 22], shin: [36, 0, 0], foot: [-2, 0, 0] });
export class Hero {
  constructor() {
    const him = this.him = new Model(); this.g = him.g; this.g.rotation.order = 'YXZ'; this.cur = Object.fromEntries(J.map(k => [k, [0, 0, 0]])); this.p = 0; this.run = 0; this.act = null; this.lift = 0; this.fall = 0; this.tilt = 0; this.puffed = 0; this.bored = 0; this.time = 0;
    this.u = { uHurt: { value: 0 }, uPuff: { value: 0 } }; const s = him.surfaces.material; Object.assign(s.uniforms, this.u);
    s.fragmentShader = s.fragmentShader.replace('void main(){', 'uniform float uHurt,uPuff;void main(){').replace('gl_FragColor=vec4(c,1.);', 'c=mix(c,vec3(.80,.86,.16)*(.35+c*1.4),uPuff*.38*smoothstep(.1,.9,1.-max(dot(n,v),0.)));c=mix(c,vec3(.9,.1,.08),uHurt*.5);gl_FragColor=vec4(c,1.);');
    this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') { o.castShadow = true; o.receiveShadow = false; } });
  }
  get tongue() { return this.him.tongue; }
  play(name, time, o = {}) { this.act = { name, t: 0, time, ...o }; this.bored = 0; }
  lick(name, rate, stretch, ...args) { const g = this.tongue; g.light = 1; g.rate = rate; g.stretch = stretch; g[name](...args); this.bored = 0; }
  // his basic attack: a quick, thin swing across the target, as long as the target is far. It crosses the middle at .23 s
  flick(side, far) { const g = this.tongue, R = clamp((far - 1) / 5.5, .5, 1.3); g.rate = g.stretch = 1; g.light = .5; this.bored = 0; const twist = (k, a) => ['torso', 'y', [[0, 0], [.12, side * a], [.32, -side * a * k], [.5, 0]]];
    g.play('flick', t => { const w = ez(clamp((t - .12) / .22)), out = min(ez(clamp(t / .13)), 1 - clamp((t - .34) / .12)), own = clamp(min(t / .07, (.5 - t) / .07)); return { yaw: side * (52 - 104 * w) * own, pitch: -21 * own, reach: R * out, jaw: 22 * own, own }; }, .5, { live: [9, 9], land: 99, feel: [5200, 125, 1100, 40], bow: 1.3, body: [twist(1, 20), ['head', 'y', [[0, 0], [.12, side * 14], [.32, side * -14], [.5, 0]]], ['torso', 'x', [[0, 0], [.12, -4], [.24, 10], [.5, 0]]]] }); }
  // the tongue held straight out with somebody on the end of it
  hold(time, reach) { const g = this.tongue; g.rate = g.light = 1; g.stretch = 2; g.play('hold', t => ({ yaw: 0, pitch: -9, reach: t > time - .16 ? reach * (time - t) / .16 : reach, jaw: 26, own: 1 }), time, { live: [9, 9], land: 99, feel: [2600, 90, 420, 22], bow: 1.6 }); }
  set ink(v) { this.g.traverse(o => { if (o.name === 'ink') o.visible = v; }); }
  set shadow(v) { this.g.traverse(o => { if (o.isMesh && o.name !== 'ink') o.castShadow = v; }); }
  update(dt, { x, y, z, yaw, speed, puff, hurt, dead, cloth = true }) {
    const cur = this.cur, P = {}, set = (o, w = 1) => { for (const k in o) { const a = P[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) a[i] += (o[k][i] - a[i]) * w; } }; this.time += dt; const b = sin(this.time * 2);
    this.run += ((speed > .5 ? 1 : 0) - this.run) * (1 - exp(-16 * dt)); this.p = speed > .5 ? (this.p + dt * (1.1 + speed * .085)) % 1 : 0; const r = this.run, p = this.p; set(STANCE); P.torso[0] += b * 2; P.armL[2] += b * 3; P.armR[2] -= b * 3; let up = 0, tilt = 0, rate = 20;
    // he doesn't run, he hops: squash, spring, reach for the ground
    if (r > .01) { const a = clamp((p - .3) / .7), air = p > .3 ? sin(a * PI) : 0; set(p < .3 ? LOW : a < .5 ? OPEN : REACHF, r); up = r * 1.9 * air; rate = 24; }
    // left alone, he looks about and licks his eye
    const a = this.act; this.bored = a || speed > .5 || puff || dead ? 0 : this.bored + dt; const ey = 14 * sin(this.time * .9) * (r > .5 ? 0 : 1); P.eyeL = [0, ey, 0]; P.eyeR = [0, ey, 0]; P.head[1] += ey * .7; if (this.bored > 5 && !this.tongue.busy) { this.bored = -3; this.tongue.rate = this.tongue.stretch = this.tongue.light = 1; random() < .5 ? this.tongue.lickEye() : this.tongue.swipe(); }
    if (puff) { set(PUFF); up *= .4; P.torso[0] += 2 * sin(this.time * 30); rate = 16; }
    if (a) { a.t += dt / a.time; const t = a.t; if (t >= 1) this.act = null; else {
      if (a.name === 'leap') { const air = clamp(t * a.time / a.air), land = clamp((t * a.time - a.air) / .3); if (air < 1) { set(air < .14 ? LOW : FLOP); up = a.high * sin(PI * air); tilt = 1.28 * ez(clamp((air - .3) / .6)); rate = 26; } else { set(FLOP, 1 - land); tilt = 1.28 * (1 - ez(land)); up = .5 * sin(PI * land); rate = 30; } }
      if (a.name === 'zip') { set(OPEN); up = 2.6 * sin(PI * t); tilt = .35 * sin(PI * t); rate = 30; }
      if (a.name === 'croak') { set(CROAK, clamp(min(t * 9, (1 - t) * 4))); P.torso[1] = 3 * sin(t * 90) * (1 - t); rate = 40; }
      if (a.name === 'haul') { set(HAUL); rate = 26; up = .5 * abs(sin(t * 18)); }
    } }
    const k = 1 - exp(-rate * dt); for (const j of J) { const w = P[j] || [0, 0, 0]; for (let i = 0; i < 3; i++) cur[j][i] += (w[i] - cur[j][i]) * k; } for (const j of J) this.him.turn(j, ...cur[j]);
    // three-part legs: how far down each foot reaches decides how low he sits
    const h = cur.hips[0], deep = q => { let ang = h, d = 0; for (const [n, Y, Z] of [['leg', -1.32, -.03], ['shin', -1.46, -.78], ['foot', -.62, .76]]) { ang += cur[n + q][0]; d -= Y * cos(ang * D) - Z * sin(ang * D); } this.him.turn('toes' + q, clamp(-ang, -35, 30)); return d; }, low = max(deep('L'), deep('R'));
    this.lift += (up - this.lift) * (up ? 1 : 1 - exp(-26 * dt)); this.tilt += (tilt - this.tilt) * (1 - exp(-30 * dt)); const hips = this.him.j.hips; hips.position.copy(hips.rest); hips.position.y -= 3.4 - low; this.fall += ((dead ? 1 : 0) - this.fall) * (1 - exp(-7 * dt));
    const s = sin(this.tilt); this.g.position.set(x - sin(yaw) * s * 3.6, y + this.lift + this.fall * .9 + s * 1.3, z - cos(yaw) * s * 3.6); this.g.rotation.set(this.tilt - PI / 2 * .96 * this.fall, yaw, 0); const q = 1 + .1 * this.puffed; this.puffed += ((puff ? 1 : 0) - this.puffed) * (1 - exp(-10 * dt)); this.g.scale.set(q, 1 + .03 * this.puffed, q);
    if (puff) this.him.soft.kick('throat', [0, .2, 34 * dt]); this.u.uHurt.value = hurt; this.u.uPuff.value = this.puffed;
    this.tongue.brace(.4 + .6 * this.tongue.light); this.him.settle(); if (cloth) { this.him.cloths.skirt.floor = y; this.him.live(dt); } else this.tongue.update(dt);
  }
}
const random = Math.random;
