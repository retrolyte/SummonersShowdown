// Writes down only the results of a model: its finished points and colours, and where every joint is, frame by frame. A page can then show it
// with none of this toolkit in it. npm run showcase makes the whole page: see "Sharing without the toolkit" in the README.
//   const shapes = await bakeShapes(fig);          one for the figure, and one for each figure in fig.wears
//   const moves = await bakeMoves(fig, clips);     clips as toGLB() takes them in glb.js. hits: [seconds] are passed along
// Joints are numbered, not named. demo/showcase/player.js reads all this back.
// Keeps cel.js looks: flat tones, ink, a pattern, and glow at full heat. Leaves out faces, pictures, metal, shine, turns, and soft and cloth movement
import * as T from 'three';
import { findLoop } from './glb.js';

const STEP = 1 / 60, round = v => +v.toFixed(5);
const base64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
// Neighbouring numbers are alike, so what is kept is how each differs from the last, one byte at a time. That packs to about a quarter. wide: numbers to a point
async function pack(parts, wide) {
  let n = 0; const at = {}; for (const [k, a] of Object.entries(parts)) { at[k] = [n, a.length, a.constructor.name, wide[k] || 1]; n += a.byteLength; } const u = new Uint8Array(n);
  for (const [k, a] of Object.entries(parts)) { const w = wide[k] || 1, B = a.BYTES_PER_ELEMENT, d = new a.constructor(a); if (!(a instanceof Float32Array)) for (let i = a.length - 1; i >= w; i--) d[i] = a[i] - a[i - w]; const b = new Uint8Array(d.buffer); for (let c = 0, q = at[k][0]; c < w; c++) for (let y = 0; y < B; y++) for (let i = c; i < a.length; i += w) u[q++] = b[i * B + y]; }
  return { at, bytes: base64(new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())) };
}
const restOf = (fig, k) => { const p = new T.Vector3(); for (let o = fig.j[k]; o && o !== fig.g; o = o.parent) if (o.rest) p.add(o.rest); return p; };

export async function bakeShapes(fig) { const out = []; for (const own of [fig, ...(fig.wears || [])]) out.push(await shape(fig, own)); return out; }
async function shape(fig, own) {
  const look = own.surfaces?.look, U = own.surfaces?.ink?.uniforms; if (!look || !U) throw Error('bakeShapes: only models with a cel.js look can be baked. If this one has a look like that, its own copy of RetrOS is older than 0.22.0');
  const colors = own.surfaces.uniforms, line = U.uLine.value, all = Object.values(fig.j), number = new Map(all.map((o, i) => [o, i])), names = Object.keys(fig.j), used = [], P = [], N = [], H = [], K = [], J = [], W = [], I = [];
  const slot = i => { let k = used.indexOf(i); if (k < 0) k = used.push(i) - 1; return k; }, v = new T.Vector3(), seen = new Set();
  for (const m of Object.values(own.m).flat()) {
    if (seen.has(m) || m.material !== own.surfaces.material) continue; seen.add(m); const A = m.geometry.attributes, X = m.geometry.index, from = P.length / 3, skin = m.isSkinnedMesh; if (!A.out_) throw Error('bakeShapes: the model has no ink yet. Call inkAll() first'); let up = m.parent; while (up && !number.has(up)) up = up.parent; const on = number.get(up) ?? 0, home = restOf(fig, names[on]); m.updateMatrix();
    for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position, i); if (!skin) v.applyMatrix4(m.matrix).add(home); P.push(v.x, v.y, v.z); N.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)); const k = Math.round(A.kind.getX(i)); K.push(k); H.push(A.out_.getX(i) * line[k], A.out_.getY(i) * line[k], A.out_.getZ(i) * line[k]);
      for (let q = 0; q < 4; q++) { const w = skin ? Math.round(A.skinWeight.getComponent(i, q) * 255) : q ? 0 : 255; W.push(w); J.push(w ? slot(skin ? number.get(m.skeleton.bones[A.skinIndex.getComponent(i, q)]) : on) : 0); } }
    for (let i = 0; i < (X ? X.count : A.position.count); i++) I.push((X ? X.getX(i) : i) + from);
  }
  if (!P.length) throw Error('bakeShapes: there is nothing to draw'); const lo = [Infinity, Infinity, Infinity], hi = lo.map(q => -q); P.forEach((q, i) => { lo[i % 3] = Math.min(lo[i % 3], q); hi[i % 3] = Math.max(hi[i % 3], q); }); const span = Math.max(...hi.map((q, i) => q - lo[i])) || 1, top = H.reduce((a, q) => Math.max(a, Math.abs(q)), 1e-6), n = P.length / 3, soft = W.some(q => q && q < 255), glow = new Set(look.glow.map(k => own.stuff[k]));
  return { n, lo, span, top, wide: U.uW.value, ink: U.uInk.value.getHex(), pattern: look.pattern, extras: look.extras, tones: colors.uA.value.map((a, i) => [a.getHex(), (glow.has(i) ? a : colors.uB.value[i]).getHex()]), joints: used, home: used.map(i => restOf(fig, names[i]).toArray().map(round)),
    ...await pack({ p: Uint16Array.from(P, (q, i) => Math.round((q - lo[i % 3]) / span * 65535)), n: Int16Array.from(N, q => Math.round(q * 32767)), h: Int8Array.from(H, q => Math.round(q / top * 127)), k: Uint8Array.from(K), j: Uint8Array.from(soft ? J : J.filter((_, i) => i % 4 === 0)), ...(soft ? { w: Uint8Array.from(W) } : {}), i: n < 65536 ? Uint16Array.from(I) : Uint32Array.from(I) }, { p: 3, n: 3, h: 3, j: soft ? 4 : 1, w: 4 }) };
}

