// The shape of the map, as one drawing in numbers: lanes, jungle paths, bases, the pit and what blocks the way.
// It is the same mirrored left to right and top to bottom. Blue is at -z, Red at +z. The camera in game.js looks along the diagonal, so Blue shows bottom left and Red top right.
import { STRUCTS, RULES, HOME } from './siege.js';
export const W = 184, H = 260;
const { abs, max, min, hypot, sin, cos } = Math;
export const quad = l => l.flatMap(([x, z, a, b, r = 0, ...q]) => { const o = []; for (const sx of x ? [1, -1] : [1]) for (const sz of z ? [1, -1] : [1]) o.push([x * sx, z * sz, a, b, r * sx * sz, ...q]); return o; });
// one quarter of every road: points, then half its width
const curve = (pts, n = 10) => { const o = [], p = i => pts[max(0, min(pts.length - 1, i))]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, f = q => { const [a, b, c, d] = [p(i - 1)[q], p(i)[q], p(i + 1)[q], p(i + 2)[q]]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }; o.push([f(0), f(1)]); } o.push(pts.at(-1)); return o; };
export const LANES = [[curve([[20, 99], [37, 81], [51, 61], [61, 40]]), 6.2], [curve([[61, 40], [75, 23], [80.5, 0], [75, -23], [61, -40]]), 5.6], [curve([[61, 40], [50, 22], [45.5, 0], [50, -22], [61, -40]]), 5.4]];
export const TRAILS = [[curve([[0, 92], [0, 66], [0, 42]]), 5], [curve([[49, 65], [35, 59], [19, 40]]), 4.6], [curve([[48, 25], [36, 27.5], [22, 23]]), 4.6]];
const mirror = roads => roads.flatMap(([l, w]) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => [l.map(([x, z]) => [x * a, z * b]), w]));
export const ROADS = mirror(LANES), PATHS = mirror(TRAILS);
const seg = (x, z, [ax, az], [bx, bz]) => { const u = bx - ax, v = bz - az, t = max(0, min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1))); return hypot(x - ax - u * t, z - az - v * t); };
// distances are below zero inside. All of them use the mirror, so only one quarter is ever measured
export const road = (x, z) => { x = abs(x); z = abs(z); let d = 99; for (const [l, w] of LANES) for (let i = 1; i < l.length; i++) d = min(d, seg(x, z, l[i - 1], l[i]) - w); return d; };
export const trail = (x, z) => { x = abs(x); z = abs(z); let d = 99; for (const [l, w] of TRAILS) for (let i = 1; i < l.length; i++) d = min(d, seg(x, z, l[i - 1], l[i]) - w); return d; };
export const pit = (x, z) => { const u = abs(x) - 25 + 17, v = abs(z) - 45 + 17; return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - 17; };
export const plaza = (x, z) => { x = abs(x); z = abs(z); const u = x / 43, v = (z - 101) / 23.5, k = hypot(u, v); return min((k - 1) * (k ? hypot(x, z - 101) / k : 23), hypot(x - 18, z - 81) - 7.5, hypot(x - 61, z - 40) - 11); };
const inner = z => 45.5 + 15.5 * (abs(z) / 40) ** 1.9, outer = z => 80.5 - 19.5 * (abs(z) / 40) ** 2;
export const meadow = (x, z) => { x = abs(x); z = abs(z); return z > 40 ? 99 : max(inner(z) - x, x - outer(z)); };
export const land = (x, z) => min(road(x, z), trail(x, z), pit(x, z), plaza(x, z), meadow(x, z));
// where the island ends
const RIM = [[0, 101], [22, 99], [42, 90], [62, 80], [80, 70], [100, 62], [118, 50], [128, 30], [133, 0]];
export const rim = (x, z) => { x = abs(x); z = abs(z); let i = 1; while (i < RIM.length - 1 && z > RIM[i][0]) i++; const [a, p] = RIM[i - 1], [b, q] = RIM[i], w = p + (q - p) * min(1.2, (z - a) / (b - a)); return x - w - 3 * sin(z * .21 + x * .05); };
// boulders in the meadows: [x, z, half width, half depth, turn, height]
export const ROCKS = quad([[62, 15, 3.4, 2.3, .4, 3.2], [68.5, 27, 2, 1.7, 0, 2.2]]);
export const BRUSH = quad([[0, 63, 4.6, 7], [31.5, 55, 6, 4, .75], [36, 27, 5.5, 4], [17, 35.5, 5, 4.4, -.7], [63, 0, 4.5, 6.5], [46, 58, 3, 4.4, -.5]]);
export const inE = ([x0, z0, a, b, r = 0], x, z, pad = 0) => { const c = cos(r), s = sin(r), dx = x - x0, dz = z - z0, u = (dx * c + dz * s) / (a + pad), v = (-dx * s + dz * c) / (b + pad); return u * u + v * v < 1; };
export const wallAt = (x, z) => land(x, z) > 0 || ROCKS.some(r => inE(r, x, z));
export const blockAt = (x, z) => land(x, z) > -1.4 || ROCKS.some(r => inE(r, x, z, 1.4)) || STRUCTS.some(s => hypot(x - s.x, z - s.z) < RULES[s.kind].block + 1.3);
export { STRUCTS, HOME };
