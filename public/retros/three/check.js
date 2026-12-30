// Finds what pictures hide: parts that touch nothing, joints that barely hold on, and parts that cut into each other, standing and posed.
//   import { checkFigure } from 'retros/three/check.js';
//   const found = checkFigure(him, { guide: GUIDE });      { loose: [...], weak: [...], clips: [...], poses: [...] }
// npm run check -- path/to/model.js prints the same. It works on the shapes, so it needs no browser.
//
// Every separate solid in every piece is looked at on its own, so one floating rivet shows up even in a piece that is attached.
// guide: the model's GUIDE. Without poses, everything is bent to part of its range together: low, high, spread and twisted. poses: { name: fig => {} } adds your own
// touch: how near counts as touching. hold: how deep a joint's pieces should sit in the rest. deep: how far in counts as cutting. All in units, on a figure 8 tall
// Not everything found is wrong: a tail and an abdomen may share a root. Look at each one.
import * as T from 'three';

const { min, max, floor, ceil, hypot, round, sqrt } = Math, SPACE = .05;
const key = (x, y, z) => (x + 1024) * 4194304 + (y + 1024) * 2048 + (z + 1024);

// the separate solids in a mesh: corners in the same place belong together
function solids(mesh) {
  const g = mesh.geometry, P = g.attributes.position, I = g.index?.array, n = I ? I.length : P.count, up = [], ids = new Map(), corner = new Int32Array(n), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const v = I ? I[i] : i, k = `${round(P.getX(v) * 4000)},${round(P.getY(v) * 4000)},${round(P.getZ(v) * 4000)}`; let id = ids.get(k); if (id === undefined) { ids.set(k, id = up.length); up.push(id); } corner[i] = id; }
  for (let i = 0; i < n; i += 3) { up[root(corner[i])] = root(corner[i + 1]); up[root(corner[i + 2])] = root(corner[i + 1]); }
  const out = new Map(); for (let i = 0; i < n; i += 3) { const r = root(corner[i]); if (!out.has(r)) out.set(r, { ids: [], edges: new Map() }); const s = out.get(r); for (let k = 0; k < 3; k++) { s.ids.push(I ? I[i + k] : i + k); const a = corner[i + k], b = corner[i + (k + 1) % 3]; if (a !== b) { const e = a < b ? a * 2097152 + b : b * 2097152 + a; s.edges.set(e, (s.edges.get(e) || 0) + 1); } } }
  // a sheet with an open edge has no inside
  return [...out.values()].map(({ ids, edges }) => { let odd = 0; for (const v of edges.values()) if (v % 2) odd++; return { ids, closed: odd < edges.size * .02 }; });
}
// which solid a point is in: three rays along the axes, and two have to agree. Triangles are kept in columns, so each ray meets few of them
function columns(s) {
  const grid = [0, 1, 2].map(() => new Map()), C = .1; s.columns = grid;
  for (let t = 0; t < s.at.length; t += 9) for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, v = (k + 2) % 3, A = s.at, lo = q => floor(min(A[t + q], A[t + 3 + q], A[t + 6 + q]) / C), hi = q => floor(max(A[t + q], A[t + 3 + q], A[t + 6 + q]) / C); for (let a = lo(u); a <= hi(u); a++) for (let b = lo(v); b <= hi(v); b++) { const c = key(a, b, 0); let l = grid[k].get(c); if (!l) grid[k].set(c, l = []); l.push(t); } }
}
function inside(s, p) {
  if (!s.closed) return false; for (let k = 0; k < 3; k++) if (p[k] < s.lo[k] || p[k] > s.hi[k]) return false; if (!s.columns) columns(s); let votes = 0; const A = s.at;
  for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, v = (k + 2) % 3, x = p[u] + 1.37e-5, y = p[v] + 2.11e-5; let n = 0;
    for (const t of s.columns[k].get(key(floor(x / .1), floor(y / .1), 0)) || []) { const ax = A[t + u], ay = A[t + v], bx = A[t + 3 + u] - ax, by = A[t + 3 + v] - ay, cx = A[t + 6 + u] - ax, cy = A[t + 6 + v] - ay, d = bx * cy - by * cx; if (!d) continue; const a = ((x - ax) * cy - (y - ay) * cx) / d, b = ((y - ay) * bx - (x - ax) * by) / d; if (a < 0 || b < 0 || a + b > 1) continue; if (A[t + k] + a * (A[t + 3 + k] - A[t + k]) + b * (A[t + 6 + k] - A[t + k]) > p[k]) n++; }
    votes += n & 1; }
  return votes > 1;
}
// points all over a solid's skin, about SPACE apart
function skin(s) {
  const A = s.at, seen = new Set(), out = [], add = (x, y, z) => { const k = key(floor(x / SPACE * 1.6), floor(y / SPACE * 1.6), floor(z / SPACE * 1.6)); if (!seen.has(k)) { seen.add(k); out.push([x, y, z]); } };
  for (let t = 0; t < A.length; t += 9) { const e = [0, 1, 2].map(k => A[t + 3 + k] - A[t + k]), f = [0, 1, 2].map(k => A[t + 6 + k] - A[t + k]), n = max(1, ceil(max(hypot(...e), hypot(...f), hypot(e[0] - f[0], e[1] - f[1], e[2] - f[2])) / SPACE)); for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) add(A[t] + (e[0] * i + f[0] * j) / n, A[t + 1] + (e[1] * i + f[1] * j) / n, A[t + 2] + (e[2] * i + f[2] * j) / n); }
  s.pts = out;
}
// how far a point is from a solid's skin, up to far
function away(s, p, far = .5) {
  const C = .1; if (!s.near) { s.near = new Map(); for (const q of s.pts) { const k = key(floor(q[0] / C), floor(q[1] / C), floor(q[2] / C)); let l = s.near.get(k); if (!l) s.near.set(k, l = []); l.push(q); } }
  let best = far * far; const [a, b, c] = p.map(v => floor(v / C)); for (let r = 0; r <= ceil(far / C) && (r - 1) * C < sqrt(best); r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k += max(Math.abs(i), Math.abs(j)) === r ? 1 : max(1, 2 * r)) for (const q of s.near.get(key(a + i, b + j, c + k)) || []) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < best) best = d; }
  return sqrt(best);
}

