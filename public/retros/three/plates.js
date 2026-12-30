// Hard armour: flat-sided plates with bevelled edges, and the marks that go on them: stripes, slots, rivets, scratches.
// For mechs, vehicles and crates. Curved plate forged round a body is shell() in kit.js.
// Pieces are { g: geometry, c: what it is made of }, like everywhere else in this set.
//   const helmet = () => dress([hull([...], 'iron'), stripe(on(), .1, 7, 7.2, .05, .04, 'bronze')])
import { V, hew, down, move, mirror } from './kit.js';
import { cyl } from './parts.js';

const { min, max, hypot, cos, sin, abs } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const REACH = 4; // hew() starts from a block this far to each side

// ---- plates ----
// The solid that wraps tightly round a handful of points, like cling film. It has no hollows: build a dent or a notch from two or more.
//   bevel  how wide the cut edges are
//   step   how closely the edges are divided. Smaller keeps the baked shading where it belongs on a big plate, and costs triangles
export const hull = (points, c, { bevel = .016, step = .2 } = {}) => {
  const n = points.length, mid = [0, 1, 2].map(i => points.reduce((s, p) => s + p[i], 0) / n), planes = [];
  if (points.some(p => p.some((v, i) => abs(v - mid[i]) >= REACH))) throw Error(`hull: a plate can reach ${REACH} from its middle at most. Draw it smaller, or in parts`);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let q = cross(sub(points[j], points[i]), sub(points[k], points[i])); const l = hypot(...q); if (l < 1e-5) continue;
    q = q.map(v => v / l); let d = dot(q, points[i]); if (dot(q, mid) > d) { q = q.map(v => -v); d = -d; }
    if (points.some(p => dot(q, p) > d + 2e-4) || planes.some(o => dot(o, q) > .9995 && abs(o[3] - d) < .004)) continue; // not on the outside, or already have it
    planes.push([...q, d]); }
  const piece = hew(planes, { bevel, chip: 0, rough: 0, c, at: mid, step }); if (!piece) console.warn(`hull: a plate of ${c} came out empty, near ${mid.map(v => v.toFixed(2))}. It is flat, or thinner than its bevel`);
  return piece; };
// one plate right across the middle: give the +x half of its points
export const whole = (points, c, o) => hull([...points, ...points.map(([x, y, z]) => [-x, y, z])], c, o);
const shrink = (q, k) => { const a = q.reduce((s, p) => s + p[0], 0) / q.length, b = q.reduce((s, p) => s + p[1], 0) / q.length; return q.map(([x, y]) => [x + (a - x) * k, y + (b - y) * k]); };
// a plate drawn as an outline on one view of the sheet. narrow is how much smaller its outer face is, 0 to 1
export const front = (outline, z0, z1, c, { narrow = .1, ...o } = {}) => hull([...outline.map(([x, y]) => [x, y, z0]), ...shrink(outline, narrow).map(([x, y]) => [x, y, z1])], c, o); // [x, y], from z0 out to z1
export const beside = (outline, x0, x1, c, { narrow = .1, ...o } = {}) => hull([...outline.map(([z, y]) => [x0, y, z]), ...shrink(outline, narrow).map(([z, y]) => [x1, y, z])], c, o); // [z, y], from x0 out to x1
// the eight points of a level slice with its corners cut. Stack a few in one hull() for a forearm or a foot
export const slice = (y, x0, x1, z0, z1, cut = .1) => [[x0 + cut, z0], [x1 - cut, z0], [x1, z0 + cut], [x1, z1 - cut], [x1 - cut, z1], [x0 + cut, z1], [x0, z1 - cut], [x0, z0 + cut]].map(([x, z]) => [x, y, z]);

// ---- where a mark goes ----
// Marks are placed with the sheet's own numbers: [x, y] seen from the front or back, [z, y] seen from the side.
//   side  true to look from the side
//   out   which way that face looks: 1 for the front or his left, -1 for the back or his right
// A flat face through three points. Marks may run past the plate's edge, so it suits vents and frames
export const flat = (a, b, c, { side = false, out = 1 } = {}) => {
  let n = cross(sub(b, a), sub(c, a)); const l = hypot(...n), D = side ? 0 : 2, U = side ? 2 : 0; if (abs(n[D]) < 1e-6 * max(l, 1e-6)) throw Error('flat: those three points are in a line, or edge-on to that view');
  n = n.map(v => v / l * (n[D] * out < 0 ? -1 : 1));
  return ([u, v], h = 0) => { const p = [0, v, 0]; p[U] = u; p[D] = a[D] - ((u - a[U]) * n[U] + (v - a[1]) * n[1]) / n[D]; return p.map((q, i) => q + n[i] * h); }; };
