// Trim and flat shapes laid on a model: piping, emblems, seams, belts, rope. Pieces are { g, c } like everywhere else.
//   const front = onto((x, y, z) => body.at(['torso'], x, y, z));      the front of a solid. onto(f, -1) is the back
//   patch(front, [[-.2, 6], [.2, 6], [0, 5.6]], 'gold')                a flat shape on it, from its outline in x and y
//   band(front, [[-.3, 6.2], [0, 6], [.3, 6.2]], .05, 'gold')          a line of even width along points, with clean corners
// A map from body.map() works too: its points are [degrees, height], so pass band() k = radius * PI / 180 to keep the width true.
import { BufferAttribute } from 'three';
import { V, clamp, mix, tube, strap, shell, smin } from './kit.js';

const { sin, cos, max, min, hypot, floor, PI } = Math;
export const U = 180 / PI; // tells shell() the outline is in plain units, not degrees
// flat onto the front (s 1) or back (s -1) of a solid: finds the surface straight ahead of (x, y)
export const onto = (f, s = 1, far = 1.1) => (x, y) => { let z = far; for (let i = 0; i < 40; i++) { const d = f(s * x, y, s * z); if (d < .001) break; z -= max(d * .8, .002); if (z < -.2) break; } return [s * x, y, s * z]; };
export const PLATE = { R: U, th: .03, h: .02, rim: 0, crown: 0, lift: .02 };
export const patch = (map, outline, c, o = {}) => shell(map, outline.map(p => [...p, p[2] || 0].slice(0, 3)), { ...PLATE, c, ...o });
// a band of even width along a run of points, with mitred corners. Points are in the map's own terms, k turns across-units into real ones
export const band = (map, pts, w, c, o = {}, k = 1) => { const q = pts.map(([a, y]) => [a * k, y]), n = q.length, L = [], R = []; for (let i = 0; i < n; i++) { const a = q[max(0, i - 1)], b = q[i], d = q[min(n - 1, i + 1)], u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - b[0], d[1] - b[1]], N = t => { const l = hypot(...t) || 1; return [-t[1] / l, t[0] / l]; }, p = i ? N(u) : N(v), r = i < n - 1 ? N(v) : N(u), s = [p[0] + r[0], p[1] + r[1]], l = s[0] * s[0] + s[1] * s[1], t = min(w / l, w * .9); L.push([(b[0] + s[0] * t) / k, b[1] + s[1] * t]); R.unshift([(b[0] - s[0] * t) / k, b[1] - s[1] * t]); } return patch(map, [...L, ...R], c, { h: min(.02, w * .4), th: .016, ...o }); };
// turns a closed piece right way out, whichever way its corners were listed. For shapes you make yourself with grid()
export const solid = p => { const P = p.g.attributes.position, I = p.g.index.array; let v = 0; const a = V(), b = V(), c = V(), M = V(); for (let i = 0; i < P.count; i++) M.add(a.fromBufferAttribute(P, i)); M.divideScalar(P.count); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]).sub(M); b.fromBufferAttribute(P, I[i + 1]).sub(M); c.fromBufferAttribute(P, I[i + 2]).sub(M); v += a.dot(b.cross(c)); } if (v < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } p.g.computeVertexNormals(); } return p; };
// a flat band round something, given a map(degrees, height) of it. y is a height, or a height for each angle
export const hoop = (map, y, lift, w, c, th = .03, n = 64) => { const Y = typeof y === 'function' ? y : () => y, spot = a => { const p = map(a * U, Y(a)), q = map(a * U + 180, Y(a)), x = p[0] - q[0], z = p[2] - q[2], l = hypot(x, z) || 1; return [p[0] + x / l * lift, Y(a), p[2] + z / l * lift]; }; return strap(Array.from({ length: 36 }, (_, i) => spot(i / 36 * 2 * PI)), (p, t) => [sin(t * 2 * PI), .04, cos(t * 2 * PI)], w, th, c, n, true); };
export const circle = (r, n = 40, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(i / n * 2 * PI), y + r * sin(i / n * 2 * PI)]);
// several pieces of one stuff as one piece, for bind()
// Keeps everything stored on the points (hot marks, colours, soft spots...). A piece without one gets 0, or white for colour
export const merge = l => {
  const names = new Map(), I = []; let n = 0; for (const { g } of l) for (const k in g.attributes) if (!names.has(k)) names.set(k, g.attributes[k].itemSize); if (!names.has('edge')) names.set('edge', 1);
  const out = Object.fromEntries([...names.keys()].map(k => [k, []]));
  for (const { g } of l) { const c = g.attributes.position.count; for (const [k, w] of names) { const a = g.attributes[k]; if (a) for (let i = 0; i < c; i++) for (let j = 0; j < w; j++) out[k].push(a.getComponent(i, j)); else for (let i = 0; i < c * w; i++) out[k].push(k === 'color' ? 1 : 0); } for (const i of g.index.array) I.push(i + n); n += c; }
  const g = l[0].g.clone(); for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); for (const [k, w] of names) g.setAttribute(k, new BufferAttribute(new Float32Array(out[k]), w)); g.setIndex(I); return { g, c: l[0].c };
};
// how far (x, y) is outside a flat shape
export const polyAt = (L, x, y) => { let m = 9, c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const [ax, ay] = L[j], [bx, by] = L[i], ux = bx - ax, uy = by - ay, t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)); m = min(m, hypot(x - ax - ux * t, y - ay - uy * t)); if (by > y !== ay > y && x < (ax - bx) * (y - by) / (ay - by) + bx) c = !c; } return c ? -m : m; };
// a value read along a run of [at, value]
export const line = (L, x) => { let i = 0; while (i < L.length - 2 && x > L[i + 1][0]) i++; return mix(L[i][1], L[i + 1][1], clamp((x - L[i][0]) / (L[i + 1][0] - L[i][0]))); };
export const smax = (a, b, k) => -smin(-a, -b, k);
// three strands wound round each other. out is a direction the rope never runs along
export const braid = (pts, r, out, turns, closed, c = 'rope') => { const n = pts.length * 4, P = pts.map(p => V(...p)), M = P.length, at_ = t => { const x = t * (closed ? M : M - 1), i = min(floor(x), closed ? M - 1 : M - 2), f = x - i, g = j => P[closed ? (j + M) % M : clamp(j, 0, M - 1)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return V(...['x', 'y', 'z'].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3))); };
  return [0, 1, 2].map(s => { const L = Array.from({ length: closed ? n : n + 1 }, (_, i) => { const t = i / n, p = at_(t), q = at_(closed ? (t + .004) % 1 : min(1, t + .004)).sub(at_(closed ? (t + .996) % 1 : max(0, t - .004))).normalize(), N = V(...(typeof out === 'function' ? out(p) : out)); N.addScaledVector(q, -N.dot(q)).normalize(); const B = V().crossVectors(q, N), a = (t * turns + s / 3) * 2 * PI; return p.addScaledVector(N, cos(a) * r * .5).addScaledVector(B, sin(a) * r * .62).toArray(); }); return tube(L, r * .6, c, 7, n * 2, closed); }); };
