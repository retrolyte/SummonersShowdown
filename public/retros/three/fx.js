// Sparks, embers, dust, trails behind a swing, and glowing cracks on the floor. From The Bell and the Cage and The Bell and the Veil.
// Everything is in world space, so it stays where it happened when the character moves on.
// Colours can go above 1 on purpose: cinema.js turns that into glow. Without it they just look bright.
//
//   const fx = createEffects(scene);
//   fx.sparks(p, 40, 8, dir)   hot streaks that fall and bounce. dir: a push, such as the way the blow went
//   fx.embers(p, 20)           glowing bits that drift up.   fx.dust(p, 12, 2, .6): a puff where something lands
//   each frame: fx.fit(camera, canvasHeightInPixels); fx.update(dt, time)        fx.quiet(): clear everything at once
//
//   const trail = new Ribbon(70, .22, TRAILS.blade([.5, .6, .8], [2.6, 2.7, 3]));  scene.add(trail.o)
//   each frame: trail.push(baseOfBlade, tipOfBlade, 1); trail.update(dt)        trail.cut() before a jump, so it doesn't draw a line across
//
//   const marks = floorMarks(40, 40); scene.add(marks.o)   a clear sheet laid just over your floor, so its own material is left alone
//   marks.crack(p)   the ground breaks and glows where p lands (three at a time).  marks.ring.set(x, z, radius, strength)  a burning ring
//   each frame: marks.update(dt)                          marks.clear()
import * as T from 'three';
import { createRandom } from '../math.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = createRandom(7), rnd = R.range, GLOW = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide };
const NOISE = 'float h1(vec2 p){p=mod(p,289.);return fract(sin(dot(p,vec2(41.3,289.1)))*4373.7);}float n2(vec2 p){vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}';
const v3 = c => `vec3(${c.map(x => (+x).toFixed(4)).join(',')})`;

