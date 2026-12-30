// What models are made of, in a plain look that suits any project: each material gets its own colour, roughness and shine,
// with fine grain, worn outside edges, darker boxed-in corners, and fire that glows. For a look of your own, pass colours
// in `looks`, or write your own material the way demo/model/look.js does.
//   const s = createSurfaces({ looks: { iron: ['#5a5552', .5, 1] } })   [colour, roughness 0 to 1, metal 0 to 1]
//   forge(pieces, STUFF, EXTRA)                  the numbers each material gets, and the extra lines shell() draws
//   new THREE.Mesh(geometry, s.material);        needs scene.environment, or the metals go black
//   s.heat = 1;                                  every burning thing at once: 0 out, 1 as drawn, 2 furious
//   s.glow([[x, y, z, strength], ...])           soft light hanging over spots that burn. strength is about .05 to 1
// Figure makes one of these for you unless it is given another.
import * as T from 'three';
import { makeSheets } from './kit.js';
import { SOFT_HEAD, softUniforms, softDefaults } from './soft.js';
import { paintShader, paintDefaults, PAINT_VERT, PAINT_FRAG, paintVary } from './paint.js';

export const STUFF = { iron: 0, bronze: 1, leather: 2, skin: 3, bone: 4, cloth: 5, fire: 6, stone: 7, horn: 8, chain: 9, claw: 10 };
// what shell() leaves for the shader. ln: distance to the rim (plus 1), nearest ridge and nearest groove (plus 2). hot: how close to something burning (plus 2 on plates with a burning line)
export const EXTRA = { ln: 3, hot: 1 };

// [colour, roughness, metal]. Plain, middle-of-the-road versions of each, so nothing belongs to one game
export const LOOKS = {
  iron: ['#8d9096', .42, 1], bronze: ['#b08657', .38, 1], leather: ['#6b5240', .68, 0], skin: ['#c59a82', .55, 0],
  bone: ['#d9d2c3', .5, 0], cloth: ['#5e5a56', .92, 0], fire: ['#ff7a2e', 1, 0], stone: ['#86827d', .86, 0],
  horn: ['#53463c', .44, 0], chain: ['#7f8288', .38, 1], claw: ['#403a36', .4, 0],
};
const N = Object.keys(STUFF).length;

const VERT = { head: 'attribute float edge,pid,ao,kind,hot;varying vec3 vO,vN0;varying float vE,vP,vAO,vH;flat varying float vK;', body: size => `vO=position/${size.toFixed(4)};vN0=normal;vE=edge;vP=pid;vAO=ao;vK=kind;vH=hot;` };
const FRAG = `varying vec3 vO,vN0;varying float vE,vP,vAO,vH;flat varying float vK;uniform sampler2D tA;uniform vec3 uC[${N}];uniform vec2 uR[${N}];uniform float uHeat;float RG,MT;vec3 EM=vec3(0.);
vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}`;
const COLOUR = `{int k=int(clamp(vK+.5,0.,${N - 1}.));vec3 w=pow(abs(normalize(vN0)),vec3(6.));w/=w.x+w.y+w.z;vec3 q=vO+vec3(vP*.371,vP*.713,vP*.137);
 vec4 a=tri(tA,q*.85,w),b=tri(tA,q*3.7,w);float grain=a.r*.5+b.g*.5,e=max(vE,0.)*smoothstep(.3,.6,b.r*.5+a.a*.5+vE*.12),cut=max(-vE,0.);
 vec3 c=uC[k]*(.86+.28*grain)*(.94+.12*fract(vP*.618));RG=clamp(uR[k].x+(b.g-.5)*.16,.04,1.);MT=uR[k].y;
 c=mix(c,min(c*1.45+.04,vec3(1.)),e*(.35+.25*MT));RG=mix(RG,RG*.7,e*MT);c*=1.-cut*.6;
 if(k==${STUFF.fire}){EM=c*3.;c=vec3(0.);RG=1.;MT=0.;}
 float hh=vH>1.5?vH-2.:0.;EM+=uC[${STUFF.fire}]*2.*smoothstep(.4,.9,hh)*(.6+.5*b.r);c*=1.-smoothstep(.2,.6,hh)*.7;
 EM*=uHeat;c*=mix(.3,1.,smoothstep(0.,.75,vAO));diffuseColor.rgb=c;}`;
