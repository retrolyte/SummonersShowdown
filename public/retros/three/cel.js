// A drawn look: flat colour, one hard-edged shadow tone, and an ink line round every piece, like an inked anime sheet.
// The colours are yours. Nothing in here belongs to one character. demo/cel/ is a small character that uses all of it.
//
//   const TONES = { cloth: ['#3f6f8f', '#274a63'], skin: ['#e0a583', '#ab6b51'], ... };       [lit, in shadow], under any names you like
//   class Model extends Figure { constructor(o) {
//     super({ rig, pieces, stuff: celStuff(TONES), surfaces: ({ size }) => createCel({ size, tones: TONES, metal: ['gold'] }), ...o });
//     inkAll(this); } }
//
// It needs a DirectionalLight, and nothing else. The first one in the scene decides where the shadow falls; its colour and strength are
// ignored. Don't draw it through cinema.js, whose grading shifts flat colours.
//
// tones   { name: [lit, shadow] }
// line    { name: how heavy its ink is }, 1 unless listed. 0 for things that are drawn on, such as seams
// ink     how thick the line is, on a figure 8 tall. inkColor: what colour
// inkCap  the widest a line may get on screen, in pixels. 3.2 keeps it fine however close you are. Use something large, like 1000, for a thick
//         sticker outline that belongs to the model and grows as you come closer
// metal   [names] that catch a hard glint, with bright edges
// shine   { name: [from, to, brightness, strength] }: a highlight. from and to are how tight it is, near 1 is tightest. HAIR is one
// plain   [names] for thin layers painted on others. They take no shadow from what they lie on, or they would turn dark all over
// glow    [names] that give their own light. heat turns them up and down, and off is what they look like at 0
// turns   { hair: 'tip' }: hair becomes the colour of tip wherever heatUp() marked it. heat scales that too
// face    { name, neck, draw(pen), x, y, head } the drawn face. See below
//
// The face is one drawing laid on the front of the head, so it stays crisp. draw(pen) is called once, and works in the model's own units:
// x across, y height. Draw it where HEAD in people.js is: eyes about y 7.25, mouth about 7.02.
//   pen.fill([[x, y], [bend x, bend y, x, y], ...], colour)      a shape. Four numbers bend once, six bend twice
//   pen.stroke(from, bend, to, width, colour, lean)              an ink stroke, thin at both ends. lean -1 to 1 moves its thickest part
//   pen.oval(x, y, across, down, colour)
//   pen.inside(shape, () => { ... })                             keeps what you draw inside a shape, such as an iris inside an eye
//   pen.both(side => { ... })                                    draws it on the right and again flipped on the left. side is 1, then -1
//   pen.g                                                        the canvas itself, for anything else
// head: where the head's joint is, less any distance the drawn head was moved. Without it, the face lands in the wrong place
import { paintShader, paintDefaults, PAINT_VERT, PAINT_FRAG, paintVary } from './paint.js';
import * as T from 'three';
import { SOFT_HEAD, softUniforms, softDefaults } from './soft.js';

const val = value => ({ value }), { hypot, sin, PI, min, max, round } = Math;
export const HAIR = [.955, .965, 1.45, .7];
export const celStuff = tones => Object.fromEntries(Object.keys(tones).map((k, i) => [k, i]));
const FACE = { name: 'face', neck: null, x: [-.45, .45], y: [6.65, 7.65], head: [0, 0, 0], tall: 2048 };

