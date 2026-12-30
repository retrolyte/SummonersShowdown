// Puts RetrOS's motion tools (../motion.js) on a figure.js character: limbs that reach a point, a head that looks,
// poses that blend instead of popping, and a ragdoll that drives the joints when someone is knocked down.
// Works in the figure's own space, so it doesn't matter where the figure stands or which way it faces.
import * as T from 'three';
import { reach, reach3, createRagdoll, ease } from '../motion.js';

const v3 = a => new T.Vector3(...a), arr = v => [v.x, v.y, v.z];
const M = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
// the turn that points x along dir, with z as near to pole as it can be
function aim(dir, pole, out = new T.Quaternion()) {
  X.copy(dir).normalize(); Z.copy(pole).addScaledVector(X, -pole.dot(X));
  if (Z.lengthSq() < 1e-10) Z.set(0, 0, 1).addScaledVector(X, -X.z); if (Z.lengthSq() < 1e-10) Z.set(0, 1, 0).addScaledVector(X, -X.y);
  Z.normalize(); Y.crossVectors(Z, X); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
// where a joint is and how it is turned, in the figure's own space (the figure's group, before it is moved or turned)
export function pose(fig, joint, out = { p: new T.Vector3(), q: new T.Quaternion() }) {
  const chain = []; for (let k = joint; k; k = fig.up[k]) chain.push(fig.j[k]);
  out.p.set(0, 0, 0); out.q.identity(); for (let i = chain.length - 1; i >= 0; i--) { const o = chain[i]; out.p.add(o.position.clone().applyQuaternion(out.q)); out.q.multiply(o.quaternion); }
  return out;
}
const parentQ = (fig, joint) => fig.up[joint] ? pose(fig, fig.up[joint]).q : new T.Quaternion();
// from world space into the figure's own space, and back
export const toFigure = (fig, p) => { fig.g.updateWorldMatrix(true, false); return fig.g.worldToLocal(v3(p.isVector3 ? arr(p) : p)); };
export const toWorld = (fig, p) => { fig.g.updateWorldMatrix(true, false); return fig.g.localToWorld(v3(p.isVector3 ? arr(p) : p)); };

// ---- limbs ----
// An arm or leg of three joints in a row, like ['armL', 'foreL', 'handL'] or ['legL', 'shinL', 'footL'].
//   pole: which way the elbow or knee points, in the figure's own space at rest. Knees [0, 0, 1] (forward), elbows [0, -.3, -1] (back and down)
//   const leg = createLimb(fig, 'legL', 'shinL', 'footL', { pole: [0, 0, 1] });
//   leg.reach(goal)                       goal in world space. Gives { mid, end, stretch } in the figure's space
//   leg.reach(goal, { figure: true })     goal already in the figure's space
//   leg.reach(goal, { pole, end })        pole: a different bend, in the figure's space. end: how the hand or foot should be turned
//                                          in the figure's space, such as a quaternion with only the figure's facing, so a foot stays flat
// The pole turns with whatever the limb hangs from, so knees follow the hips and elbows follow the chest.
// The three can also come as one list: createLimb(fig, ['legL', 'shinL', 'footL'], { pole }). Four in a list make a three-bone leg, below.
export function createLimb(fig, upper, lower, end, o = {}) {
  if (Array.isArray(upper)) { if (upper.length === 4) return createLeg3(fig, upper, lower || {}); o = lower || {}; [upper, lower, end] = upper; }
  const { pole = [0, 0, 1] } = o;
  if (fig.up[lower] !== upper || fig.up[end] !== lower) throw Error(`createLimb: ${end} must hang from ${lower}, and ${lower} from ${upper}`);
  const W = fig.where, A = v3(W[upper]), B = v3(W[lower]), C = v3(W[end]), l1 = A.distanceTo(B), l2 = B.distanceTo(C), P0 = v3(pole);
  const restA = aim(B.clone().sub(A), P0).invert(), restB = aim(C.clone().sub(B), P0).invert();
  const FA = new T.Quaternion(), FB = new T.Quaternion(), Q = new T.Quaternion(), P = new T.Vector3(), G = new T.Vector3();
  const limb = {
    l1, l2, length: l1 + l2, joints: [upper, lower, end],
    // where the shoulder or hip is right now, in the figure's space
    root: () => pose(fig, upper).p,
    reach(goal, { figure = false, pole: p = null, end: q = null } = {}) {
      const pq = parentQ(fig, upper), root = pose(fig, upper).p; G.copy(figure ? v3(goal.isVector3 ? arr(goal) : goal) : toFigure(fig, goal));
      if (p) P.set(...(p.isVector3 ? arr(p) : p)); else P.copy(P0).applyQuaternion(pq);
      const r = reach(arr(root), arr(G), l1, l2, arr(P)), mid = v3(r.mid), tip = v3(r.end);
      aim(mid.clone().sub(root), P, FA).multiply(restA); fig.j[upper].quaternion.copy(Q.copy(pq).invert().multiply(FA));
      aim(tip.clone().sub(mid), P, FB).multiply(restB); fig.j[lower].quaternion.copy(Q.copy(FA).invert().multiply(FB));
      if (q) fig.j[end].quaternion.copy(Q.copy(FB).invert().multiply(q));
      return r;
    },
  };
  return limb;
}

// A leg of four joints in a row: hip, knee, hock (ankle) and foot, like ['thighL', 'shinL', 'hockL', 'footL'].
// For hind legs, birds, digitigrade creatures and reverse-knee mechs. Pass the four as one list:
//   const leg = createLimb(fig, ['thighL', 'shinL', 'hockL', 'footL'], { pole: [0, 0, 1] });
//   pole: which way the knee points. [0, 0, 1] (forward) for a dog's or cat's hind leg, [0, 0, -1] (back) for a reverse-knee mech
//   parallel, down, fold: as reach3() in ../motion.js. fold is a mech's hard stop, in degrees. Each reach can change them
//   leg.least()       how close the foot can come to the hip before the hard stop. Lower a body only that far
//   leg.reach(goal, { figure, pole, end, roll })   as for two bones. roll: degrees the foot tips toe-down (minus: toe-up),
//                                                    turned on top of end, or on the foot as it rests if there is no end
// Gives { mid, low, end, stretch } in the figure's space
function createLeg3(fig, joints, { pole = [0, 0, 1], parallel = 1, down = [0, -1, 0], fold = 0 } = {}) {
  const [hip, knee, hock, foot] = joints;
  if (fig.up[knee] !== hip || fig.up[hock] !== knee || fig.up[foot] !== hock) throw Error(`createLimb: ${foot} must hang from ${hock}, ${hock} from ${knee}, and ${knee} from ${hip}`);
  const W = fig.where, A = v3(W[hip]), B = v3(W[knee]), C = v3(W[hock]), D = v3(W[foot]), l1 = A.distanceTo(B), l2 = B.distanceTo(C), l3 = C.distanceTo(D), P0 = v3(pole);
  const rest = [aim(B.clone().sub(A), P0).invert(), aim(C.clone().sub(B), P0).invert(), aim(D.clone().sub(C), P0).invert()];
  const F = [0, 1, 2].map(() => new T.Quaternion()), Q = new T.Quaternion(), R = new T.Quaternion(), P = new T.Vector3(), G = new T.Vector3(), SIDE = new T.Vector3(1, 0, 0), opts = { parallel, down, fold };
  const A3 = l1 + l3;
  return {
    l1, l2, l3, length: l1 + l2 + l3, joints: [...joints],
    // the closest the foot can come to the hip, folded to the hard stop. A body lowered further than this has to stop
    least: (f = fold) => Math.sqrt(Math.max(0, A3 * A3 + l2 * l2 - 2 * A3 * l2 * Math.cos(f * Math.PI / 180))),
    root: () => pose(fig, hip).p,
    reach(goal, { figure = false, pole: p = null, end: q = null, roll = 0, parallel: pa = parallel, down: dn = down, fold: fo = fold } = {}) {
      opts.parallel = pa; opts.down = dn.isVector3 ? arr(dn) : dn; opts.fold = fo; const pq = parentQ(fig, hip), root = pose(fig, hip).p; G.copy(figure ? v3(goal.isVector3 ? arr(goal) : goal) : toFigure(fig, goal));
      if (p) P.set(...(p.isVector3 ? arr(p) : p)); else P.copy(P0).applyQuaternion(pq);
      const r = reach3(arr(root), arr(G), l1, l2, l3, arr(P), opts), pts = [root, v3(r.mid), v3(r.low), v3(r.end)];
      let up = pq; [hip, knee, hock].forEach((k, i) => { aim(pts[i + 1].clone().sub(pts[i]), P, F[i]).multiply(rest[i]); fig.j[k].quaternion.copy(Q.copy(up).invert().multiply(F[i])); up = F[i]; });
      if (q || roll) { R.copy(q || Q.identity()); if (roll) R.multiply(Q.setFromAxisAngle(SIDE, roll * Math.PI / 180)); fig.j[foot].quaternion.copy(Q.copy(F[2]).invert().multiply(R)); }
      return r;
    },
  };
}

// ---- looking ----
// Turns a joint (a head, a turret, an eye) toward a point in world space. forward: which way it faces at rest.
// amount 0 to 1, and limit in degrees, so a head can't spin round.
export function lookAt(fig, joint, target, { amount = 1, forward = [0, 0, 1], limit = 70 } = {}) {
  const me = pose(fig, joint), pq = parentQ(fig, joint), dir = toFigure(fig, target).sub(me.p); if (dir.lengthSq() < 1e-10) return;
  const want = new T.Quaternion().setFromUnitVectors(v3(forward).normalize(), dir.normalize()), now = pq.clone();
  const angle = now.angleTo(want), k = Math.min(amount, angle > 1e-6 ? limit * Math.PI / 180 / angle : 1);
  fig.j[joint].quaternion.copy(pq.clone().invert().multiply(now.slerp(want, Math.min(1, k))));
}

// ---- blending ----
// Fade from wherever every joint is now to whatever you pose next, so switching never pops.
//   const fade = createPoseFade(fig);  fade.start(.3) when switching;  after posing each step: fade.apply(dt)
export function createPoseFade(fig) {
  const names = Object.keys(fig.j), q = names.map(() => new T.Quaternion()), p = names.map(() => new T.Vector3()); let t = 1, d = .3;
  return {
    get active() { return t < 1; },
    start(seconds = .3) { names.forEach((k, i) => { q[i].copy(fig.j[k].quaternion); p[i].copy(fig.j[k].position); }); t = 0; d = Math.max(1e-3, seconds); },
    apply(dt) { if (t >= 1) return; t = Math.min(1, t + dt / d); const k = ease.smooth(t); names.forEach((n, i) => { const o = fig.j[n]; o.quaternion.slerpQuaternions(q[i], o.quaternion.clone(), k); o.position.lerpVectors(p[i], o.position.clone(), k); }); },
  };
}

// ---- ragdolls ----
// Hands the figure's current pose to a ragdoll. Every joint becomes a point; joints at the ends get a point past them.
// Joints with the same parent are held together (hips, shoulders), and every bend can fold but not go past straight.
// Every joint stays locked for `hold` seconds first, so the body topples before the knees give.
//   const doll = ragdollOf(fig, { floor: 0 });  doll.kick('head', [vx, vy, vz]);  each step: doll.update(dt)  (moves the joints too)
//   doll.rag.settled once it lies still. To get up: fade = createPoseFade(fig); fade.start(.6); then pose the figure standing
export function ragdollOf(fig, { radius = .06, floor = 0, gravity = -9.8, tip = .5, hold = .2 } = {}) {
  fig.g.updateMatrixWorld(true);
  const names = Object.keys(fig.j), kids = Object.fromEntries(names.map(k => [k, names.filter(c => fig.up[c] === k)])), W = fig.where, ix = {}, pts = [], sticks = [];
  const world = k => arr(fig.j[k].getWorldPosition(new T.Vector3()));
  names.forEach(k => { ix[k] = pts.length; pts.push(world(k)); });
  const tips = {}; names.forEach(k => { if (kids[k].length) return; const up = fig.up[k], a = v3(world(k)), d = up ? a.clone().sub(v3(world(up))) : new T.Vector3(0, .1, 0); tips[k] = pts.length; a.addScaledVector(d, tip); a.y = Math.max(a.y, floor + radius); pts.push(arr(a)); });
  const restDist = (a, b) => v3(W[a]).distanceTo(v3(W[b]));
  for (const k of names) {
    const up = fig.up[k]; if (up) sticks.push([ix[up], ix[k]]);
    if (tips[k] !== undefined) sticks.push([ix[k], tips[k]]);
    const g = up && fig.up[up]; if (g) { const now = Math.hypot(...pts[ix[g]].map((v, i) => v - pts[ix[k]][i])) || 1; sticks.push([ix[g], ix[k], restDist(g, k) * .45 / now, restDist(g, k) / now, .8]); }
    const sib = kids[k]; for (let i = 0; i < sib.length; i++) for (let j = i + 1; j < sib.length; j++) sticks.push([ix[sib[i]], ix[sib[j]]]);
  }
  const rag = createRagdoll({ points: pts, sticks, radius, floor, gravity, hold });
  // how each joint is aimed at rest: along its first child, with its pole across its children (or its parent's)
  const restPole = {}, restAim = {}, childOf = k => kids[k][0] ? ix[kids[k][0]] : tips[k], restChild = k => kids[k][0] ? v3(W[kids[k][0]]) : v3(W[k]).add(v3(W[k]).sub(v3(fig.up[k] ? W[fig.up[k]] : [W[k][0], W[k][1] - .1, W[k][2]])).multiplyScalar(tip));
  for (const k of names) { restPole[k] = kids[k].length > 1 ? v3(W[kids[k][1]]).sub(v3(W[kids[k][0]])) : fig.up[k] ? restPole[fig.up[k]].clone() : new T.Vector3(1, 0, 0); restAim[k] = aim(restChild(k).sub(v3(W[k])), restPole[k]).invert(); }
  const Gq = new T.Quaternion(), Wq = {}, root = names[0];
  const doll = {
    rag, points: rag.points,
    kick(joint, v) { rag.kick(typeof joint === 'number' ? joint : ix[joint], v); return doll; },
    update(dt) { rag.update(dt); doll.apply(); return doll; },
    // pose the joints from the points
    apply() {
      fig.g.updateWorldMatrix(true, false); fig.g.getWorldQuaternion(Gq); const P = rag.points;
      for (const k of names) {
        const up = fig.up[k], parentW = up ? Wq[up] : Gq, me = v3(P[ix[k]]), dir = v3(P[childOf(k)]).sub(me);
        const pole = kids[k].length > 1 ? v3(P[ix[kids[k][1]]]).sub(v3(P[ix[kids[k][0]]])) : restPole[k].clone().applyQuaternion(parentW);
        Wq[k] = aim(dir, pole).multiply(restAim[k]); fig.j[k].quaternion.copy(parentW.clone().invert().multiply(Wq[k]));
      }
      fig.j[root].position.copy(fig.g.worldToLocal(v3(P[ix[root]])));
      if (fig.up[root]) throw Error('ragdollOf: the first joint in the rig must be the root');
    },
  };
  return doll;
}