// Whatever plate is really there, however it is angled. Its marks wait for dress() to tell them what they are on
export const on = ({ side = false, out = 1 } = {}) => ({ side, out });
// the spot on those pieces nearest the viewer, h above the surface. null if there is nothing there
const look = (pieces, { side, out }) => { const U = side ? 2 : 0, D = side ? 0 : 2; return ([u, v], h = 0) => {
  let best = -Infinity, hit = null;
  for (const { g } of pieces) { const A = g.attributes.position.array, I = g.index?.array, n = I ? I.length : A.length / 3; for (let t = 0; t < n; t += 3) {
    const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3, bx = A[b + U] - A[a + U], by = A[b + 1] - A[a + 1], cx = A[c + U] - A[a + U], cy = A[c + 1] - A[a + 1], d = bx * cy - by * cx; if (abs(d) < 1e-9) continue;
    const x = u - A[a + U], y = v - A[a + 1], p = (x * cy - y * cx) / d, q = (bx * y - by * x) / d; if (p < 0 || q < 0 || p + q > 1) continue;
    const z = (A[a + D] + (A[b + D] - A[a + D]) * p + (A[c + D] - A[a + D]) * q) * out; if (z > best) { best = z; hit = [a, b, c].map(k => [A[k], A[k + 1], A[k + 2]]); } } }
  if (!hit) return null;
  const k = cross(sub(hit[1], hit[0]), sub(hit[2], hit[0])), l = hypot(...k) * (k[D] * out < 0 ? -1 : 1), p = [0, v, 0]; p[U] = u; p[D] = best * out; return p.map((q, i) => q + k[i] / l * h); }; };
// Lays every waiting mark on the plates in the same list, and gives back finished pieces. under: more plates to look at, without returning them
export const dress = (list, under = []) => { const all = [list].flat(9).filter(Boolean), solid = [...all, ...[under].flat(9)].filter(p => p?.g); return all.map(p => typeof p === 'function' ? p(solid) : p).flat(9).filter(Boolean); };
// dresses his left side, and gives it back with its mirror image
export const pair = (list, under) => { const l = dress(list, under); return [...l, ...mirror(l)]; };
const wait = make => (where, ...a) => typeof where === 'function' ? make(where, ...a) : solid => make(look(solid, where), ...a);
const there = (at, points, what) => points.every(p => at(p)) || (console.warn(`${what}: nothing to sit on near ${points[0].map(v => +v.toFixed(2))}, so it was left out`), false);

// ---- marks. where is flat() or on() ----
export const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
// a thin raised shape with those corners. It cannot bend, so keep one laid with on() inside a single face
export const mark = wait((at, outline, c, { h = .012, bevel = .004, sink = .03 } = {}) => there(at, outline, 'mark') && hull([...outline.map(p => at(p, -sink)), ...outline.map(p => at(p, h))], c, { bevel, step: 9 }));
// a slanted stripe, w wide, from v0 up to v1. lean is how far its top is shifted
export const stripe = (where, u, v0, v1, w, lean, c, o) => mark(where, [[u, v0], [u + w, v0], [u + w + lean, v1], [u + lean, v1]], c, o);
// a dark opening in a thin frame
export const slot = (where, u0, u1, v0, v1, { frame = 'iron', c = 'claw', w = .03 } = {}) => [mark(where, rect(u0 - w, u1 + w, v0 - w, v1 + w), frame, { bevel: .006 }), mark(where, rect(u0, u1, v0, v1), c, { h: .018 })];
export const rivets = wait((at, spots, { r = .02, c = 'claw' } = {}) => spots.filter(p => there(at, [p], 'rivets')).map(p => move(cyl(r, r, .02, c, [0, 0, 0], [0, 0, 0], 7), down(at(p, 0), at(p, 1)).setPosition(V(...at(p, -.005))))));
// a short gouge, from [u, v] along that angle in degrees
export const scratch = (where, u, v, { l = .1, deg = 40, c = 'claw' } = {}) => { const x = cos(deg * Math.PI / 180) * l, y = sin(deg * Math.PI / 180) * l, w = min(.014, l * .2); return mark(where, [[u, v], [u + x, v + y], [u + x / 2 + w, v + y / 2 - w]], c, { h: .004, bevel: .001 }); };