// ---- trails ----
// look: GLSL that sets vec4 c (colour, strength) from v (0 at the base, 1 at the tip), a (1 new, 0 gone) and s (how far along)
export const TRAILS = {
  // a smear behind a blade or a bell: bright toward the tip. Both films' bell trail
  blade: (dim = [.5, .6, .8], tip = [2.6, 2.7, 3]) => `c=vec4(mix(${v3(dim)},${v3(tip)},pow(v,5.)),a*a*(.03+.4*pow(v,5.))*(.5+.6*n2(vec2(s*.8,v*9.))));`,
  // a band of light, brightest down its middle: a claw, a fist, a spell
  band: (dim = [.6, .6, .7], hot = [3, 3, 3.2]) => `float w=1.-abs(v*2.-1.),f=pow(a,5.);c=vec4(mix(${v3(dim)},${v3(hot)},f),w*w*(a*.42+f)*(.45+.8*n2(vec2(s*9.,v*2.))));`,
};
const S1 = V(), S2 = V(), spline = (out, a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; for (const k of ['x', 'y', 'z']) out[k] = .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); return out; };
// n: how many samples it keeps. life: seconds each one lasts. fine: in-between steps, so a fast swing that is only a few frames long comes out round
export class Ribbon {
  constructor(n = 70, life = .22, look = TRAILS.blade(), fine = 4) {
    this.n = n; this.fine = fine; this.life = life; this.q = []; this.s = 0; const N = n * fine, g = this.g = new T.BufferGeometry(), idx = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('k', new T.BufferAttribute(new Float32Array(N * 6), 3));
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); g.setDrawRange(0, 0);
    this.o = new T.Mesh(g, new T.ShaderMaterial({ ...GLOW, vertexShader: 'attribute vec3 k;varying vec3 q;void main(){q=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 q;${NOISE}void main(){float v=clamp(q.x,0.,1.),a=clamp(q.y,0.,1.),s=q.z;vec4 c=vec4(0.);${look}gl_FragColor=vec4(c.rgb*c.a,1.);}` }));
    this.o.frustumCulled = false; this.o.renderOrder = 4;
  }
  // a: the base, b: the tip, both in world space. power: how strong, 0 for nothing
  push(a, b, power = 1) { const l = this.q.at(-1); if (l) { const d = l.b.distanceTo(b); if (d < .012) return; this.s += d; if (d > 12) power = l.w = 0; } this.q.push({ a: a.clone(), b: b.clone(), t: this.life, w: power, s: this.s }); if (this.q.length > this.n) this.q.shift(); }
  cut() { if (this.q.length) this.q.at(-1).w = 0; }
  clear() { this.q.length = 0; this.g.setDrawRange(0, 0); }
  update(dt) {
    for (const p of this.q) p.t -= dt; while (this.q.length && this.q[0].t <= 0) this.q.shift();
    const P = this.g.attributes.position, K = this.g.attributes.k, Q = this.q, F = this.fine; let n = 0;
    const put = (a, b, k, s) => { P.setXYZ(n * 2, a.x, a.y, a.z); P.setXYZ(n * 2 + 1, b.x, b.y, b.z); K.setXYZ(n * 2, 0, k, s); K.setXYZ(n * 2 + 1, 1, k, s); n++; };
    for (let i = 0; i < Q.length; i++) {
      const p = Q[i], q = Q[i + 1], k = p.t / this.life * p.w; if (F === 1 || !q) { put(p.a, p.b, k, p.s); continue; }
      const o = Q[i - 1]?.w ? Q[i - 1] : p, r = Q[i + 2] || q, k2 = q.t / this.life * q.w;
      for (let j = 0; j < F; j++) { const t = j / F; put(spline(S1, o.a, p.a, q.a, r.a, t), spline(S2, o.b, p.b, q.b, r.b, t), k + (k2 - k) * t, p.s + (q.s - p.s) * t); }
    }
    this.g.setDrawRange(0, Math.max(0, n - 1) * 6); P.needsUpdate = K.needsUpdate = true;
  }
}

// ---- sparks, embers and dust ----
// spark, ember: [r, g, b] at their hottest. dust: [r, g, b] of the puff. floor: the height sparks bounce on
export function createEffects(scene, { spark = [14, 5.5, 1.2], ember = [7, 1.6, .25], dust = [.05, .045, .045], floor = 0, count = 620 } = {}) {
  const all = new T.Group(); scene.add(all); const H = { value: 800 }, add = o => { o.frustumCulled = false; o.renderOrder = 3; all.add(o); return o; };
  const dots = (N, frag, extra) => { const L = Array.from({ length: N }, () => ({ life: 0, full: 1, p: V(), v: V(), s: 1, c: 0 })), g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['k', 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(N * n), n)); add(new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, ...extra, uniforms: { h: H }, vertexShader: 'attribute vec3 k;varying vec2 q;uniform float h;void main(){q=k.yz;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.5,k.x*h/-m.z);}', fragmentShader: 'varying vec2 q;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;' + frag + '}' }))); let i = 0; return { L, g, next: () => L[i++ % N] }; };
  const em = dots(count, `float s=1.-d;gl_FragColor=vec4(mix(${v3(ember.map(c => c * .43))},${v3(ember)},q.y)*q.x*s*s*1.6,1.);`, { blending: T.AdditiveBlending });
  const du = dots(Math.round(count / 3), `float s=1.-d;gl_FragColor=vec4(${v3(dust)},q.x*s*s*1.5);`, {});
  const NS = count, sp = Array.from({ length: NS }, () => ({ life: 0, full: 1, p: V(), v: V(), h: 1 })), sg = new T.BufferGeometry(); let si = 0;
  sg.setAttribute('position', new T.BufferAttribute(new Float32Array(NS * 6), 3)); sg.setAttribute('color', new T.BufferAttribute(new Float32Array(NS * 6), 3));
  add(new T.LineSegments(sg, new T.ShaderMaterial({ ...GLOW, vertexShader: 'attribute vec3 color;varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' })));
  const fx = {
    group: all, size: H,
    // how big a dot looks: the canvas height in pixels and the camera's lens. Call when either changes
    fit(camera, height) { H.value = height / (2 * Math.tan(camera.fov * Math.PI / 360)); },
    sparks(p, n, speed = 8, dir = null, up = .8) { for (let i = 0; i < n; i++) { const s = sp[si++ % NS], a = rnd(0, 6.283), k = speed * rnd(.25, 1); s.p.copy(p); s.p.y = Math.max(floor + .04, p.y); s.v.set(Math.cos(a) * k * .7, k * up * rnd(.3, 1.2), Math.sin(a) * k * .7); if (dir) s.v.addScaledVector(dir, k); s.life = s.full = rnd(.25, .85); s.h = rnd(.5, 1.4); } },
    embers(p, n, { spread = .4, up = 1.6, out = .6, life = 1.6, size = .07, hot = .3, tall = 1 } = {}) { for (let i = 0; i < n; i++) { const e = em.next(), a = rnd(0, 6.283); e.p.set(p.x + rnd(-spread, spread), p.y + rnd(-spread, spread) * tall, p.z + rnd(-spread, spread)); e.v.set(Math.cos(a) * out * R.next(), up * rnd(.4, 1.2), Math.sin(a) * out * R.next()); e.life = e.full = life * rnd(.5, 1.2); e.s = size * rnd(.5, 1.3); e.c = hot * rnd(.2, 1.6); } },
    dust(p, n, force = 2, size = .6) { for (let i = 0; i < n; i++) { const d = du.next(), a = rnd(0, 6.283), f = force * rnd(.3, 1.2); d.p.set(p.x + Math.cos(a) * size * .5, floor + .1, p.z + Math.sin(a) * size * .5); d.v.set(Math.cos(a) * f, force * rnd(.06, .3), Math.sin(a) * f); d.life = d.full = rnd(.7, 1.7); d.s = size * rnd(.5, 1.2); } },
    quiet() { for (const e of [...em.L, ...du.L, ...sp]) e.life = 0; },
    update(dt, t = 0) {
      for (const [S, drag, lift] of [[em, .9, .7], [du, 2.6, .05]]) {
        const P = S.g.attributes.position, K = S.g.attributes.k;
        S.L.forEach((e, i) => {
          if (e.life > 0) { e.life -= dt; e.v.multiplyScalar(Math.exp(-drag * dt)); e.v.y += lift * dt; if (S === em) { e.v.x += Math.sin(e.p.y * 2.3 + t * 2 + i) * 1.6 * dt; e.v.z += Math.cos(e.p.y * 1.9 + t * 1.7 + i) * 1.6 * dt; } e.p.addScaledVector(e.v, dt); }
          const u = Math.max(0, e.life / e.full); P.setXYZ(i, e.p.x, e.p.y, e.p.z);
          S === em ? K.setXYZ(i, e.s, u > 0 ? Math.min(1, u * 1.8) * (.65 + .35 * Math.sin(t * 30 + i * 9)) : 0, e.c * u) : K.setXYZ(i, e.s * (1 + (1 - u) * 2.4), .55 * u ** 1.4, 0);
        }); P.needsUpdate = K.needsUpdate = true;
      }
      const P = sg.attributes.position, C = sg.attributes.color, [r, g, b] = spark;
      sp.forEach((s, i) => {
        if (s.life > 0) { s.life -= dt; s.v.y -= 17 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < floor + .03) { s.p.y = floor + .03; s.v.y *= -.42; s.v.x *= .7; s.v.z *= .7; } }
        const u = Math.max(0, s.life / s.full), h = u * s.h; P.setXYZ(i * 2, s.p.x, s.p.y, s.p.z); P.setXYZ(i * 2 + 1, s.p.x - s.v.x * .022, s.p.y - s.v.y * .022, s.p.z - s.v.z * .022);
        C.setXYZ(i * 2, r * h, g * h * u, b * h * u); C.setXYZ(i * 2 + 1, r * .3 * h, g * .15 * h * u, 0);
      }); P.needsUpdate = C.needsUpdate = true;
    },
  };
  return fx;
}

