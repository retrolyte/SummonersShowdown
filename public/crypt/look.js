// Crypt's colours and painted light. The base is createCel() in retros/three/cel.js; PATTERN turns its flat tones into the sheet's soft brushwork.
import { createCel, celStuff } from 'retros/three/cel.js';
// [lit, in shadow], picked off the sheet
export const TONES = {
  bone: ['#e6b78e', '#84543f'], tooth: ['#f2dcb8', '#a97f60'], groove: ['#8a5843', '#56352b'], hollow: ['#1c1417', '#0d090b'], hat: ['#43353a', '#1c1417'], teal: ['#2f5e60', '#13292f'], coat: ['#3d3543', '#1a161e'], lining: ['#211a22', '#110d12'], trim: ['#8a624e', '#4a3029'], worn: ['#735549', '#3b2928'], vest: ['#3b2c2e', '#1d1516'], pants: ['#4c3c3f', '#221a1d'], patch: ['#66524f', '#33272a'],
  leather: ['#5f3e33', '#2b1b18'], hide: ['#46332f', '#211716'], strap: ['#46514e', '#222b2a'], gold: ['#b07743', '#4d2d1c'], iron: ['#5b4642', '#251a1b'], sole: ['#30262a', '#161012'], glass: ['#30585a', '#122a30'], soul: ['#23a9ad', '#0b3f4c'], flame: ['#4fe9e2', '#23aeb6'], spark: ['#d6fffa', '#a8f6ef'], seam: ['#241a21', '#120d11'], ink: ['#120c0f', '#120c0f'],
};
const metal = ['gold', 'iron'];
export const LOOKS = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, [lit, metal.includes(k) ? .4 : .8, metal.includes(k) ? .6 : 0]]));
export const STUFF = celStuff(TONES);
const k = n => `k==${STUFF[n]}`, any = l => '(' + l.map(k).join('||') + ')';

// soft light: a broad ramp in place of the hard cel edge, a cooler rim, and brighter metal. uHeat (him.heat) is how strongly his fire burns. Everything here only changes c
const PATTERN = `
{vec3 M=normalize(L*.5+v*.55+vec3(-.3,.12,0.));float e=dot(n,M),ao=smoothstep(.1,.85,vAO);
c=mix(b,a,smoothstep(.05,.8,e)*mix(.6,1.,ao));
if(${any(['coat', 'hat', 'teal', 'leather', 'hide', 'pants', 'patch', 'vest'])})c+=a*.18*smoothstep(.72,.98,e)*ao;
float r=1.-max(dot(n,v),0.);if(k!=${STUFF.ink}&&k!=${STUFF.hollow}&&k!=${STUFF.soul}&&k!=${STUFF.flame}&&k!=${STUFF.spark})c+=a*.3*smoothstep(.6,.95,r)*smoothstep(-.1,.7,n.y);
if(${any(['gold', 'iron'])}){vec3 h2=normalize(M+v);float g=dot(n,h2);c=mix(c,a*1.35,smoothstep(.93,.985,g)*.8);c=mix(c,b*.8,smoothstep(.55,.2,e)*.5);}
if(${any(['bone', 'tooth'])}){c=mix(c,vec3(1.,.9,.74),smoothstep(.86,.99,e)*.55*ao);c=mix(c,b*.8,smoothstep(.45,.0,ao)*.2);}
if(${any(['soul', 'flame', 'spark'])}){float q=uHeat;c=mix(vec3(.8,1.,.98),a,smoothstep(.0,.45,1.-max(dot(n,v),0.)));if(${k('soul')}){c=mix(b,a,smoothstep(-.1,.8,e));c+=vec3(.2,.6,.6)*smoothstep(.75,1.,1.-r)*.5;c=mix(c,vec3(.85,1.,1.),smoothstep(.95,.985,dot(n,normalize(M+v)))*.7);}c*=mix(.25,1.,min(q,1.));c+=a*max(q-1.,0.)*.7;}
}`;

export const createLook = ({ size }) => createCel({ size, tones: TONES, ink: .0095, inkCap: 2.6, inkColor: '#150e11', line: { ink: 0, seam: 0, groove: 0, flame: 0, spark: 0, tooth: .6 }, pattern: PATTERN });
