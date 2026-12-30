// Her colours, drawn face and painted light. The base is createCel() in retros/three/cel.js; PATTERN turns its flat tones into the sheet's soft brushwork.
import { createCel, celStuff } from 'retros/three/cel.js';
// [lit, in shadow], picked off the sheet
export const TONES = {
  suit: ['#3a2530', '#190f15'], seam: ['#1a1016', '#110a0e'], sleeve: ['#55293f', '#260f1c'], plum: ['#5d3449', '#2a1622'], wine: ['#7a213c', '#360f1e'], lining: ['#5c1730', '#270914'], cream: ['#e8c0b0', '#a5776d'], panel: ['#432a39', '#1d1219'], under: ['#39212e', '#170d13'],
  gold: ['#dc9e66', '#7d4b30'], bronze: ['#9a6342', '#4b2c20'], belt: ['#5a3530', '#291716'], brace: ['#5f3d2e', '#2a1915'], gem: ['#ff8d1e', '#e05a0c'], fire: ['#ffd650', '#ffab2a'], ember: ['#8e2f10', '#4a1508'], rune: ['#b970f0', '#9350d0'],
  skin: ['#c66f4a', '#703422'], face: ['#c66f4a', '#703422'], inner: ['#8e4429', '#5c2819'], fold: ['#6a2f1e', '#4a2015'], white: ['#e2c4ba', '#9c7874'], glove: ['#3a2630', '#1a1015'], boot: ['#55304a', '#27141f'], heel: ['#4a2c28', '#211312'],
  hair: ['#e3c4bc', '#956d6b'], under_: ['#8f6c6a', '#5f4547'], ink: ['#170d12', '#170d12'],
};
const metal = ['gold', 'bronze'];
export const LOOKS = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, [lit, metal.includes(k) ? .4 : .8, metal.includes(k) ? .6 : 0]]));
export const STUFF = celStuff(TONES);
const K = '#1a0d10', k = n => `k==${STUFF[n]}`, any = l => '(' + l.map(k).join('||') + ')';

