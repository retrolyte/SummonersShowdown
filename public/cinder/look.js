// His colours, drawn face and painted light. The base is createCel() in retros/three/cel.js; PATTERN turns its flat tones into cut stone, molten cracks and burning hair.
import { createCel, celStuff } from 'retros/three/cel.js';
// [lit, in shadow], picked off the sheet
export const TONES = {
  rock: ['#513c42', '#1e1418'], face: ['#543f45', '#1f1519'], stone: ['#442f34', '#1a1114'], plate: ['#4a343a', '#1c1216'], lining: ['#22171c', '#130c10'], cloth: ['#3c2c33', '#1b1217'], pants: ['#3d2d33', '#1b1217'], sash: ['#8f7a7b', '#4b3b41'], sashdk: ['#544049', '#2a1d24'],
  red: ['#6f2430', '#331018'], reddk: ['#4f1a25', '#260c14'], rune: ['#bb5230', '#6b2a1c'], copper: ['#b8663c', '#653125'], bark: ['#865447', '#3f2621'], boot: ['#47343b', '#1e1418'], strap: ['#6e4a45', '#33211f'], band: ['#553d42', '#251a1e'], plank: ['#664a4a', '#2c1d20'], ear: ['#744c46', '#38221f'], sole: ['#35262c', '#191115'],
  lava: ['#ff8a22', '#e8600f'], hot: ['#ffc63a', '#ff9a1e'], core: ['#ff9a1c', '#e2620c'], crystal: ['#ffb52a', '#e06a0c'], fin: ['#ffb020', '#d4520e'], hair: ['#4c3740', '#1d1318'], flame: ['#4c3740', '#1d1318'], streak: ['#4c3740', '#1d1318'], ember: ['#8a3f35', '#4a201d'], seam: ['#1d1318', '#120b0f'], ink: ['#170e12', '#170e12'],
};
const metal = ['copper', 'bark', 'strap', 'plank'], glows = ['lava', 'hot', 'core', 'crystal', 'fin'];
export const LOOKS = Object.fromEntries(Object.entries(TONES).map(([k, [lit]]) => [k, [lit, metal.includes(k) ? .4 : .8, metal.includes(k) ? .6 : 0]]));
export const STUFF = celStuff(TONES);
const K = '#170d11', k = n => `k==${STUFF[n]}`, any = l => '(' + l.map(k).join('||') + ')';

