// Her colours, drawn face and painted light. The base is createCel() in retros/three/cel.js; PATTERN turns its flat tones into the sheet's soft brushwork.
import { createCel, celStuff } from 'retros/three/cel.js';
// [lit, in shadow], picked off the sheet
export const TONES = {
  skin: ['#e0895c', '#93492c'], face: ['#e0895c', '#93492c'], inner: ['#a9552f', '#7a3820'], fold: ['#a35a38', '#7a3d24'], black: ['#352b37', '#17121a'], shave: ['#372a31', '#1d1519'], cream: ['#ecc9b5', '#a47765'], lining: ['#7a5548', '#3f2a25'], trim: ['#8a6048', '#4a3026'], leather: ['#4d3831', '#241917'],
  teal: ['#2d6a62', '#11322e'], gold: ['#d99a5c', '#7c4a2b'], blade: ['#ecd0ad', '#94745a'], jade: ['#1f9a62', '#0c4a30'], glow: ['#7df0b4', '#3fb67e'], sole: ['#3a2b2a', '#1a1213'], hair: ['#ecd0c6', '#99716d'], under_: ['#9a7772', '#664b4a'], seam: ['#b08a78', '#6e5146'], ink: ['#17100f', '#17100f'],
};
const metal = ['gold', 'blade'];
export const LOOKS = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, [lit, metal.includes(k) ? .4 : .8, metal.includes(k) ? .6 : 0]]));
export const STUFF = celStuff(TONES);
const K = '#1a0d10', k = n => `k==${STUFF[n]}`, any = l => '(' + l.map(k).join('||') + ')';

