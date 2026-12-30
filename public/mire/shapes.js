// Tools for this model. fasten() is Auburn's and hooped() is Vesper's (their shapes.js); rope(), drip() and between() are new.
import { BufferAttribute, CatmullRomCurve3 } from 'three';
import { V, clamp, grid, mix, smooth } from 'retros/three/kit.js';
import { curve, leaf, sweep } from 'retros/three/forms.js';
import { solid } from 'retros/three/trim.js';
import { mark } from 'retros/three/paint.js';
const { min, max, sin, cos, PI } = Math;
export const fasten = (piece, bones, f) => { const P = piece.g.attributes.position, n = P.count, I = new Float32Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = Object.entries(f(P.getX(i), P.getY(i), P.getZ(i))).filter(q => q[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((q, r) => q + r[1], 0); w.forEach(([k, v], j) => { I[i * 4 + j] = bones.indexOf(k); W[i * 4 + j] = v / s; }); } piece.g.setAttribute('skinIndex', new BufferAttribute(I, 4)); piece.g.setAttribute('skinWeight', new BufferAttribute(W, 4)); return piece; };
// a band right round a limb or waist, lying on the solid f. See Vesper's shapes.js
export const hooped = (f, axis, low, top, off = .03) => {
  const cast = (a, y) => { const [cx, cz] = axis(y), S = sin(a), C = cos(a); let lo = 0, hi = .05; while (f(cx + S * hi, y, cz + C * hi) < 0 && hi < 2) { lo = hi; hi += .05; } for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; f(cx + S * m, y, cz + C * m) < 0 ? lo = m : hi = m; } return [cx + S * lo, cz + C * lo, S, C]; };
  const at = (u, v, up = 0) => { const a = (u + .5) * 2 * PI, s = sin(a), y = mix(low(s, cos(a)), top(s, cos(a)), v), p = cast(a, y), o = (typeof off === 'function' ? off(s, v, p[3]) : off) + up; return [p[0] + p[2] * o, y, p[1] + p[3] * o]; };
  return { at, sheet: (c, th = .05, nu = 72, nv = 6) => { const P = (i, v, k) => at(i === nu ? 0 : i / nu, v, k); return solid(grid(nu, 2 * nv + 2, (u, v) => { const i = Math.round(u * nu), j = Math.round(v * (2 * nv + 2)); return j <= nv ? P(i, j / nv, th / 2) : j <= 2 * nv + 1 ? P(i, 1 - (j - nv - 1) / nv, -th / 2) : P(i, 0, th / 2); }, c)); } }; };
// A twisted rope through points. strands: how many show round it. twist: turns for each unit of length. closed: a loop, with no ends
export const rope = (pts, r, c, { strands = 3, twist = 2.6, closed = false, n = null, seg = 14, ends = 1 } = {}) => {
  const cv = new CatmullRomCurve3(pts.map(p => V(...p)), closed, 'centripetal'), L = cv.getLength(), N = n ?? Math.ceil(L / (r * .55)), turns = closed ? Math.max(1, Math.round(L * twist)) : L * twist, F = cv.computeFrenetFrames(N, closed);
  const p = solid(grid(seg, N, (u, v) => { const j = Math.round(v * N), q = cv.getPointAt(closed && j === N ? 0 : v), a = u * 2 * PI, k = r * (1 + .16 * cos(strands * (a - v * turns * 2 * PI / strands))) * (closed ? 1 : ends * Math.sqrt(min(1, min(v, 1 - v) * N / 2 + .02)) + 1 - ends), A = closed && j === N ? 0 : j; return q.addScaledVector(F.normals[A], cos(a) * k).addScaledVector(F.binormals[A], sin(a) * k).toArray(); }, c, { close: 1 }));
  const m = new Float32Array((N + 1) * (seg + 1) * 4); for (let j = 0; j <= N; j++) for (let i = 0; i <= seg; i++) m.set([i / seg - j / N * turns / strands, 0, strands, 1], (j * (seg + 1) + i) * 4); if (p.g.attributes.position.count * 4 === m.length) p.g.setAttribute('mark', new BufferAttribute(m, 4)); return p; };
// a hanging drip of slime: thick where it starts, a thread, then a drop
export const drip = ([x, y, z], len, r, c = 'slime', bend = 0) => { const k = t => { const L = len / r, q = (1 - t) * L, drop = 1.25, b = q < drop * 2 ? drop * Math.sqrt(max(0, 1 - (q / drop - 1) ** 2)) * mix(1, .55, smooth(drop, drop * 2, q)) : 0; return r * max(b, t > .97 ? 0 : mix(.26, 1.2, smooth(.3, 0, t)) + .5 * smooth(drop * 3.4, drop * 1.6, q)) * Math.sqrt(clamp(t / .035)) * (t > .999 ? 0 : 1); }; return sweep(Array.from({ length: 9 }, (_, i) => [x + bend * sin(i / 8 * PI), y - len * i / 8, z]), k, k, [0, 0, 1], c, { n: 64, seg: 12, sharp: 1 }); };
// a web between two fingers or toes: A and B are curves, from a to b along them. hollow: how deep the free edge is scooped out. sag moves its middle
export const between = (A, B, c, { from = 0, to = 1, hollow = .3, th = .04, sag = [0, 0, 0], nu = 12, nv = 20 } = {}) => leaf((u, v) => { const s = sin(PI * u), t = mix(from, to * (1 - hollow * s), v), p = A.getPoint(clamp(t)).lerp(B.getPoint(clamp(t)), u), k = s * v; return [p.x + sag[0] * k, p.y + sag[1] * k, p.z + sag[2] * k]; }, th, c, nu, nv);
// numbers for the grain in look.js: lines run along `along`, `many` of them to a unit across `across`
export const grain = (p, across, along, many = 9) => mark(p, (x, y, z) => { const d = (a, o) => a[0] * x + a[1] * y + a[2] * z; return [d(across), d(along), many, 1]; });
export { clamp, mix, smooth, curve, leaf, sweep };
