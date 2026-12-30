// Colour that changes across a body: stripes, a pale belly, spots, a mask, markings, a pattern along each feather.
// From the six animals in demo/animals/, which each had to hack this into their own shader (docs/LIMITS.md, problems 6, 17 and 19).
// Works with both looks: createSurfaces() and createCel() read everything here, and change nothing for a model that doesn't use it.
//
// Three ways, mixed as you like:
//
// 1. Colour on the points. Cheap, and soft-edged, as soft as the mesh is fine.
//      paint(piece, '#e9e4dc')                                   all of it
//      paint(piece, (x, y, z, n) => y < 2.1 ? '#e9e4dc' : null)   point by point, in the model's own units. null leaves a point alone
//      paint(piece, f, .6)                                       part of the way: 0 is the material's own colour, 1 all paint
//
// 2. A picture laid over the body. Crisp up close, whatever the mesh. One drawing, in your own pixels:
//      const art = picture(2048, 1024, (g, w, h) => { g.fillStyle = '#fff'; g.fill(...) })   transparent where you don't draw
//      side({ across: 'z', up: 'y', from: [-4, 0], to: [4, 4] })     seen from the side: the picture's bottom left is at z -4, y 0,
//                                                                   its top right at z 4, y 4. It shows on both sides
//      around({ at, up, front, from: 0, to: 3.3 })                   unrolled round a body: across is the way round, starting behind,
//                                                                   with the front in the middle. Up runs from `from` to `to` along up
//      around({ ..., mirror: true })                                 left and right share one half: across runs from the front (0) to the back (1)
//    then give it to the look:
//      createCel({ ..., pictures: [{ on: ['hide'], art, lay: side({ ... }), dark: .8 }] })      createSurfaces({ pictures: [...] }) too
//    on: the materials it shows on. dark: how much darker it is in shadow (the material's own tones decide if left out)
//
// 3. Numbers on the points, for a pattern of your own along each piece: a feather's edge and bars, rings on a shell.
//      mark(piece, (x, y, z, n) => [along, across, which, 0])        four numbers, as you like
//      createCel({ ..., pattern: 'if(k==2){ c = mix(c, uB[k], step(.5, fract(vMark.x * 6.))); }' })
//    In the pattern, c is the colour so far, a and b the lit and shadow tones, t 0 in shadow to 1 lit, d how much the surface faces
//    the light, k the material, painted how much paint or picture covers it (0 to 1), vMark the numbers, vHome the point in the
//    model's own units. Change c.
//
// Colours are '#rrggbb', a THREE.Color, or [r, g, b] from 0 to 1, as on screen.
import * as T from 'three';

export const MAX_PICTURES = 4;
const C = new T.Color(), N = new T.Vector3();
const rgb = c => c instanceof T.Color ? [c.r, c.g, c.b] : Array.isArray(c) ? (C.setRGB(c[0], c[1], c[2], T.SRGBColorSpace), [C.r, C.g, C.b]) : (C.set(c), [C.r, C.g, C.b]);
const each = (pieces, f) => { for (const p of [pieces].flat(9)) if (p?.g) f(p.g); return pieces; };
const ask = (g, f, w) => { const P = g.attributes.position, M = g.attributes.normal, A = new Float32Array(P.count * w); for (let i = 0; i < P.count; i++) { if (M) N.fromBufferAttribute(M, i); else N.set(0, 1, 0); const v = f(P.getX(i), P.getY(i), P.getZ(i), N); if (v != null) A.set(v, i * w); } return A; };

// 1. colour on the points: [r, g, b, how much]
export const paint = (pieces, colour, amount = 1) => each(pieces, g => {
  const old = g.attributes.paint?.array, f = typeof colour === 'function' ? colour : () => colour, k = typeof amount === 'function' ? amount : () => amount;
  const A = ask(g, (x, y, z, n) => { const c = f(x, y, z, n); if (c == null) return null; return [...rgb(c), Math.max(0, Math.min(1, k(x, y, z, n)))]; }, 4);
  if (old) for (let i = 0; i < A.length; i += 4) if (!A[i + 3] && old[i + 3]) A.set(old.subarray(i, i + 4), i); // painting again keeps what it doesn't cover
  g.setAttribute('paint', new T.BufferAttribute(A, 4));
});
// 3. four numbers on the points
export const mark = (pieces, f) => each(pieces, g => g.setAttribute('mark', new T.BufferAttribute(ask(g, (x, y, z, n) => { const v = f(x, y, z, n); return v == null ? null : [0, 1, 2, 3].map(i => +v[i] || 0); }, 4), 4)));

