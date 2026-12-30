// Hair: single locks, plaits and bubble braids. Each point carries `mark`, [across, along, width, 1], so a look can paint its shaded side, strands and shine.
import { BufferAttribute, CatmullRomCurve3 } from 'three';
import { V, clamp, grid, mix, smooth } from 'retros/three/kit.js';
import { solid } from 'retros/three/trim.js';
const { min, max, sin, cos, abs, PI } = Math;

// A lock with a rounded root and a pointed tip. pts from root to tip, w and th half its width and thickness. belly: how far along it is widest. root: how wide it starts.
// middle: the middle of the head, which every lock turns its back to. turned: 1 or -1, which edge is in shade
export const tress = (pts, w, th, c, { belly = .45, root = .5, middle = [0, 7.3, -.1], n = 40, seg = 12, turned = 1 } = {}) => { const cv = new CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), F = []; let o = null;
  for (let j = 0; j <= n; j++) { const p = cv.getPoint(j / n), t = cv.getTangent(j / n), out = p.clone().sub(V(...middle)); out.addScaledVector(t, -out.dot(t)).normalize(); o = o ? o.clone().addScaledVector(t, -o.dot(t)).normalize().lerp(out, .25 * smooth(1, .7, j / n)).normalize() : out; F.push([p, o, V().crossVectors(t, o)]); }
  const wide = t => max(.003, (t < belly ? mix(root, 1, smooth(0, belly, t)) : Math.cos((t - belly) / (1 - belly) * Math.PI / 2) ** .85) * Math.sqrt(min(1, t / .06 + .0001)));
  const piece = solid(grid(seg, n, (u, v) => { const [p, o, b] = F[Math.round(v * n)], a = u * 2 * Math.PI, k = wide(v), x = Math.cos(a) * w * k, q = Math.sin(a), y = (q > 0 ? q : q * .5) * th * k ** .8; return [p.x + b.x * x + o.x * y, p.y + b.y * x + o.y * y, p.z + b.z * x + o.z * y]; }, c, { close: 1 }));
  const m = new Float32Array((n + 1) * (seg + 1) * 4); for (let j = 0; j <= n; j++) for (let i = 0; i <= seg; i++) m.set([turned * Math.cos(i / seg * 2 * Math.PI), j / n, w, 1], (j * (seg + 1) + i) * 4); piece.g.setAttribute('mark', new BufferAttribute(m, 4)); return piece; };

// A plait along a line of points: r its half width, n crossings. Each strand is a short fat lock crossing over the middle, left and right by turns
export const braid = (pts, r, n, c, middle) => { const cv = new CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), M = V(...middle), list = [], step = 1 / n; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const t = (i + (s > 0 ? 0 : .5)) * step, at = (k, side, lift) => { const q = clamp(t + k * step), p = cv.getPointAt(q), a = cv.getTangentAt(q), o = p.clone().sub(M).addScaledVector(a, -p.clone().sub(M).dot(a)).normalize(), b = V().crossVectors(a, o), e = .72 + .28 * sin(PI * clamp(q, .04, .96)); return p.addScaledVector(b, side * s * r * e).addScaledVector(o, lift * r * e).toArray(); };
  list.push(tress([at(-.75, .42, -.2), at(-.3, .85, .15), at(.25, .66, .38), at(.75, .1, .4), at(1.15, -.42, .02)], r * .62, r * .55, c, { belly: .45, root: .35, middle, n: 18, seg: 10, turned: s })); } return list; };

// One bubble of a bubble braid, hanging from [x, y, z]: hair gathered at both ends, in lobes that curl a little. tail: the loose end
export const bubble = ([x, y, z], len, w, d, c, { lobes = 7, tail = false, turn = .5 } = {}) => { const N = 30, S = lobes * 8, R = t => tail ? sin(PI * min(1, t * 1.25 + .1) ** .8 * .5) * (1 - smooth(.25, 1, t)) ** .8 + .04 * (1 - t) : mix(.34, 1, sin(PI * t) ** .72);
  const p = solid(grid(S, N, (u, v) => { const a = u * 2 * PI, g = lobes * (a + turn * sin(PI * v) * (tail ? .6 : .35)) / 2, k = max(.002, R(v)) * (1 - .13 * (1 - abs(sin(g))) ** 2), q = tail ? .16 * smooth(.3, 1, v) * sin(v * 5) : 0; return [x + sin(a) * w * k + q * .5, y - len * v, z + cos(a) * d * k]; }, c, { close: 1 })), m = new Float32Array((N + 1) * (S + 1) * 4);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) { const g = lobes * (i / S * 2 * PI + turn * sin(PI * j / N) * (tail ? .6 : .35)) / (2 * PI); m.set([mix(-.97, .72, .5 - .5 * cos(g * 2 * PI)), mix(.2, .8, j / N), w, 1], (j * (S + 1) + i) * 4); } p.g.setAttribute('mark', new BufferAttribute(m, 4)); return p; };
