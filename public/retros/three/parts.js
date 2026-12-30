// Shape tools: lofts, lathes, horns, hoses, gears, beams and balls. Pieces are { g: geometry, c: what it is made of }.
// From Mechamorphs' game/parts.js. kit.js and mason.js build on it.
import * as T from 'three';
export const R = Math.PI / 180;
const LITE = false;


// ---- shape tools ----
let sx = 1; // -1 while the left side is being made, so it comes out as a mirror image
function finish(g, c, o = {}) {
  if (g.index) g = g.toNonIndexed();
  const m = new T.Matrix4(), r = o.r || [0, 0, 0], p = o.p || [0, 0, 0], s = o.s || [1, 1, 1];
  m.compose(new T.Vector3(p[0] * sx, p[1], p[2]), new T.Quaternion().setFromEuler(new T.Euler(r[0] * R, r[1] * R * sx, r[2] * R * sx)), new T.Vector3(...s)); g.applyMatrix4(m);
  if (!o.smooth) g.computeVertexNormals();
  return { g, c };
}
// A solid with chamfered corners, built from slices: [height, width, depth, corner, z shift, x shift]
export function loft(rings, c, o) {
  const P = [], R8 = (rings[0][0] > rings.at(-1)[0] ? [...rings].reverse() : rings).map(([y, w, d, ch = .12, z = 0, x = 0]) => { const a = w / 2, b = d / 2, k = Math.min(ch, a * .95, b * .95); x *= sx; return [[a, k - b], [a, b - k], [a - k, b], [k - a, b], [-a, b - k], [-a, k - b], [k - a, -b], [a - k, -b]].map(q => [q[0] + x, y, q[1] + z]); });
  const tri = (a, b, d) => P.push(...a, ...b, ...d);
  // soften both ends so every edge catches light
  for (const end of [0, 1]) { const i = end ? R8.length - 1 : 0, A = R8[i], B_ = R8[end ? i - 1 : 1], w = Math.hypot(A[0][0] - A[5][0], 0), q = Math.abs(A[2][2] - A[7][2]), h = Math.abs(A[0][1] - B_[0][1]), b = Math.min(.055, Math.min(w, q) * .17, h * .3); if (b < (LITE ? .04 : .012)) continue; const cx = (A[0][0] + A[4][0]) / 2, cz = (A[1][2] + A[0][2]) / 2, y = A[0][1], k = b / h; const low = A.map((v, n) => [v[0] + (B_[n][0] - v[0]) * k, y + (B_[n][1] - y) * k, v[2] + (B_[n][2] - v[2]) * k]), cap = A.map(v => [cx + (v[0] - cx) * (1 - 2 * b / w), y, cz + (v[2] - cz) * (1 - 2 * b / q)]); if (end) R8.splice(i, 1, low, cap); else R8.splice(0, 1, cap, low); }
  for (let i = 0; i < R8.length - 1; i++) for (let j = 0; j < 8; j++) { const a = R8[i], b = R8[i + 1], k = (j + 1) % 8; tri(a[j], b[j], a[k]); tri(b[j], b[k], a[k]); }
  const lo = R8[0], hi = R8.at(-1); for (let j = 1; j < 7; j++) { tri(lo[0], lo[j], lo[j + 1]); tri(hi[0], hi[j + 1], hi[j]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return finish(g, c, o);
}
export const box = (w, h, d, c, p, r, ch = .07) => loft([[-h / 2, w, d, ch], [h / 2, w, d, ch]], c, { p, r });
const sg_ = n => LITE ? Math.max(5, Math.round(n * .5)) : n, CS = LITE ? 3 : 7;
export const cyl = (a, b, h, c, p, r, seg = 14) => finish(new T.CylinderGeometry(a, b, h, sg_(seg)), c, { p, r, smooth: 1 });
// ---- more tools: turned shapes, horns, hoses, gears, drilled beams
export const lathe = (pts, c, o = {}, seg = 20) => finish(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(Math.max(.0001, x), y)), sg_(seg)), c, { ...o, smooth: 1 });
const sweep = (pts, rad, c, seg = 9, n = 22) => { seg = sg_(seg); if (LITE) n = Math.max(5, Math.round(n * .5)); const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0] * sx, p[1], p[2]))), g = new T.TubeGeometry(cv, n, 1, seg), a = g.attributes.position, v = new T.Vector3(), w = new T.Vector3(); for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, w); const k = typeof rad === 'function' ? rad(i / n) : rad; for (let j = 0; j <= seg; j++) { const q = i * (seg + 1) + j; v.fromBufferAttribute(a, q).sub(w).multiplyScalar(k).add(w); a.setXYZ(q, v.x, v.y, v.z); } } const keep = sx; sx = 1; const f = finish(g, c, { smooth: 1 }); sx = keep; return f; };
export const horn = (pts, r, c) => sweep(pts, t => r * (1 - t) ** .75 + .012, c, 10, 16);
// a hose wrapped in armour rings
export const hose = (pts, r, c = 'G', core = 'W') => { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), L = cv.getLength(), n = Math.max(3, Math.round(L / (r * (LITE ? 2.8 : 1.45)))), l = [sweep(pts, r * .72, core, 7, Math.min(26, n + 4))], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), e = new T.Euler(); for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = cv.getPointAt(t), d = cv.getTangentAt(t); e.setFromQuaternion(q.setFromUnitVectors(up, d)); l.push(finish(new T.CylinderGeometry(r * .93, r, r * (LITE ? 1.9 : 1.02), sg_(9)), c, { p: [p.x, p.y, p.z], r: [e.x / R, e.y / R, e.z / R], smooth: 1 })); } return l; };
export const gear = (r, n, th, c, o = {}) => { const s = new T.Shape(); for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * 6.2832, k = i % 4 < 2 ? r : r * .84; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } const h = new T.Path(); h.absarc(0, 0, r * .3, 0, 6.2832, true); s.holes.push(h); for (let i = 0; i < 5; i++) { const a = i * 1.2566, q = new T.Path(); q.absarc(Math.cos(a) * r * .57, Math.sin(a) * r * .57, r * .14, 0, 6.2832, true); s.holes.push(q); } return finish(new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: !LITE, bevelSize: r * .03, bevelThickness: r * .04, bevelSegments: 1, curveSegments: CS }).translate(0, 0, -th / 2), c, o); };
// a structural beam with pin holes right through it
export const beam = (len, c = 'G', o = {}, w = .3, d = .2) => { const s = new T.Shape(), h = len / 2, q = w / 2; s.absarc(0, h - q, q, 0, Math.PI, false); s.absarc(0, -h + q, q, Math.PI, 2 * Math.PI, false); const n = Math.max(1, Math.floor((len - w * .6) / (w * 1.06))); for (let i = 0; i < n; i++) { const p = new T.Path(); p.absarc(0, (i - (n - 1) / 2) * w * 1.06, w * .25, 0, 6.2832, true); s.holes.push(p); } return finish(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: !LITE, bevelSize: .015, bevelThickness: .015, bevelSegments: 1, curveSegments: CS }).translate(0, 0, -d / 2), c, o); };
export const ball = (x, c, p) => finish(new T.SphereGeometry(x, LITE ? 8 : 16, LITE ? 5 : 10), c, { p, smooth: 1 });
export const side = (s, f) => { const was = sx; sx = s; const l = f(); sx = was; return l; };