function createPen({ x, y, tall }) {
  const wide = round(tall * (x[1] - x[0]) / (y[1] - y[0])), canvas = Object.assign(document.createElement('canvas'), { width: wide, height: tall }), g = canvas.getContext('2d'), k = tall / (y[1] - y[0]);
  g.setTransform(k, 0, 0, -k, -x[0] * k, y[1] * k); g.lineCap = g.lineJoin = 'round';
  const trace = p => { g.beginPath(); g.moveTo(...p[0]); for (const q of p.slice(1)) q.length === 2 ? g.lineTo(...q) : q.length === 4 ? g.quadraticCurveTo(...q) : g.bezierCurveTo(...q); };
  const pen = { g, canvas,
    fill(p, c) { trace(p); g.closePath(); g.fillStyle = c; g.fill(); },
    oval(x, y, a, b, c) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fillStyle = c; g.fill(); },
    stroke(a, m, b, w, c, lean = 0) { const L = [], R = []; for (let i = 0; i <= 24; i++) { const t = i / 24, s = 1 - t, x = s * s * a[0] + 2 * s * t * m[0] + t * t * b[0], y = s * s * a[1] + 2 * s * t * m[1] + t * t * b[1], dx = s * (m[0] - a[0]) + t * (b[0] - m[0]), dy = s * (m[1] - a[1]) + t * (b[1] - m[1]), l = hypot(dx, dy) || 1, q = w / 2 * max(0, sin(PI * min(1, max(0, t ** (1 - lean))))) ** .6; L.push([x - dy / l * q, y + dx / l * q]); R.unshift([x + dy / l * q, y - dx / l * q]); } pen.fill([...L, ...R], c); },
    inside(p, f) { g.save(); trace(p); g.clip(); f(); g.restore(); },
    both(f) { for (const s of [1, -1]) { g.save(); g.scale(s, 1); f(s); g.restore(); } },
  };
  return pen;
}

const SKIN = `#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>`;
const VERT = `attribute float edge,ao,kind,hot;varying float vH,vE,vAO;varying vec3 vO,vN,vV,vN0,vF;flat varying float vK;uniform float uSize;uniform vec3 uHead;
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
${SOFT_HEAD}
${PAINT_VERT}
void main(){
${SKIN}
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 atW=vec4(softly((modelMatrix*vec4(transformed,1.)).xyz),1.),mvPosition=viewMatrix*atW;gl_Position=projectionMatrix*mvPosition;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
vec4 worldPosition=atW;
#endif
#include <shadowmap_vertex>
vO=position;${paintVary('position/uSize')}vN0=normal;vN=normalize(transformedNormal);vV=-mvPosition.xyz;vE=edge;vAO=ao;vH=hot;vK=kind;vec3 q=position/uSize+uHead-vec3(0.,7.3,.0);vF=normalMatrix*normalize(vec3(q.x*1.15,q.y*.45,q.z));}`;
const INK = N => `attribute vec3 out_;attribute float kind;uniform float uW,uCap,uLine[${N}];uniform vec2 uPx;
#include <common>
#include <skinning_pars_vertex>
${SOFT_HEAD}
void main(){vec3 objectNormal=out_;
#include <skinbase_vertex>
#include <skinnormal_vertex>
vec3 transformed=position;
#include <skinning_vertex>
vec4 mv=viewMatrix*vec4(softly((modelMatrix*vec4(transformed,1.)).xyz),1.);vec3 n=normalize(normalMatrix*objectNormal);float w=uLine[int(kind+.5)]*length(out_); // out_ is 1 long unless a model makes it shorter or longer, for a finer or heavier line there
float px=2.*mv.z*-1./(projectionMatrix[1][1]*uPx.y);if(projectionMatrix[3][3]>.5)px=2./(projectionMatrix[1][1]*uPx.y); // one pixel, in units, out there
float r=clamp(uW,px*.9,max(px*.9,px*uCap))*w;mv.xyz+=n*r;gl_Position=w>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`;

