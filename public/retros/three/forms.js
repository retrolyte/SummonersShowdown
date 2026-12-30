// Horns, blades, claws, thin sheets and domes: shapes swept or laid from a few points. From the insect knight and the six insect warriors.
// Pieces are { g: geometry, c: what it is made of }, like everywhere else in this set. Drawn for a figure about 8 tall.
//
//   sweep([[0, 7.7, .7], [0, 8.4, 0], [0, 8.6, -.7]], [.03, .14, 0], [.05, .1, 0], [0, 1, .5], 'horn')     a swept-back horn
//   const h = sweep(...); [h, h.strip([-10, 0], [10, 0], .1, 1, 'gold')]                                    with a stripe down its edge
//   leaf((u, v) => [x, y, z], .035, 'wing')                                                                 a wing, fin, ear or petal
//   lens([.26, 7.7, .5], [.15, .15, -.18], [-.04, .1, .04], .05, 'eye')                                     an eye, gem or button at any tilt
//   const leg = stack([[.7, .5, .9, -.5, 0], [2, .2, .95, -.7, .06], [4, .02, 1.1, -.8, .6]])                a limb or body from a sheet's own measurements, for skinOf()
//
// horn() in parts.js is still the quickest way to a plain round one.
import * as T from 'three';
import { V, clamp, mix, grid } from './kit.js';
import { smax, solid } from './trim.js';

const { sin, cos, PI, abs, sign, min, floor } = Math;
// a number, a list spread evenly from 0 to 1, or a function: all become a function of t
export const along = v => typeof v === 'function' ? v : Array.isArray(v) ? t => { const x = clamp(t) * (v.length - 1), i = min(floor(x), v.length - 2); return mix(v[i], v[i + 1], (f => f * f * (3 - 2 * f))(x - i)); } : () => v;
// one smooth line through points, with no loops where they are close together
export const curve = pts => new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal');
// an open strip, turned so that corner (i, j) of it faces out(). w is how many corners a row has
export const facing = (make, out, i, j, w) => { const p = make(false), N = p.g.attributes.normal, k = j * w + i, o = out(); return N.getX(k) * o.x + N.getY(k) * o.y + N.getZ(k) * o.z < 0 ? make(true) : p; };

// A horn, claw, blade or crest along points. a is half its width toward `up`, b half its thickness the other way: a number, a list spread
// evenly along it, or a function of t (0 at the first point, 1 at the last). End both lists in 0 for a point; blunt ends are closed with a crisp rim.
//   sharp   1 is oval, 2 has two keen edges, under 1 is boxy
//   n, seg  how many rows along it, and corners round it
// strip(from, to, t0, t1, c, lift) gives a stripe on it between two angles, over part of its length. 0 degrees is the `up` edge, 90 a flat side.
// The angles can change along it, like a and b. Ask for stripes before you mirror() the piece
export function sweep(pts, a, b, up, c, { n = 30, seg = 20, sharp = 1.35 } = {}) {
  const cv = curve(pts), A = along(a), B = along(b), U = V(...up), t_ = V(), p_ = V();
  const spot = (t, ang, lift = 0, shut = 1) => { cv.getPoint(t, p_); cv.getTangent(t, t_); const u = U.clone().addScaledVector(t_, -U.dot(t_)).normalize(), v = V().crossVectors(t_, u), k = cos(ang), s = sin(ang), x = (A(t) + lift) * k * shut, y = (B(t) + lift) * sign(s) * abs(s) ** sharp * shut; return [p_.x + u.x * x + v.x * y, p_.y + u.y * x + v.y * y, p_.z + u.z * x + v.z * y]; };
  const open0 = A(0) > .012 ? 2 : 0, open1 = A(1) > .012 ? 2 : 0, rows = n + open0 + open1, w = seg + 1;
  const piece = solid(grid(seg, rows, (u, v) => { const j = Math.round(v * rows), q = u * 2 * PI; return j < open0 ? spot(0, q, 0, j ? .82 : 0) : j > rows - open1 ? spot(1, q, 0, j === rows ? 0 : .82) : spot((j - open0) / n, q); }, c, { close: 1 }));
  // at a point, the normals run on along it, so cel.js's ink comes to a point too instead of ending in a square block
  const N = piece.g.attributes.normal; for (const [t, j, s] of [[0, 0, -1], [1, rows, 1]]) if (A(t) < .006) { cv.getTangent(t, t_).multiplyScalar(s); for (let i = 0; i < w; i++) N.setXYZ(j * w + i, t_.x, t_.y, t_.z); }
  piece.strip = (from, to, t0, t1, stuff, lift = .012) => { const F = along(from), G = along(to), S = [[0, -.012], [.06, lift], [.5, lift * 1.2], [.94, lift], [1, -.012]], mid = (F(.5) + G(.5)) / 2 * PI / 180, tm = mix(t0, t1, .5);
    return facing(flip => grid(4, n, (u, v) => { const [k, l] = S[Math.round(u * 4)], t = mix(t0, t1, v); return spot(t, mix(F(v), G(v), k) * PI / 180, l * min(1, (1 - t) * 14 + .05)); }, stuff, { flip }), () => V(...spot(tm, mid, .05)).sub(V(...spot(tm, mid, 0))), 2, n >> 1, 5); };
  return piece;
}