export async function bakeMoves(fig, clips) {
  const js = Object.values(fig.j), pose = o => [o.position.clone(), o.quaternion.clone().normalize(), o.scale.clone()], out = {};
  for (const [name, { seconds, step, start, warm = 0, loop = false, hits = [] }] of Object.entries(clips)) {
    if (!(seconds > 0) || typeof step !== 'function') throw Error(`bakeMoves: the clip ${name} needs seconds and step(dt, t)`); fig.reset?.(); start?.(); let t = 0; for (; t < warm - 1e-6; t += STEP) step(STEP, t - warm);
    let poses = [js.map(pose)], round_ = loop === true; const n = Math.max(1, Math.round(seconds / STEP)); for (let i = 0; i < n; i++) { step(STEP, i * STEP); poses.push(js.map(pose)); } if (loop === 'find') { const at = findLoop(poses, 60); if (at) { poses.length = at + 1; round_ = true; } }
    // a loop's last pose is brought to its first, a little in every frame
    const L = poses.length - 1; if (round_) js.forEach((_, k) => { for (const w of [0, 2]) { const gap = poses[0][k][w].clone().sub(poses[L][k][w]); poses.forEach((p, i) => p[k][w].addScaledVector(gap, i / L)); } const gap = poses[0][k][1].clone().multiply(poses[L][k][1].clone().invert()); if (gap.w < 0) gap.set(-gap.x, -gap.y, -gap.z, -gap.w); poses.forEach((p, i) => p[k][1].premultiply(new T.Quaternion().slerp(gap, i / L)).normalize()); });
    const every = round_ && L > 300 && L % 2 === 0 ? 2 : 1; poses = poses.filter((_, i) => i % every === 0); const Q = [], V = [];
    const tracks = js.map((_, k) => { const t = {}, still = w => poses.every(p => p[k][w].distanceTo(poses[0][k][w]) < 1e-5); if (poses.some(p => Math.abs(p[k][1].dot(poses[0][k][1])) < 1 - 1e-8)) { t.q = Q.length; let last = null; for (const p of poses) { const q = p[k][1]; if (last?.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); last = q; Q.push(...q.toArray().map(c => Math.round(c * 32767))); } } else t.Q = poses[0][k][1].toArray().map(round);
      for (const [w, l] of [[0, 'p'], [2, 's']]) if (still(w)) t[l.toUpperCase()] = poses[0][k][w].toArray().map(round); else { t[l] = V.length; for (const p of poses) V.push(...p[k][w].toArray()); } return t; });
    out[name] = { frames: poses.length, fps: 60 / every, loop: round_, hits, tracks, ...await pack({ q: Int16Array.from(Q), v: Float32Array.from(V) }, { q: 4, v: 3 }) };
  }
  fig.reset?.(); return { up: js.map(o => { let q = o.parent; while (q && q !== fig.g && !js.includes(q)) q = q.parent; return js.indexOf(q); }), rest: js.map(o => (o.rest || o.position).toArray()), clips: out };
}