function draw(pen) {
  const g = pen.g, soft = (x, y, r, c, c0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c0); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  pen.both(() => soft(.24, 7.06, .14, 'rgba(206,84,48,.42)', 'rgba(206,84,48,0)'));
  pen.both(side => { g.save(); g.translate(0, 7.215); g.transform(1, .07, 0, 1, 0, -.012); g.scale(1, .64); g.translate(0, -7.215);
    pen.fill([[.05, 7.235], [.1, 7.35, .22, 7.372], [.33, 7.385, .4, 7.35], [.3, 7.3, .2, 7.29], [.12, 7.27, .05, 7.235]], '#a8583a'); // lid
    const eye = [[.072, 7.155], [.12, 7.25, .2, 7.27], [.27, 7.285, .325, 7.265], [.305, 7.195, .235, 7.155], [.17, 7.135, .072, 7.155]];
    pen.fill(eye, '#eafaf0');
    pen.inside(eye, () => { soft(.2, 7.21, .1, 'rgba(90,214,150,.9)', 'rgba(170,240,205,0)'); pen.oval(.2, 7.212, .056, .062, '#1d8f5f'); pen.oval(.2, 7.2, .047, .047, '#4fd09a'); pen.oval(.2, 7.19, .032, .026, '#b9f7da'); pen.oval(.2, 7.215, .013, .04, '#0c3a28'); pen.fill([[.05, 7.27], [.2, 7.258, .34, 7.27], [.34, 7.33], [.05, 7.33]], 'rgba(40,24,30,.45)'); });
    pen.oval(.2 - side * .024, 7.24, .014, .014, '#ffffff');
    pen.fill([[.056, 7.14], [.1, 7.262, .19, 7.3], [.29, 7.33, .43, 7.37], [.37, 7.3, .338, 7.25], [.315, 7.185, .24, 7.142], [.3, 7.195, .312, 7.258], [.27, 7.27, .2, 7.252], [.13, 7.232, .056, 7.14]], K);
    pen.stroke([.07, 7.148], [.17, 7.12], [.255, 7.15], .013, K);
    g.restore();
    pen.fill([[.06, 7.275], [.058, 7.335], [.17, 7.41, .275, 7.468], [.325, 7.452, .385, 7.4], [.325, 7.412, .275, 7.406], [.17, 7.352, .06, 7.275]], K); // brow
    pen.stroke([.03, 7.022], [.062, 7.004], [.07, 7.04], .012, '#8a4428', .2);
    // the jade mark from her brow down past her temple
for (const [w, c] of [[.026, 'rgba(70,160,120,.75)'], [.011, 'rgba(140,235,190,.95)']]) { pen.stroke([.225, 7.6], [.2, 7.53], [.265, 7.485], w, c); pen.stroke([.262, 7.487], [.33, 7.45], [.335, 7.36], w, c); pen.stroke([.333, 7.37], [.335, 7.27], [.35, 7.2], w * .55, c); pen.stroke([.3, 7.475], [.335, 7.49], [.36, 7.53], w * .55, c); }
  });
  pen.fill([[-.062, 7.038], [0, 7.055, .062, 7.038], [.05, 7.0, 0, 6.985], [-.05, 7.0, -.062, 7.038]], '#b8613c'); pen.both(() => pen.oval(.032, 7.012, .016, .009, '#6e3220'));
  // a half smile, higher on her left
  pen.fill([[-.13, 6.915], [-.07, 6.94, -.028, 6.948], [0, 6.938, .028, 6.95], [.08, 6.948, .15, 6.962], [.02, 6.892, -.13, 6.915]], '#8a3426');
  pen.fill([[-.105, 6.905], [0, 6.886, .12, 6.94], [.07, 6.846, 0, 6.84], [-.055, 6.842, -.105, 6.905]], '#b9563f'); pen.oval(.008, 6.872, .036, .009, '#dd8468');
  pen.stroke([-.158, 6.93], [.0, 6.862], [.18, 6.99], .013, '#3a1210'); pen.stroke([-.045, 6.822], [0, 6.813], [.045, 6.822], .008, '#b8613c');
}
// soft light: a broad ramp in place of the hard cel edge, a cooler rim, and brighter metal. uHeat (him.heat) is how strongly her jade burns. Everything here only changes c
const PATTERN = `
{vec3 M=normalize(L*.5+v*.55+vec3(-.3,.12,0.));float e=dot(n,M),ao=smoothstep(.1,.85,vAO);
if(k==${STUFF.face}){e=vN0.y<-.75?.05:mix(dot(normalize(vF),M),e,.25)+.12;ao=1.;}
if(${k('hair')})e=mix(e,dot(normalize(vF),M),vHome.y>6.7?.3:0.);
c=mix(b,a,smoothstep(.05,.8,e)*mix(.6,1.,ao));
if(${any(['cream', 'black', 'teal', 'leather', 'shave'])})c+=a*.18*smoothstep(.72,.98,e)*ao;
float r=1.-max(dot(n,v),0.);if(k!=${STUFF.face}&&k!=${STUFF.ink}&&k!=${STUFF.hair}&&k!=${STUFF.jade}&&k!=${STUFF.glow})c+=a*.3*smoothstep(.6,.95,r)*smoothstep(-.1,.7,n.y);
if(${any(['gold', 'blade'])}){vec3 h2=normalize(M+v);float g=dot(n,h2);c=mix(c,a*1.35,smoothstep(.93,.985,g)*.8);c=mix(c,b*.8,smoothstep(.55,.2,e)*.5);}
if(${k('hair')}&&vMark.w>.5){float x=vMark.x,w=max(fwidth(x),.001),y=vMark.y;c=mix(c,b*1.05,(1.-smoothstep(-.2-w,-.2+w,x+.3*sin(y*3.)))*.68);c=mix(c,a*1.1,smoothstep(.16,.16-w*2.,abs(x-.38))*smoothstep(.12,.4,y)*smoothstep(.9,.6,y)*.5);c=mix(c,b*.72,smoothstep(.93-w,.97,abs(x))*.8);float st=abs(fract(x*1.7+.25*sin(y*4.)+.1)-.5);c=mix(c,b,.6*smoothstep(.455-w*1.7,.5,st)*smoothstep(.02,.2,y)*smoothstep(1.,.75,y)*smoothstep(.2,.06,w));}
if(${any(['jade', 'glow'])}){float q=uHeat;c=a;if(${k('jade')}){c=mix(b,a,smoothstep(-.1,.8,e));c+=vec3(.2,.55,.38)*smoothstep(.8,1.,1.-r)*.55;c=mix(c,vec3(.8,1.,.9),smoothstep(.95,.985,dot(n,normalize(M+v)))*.7);}c*=mix(.4,1.,min(q,1.));c+=a*max(q-1.,0.)*.8;}
if(${k('skin')}&&vHome.y>6.3&&vHome.y<7.2&&abs(vHome.x)<.3){c=mix(c,b,smoothstep(6.56,6.63,vHome.y)*smoothstep(7.0,6.72,vHome.y)*.5);}}`;

export const createLook = ({ size, head }) => createCel({ size, tones: TONES, ink: .0065, inkCap: 2.2, inkColor: '#1b1210', line: { ink: 0, seam: 0, fold: 0, inner: .5, under_: .5, glow: .4 }, pattern: PATTERN,
  face: { name: 'face', head, x: [-.45, .45], y: [6.65, 7.65], draw } });
