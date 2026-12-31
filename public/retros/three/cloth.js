// Cloth for a figure: skirts, capes, coat tails, banners. A net of points hangs from its top rows, bumps into rods and balls on
// the body and into furniture, and any meshes laid on it bend with it. It rests, and costs nothing, once everything is still.
//
//   const cape = createCloth(fig, { joint: 'torso', pieces: ['cape'], cols: 9, rows: 14, at: (u, v) => [x, y, z], body: [...] });
//   every frame, after posing and settle():   cape.update(dt)
//   cape.hold = 1;        1 keeps the shape it was drawn in, however far it flares. 0 lets it fall like loose cloth. Use 0 to sit or lie down
//   cape.world = [...];   things that are not the body, in world places: a seat, a crate. Same shapes, with no joint
//   cape.floor = 0;       the ground
//   rope.avoid = [other];  other cloths it lies beside. It bumps into their points, they don't notice it
//   cape.reset();         after a teleport or a cut
//
// at(u, v)  the cloth on the standing figure, in the model's own units. u runs along the top edge, v from the top (0) down (1)
// joint     what the top hangs from.   pins: how many rows from the top go rigidly with it
// Shapes:   { rod: [a, b, r], joint }      a limb, or a thigh. { ball: [middle, r], joint }
//           { drum: [top middle, r, thickness] }   a round flat thing standing level: a stool, a table, a post
import * as T from 'three';
const { sqrt, max, min, hypot, abs, floor } = Math, V = (a = [0, 0, 0]) => new T.Vector3(...a);
const cubic = t => { const a = t * t, b = a * t; return [(-b + 2 * a - t) / 2, (3 * b - 5 * a + 2) / 2, (-3 * b + 4 * a + t) / 2, (b - a) / 2]; }, slope = t => { const a = t * t; return [(-3 * a + 4 * t - 1) / 2, (9 * a - 10 * t) / 2, (-9 * a + 8 * t + 1) / 2, (3 * a - 2 * t) / 2]; };

