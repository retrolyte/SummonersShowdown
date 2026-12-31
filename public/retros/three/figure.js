// A character made of parts: joints, pieces hung on them, and the soft body underneath. Every boss in the set works this way.
// demo/model/starter.js is a small one to copy. docs/MODELING.md explains the whole job.
import * as T from 'three';
import { V, mix, clamp, forge, shadeAll, reseed, smin, rodAt, eggAt, skinOf } from './kit.js';
import { STUFF, EXTRA, createSurfaces } from './surfaces.js';
import { bakery } from './bakery.js';

const { sin, cos, PI, max, floor } = Math, TAU = PI * 2, D = PI / 180;

// ---- the body under the armour ----
// soft shapes for a body: a rod from a to b, thick r at a and r2 at b, or an egg round c. k is how softly it melts into its neighbours
export const rod = (a, b, r, r2 = r, k = .07) => ({ a, b, r, r2, k }), egg = (c, r, k = .08) => ({ c, e: r, k });
const far = p => [-p[0], p[1], p[2]];
export const flip = q => Array.isArray(q) ? (typeof q[0] === 'number' ? far(q) : q.map(flip)) : q.c ? { ...q, c: far(q.c) } : { ...q, a: far(q.a), b: far(q.b) }, two = q => [q, flip(q)];

// flesh: { joint: [rods and eggs] }. Gives back ways to use that body
export function createBody(flesh) {
  const bones = Object.keys(flesh), one = (q, x, y, z) => q.c ? eggAt(x, y, z, q.c, q.e) : rodAt(x, y, z, q.a, q.b, q.r, q.r2);
  // how far a point is outside those parts of the body. Minus is inside
  const at = (names, x, y, z) => { let d = 9; for (const n of names) for (const q of flesh[n]) d = smin(d, one(q, x, y, z), q.k); return d; };
  // a way of finding a spot on it, for shell() and straps: map(degrees round, height). 0 is the front, 90 is toward +x.
  // axis(y) is the middle, [x, z], at that height: () => [0, 0] for the trunk, along(a, b) for a limb
  const map = (names, y0, y1, axis = () => [0, 0], NA = 72, NY = 60) => { const R = new Float32Array(NA * NY); for (let j = 0; j < NY; j++) { const y = mix(y0, y1, j / (NY - 1)), [cx, cz] = axis(y); for (let i = 0; i < NA; i++) { const a = i / NA * TAU, dx = sin(a), dz = cos(a); let t = 0; for (let k = 0; k < 90; k++) { const d = at(names, cx + dx * t, y, cz + dz * t); if (d > -.0008) break; t += clamp(-d * .9, .001, .03); } /* short steps: inside a long egg, d can be more than the way out */ R[j * NA + i] = max(t, .02); } }
    return (deg, y) => { const u = ((deg / 360 % 1 + 1) % 1) * NA, v = clamp((y - y0) / (y1 - y0)) * (NY - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j, i1 = (i + 1) % NA, r = mix(mix(R[j * NA + i % NA], R[j * NA + i1], a), mix(R[(j + 1) * NA + i % NA], R[(j + 1) * NA + i1], a), b), [cx, cz] = axis(y); return [cx + sin(deg * D) * r, y, cz + cos(deg * D) * r]; }; };
  // fastens a piece to the joints, so it bends smoothly with them
  const bind = (piece, names = bones) => { const a = piece.g.attributes.position, n = a.count, SI = new Float32Array(n * 4), SW = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), w = names.map(k => [k, Math.exp(-max(0, at([k], x, y, z)) / .04)]).sort((q, e) => e[1] - q[1]).slice(0, 4), s = w.reduce((q, e) => q + e[1], 0) || 1; w.forEach(([k, v], j) => { SI[i * 4 + j] = bones.indexOf(k); SW[i * 4 + j] = v / s; }); } piece.g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); piece.g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); return piece; };
  // the skin of those parts, already fastened. h is how fine, bump(x, y, z) adds folds or muscle
  const skin = (names, lo, hi, h, c, bump, o) => bind(skinOf((x, y, z) => { const d = at(names, x, y, z); return bump && Math.abs(d) < .05 ? d + bump(x, y, z) : d; }, lo, hi, h, c, o), names); // o: { fit, quiet }, as for skinOf
  return { bones, at, map, bind, skin };
}
export const along = (a, b) => y => { const t = (y - a[1]) / (b[1] - a[1]); return [mix(a[0], b[0], t), mix(a[2], b[2], t)]; };

