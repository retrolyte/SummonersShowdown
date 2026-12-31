// Characters built from solids, with the ink worked out for them. From the eight dungeon characters: hoods, hats, armour, cloth, a chest and a slime.
//
// Every part is a solid: f(x, y, z) says how far outside it a point is, in the model's units. Solids are joined, cut and layered with plain
// functions, and part() turns one into a mesh. Because every part knows where every other part is, two things come for free:
//   seams   an ink line wherever two parts meet or nearly touch, on both of them, as thick as you say
//   inlays  a hem, a spot or a drawn line, given as a solid or a flat shape, cut into the mesh along its exact edge
// Both are real triangles with a colour of their own, not shader tricks, so they go out with the .glb and .obj.
//
//   const parts = {
//     body: { on: 'hips', c: 'cloth', f: stack([[2, -1.2, 1.2, -1, 1], [3, -1, 1, -.9, .9], [4, -.8, .8, -.7, .7]]), lo: [-1.4, 1.8, -1.2], hi: [1.4, 4.2, 1.2] },
//     belt: { on: 'hips', c: 'hide', lay: 1, f: both(.05, grow(bodyF, .08), (x, y) => Math.abs(y - 3) - .15), lo: [...], hi: [...] },
//     armL: { bend: ['chest', 'armL', 'foreL'], both: true, c: 'cloth', f: hose([[1, 4, 0, .3], [1.6, 3, 0, .3]]), lo: [...], hi: [...] } };
//   super({ rig, ...clay({ rig, parts }), stuff: celStuff(TONES), surfaces: ({ size }) => createCel({ size, tones: TONES, ink: .15, inkCap: 1000 }) });
//   hullInk(inkAll(this));                                      TONES needs an ink: ['#04172d', '#04172d'], the same lit and in shadow
import * as T from 'three';
import { skinOf, smin as smin_, rodAt, eggAt, mirror, clamp, mix } from './kit.js';
import { polyAt } from './trim.js';
import { glide, stack } from './forms.js';
import { bakery } from './bakery.js';

const { min, max, abs, hypot, sin, cos, sqrt, sign, PI, floor } = Math, D = PI / 180;
export { glide, clamp, mix };
export const smin = (a, b, k) => k > 0 ? smin_(a, b, k) : min(a, b);

