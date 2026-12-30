// People: a head built from measurements, ears, hair, an open hand, a stand-up collar, and trousers that crease.
// Everything here is drawn for a figure about 8 tall, the way docs/MODELING.md says to draw them.
//
//   const head = createHead({ skull: [[y, half width, front, back], ...] });    widths off the front view, depths off the side view
//   pieces: head: ['head', [0, 1, 0], () => [head.face(), ...head.ears()]]
//   cut hair, a beard or a mask to it with head.at(x, y, z): how far a point is outside the skull. Minus is inside
import { BufferAttribute, CatmullRomCurve3 } from 'three';
import { V, clamp, mix, smooth, noise, grid, shell, skinOf, mirror, rodAt, smin } from './kit.js';
import { hull } from './plates.js';
import { U, band, line, smax, solid } from './trim.js';

const { sin, cos, abs, max, min, floor, PI } = Math, D = PI / 180;

// ---- heads ----
// A young adult's head, chin at 6.8 and crown at 7.83. Measure your own off the sheet: two people rarely share one, and stretching
// one skull onto another face comes out too wide with a flat forehead.
export const HEAD = {
  // [height, half width, front of the face, back of the skull], from the chin up
  skull: [[6.8, .06, .37, -.1], [6.83, .085, .392, -.12], [6.86, .118, .402, -.14], [6.9, .163, .404, -.16], [6.95, .212, .41, -.18], [7.0, .247, .428, -.2], [7.05, .27, .438, -.22], [7.1, .283, .446, -.24], [7.2, .3, .447, -.28], [7.3, .312, .452, -.32], [7.4, .326, .447, -.35], [7.5, .325, .415, -.35], [7.6, .285, .34, -.3], [7.7, .2, .22, -.2], [7.78, .11, .12, -.08], [7.83, .03, .07, .0]],
  // [depth, height]: the jaw's lower edge. Level under the chin, up to the corner, then steeply to the ear
  jaw: [[-.6, 6.93], [-.14, 6.94], [-.06, 7.04], [.02, 7.06], [.08, 6.965], [.2, 6.9], [.33, 6.832], [.4, 6.822], [.7, 6.822]],
  // [height, how far it stands out]
  nose: [[7.035, 0], [7.058, .012], [7.075, .036], [7.095, .05], [7.115, .049], [7.15, .036], [7.21, .016], [7.28, .004], [7.32, 0]],
  lips: [[6.93, 0], [6.958, .008], [6.98, .002], [7.0, .009], [7.03, 0]],
  // where the eyes are, how far the sockets sit back and how far each eye bulges out of its socket. A deep socket with no bulge makes the eye look hollow
  eyes: { x: .15, y: 7.25, socket: .008, bulge: .009 },
  // how square the cheeks are: 0 is an oval
  square: .6,
};
export function createHead(measure = {}) {
  const { skull, jaw, nose, lips, eyes, square } = { ...HEAD, ...measure, eyes: { ...HEAD.eyes, ...measure.eyes } }, low = skull[0][0], high = skull.at(-1)[0], N = skull.length - 1, chin = low + .2;
  // smooth between rows, so no ring shows
  const rows = y => { let i = 0; while (i < N - 1 && y > skull[i + 1][0]) i++; const p = skull[max(0, i - 1)], q = skull[i], r = skull[i + 1], e = skull[min(N, i + 2)], h = r[0] - q[0], t = clamp((y - q[0]) / h); return [1, 2, 3].map(k => { const a = (r[k] - p[k]) / (r[0] - p[0] || 1) * h, b = (e[k] - q[k]) / (e[0] - q[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * q[k] + (t3 - 2 * t2 + t) * a + (3 * t2 - 2 * t3) * r[k] + (t3 - t2) * b; }); };
  const at = (x, y, z) => { const [w0, f, bk] = rows(clamp(y, low, high)), w = mix(w0, min(w0, .185), smooth(.05, -.1, z) * smooth(chin + .2, chin, y)), c = .05, r = z > c ? f - c : c - bk, e = 2 + square * smooth(chin, chin + .15, y) * smooth(chin + .5, chin + .35, y) * smooth(c, .15, z), k = (abs(x / w) ** e + abs((z - c) / r) ** e) ** (1 / e); return smax(smax((k - 1) * min(w, r) * .8, (line(jaw, z) - y) * .85, .022), y - (high - .03), .03); };
  const tip = nose.reduce((a, b) => b[1] > a[1] ? b : a)[0];
  return { at,
    face: (c = 'face', h = .0135) => skinOf((x, y, z) => { const d = at(x, y, z); if (d > .16 || z < .15) return d; const a = abs(x), w = .034 + .03 * smooth(tip + .12, tip - .02, y), { x: ex, y: ey, socket, bulge } = eyes;
      return d - line(nose, y) * max(0, 1 - (a / w) ** 1.6) ** 1.3 - line(lips, y) * smooth(.075, 0, a) + socket * smooth(.03, .09, a) * smooth(ey + .055, ey + .03, y) * smooth(ey - .15, ey - .03, y) - bulge * max(0, 1 - ((a - ex) / .1) ** 2 - ((y - ey) / .055) ** 2) ** 1.4; }, [-.45, low - .06, -.45], [.45, high + .08, .62], h, c),
    // both ears. side is how far out they sit, inner the material inside the ear, ink the drawn fold
    ears: ({ side = .278, c = 'skin', inner = 'inner', ink = 'ink' } = {}) => { const map = (u, y) => [side + (.03 + u) * .56 + (y - 7.2) * .16, y, -u], E = l => l.map(([z, y]) => [-z, y, 0]), o = { R: U, crown: 0, h: .011 };
      const ear = [shell(map, E([[.03, 7.065], [-.005, 7.05], [-.045, 7.066], [-.085, 7.115], [-.112, 7.175], [-.124, 7.235], [-.118, 7.29], [-.092, 7.322], [-.056, 7.33], [-.018, 7.314], [.014, 7.27], [.034, 7.2]]), { ...o, lift: .0, th: .05, rim: .013, c }),
        shell(map, E([[.006, 7.13], [-.006, 7.165], [.0, 7.2], [.006, 7.25], [-.02, 7.262], [-.046, 7.243], [-.066, 7.2], [-.052, 7.17], [-.022, 7.155]]), { ...o, lift: .012, th: .016, rim: 0, h: .008, c: inner }),
        band(map, [[.0, 7.272], [.024, 7.292], [.056, 7.298], [.082, 7.27], [.092, 7.23]], .009, ink, { lift: .024, h: .005, th: .012 })]; return [...ear, ...mirror(ear)]; } };
}

// ---- hair ----
// a lock of hair: along a curve (Vector3s, root first), a flat lens across, swelling then tapering to a true point.
// root: how wide it starts, next to its widest. middle: the centre of the head, so the flat side lies against it. belly: where along it is widest
export const lock = (pts, w, th, root = .7, c = 'hair', middle = V(0, 7.36, .03), belly = .4) => { const cv = new CatmullRomCurve3(pts, false, 'centripetal'), M = 22, F = []; let o = null;
  for (let j = 0; j <= M; j++) { const p = cv.getPoint(j / M), t = cv.getTangent(j / M); o = o ? o.clone() : p.clone().sub(middle); o.addScaledVector(t, -o.dot(t)).normalize(); F.push([p, o, V().crossVectors(t, o)]); } // the flat side is carried along the curve, so it never spins at the tip
  return solid(grid(8, M, (u, v) => { const [p, o, b] = F[Math.round(v * M)], a = u * 2 * PI, k = max(.004, v < belly ? mix(root, 1, smooth(0, belly, v)) : cos((v - belly) / (1 - belly) * PI / 2) ** (belly < .4 ? 1.25 : .95)), x = cos(a) * w * k, y = (sin(a) > 0 ? sin(a) : sin(a) * .5) * th * k ** .8; return [p.x + b.x * x + o.x * y, p.y + b.y * x + o.y * y, p.z + b.z * x + o.z * y]; }, c, { close: 1 })); };
// lets a piece turn to another colour part of the way: f(x, y, z) is 0 for its own colour, 1 for the other. createCel()'s `turns` says which other
export const heatUp = (piece, f) => { const A = piece.g.attributes.position, h = new Float32Array(A.count); for (let i = 0; i < A.count; i++) h[i] = clamp(f(A.getX(i), A.getY(i), A.getZ(i))); piece.g.setAttribute('hot', new BufferAttribute(h, 1)); return piece; };

// ---- an open left hand in a fingerless glove ----
// Wrist at WRIST, palm toward the body, thumb to the front. Move it with move(), and mirror() it for the right. finger scales how thick the fingers are
export const WRIST = [1.36, 4.2, .02];
export const hand = ({ glove = 'glove', skin = 'skin', finger = 1 } = {}) => { const W = WRIST, k = finger, palm = [[W, [1.41, 3.97, .1], .1, .08, .05], [W, [1.41, 3.97, -.05], .1, .08, .05], [[1.41, 4.0, .1], [1.42, 3.9, .1], .08, .066, .04], [[1.41, 4.0, -.05], [1.42, 3.9, -.07], .08, .062, .04]], bare = [];
  for (let i = 0; i < 4; i++) { const z = .14 - i * .082, e = [0, .035, .01, -.06][i], a = [1.425, 3.93, z], b = [1.425, 3.74 - e, z + .012], c = [1.385, 3.6 - e, z + .02], d = [1.32, 3.49 - e, z + .022], cut = [0, 1, 2].map(j => mix(a[j], b[j], .62)); palm.push([a, cut, .053 * k, .052 * k, .014]); bare.push([a, b, .045 * k, .041 * k, .01], [b, c, .041 * k, .037 * k, .01], [c, d, .037 * k, .029 * k, .01]); }
  const t = [[1.39, 4.08, .1], [1.345, 3.9, .23], [1.315, 3.77, .26], [1.28, 3.66, .25]]; palm.push([t[0], t[1], .075, .06, .04], [t[1], [0, 1, 2].map(j => mix(t[1][j], t[2][j], .5)), .058, .055, .02]); bare.push([t[1], t[2], .046, .043, .01], [t[2], t[3], .043, .033, .01]);
  const f = l => (x, y, z) => { let d = 9; for (const [a, b, r, r2, s] of l) d = smin(d, rodAt(x, y, z, a, b, r, r2), s); return d; };
  return [skinOf(f(palm), [1.15, 3.7, -.25], [1.6, 4.35, .4], .017, glove), skinOf(f(bare), [1.15, 3.38, -.25], [1.6, 4.0, .4], .0155, skin)]; };

// ---- a stand-up collar, open at the front ----
// foot and top are six points each, from the front opening round the left to the middle of the back. The right side is mirrored.
//   const c = createCollar(foot, top);
//   [c.wall('cloth', 0, .03, 0, .93), c.wall('trim', -.006, .05, .93, 1.02), ...c.ends('trim', -.004, .055, 0, 1)]
// Each layer runs from one depth inward to another, and from one height to another: 0 is the foot, 1 the top edge
export const createCollar = (foot, top) => {
  const curve = (L, u) => { const x = (1 - abs(u * 2 - 1)) * 5, k = min(4, floor(x)), t = x - k, g = i => i < 0 ? L[0] : i > 5 ? [-L[10 - i][0], L[10 - i][1], L[10 - i][2]] : L[i], [a, b, c, d] = [g(k - 1), g(k), g(k + 1), g(k + 2)], q = [0, 1, 2].map(i => .5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3)); return V(u < .5 ? q[0] : -q[0], q[1], q[2]); };
  const spot = (u, h, inward) => { const p = curve(foot, u).lerp(curve(top, u), h), n = V(p.x, 0, p.z + .04).normalize(); return p.addScaledVector(n, -inward).toArray(); };
  return { spot,
    wall: (c, i0, i1, y0, y1) => solid(grid(56, 12, (u, v) => { const x = v * 4, s = floor(x) % 4, t = v >= 1 ? 0 : x - floor(x), corner = [[0, i0], [1, i0], [1, i1], [0, i1], [0, i0]], a = v >= 1 ? corner[0] : corner[s], b = v >= 1 ? corner[0] : corner[s + 1]; return spot(u, mix(y0, y1, mix(a[0], b[0], t)), mix(a[1], b[1], t)); }, c)),
    ends: (c, i0, i1, y0, y1) => [0, 1].map(e => { const P = [[y0, i0], [y1, i0], [y1, i1], [y0, i1]].map(([h, inward]) => spot(e, h, inward)); return hull([...P, ...P.map(p => [p[0] + (e ? .012 : -.012), p[1], p[2] + .006])], c, { bevel: .004, step: .3 }); }) }; };

// ---- trousers ----
// Cloth that bunches in flat facets meeting in creases, deepest between the knee and the boot. Add it to a distance: d + creases(x, y, z).
// knee is the height where the bunching starts, a little above the knee itself, and boot is where it ends
const tri = a => abs(((a % 1) + 1) % 1 * 2 - 1);
export const createCreases = ({ knee = 3.25, boot = 1.58, deep = 1 } = {}) => (x, y, z) => { const X = abs(x), n = noise(X * 1.3, y * 1.1, z * 1.3) * .35, k = smooth(knee, knee - .55, y) * smooth(boot, boot + .22, y); return deep * (k * (.1 * tri(y * 1.25 + X * .9 + z * .55 + n) + .075 * tri(y * 1.55 - X * 1.1 - z * .7 + n + .3) - .085) + .03 * smooth(knee + .95, knee + .45, y) * smooth(knee - .45, knee - .05, y) * (tri(y * .7 + X * 1.4 + z * .5 + n) - .5)); };
// a map round anything, for shell() and band(), that finds the surface itself, folds and all. body.map() only knows the body underneath.
// axis(y) is the middle, [x, z], at that height, as along() gives. r is where to start looking, inside the shape
export const roundOf = (f, axis, r0 = .1) => (deg, y) => { const [cx, cz] = axis(y), s = sin(deg * D), c = cos(deg * D); let r = r0; for (let i = 0; i < 40; i++) { const d = f(cx + s * r, y, cz + c * r); if (d > -.001) break; r += max(-d * .8, .003); } return [cx + s * r, y, cz + c * r]; };