// ---- the figure ----
// rig      { joint: [parent or null, [x, y, z]] }, parents first. Where each joint turns, on the standing figure
// pieces   { name: [joint, [pull-apart direction], () => pieces] }. Drawn where they sit on the standing figure
// body     from createBody, and soft { name: () => a piece it bound }. Leave both out for a figure with nothing soft
// follow   { joint: [other joint, how much] }. Plates across a joint that should turn part-way with it
// hang     [joints] that always point straight down, such as chains, however the joints above them or the whole figure turn
// glow     () => [[joint, [[x, y, z, strength], ...]], ...]. Asked for after the pieces are built
// size     scales the finished figure. Draw everything about 8 tall and make a giant with this
// surfaces what it is made of: createSurfaces() from surfaces.js unless given another. Pass a function ({ size }) => surfaces
//          rather than a finished one when it makes textures, so it runs after the seed is set
const Q0 = new T.Quaternion(), QW = new T.Quaternion(), QG = new T.Quaternion();
export class Figure {
  constructor({ rig, pieces, body = null, soft = {}, follow = {}, hang = [], glow = null, size = 1, seed = 1, stuff = STUFF, extra = EXTRA, surfaces = null, shadows = true }) {
    reseed(seed); const given = surfaces, make = typeof given === 'function' ? () => given({ size }) : given ? null : () => createSurfaces({ size }); surfaces = make ? make() : surfaces; // the seed first: the textures use it too
    this.makeLook = make && (() => { reseed(seed); return make(); }); // copy({ look: true }) makes another look the same way, from the same seed
    this.g = new T.Group(); this.size = size; this.j = {}; this.m = {}; this.pull = 0; this.surfaces = surfaces; this.follow = follow; this.hang = hang; this.stuff = stuff; const where = this.where = {}, mat = surfaces.material;
    for (const k in rig) { const [up, p] = rig[k], o = new T.Group(), q = up ? where[up] : [0, 0, 0]; if (!q) throw Error(`Joint ${k} hangs from ${up}, which has to come before it in the rig`); where[k] = p.map(v => v * size); o.position.set(...where[k].map((v, i) => v - q[i])); o.name = k; o.rest = o.position.clone(); o.rotation.order = 'YXZ'; (up ? this.j[up] : this.g).add(o); this.j[k] = o; }
    this.up = Object.fromEntries(Object.entries(rig).map(([k, [up]]) => [k, up]));
    const ready = bakery.sets[seed]; // shapes finished ahead of time
    const made = Object.entries(pieces).map(([name, [joint, pull, shape]]) => { if (!where[joint]) throw Error(`Piece ${name} is on ${joint}, which is not a joint`); return { name, joint, pull, g: ready ? ready.geo(name) : forge([shape()].flat(9).filter(Boolean), stuff, extra) }; }), skins = Object.entries(soft).map(([name, shape]) => ({ name, piece: ready ? null : shape() })).map(({ name, piece }) => ({ name, g: ready ? ready.geo(name) : forge(piece, stuff, { skinIndex: 4, skinWeight: 4, ...extra }) }));
    if (!ready) shadeAll([...made, ...skins].map(o => o.g)); // before anything is scaled or moved
    // a look with pictures needs each point's place in the model, before it moves onto its joint (docs/LIMITS.md, problem 17)
    if (surfaces.home && !ready) for (const { g } of [...made, ...skins]) { const P = g.attributes.position, H = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) H.set([P.getX(i), P.getY(i), P.getZ(i), 1], i * 4); g.setAttribute('home', new T.BufferAttribute(H, 4)); }
    for (const { name, joint, pull, g } of made) { if (!ready) { g.scale(size, size, size); g.translate(...where[joint].map(v => -v)); } this.mesh(new T.Mesh(g, mat), this.j[joint], pull, name); }
    if (skins.length) { this.g.updateMatrixWorld(true); const bones = new T.Skeleton(body.bones.map(k => this.j[k])); for (const { name, g } of skins) { if (!ready) g.scale(size, size, size); const s = new T.SkinnedMesh(g, mat); this.mesh(s, this.g, [0, 0, 0], name); s.bind(bones, new T.Matrix4()); } }
    this.tris = 0; this.g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = shadows; this.tris += o.geometry.index.count / 3; } });
    for (const [joint, points, pull = [0, 0, 0]] of glow ? glow() : []) this.mesh(surfaces.glow(points.map(([x, y, z, k]) => [x * size - where[joint][0], y * size - where[joint][1], z * size - where[joint][2], k])), this.j[joint], pull, 'glow');
    this.reset();
  }
  mesh(m, parent, pull, name) { m.name = name; m.pull = V(...pull); m.frustumCulled = false; parent.add(m); (this.m[name] ||= []).push(m); return m; }
  // how hard everything that burns is burning: 0 out, 1 as drawn, 2 furious
  get heat() { return this.surfaces.heat; }
  set heat(v) { this.surfaces.heat = v; }
  // sets a joint this many degrees from neutral. Each call sets it, it does not add up
  turn(joint, x = 0, y = 0, z = 0) { const o = this.j[joint]; if (!o) throw Error(`No joint called ${joint}. Joints: ${Object.keys(this.j).join(', ')}`); o.rotation.set(x * D, y * D, z * D); return this; }
  // back to neutral
  reset() { for (const k in this.j) { this.j[k].position.copy(this.j[k].rest); this.j[k].rotation.set(0, 0, 0); } this.settle(); return this; }
  // 0 together, 1 pulled apart
  get apart() { return this.pull; }
  set apart(x) { this.pull = x; for (const k in this.m) for (const m of this.m[k]) if (!m.isSkinnedMesh) m.position.copy(m.pull).multiplyScalar(x); }
  // every frame, after posing: plates share the turn of what they sit on, and chains hang down
  settle() { for (const k in this.follow) { const [other, t] = this.follow[k]; this.j[k].quaternion.copy(Q0.identity().slerp(this.j[other].quaternion, t)); } if (this.hang.length) { this.g.getWorldQuaternion(QG); for (const k of this.hang) { QW.identity(); for (let u = this.up[k]; u; u = this.up[u]) QW.premultiply(this.j[u].quaternion); this.j[k].quaternion.copy(QW.premultiply(QG).invert()); } } }
  // Another of the same model, in a moment and for almost no memory: it shares every shape and the look, and has its own joints, so
  // it poses, moves and settles on its own. It starts in the pose the first one is in. For a pack, a crowd, a row of enemies. Building the first one is the slow part.
  //   const wolf2 = wolf.copy();  scene.add(wolf2.g)
  // Shared means shared: heat and soft spots (createSoft) act on every copy, and so does cloth, which bends its pieces' shapes.
  //   own: ['skirt']   these pieces get shapes of their own, for createCloth() on the copy
  //   look: true       a look of its own, so its heat and soft spots are its own. Costs a little more
  // A model that keeps more than Figure does (a coat of fur, a cloth) can say how to copy it in copied(from, copy)
  copy({ own = [], look = false } = {}) {
    const out = Object.create(Object.getPrototypeOf(this)), surfaces = look && this.makeLook ? this.makeLook() : this.surfaces, swap = new Map(), inked = [];
    if (surfaces !== this.surfaces) for (const k of ['material', 'ink']) if (this.surfaces[k]) swap.set(this.surfaces[k], surfaces[k]);
    Object.assign(out, this, { surfaces, j: {}, m: {}, pull: 0 }); const meshes = new Map(), bonesOf = new Map(), owned = new Set(own.flatMap(n => this.m[n] || []));
    const twin = (o, parent) => {
      if (surfaces !== this.surfaces && o.name === 'ink' && o.material === this.surfaces.ink) return; // drawn again below, with the new look's ink
      const c = o.isMesh || o.isPoints || o.isLine ? o.clone(false) : new T.Group().copy(o, false);
      for (const k of ['rest', 'pull']) if (o[k]?.clone) c[k] = o[k].clone(); for (const k of ['onBeforeRender', 'onAfterRender', 'customDepthMaterial', 'customDistanceMaterial']) if (o[k] !== T.Object3D.prototype[k] && o[k] !== undefined) c[k] = o[k];
      if (c.material && swap.has(c.material)) c.material = swap.get(c.material); if (owned.has(o)) c.geometry = o.geometry.clone();
      if (o.children.some(k => k.name === 'ink') && swap.size) inked.push(c);
      parent ? parent.add(c) : 0; meshes.set(o, c); for (const ch of o.children) twin(ch, c); return c;
    };
    out.g = twin(this.g, null);
    for (const k in this.j) out.j[k] = meshes.get(this.j[k]);
    for (const k in this.m) out.m[k] = this.m[k].map(m => meshes.get(m)).filter(Boolean);
    meshes.forEach((c, o) => { if (!o.isSkinnedMesh) return; const s = o.skeleton, key = s; if (!bonesOf.has(key)) bonesOf.set(key, new T.Skeleton(s.bones.map(b => meshes.get(b)), s.boneInverses.map(m => m.clone()))); c.bind(bonesOf.get(key), o.bindMatrix.clone()); });
    for (const c of inked) surfaces.outline(c);
    this.copied?.(this, out); out.apart = this.pull; out.settle(); return out; // it starts in the same pose: reset() for neutral
  }
  dispose() { this.g.traverse(o => o.geometry?.dispose()); this.surfaces.dispose(); }
}
