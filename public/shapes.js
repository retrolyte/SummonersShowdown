// Tools for this model. fasten() and tress() are Auburn's (docs/LIMITS.md, parts worth reusing); the cloth panels are new.
import { BufferAttribute, CatmullRomCurve3 } from 'three';
import { V, clamp, grid, mix, smooth } from 'retros/three/kit.js';
import { curve, leaf } from 'retros/three/forms.js';
import { solid } from 'retros/three/trim.js';
const { min, max } = Math;
export const fasten = (piece, bones, f) => { const P = piece.g.attributes.position, n = P.count, I = new Float32Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = Object.entries(f(P.getX(i), P.getY(i), P.getZ(i))).filter(q => q[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((q, r) => q + r[1], 0); w.forEach(([k, v], j) => { I[i * 4 + j] = bones.indexOf(k); W[i * 4 + j] = v / s; }); } piece.g.setAttribute('skinIndex', new BufferAttribute(I, 4)); piece.g.setAttribute('skinWeight', new BufferAttribute(W, 4)); return piece; };
// a lock of hair with a rounded root. Each point remembers [across, along, width, 1] so the look can paint its shaded side and shine
export const tress = (pts, w, th, c, { belly = .45, root = .5, middle = [0, 7.3, -.1], n = 40, seg = 12, turned = 1 } = {}) => { const cv = new CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), F = []; let o = null;
  for (let j = 0; j <= n; j++) { const p = cv.getPoint(j / n), t = cv.getTangent(j / n), out = p.clone().sub(V(...middle)); out.addScaledVector(t, -out.dot(t)).normalize(); o = o ? o.clone().addScaledVector(t, -o.dot(t)).normalize().lerp(out, .25 * smooth(1, .7, j / n)).normalize() : out; F.push([p, o, V().crossVectors(t, o)]); }
  const wide = t => max(.003, (t < belly ? mix(root, 1, smooth(0, belly, t)) : Math.cos((t - belly) / (1 - belly) * Math.PI / 2) ** .85) * Math.sqrt(min(1, t / .06 + .0001)));
  const piece = solid(grid(seg, n, (u, v) => { const [p, o, b] = F[Math.round(v * n)], a = u * 2 * Math.PI, k = wide(v), x = Math.cos(a) * w * k, q = Math.sin(a), y = (q > 0 ? q : q * .5) * th * k ** .8; return [p.x + b.x * x + o.x * y, p.y + b.y * x + o.y * y, p.z + b.z * x + o.z * y]; }, c, { close: 1 }));
  const m = new Float32Array((n + 1) * (seg + 1) * 4); for (let j = 0; j <= n; j++) for (let i = 0; i <= seg; i++) m.set([turned * Math.cos(i / seg * 2 * Math.PI), j / n, w, 1], (j * (seg + 1) + i) * 4); piece.g.setAttribute('mark', new BufferAttribute(m, 4)); return piece; };
// A hanging panel, from its two edges. a and b are the edges from the top down, [x, y] or [x, y, z]; z(x, y) gives the depth where none is written.
// low(u) moves the hem down, for points. Gives { at } for createCloth(), sheet() for the cloth and trim() for a strip of it, a little thicker
export const hanging = ({ a, b, z = () => 0, low = () => 0 }) => {
  const line = l => { const c = curve(l.map(p => [p[0], p[1], p[2] ?? z(p[0], p[1])])); return t => c.getPointAt(clamp(t)); }, A = line(a), B = line(b), fixed = a[0].length === 3;
  const at = (u, v) => { const p = A(v).lerp(B(v), clamp(u)), y = p.y - low(u) * v ** 3; return [p.x, y, fixed ? p.z : z(p.x, y)]; };
  return { at, sheet: (c, th = .03, nu = 14, nv = 44) => leaf(at, th, c, nu, nv),
    // from, to: [u, v] functions of how far along (t) and across (s) the strip is
    trim: (where, c = 'gold', th = .055, nu = 4, nv = 50) => leaf((s, t) => at(...where(s, t)), th, c, nu, nv) }; };
