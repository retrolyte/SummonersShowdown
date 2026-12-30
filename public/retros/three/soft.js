// Soft spots: parts of a figure that lag, swing, settle and flatten. Two kinds: weight that bulges, like flesh, a full pouch or
// a slime, and things that hang from a root and keep their length, like hair, a scarf or a tail. Not a fluid and not a
// mesh solver: each spot is one spring, and the skin and clothes over it follow by how near they are. Cheap enough for a crowd.
// For something built from joints, such as a chain or a tail in links, use createChain() in motion.js instead. This is for one mesh with no hinges.
//
//   const soft = createSoft(fig, { spots: { belly: { joint: 'hips', at: [0, 4.6, .4], r: .5 } }, pieces: ['suit', 'vest'] });
//   every frame, after posing and settle():   soft.update(dt)
//   soft.amount = 1;      0 firm, 1 natural, 2 very loose
//   soft.rest = y;        something level to sit or lie on, at this height. null for nothing
//   soft.kick('belly', [0, 3, 0]);   a shove, for a hit or a landing
//   soft.gravity = 1;     how heavy everything is: 0 floats, 1 as on Earth, 2 twice that
//   soft.down = [0, -1, 0];   which way it pulls, in the world
//   soft.reset();         after a teleport or a cut
//
// A spot:  joint   what it hangs from
//          at, r   its middle and reach on the standing figure, in the model's own units. r is a number or [x, y, z]
//          feel    [stiffness, damping], as in RetrOS's FEEL. Lower is slower and looser
//          sag     how far its weight pulls it. Tipping the body over moves it from hanging one way to hanging another
//          drawn   how much of that pull is in the shape as drawn: 1 (as it comes) for all of it, so it stands exactly as drawn.
//                  Less for a shape drawn held up, such as flesh drawn firm and high: it settles by the rest, sag * (1 - drawn), before limit
//          limit   the furthest it ever moves
//          splay   [direction, how much]: where it spreads when it is pressed against its wall, such as a belly when lying down
// Add root and it hangs instead of bulging:
//          root    where it is fastened. It bends round this and never stretches. at is then the middle of its weight
//          weight  (x, y, z) => 0 to 1, how loose each point is: 0 at the root, 1 at the tip. Works for either kind, in place of r
//          wall    [direction, how far]: the way out from the body, and how far it may swing in the other way. Keeps hair out of a back
//          pieces  only these, in place of the list for the whole figure
// wall works for weight that bulges too: the body it is pressed against when it swings that way.
//
// So that weight rests on the body and never sinks into it, give createSoft() the solid part behind it, one for the figure:
//   rest_on: { joint: 'torso', a: [0, 5, .1], b: [0, 6, 0], r: [.55, .45] }     an oval post from a to b, r wide and deep
// A spot slides down over the post and stays outside it. Nothing changes where a spot was already inside it as drawn.
// The material has to know about it: put SOFT_HEAD at the top of the vertex shader, call softly(p) on the point in the world,
// and give it soft's uniforms. createCel() does already, and createSurfaces({ soft: true }) does it for the plain look.
import * as T from 'three';
import { Spring3, calmMotion } from '../motion.js';