function draw(pen) {
  const g = pen.g, soft = (x, y, r, c, c0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c0); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  pen.both(() => soft(.24, 7.05, .14, 'rgba(176,62,40,.4)', 'rgba(176,62,40,0)'));
  pen.both(side => { g.save(); g.translate(0, 7.215); g.scale(1, .82); g.translate(0, -7.215);
    pen.fill([[.05, 7.235], [.1, 7.35, .22, 7.372], [.33, 7.385, .4, 7.35], [.3, 7.3, .2, 7.29], [.12, 7.27, .05, 7.235]], '#74301f'); // lid
    const eye = [[.072, 7.155], [.12, 7.25, .2, 7.27], [.27, 7.285, .325, 7.265], [.305, 7.195, .235, 7.155], [.17, 7.135, .072, 7.155]];
    pen.fill(eye, '#efe4fb');
    pen.inside(eye, () => { soft(.2, 7.21, .1, 'rgba(178,110,240,.95)', 'rgba(210,170,250,0)'); pen.oval(.2, 7.212, .056, .062, '#9a55d8'); pen.oval(.2, 7.2, .046, .046, '#c48cf4'); pen.oval(.2, 7.19, .032, .026, '#ecd6ff'); pen.oval(.2, 7.22, .017, .03, '#5a2596'); pen.fill([[.05, 7.27], [.2, 7.258, .34, 7.27], [.34, 7.33], [.05, 7.33]], 'rgba(70,24,80,.45)'); });
    pen.oval(.2 - side * .024, 7.24, .014, .014, '#ffffff');
    pen.fill([[.056, 7.14], [.1, 7.262, .19, 7.3], [.29, 7.33, .415, 7.352], [.365, 7.3, .338, 7.25], [.315, 7.185, .24, 7.142], [.3, 7.195, .312, 7.258], [.27, 7.27, .2, 7.252], [.13, 7.232, .056, 7.14]], K);
    pen.stroke([.07, 7.148], [.17, 7.12], [.255, 7.15], .014, K);
    g.restore();
    pen.fill([[.055, 7.275], [.052, 7.34], [.17, 7.4, .275, 7.462], [.325, 7.446, .37, 7.386], [.325, 7.408, .275, 7.402], [.17, 7.355, .055, 7.275]], K); // brow
    pen.stroke([.03, 7.022], [.062, 7.004], [.07, 7.04], .012, '#5f281a', .2);
  });
  pen.fill([[-.062, 7.038], [0, 7.055, .062, 7.038], [.05, 7.0, 0, 6.985], [-.05, 7.0, -.062, 7.038]], '#8a3f28'); pen.both(() => pen.oval(.032, 7.012, .016, .009, '#4a1d14'));
  pen.fill([[-.11, 6.915], [-.06, 6.95, -.028, 6.966], [0, 6.952, .028, 6.966], [.06, 6.95, .11, 6.915], [0, 6.905, -.11, 6.915]], '#4e1218');
  pen.fill([[-.092, 6.912], [0, 6.905, .092, 6.912], [.055, 6.848, 0, 6.848], [-.055, 6.848, -.092, 6.912]], '#7c2426'); pen.oval(0, 6.885, .035, .01, '#a84a44');
  pen.stroke([-.13, 6.924], [0, 6.895], [.13, 6.924], .012, '#210a0c'); pen.stroke([-.045, 6.832], [0, 6.823], [.045, 6.832], .008, '#8a3f28');
  // the mark on her brow
  const dia = (a, b, c) => pen.fill([[0, 7.45 + b], [a * .25, 7.45 + b * .3, a, 7.45], [a * .25, 7.45 - b * .3, 0, 7.45 - b], [-a * .25, 7.45 - b * .3, -a, 7.45], [-a * .25, 7.45 + b * .3, 0, 7.45 + b]], c); dia(.044, .092, '#ffb83a'); dia(.024, .052, '#d8480e');
}
// soft light: a broad ramp in place of the hard cel edge, a cooler rim, and brighter metal. uHeat (him.heat) is how strongly her magic burns. Everything here only changes c
const PATTERN = `
{vec3 M=normalize(L*.5+v*.55+vec3(-.3,.12,0.));float e=dot(n,M),ao=smoothstep(.1,.85,vAO);
if(k==${STUFF.face}){e=vN0.y<-.75?.05:mix(dot(normalize(vF),M),e,.25)+.12;ao=1.;}
if(${k('hair')})e=mix(e,dot(normalize(vF),M),vHome.y>6.7?.3:0.);
c=mix(b,a,smoothstep(.05,.8,e)*mix(.6,1.,ao));
if(${any(['plum', 'sleeve', 'panel', 'wine', 'boot', 'suit', 'glove', 'cream', 'white'])})c+=a*.22*smoothstep(.72,.98,e)*ao;
float r=1.-max(dot(n,v),0.);if(k!=${STUFF.face}&&k!=${STUFF.ink}&&k!=${STUFF.hair}&&k!=${STUFF.ember}&&k!=${STUFF.gem}&&k!=${STUFF.fire})c+=a*.3*smoothstep(.6,.95,r)*smoothstep(-.1,.7,n.y);
if(${any(['gold', 'bronze'])}){vec3 h2=normalize(M+v);float g=dot(n,h2);c=mix(c,a*1.35,smoothstep(.93,.985,g)*.8);c=mix(c,b*.8,smoothstep(.55,.2,e)*.5);}
if(${k('hair')}&&vMark.w>.5){float x=vMark.x,w=max(fwidth(x),.001),y=vMark.y;c=mix(c,b*1.05,(1.-smoothstep(-.2-w,-.2+w,x+.3*sin(y*3.)))*.68);c=mix(c,a*1.1,smoothstep(.16,.16-w*2.,abs(x-.38))*smoothstep(.12,.4,y)*smoothstep(.9,.6,y)*.5);c=mix(c,b*.72,smoothstep(.93-w,.97,abs(x))*.8);float st=abs(fract(x*1.7+.25*sin(y*4.)+.1)-.5);c=mix(c,b,.6*smoothstep(.455-w*1.7,.5,st)*smoothstep(.02,.2,y)*smoothstep(1.,.75,y)*smoothstep(.2,.06,w));}
if(${any(['gem', 'fire', 'rune', 'ember'])}){float q=uHeat;c=a;if(${k('ember')}){vec2 s=n.xy;float R=length(s),A=atan(s.y,s.x),w=smoothstep(.35,.8,sin(A*2.+R*8.)*.5+.5);vec3 hot=mix(vec3(1.,.3,.02),vec3(1.,.78,.2),max(w*smoothstep(.72,.3,R),smoothstep(.16,.04,R)));c=mix(a,hot,smoothstep(.98,.5,R));c=mix(c,vec3(1.,.9,.6),smoothstep(.12,.05,length(s-vec2(-.42,.5)))*.6);}c*=mix(.32,1.,min(q,1.));c+=a*max(q-1.,0.)*.7;}
if(${k('skin')}&&vHome.y>6.4&&vHome.y<6.95){c=mix(c,b,smoothstep(6.7,6.76,vHome.y)*.7);}}`;

export const createLook = ({ size, head }) => createCel({ size, tones: TONES, ink: .0065, inkCap: 2.2, inkColor: '#1b0e14', line: { ink: 0, seam: 0, fold: 0, inner: .5, under_: .5, rune: 0, fire: 0 }, pattern: PATTERN,
  face: { name: 'face', head, x: [-.45, .45], y: [6.65, 7.65], draw } });
