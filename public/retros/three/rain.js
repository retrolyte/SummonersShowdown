// Rain, from The Bell and the Veil. The drops live in a box that travels with the camera and wraps round, so it rains wherever
// the camera looks and nowhere else. Each drop catches the lights it falls through, and it runs on the game's clock: in slow motion
// the drops hang in the air. Splashes crown on the ground, and on armour if you say where.
//
//   const rain = createRain({ size: 1 });  scene.add(rain.o)       size: 1 suits characters about 8 tall. .22 for 1.8
//   each frame: rain.look(camera); rain.update(dt * loop.rate, loop.rate)   (dt on the game's clock, and how fast it is running)
//   rain.fit(camera, canvasHeightInPixels)                         when the canvas or the lens changes
//   rain.ground([x, y, z, x, y, z, ...])                           where splashes crown, up to `splashes` of them. Spread them round the action
//   rain.onto((i, v) => v.copy(...))                               up to `hits` places on people: shoulders, helmets
//   rain.light({ spot, key, glow })                                lights the drops should catch: two SpotLights and a PointLight, all optional
//   rain.strength = .6                                             0 is none
import * as T from 'three';
import { createRandom } from '../math.js';

const val = value => ({ value });
export function createRain({ drops: N = 5200, splashes: S = 700, hits: A = 110, size = 1, color = [.05, .065, .09] } = {}) {
  const u = { t: val(0), len: val(1), k: val(1), sz: val(size), base: val(new T.Color(...color)), fwd: val(new T.Vector3()), h: val(800), bP: val(new T.Vector3()), bD: val(new T.Vector3(0, -1, 0)), bC: val(new T.Vector3()), bA: val(new T.Vector2(.8, .9)), kP: val(new T.Vector3()), kD: val(new T.Vector3(0, -1, 0)), kC: val(new T.Vector3()), aP: val(new T.Vector3()), aC: val(new T.Vector3()) };
  // light from a spot (bP, bD, bC, bA: the cone), a second spot (kP...) and a point (aP, aC). Distances are measured in sizes
  const LIT = `uniform vec3 base,bP,bD,bC,kP,kD,kC,aP,aC;uniform vec2 bA;uniform float sz;vec3 lit(vec3 p){vec3 r=normalize(p-cameraPosition),v=p-bP;float d=length(v)/sz;v=normalize(v);float c=smoothstep(bA.x,bA.y,dot(v,bD));vec3 o=base+bC*c*(.25+2.2*pow(max(dot(r,-v),0.),4.))*(26./(26.+d*d*.12));v=p-kP;d=length(v)/sz;v=normalize(v);o+=kC*smoothstep(.86,.96,dot(v,kD))*(.3+1.4*pow(max(dot(r,-v),0.),4.))*(20./(20.+d*d*.12));v=(p-aP)/sz;d=dot(v,v);o+=aC*(4./(4.+d));return o;}`;
  const GL = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u };
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  const R = createRandom(11), a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = R.next(); g.setAttribute('s', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const drops = new T.Mesh(g, new T.ShaderMaterial({ ...GL, side: T.DoubleSide, vertexShader: `attribute vec4 s;uniform float t,len,h;uniform vec3 fwd;varying vec3 vC;varying vec2 q;${LIT}
void main(){float near=step(.32,s.w);vec3 B=mix(vec3(17.,15.,17.),vec3(48.,34.,48.),near)*sz,c=cameraPosition+fwd*B.x*.46,w=vec3(-3.4,-34.-s.w*9.,-2.2)*sz;vec3 p=mod(s.xyz*B+w*t-c+B*.5,B)-B*.5+c;vec3 d=normalize(w),toC=normalize(cameraPosition-p),x=normalize(cross(d,toC));float L=(.16+len*.95)*(.7+s.w*.6)*sz,D=distance(p,cameraPosition);float W=max(.0085*sz,D*.55/h);p+=x*position.x*W-d*position.y*L;q=vec2(position.x,position.y);float e=smoothstep(.8*sz,3.2*sz,D)*(1.-smoothstep(B.x*.6,B.x*.95,D));vC=lit(p)*e*mix(.55,1.,near)*min(1.,.0085*sz/W*1.6);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'varying vec3 vC;varying vec2 q;uniform float k;void main(){float a=(1.-q.x*q.x)*smoothstep(0.,.12,q.y)*(1.-q.y*.8);gl_FragColor=vec4(vC*a*k,1.);}' }));
  drops.frustumCulled = false; drops.renderOrder = 7;
  // splashes: little crowns, over and over, each time a little to the side
  const ring = (n, wide) => { const g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(n * 3).fill(-1e5), 3), r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = R.next(); g.setAttribute('position', p); g.setAttribute('r', new T.BufferAttribute(r, 1)); p.setUsage(T.DynamicDrawUsage);
    const m = new T.Points(g, new T.ShaderMaterial({ ...GL, vertexShader: `attribute float r;uniform float t,h;varying float f;varying vec3 vC;${LIT}
float R(float x){return fract(sin(x*91.7)*4371.3);}void main(){float n=t*(2.4+r)+r*9.;f=fract(n);vec3 p=position;${wide ? 'p.xz+=(vec2(R(floor(n)+r),R(floor(n)*1.7+r))-.5)*1.1*sz;' : ''}vC=lit(p+vec3(0.,.3*sz,0.));vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.5,${wide ? '(.07+f*.19)' : '(.06+f*.17)'}*sz*h/-v.z);}`, fragmentShader: `varying float f;varying vec3 vC;uniform float k;void main(){vec2 p=(gl_PointCoord-.5)*2.;float a=0.;${wide ? 'vec2 e=p*vec2(1.,2.7);float d=length(e);a=(1.-smoothstep(.03,.2,abs(d-.74)))*.16;' : ''}vec2 j=vec2(p.x,p.y+.1);for(int i=0;i<4;i++){float an=.55+float(i)*.68;vec2 c=vec2(cos(an),-sin(an))*(.25+f*.75);c.y+=f*f*.5;a+=(1.-smoothstep(.02,.13,length(j-c)));}gl_FragColor=vec4(vC*a*(1.-f)*(1.-f)*k*1.7,1.);}` }));
    m.frustumCulled = false; m.renderOrder = 6; return m; };
  const land = ring(S, true), hit = ring(A, false), o = new T.Group(); o.add(drops, land, hit); const V = new T.Vector3();
  const take = (l, P, D, C, k) => { if (!l || !l.visible) { C.value.set(0, 0, 0); return; } l.getWorldPosition(P.value); if (D) { l.target.getWorldPosition(V); D.value.copy(V).sub(P.value).normalize(); } C.value.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * k); };
  return {
    o, u, drops, land, hit,
    get strength() { return u.k.value; }, set strength(v) { u.k.value = Math.max(0, v); o.visible = v > 0; },
    ground(spots) { const p = land.geometry.attributes.position; p.array.fill(-1e5); p.array.set(spots.slice(0, S * 3)); p.needsUpdate = true; },
    onto(at) { const p = hit.geometry.attributes.position; for (let i = 0; i < A; i++) { at(i, V.set(0, -1e5, 0)); p.setXYZ(i, V.x, V.y, V.z); } p.needsUpdate = true; },
    look(camera) { camera.getWorldDirection(u.fwd.value); },
    fit(camera, height) { u.h.value = height / (2 * Math.tan(camera.fov * Math.PI / 360)); },
    // the strengths were set for the Veil's lights. Scale them with k if the drops come out too bright or too dim
    light({ spot = null, key = null, glow = null, k = 1 } = {}) { take(spot, u.bP, u.bD, u.bC, .0021 * k); if (spot) u.bA.value.set(Math.cos(spot.angle), Math.cos(spot.angle * .55)); take(key, u.kP, u.kD, u.kC, .0016 * k); take(glow, u.aP, null, u.aC, .011 * k); },
    // dt on the game's clock. rate: how fast the game runs, 1 normally. Slow drops shrink to points so they hang instead of streaking
    update(dt, rate = 1) { u.t.value += dt; u.len.value += (rate - u.len.value) * .2; },
  };
}