// everything bent part of the way at once. A chain such as tail1, tail2... shares its bend out, or it would tie itself in a knot
export function guidePoses(guide, part = .6) {
  const names = Object.keys(guide), stem = k => k.replace(/\d+/, '#'), many = {}; names.forEach(k => many[stem(k)] = (many[stem(k)] || 0) + 1);
  const all = f => fig => { for (const k of names) if (fig.j[k] && fig.j[k].parent !== fig.g) { const [, x = [0, 0], y = [0, 0], z = [0, 0]] = guide[k], s = part / many[stem(k)], right = /R$/.test(k); fig.turn(k, ...f(x, y, z, right).map(v => v * s)); } };
  return { low: all(x => [x[0], 0, 0]), high: all(x => [x[1], 0, 0]), spread: all((x, y, z, right) => [0, 0, z[right ? 0 : 1]]), twisted: all((x, y) => [0, y[1], 0]) };
}

export function checkFigure(fig, { guide = null, poses = null, touch = .03, hold = .06, deep = .05, skip = ['ink', 'glow'] } = {}) {
  const size = fig.size || 1, ALL = { standing: () => {}, ...(guide ? guidePoses(guide) : {}), ...poses }, parent = fig.up, L = [], found = { loose: [], weak: [], clips: [], poses: Object.keys(ALL), solids: 0 };
  for (const piece in fig.m) for (const mesh of fig.m[piece]) if (mesh.isMesh && !mesh.isInstancedMesh && !skip.includes(piece)) { const joint = Object.keys(fig.j).find(k => fig.j[k] === mesh.parent) || null; for (const s of solids(mesh)) L.push({ ...s, piece, joint, mesh }); }
  found.solids = L.length; if (!L.length) return found;
  const v = new T.Vector3(), above = (a, b) => { for (let k = parent[a], n = 0; k && n < 2; k = parent[k], n++) if (k === b) return true; return false; }, kin = (a, b) => a === b || !a || !b || above(a, b) || above(b, a), under = (a, b) => { for (let k = a; k; k = parent[k]) if (k === b) return true; return false; };
  const loose = new Map(), weak = new Map(), clips = new Map(), note = (map, id, pose, val, more, worse) => { const o = map.get(id); if (!o) map.set(id, { ...more, val, poses: [pose] }); else { o.poses.push(pose); if (worse(val, o.val)) o.val = val; } };
  for (const pose in ALL) {
    fig.reset(); ALL[pose](fig); fig.settle(); fig.g.updateMatrixWorld(true);
    for (const s of L) { s.columns = s.near = null; const A = s.at = new Float32Array(s.ids.length * 3), P = s.mesh.geometry.attributes.position; s.lo = [9e9, 9e9, 9e9]; s.hi = [-9e9, -9e9, -9e9]; s.ids.forEach((i, n) => { v.fromBufferAttribute(P, i); if (s.mesh.isSkinnedMesh) s.mesh.applyBoneTransform(i, v); v.applyMatrix4(s.mesh.matrixWorld).divideScalar(size); for (let k = 0; k < 3; k++) { const c = A[n * 3 + k] = v.getComponent(k); s.lo[k] = min(s.lo[k], c); s.hi[k] = max(s.hi[k], c); } }); s.big = hypot(...s.hi.map((h, k) => h - s.lo[k])); skin(s); }
    const up = L.map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, held = {}, met = {}, order = L.map((_, i) => i).sort((a, b) => L[a].lo[1] - L[b].lo[1]);
    for (let x = 0; x < order.length; x++) for (let y = x + 1; y < order.length; y++) {
      const i = order[x], j = order[y], a = L[i], b = L[j]; if (b.lo[1] > a.hi[1] + touch) break; if (a.lo[0] > b.hi[0] + touch || b.lo[0] > a.hi[0] + touch || a.lo[2] > b.hi[2] + touch || b.lo[2] > a.hi[2] + touch) continue;
      const same = a.joint === b.joint; if (same && root(i) === root(j)) continue; let d = 0, n = 0, by = 9;
      for (const [s, o] of [[a, b], [b, a]]) for (const p of s.pts) { if (p[0] < o.lo[0] - touch || p[0] > o.hi[0] + touch || p[1] < o.lo[1] - touch || p[1] > o.hi[1] + touch || p[2] < o.lo[2] - touch || p[2] > o.hi[2] + touch) continue; if (inside(o, p)) { n++; d = max(d, away(o, p)); if (same && n > 1) break; } else if (by > touch) by = min(by, away(o, p, touch * 1.01)); }
      if (n < 2 && by > touch) continue; up[root(i)] = root(j); if (same) continue;
      for (const [s, o] of [[a, b], [b, a]]) if (s.joint && !under(o.joint, s.joint)) { held[s.joint] = max(held[s.joint] || 0, d); if (!s.closed || !o.closed || !o.joint) met[s.joint] = true; } // on a body's skin, or a thin sheet, touching is all there is
      if (d > deep && !kin(a.joint, b.joint)) { const [p, q] = [a.piece, b.piece].sort(), flip = s => s.replace(/[LR]$/, c => c === 'L' ? 'R' : 'L'), id = [p + ' / ' + q, [flip(p), flip(q)].sort().join(' / ')].sort()[0]; note(clips, id, pose, d, { between: id }, (m, n) => m > n); }
    }
    let main = 0; const weight = {}; L.forEach((s, i) => weight[root(i)] = (weight[root(i)] || 0) + s.big); for (const r in weight) if (weight[r] > (weight[root(main)] || 0)) main = +r; const body = L.filter((_, i) => root(i) === root(main));
    L.forEach((s, i) => { if (root(i) === root(main)) return; let gap = .5; for (const o of body) { if (o.lo.some((l, k) => l > s.hi[k] + gap || o.hi[k] < s.lo[k] - gap)) continue; for (let n = 0; n < s.pts.length; n += max(1, floor(s.pts.length / 200))) gap = min(gap, away(o, s.pts[n], gap)); } note(loose, `${s.piece}|${pose}|${i}`, pose, gap, { piece: s.piece, solid: i, big: s.big }, (m, n) => m > n); });
    for (const k of new Set(L.map(s => s.joint))) if (k && parent[k] && !met[k] && (held[k] || 0) < hold) note(weak, k, pose, held[k] || 0, { joint: k }, (m, n) => m < n);
  }
  fig.reset(); const r = x => +x.toFixed(2), pieces = new Map(), uniq = l => [...new Set(l)];
  for (const o of loose.values()) { const p = pieces.get(o.piece) || { piece: o.piece, parts: new Set(), gap: 0, big: 0, poses: [] }; p.parts.add(o.solid); p.gap = max(p.gap, o.val); p.big = max(p.big, o.big); p.poses.push(...o.poses); pieces.set(o.piece, p); }
  found.loose = [...pieces.values()].map(p => ({ piece: p.piece, parts: p.parts.size, gap: r(p.gap), size: r(p.big), poses: uniq(p.poses) })).sort((a, b) => b.size - a.size);
  found.weak = [...weak.values()].map(o => ({ joint: o.joint, held: r(o.val), poses: uniq(o.poses) })).sort((a, b) => a.held - b.held); found.clips = [...clips.values()].map(o => ({ between: o.between, deep: r(o.val), poses: uniq(o.poses) })).sort((a, b) => b.deep - a.deep); return found;
}