// ---- cracks and a ring on someone else's floor ----
// w, d: how big a patch, centred on where you put marks.o. dim, hot: the colour of a crack as it cools and when fresh. ring: the ring's colour
const CRACK = `float crack(vec2 p,vec4 c,out float core){p-=c.xy;float r=length(p);core=0.;if(r>6.||c.z>14.)return 0.;const float n=13.;float a=atan(p.y,p.x)/6.28318*n,m=0.;for(int k=-1;k<=1;k++){float i=floor(a)+float(k),id=mod(i,n)+c.w*31.,L=1.7+3.9*h1(vec2(id,2.)),la=i+.5+(h1(vec2(id,7.))-.5)*.8,w=.085*(1.-r/L)*(.6+.8*n2(p*5.)),d=abs(a-la+(n2(vec2(r*2.1,id))-.5)*.75+(n2(vec2(r*7.,id+5.))-.5)*.16)*r*6.28318/n;if(r<L)m=max(m,(1.-smoothstep(w*.35,w+.012,d)));}
 vec2 q=p*2.3+c.w*17.,b=floor(q);float f1=9.,f2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=b+vec2(x,y);float d=length(g+vec2(h1(g),h1(g+40.))-q);if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d;}m=max(m,(1.-smoothstep(.02,.1,f2-f1))*(1.-smoothstep(.7,1.7,r)));m*=step(r,c.z*26.)*(1.-smoothstep(10.,14.,c.z));core=exp(-r*.75);return m;}`;
export function floorMarks(w, d, { dim = [1.5, .045, .008], hot = [8, 2.1, .35], ring = [4.6, .2, .05], scale = 1 } = {}) {
  const u = { crk: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 99, 0)) }, ring: { value: new T.Vector4(0, 0, 1, 0) }, sc: { value: scale } }; let slot = 0;
  const o = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec2 vW;uniform vec4 crk[3],ring;uniform float sc;${NOISE}${CRACK}
void main(){vec2 W=vW/sc;vec3 fire=vec3(0.);float dark=0.;for(int i=0;i<3;i++){vec4 c=crk[i];c.xy/=sc;float core,m=crack(W,c,core);float h=exp(-c.z*.62)*(.25+core)+.5*exp(-c.z*5.);dark=max(dark,m*.93);fire+=m*mix(${v3(dim)},${v3(hot)},clamp(h*1.25-.15,0.,1.))*min(1.,h*2.2);}
{float r=length(W-ring.xy/sc),dd=abs(r-ring.z/sc),f=n2(W*3.+ring.w)*.7+.5;fire+=ring.w*${v3(ring)}*(exp(-dd*dd*130.)*f*1.5+exp(-dd*3.2)*.16+step(r,ring.z/sc)*.035*f);}
if(dark+fire.r+fire.g+fire.b<.003)discard;gl_FragColor=vec4(fire,dark);}`,
  })); o.position.y = .025; o.renderOrder = 1; o.name = 'marks';
  return { o, ring: u.ring.value, clear() { for (const c of u.crk.value) c.z = 99; u.ring.value.w = 0; }, crack(p) { u.crk.value[slot++ % 3].set(p.x, p.z, 0, R.next()); }, update(dt) { for (const c of u.crk.value) c.z += dt; } };
}
