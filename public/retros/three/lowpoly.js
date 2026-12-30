// Flat-faced, low-triangle models with one small picture for a skin: the look of a late-nineties console, or of a chunky pixel texture.
// Shapes come straight off a sheet, in its own pixels. Every face gets its own patch of the picture, all at one pixel size, and
// `npm run skin -- model.js` (tools/skin.js) paints the picture from the sheet's views. demo/pixel/ has a creature, a person and a gun.
//
//   const S = sheetSpace({ px: 121, floor: 985 });                         121 sheet pixels to 1 unit, soles 985 down
//   const leg = rows([[385, 20, 70, -40, 44], [600, 44, 90, -11, 39]]);    down the page: height, left, right, back, front
//   const shape = unwrap([bind(leg, 'thighL'), bind(flip(leg), 'thighR')].map(S.place), { density: 24 });
//   new Figure({ rig, pieces: {}, body: { bones }, soft: { body: () => skinned(shape, bones) }, surfaces: () => createPixels({ skin: SKIN }) })
//
// A part is { name, pts: [[x, y, z]], faces: [{ v: corners in order, t: triangles }], w: [{ joint: share }] for each point, from and keep: see below }.
// In sheet space x is toward its left (0 the middle), y is DOWN the page and z is toward its front. place() turns that into units, y up.
import * as T from 'three';

const { abs, min, max, floor, ceil, hypot, sign } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
const mix = (a, b, t) => a + (b - a) * t;
const fan = v => v.slice(2).map((_, i) => [v[0], v[i + 1], v[i + 2]]);
const normalOf = (P, f) => { let n = [0, 0, 0]; for (const [a, b, c] of f.t) { const q = cross(sub(P[b], P[a]), sub(P[c], P[a])); n = n.map((v, i) => v + q[i]); } return n; };
// a closed part wound inside out has negative volume: turn it round, so no shape has to think about which way it was drawn
const tidy = p => { let vol = 0; for (const f of p.faces) for (const [a, b, c] of f.t) vol += dot(p.pts[a], cross(p.pts[b], p.pts[c])); return vol < 0 ? turned(p) : p; };
const turned = p => ({ ...p, faces: p.faces.map(f => ({ v: [...f.v].reverse(), t: f.t.map(([a, b, c]) => [a, c, b]) })) });
// a bent quad is cut along its shorter diagonal, which keeps limbs round
const quad = (P, a, b, c, d) => { const u = hypot(...sub(P[a], P[c])), w = hypot(...sub(P[b], P[d])); return { v: [a, b, c, d], t: u <= w ? [[a, b, c], [a, c, d]] : [[b, c, d], [b, d, a]] }; };