// ---- solids ----
export const smax = (a, b, k) => -smin(-a, -b, k);
export const egg = (c, r) => typeof r === 'number' ? (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r : (x, y, z) => eggAt(x, y, z, c, r);
export const rod = (a, b, r, r2 = r) => (x, y, z) => rodAt(x, y, z, a, b, r, r2);
// a rod through several points, [x, y, z, thickness]. Smooth, unless n is 1
export const hose = (pts, n = 5, k = .05) => {
  const g = [0, 1, 2, 3].map(i => glide(pts.map((p, j) => [j, p[i]]))), P = Array.from({ length: (pts.length - 1) * n + 1 }, (_, i) => g.map(f => f(i / n)));
  return (x, y, z) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = smin(d, rodAt(x, y, z, P[i], P[i + 1], P[i][3], P[i + 1][3]), k); return d; };
};
export const box = (c, h, r = .05) => (x, y, z) => { const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r; return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r; };
export const ring = (c, R, r, up = 'y') => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; if (up === 'x') [x, y] = [y, x]; if (up === 'z') [y, z] = [z, y]; return hypot(hypot(x, z) - R, y) - r; };
// joins. The first number is how softly
export const join = (k, ...l) => (x, y, z) => { let d = 1e9; for (const f of l) d = smin(d, f(x, y, z), k); return d; };
export const cut = (k, a, ...l) => (x, y, z) => { let d = a(x, y, z); for (const f of l) d = smax(d, -f(x, y, z), k); return d; };
export const both = (k, ...l) => (x, y, z) => { let d = -1e9; for (const f of l) d = smax(d, f(x, y, z), k); return d; };
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
export const skinned = (f, th) => (x, y, z) => abs(f(x, y, z)) - th; // a shell th either side of a surface
export const above = (y0, sx = 0, sz = 0) => (x, y, z) => (y0 + sx * x + sz * z - y) / hypot(1, sx, sz), below = (y0, sx = 0, sz = 0) => (x, y, z) => (y - y0 - sx * x - sz * z) / hypot(1, sx, sz);
export const infront = (z0, s = 0) => (x, y, z) => (z0 + s * y - z) / hypot(1, s), behind = (z0, s = 0) => (x, y, z) => (z - z0 - s * y) / hypot(1, s);
// turned (degrees, about a point), moved, and made the same on both sides
export const turned = (f, at, [rx = 0, ry = 0, rz = 0]) => { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx * D, ry * D, rz * D, 'YXZ')).invert().elements; return (x, y, z) => { x -= at[0]; y -= at[1]; z -= at[2]; return f(m[0] * x + m[4] * y + m[8] * z + at[0], m[1] * x + m[5] * y + m[9] * z + at[1], m[2] * x + m[6] * y + m[10] * z + at[2]); }; };
export const moved = (f, d) => (x, y, z) => f(x - d[0], y - d[1], z - d[2]);
export const twin = f => (x, y, z) => f(abs(x), y, z), flipped = f => (x, y, z) => f(-x, y, z);
// a flat outline, smooth through its points unless n is 1
export const outline = (pts, n = 6) => { if (n === 1) return pts; const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), true, 'centripetal'); return cv.getPoints(pts.length * n).slice(0, -1).map(p => [p.x, p.y]); };
// an outline seen from the front (x, y) or from the side (z, y), running all the way through
export const front = pts => (x, y) => polyAt(pts, x, y), sideways = pts => (x, y, z) => polyAt(pts, z, y);
// that outline as a slab from a to b deep, with rounded edges
export const slab = (pts, a, b, r = .05, from = 'front') => (x, y, z) => { const d = from === 'front' ? polyAt(pts, x, y) + r : polyAt(pts, z, y) + r, w = from === 'front' ? z : x, e = abs(w - (a + b) / 2) - (b - a) / 2 + r; return hypot(max(d, 0), max(e, 0)) + min(max(d, e), 0) - r; };
// a line drawn on the front or side: distance to a run of [x, y] points, less half its width, thinning at the ends
export const drawn = (pts, w, { from = 'front', n = 8, taper = .5, where = null } = {}) => {
  const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), false, 'centripetal'), P = pts.length > 2 ? cv.getPoints(pts.length * n).map(p => [p.x, p.y]) : pts, N = P.length - 1;
  return (x, y, z) => { const u = from === 'front' ? x : z; if (where && !where(x, y, z)) return 1; let m = 9; for (let i = 0; i < N; i++) { const [ax, ay] = P[i], bx = P[i + 1][0] - ax, by = P[i + 1][1] - ay, t = clamp(((u - ax) * bx + (y - ay) * by) / (bx * bx + by * by + 1e-9)), s = (i + t) / N; m = min(m, hypot(u - ax - bx * t, y - ay - by * t) - w * (1 - taper + taper * sqrt(max(0, 4 * s * (1 - s))))); } return m; };
};
// a flat line with a thickness of its own at each point, [x, y, half as wide]: a curved guard, a strip of trim. For plate() in gear.js
export const stroke = (pts, n = 6) => { const f = hose(pts.map(([x, y, r]) => [x, y, 0, r]), n, .03); return (x, y) => f(x, y, 0); };
// a body measured off a sheet: stack() from forms.js, the same one everywhere. Rows of [height, x from, x to, back, front], lowest first
export { stack };

// cloth that hangs: a body cut off at a hem, hollow underneath. hem(x, z) is a height. round(x, z) is the angle from the front, 0 to PI
export const round = (x, z) => Math.atan2(abs(x), z);
export const skirt = (body, hem, th = .14) => { const inn = grow(body, -th); return (x, y, z) => smax(smax(body(x, y, z), (hem(x, z) - y) * .8, .05), -max(inn(x, y, z), y - hem(x, z) - .5), .05); };
export const zig = v => abs(((v % 1) + 1) % 1 * 2 - 1); // 0 to 1 to 0, in corners