// A thin sheet with a rounded rim, th thick, from where(u, v) => [x, y, z] for u and v from 0 to 1. v runs along it, and it can narrow to a point at either end
export function leaf(where, th, c, nu = 24, nv = 60) {
  const e = .004, at = (u, v, s) => { const p = V(...where(u, v)), a = V(...where(clamp(u + e), v)).sub(V(...where(clamp(u - e), v))), b = V(...where(u, clamp(v + e))).sub(V(...where(u, clamp(v - e)))), N = a.cross(b); N.lengthSq() > 1e-14 ? N.normalize() : N.set(0, 0, 0); return p.addScaledVector(N, s * th / 2 * min(1, 9 * min(u, 1 - u) + .12, 14 * min(v, 1 - v) + .05)).toArray(); };
  return solid(grid(nu * 2, nv, (u, v) => u <= .5 ? at(u * 2, v, 1) : at(2 - u * 2, v, -1), c, { close: 1 }));
}

// A dome on a flat base at p. A and B are its half-axes as vectors, and it bulges `high` toward A x B. point over 1 pinches the ends of A, for an almond.
// sink lowers it. Its back is open, so set it into something
export function lens(p, A, B, high, c, { rings = 26, seg = 56, point = 1.5, sink = 0 } = {}) {
  const a = V(...A), b = V(...B), N = V().crossVectors(a, b).normalize(), P = V(...p).addScaledVector(N, -sink);
  return facing(flip => grid(seg, rings, (u, v) => { const q = u * 2 * PI, r = sin(v * PI / 2), s = sin(q); return P.clone().addScaledVector(a, r * cos(q)).addScaledVector(b, r * sign(s) * abs(s) ** point).addScaledVector(N, high * cos(v * PI / 2)).toArray(); }, c, { flip, close: 1 }), () => N, 4, 6, seg + 1);
}

// A value read along [[at, value], ...] as one smooth curve. For outlines measured off a sheet: read() in kit.js and line() in trim.js leave a corner at every point
export const glide = L => y => { let i = 0; while (i < L.length - 2 && y > L[i + 1][0]) i++; const g = j => L[clamp(j, 0, L.length - 1)], m = j => { const a = g(j - 1), b = g(j + 1); return (b[1] - a[1]) / (b[0] - a[0]); }, [x0, y0] = L[i], [x1, y1] = L[i + 1], h = x1 - x0, t = clamp((y - x0) / h), q = t * t, c = q * t; return (2 * c - 3 * q + 1) * y0 + (c - 2 * q + t) * h * m(i) + (3 * q - 2 * c) * y1 + (c - q) * h * m(i + 1); };

// A solid from measurements read off a sheet, for skinOf(), wrap.js and trim.js: f(x, y, z) says how far outside it a point is, about.
// rows are [height, x from, x to, back, front], lowest first: the widths off the front view, the depths off the side view. Both outlines then match at once
//   e    how boxy it is across: 2 is an oval, more is squarer
//   k    how rounded its two ends are
// f.read(i, y) is one measurement at a height: 0 and 1 for the sides, 2 for the back, 3 for the front. For half a body, ask with abs(x)
export function stack(rows, { e = 2.15, k = .06 } = {}) {
  if (rows.length < 2) throw Error('stack: needs at least two rows'); for (let i = 0; i < rows.length; i++) { if (i && rows[i][0] <= rows[i - 1][0]) throw Error(`stack: rows go from the lowest up, but ${rows[i][0]} comes after ${rows[i - 1][0]}`); if (rows[i][1] >= rows[i][2] || rows[i][3] >= rows[i][4]) throw Error(`stack: the row at ${rows[i][0]} has no width or depth. A row is [height, x from, x to, back, front]`); }
  const lo = rows[0][0], hi = rows.at(-1)[0], N = 500, T = [1, 2, 3, 4].map(c => { const g = glide(rows.map(r => [r[0], r[c]])); return Float32Array.from({ length: N + 1 }, (_, i) => g(mix(lo, hi, i / N))); });
  const read = (c, y) => { const u = clamp((y - lo) / (hi - lo)) * N, i = min(N - 1, floor(u)); return mix(T[c][i], T[c][i + 1], u - i); };
  const f = (x, y, z) => { const a = read(0, y), b = read(1, y), p = read(2, y), q = read(3, y), w = (b - a) / 2, d = (q - p) / 2, X = abs((x - (a + b) / 2) / w), Z = abs((z - (p + q) / 2) / d), r = (X ** e + Z ** e) ** (1 / e), side = r < 1e-5 ? -min(w, d) : (r - 1) * r / Math.max(1e-5, Math.hypot(X / w, Z / d)); return smax(side, Math.max(lo - y, y - hi), k); };
  f.read = read; return f;
}