function draw(pen) {
  const g = pen.g, soft = (x, y, r, c, c0) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c0); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }, crack = (l, w = .013) => { g.lineJoin = 'round'; g.lineCap = 'round'; for (const [c, k] of [['#d9560f', 1.5], ['#ffa02c', .7]]) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); l.forEach(([x, y], n) => n ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } };
  // planes of the face: lit brow, cheekbones and nose, dark hollows
  pen.both(() => { pen.fill([[.1, 7.215], [.2, 7.2], [.275, 7.14], [.2, 7.06], [.13, 7.12]], 'rgba(116,86,90,.55)'); pen.fill([[.12, 7.1], [.2, 7.045], [.215, 6.95], [.15, 6.9], [.115, 6.98]], 'rgba(18,10,14,.42)'); pen.fill([[.03, 7.34], [.03, 7.46], [.17, 7.47], [.25, 7.38], [.14, 7.36]], 'rgba(112,84,88,.4)'); });
  pen.fill([[-.028, 7.3], [.028, 7.3], [.034, 7.12], [0, 7.1], [-.034, 7.12]], 'rgba(150,108,100,.5)');
  pen.fill([[-.055, 6.93], [0, 6.955], [.055, 6.93], [.045, 6.86], [-.045, 6.86]], 'rgba(140,96,94,.26)');
  pen.both(() => {
    pen.fill([[.06, 7.262], [.1, 7.29], [.235, 7.32], [.245, 7.27], [.225, 7.235], [.2, 7.212], [.12, 7.2], [.075, 7.225]], K); // the socket
    const eye = [[.092, 7.228], [.13, 7.252], [.206, 7.268], [.2, 7.244], [.17, 7.226], [.12, 7.216]]; pen.fill(eye, '#ff9a1c'); pen.inside(eye, () => { soft(.155, 7.243, .055, '#ffe88a', 'rgba(255,170,40,0)'); });
    pen.fill([[.075, 7.213], [.12, 7.2], [.19, 7.208], [.222, 7.232], [.2, 7.186], [.15, 7.166], [.1, 7.18]], '#d9661a'); pen.stroke([.1, 7.192], [.16, 7.176], [.215, 7.205], .012, '#ff9d2a'); // glow under the eye
    pen.fill([[.02, 7.288], [.03, 7.312], [.12, 7.335], [.235, 7.372], [.25, 7.35], [.235, 7.315], [.13, 7.292], [.045, 7.268]], K); // brow
    pen.stroke([.06, 7.14], [.1, 7.09], [.125, 7.03], .007, 'rgba(18,10,14,.7)', .3);
  });
  pen.both(s => { crack(s > 0 ? [[.17, 7.4], [.13, 7.375], [.06, 7.345]] : [[.175, 7.47], [.15, 7.42], [.1, 7.385], [.05, 7.345]], .017); crack(s > 0 ? [[.17, 7.4], [.19, 7.44]] : [[.15, 7.42], [.22, 7.375]], .011); crack([[.03, 7.36], [.045, 7.33]], .008); });
  pen.fill([[-.062, 7.108], [0, 7.125], [.062, 7.108], [.03, 7.082], [0, 7.078], [-.03, 7.082]], 'rgba(20,10,14,.85)');
  pen.stroke([-.118, 7.0], [0, 7.018], [.118, 6.998], .013, K, .4); pen.stroke([-.13, 6.985], [-.122, 6.995], [-.115, 7.003], .012, K); pen.stroke([.13, 6.982], [.122, 6.992], [.115, 7.0], .012, K); pen.fill([[-.08, 6.998], [0, 7.006], [.08, 6.996], [.05, 6.972], [-.05, 6.972]], 'rgba(140,92,88,.6)'); pen.stroke([-.05, 6.952], [0, 6.945], [.05, 6.952], .007, 'rgba(18,10,14,.8)');
}
// cut stone: every place belongs to its nearest cell, and each cell is lit as if it leaned its own way. uHeat (him.heat) is how strongly he burns. Everything here only changes c
const PATTERN = `
{vec3 M=normalize(L*.5+v*.55+vec3(-.3,.12,0.));float e=dot(n,M),ao=smoothstep(.1,.85,vAO);
if(k==${STUFF.face}){e=vN0.y<-.75?.05:mix(dot(normalize(vF),M),e,.45)+.1;ao=1.;}
if(${any(['hair', 'flame', 'streak'])})e=mix(e,dot(normalize(vF),M),.25);
if(${any(['rock', 'stone', 'plate', 'pants', 'boot', 'plank'])}||(k==${STUFF.face}&&abs(vN0.x)>.8&&vHome.z<.36)){vec3 g=vHome*(${k('pants')}?2.3:${k('rock')}?3.7:3.),f=floor(g),w=vec3(0.);float d1=9.,d2=9.;for(int i=0;i<27;i++){vec3 o=vec3(float(i%3)-1.,float((i/3)%3)-1.,float(i/9)-1.),q=f+o,h=fract(sin(vec3(dot(q,vec3(127.1,311.7,74.7)),dot(q,vec3(269.5,183.3,246.1)),dot(q,vec3(113.5,271.9,124.6))))*43758.5453);float d=length(o+h-fract(g));if(d<d1){d2=d1;d1=d;w=h;}else if(d<d2)d2=d;}
e+=dot(w-.5,M)*(${k('pants')}?.42:.7);}
c=mix(b,a,smoothstep(.18,.92,e)*mix(.5,1.,ao));
if(${any(['rock', 'stone', 'plate', 'sash', 'red', 'cloth', 'boot'])})c+=a*.26*smoothstep(.8,1.05,e)*ao;
if(${any(['red', 'reddk'])}){float an=atan(vHome.x,vHome.z-.2),fo=sin(an*13.+vHome.y*1.3)+.5*sin(an*29.-vHome.y*2.);c=mix(c,b,smoothstep(.35,.75,fo)*.55);c=mix(c,b,smoothstep(3.6,4.3,vHome.y)*step(vHome.y,4.65)*.6);}
if(${k('sash')}){float fo=sin((vHome.x*.8+vHome.y*.35+vHome.z*.4)*17.+sin(vHome.y*3.));c=mix(c,b,smoothstep(.55,.8,fo)*.5);}
float r=1.-max(dot(n,v),0.);if(k!=${STUFF.face}&&k!=${STUFF.ink}&&!${any(['hair', 'flame', 'streak', ...glows])})c+=a*.32*smoothstep(.6,.95,r)*smoothstep(-.1,.7,n.y);
if(${any(metal)}){vec3 h2=normalize(M+v);float g=dot(n,h2);c=mix(c,a*1.35,smoothstep(.93,.985,g)*.7);c=mix(c,b*.8,smoothstep(.55,.2,e)*.5);}
float q=uHeat;vec3 deep=vec3(.2,.022,.008),mid=vec3(.68,.085,.006),hot=vec3(.95,.27,.014),top=vec3(1.,.54,.06);
if(${any(['hair', 'flame', 'streak'])}&&vMark.w>.5){float x=vMark.x,w=max(fwidth(x),.001),y=vMark.y,r1=-.42+.25*sin(y*2.6),r2=.45-.2*y;float t1=smoothstep(r1-w,r1+w,x),t2=smoothstep(r2-w,r2+w,x);vec3 pl=mix(mix(b*1.02,a,.95*smoothstep(-.1,.5,e)+.05),mix(b,a,.42*smoothstep(0.,.7,e)),t2);pl=mix(mix(b,a,.22),pl,t1);c=pl;c=mix(c,a*1.45,(1.-smoothstep(.02,.02+w,abs(x-r1-.02)))*smoothstep(.1,.5,e)*.7);c=mix(c,b*.6,smoothstep(.93-w,.98,abs(x))*.8);
if(!(${k('hair')})){float z=y+.12*x;float z1=smoothstep(.5-.1*t2,.52-.1*t2+.05,z+.07*x),z2=smoothstep(.66,.7,z+.1*t1*(1.-t2)-.05*x),z3=smoothstep(.8,.83,z+.1*x+.06*t2);vec3 u=mix(deep,mid,z1);u=mix(u,mix(mix(mid,hot,.45),hot,t1),z2);u=mix(u,mix(hot,top,.35+.65*t1),z3);u*=mix(.35,1.,min(q,1.))+max(q-1.,0.)*.5;c=mix(c,u,smoothstep(.34,.52,z)*min(1.,.3+q));}
if(${k('streak')}){float l=smoothstep(.09+w,.09,abs(x+.1+.45*y))*smoothstep(.05,.12,y)*smoothstep(.75,.6,y);c=mix(c,mix(mid,hot,.55)*mix(.35,1.,min(q,1.)),l);}}
if(${any(glows)}){c=mix(b,a,smoothstep(.0,.7,e));
if(${k('core')}){vec2 s=n.xy-vec2(0.,.22);float R=length(s),A=atan(s.y,s.x),w=smoothstep(.3,.75,sin(A*2.+R*9.)*.5+.5);c=mix(vec3(.95,.27,.014),vec3(1.,.6,.09),max(w*smoothstep(.85,.3,R),smoothstep(.2,.05,R)));c=mix(c,vec3(.72,.1,.006),smoothstep(.62,.9,R));}
if(${k('crystal')}){c=mix(mid,hot,smoothstep(-.1,.55,e));c=mix(c,top,smoothstep(.55,.9,e));}
if(${k('fin')}){float y=vHome.y;c=mix(top,hot,smoothstep(4.3,4.55,y));c=mix(c,mid,smoothstep(4.5,4.95,y));c=mix(c,vec3(.2,.07,.045),smoothstep(4.95,5.4,y));c=mix(mix(c,mid,.45),c,smoothstep(.15,.45,e));}
c*=mix(.3,1.,min(q,1.));c+=a*max(q-1.,0.)*.55;}}`;

export const createLook = ({ size, head }) => createCel({ size, tones: TONES, ink: .008, inkCap: 2.4, inkColor: '#160d11', line: { ink: 0, seam: 0, lava: 0, hot: 0, core: .5 }, pattern: PATTERN,
  face: { name: 'face', head, x: [-.45, .45], y: [6.65, 7.65], draw } });