export const MAX = 8;
export const SOFT_HEAD = `attribute vec4 soft,soft2;uniform vec3 uSoftC[${MAX}],uSoftD[${MAX}];uniform float uSoftK[${MAX}],uSoftY,uSoftN;uniform mat4 uSoftB,uSoftI;
vec3 softly(vec3 p){vec3 o=p;float all=0.;float W[${MAX}];for(int i=0;i<4;i++){W[i]=soft[i];W[i+4]=soft2[i];}
for(int i=0;i<${MAX};i++){float w=W[i];if(w<=0.)continue;vec3 d=uSoftD[i];float l=length(d);
if(uSoftK[i]>.5){vec3 q=p-uSoftC[i];float len_=length(q);q+=w*d;p=uSoftC[i]+q*(len_/max(length(q),1e-4));continue;} // hangs: swings round its root and keeps its length
all+=w;vec3 q=o-uSoftC[i];p+=w*d;
if(l>1e-5){vec3 n=d/l,a=dot(q,n)*n;float s=1.+min(l*1.1,.22);p+=w*((s-1.)*a+(1./sqrt(s)-1.)*(q-a));}} // longer along the pull, thinner across it, so it keeps its size
if(all>0.&&p.y<uSoftY){float k=smoothstep(0.,.22,all),deep=(uSoftY-p.y)*k;vec3 c=vec3(0.);for(int i=0;i<${MAX};i++)if(uSoftK[i]<.5)c+=uSoftC[i]*W[i]/all;vec2 away=p.xz-c.xz;p.xz+=away/max(length(away),.05)*min(deep,.2)*.5;p.y+=deep*.97;} // pressed flat, and spread sideways
if(uSoftN>.5&&all>0.){vec3 c=(uSoftB*vec4(p,1.)).xyz,c0=(uSoftB*vec4(o,1.)).xyz;float r=length(c.xz),r0=length(c0.xz),keep=r0<1.?r0:1.+min(r0-1.,.3)*.25;if(abs(c.y)<1.&&r<keep&&r>1e-4){c.xz*=mix(1.,keep/r,smoothstep(1.,.8,abs(c.y)));p=(uSoftI*vec4(c,1.)).xyz;}} // out of the body it rests on. Layers keep their order
return p;}`;
export const softUniforms = () => ({ uSoftC: { value: Array.from({ length: MAX }, () => new T.Vector3()) }, uSoftD: { value: Array.from({ length: MAX }, () => new T.Vector3()) }, uSoftK: { value: new Array(MAX).fill(0) }, uSoftY: { value: -1e4 }, uSoftN: { value: 0 }, uSoftB: { value: new T.Matrix4() }, uSoftI: { value: new T.Matrix4() } });
// meshes with no soft spots are given no numbers, and WebGL would read those as (0, 0, 0, 1)
export const softDefaults = m => { m.defaultAttributeValues = { ...m.defaultAttributeValues, soft: [0, 0, 0, 0], soft2: [0, 0, 0, 0] }; return m; };