// ---- shapes ----
// rings of points joined up, ends closed. Every ring has as many points as the others. A ring of one point is a tip
export function solid(rings, { name = 'part' } = {}) {
  const pts = [], at = rings.map(r => r.map(p => pts.push([...p]) - 1)), faces = [], n = max(...rings.map(r => r.length));
  if (rings.some(r => r.length !== n && r.length !== 1)) throw Error(`solid: ${name} has rings of ${rings.map(r => r.length).join(', ')} points. They must match, or be 1`);
  for (let i = 0; i < at.length - 1; i++) for (let k = 0; k < n; k++) { const a = at[i], b = at[i + 1], l = (k + 1) % n; if (a.length === 1 && b.length === 1) continue; if (a.length === 1) faces.push({ v: [a[0], b[l], b[k]], t: [[a[0], b[l], b[k]]] }); else if (b.length === 1) faces.push({ v: [a[k], a[l], b[0]], t: [[a[k], a[l], b[0]]] }); else faces.push(quad(pts, a[k], a[l], b[l], b[k])); }
  const cap = (r, back) => { if (r.length < 3) return; const v = back ? [...r].reverse() : r; faces.push({ v, t: fan(v) }); }; cap(at[0], true); cap(at.at(-1), false);
  return tidy({ name, pts, faces });
}
// cross-sections, as [across, along] from -1 to 1. Any list like these will do
export const OCT = [[-.45, 1], [.45, 1], [1, .45], [1, -.45], [.45, -1], [-.45, -1], [-1, -.45], [-1, .45]], BOX = [[-1, 1], [1, 1], [1, -1], [-1, -1]], HEX = [[-.5, 1], [.5, 1], [1, 0], [.5, -1], [-.5, -1], [-1, 0]];
const section = (shape, x0, x1, y0, y1) => shape.map(([a, b]) => [mix(x0, x1, (a + 1) / 2), mix(y0, y1, (b + 1) / 2)]);
// level slices, straight off two views: [y, x from, x to, z back, z front]
export const rows = (list, { shape = OCT, name } = {}) => solid(list.map(([y, x0, x1, z0, z1]) => section(shape, x0, x1, z0, z1).map(([x, z]) => [x, y, z])), { name });
// upright slices from back to front: [z, x from, x to, y bottom, y top]. In a shape, +1 is the top
export const slices = (list, { shape = OCT, name } = {}) => solid(list.map(([z, x0, x1, y0, y1]) => section(shape, x0, x1, y0, y1).map(([x, y]) => [x, y, z])), { name });
export const block = (x0, x1, y0, y1, z0, z1, { bevel = 0, name } = {}) => { const b = bevel, r = (z, i) => [z, x0 + i, x1 - i, y1 - i, y0 + i]; return slices(b ? [r(z0, b), r(z0 + b, 0), r(z1 - b, 0), r(z1, b)] : [r(z0, 0), r(z1, 0)], { shape: BOX, name }); };
// a bent plate from a grid of points, `thick` deep on the side of `inside`, a point it curves round
export function plate(grid, { thick = 5, inside = [0, 0, 0], name = 'plate' } = {}) {
  const R = grid.length, C = grid[0].length, P = grid.flat().map(p => [...p]), at = (r, c) => r * C + c, N = P.map(() => [0, 0, 0]), top = []; if (grid.some(r => r.length !== C)) throw Error(`plate: the rows of ${name} are not all as long`);
  for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) top.push(quad(P, at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)));
  let out = 0; const mid = P.reduce((s, p) => s.map((v, i) => v + p[i] / P.length), [0, 0, 0]); for (const f of top) { const n = normalOf(P, f); out += dot(n, sub(mid, inside)); for (const i of f.v) N[i] = N[i].map((v, k) => v + n[k]); }
  const s = out < 0 ? -1 : 1, n = P.length, pts = [...P, ...P.map((p, i) => { const d = unit(N[i]); return p.map((v, k) => v - d[k] * s * thick); })], faces = [...top, ...top.map(f => ({ v: f.v.map(i => i + n).reverse(), t: f.t.map(([a, b, c]) => [a + n, c + n, b + n]) }))];
  const rim = [...Array(C - 1).keys()].map(c => [at(0, c), at(0, c + 1)]).concat([...Array(R - 1).keys()].map(r => [at(r, C - 1), at(r + 1, C - 1)]), [...Array(C - 1).keys()].map(c => [at(R - 1, C - 1 - c), at(R - 1, C - 2 - c)]), [...Array(R - 1).keys()].map(r => [at(R - 1 - r, 0), at(R - 2 - r, 0)]));
  for (const [a, b] of rim) faces.push(quad(pts, b, a, a + n, b + n)); return tidy({ name, pts, faces });
}
// a flat outline with thickness: outline [[z, y], ...] as the side view draws it, half: how far it goes each way from x = `mid`. bevel narrows the outside faces
export function prism(outline, half, { mid = 0, bevel = 0, hole = null, name = 'prism' } = {}) {
  const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), inset = (l, d) => { if (!d) return l; const s = sign(area(l)); return l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length], u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([b[0] - p[0], b[1] - p[1], 0]), n = [-(u[1] + v[1]) * s, (u[0] + v[0]) * s], k = 1 + u[0] * v[0] + u[1] * v[1], q = d / max(k, .35); return [p[0] + n[0] * q, p[1] + n[1] * q]; }); };
  const layers = bevel ? [[-half, bevel], [bevel - half, 0], [half - bevel, 0], [half, bevel]] : [[-half, 0], [half, 0]], pts = [], faces = [], loops = [outline, ...(hole ? [hole] : [])], at = layers.map(([x, d]) => loops.map((l, h) => inset(l, h ? 0 : d).map(([z, y]) => pts.push([mid + x, y, z]) - 1)));
  for (let i = 0; i < at.length - 1; i++) loops.forEach((l, h) => { for (let k = 0; k < l.length; k++) { const m = (k + 1) % l.length, q = [at[i][h][k], at[i][h][m], at[i + 1][h][m], at[i + 1][h][k]], f = quad(pts, ...q), n = normalOf(pts, f), s = sign(area(l)) * (h ? -1 : 1), a = l[k], b = l[m]; faces.push((n[2] * (b[1] - a[1]) - n[1] * (b[0] - a[0])) * s > 0 ? f : quad(pts, ...q.reverse())); } });
  for (const [i, back] of [[0, true], [at.length - 1, false]]) { const ids = at[i].flat(), v2 = ids.map(j => new T.Vector2(pts[j][2], pts[j][1])), cut = T.ShapeUtils.triangulateShape(v2.slice(0, outline.length), hole ? [v2.slice(outline.length)] : []), want = back ? 1 : -1;
    const t = cut.map(([a, b, c]) => { const A = v2[a], B = v2[b], D = v2[c], s = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); return s * want > 0 ? [ids[a], ids[b], ids[c]] : [ids[a], ids[c], ids[b]]; }); faces.push({ v: ids, t }); } // x of the normal is -s here: z runs across, y up
  return tidy({ name, pts, faces });
}
// a tube along a path of [x, y, z, radius]
export function pipe(path, { sides = 6, name } = {}) {
  const at = path.map(p => new T.Vector3(...p)); return solid(path.map((p, i) => { const d = at[min(i + 1, at.length - 1)].clone().sub(at[max(i - 1, 0)]).normalize(), u = new T.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), v = d.clone().cross(u); return Array.from({ length: sides }, (_, k) => { const a = (k + .5) / sides * Math.PI * 2, r = p[3]; return at[i].clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).toArray(); }); }), { name });
}
// turns a part round z, in degrees, clockwise as the front view shows it
export const tilt = (part, deg, [cx, cy]) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { ...part, pts: part.pts.map(([x, y, z]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, z]) }; };

