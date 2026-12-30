// Clothes laid on a body: hanging panels, dresses and coats on a ring, stiff shoulder layers, belts and bands. at() of each goes straight into createCloth().
import { CatmullRomCurve3 } from 'three';
import { V, clamp, grid, mix } from 'retros/three/kit.js';
import { curve, leaf } from 'retros/three/forms.js';
import { solid } from 'retros/three/trim.js';
const { min, sin, cos, hypot, PI } = Math;

// Straight runs between hard corners, for a ragged or pointed hem: bent([[u, height], ...]) gives a function of u. glide() in forms.js is the smooth one
export const bent = l => x => { let k = 0; while (k < l.length - 2 && x > l[k + 1][0]) k++; return mix(l[k][1], l[k + 1][1], clamp((x - l[k][0]) / (l[k + 1][0] - l[k][0]))); }; // straight runs between hard corners

// A panel of a dress, skirt or coat, laid on a ring: ringAt(degrees from the front, height, how far out) gives a point.
// top and hem: heights. T and B: [from, to] in degrees at its top and its hem. hem: a height, [[u, height], ...] with hard corners, or a function of u.
// pleat(u, v) moves it out and in. lean: over 1 holds the top's degrees longer. Gives { at, h, sheet, strip, side, foot }: strip, side and foot lay trim on it.
// Several pans on one ringAt(), each with a bigger up, move as one cloth and never cut through each other
export const pan = (ringAt, { T, B, top, hem, up = 0, pleat = () => 0, lean = 1 }) => { const h = typeof hem === 'function' ? hem : typeof hem === 'number' ? () => hem : bent(hem), at = (u, v, more = 0) => { const y = mix(top, h(clamp(u)), v), k = v ** lean; return ringAt(mix(mix(T[0], T[1], u), mix(B[0], B[1], u), k), y, up + more + pleat(u, v)); }, wide = v => { const a = at(0, v), b = at(.5, v), c = at(1, v); return hypot(a[0] - b[0], a[2] - b[2]) + hypot(c[0] - b[0], c[2] - b[2]); };
  const strip = (f, c, th, more, nu, nv) => leaf((s, t) => { const [u, v] = f(s, t); return at(u, v, more); }, th, c, nu, nv);
  return { at, h, sheet: (c, th = .028, nu = 30, nv = 34) => leaf((u, v) => at(u, v), th, c, nu, nv), strip,
    side: (which, w, c = 'gold', v0 = 0, v1 = 1, th = .045, more = .012) => strip((s, t) => { const v = mix(v0, v1, t), k = w / wide(v); return [which ? 1 - s * k : s * k, v]; }, c, th, more, 3, 44),
    foot: (w, c = 'gold', u0 = 0, u1 = 1, th = .045, more = .012, nv = 48) => strip((s, t) => { const u = mix(u0, u1, t); return [u, 1 - s * w / (top - h(u))]; }, c, th, more, 3, nv) }; };

// A flat hanging panel, from its two edges. a and b: the edges from the top down, [x, y] or [x, y, z]. z(x, y) gives the depth where none is written.
// low(u) moves the hem down, for points. Gives { at, sheet, trim }
export const hanging = ({ a, b, z = () => 0, low = () => 0 }) => {
  const line = l => { const c = curve(l.map(p => [p[0], p[1], p[2] ?? z(p[0], p[1])])); return t => c.getPointAt(clamp(t)); }, A = line(a), B = line(b), fixed = a[0].length === 3;
  const at = (u, v) => { const p = A(v).lerp(B(v), clamp(u)), y = p.y - low(u) * v ** 3; return [p.x, y, fixed ? p.z : z(p.x, y)]; };
  return { at, sheet: (c, th = .03, nu = 14, nv = 44) => leaf(at, th, c, nu, nv),
    // from, to: [u, v] functions of how far along (t) and across (s) the strip is
    trim: (where, c = 'gold', th = .055, nu = 4, nv = 50) => leaf((s, t) => at(...where(s, t)), th, c, nu, nv) }; };

