// Her colours, drawn face and painted light. The base is createCel() in retros/three/cel.js; PATTERN turns its flat tones into the sheet's soft brushwork.
import { createCel, celStuff } from 'retros/three/cel.js';
// [lit, in shadow], picked off the sheet
export const TONES = {
  suit: ['#402a2c', '#1c1113'], seam: ['#1c1113', '#120a0c'], glove: ['#402b2c', '#1b1113'], skin: ['#e28a55', '#8a4227'], face: ['#e28a55', '#8a4227'], inner: ['#a9552f', '#7a3820'], fold: ['#7d3a22', '#5a2817'],
  plate: ['#644649', '#2f1f24'], dark: ['#4b373a', '#251a1d'], lining: ['#2a0c10', '#17070a'], red: ['#8c1727', '#3f0a13'], reddark: ['#5a0f1b', '#28080d'], gold: ['#d98d50', '#81482c'], bronze: ['#8f5338', '#553020'],
  belt: ['#6d3d35', '#371c1a'], blade: ['#f3e0d6', '#9b7f79'], gem: ['#e01a30', '#7a0614'], gemlit: ['#ff6a62', '#c2182a'], boot: ['#51363a', '#23161a'], cap: ['#7a5253', '#432b2e'], sole: ['#38252a', '#1b1114'],
  hair: ['#4a2d2f', '#190d0f'], under: ['#1f1113', '#140a0c'], streak: ['#a01c2b', '#560c17'], ink: ['#160c0f', '#160c0f'],
};
export const LOOKS = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, [lit, ['gold', 'blade', 'bronze'].includes(k) ? .4 : .8, ['gold', 'blade', 'bronze'].includes(k) ? .6 : 0]]));
export const STUFF = celStuff(TONES);
const K = '#1a0f10', k = n => `k==${STUFF[n]}`, any = l => '(' + l.map(k).join('||') + ')';

function draw(pen) {
  const g = pen.g, soft = (x, y, r, c, c0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c0); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  pen.both(() => soft(.23, 7.08, .13, 'rgba(214,96,58,.45)', 'rgba(214,96,58,0)'));
  pen.both(side => {
    pen.fill([[.055, 7.24], [.1, 7.34, .2, 7.36], [.31, 7.38, .39, 7.35], [.3, 7.3, .2, 7.29], [.12, 7.27, .055, 7.24]], '#b05c37'); // lid
    const eye = [[.075, 7.157], [.12, 7.245, .2, 7.268], [.27, 7.285, .325, 7.27], [.305, 7.2, .235, 7.158], [.17, 7.138, .075, 7.157]];
    pen.fill(eye, '#f8ece4');
    pen.inside(eye, () => { pen.oval(.196, 7.216, .062, .066, '#250a0a'); pen.oval(.196, 7.212, .054, .058, '#8a1f17'); pen.oval(.196, 7.188, .04, .03, '#cf4a2a'); pen.oval(.196, 7.218, .03, .034, '#180707'); pen.fill([[.05, 7.27], [.2, 7.262, .34, 7.27], [.34, 7.33], [.05, 7.33]], 'rgba(50,16,16,.5)'); });
    pen.oval(.198 - side * .022, 7.245, .014, .014, '#ffd9c8');
    pen.fill([[.062, 7.146], [.1, 7.262, .19, 7.3], [.28, 7.326, .395, 7.338], [.36, 7.3, .335, 7.25], [.31, 7.19, .24, 7.15], [.3, 7.2, .312, 7.262], [.27, 7.27, .2, 7.25], [.13, 7.23, .062, 7.146]], K);
    pen.stroke([.075, 7.153], [.17, 7.128], [.25, 7.155], .012, K);
    pen.stroke([.12, 7.31], [.2, 7.352], [.33, 7.362], .009, '#7a3a22');
    pen.fill([[.055, 7.268], [.05, 7.345], [.17, 7.41, .275, 7.474], [.32, 7.46, .362, 7.4], [.32, 7.42, .275, 7.413], [.17, 7.36, .055, 7.268]], K); // brow
    pen.stroke([.03, 7.022], [.062, 7.004], [.07, 7.04], .012, '#7d3a22', .2);
  });
  pen.fill([[-.062, 7.038], [0, 7.055, .062, 7.038], [.05, 7.0, 0, 6.985], [-.05, 7.0, -.062, 7.038]], '#a4502d'); pen.both(() => pen.oval(.032, 7.012, .016, .009, '#5f2817'));
  pen.fill([[-.105, 6.915], [-.06, 6.95, -.028, 6.966], [0, 6.952, .028, 6.966], [.06, 6.95, .105, 6.915], [0, 6.905, -.105, 6.915]], '#7c1c1c');
  pen.fill([[-.09, 6.912], [0, 6.905, .09, 6.912], [.055, 6.85, 0, 6.85], [-.055, 6.85, -.09, 6.912]], '#b23a33'); pen.oval(0, 6.885, .035, .01, '#d8685a');
  pen.stroke([-.125, 6.922], [0, 6.895], [.125, 6.922], .012, '#2c0d0e'); pen.stroke([-.045, 6.833], [0, 6.824], [.045, 6.833], .008, '#a4502d');
  // the mark under her left eye
  pen.fill([[.255, 6.975], [.268, 7.05, .272, 7.075], [.29, 7.075, .302, 7.09], [.285, 7.108], [.272, 7.1], [.274, 7.12], [.262, 7.108], [.25, 7.126], [.244, 7.104], [.228, 7.112], [.212, 7.09], [.228, 7.076, .243, 7.075], [.248, 7.05, .255, 6.975]], '#a8121d');
}