// ---- joints ----
// joint: a name, { name: share }, or (x, y, z) => { name: share }
export const bind = (part, joint) => ({ ...part, w: part.pts.map(p => typeof joint === 'function' ? joint(...p) : typeof joint === 'string' ? { [joint]: 1 } : joint) });
// for a limb that hangs down the page: chain([['armL', 0], ['forearmL', 335], ['handL', 487]], 14) hands over at each height, across 14 either side
export const chain = (list, soft = 10) => (x, y) => { let out = { [list[0][0]]: 1 }; for (const [k, at] of list.slice(1)) { const t = min(1, max(0, (y - at) / soft / 2 + .5)); if (t <= 0) break; out = Object.fromEntries(Object.entries(out).map(([n, v]) => [n, v * (1 - t)]).filter(([, v]) => v > 0)); out[k] = t; } return out; };
// the other side: drawn on its left, turned over for its right. Joints ending in L become R
export const flip = part => turned({ ...part, from: part.from?.map(v => ({ left: 'right', right: 'left' })[v] || v), name: part.name.replace(/L$/, 'R'), pts: part.pts.map(([x, y, z]) => [-x, y, z]), w: part.w?.map(w => Object.fromEntries(Object.entries(w).map(([k, v]) => [k.replace(/L$/, 'R'), v]))) });
export const both = part => [part, flip(part)];
// which of the sheet's views to paint a part from when they can see it, for npm run skin: from(part, 'left', 'front'). The rest are used where those can't
export const from = (part, ...views) => ({ ...part, from: views });
// which colours belong on a part: keep(part, (r, g, b) => r > b). Anything else there is a neighbour showing through, and gets painted over
export const keep = (part, test) => ({ ...part, keep: test });
// one colour for a part that no view shows, such as the inside of a mouth: tint(part, [34, 12, 10]). Red, green, blue, 0 to 255. Its pixels still vary a little
export const tint = (part, rgb) => ({ ...part, tint: rgb });

// ---- from sheet to model ----
export const sheetSpace = ({ px, floor: base, middle = 0 }) => { const at = ([x, y, z]) => [x / px, (base - y) / px, (z - middle) / px]; return { at, place: part => turned({ ...part, pts: part.pts.map(at) }) }; }; // y turns over, so the faces do too