// A stiff plate laid over a shoulder: rows of points from the neck out to the hem, each row the same way round. A point [x, y, z, 1] is a corner, so a hem can run to a sharp tip.
// sharp: true folds it along its middle row. Gives { at, sheet, trim }. u runs round, v from the neck to the hem
export const draped = (rows, sharp = false) => { const run = r => { const cut = r.map((p, i) => p[3] ? i : -1).filter(i => i > 0), ends = [0, ...cut, r.length - 1], C = ends.slice(1).map((b, i) => curve(r.slice(ends[i], b + 1).map(p => p.slice(0, 3)))), N = r.length - 1; return u => { const x = clamp(u) * N; let k = 0; while (k < C.length - 1 && x > ends[k + 1]) k++; return C[k].getPoint(clamp((x - ends[k]) / (ends[k + 1] - ends[k]))); }; }, R = rows.map(run);
  const at = (u, v) => { const P = R.map(f => f(u)); if (P.length === 2) return P[0].lerp(P[1], v).toArray(); if (sharp) return v < .5 ? P[0].lerp(P[1], v * 2).toArray() : P[1].lerp(P[2], v * 2 - 1).toArray(); const c = new CatmullRomCurve3(P, false, 'centripetal'); return c.getPoint(clamp(v)).toArray(); };
  return { at, sheet: (c, th = .05, nu = 40, nv = 14) => leaf(at, th, c, nu, nv), trim: (where, c = 'gold', th = .078, nu = 4, nv = 60) => leaf((a, t) => at(...where(a, t)), th, c, nu, nv) }; };

// A band right round a limb, waist or gun, lying on the solid f. axis(y) gives its middle, [x, z]. low(s, c) and top(s, c) are heights, where s is 1 on the figure's left and c is 1 in front.
// off: how far out, a number or off(s, v, c). Gives { at, sheet }. at(u, v): u = 0 and 1 are the back, .5 the front
export const hooped = (f, axis, low, top, off = .03) => {
  const cast = (a, y) => { const [cx, cz] = axis(y), S = sin(a), C = cos(a); let lo = 0, hi = .05; while (f(cx + S * hi, y, cz + C * hi) < 0 && hi < 2) { lo = hi; hi += .05; } for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; f(cx + S * m, y, cz + C * m) < 0 ? lo = m : hi = m; } return [cx + S * lo, cz + C * lo, S, C]; };
  const at = (u, v, up = 0) => { const a = (u + .5) * 2 * PI, s = sin(a), y = mix(low(s, cos(a)), top(s, cos(a)), v), p = cast(a, y), o = (typeof off === 'function' ? off(s, v, p[3]) : off) + up; return [p[0] + p[2] * o, y, p[1] + p[3] * o]; };
  return { at, sheet: (c, th = .05, nu = 72, nv = 6) => { const P = (i, v, k) => at(i === nu ? 0 : i / nu, v, k); return solid(grid(nu, 2 * nv + 2, (u, v) => { const i = Math.round(u * nu), j = Math.round(v * (2 * nv + 2)); return j <= nv ? P(i, j / nv, th / 2) : j <= 2 * nv + 1 ? P(i, 1 - (j - nv - 1) / nv, -th / 2) : P(i, 0, th / 2); }, c)); } }; };

// A torn hat brim or any ragged ring: r(degrees from the front) is its edge, r0 its hole, y(degrees, distance) its height
export const brim = (r, r0, y, th, c, nu = 300, nv = 7) => solid(grid(nu, 2 * nv + 2, (u, v) => { const i = Math.round(u * nu) % nu, j = Math.round(v * (2 * nv + 2)), a = i / nu * 360, k = j <= nv ? j / nv : j <= 2 * nv + 1 ? 1 - (j - nv - 1) / nv : 0, d = mix(r0, r(a), k), s = j <= nv || j === 2 * nv + 2 ? 1 : -1, t = th * (1 - .55 * k ** 6); return [sin(a * PI / 180) * d, y(a, d) + s * t / 2, cos(a * PI / 180) * d]; }, c));