export function createCel({ size = 1, tones, line = {}, ink = .0135, inkCap = 3.2, inkColor = '#0d0d10', metal = [], shine = {}, plain = [], glow = [], off = '#2b2d33', turns = {}, face = null, pictures = [], pattern = '' }) {
  const names = Object.keys(tones), STUFF = celStuff(tones), N = names.length, used = [line, shine, turns].flatMap(Object.keys).concat(metal, plain, glow, Object.values(turns));
  for (const k of used) if (!(k in STUFF)) throw Error(`createCel: no tone called "${k}". Known: ${names.join(', ')}`);
  const F = face && { ...FACE, ...face }; if (F) for (const k of [F.name, F.neck]) if (k && !(k in STUFF)) throw Error(`createCel: no tone called "${k}" for the face. Known: ${names.join(', ')}`);
  const is = l => l.length ? '(' + l.map(k => `k==${STUFF[k]}`).join('||') + ')' : 'false', n = v => Number(v).toFixed(4), when = (l, code) => l.length ? `if(${is(l)}){${code}}\n` : '';
  let pic = null; if (F) { const pen = createPen(F); F.draw(pen); pic = new T.CanvasTexture(pen.canvas); pic.colorSpace = T.SRGBColorSpace; pic.anisotropy = 8; }
  const P = paintShader(pictures, STUFF);
  const col = i => names.map(k => new T.Color(tones[k][i])), U = { ...P.uniforms, uA: val(col(0)), uB: val(col(1)), uOff: val(new T.Color(off)), uHeat: val(1), uSize: val(size), uHead: val(new T.Vector3(...(F ? F.head : [0, 0, 0]))), tFace: val(pic), ...softUniforms() };
  const FRAG = `varying float vH,vE,vAO;varying vec3 vO,vN,vV,vN0,vF;flat varying float vK;uniform vec3 uA[${N}],uB[${N}],uHead,uOff;uniform float uHeat,uSize;uniform sampler2D tFace;${PAINT_FRAG}
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
${P.head}
void main(){int k=int(vK+.5);vec3 n=normalize(vN),v=normalize(vV),L=vec3(-.45,.6,.66);float sh=1.;
#if NUM_DIR_LIGHTS>0
L=directionalLights[0].direction;
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
if(receiveShadow){DirectionalLightShadow q=directionalLightShadows[0];sh=getShadow(directionalShadowMap[0],q.shadowMapSize,q.shadowBias,q.shadowRadius,vDirectionalShadowCoord[0]);}
#endif
#endif
float d=dot(n,L),lit=min(d,mix(-.3,1.,sh))-(1.-smoothstep(.0,.62,vAO))*.45;vec3 hp=vO/uSize+uHead;
${F ? `if(k==${STUFF[F.name]})lit=vN0.y<-.8&&hp.y<7.05?-1.:dot(normalize(vF),L)+.16; // lit as if it were a plain smooth shape, so nose, lips and hair never throw blotches on it\n` : ''}${F?.neck ? `if(k==${STUFF[F.neck]})lit=hp.z>.1-(hp.y-6.85)*.35?-1.:max(lit,d+.1); // the chin's shadow, always there\n` : ''}float aa=clamp(fwidth(lit),.004,.06),t=smoothstep(.1-aa,.1+aa,lit);${when(plain, 't=step(-.1,d);')}
vec3 a=uA[k],b=uB[k],h=normalize(L+v);float s=dot(n,h);
${Object.entries(turns).map(([k, to]) => when([k], `float w=vH*min(uHeat,1.);a=mix(a,uA[${STUFF[to]}]*(1.+max(uHeat-1.,0.)*.9),w);b=mix(b,uB[${STUFF[to]}]*(1.+max(uHeat-1.,0.)*1.6),w);`)).join('')}${P.body}vec3 c=mix(b,a,t);${pattern}
${when(metal, 'c=mix(c,a*1.22,t*smoothstep(.9,.91,s)*.55);c=mix(c,a*1.5,t*step(.5,vE)*.55);')}${Object.entries(shine).map(([k, [p, q, up, how]]) => when([k], `c=mix(c,min(a*${n(up)},vec3(.97)),t*smoothstep(${n(p)},${n(q)},s)*${n(how)});`)).join('')}${F ? `if(k==${STUFF[F.name]}){vec2 q=vec2((hp.x-(${n(F.x[0])}))/${n(F.x[1] - F.x[0])},(hp.y-(${n(F.y[0])}))/${n(F.y[1] - F.y[0])});if(vN0.z>.05&&hp.z>.0&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 f=texture2D(tFace,q);c=mix(c,f.rgb*mix(.82,1.,t),f.a);}}\n` : ''}${when(glow, 'c=mix(uOff,a,min(uHeat,1.))*(1.+max(uHeat-1.,0.)*.8);')}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  const material = paintDefaults(softDefaults(new T.ShaderMaterial({ lights: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...U }, vertexShader: VERT, fragmentShader: FRAG })));
  const px = val(new T.Vector2(1, 800)), VP = new T.Vector4(), uInk = val(new T.Color(inkColor));
  const pencil = softDefaults(new T.ShaderMaterial({ side: T.BackSide, uniforms: { uW: val(ink * size), uCap: val(inkCap), uLine: val(names.map(k => line[k] ?? 1)), uPx: px, uInk, uSoftC: U.uSoftC, uSoftD: U.uSoftD, uSoftK: U.uSoftK, uSoftY: U.uSoftY, uSoftN: U.uSoftN, uSoftB: U.uSoftB, uSoftI: U.uSoftI }, vertexShader: INK(N), fragmentShader: 'uniform vec3 uInk;void main(){gl_FragColor=vec4(uInk,1.);\n#include <colorspace_fragment>\n}' }));
  return { material, ink: pencil, uniforms: U, look: { pattern, glow, extras: Object.entries({ metal, plain, shine: Object.keys(shine), turns: Object.keys(turns), face: F ? [F.name] : [], pictures }).filter(([, l]) => l.length).map(([k]) => k) } /* for bake.js */, home: P.home || !!pattern, get heat() { return U.uHeat.value; }, set heat(v) { U.uHeat.value = v; },
    // gives a mesh its ink. The line is a copy turned inside out and pushed outward, so it follows every pose, bend and soft spot
    outline(mesh) { const g = mesh.geometry, done = !!g.attributes.out_; if (!done) { const P = g.attributes.position, M = g.attributes.normal, sum = new Map(), ks = [], o = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { const k = ks[i] = round(P.getX(i) * 4000) + ',' + round(P.getY(i) * 4000) + ',' + round(P.getZ(i) * 4000), s = sum.get(k) || sum.set(k, [0, 0, 0]).get(k); s[0] += M.getX(i); s[1] += M.getY(i); s[2] += M.getZ(i); }
      for (let i = 0; i < P.count; i++) { const s = sum.get(ks[i]), l = hypot(...s); if (l > .05) for (let j = 0; j < 3; j++) o[i * 3 + j] = s[j] / l; else { o[i * 3] = M.getX(i); o[i * 3 + 1] = M.getY(i); o[i * 3 + 2] = M.getZ(i); } }
      g.setAttribute('out_', new T.BufferAttribute(o, 3)); } let l; if (mesh.isSkinnedMesh) { l = new T.SkinnedMesh(g, pencil); l.bind(mesh.skeleton, mesh.bindMatrix); } else l = new T.Mesh(g, pencil);
      l.name = 'ink'; l.frustumCulled = false; l.castShadow = l.receiveShadow = false; l.onBeforeRender = r => { r.getCurrentViewport(VP); px.value.set(VP.z, VP.w); pencil.uniformsNeedUpdate = true; }; mesh.add(l); return l; },
    dispose() { material.dispose(); pencil.dispose(); pic?.dispose(); } };
}
// ink round every piece of a finished Figure. Call it once, after super(), and before createCloth(), which bends the ink along with the cloth
export const inkAll = fig => { for (const m of Object.values(fig.m).flat()) fig.surfaces.outline(m); return fig; };
