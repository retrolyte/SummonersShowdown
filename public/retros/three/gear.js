// Solids for hard things: blades, spikes, cut crystals, collars, grips and flat plates. For the f of a part in clay.js, most of them with hard: true.
// Drawn standing up, facing +z, with y as their length.
//
//   path([[0, 5, 1], [-1, 3], [-.8, 1, 1]])               an outline, curved except at its corners. mirrored() does the other side
//   blade(outline, { edge: [.9, .16], rise: .22 })      sharp all round, a narrow bevel, then rising to a ridge down the middle
//   plate(flat, .3)                                       any flat shape, that thick either side of the middle
//   spike([0, 1, 0], [0, 1, 0], .8, .3, 6)                a pointed pyramid from a spot, along a direction
//   crystal({ at: [0, 3, 0], r: .7, top: 1, low: -1, tip: 2, foot: -1.6 })
//   drum([0, 2, 0], .2, .6)                               a collar or a cap.   disc() is the same, facing forward
//   grip({ from: 0, to: 2, r: .5, turns: 4 })             a wrapped handle, bulging between its lines. Its .lines go in inlay
import { CatmullRomCurve3, Vector3 } from 'three';
import { clamp } from './kit.js';
import { smax, stroke, outline } from './clay.js';

const { min, max, abs, hypot, sin, cos, PI, floor } = Math;
// flat shapes: (x, y) => how far outside. poly() from corners, stroke() (clay.js) from a line with a thickness at each point
// poly() answers as polyAt() in trim.js does, but only looks at the edges that can be nearest, so a long curved outline costs no more than a square
export const poly = pts => {
  const n = pts.length, S = pts.map((p, i) => [...p.slice(0, 2), ...pts[(i + 1) % n].slice(0, 2)]), G = .3, near = new Map(), rows = new Map(), far = ([ax, ay, bx, by], x, y) => { const u = bx - ax, v = by - ay, t = clamp(((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1)); return hypot(x - ax - u * t, y - ay - v * t); };
  return (x, y) => { const i = floor(x / G), j = floor(y / G), k = i * 4096 + j; let l = near.get(k); if (!l) { const cx = (i + .5) * G, cy = (j + .5) * G, d = S.map(s => far(s, cx, cy)), m = min(...d) + G * 1.42; near.set(k, l = S.filter((_, q) => d[q] <= m)); } let row = rows.get(j); if (!row) rows.set(j, row = S.filter(s => max(s[1], s[3]) >= j * G && min(s[1], s[3]) <= (j + 1) * G));
    let m = 1e9, c = false; for (const s of l) m = min(m, far(s, x, y)); for (const [ax, ay, bx, by] of row) if (by > y !== ay > y && x < (ax - bx) * (y - by) / (ay - by) + bx) c = !c; return c ? -m : m; };
};
// a smooth outline with sharp corners where you want them: a point [x, y, 1] is a corner, the rest are curved through. Closed, unless open
export const path = (pts, n = 6, open = false) => { const at = pts.map((p, i) => p[2] ? i : -1).filter(i => i >= 0), L = pts.length; if (!at.length && !open) return outline(pts, n); const out = [], ends = open ? [...new Set([0, ...at, L - 1])] : at; ends.forEach((a, q) => { const last = q === ends.length - 1; if (open && last) { out.push(pts[a].slice(0, 2)); return; } let b = ends[last ? 0 : q + 1]; if (!open && (last || b <= a)) b += L; const run = []; for (let i = a; i <= b; i++) run.push(new Vector3(pts[i % L][0], pts[i % L][1], 0)); const P = run.length > 2 ? new CatmullRomCurve3(run, false, 'centripetal').getPoints((run.length - 1) * n) : run; out.push(...P.slice(0, -1).map(p => [p.x, p.y])); }); return out; };
// the other half of an outline drawn from the top down one side to the bottom
export const mirrored = half => [...half, ...[...half].reverse().filter(([x]) => abs(x) > 1e-6).map(([x, ...p]) => [-x, ...p])];
// a flat shape th thick either side of z, with rounded edges, or a bevel when hard: bevel is how wide it is
export const plate = (flat, th, { z = 0, round = .06, bevel = 0 } = {}) => bevel ? (x, y, w) => { const d = flat(x, y), e = abs(w - z) - th; return max(d, e, (d + e + bevel) * .7071); } : (x, y, w) => { const d = flat(x, y) + round, e = abs(w - z) - th + round; return hypot(max(d, 0), max(e, 0)) + min(max(d, e), 0) - round; };
// edge: [how steep, how wide] of the sharp bevel. rise: how steep the faces are from there to the middle. most: as thick as it gets, for a flat back
// ridge: [[x, y], ...], the line down the middle, and high: how thick it is there. The faces then fall away from it at rise, dead flat if the ridge is
// straight, down to the bevel. Without a ridge they meet wherever the edges are equally far, which gives odd patches on curvy shapes
export const blade = (shape, { edge: [k, w] = [.9, .15], rise = .2, most = 9, z = 0, ridge = null, high = .42 } = {}) => { const flat = typeof shape === 'function' ? shape : poly(shape);
  if (ridge) { const a = 1 / hypot(k, 1), b = 1 / hypot(rise, 1), R = ridge.slice(1).map((p, i) => [...ridge[i], ...p]), off = (x, y) => { let m = 1e9; for (const [ax, ay, bx, by] of R) { const u = bx - ax, v = by - ay, t = clamp(((x - ax) * u + (y - ay) * v) / (u * u + v * v)); m = min(m, hypot(x - ax - u * t, y - ay - v * t)); } return m; };
    return (x, y, v) => { const d = -flat(x, y), q = abs(v - z); return max((q - k * d) * a, (q - high + rise * off(x, y)) * b, -d - .02); }; }
  const a = 1 / hypot(k, 1), b = 1 / hypot(rise, 1); return (x, y, v) => { const d = -flat(x, y), q = abs(v - z); return max((q - k * d) * a, (q - k * w - rise * (d - w)) * b, q - most, -d - .02); }; };
// a pyramid with n sides: from p, along dir, long, r wide at its foot. turn: degrees round
export const spike = (p, dir, long, r, n = 6, turn = 0) => { const l = hypot(...dir), D = dir.map(v => v / l), h = abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], U = c(h, D), ul = hypot(...U), u = U.map(v => v / ul), v = c(D, u), k = long / hypot(long, r), A = Array.from({ length: n }, (_, i) => { const a = (i / n * 360 + turn) * PI / 180; return [cos(a), sin(a)]; });
  return (x, y, z) => { x -= p[0]; y -= p[1]; z -= p[2]; const t = x * D[0] + y * D[1] + z * D[2], a = x * u[0] + y * u[1] + z * u[2], b = x * v[0] + y * v[1] + z * v[2]; let m = -9; for (const [i, j] of A) m = max(m, a * i + b * j); return max((m - r * (1 - t / long)) * k, -t); }; };