// light: half as many steps, for figures that are small on screen
export const pace = { light: false };
// on: the cloth moves but its meshes are not redrawn, for running ahead unseen. Call dress() on each cloth afterwards
export const unseen = { on: false };
export function createCloth(fig, { joint, pieces, at, cols = 7, rows = 12, pins = 2, body = [], size = fig.size ?? 1, gravity = 26, thick = .045, keep = 420, bend = .3, damp = 3, grip = .35 }) {
  const N = cols * rows, J = fig.j[joint], home = fig.where[joint], X = new Float32Array(N * 3), O = new Float32Array(N * 3), R = new Float32Array(N * 3), M = new T.Matrix4(), Inv = new T.Matrix4(), v = V(), w = V(), th = thick * size;
  if (!J) throw Error(`createCloth: no joint called ${joint}`);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) at(i / (cols - 1), j / (rows - 1)).forEach((x, k) => { R[(j * cols + i) * 3 + k] = x * size - home[k]; }); // where each point sits on its joint, as drawn
  // threads: along, down, across the squares, and two apart so it doesn't crumple
  const S = [], tie = (a, b, k) => { const l = hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2]); if (l > 1e-4) S.push([a, b, l, k]); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * cols + i; if (i + 1 < cols) tie(a, a + 1, 1); if (j + 1 < rows) tie(a, a + cols, 1); if (i + 1 < cols && j + 1 < rows) { tie(a, a + cols + 1, .4); tie(a + 1, a + cols, .4); } if (i + 2 < cols) tie(a, a + 2, bend); if (j + 2 < rows) tie(a, a + 2 * cols, bend); }
  // the body's shapes. Where the cloth was drawn closer than a shape allows, the shape gives way there, so standing still changes nothing
  const near = (s, p) => { if (s.b) { w.copy(s.b).sub(s.a); const t = min(1, max(0, v.copy(p).sub(s.a).dot(w) / w.lengthSq())); return v.copy(s.a).addScaledVector(w, t); } return v.copy(s.a); };
  const ready = l => l.map(q => { const [a, b, r] = q.rod || [q.ball[0], null, q.ball[1]], o = q.joint ? fig.where[q.joint] : [0, 0, 0], loc = p => V(p).multiplyScalar(size).sub(V(o)); return { j: q.joint && fig.j[q.joint], la: loc(a), lb: b && loc(b), r: r * size, a: V(), b: b && V(), own: null }; }), shapes = ready(body);
  const place = s => { s.j ? s.a.copy(s.la).applyMatrix4(s.j.matrixWorld) : s.a.copy(s.la); if (s.b) s.j ? s.b.copy(s.lb).applyMatrix4(s.j.matrixWorld) : s.b.copy(s.lb); };
  { const p = V(); body.forEach((q, n) => { const s = shapes[n], o = fig.where[q.joint]; s.a.copy(s.la).add(V(o)); if (s.b) s.b.copy(s.lb).add(V(o)); s.own = Float32Array.from({ length: N }, (_, i) => { p.set(R[i * 3] + home[0], R[i * 3 + 1] + home[1], R[i * 3 + 2] + home[2]); return min(s.r + th, near(s, p).distanceTo(p) * .995); }); }); }

  // ---- meshes laid on the net: each corner remembers its spot and how far off the cloth it stands ----
  const spot = (P, u, vv, out, du, dv) => { const x = min(cols - 1, max(0, u)), y = min(rows - 1, max(0, vv)), i = min(cols - 2, floor(x)), j = min(rows - 2, floor(y)), a = cubic(x - i), b = cubic(y - j), da = slope(x - i), db = slope(y - j); out.set(0, 0, 0); du.set(0, 0, 0); dv.set(0, 0, 0);
    for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) { const I = i + n - 1, K = j + m - 1, ci = min(cols - 1, max(0, I)), cj = min(rows - 1, max(0, K)), q = (cj * cols + ci) * 3; let px = P[q], py = P[q + 1], pz = P[q + 2]; if (ci !== I) { const e = (cj * cols + (I < 0 ? 1 : cols - 2)) * 3; px = 2 * px - P[e]; py = 2 * py - P[e + 1]; pz = 2 * pz - P[e + 2]; } if (cj !== K) { const e = ((K < 0 ? 1 : rows - 2) * cols + ci) * 3; px = 2 * px - P[e]; py = 2 * py - P[e + 1]; pz = 2 * pz - P[e + 2]; } const k = a[n] * b[m], ku = da[n] * b[m], kv = a[n] * db[m]; out.x += px * k; out.y += py * k; out.z += pz * k; du.x += px * ku; du.y += py * ku; du.z += pz * ku; dv.x += px * kv; dv.y += py * kv; dv.z += pz * kv; } };
  // the same sum as spot(), written out once for a corner that never moves on the net: 16 net points, and three weights for each
  const recipe = (u, vv, at_, I_, K_) => { const x = min(cols - 1, max(0, u)), y = min(rows - 1, max(0, vv)), i = min(cols - 2, floor(x)), j = min(rows - 2, floor(y)), a = cubic(x - i), b = cubic(y - j), da = slope(x - i), db = slope(y - j), sum = new Map(), add = (q, s, k) => { const e = sum.get(q) || sum.set(q, [0, 0, 0]).get(q); for (let h = 0; h < 3; h++) e[h] += k[h] * s; };
    for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) { const I = i + n - 1, K = j + m - 1, ci = min(cols - 1, max(0, I)), cj = min(rows - 1, max(0, K)), k = [a[n] * b[m], da[n] * b[m], a[n] * db[m]]; let own = 1; if (ci !== I) own *= 2; if (cj !== K) own *= 2; add(cj * cols + ci, own, k); if (ci !== I) add(cj * cols + (I < 0 ? 1 : cols - 2), cj !== K ? -2 : -1, k); if (cj !== K) add((K < 0 ? 1 : rows - 2) * cols + ci, -1, k); }
    let h = 0; for (const [q, k] of sum) { I_[at_ * 16 + h] = q * 3; K_.set(k, (at_ * 16 + h) * 3); h++; } };
  const c = V(), du = V(), dv = V(), n = V(), frame = () => { n.crossVectors(du, dv).normalize(); dv.normalize(); du.crossVectors(dv, n); }; // du, dv and n become three square directions
  const skins = pieces.flatMap(name => fig.m[name] || []).map(mesh => { const g = mesh.geometry; for (const k of ['position', 'normal', 'out_']) if (g.attributes[k]) g.setAttribute(k, g.attributes[k].clone()); const A = g.attributes.position, names = ['normal', 'out_'].filter(k => g.attributes[k]), count = A.count, who = new Uint16Array(count * 16), how = new Float32Array(count * 48), off = new Float32Array(count * 3), dirs = names.map(() => new Float32Array(count * 3)), fine = 4, U = (cols - 1) * fine, W = (rows - 1) * fine, D = new Float32Array((U + 1) * (W + 1) * 3), o = fig.where[mesh.parent.name];
    for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { spot(R, i / fine, j / fine, c, du, dv); D.set([c.x, c.y, c.z], (j * (U + 1) + i) * 3); }
    const p = V(); for (let k = 0; k < count; k++) { p.set(A.getX(k) + o[0] - home[0], A.getY(k) + o[1] - home[1], A.getZ(k) + o[2] - home[2]); let best = 1e9, q = 0; for (let e = 0; e < D.length; e += 3) { const d = (D[e] - p.x) ** 2 + (D[e + 1] - p.y) ** 2 + (D[e + 2] - p.z) ** 2; if (d < best) { best = d; q = e / 3; } }
      let u = q % (U + 1) / fine, y = floor(q / (U + 1)) / fine; for (let e = 0; e < 4; e++) { spot(R, u, y, c, du, dv); c.subVectors(p, c); u = min(cols - 1, max(0, u + c.dot(du) / max(du.lengthSq(), 1e-5) * .7)); y = min(rows - 1, max(0, y + c.dot(dv) / max(dv.lengthSq(), 1e-5) * .7)); }
      spot(R, u, y, c, du, dv); frame(); c.subVectors(p, c); recipe(u, y, k, who, how); off.set([c.dot(du), c.dot(dv), c.dot(n)], k * 3); names.forEach((m, h) => { const B = g.attributes[m]; c.set(B.getX(k), B.getY(k), B.getZ(k)); dirs[h].set([c.dot(du), c.dot(dv), c.dot(n)], k * 3); }); }
    for (const m of ['position', ...names]) g.attributes[m].setUsage(T.DynamicDrawUsage); return { mesh, g, A, names, count, who, how, off, dirs, shift: [home[0] - o[0], home[1] - o[1], home[2] - o[2]] }; });
  const L = new Float32Array(N * 3), dress = () => { Inv.copy(J.matrixWorld).invert(); for (let i = 0; i < N; i++) { v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]).applyMatrix4(Inv); L[i * 3] = v.x; L[i * 3 + 1] = v.y; L[i * 3 + 2] = v.z; }
    for (const { g, A, names, count, who, how, off, dirs, shift } of skins) { const P = A.array, B = names.map(m => g.attributes[m].array);
      for (let k = 0; k < count; k++) { let x = 0, y = 0, z = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0; for (let h = k * 16, t = k * 48, end = h + 16; h < end; h++, t += 3) { const q = who[h], w0 = how[t], w1 = how[t + 1], w2 = how[t + 2], X_ = L[q], Y_ = L[q + 1], Z_ = L[q + 2]; x += X_ * w0; y += Y_ * w0; z += Z_ * w0; ax += X_ * w1; ay += Y_ * w1; az += Z_ * w1; bx += X_ * w2; by += Y_ * w2; bz += Z_ * w2; }
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l; l = 1 / (sqrt(bx * bx + by * by + bz * bz) || 1); bx *= l; by *= l; bz *= l; ax = by * nz - bz * ny; ay = bz * nx - bx * nz; az = bx * ny - by * nx;
        const e = k * 3, u = off[e], s = off[e + 1], t = off[e + 2]; P[e] = x + ax * u + bx * s + nx * t + shift[0]; P[e + 1] = y + ay * u + by * s + ny * t + shift[1]; P[e + 2] = z + az * u + bz * s + nz * t + shift[2];
        for (let h = 0; h < B.length; h++) { const d = dirs[h], q = B[h], i = d[e], j = d[e + 1], m = d[e + 2]; q[e] = ax * i + bx * j + nx * m; q[e + 1] = ay * i + by * j + ny * m; q[e + 2] = az * i + bz * j + nz * m; } }
      A.needsUpdate = true; for (const m of names) g.attributes[m].needsUpdate = true; } };

  // ---- the simulation, in the world, in small even steps ----
  const goal = i => v.set(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]).applyMatrix4(M), H = pace.light ? 1 / 60 : 1 / 120, was = V(); let left = 0, still = 0, first = true, seen = 0; // seen: one number for where everything is, to notice when nothing moves
  const push = (i, x, y, z, rub) => { const e = i * 3; for (const [k, d] of [[0, x], [1, y], [2, z]]) { X[e + k] += d; O[e + k] += d; O[e + k] += (X[e + k] - O[e + k]) * rub; } };
  const cloth = { dress, hold: 1, world: [], avoid: [], floor: null, points: X, cols, rows, thick: th, resting: () => still > .5,
    reset() { first = true; return cloth; },
    update(dt) { if (!(dt > 0)) return cloth; fig.g.updateWorldMatrix(true, true); M.copy(J.matrixWorld); goal(0); if (first || was.distanceTo(v) > 1.5 * size) { for (let i = 0; i < N; i++) { goal(i); X.set([v.x, v.y, v.z], i * 3); } O.set(X); first = false; left = 0; still = 0; dress(); } was.copy(goal(0));
      for (const s of shapes) place(s); { const e = M.elements; let q = cloth.hold * 7 + (cloth.floor ?? -9) + cloth.world.length * 3; for (let i = 0; i < 16; i++) q += e[i] * (i + 1.3); for (const s of shapes) q += s.a.x * 1.7 + s.a.y * 2.3 + s.a.z * 3.1 + (s.b ? s.b.x * 1.1 + s.b.y * 1.9 + s.b.z * 2.9 : 0); for (const s of cloth.world) { if (!s.drum) s.at = { a: V((s.rod || s.ball)[0]), b: s.rod && V(s.rod[1]), r: s.rod ? s.rod[2] : s.ball[1] }; for (const p of s.drum ? [s.drum[0]] : s.rod ? s.rod.slice(0, 2) : [s.ball[0]]) q += p[0] * 1.3 + p[1] * 2.1 + p[2] * 1.7; } if (abs(q - seen) > 1e-6) still = 0; seen = q; if (cloth.avoid.some(o => !o.resting())) still = 0; if (still > .5) return cloth; }
      left = min(left + dt, .05); let moved = 0;
      while (left >= H) { left -= H; const slow = Math.exp(-damp * H);
        for (let i = 0; i < N; i++) { const e = i * 3, row = floor(i / cols); goal(i); if (row < pins) { O[e] = X[e]; O[e + 1] = X[e + 1]; O[e + 2] = X[e + 2]; const k = .5; X[e] += (v.x - X[e]) * k; X[e + 1] += (v.y - X[e + 1]) * k; X[e + 2] += (v.z - X[e + 2]) * k; continue; } // the belt end follows its joint
          const down = row / (rows - 1), k = keep * cloth.hold * (1 - .55 * down), g = -gravity * size * (1 - cloth.hold); // as drawn, its own weight is already in the shape
          for (let d = 0; d < 3; d++) { const x = X[e + d], a = ((d ? d === 1 ? v.y : v.z : v.x) - x) * k + (d === 1 ? g : 0); X[e + d] = x + (x - O[e + d]) * slow + a * H * H; O[e + d] = x; } }
        for (let it = 0; it < 5; it++) { for (const [a, b, l, k] of S) { const pa = floor(a / cols) < pins, pb = floor(b / cols) < pins; if (pa && pb) continue; const p = a * 3, q = b * 3, x = X[q] - X[p], y = X[q + 1] - X[p + 1], z = X[q + 2] - X[p + 2], len = sqrt(x * x + y * y + z * z) || 1e-6, f = (len - l) / len * k * (k < 1 && len > l ? .5 : 1), wa = pa ? 0 : pb ? 1 : .5, wb = pb ? 0 : pa ? 1 : .5; X[p] += x * f * wa; X[p + 1] += y * f * wa; X[p + 2] += z * f * wa; X[q] -= x * f * wb; X[q + 1] -= y * f * wb; X[q + 2] -= z * f * wb; }
          if (it % 2 === 0) for (let i = pins * cols; i < N; i++) { const e = i * 3; c.set(X[e], X[e + 1], X[e + 2]);
            for (const s of shapes) { near(s, c); const x = c.x - v.x, y = c.y - v.y, z = c.z - v.z, d = sqrt(x * x + y * y + z * z), r = s.r + th - (s.r + th - s.own[i]) * cloth.hold; if (d < r && d > 1e-5) { const f = (r - d) / d; push(i, x * f, y * f, z * f, grip); c.set(X[e], X[e + 1], X[e + 2]); } }
            for (const q of cloth.world) if (q.drum) { const [m, r, t] = q.drum, x = c.x - m[0], z = c.z - m[2], d = hypot(x, z), up = m[1] + th - c.y, side = r + th - d; if (side > 0 && up > 0 && c.y > m[1] - t - th) { up < side ? push(i, 0, up, 0, grip) : push(i, x / (d || 1) * side, 0, z / (d || 1) * side, grip); c.set(X[e], X[e + 1], X[e + 2]); } } else { const s = q.at; near(s, c); const x = c.x - v.x, y = c.y - v.y, z = c.z - v.z, d = sqrt(x * x + y * y + z * z), r = s.r + th; if (d < r && d > 1e-5) { const f = (r - d) / d; push(i, x * f, y * f, z * f, grip); c.set(X[e], X[e + 1], X[e + 2]); } }
            for (const o of cloth.avoid) { const Y = o.points, gap = (th + o.thick) * .9 * min(1, (floor(i / cols) - pins + 1) / 2); for (let q = 0; q < Y.length; q += 3) { const x = c.x - Y[q], y = c.y - Y[q + 1], z = c.z - Y[q + 2], d = sqrt(x * x + y * y + z * z); if (d < gap && d > 1e-5) { const f = (gap - d) / d * .6; push(i, x * f, y * f, z * f, .05); c.set(X[e], X[e + 1], X[e + 2]); } } }
            if (cloth.floor !== null && X[e + 1] < cloth.floor + th) push(i, 0, cloth.floor + th - X[e + 1], 0, .6); } }
        for (let e = 0; e < X.length; e++) moved = max(moved, abs(X[e] - O[e])); }
      still = moved < 4e-5 * size ? still + dt : 0; if (!unseen.on) dress(); return cloth; }, // nothing to redraw once it rests
  };
  return cloth;
}
