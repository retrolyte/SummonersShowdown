// His colours and painted light. The base is createCel() in retros/three/cel.js; PATTERN turns its flat tones into the sheet's soft brushwork.
import { createCel, celStuff } from 'retros/three/cel.js';
// [lit, in shadow], picked off the sheet
export const TONES = {
  hide: ['#51663f', '#1f2619'], yellow: ['#dcc546', '#75641c'], web: ['#dcb52c', '#765a18'], spot: ['#cf9440', '#7a4f20'], crease: ['#2a331f', '#171d11'], fold: ['#917a2a', '#4a3f18'],
  eye: ['#f0aa18', '#a8640f'], iris: ['#8a3a0a', '#4a1c05'], pupil: ['#160d08', '#0d0705'], glint: ['#fff6e2', '#e8d8b8'], tongue: ['#b9314d', '#6a1628'], mouth: ['#5a141a', '#2c090d'], gum: ['#5a141a', '#2c090d'],
  strap: ['#4f3324', '#21130d'], wood: ['#b4844f', '#573820'], roll: ['#6f4a2e', '#33200f'], pend: ['#a9653b', '#51281a'], groove: ['#4a2314', '#2a130a'], band: ['#40352a', '#17120d'], skirt: ['#5e5230', '#231d11'], under: ['#40371c', '#1a160b'],
  rope: ['#9b6f49', '#46291a'], twine: ['#caa06c', '#6c4a2e'], slime: ['#ccd42a', '#8a9318'], ink: ['#12160d', '#12160d'],
};
const rough = ['slime', 'eye', 'tongue', 'glint'];
export const LOOKS = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, [lit, rough.includes(k) ? .25 : .8, 0]]));
export const STUFF = celStuff(TONES);
const any = l => '(' + l.map(n => `k==${STUFF[n]}`).join('||') + ')';
// soft light in place of the hard cel edge, a light rim, wet shine, and grain along wood and rope. Everything here only changes c
const PATTERN = `
{vec3 M=normalize(L*.6+v*.42+vec3(-.22,.16,0.));float e=dot(n,M),ao=smoothstep(.1,.85,vAO);
c=mix(b,a,smoothstep(-.05,.78,e)*mix(.72,1.,ao));
if(${any(['hide', 'yellow', 'web', 'spot'])}){c+=a*.24*smoothstep(.7,.98,e)*ao;c*=mix(1.,.86,smoothstep(-.1,-.8,n.y));}
float r=1.-max(dot(n,v),0.);if(k!=${STUFF.ink}&&k!=${STUFF.eye})c+=a*.3*smoothstep(.6,.95,r)*smoothstep(-.1,.7,n.y);
if(${any(['wood', 'pend', 'rope', 'twine', 'roll'])}&&vMark.w>.5){float g=vMark.x*vMark.z,q=abs(fract(g+.12*sin(vMark.y*9.+vMark.z*3.))-.5)*2.,w=fwidth(g)*2.;c=mix(c,b*1.1,(1.-smoothstep(.16-w,.16+w,q))*.55*smoothstep(1.2,.3,w));}
if(${any(['slime', 'tongue', 'eye'])}){vec3 h2=normalize(M+v);float g=dot(n,h2);c=mix(c,a*1.12,smoothstep(.2,.7,e)*.5);if(k!=${STUFF.eye})c=mix(c,vec3(1.,1.,.86),smoothstep(.955,.99,g)*.6);}
if(k==${STUFF.tongue}&&vMark.w>.5)c=mix(c,b,(1.-smoothstep(.05,.13,abs(vMark.x)))*step(0.,vMark.z)*smoothstep(.96,.8,vMark.y)*.75);
if(k==${STUFF.slime})c=mix(c,a,.45);}`;
export const createLook = ({ size }) => createCel({ size, tones: TONES, ink: .0075, inkCap: 2.4, inkColor: '#12160d', line: { ink: 0, fold: 0, slime: .5, glint: 0 }, pattern: PATTERN });