// a cut gem: n sides, widest at top, narrowing to low, pointed at tip and foot (heights from at). .edges(w) is a line along every ridge
export const crystal = ({ at: [X, Y, Z], r, top, low, tip, foot, waist = .8, n = 6, turn = 0 }) => { const A = Array.from({ length: n }, (_, i) => { const a = (i / n * 360 + turn) * PI / 180; return [sin(a), cos(a)]; }), r2 = r * waist, ku = 1 / hypot(1, r / (tip - top)), km = 1 / hypot(1, (r - r2) / (top - low)), kl = 1 / hypot(1, r2 / (low - foot));
  const faces = (x, y, z) => { x -= X; y -= Y; z -= Z; let a = -9, b = -9; const add = v => { if (v > a) { b = a; a = v; } else if (v > b) b = v; }; for (const [i, j] of A) { const s = x * i + z * j; add((s - r * (tip - y) / (tip - top)) * ku); add((s - r2 - (r - r2) * (y - low) / (top - low)) * km); add((s - r2 * (y - foot) / (low - foot)) * kl); } return [a, b]; };
  const f = (x, y, z) => faces(x, y, z)[0]; f.edges = w => (x, y, z) => { const [a, b] = faces(x, y, z); return a - b - w; }; return f; };
// a short round block: half its height, how wide. round: its corners. lean: how much it tips, across by x
export const drum = ([X, Y, Z], h, r, round = .08, lean = 0) => (x, y, z) => { x -= X; y -= Y + lean * x; z -= Z; const a = hypot(x, z) - r + round, b = abs(y) - h + round; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - round; };
export const disc = ([X, Y, Z], h, r, round = .08) => { const f = drum([0, 0, 0], h, r, round); return (x, y, z) => f(x - X, z - Z, y - Y); };
// a bar with round ends, facing forward, such as a long gem
export const pill = ([X, Y, Z], long, r, deep = r) => (x, y, z) => { x -= X; y -= Y; z -= Z; const t = clamp(y, -long, long); return (hypot(x / r, (y - t) / r, z / deep) - 1) * min(r, deep); };
export const grip = ({ from, to, r, turns = 4, slant = .14, bulge = .05, at: [X, Z] = [0, 0], bend = null, line = .035 }) => { const pitch = (to - from) / turns, u = (x, y) => (y - from - slant * x) / pitch, mid = bend || (() => 0);
  const f = (x, y, z) => { x -= X + mid(y); z -= Z; const q = u(x, y), t = (q - floor(q)) * 2 - 1; return smax((hypot(x, z) - r + bulge * t * t * t * t) * .85, max(from - y, y - to), .06); };
  f.lines = (x, y) => { const q = u(x - X - mid(y), y), n = Math.round(q); return n < 1 || n >= turns + .5 ? 1 : abs(q - n) * pitch - line; }; return f; };
export { stroke };