// ---- parts ----
// how far out a point really is, for solids whose numbers aren't true distances
const E = .012, true_ = (f, x, y, z) => { const d = f(x, y, z); if (abs(d) > .6) return d; const g = hypot(f(x + E, y, z) - f(x - E, y, z), f(x, y + E, z) - f(x, y - E, z), f(x, y, z + E) - f(x, y, z - E)) / (2 * E); return d / clamp(g, .25, 3); };
// cuts a mesh along where field (one number a point) crosses 0. Gives [the part below 0, the part above], each with whole triangles
export function cutMesh(m, field) {
  const { P, N, H, I } = m, n = P.length / 3, mids = new Map(), low = [], high = [], extra = m.F ? m.F.map(f => f) : [];
  const half = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; let v = mids.get(k); if (v === undefined) { const t = clamp(field[a] / (field[a] - field[b]), .02, .98); v = P.length / 3; for (const A of [P, N, H]) for (let i = 0; i < 3; i++) A.push(A[a * 3 + i] + (A[b * 3 + i] - A[a * 3 + i]) * t); for (const f of extra) f.push(f[a] + (f[b] - f[a]) * t); mids.set(k, v); } return v; };
  for (let i = 0; i < I.length; i += 3) { const v = [I[i], I[i + 1], I[i + 2]], s = v.map(q => field[q] < 0), c = s[0] + s[1] + s[2]; if (c === 3) { low.push(...v); continue; } if (!c) { high.push(...v); continue; }
    const one = c === 1, k = s.indexOf(one), a = v[k], b = v[(k + 1) % 3], d = v[(k + 2) % 3], x = half(a, b), y = half(a, d), A = one ? low : high, B = one ? high : low; A.push(a, x, y); B.push(x, b, d, x, d, y); }
  return [low, high];
}
// Hard edges. skinOf() rounds every corner off a little, which suits a body and ruins a blade. This moves each point near an edge onto the
// edge itself, by finding the flat faces round it and going to where they meet, and lets every face keep a slope of its own
const crisp = (m, f, h) => {
  const e = h * .12, n = m.P.length / 3, slope_ = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  const S = Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + .5) / 7, r = sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r * h * .6, y * h * .6, sin(a) * r * h * .6]; });
  for (let i = 0; i < n; i++) {
    const p = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], Q = []; let same = true;
    for (const [k, s] of S.entries()) { const q = [p[0] + s[0], p[1] + s[1], p[2] + s[2]]; let g; for (let t = 0; t < 2; t++) { g = slope_(...q); const d = f(...q) / clamp(g[3], .3, 3); for (let j = 0; j < 3; j++) q[j] -= g[j] * d; } g = slope_(...q); Q.push([q, g]); if (g[0] * Q[0][1][0] + g[1] * Q[0][1][1] + g[2] * Q[0][1][2] < .985) same = false; if (k === 6 && same) break; }
    if (same) { m.P[i * 3] = p[0]; continue; }
    // the spot nearest to all those faces at once
    const c = [0, 1, 2].map(j => Q.reduce((a, [q]) => a + q[j], 0) / Q.length), L = Q.length * .002, A = [L, 0, 0, L, 0, L], B = [0, 0, 0]; for (const [q, g] of Q) { const d = g[0] * (q[0] - c[0]) + g[1] * (q[1] - c[1]) + g[2] * (q[2] - c[2]); A[0] += g[0] * g[0]; A[1] += g[0] * g[1]; A[2] += g[0] * g[2]; A[3] += g[1] * g[1]; A[4] += g[1] * g[2]; A[5] += g[2] * g[2]; for (let j = 0; j < 3; j++) B[j] += g[j] * d; }
    const [a, b, d, g, k, l] = A, D_ = a * (g * l - k * k) - b * (b * l - k * d) + d * (b * k - g * d); if (abs(D_) < 1e-12) continue;
    const o = [(B[0] * (g * l - k * k) + B[1] * (d * k - b * l) + B[2] * (b * k - d * g)) / D_, (B[0] * (k * d - b * l) + B[1] * (a * l - d * d) + B[2] * (b * d - a * k)) / D_, (B[0] * (b * k - g * d) + B[1] * (b * d - a * k) + B[2] * (a * g - b * b)) / D_].map((v, j) => c[j] + v), far = hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]), t = min(1, h * .9 / (far || 1)); for (let j = 0; j < 3; j++) m.P[i * 3 + j] = p[j] + (o[j] - p[j]) * t;
  }
  // each four-sided patch is folded along the edge, not across it
  const I = m.I, at = i => [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], off = (i, j) => { const p = at(i), q = at(j); return abs(f((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2)); };
  for (let t = 0; t + 5 < I.length; t += 6) { const [a, b, c, a2, c2, d] = I.slice(t, t + 6); if (a !== a2) continue; const q = b === d ? null : c === c2 ? [a, b, c, d] : b === d ? null : [a, b, c, d]; if (!q) continue; if (c === c2 && off(b, d) < off(a, c) - 1e-5) { I[t] = a; I[t + 1] = b; I[t + 2] = d; I[t + 3] = b; I[t + 4] = c; I[t + 5] = d; } }
  // a slope for each corner of each face, taken a little way in from the corner
  const P = [], N = [], H = [], J = [], seen = new Map(); for (let t = 0; t < I.length; t += 3) { const v = [at(I[t]), at(I[t + 1]), at(I[t + 2])], c = [0, 1, 2].map(j => (v[0][j] + v[1][j] + v[2][j]) / 3); for (let k = 0; k < 3; k++) { const i = I[t + k], s = slope_(...c.map((w, j) => v[k][j] + (w - v[k][j]) * .55)), key = i + ',' + Math.round(s[0] * 12) + ',' + Math.round(s[1] * 12) + ',' + Math.round(s[2] * 12); let w = seen.get(key); if (w === undefined) { w = P.length / 3; seen.set(key, w); P.push(...v[k]); N.push(s[0], s[1], s[2]); H.push(m.H[i * 3], m.H[i * 3 + 1], m.H[i * 3 + 2]); } J.push(w); } }
  Object.assign(m, { P, N, H, I: J });
};
// which way the ink grows. On a thin edge the two sides point apart and the outline frays, so each point goes with its neighbours
const evened = (N, I, times = 4) => { const n = N.length / 3; let a = Float32Array.from(N); for (let q = 0; q < times; q++) { const b = Float32Array.from(a); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const x = I[t + k] * 3, y = I[t + (k + 1) % 3] * 3; for (let i = 0; i < 3; i++) { b[x + i] += a[y + i]; b[y + i] += a[x + i]; } } for (let i = 0; i < n; i++) { const l = hypot(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) b[i * 3 + k] /= l; } a = b; } return Array.from(a); };
const geo = (P, N, H, I) => { const map = new Map(), p = [], n = [], h = [], i = []; for (const v of I) { let q = map.get(v); if (q === undefined) { q = p.length / 3; map.set(v, q); p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); const l = hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; n.push(N[v * 3] / l, N[v * 3 + 1] / l, N[v * 3 + 2] / l); h.push(H[v * 3], H[v * 3 + 1], H[v * 3 + 2]); } i.push(q); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('hull', new T.Float32BufferAttribute(h, 3)); g.setIndex(i); return g; };

