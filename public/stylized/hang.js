// Things that hang and swing, and starting cloth off well.
import { Quaternion, Vector3 } from 'three';
import { V, clamp } from 'retros/three/kit.js';
const { min } = Math;

// A chain of joints that hangs, swings and rests on a body: braids, tails, chains. names: joints from the top, each hung from root in the rig. last: where the end is.
// balls: [{ joint, at, r }], what it can't enter. stiff: how much it keeps its drawn shape. Call put() in settle(), update(dt) every frame, reset() after a cut
const G0 = new Vector3(0, -1, 0), Qa = new Quaternion(), Qb = new Quaternion(), Qc = new Quaternion();
export function swing(fig, { root, names, last, balls = [], stiff = .05, damp = 1.6, gravity = 26 }) {
  const z = fig.size, P0 = names.map(k => V(...fig.where[k])).concat(V(...last).multiplyScalar(z)), at0 = V(...fig.where[root]), rest = P0.map(p => p.clone().sub(at0)), len = P0.slice(1).map((p, i) => p.distanceTo(P0[i])), dir = P0.slice(1).map((p, i) => p.clone().sub(P0[i]).normalize()), B = balls.map(b => ({ j: fig.j[b.joint], c: V(...b.at).multiplyScalar(z).sub(V(...fig.where[b.joint])), r: b.r * z })); let P = null, O = null;
  const home = i => rest[i].clone().applyMatrix4(fig.j[root].matrixWorld), me = { gravity: 1, down: [0, -1, 0],
    put() { if (!P) return; fig.j[root].getWorldQuaternion(Qa); const up = Qa.clone().invert(); names.forEach((k, i) => { const j = fig.j[k]; j.position.copy(fig.j[root].worldToLocal(P[i].clone())); const d = P[i + 1].clone().sub(P[i]).normalize().applyQuaternion(up); j.quaternion.copy(Qb.setFromUnitVectors(dir[i], d)); }); },
    update(dt) { fig.g.updateMatrixWorld(true); if (!P) { P = P0.map((_, i) => home(i)); O = P.map(p => p.clone()); } const n = clamp(Math.ceil(dt / .009), 1, 6), h = dt / n, C = B.map(b => b.c.clone().applyMatrix4(b.j.matrixWorld)); G0.set(...me.down).normalize();
      for (let s = 0; s < n; s++) { P.forEach((p, i) => { if (i < 1) return p.copy(home(0)); const v = p.clone().sub(O[i]).multiplyScalar(Math.exp(-damp * h)); O[i].copy(p); p.add(v).addScaledVector(G0, gravity * z * me.gravity * h * h); p.lerp(home(i), 1 - Math.exp(-stiff * 60 * h)); });
        for (let q = 0; q < 5; q++) { for (let i = 1; i < P.length; i++) { const d = P[i].clone().sub(P[i - 1]), l = d.length() || 1; if (i === 1) P[1].addScaledVector(d, len[0] / l - 1); else { const k = (len[i - 1] / l - 1) * .5; P[i].addScaledVector(d, k); P[i - 1].addScaledVector(d, -k); } } P[0].copy(home(0)); P.forEach((p, i) => { if (i > 0) B.forEach((b, m) => { const o = p.clone().sub(C[m]), l = o.length(); if (l < b.r) p.addScaledVector(o, (b.r / (l || 1) - 1)); }); }); } } me.put(); return me; },
    reset() { P = null; return me; } }; return me; }

// Hangs a joint straight down but keeps it facing the way its parent faces. sway: [x, z], how far it leans. Call it in settle(), after super.settle() and updateMatrixWorld(true).
// Use this, not the `hang` option of Figure: that one always faces the same way in the world, so anything flat stays behind when the figure turns
export const plumb = (fig, k, sway = null) => { const j = fig.j[k]; j.parent.getWorldQuaternion(Qa); const f = V(0, 0, 1).applyQuaternion(Qa); Qb.setFromAxisAngle(V(0, 1, 0), Math.atan2(f.x, f.z)); if (sway) Qb.premultiply(Qc.setFromUnitVectors(V(0, -1, 0), V(sway[0], -1, sway[1]).normalize())); j.quaternion.copy(Qa.invert().multiply(Qb)); };

// Settles cloth in a pose, for calm(). Cloth that starts inside a raised leg stays there, so the figure stands for a moment and moves into its pose again, unseen.
// clear: puts everything back to neutral (super.reset(), soft.reset(), every cloth.reset()). 90 small steps: for a cut or a teleport, never every frame
export const calmed = (fig, clear) => { const pose = Object.values(fig.j).map(o => [o, o.quaternion.clone(), o.position.clone()]); clear();
  for (let i = 1; i <= 90; i++) { const t = min(1, i / 45); for (const [o, q, p] of pose) { o.quaternion.identity().slerp(q, t); o.position.copy(o.rest).lerp(p, t); } fig.settle(); fig.live(1 / 60); } return fig; };