const P = new T.Vector3(), Q = new T.Quaternion(), R0 = new T.Vector3(), OUT = new T.Vector3(), DOWN = new T.Vector3(0, -1, 0), G = new T.Vector3(), LEAN = new T.Vector3();
export function createSoft(fig, { spots, pieces, uniforms = fig.surfaces.uniforms, size = fig.size ?? 1, amount = 1, gravity = 1, down = [0, -1, 0], rest_on = null, calm = calmMotion() }) {
  const names = Object.keys(spots); if (names.length > MAX) throw Error(`createSoft: ${names.length} spots, but a figure can have ${MAX}`);
  const list = names.map((name, i) => { const { joint, at, r = .3, feel = [190, 13], sag = .05, limit = .1, root = null, weight = null, wall = null, drawn = 1, splay = null, pieces: only = pieces } = spots[name], j = fig.j[joint], here = p => new T.Vector3(...p).multiplyScalar(size).sub(new T.Vector3(...fig.where[joint])); if (!j) throw Error(`createSoft: ${name} is on ${joint}, which is not a joint`); return { name, i, j, at, r: Array.isArray(r) ? r : [r, r, r], feel, sag, limit, weight, only, drawn, splay: splay && [new T.Vector3(...splay[0]).normalize(), splay[1]], wall: wall && [new T.Vector3(...wall[0]).normalize(), wall[1] * size], root: root && here(root), local: here(at), s: new Spring3(), was: null, v: [0, 0, 0] }; });
  // how much each corner of the skin and clothes belongs to each spot
  for (const piece of new Set(list.flatMap(q => q.only))) for (const mesh of fig.m[piece] || []) { const A = mesh.geometry.attributes.position, W = [new Float32Array(A.count * 4), new Float32Array(A.count * 4)], o = mesh.isSkinnedMesh ? [0, 0, 0] : fig.where[mesh.parent.name], mine = list.filter(q => q.only.includes(piece));
    for (let n = 0; n < A.count; n++) { const x = (A.getX(n) + o[0]) / size, y = (A.getY(n) + o[1]) / size, z = (A.getZ(n) + o[2]) / size; for (const { i, at, r, weight } of mine) { const d = ((x - at[0]) / r[0]) ** 2 + ((y - at[1]) / r[1]) ** 2 + ((z - at[2]) / r[2]) ** 2; W[i >> 2][n * 4 + (i & 3)] = weight ? weight(x, y, z) : d < 1 ? (1 - d) ** 2 : 0; } }
    W.forEach((w, h) => { if (w.some(Boolean)) mesh.geometry.setAttribute(h ? 'soft2' : 'soft', new T.BufferAttribute(w, 4)); }); }
  for (const q of list) uniforms.uSoftK.value[q.i] = q.root ? 1 : 0;
  // the post the weight rests on, as a matrix that makes it a unit cylinder: y from -1 to 1 along it, 1 away from the middle at its surface
  let post = null; if (rest_on) { const { joint, a, b, r } = rest_on, j = fig.j[joint]; if (!j) throw Error(`createSoft: rest_on is on ${joint}, which is not a joint`); const A = new T.Vector3(...a).multiplyScalar(size), B = new T.Vector3(...b).multiplyScalar(size), Y = B.clone().sub(A), X = new T.Vector3(1, 0, 0); X.addScaledVector(Y, -X.dot(Y) / Y.lengthSq()).normalize(); const Z = X.clone().cross(Y).normalize();
    post = { j, m: new T.Matrix4().makeBasis(X.multiplyScalar(r[0] * size), Y.multiplyScalar(.5), Z.multiplyScalar(r[1] * size)).setPosition(A.add(B).multiplyScalar(.5).sub(new T.Vector3(...fig.where[joint]))) }; }
  if (uniforms.uSoftN) uniforms.uSoftN.value = post ? 1 : 0;
  const soft = {
    amount, gravity, down: [...down], rest: null, spots: Object.fromEntries(list.map(q => [q.name, q])),
    kick(name, d, k = 1) { soft.spots[name].s.kick(d, k); return soft; },
    reset() { for (const q of list) { q.s.snap([0, 0, 0]); q.was = null; q.v = [0, 0, 0]; } return soft; },
    update(dt) { if (!(dt > 0)) return soft; const amt = soft.amount * (calm ? .4 : 1), k = size; fig.g.updateWorldMatrix(true, true); uniforms.uSoftY.value = soft.rest ?? -1e4;
      if (post) uniforms.uSoftB.value.copy(uniforms.uSoftI.value.multiplyMatrices(post.j.matrixWorld, post.m)).invert(); LEAN.set(...soft.down).normalize().multiplyScalar(soft.gravity);
      for (const q of list) { q.j.localToWorld(P.copy(q.local)); q.j.getWorldQuaternion(Q); const now = P.toArray();
        if (q.was) { const v = now.map((x, i) => (x - q.was[i]) / dt), jump = Math.hypot(...now.map((x, i) => x - q.was[i])); if (jump > 1.5 * k) { q.s.snap([0, 0, 0]); q.v = [0, 0, 0]; } else { q.s.kick(v.map((x, i) => q.v[i] - x), .7); q.v = v; } } // it keeps going the way it was: only changes of speed show
        q.was = now; G.copy(LEAN).addScaledVector(OUT.copy(DOWN).applyQuaternion(Q), -q.drawn).multiplyScalar(q.sag * k); // the difference between its weight now and the weight already in the drawing
        q.s.to([G.x, G.y, G.z], q.feel[0], q.feel[1], dt); const l = Math.hypot(...q.s.x) * amt, lim = q.limit * k * Math.max(amt, .001), g = l > 1e-7 ? lim * Math.tanh(l / lim) / l * amt : 0; // eases into its limit, never hits it
        const D_ = uniforms.uSoftD.value[q.i].fromArray(q.s.x).multiplyScalar(g);
        if (q.wall) { OUT.copy(q.wall[0]).applyQuaternion(Q); const into = D_.dot(OUT), far = q.wall[1]; if (into < 0) { D_.addScaledVector(OUT, -into - far * Math.tanh(-into / far)); if (q.splay) D_.addScaledVector(OUT.copy(q.splay[0]).applyQuaternion(Q), -into * q.splay[1]); } }
        uniforms.uSoftC.value[q.i].copy(q.root ? q.j.localToWorld(R0.copy(q.root)) : P); }
      return soft; },
  };
  return soft;
}