// A stiff plate laid over a shoulder: rows of points from the neck out to the hem, each row the same way round. A point [x, y, z, 1] is a corner, so a hem can run to a sharp tip.
// sharp: true folds it along its middle row, for a hard shoulder. Gives { sheet, trim } as hanging() does. u runs round, v from the neck to the hem
export const draped = (rows, sharp = false) => { const run = r => { const cut = r.map((p, i) => p[3] ? i : -1).filter(i => i > 0), ends = [0, ...cut, r.length - 1], C = ends.slice(1).map((b, i) => curve(r.slice(ends[i], b + 1).map(p => p.slice(0, 3)))), N = r.length - 1; return u => { const x = clamp(u) * N; let k = 0; while (k < C.length - 1 && x > ends[k + 1]) k++; return C[k].getPoint(clamp((x - ends[k]) / (ends[k + 1] - ends[k]))); }; }, R = rows.map(run);
  const at = (u, v) => { const P = R.map(f => f(u)); if (P.length === 2) return P[0].lerp(P[1], v).toArray(); if (sharp) return v < .5 ? P[0].lerp(P[1], v * 2).toArray() : P[1].lerp(P[2], v * 2 - 1).toArray(); const c = new CatmullRomCurve3(P, false, 'centripetal'); return c.getPoint(clamp(v)).toArray(); };
  return { at, sheet: (c, th = .05, nu = 40, nv = 14) => leaf(at, th, c, nu, nv), trim: (where, c = 'gold', th = .078, nu = 4, nv = 60) => leaf((a, t) => at(...where(a, t)), th, c, nu, nv) }; };
// A band right round a limb or a waist, lying on the solid f. axis(y) is the middle, [x, z]. low and top give its edges, asked with (x, z) on the surface and s, how far to the side (0 front and back, 1 at the sides, signed).
// Straight lines in s make a clean V in front and behind. off: how far it stands out, or a function of s
export const hooped = (f, axis, low, top, off = .03) => {
  const cast = (a, y) => { const [cx, cz] = axis(y), S = Math.sin(a), C = Math.cos(a); let lo = 0, hi = .05; while (f(cx + S * hi, y, cz + C * hi) < 0 && hi < 2) { lo = hi; hi += .05; } for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; f(cx + S * m, y, cz + C * m) < 0 ? lo = m : hi = m; } return [cx + S * lo, cz + C * lo, S, C]; };
  const at = (u, v, up = 0) => { const a = (u + .5) * 2 * Math.PI, s = Math.sin(a); let y = (low(0, 0, s, Math.cos(a)) + top(0, 0, s, Math.cos(a))) / 2, p; for (let i = 0; i < 4; i++) { p = cast(a, y); y = mix(low(p[0], p[1], s, p[3]), top(p[0], p[1], s, p[3]), v); } p = cast(a, y); const o = (typeof off === 'function' ? off(s, v, p[3]) : off) + up; return [p[0] + p[2] * o, y, p[1] + p[3] * o]; };
  const ring = (v0, v1, c, th, nu, nv, up) => { const w = nu + 1, e = .02, P = (i, v, k) => at(i === nu ? 0 : i / nu, v, up + k); return solid(grid(nu, 2 * nv + 2, (u, v) => { const i = Math.round(u * nu), j = Math.round(v * (2 * nv + 2)); return j <= nv ? P(i, mix(v0, v1, j / nv), th / 2) : j <= 2 * nv + 1 ? P(i, mix(v1, v0, (j - nv - 1) / nv), -th / 2) : P(i, v0, th / 2); }, c)); };
  return { at, sheet: (c, th = .05, nu = 72, nv = 6) => ring(0, 1, c, th, nu, nv, 0), trim: (v0, v1, c = 'gold', th = .058, up = .014, nu = 72) => ring(v0, v1, c, th, nu, 2, up) }; };
export { clamp, mix, smooth };
