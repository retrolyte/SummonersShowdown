// The sheet's own colours and marks, laid on a model part by part. Closer to the drawing than anything painted by hand, and much quicker.
// npm run markings cuts them out: for every piece, what the front, the side and the back view show of it, and only where that piece is the one on show.
// It writes art/bug.png, the picture, and art/bug.js, which says what is where. Then, in the model:
//
//   import { loadMarkings } from 'retros/three/markings.js';
//   const MARKS = await loadMarkings(new URL('./art/bug', import.meta.url));      // no .png or .js. Before the first cut there is nothing there, which is fine
//   class Model extends Figure { constructor(o) {
//     super({ rig, pieces, stuff, surfaces: ({ size }) => createCel({ size, tones: TONES, pictures: [MARKS.picture], pattern: MARKS.pattern(0) }), ...o });
//     MARKS.lay(this); inkAll(this); } }
//
// pattern(i): i is where MARKS.picture stands in the list of pictures. For createCel() only.
// The picture is drawn lit. In shadow it goes darker, by shade. Where the sheet shows nothing of a piece, the piece keeps its own colour from tones.
// It uses the four numbers of mark() (paint.js), so a piece can't have both. The Export button and npm run export take the picture along.
import * as T from 'three';

const { abs } = Math;
// How a piece takes its views. Each point looks at which way it faces: sideways takes the side view, forward the front, backward the back.
//   side: the side view only, for tails and horns in the middle. flat: never the side view, for anything seen edge-on there
//   back: the back view only, for wings and capes. early: takes the side view sooner, for a shoulder that faces half forward
export const TAKES = ['', 'side', 'flat', 'back', 'early'];
// Four numbers on every point: how far across the picture x, z and x again start, and where y starts, in units.
// The first has 100 added, 600 for a piece in the middle, and is under 0 where x is flipped. The third has 1000 added for each step along TAKES
export const packPlace = ({ x, z, back, y, middle = false, flip = false, take = '' }) => { const q = v => +v.toFixed(4), a = q(x + 100 + (middle ? 500 : 0)); return [flip ? -a : a, q(z), q(back + 1000 * TAKES.indexOf(take)), q(y)]; };
const unpack = ([A, B, C, D]) => { const take = C > 500 ? Math.round((C - C % 1000) / 1000) : 0, middle = A > 300; return { a: abs(A) - 100 - (middle ? 500 : 0), b: B, c: C - take * 1000, d: D, flip: A < 0, middle, take: TAKES[take] }; };
// which view a face takes, from the way it faces. 0 front, 1 side, 2 back. The shader below makes the same choice
const pick = ({ take, middle }, nx, nz) => take === 'side' || ((!take || take === 'early') && abs(nx) > abs(nz) * (take === 'early' ? .55 : middle ? 1.9 : 1.25)) ? 1 : nz < 0 || take === 'back' ? 2 : 0;

export async function loadMarkings(url, { shade = .8 } = {}) {
  const plan = await import(url + '.js').then(m => m.default, () => null); let { size: [w, h], per, at, none } = plan || { size: [1, 1], per: 1, at: {}, none: {} }; url += '.png';
  let png = null; const art = new T.Texture(); art.colorSpace = T.SRGBColorSpace; art.anisotropy = 8;
  if (plan) try { png = new Uint8Array(await (await fetch(url)).arrayBuffer()); } catch { /* saved files go without the picture */ }
  if (plan && globalThis.Image) { const img = new Image(); img.src = url; try { await img.decode(); art.image = img; art.needsUpdate = true; } catch { console.warn(`markings: ${url} did not load, so the model shows its own colours`); at = {}; } }
  const M = {
    picture: { byPattern: true, art, lay: { kind: 0, a: new T.Vector3(0, 0, 1), b: new T.Vector3(0, 1, 0), o: new T.Vector3(), s: new T.Vector4(0, 0, per / w, per / h) } },
    pattern: i => SHADER(i, shade.toFixed(3)),
    // after the figure is built, before inkAll()
    lay(fig) { for (const k in fig.m) for (const m of fig.m[k]) { const P = m.geometry.attributes.position, a = at[k]; if (!a || !m.geometry.attributes.home) continue; const A = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) A.set(a, i * 4); m.geometry.setAttribute('mark', new T.BufferAttribute(A, 4)); } fig.art = M; return fig; },
    png,
    // for saving: where each corner of a face is on the picture, and which view it took. null where the piece shows its own colour
    uv(mesh, ids) {
      const { mark, home, normal } = mesh.geometry.attributes; if (!png || !at[mesh.name] || !mark || !home || mesh.name === 'ink' || !mark.getX(ids[0])) return null;
      const p = unpack([0, 1, 2, 3].map(k => mark.getComponent(ids[0], k))); let nx = 0, nz = 0; for (const i of ids) { nx += normal.getX(i); nz += normal.getZ(i); }
      const v = pick(p, nx, nz); if (none[mesh.name]?.includes(v)) return null;
      return ids.map(i => { const x = p.flip ? -home.getX(i) : home.getX(i); return [(v === 0 ? p.a + x : v === 1 ? p.b + home.getZ(i) : p.c - x) * per / w, (p.d + home.getY(i)) * per / h, v]; });
    },
  };
  return M;
}

// a, b and c are the look's lit colour, its shadow colour and the two mixed by t. The change from one view to the next is a few pixels wide, so no seam shows
const SHADER = (i, shade) => `if(vMark.x!=0.){float fx=vMark.x<0.?-vHome.x:vHome.x;vec3 vn=normalize(vN0);float cz=vMark.z,one=cz>3500.?4.:cz>2500.?3.:cz>1500.?2.:cz>500.?1.:0.;cz-=one*1000.;float lean=one>3.5?.55:vMark.x>300.?1.9:1.25;if(one>3.5)one=0.;
vec2 q0=vec2((vMark.x>300.?vMark.x-500.:abs(vMark.x))-100.+fx,vMark.w+vHome.y),q1=vec2(vMark.y+vHome.z,q0.y),q2=vec2(cz-fx,q0.y);float turn=one==1.?1.:one>1.?0.:smoothstep(-.07,.07,abs(vn.x)/max(abs(vn.z),.001)/lean-1.);vec2 qf=(vn.z<0.&&one<1.5)||(vn.z<0.&&one==2.)||one>2.5?q2:q0,q=turn>.5?q1:qf;
vec2 lx=dFdx(q0),ly=dFdy(q0),mx=dFdx(q1),my=dFdy(q1),gx=lx,gy=ly;if(dot(mx,mx)+dot(my,my)<dot(lx,lx)+dot(ly,ly)){gx=mx;gy=my;}vec4 p=textureGrad(tPic${i},q*uPicS${i}.zw,gx*uPicS${i}.zw,gy*uPicS${i}.zw);
if(turn>0.&&turn<1.){vec4 o=textureGrad(tPic${i},(turn>.5?qf:q1)*uPicS${i}.zw,gx*uPicS${i}.zw,gy*uPicS${i}.zw);p=mix(p,o,turn>.5?1.-turn:turn);}a=mix(a,p.rgb,p.a);b=mix(b,p.rgb*${shade},p.a);c=mix(b,a,t);}`;