// soft light: a broad ramp in place of the hard cel edge, a cooler rim, and brighter metal. Everything here only changes c
const PATTERN = `
{vec3 M=normalize(L*.5+v*.55+vec3(-.3,.12,0.));float e=dot(n,M),ao=smoothstep(.1,.85,vAO);
if(k==${STUFF.face}){e=vN0.y<-.75?.05:mix(dot(normalize(vF),M),e,.25)+.12;ao=1.;}
if(${k('hair')}||${k('streak')})e=mix(e,dot(normalize(vF),M),.35);
float s1=smoothstep(.05,.8,e);c=mix(b,a,s1*mix(.55,1.,ao));
if(${any(['plate', 'dark', 'red', 'boot', 'suit', 'glove', 'hair', 'belt'])})c+=a*.28*smoothstep(.72,.98,e)*ao;
float r=1.-max(dot(n,v),0.);if(k!=${STUFF.face}&&k!=${STUFF.ink})c+=a*.35*smoothstep(.6,.95,r)*smoothstep(-.1,.7,n.y);
if(${any(['gold', 'blade', 'bronze', 'gem'])}){vec3 h2=normalize(M+v);float g=dot(n,h2);c=mix(c,a*1.35,smoothstep(.93,.985,g)*.8);c=mix(c,b*.8,smoothstep(.55,.2,e)*.5);}
if((${k('hair')}||${k('streak')})&&vMark.w>.5){float x=vMark.x,w=max(fwidth(x),.001),y=vMark.y;c=mix(c,b*1.15,(1.-smoothstep(-.2-w,-.2+w,x+.3*sin(y*3.)))*.8);c=mix(c,a*1.32,smoothstep(.16,.16-w*2.,abs(x-.38))*smoothstep(.12,.4,y)*smoothstep(.9,.6,y)*.45);}
if(${k('skin')}&&vHome.y>6.3&&vHome.z>-.2){float q=vHome.y-6.56-vHome.x*vHome.x*2.5;c=mix(c,b,smoothstep(-.02,.03,q)*.8);}}`;

export const createLook = ({ size, head }) => createCel({ size, tones: TONES, ink: .0065, inkCap: 2.2, inkColor: '#1b0f12', line: { ink: 0, seam: 0, fold: 0, inner: .5, under: .5 }, pattern: PATTERN,
  face: { name: 'face', head, x: [-.45, .45], y: [6.65, 7.65], draw } });
