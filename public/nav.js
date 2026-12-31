// The grid behind the map. It answers: can I walk here, can A see B, how do I get there. No drawing, so the server's bots
// use this same file.
import { W, H, BRUSH, wallAt, blockAt, inE } from './land.js';
const { sin, cos, abs, max, min, hypot, floor, PI } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const wall = new Uint8Array(W * H), block = new Uint8Array(W * H), brush = new Uint8Array(W * H);
export const at = (x, z) => { const i = floor(x + W / 2), j = floor(z + H / 2); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
// a point is walkable, blocked, or a wall that also stops sight. Worked out once for a quarter of the map and mirrored
for (let j = 0; j < H / 2; j++) for (let i = 0; i < W / 2; i++) { const x = i + .5 - W / 2, z = j + .5 - H / 2, a = wallAt(x, z) ? 1 : 0, b = blockAt(x, z) || i < 1 || j < 1 ? 1 : 0; for (const [p, q] of [[i, j], [W - 1 - i, j], [i, H - 1 - j], [W - 1 - i, H - 1 - j]]) { wall[q * W + p] = a; block[q * W + p] = b; } }
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i + .5 - W / 2, z = j + .5 - H / 2, k = j * W + i; if (!wall[k]) BRUSH.forEach((b, n) => { if (inE(b, x, z)) brush[k] = n + 1; }); }
export const wallAtGrid = (x, z) => { const k = at(x, z); return k < 0 || !!wall[k]; };
export const free = (x, z) => { const k = at(x, z); return k >= 0 && !block[k]; };
export const brushAt = (x, z) => { const k = at(x, z); return k < 0 ? 0 : brush[k]; };
export function nearestFree(x, z) { if (free(x, z)) return [x, z]; for (let r = 1; r < 60; r++) for (let a = 0; a < 8 + r * 4; a++) { const t = a / (8 + r * 4) * 2 * PI, p = x + cos(t) * r, q = z + sin(t) * r; if (free(p, q)) return [p, q]; } return [x, z]; }
export const clear = (ax, az, bx, bz) => { const d = hypot(bx - ax, bz - az), n = Math.ceil(d / .5); for (let i = 1; i <= n; i++) if (!free(mix(ax, bx, i / n), mix(az, bz, i / n))) return false; return true; };
// where a dash ends: the farthest open spot along it. It may cross a wall if there is room behind
export function dashEnd(x, z, dx, dz, d) { for (let s = d; s > 0; s -= .5) if (free(x + dx * s, z + dz * s)) return [x + dx * s, z + dz * s, s]; return [x, z, 0]; }
// can someone standing at a see b? Walls block, and brush hides unless you share it
export function sees(ax, az, bx, bz, range) { const d = hypot(bx - ax, bz - az); if (d > range) return false; const own = brushAt(ax, az), n = Math.ceil(d);
  for (let i = 1; i <= n; i++) { const k = at(mix(ax, bx, i / n), mix(az, bz, i / n)); if (k < 0 || wall[k] || (brush[k] && brush[k] !== own)) return false; } return true; }
// ---- the way round walls: A* on the grid, then pulled straight ----
const G = new Float32Array(W * H), from = new Int32Array(W * H), done = new Uint8Array(W * H), DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export function path(ax, az, bx, bz) {
  [bx, bz] = nearestFree(bx, bz); if (clear(ax, az, bx, bz)) return [[bx, bz]]; const [sx, sz] = nearestFree(ax, az), S = at(sx, sz), E = at(bx, bz), ei = E % W, ej = floor(E / W); G.fill(1e9); done.fill(0); G[S] = 0; from[S] = -1;
  const heap = [[0, S]], up = i => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, down = () => { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } };
  while (heap.length) { const k = heap[0][1], l = heap.pop(); if (heap.length) { heap[0] = l; down(); } if (done[k]) continue; done[k] = 1; if (k === E) break; const i = k % W, j = floor(k / W);
    for (const [di, dj, c] of DIR) { const a = i + di, b = j + dj, q = b * W + a; if (a < 0 || b < 0 || a >= W || b >= H || block[q] || done[q] || (c > 1 && (block[j * W + a] || block[b * W + i]))) continue; const g = G[k] + c; if (g < G[q]) { G[q] = g; from[q] = k; const u = abs(a - ei), v = abs(b - ej); heap.push([g + max(u, v) + .414 * min(u, v), q]); up(heap.length - 1); } } }
  if (!done[E]) return []; const pts = [[bx, bz]]; for (let k = from[E]; k >= 0; k = from[k]) pts.push([k % W + .5 - W / 2, floor(k / W) + .5 - H / 2]); pts.reverse();
  const out = []; let cx = ax, cz = az, i = 0; while (i < pts.length) { let j = min(pts.length - 1, i + 60); while (j > i && !clear(cx, cz, ...pts[j])) j--; out.push(pts[j]); [cx, cz] = pts[j]; i = j + 1; } return out;
}
// ---- the way to a fixed place, worked out once for the whole map and kept ----
const fields = new Map();
function field(x, z) { const key = x + ',' + z, old = fields.get(key); if (old) return old; const D = new Float32Array(W * H).fill(1e9), [a, b] = nearestFree(x, z), S = at(a, b), ring = [[S]]; D[S] = 0;
  for (let n = 0; n < ring.length; n++) for (const k of ring[n] || []) { if (floor(D[k]) !== n && n < floor(D[k])) continue; const i = k % W, j = floor(k / W); for (const [di, dj, c] of DIR) { const p = i + di, q = j + dj, e = q * W + p; if (p < 0 || q < 0 || p >= W || q >= H || block[e] || (c > 1 && (block[j * W + p] || block[q * W + i]))) continue; const g = D[k] + c; if (g < D[e] - .01) { D[e] = g; (ring[floor(g)] ||= []).push(e); } } }
  fields.set(key, D); return D; }
export const distanceTo = (x, z, gx, gz) => { const [a, b] = nearestFree(x, z); return field(gx, gz)[at(a, b)]; };
// the next few steps from (x, z) toward (gx, gz), pulled straight
export function toward(x, z, gx, gz) { const D = field(gx, gz); let [a, b] = nearestFree(x, z), k = at(a, b), out = [a, b]; for (let n = 0; n < 22 && D[k] > .5; n++) { let best = k; const i = k % W, j = floor(k / W); for (const [di, dj, c] of DIR) { const e = (j + dj) * W + i + di; if (block[e] || (c > 1 && (block[j * W + i + di] || block[(j + dj) * W + i]))) continue; if (D[e] < D[best]) best = e; } if (best === k) break; k = best; const p = [k % W + .5 - W / 2, floor(k / W) + .5 - H / 2]; if (n && !clear(x, z, ...p)) break; out = p; } return out; }