// 2. a picture to lay over a body
export function picture(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d'); draw(g, w, h);
  const t = new T.CanvasTexture(canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; return t;
}
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], '-x': [-1, 0, 0], '-y': [0, -1, 0], '-z': [0, 0, -1] };
const dir = a => new T.Vector3(...(typeof a === 'string' ? AXES[a] : a)).normalize();
// seen from the side: u runs along `across`, v along `up`
export const side = ({ across = 'z', up = 'y', from = [0, 0], to = [1, 1] }) => ({ kind: 0, a: dir(across), b: dir(up), o: new T.Vector3(), s: new T.Vector4(from[0], from[1], to[0] - from[0], to[1] - from[1]) });
// unrolled round a body: u is the angle round `up`, from behind, with `front` in the middle. v from `from` to `to` along up
export const around = ({ at = [0, 0, 0], up = 'y', front = 'z', from = 0, to = 1, mirror = false }) => { const u = dir(up), f = dir(front).addScaledVector(u, -dir(front).dot(u)).normalize(); return { kind: mirror ? 2 : 1, a: f, b: u, o: new T.Vector3(...at), s: new T.Vector4(0, from, 1, to - from) }; };

// what a look needs to read all this. STUFF turns material names into numbers
export function paintShader(pictures = [], STUFF) {
  if (pictures.length > MAX_PICTURES) throw Error(`paint: at most ${MAX_PICTURES} pictures on one look`);
  pictures.forEach((p, i) => { if (!p.art || !p.lay) throw Error(`paint: picture ${i + 1} needs art (from picture()) and lay (side() or around())`); for (const k of p.on || []) if (!(k in STUFF)) throw Error(`paint: no material called "${k}" for picture ${i + 1}. Known: ${Object.keys(STUFF).join(', ')}`); });
  const U = Object.fromEntries(pictures.flatMap((p, i) => [[`tPic${i}`, { value: p.art }], [`uPicA${i}`, { value: p.lay.a }], [`uPicB${i}`, { value: p.lay.b }], [`uPicO${i}`, { value: p.lay.o }], [`uPicS${i}`, { value: p.lay.s }]]));
  const n = v => Number(v).toFixed(4), when = (l, code) => l?.length ? `if(${l.map(k => `k==${STUFF[k]}`).join('||')}){${code}}` : `{${code}}`;
  const head = pictures.map((p, i) => `uniform sampler2D tPic${i};uniform vec3 uPicA${i},uPicB${i},uPicO${i};uniform vec4 uPicS${i};`).join('') + `
vec4 lay_(sampler2D t,int kind,vec3 p,vec3 A,vec3 B,vec3 O,vec4 S){vec2 q;vec3 r=p-O;
 if(kind==0)q=vec2((dot(r,A)-S.x)/S.z,(dot(r,B)-S.y)/S.w);
 else{vec3 sd=cross(B,A);float an=atan(dot(r,sd),dot(r,A))/3.14159265;q=vec2(kind==2?abs(an):an*.5+.5,(dot(r,B)-S.y)/S.w);}
 if(q.y<0.||q.y>1.||(kind==0&&(q.x<0.||q.x>1.)))return vec4(0.);
 vec2 dx=dFdx(q),dy=dFdy(q);if(kind!=0){vec2 wx=dFdx(fract(q+.5)),wy=dFdy(fract(q+.5));if(abs(wx.x)<abs(dx.x))dx.x=wx.x;if(abs(wy.x)<abs(dy.x))dy.x=wy.x;} // no seam where it wraps round
 return textureGrad(t,q,dx,dy);}`;
  // a and b are the lit and shadow tones so far; this lays the paint over them
  const body = `float painted=vPaint.a;{vec4 pc=vPaint;vec3 pd=b/max(a,vec3(.002));
${pictures.map((p, i) => p.byPattern ? '' : when(p.on, `vec4 q=lay_(tPic${i},${p.lay.kind},vHome,uPicA${i},uPicB${i},uPicO${i},uPicS${i});if(q.a>0.){vec3 lc=q.rgb;painted=max(painted,q.a);a=mix(a,lc,q.a);b=mix(b,${p.dark == null ? 'lc*pd' : `lc*${n(p.dark)}`},q.a);}`)).join('\n')}
if(pc.a>0.){a=mix(a,pc.rgb,pc.a);b=mix(b,pc.rgb*pd,pc.a);}}`;
  return { uniforms: U, head, body, home: pictures.length > 0 };
}
// what every mesh without paint reads instead, so it shows its own colour
export const paintDefaults = m => { m.defaultAttributeValues = { ...m.defaultAttributeValues, paint: [0, 0, 0, 0], mark: [0, 0, 0, 0], home: [0, 0, 0, 0] }; return m; };
export const PAINT_VERT = 'attribute vec4 paint,mark,home;varying vec4 vPaint,vMark;varying vec3 vHome;';
export const PAINT_FRAG = 'varying vec4 vPaint,vMark;varying vec3 vHome;';
// where a point is in the model's own units: Figure stores it in home (w is 1) when a look has pictures
export const paintVary = scaled => `vPaint=paint;vMark=mark;vHome=home.w>.5?home.xyz:${scaled};`;