// Where a run of joints bends a skin. chain: ['armL', 'foreL', 'handL'], at: where each turns, r: how wide the bend is spread
// level: joints whose bend is cut straight across, whatever way the bones run. Ankles, or the toes would swing with the shin
const bender = (chain, where, r, level = /^foot/) => { const J = chain.map(k => where[k]), nx = J.map((p, i) => { if (!i) return null; if (level.test(chain[i])) return [0, -1, 0]; const a = J[i - 1], b = J[i + 1] || p.map((v, k) => 2 * v - a[k]), u = [0, 1, 2].map(k => p[k] - a[k]), w = [0, 1, 2].map(k => b[k] - p[k]), lu = hypot(...u) || 1, lw = hypot(...w) || 1, s = u.map((v, k) => v / lu + w[k] / lw), l = hypot(...s) || 1; return s.map(v => v / l); });
  return (x, y, z) => { const W = new Array(J.length).fill(0); let left = 1; for (let i = J.length - 1; i > 0; i--) { const p = J[i], n = nx[i], d = (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2], q = Array.isArray(r) ? r[i] : r, t = clamp(d / q * .5 + .5), s = t * t * (3 - 2 * t); W[i] = left * s; left *= 1 - s; } W[0] = left; return W; }; };

// The whole model at once, so every part knows its neighbours.
//   clay({ rig, parts, ink: 'ink', seam: .07, step: .05 })
// parts: { name: { on: joint, f: solid, c: colour, lo, hi, ...} }. Give a part `both: true` and it is made again on the other side, with L swapped for R in names
//   bend    ['armL', 'foreL'] instead of on: a soft part that bends along those joints. spread: how wide each bend is
//   inlay   [[solid or drawn(), colour], ...]   seam: how far its ink reaches. 0 for none. h: how fine the mesh is
//   hard    true for blades, crystals and anything else with crisp edges and flat faces
//   at      moves the solid this far to his left, for one drawn round the middle
//   lay     what lies on top: trim is 1 on plate at 0, a rivet 2. Ink is drawn only on what lies underneath, or on both if they are level
//   line    how heavy its outline is, 1 unless given, or from lines: { colour: weight }. One weight for a whole part, or the outline tears
//   apart   [names] it draws no seam with. ghost: true draws no seams on others
// Gives { pieces, soft, body, extra } for Figure. After inkAll(), call hullInk(fig) so the outline uses the smoothed directions
export function clay({ rig, parts, ink = 'ink', lines = {}, seam = .12, step = .05 }) {
  const where = Object.fromEntries(Object.entries(rig).map(([k, [, p]]) => [k, p])), bones = Object.keys(rig), swap = s => s.endsWith('L') ? s.slice(0, -1) + 'R' : s, all = [];
  for (const [name, p] of Object.entries(parts)) { if (!p) continue; if (p.at) { const g = p.f, a = p.at; p.f = (x, y, z) => g(x - a, y, z); } const q = { h: step, seam, lay: 0, apart: [], inlay: [], ...p, name }; all.push(q);
    if (p.both) all.push({ ...q, name: swap(name) === name ? name + 'R' : swap(name), on: q.on && swap(q.on), bend: q.bend?.map(swap), f: flipped(q.f), lo: [-q.hi[0], q.lo[1], q.lo[2]], hi: [-q.lo[0], q.hi[1], q.hi[2]], apart: q.apart.flatMap(a => [a, swap(a)]), inlay: q.inlay.map(([f, c]) => [flipped(f), c]), of: q }); }
  if (bakery.skip) { const none = () => [], pieces = {}, soft = {}; for (const q of all) q.bend ? soft[q.name] = none : pieces[q.name] = [q.on, q.pull || [0, 0, 0], none]; return { pieces, soft, body: { bones }, extra: { hull: 3 } }; } // the finished shapes are already here
  // how many joints lie between two parts. Three or more, like a hand and the hip it hangs by, and no ink is drawn between them: it would stay behind when the hand moves
  const line_ = k => { const l = []; for (; k; k = rig[k][0]) l.push(k); return l; }, apartBy = (a, b) => { const A = line_(a), B = line_(b), i = A.findIndex(k => B.includes(k)); return i < 0 ? 9 : i + B.indexOf(A[i]); }, end = q => q.on || q.bend.at(-1);
  const far = (q, o) => !(q.bend?.includes(end(o)) || o.bend?.includes(end(q))) && apartBy(end(q), end(o)) > 2;
  const made = new Map();
  for (const q of all) {
    let m; const g = skinOf(q.f, q.lo, q.hi, q.h, q.c, { fit: true }).g;
    m = { P: Array.from(g.attributes.position.array), N: Array.from(g.attributes.normal.array), I: Array.from(g.index.array) };
    m.H = evened(m.N, m.I); if (q.hard) crisp(m, q.f, q.h); else { const e = q.h * 1.6; for (let i = 0; i < m.N.length; i += 3) { const x = m.P[i], y = m.P[i + 1], z = m.P[i + 2]; m.N[i] = q.f(x + e, y, z) - q.f(x - e, y, z); m.N[i + 1] = q.f(x, y + e, z) - q.f(x, y - e, z); m.N[i + 2] = q.f(x, y, z + e) - q.f(x, y, z - e); const l = hypot(m.N[i], m.N[i + 1], m.N[i + 2]) || 1; for (let k = 0; k < 3; k++) m.N[i + k] /= l; } } /* a wider look at the slope: smoother shading, cleaner edges between tones */ { const w = q.line ?? lines[q.of?.c ?? q.c] ?? 1; for (let i = 0; i < m.H.length; i++) m.H[i] *= w; } const n = m.P.length / 3, near = q.seam ? all.filter(o => o !== q && o.seam && !o.ghost && !far(q, o) && o.lay >= q.lay && !q.apart.includes(o.name) && !o.apart.includes(q.name) && [0, 1, 2].every(i => o.lo[i] < q.hi[i] + .15 && o.hi[i] > q.lo[i] - .15)) : [], fields = [];
    if (near.length) { const F = new Array(n).fill(1); for (const o of near) { const w = min(q.seam, o.seam), lo = o.lo.map(v => v - w), hi = o.hi.map(v => v + w); for (let i = 0; i < n; i++) { const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2]; if (x < lo[0] || y < lo[1] || z < lo[2] || x > hi[0] || y > hi[1] || z > hi[2]) continue; F[i] = min(F[i], true_(o.f, x, y, z) - w); } } fields.push([F, ink]); }
    // a solid is measured properly; a flat shape or a drawn line already is
    for (const [f, c] of q.inlay) fields.push([Array.from({ length: n }, (_, i) => f(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2])), c]);
    let rest = m.I; const out = []; m.F = fields.map(([f]) => f); // the first field that claims a spot has it
    fields.forEach(([f, c]) => { m.I = rest; const [low, high] = cutMesh(m, f); if (low.length) out.push([low, c]); rest = high; }); if (rest.length) out.push([rest, q.c]);
    made.set(q.name, out.map(([I, c]) => ({ g: geo(m.P, m.N, m.H, I), c }))); g.dispose();
  }
  const pieces = {}, soft = {};
  for (const q of all) { const list = made.get(q.name);
    if (q.bend) { const w = bender(q.bend, where, q.spread ?? .3), ids = q.bend.map(k => bones.indexOf(k)); for (const { g } of list) { const P = g.attributes.position, SI = new Float32Array(P.count * 4), SW = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { const W = w(P.getX(i), P.getY(i), P.getZ(i)).map((v, k) => [v, ids[k]]).sort((a, b) => b[0] - a[0]).slice(0, 4), s = W.reduce((a, b) => a + b[0], 0) || 1; W.forEach(([v, k], j) => { SI[i * 4 + j] = k; SW[i * 4 + j] = v / s; }); } g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); } soft[q.name] = () => list; }
    else pieces[q.name] = [q.on, q.pull || [0, 0, 0], () => list]; }
  return { pieces, soft, body: { bones }, extra: { hull: 3 } };
}
export function hullInk(fig) { for (const m of Object.values(fig.m).flat()) { const g = m.geometry, h = g.attributes.hull; if (!h) continue; const o = g.attributes.out_, k = Array.from(h.array); for (let i = 0; i < h.count; i++) { o.setXYZ(i, k[i * 3], k[i * 3 + 1], k[i * 3 + 2]); } g.deleteAttribute('hull'); } return fig; }
