// Trim and plates that follow any surface, right round it: gold lines, seams, straps, armour panels, scales. From the insect knight and the six insect warriors.
// trim.js lays things on from straight ahead, which is quicker, but stretches where a body turns away. These find the surface at every point.
//
// f is any solid, as for skinOf(): f(x, y, z) says how far outside it a point is. (x, y, z) => body.at(['torso'], x, y, z) for a body from createBody().
//
//   ribbon(f, [[.4, 6, .3], [.5, 5, 0], [.4, 4, -.3]], [.004, .03, .004], 'gold')                a line, given points on or near the surface
//   panel(f, [[[.1, 6], [.5, 6.1]], [[.05, 5], [.6, 5.2]], [[.1, 4.6], [.3, 4.6]]], 'iron')       a plate, seen from the front, row by row from the top
//   vee(f, [.5, 6.2, 6], [.4, 5.9, 5.6], 'bone')                                                  a plate across the middle, folded into a V. A stack of them makes a belly
//
// On a skin that bends, fasten each piece with body.bind(piece, names). One at a time: merge() gives them all one material.
import * as T from 'three';
import { V, clamp, mix, grid, kitNotes } from './kit.js';
import { along, curve, facing } from './forms.js';

const { abs, max, min, floor, hypot } = Math;
// which way is out at p, a THREE.Vector3
export const slope = (f, p, e = .006) => V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
// slides p, a THREE.Vector3, onto the surface
export const cling = (f, p) => { for (let i = 0; i < 16; i++) { const d = f(p.x, p.y, p.z); if (abs(d) < .00003) break; p.addScaledVector(slope(f, p), -clamp(d, -.12, .12) * .92); } return p; };
// the first spot on f looking from o along d, both [x, y, z] and d of length 1. If it misses, the nearest spot it passed
export const hit = (f, o, d) => { const p = V(...o), best = p.clone(); let m = 9; for (let i = 0; i < 160; i++) { const v = f(p.x, p.y, p.z); if (v < m) { m = v; best.copy(p); } if (v < .001) break; p.addScaledVector(V(...d), max(v * .7, .004)); } return cling(f, best); };

// A raised line along points. w is half its width: a number, a list spread evenly along it, or a function of t. A wide one bends round the body too
//   raise    how far it stands out.  crown: how much higher its middle is than its edges, as a share of raise
//   n, across  how many rows along it, and steps across
export function ribbon(f, pts, w, c, { raise = .016, n = 44, across = 6, crown = .35 } = {}) {
  const cv = curve(pts), W = along(w), S = [[-1, -.014]]; for (let i = 0; i <= across; i++) S.push([mix(-.94, .94, i / across), raise * (1 + crown * (1 - (i / across * 2 - 1) ** 2))]); S.push([1, -.014]);
  const rows = Array.from({ length: n + 1 }, (_, j) => { const t = j / n, p = cling(f, cv.getPoint(t)), N = slope(f, p, .02), s = V().crossVectors(N, cv.getTangent(t)).normalize(), k = max(W(t), .002); return S.map(([x, h]) => { const q = cling(f, p.clone().addScaledVector(s, x * k)); return q.addScaledVector(slope(f, q, .015), h * min(1, k / .012)).toArray(); }); });
  const out = slope(f, cling(f, cv.getPoint(.5))), m = S.length - 1; return facing(flip => grid(m, n, (u, v) => rows[Math.round(v * n)][Math.round(u * m)], c, { flip }), () => out, S.length >> 1, n >> 1, S.length);
}

const VIEWS = { front: [([x, y], r) => [x, y, r], [0, 0, -1]], back: [([x, y], r) => [x, y, -r], [0, 0, 1]], left: [([z, y], r) => [r, y, z], [-1, 0, 0]], right: [([z, y], r) => [-r, y, z], [1, 0, 0]] };
// A raised plate. shape is its rows from the top, each [[across, height], [across, height]] for its two sides, or (u, v) => [across, height] for u and v from 0 to 1.
//   from    the view it is drawn in: 'front', 'back', 'left' (his left, the +x side) or 'right'. Across is x in the first two and z in the others
//   raise   how far it stands out.  nu, nv: steps across and down.  far: how far off the view is looked at from. More for something wider than 8
//   quiet   true for a plate you mean to run past the edge. Otherwise it says so in the console: its points would bunch up there
export function panel(f, shape, c, { from = 'front', raise = .03, nu, nv, far = 4, quiet = false } = {}) {
  const view = VIEWS[from]; if (!view) throw Error(`panel: no view called "${from}". Known: ${Object.keys(VIEWS).join(', ')}`);
  let where = shape; if (Array.isArray(shape)) { const R = shape; if (R.length < 2) throw Error('panel: needs at least two rows'); nu ??= 9; nv ??= 7 * (R.length - 1); where = (u, v) => { const x = v * (R.length - 1), i = min(floor(x), R.length - 2), t = x - i, m = k => [0, 1].map(q => mix(R[i][k][q], R[i + 1][k][q], t)), a = m(0), b = m(1); return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; }; }
  const ease = n => { const l = [0, .025]; for (let i = 1; i < n; i++) l.push(i / n); return [...l, .975, 1]; }, U = ease(nu ?? 14), W = ease(nv ?? 14), w = U.length, [spot, dir] = view, side = dir[0] ? 2 : 0, pos = [], I = []; let lost = 0;
  for (const v of W) for (const u of U) { const a = where(u, v), p = hit(f, spot(a, far), dir), rim = u === 0 || u === 1 || v === 0 || v === 1; if (hypot(p.getComponent(side) - a[0], p.y - a[1]) > .05) lost++; p.addScaledVector(slope(f, p, .03), rim ? -.012 : raise); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < W.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, d = a + w, e = d + 1; I.push(a, b, d, b, e, d); }
  if (!quiet && lost > U.length * W.length * .04) { const a = where(.5, .5), m = `panel: ${Math.round(lost / U.length / W.length * 100)}% of a ${c} plate drawn from the ${from} round [${a.map(q => +q.toFixed(2))}] misses the surface, so it bunches up at the edge. Keep it inside one solid, or pass { quiet: true }`; if (!kitNotes.said.has(m)) { kitNotes.said.add(m); kitNotes.warn(m); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal, m = (W.length >> 1) * w + (w >> 1); if (N.getX(m) * dir[0] + N.getY(m) * dir[1] + N.getZ(m) * dir[2] > 0) { for (let t = 0; t < I.length; t += 3) [I[t], I[t + 1]] = [I[t + 1], I[t]]; g.setIndex(I); g.computeVertexNormals(); }
  return { g, c };
}
// A plate across the middle whose edges fold into a V: [half its width, height at the outside, height in the middle] for the top edge, then the bottom one.
// at: which x is the middle. Everything else as for panel()
export const vee = (f, top, low, c, { at = 0, ...o } = {}) => panel(f, (u, v) => { const s = u * 2 - 1, y = r => r[2] + (r[1] - r[2]) * abs(s); return [at + s * mix(top[0], low[0], v), mix(y(top), y(low), v)]; }, c, { nu: 20, nv: 10, ...o });