const SHADE = '{float o=mix(.1,1.,vAO);reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o*smoothstep(.02,.6,vAO);reflectedLight.directDiffuse*=mix(.4,1.,vAO);reflectedLight.directSpecular*=mix(.15,1.,smoothstep(0.,.6,vAO));}';

// size: how much the finished geometry was scaled up after it was drawn, so the grain stays in proportion
// soft: true lets createSoft() in soft.js bend it. Its shadows keep the unbent shape
// pictures: drawings laid over the body, see paint.js. Colour painted on the points with paint() shows with or without them
export function createSurfaces({ size = 1, looks = {}, soft = false, pictures = [] } = {}) {
  for (const k in looks) if (!(k in STUFF)) throw Error(`createSurfaces: no material called "${k}". Known: ${Object.keys(STUFF).join(', ')}`);
  const all = { ...LOOKS, ...looks }, names = Object.keys(STUFF).sort((a, b) => STUFF[a] - STUFF[b]);
  const U = { tA: { value: makeSheets()[0] }, uHeat: { value: 1 }, uC: { value: names.map(k => new T.Color(all[k][0])) }, uR: { value: names.map(k => new T.Vector2(all[k][1], all[k][2])) }, ...(soft ? softUniforms() : {}) }, P = paintShader(pictures, STUFF); Object.assign(U, P.uniforms);
  const material = new T.MeshStandardMaterial(), key = 'retros-surfaces-' + size + '-' + JSON.stringify(looks) + (soft ? '-soft' : '') + (pictures.length ? '-' + JSON.stringify(pictures.map(p => [p.on, p.lay.kind, p.dark])) : ''); if (soft) softDefaults(material); paintDefaults(material);
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT.head + PAINT_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT.body(size) + paintVary('vO'));
    if (soft) s.vertexShader = s.vertexShader.replace('void main() {', SOFT_HEAD + '\nvoid main() {').replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(softly((modelMatrix*vec4(transformed,1.)).xyz),1.);gl_Position=projectionMatrix*mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG + PAINT_FRAG + P.head).replace('#include <color_fragment>', COLOUR.replace('vec3 c=uC[k]*', 'vec3 c0=uC[k];{vec3 a=c0,b=a*.5;' + P.body + 'c0=a;}vec3 c=c0*'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=RG;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=MT;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=EM;').replace('#include <aomap_fragment>', SHADE);
  };
  material.customProgramCacheKey = () => key;
  // the glow's size is in world units, whatever the camera
  const VP = new T.Vector4(), haze = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uHeat: U.uHeat, uH: { value: 800 }, uC: { value: U.uC.value[STUFF.fire] } },
    vertexShader: 'attribute float k;varying float vk;uniform float uH;void main(){vk=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=.2*uH*projectionMatrix[1][1]/gl_Position.w;}',
    fragmentShader: 'varying float vk;uniform float uHeat;uniform vec3 uC;void main(){float d=length(gl_PointCoord-.5)*2.,g=exp(-d*d*4.5)-.011;if(g<=0.)discard;gl_FragColor=vec4(uC*g*vk*uHeat*.05,1.);}' });
  return { home: P.home,
    material, uniforms: U, get heat() { return U.uHeat.value; }, set heat(v) { U.uHeat.value = v; },
    glow(points) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(points.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('k', new T.Float32BufferAttribute(points.map(p => p[3] ?? .3), 1)); const m = new T.Points(g, haze); m.frustumCulled = false; m.onBeforeRender = r => { r.getCurrentViewport(VP); haze.uniforms.uH.value = VP.w; }; return m; },
    dispose() { material.dispose(); haze.dispose(); },
  };
}
