// Small things laid on or made for a model: painted strokes, holes, ropes, webs, drips, and moving parts that were drawn flat.
import { BufferAttribute, CatmullRomCurve3, Matrix4 } from 'three';
import { V, clamp, grid, mix, smooth } from 'retros/three/kit.js';
import { leaf, sweep } from 'retros/three/forms.js';
import { solid } from 'retros/three/trim.js';
import { mark } from 'retros/three/paint.js';
const { min, max, sin, cos, hypot, PI } = Math;

// Moves pieces drawn at the origin: o is where, x, y and z say which way their own axes point. For guns, hats, buckles
export const place = (list, o, x, y, z) => { const m = new Matrix4().makeBasis(V(...x), V(...y), V(...z)).setPosition(V(...o)); return [list].flat(9).map(p => { p.g.applyMatrix4(m); return p; }); };

// A painted stroke on any surface: at(x, y) gives a point on it, pts are [x, y, half its width]. For swirls, wear and tear, read straight off the sheet
export const brush = (at, pts, c, { th = .014, n = 44 } = {}) => { const cv = new CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2])), false, 'centripetal'); return leaf((u, v) => { const q = cv.getPoint(clamp(v)), t = cv.getTangent(clamp(v)), l = hypot(t.x, t.y) || 1, w = max(q.z, .0005) * (u * 2 - 1); return at(q.x - t.y / l * w, q.y + t.x / l * w); }, th, c, 4, n); };

// Cuts a hole right through a sheet: every triangle whose middle test(x, y, z) says is in it goes. Ragged on a coarse mesh: a dark stroke with a lighter one round it can look cleaner
export const punch = (p, test) => { const P = p.g.attributes.position, I = Array.from(p.g.index.array), out = []; for (let i = 0; i < I.length; i += 3) { const m = [0, 1, 2].map(k => (P.getComponent(I[i], k) + P.getComponent(I[i + 1], k) + P.getComponent(I[i + 2], k)) / 3); if (!test(...m)) out.push(I[i], I[i + 1], I[i + 2]); } p.g.setIndex(out); return p; };

// A twisted rope through points. strands: how many show round it. twist: turns for each unit of length. closed: a loop, with no ends. strands: 1 makes a plain ring
export const rope = (pts, r, c, { strands = 3, twist = 2.6, closed = false, n = null, seg = 14, ends = 1 } = {}) => {
  const cv = new CatmullRomCurve3(pts.map(p => V(...p)), closed, 'centripetal'), L = cv.getLength(), N = n ?? Math.ceil(L / (r * .55)), turns = closed ? Math.max(1, Math.round(L * twist)) : L * twist, F = cv.computeFrenetFrames(N, closed);
  const p = solid(grid(seg, N, (u, v) => { const j = Math.round(v * N), q = cv.getPointAt(closed && j === N ? 0 : v), a = u * 2 * PI, k = r * (1 + .16 * cos(strands * (a - v * turns * 2 * PI / strands))) * (closed ? 1 : ends * Math.sqrt(min(1, min(v, 1 - v) * N / 2 + .02)) + 1 - ends), A = closed && j === N ? 0 : j; return q.addScaledVector(F.normals[A], cos(a) * k).addScaledVector(F.binormals[A], sin(a) * k).toArray(); }, c, { close: 1 }));
  const m = new Float32Array((N + 1) * (seg + 1) * 4); for (let j = 0; j <= N; j++) for (let i = 0; i <= seg; i++) m.set([i / seg - j / N * turns / strands, 0, strands, 1], (j * (seg + 1) + i) * 4); if (p.g.attributes.position.count * 4 === m.length) p.g.setAttribute('mark', new BufferAttribute(m, 4)); return p; };

// A hanging drip of slime, wax or water: thick where it starts, a thread, then a drop
export const drip = ([x, y, z], len, r, c = 'slime', bend = 0) => { const k = t => { const L = len / r, q = (1 - t) * L, drop = 1.25, b = q < drop * 2 ? drop * Math.sqrt(max(0, 1 - (q / drop - 1) ** 2)) * mix(1, .55, smooth(drop, drop * 2, q)) : 0; return r * max(b, t > .97 ? 0 : mix(.26, 1.2, smooth(.3, 0, t)) + .5 * smooth(drop * 3.4, drop * 1.6, q)) * Math.sqrt(clamp(t / .035)) * (t > .999 ? 0 : 1); }; return sweep(Array.from({ length: 9 }, (_, i) => [x + bend * sin(i / 8 * PI), y - len * i / 8, z]), k, k, [0, 0, 1], c, { n: 64, seg: 12, sharp: 1 }); };