// Gives every face a patch in one square picture. density: how many of its pixels make 1 unit. Edges line up with the model's own
// up and across wherever they can, so the blocks run on from face to face. size is worked out if left out: the smallest that fits
export function unwrap(parts, { density = 24, size = 0, gap = 2 } = {}) {
  parts = parts.flat(9); const charts = [];
  parts.forEach((part, pi) => part.faces.forEach((f, fi) => {
    const n = unit(normalOf(part.pts, f)); if (!(hypot(...n) > .5)) return; const up = abs(n[1]) > .92 ? [0, 0, 1] : [0, 1, 0], u = unit(cross(up, n)), v = cross(n, u), at = f.v.map(i => [dot(part.pts[i], u) * density, dot(part.pts[i], v) * density]);
    const x0 = floor(min(...at.map(p => p[0])) + .02), y0 = floor(min(...at.map(p => p[1])) + .02), w = max(1, ceil(max(...at.map(p => p[0])) - .02) - x0), h = max(1, ceil(max(...at.map(p => p[1])) - .02) - y0); charts.push({ part: pi, face: fi, n, u, v, x0, y0, w, h, uv: new Map(f.v.map((i, k) => [i, [at[k][0] - x0, at[k][1] - y0]])) });
  }));
  const order = [...charts].sort((a, b) => b.h - a.h || b.w - a.w), pack = S => { let x = 0, y = 0, tall = 0; for (const c of order) { const w = c.w + gap, h = c.h + gap; if (w > S) return false; if (x + w > S) { x = 0; y += tall; tall = 0; } if (y + h > S) return false; c.x = x + (gap >> 1); c.y = y + (gap >> 1); x += w; tall = max(tall, h); } return true; };
  if (size) { if (!pack(size)) throw Error(`unwrap: the faces don't fit in ${size}. Lower density, or leave size out`); } else for (size = 64; !pack(size); size *= 2) if (size > 4096) throw Error('unwrap: too big. Lower density');
  return { parts, charts, size, density };
}
// the finished mesh, for Figure's soft: one hard-edged skin, each corner fastened to its joints
export function skinned({ parts, charts, size }, bones, c = 'skin') {
  const P = [], N = [], U = [], SI = [], SW = [], id = Object.fromEntries(bones.map((k, i) => [k, i]));
  for (const c of charts) { const part = parts[c.part]; for (const t of part.faces[c.face].t) { const n = unit(normalOf(part.pts, { t: [t] })); for (const i of t) { const q = c.uv.get(i), w = Object.entries(part.w?.[i] || { [bones[0]]: 1 }).sort((a, b) => b[1] - a[1]).slice(0, 4), all = w.reduce((s, e) => s + e[1], 0) || 1; P.push(...part.pts[i]); N.push(...n); U.push((c.x + q[0]) / size, 1 - (c.y + c.h - q[1]) / size); for (let k = 0; k < 4; k++) { if (w[k] && !(w[k][0] in id)) throw Error(`skinned: ${part.name} is fastened to ${w[k][0]}, which is not a joint`); SI.push(w[k] ? id[w[k][0]] : 0); SW.push(w[k] ? w[k][1] / all : 0); } } } }
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['skinIndex', SI, 4], ['skinWeight', SW, 4]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s)); return { g, c };
}

// ---- the look ----
const bytes = s => Uint8Array.from(atob(s.slice(s.indexOf(',') + 1)), c => c.charCodeAt(0));
// skin, glow: pictures as data addresses (what npm run skin writes). Blocks stay crisp up close
// lit: how much the scene's lights change it, 0 to 1. A skin painted from a sheet has light and shadow in it already, so keep this low
export function createPixels({ skin, glow = null, lit = .3 } = {}) {
  const load = src => { const t = new T.Texture(); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.png = bytes(src); if (typeof Image !== 'undefined') { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = src; t.ready = i.decode().catch(() => {}); } return t; };
  const map = load(skin), fire = glow && load(glow), U = { uLit: { value: lit }, uHeat: { value: 1 } }, material = new T.MeshLambertMaterial({ map, emissiveMap: fire, emissive: fire ? '#ffffff' : '#000000' }); material.name = 'skin';
  material.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit,uHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance=totalEmissiveRadiance*uHeat*.6+diffuseColor.rgb*(1.-uLit);diffuseColor.rgb*=uLit*2.2;'); };
  material.customProgramCacheKey = () => 'retros-pixels' + !!fire;
  return { material, uniforms: U, ready: Promise.all([map.ready, fire?.ready]), get heat() { return U.uHeat.value; }, set heat(v) { U.uHeat.value = v; }, get lit() { return U.uLit.value; }, set lit(v) { U.uLit.value = v; }, dispose() { map.dispose(); fire?.dispose(); material.dispose(); } };
}