// A web between two fingers or toes: A and B are curves, from and to say how far along them. hollow: how deep the free edge is scooped out. sag moves its middle
export const between = (A, B, c, { from = 0, to = 1, hollow = .3, th = .04, sag = [0, 0, 0], nu = 12, nv = 20 } = {}) => leaf((u, v) => { const s = sin(PI * u), t = mix(from, to * (1 - hollow * s), v), p = A.getPoint(clamp(t)).lerp(B.getPoint(clamp(t)), u), k = s * v; return [p.x + sag[0] * k, p.y + sag[1] * k, p.z + sag[2] * k]; }, th, c, nu, nv);

// Numbers for wood grain, moss or fur drawn by a look: lines run along `along`, `many` of them to a unit across `across`
export const grain = (p, across, along, many = 9) => mark(p, (x, y, z) => { const d = (a, o) => a[0] * x + a[1] * y + a[2] * z; return [d(across), d(along), many, 1]; });

// Finds the spot of a sheet, cape or plate that shows at (x, y) when looked at from one side, for drawing on it in a view's own numbers. at(u, v) is the surface.
// from: 'front', 'back', 'left' or 'right'. x is measured as that view shows it: x of the model for front and back, z for the sides. u and v: the part of the surface to look in.
// Gives (x, y) => a point a little above it, for brush()
export const shown = (at, from, { u: [u0, u1] = [0, 1], v: [v0, v1] = [0, 1], up = .02, n = 60, m = 24 } = {}) => {
  const side = from === 'left' || from === 'right', face = V(from === 'left' ? 1 : from === 'right' ? -1 : 0, 0, from === 'front' ? 1 : from === 'back' ? -1 : 0), P = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = mix(u0, u1, i / n), v = mix(v0, v1, j / m); P.push([u, v, ...at(u, v)]); }
  const across = p => side ? p[2] : p[0]; return (x, y) => { let best = null, d = 9e9; for (const q of P) { const e = (across(q.slice(2)) - x) ** 2 + (q[3] - y) ** 2; if (e < d) { d = e; best = q; } } let [u, v] = best, a = (u1 - u0) / n, b = (v1 - v0) / m;
    for (let k = 0; k < 12; k++) { for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const U = clamp(u + i * a, u0, u1), W = clamp(v + j * b, v0, v1), q = at(U, W), e = (across(q) - x) ** 2 + (q[1] - y) ** 2; if (e < d) { d = e; u = U; v = W; } } a *= .7; b *= .7; }
    for (let k = 0; k < 24 && d > 1e-9; k++) { const h = 1e-4, q = at(u, v), U = u + h > u1 ? -h : h, W = v + h > v1 ? -h : h, i = at(u + U, v), j = at(u, v + W), a = (across(i) - across(q)) / U, b = (across(j) - across(q)) / W, c = (i[1] - q[1]) / U, e = (j[1] - q[1]) / W, D = a * e - b * c; if (Math.abs(D) < 1e-6) break; const X = x - across(q), Y = y - q[1], du = (e * X - b * Y) / D, dv = (a * Y - c * X) / D; let s = 1, ok = false; for (; s > .01 && !ok; s /= 2) { const nu = clamp(u + du * s, u0, u1), nv = clamp(v + dv * s, v0, v1), r = at(nu, nv), g = (across(r) - x) ** 2 + (r[1] - y) ** 2; if (g < d) { d = g; u = nu; v = nv; ok = true; } } if (!ok) break; }
    const h = .015, p = V(...at(u, v)), s = V(...at(clamp(u + h, u0, u1), v)).sub(V(...at(clamp(u - h, u0, u1), v))), t = V(...at(u, clamp(v + h, v0, v1))).sub(V(...at(u, clamp(v - h, v0, v1)))), N = V().crossVectors(s, t).normalize(); if (N.dot(face) < 0) N.negate(); return p.addScaledVector(N, up).toArray(); }; };
// A copy of a piece where it is right now, to throw, drop or fire. It shares the shape and the look, so many cost little. joint: the joint it sits on. Add it to the scene, and hide the one in the hand
export const loose = (fig, piece, joint) => { fig.g.updateMatrixWorld(true); const j = fig.j[joint], g = new j.constructor(); for (const m of fig.m[piece]) { const c = m.clone(true); c.visible = true; g.add(c); } j.matrixWorld.decompose(g.position, g.quaternion, g.scale); return g; };
