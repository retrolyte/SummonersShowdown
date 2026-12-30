// A tongue that licks, and that is a weapon. Small joints are laid along a curve that is worked out again each frame, from inside the mouth, out
// between the lips, to wherever the tip should be. It is pushed out of the face where the two meet, so it lies on lips and cheeks.
// On his lips it is a tongue. The further out it comes, the more it swells: a thick neck and a heavy club of a tip.
// The joints move, turn and scale, so all of it goes into a .glb.
//
//   const tongue = createTongue(fig, shape);      settle() calls tongue.lay(), live(dt) calls tongue.update(dt)
//   fig.turn('tongue', x, y, z)      x: tip down (plus) or up. y: toward his left (plus) or right. z: how far out, 90 is all the way, minus draws it in
//   attacks   tongue.stab([x, y, z])    a straight thrust at a place in the world, or straight ahead
//             tongue.lash(1)            a wide sweep in front of him, from his left to his right. -1 for the other way
//             tongue.slam([x, y, z])    up over his head and down on a place, or on the ground in front of him
//   tongue.brace()                   his body behind each attack: call it after your own pose, before settle()
//   tongue.hits([x, y, z], r)        is it hitting a ball there, r wide? It counts everything it swept through since the last frame. Only while an attack is at its most dangerous. tongue.deadly says when
//   tongue.onHit = (tip, attack) => {}    when a stab or slam lands, or a lash crosses the middle
//   tongue.out = true                held out, swollen and swaying, until false.  tongue.swipe(), tongue.lickEye(): licks
//   tongue.tip, tongue.busy          where the tip is now, in the world. Whether something is playing
import { V, clamp, grid, mix, smooth } from 'retros/three/kit.js';
import { solid } from 'retros/three/trim.js';
import { slope, hit } from 'retros/three/wrap.js';
import { Spring3, calmMotion } from 'retros/motion.js';
import { BufferAttribute, CatmullRomCurve3, Matrix4, Quaternion } from 'three';
const { sin, cos, abs, max, min, hypot, atan2, asin, sqrt, PI } = Math, D = PI / 180;

export const LINKS = 16, linkNames = Array.from({ length: LINKS }, (_, i) => 'lick' + i);
const REACH = 5.5, YAW0 = 73, PITCH0 = 6;
export function tongueShape(face, mouthY) {
  const Z = Array.from({ length: 21 }, (_, i) => hit(face, [i * .08, mouthY(i * .08), 4], [0, 0, -1]).z), lipZ = x => { const q = min(19.99, abs(x) / .08), i = q | 0; return mix(Z[i], Z[i + 1], q - i); }, M = [0, 6.88, .95];
  // yaw, pitch in degrees, reach: -1 drawn in, 0 on his lips, 1 all the way out
  const aim = (yaw, pitch, reach) => { const y = yaw * D, p = pitch * D, d = [sin(y) * cos(p), sin(p), cos(y) * cos(p)]; let r = .2; for (let i = 0; i < 70; i++) { const f = face(M[0] + d[0] * r, M[1] + d[1] * r, M[2] + d[2] * r); if (f > .035) break; r += max(.012, -f * .7 + .02); }
    const s = M.map((m, i) => m + d[i] * (r + max(0, reach) * REACH)), k = max(0, -reach); return V(mix(s[0], 0, k), mix(s[1], 6.76, k), mix(s[2], 1.12, k)); };
  // the line it lies along, from its root to T. drop: how far the lower lip has gone down. lag: a sideways push in the middle, from swinging
  const line = (T, drop = 0, lag = null, arc = .05, fat = 0) => { const far = smooth(.08, .9, face(T.x, T.y, T.z)), inside = smooth(-.12, -.3, face(T.x, T.y, T.z)), xe = clamp(T.x * .34, -.55, .55), E = V(xe, mouthY(xe) - drop * .55 + .01, lipZ(xe) - .02), P = [V(xe * .15, 6.8 - drop * .1, .45), V(xe * .7, mix(6.82, E.y, .7), lipZ(xe) - .42)];
    if (inside > .5) { P.push(T.clone()); return P; } P.push(E);
    const L = E.distanceTo(T), C = E.clone().lerp(T, .5); C.y -= .2 * (1 - far) - arc * L * far; if (lag) C.add(lag);
    for (let i = 1; i <= 7; i++) { const t = i / 7, a = (1 - t) ** 2, b = 2 * t * (1 - t), p = V(E.x * a + C.x * b + T.x * t * t, E.y * a + C.y * b + T.y * t * t, E.z * a + C.z * b + T.z * t * t); for (let q = 0; q < 3; q++) { const d = face(p.x, p.y, p.z) - fat * .2 * smooth(.1, .5, t), low = drop * smooth(.02, -.15, p.y - mouthY(p.x)); if (d > .035 + .05 * (t < .25 ? 0 : 1) - low) break; p.addScaledVector(slope(face, p, .03), min(.3, .04 - d)); } P.push(p); }
    return P; };
  // LINKS places spread evenly along it, each with its own directions: across, up out of its top, and along
  const links = P => { for (let q = 0; q < 2; q++) { const O = P.map(p => p.clone()); for (let i = 1; i < P.length - 1; i++) P[i].multiplyScalar(.5).addScaledVector(O[i - 1], .25).addScaledVector(O[i + 1], .25); }
    const cv = new CatmullRomCurve3(P, false, 'centripetal'); cv.arcLengthDivisions = 80; let Q = cv.getSpacedPoints(LINKS - 1); for (let q = 0; q < 3; q++) Q = Q.map((p, i) => i && i < LINKS - 1 ? p.clone().multiplyScalar(.5).addScaledVector(Q[i - 1], .25).addScaledVector(Q[i + 1], .25) : p); const len = cv.getLength(), up = V(0, 1, 0), out = []; const A = Q.map((_, i) => Q[min(LINKS - 1, i + 1)].clone().sub(Q[max(0, i - 1)]).normalize());
    // which way its top faces: out of the skin where it lies on some, upward in the open. Evened along it, so it never wrings
    let N = Q.map((p, i) => { const d = face(p.x, p.y, p.z), n = up.clone().multiplyScalar(.35); if (d > -.12) { const s = slope(face, p, .05); n.addScaledVector(s, (1 - smooth(.08, .5, d)) * (1 - A[i].dot(s) ** 2)); } return n; });
    for (let q = 0; q < 6; q++) N = N.map((n, i) => n.clone().multiplyScalar(2).add(N[max(0, i - 1)]).add(N[min(LINKS - 1, i + 1)]).multiplyScalar(.25));
    let last = up.clone(); Q.forEach((p, i) => { const t = A[i], n = N[i].clone().addScaledVector(t, -N[i].dot(t)); if (n.lengthSq() < .002) n.copy(last).addScaledVector(t, -last.dot(t)); n.normalize(); if (n.dot(last) < -.2) n.negate(); last = n; out.push({ p, m: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V().crossVectors(n, t), n, t)) }); });
    return { list: out, len }; };
  const rest = links(line(aim(YAW0, PITCH0, 0)));
  // the mesh, drawn as it rests on his lip: flat, wider toward a round tip, with a groove down the top
  const mesh = bones => { const cv = new CatmullRomCurve3(rest.list.map(l => l.p), false, 'centripetal'), nv = 72, seg = 24, wide = t => { const e = (1 - t) * rest.len / .22; return mix(.1, .225, smooth(.3, .8, t)) * (e < 1 ? sqrt(max(0, 1 - (1 - e) ** 2)) : 1); }, q = new Quaternion();
    const p = solid(grid(seg, nv, (u, v) => { const x = v * (LINKS - 1), i = min(LINKS - 2, x | 0), c = cv.getPoint(v), a = u * 2 * PI, w = max(.0004, wide(v)), s = sin(a); q.slerpQuaternions(rest.list[i].m, rest.list[i + 1].m, x - i); const ring = 1 + .035 * sin(v * 62) * smooth(.3, .5, v) * smooth(.95, .8, v), g = s > 0 ? 1 - .16 * Math.exp(-((cos(a) / .2) ** 2)) * smooth(1, .85, v) : 1; const o = V(cos(a) * w * ring, s * w * (s > 0 ? .7 : .62) * g * ring, 0).applyQuaternion(q); return [c.x + o.x, c.y + o.y, c.z + o.z]; }, 'tongue', { close: 1 }));
    const n = p.g.attributes.position.count, I = new Float32Array(n * 4), W = new Float32Array(n * 4), K = new Float32Array(n * 4); if (n !== (nv + 1) * (seg + 1)) throw Error('tongue: the grid is not laid out as expected');
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= seg; i++) { const o = (j * (seg + 1) + i) * 4, x = j / nv * (LINKS - 1), k = min(LINKS - 2, x | 0), a = i / seg * 2 * PI; I[o] = bones.indexOf(linkNames[k]); I[o + 1] = bones.indexOf(linkNames[k + 1]); W[o] = 1 - (x - k); W[o + 1] = x - k; K.set([cos(a), j / nv, sin(a), 1], o); }
    p.g.setAttribute('skinIndex', new BufferAttribute(I, 4)); p.g.setAttribute('skinWeight', new BufferAttribute(W, 4)); p.g.setAttribute('mark', new BufferAttribute(K, 4)); return p; };
  return { aim, line, links, rest, mesh, M };
}

const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, keysAt = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, b] = [K[i], K[i + 1]], k = (b[2] ?? ease)(clamp((t - a[0]) / (b[0] - a[0]))); return mix(a[1], b[1], k); }, dash = t => 1 - (1 - t) ** 3, rush = t => t * t;
export function createTongue(fig, shape) {
  const { aim, line, links, rest, M } = shape, size = fig.size, inv = rest.list.map(l => l.m.clone().invert()), spring = new Spring3(), slow = new Spring3(), still = calmMotion(), H = fig.where.head, none = { yaw: 0, pitch: 0, reach: 0, jaw: 0, own: 0 };
  let act = null, add = none, feel = 0, clock = 0, fresh = true, landed = false; const balls = Array.from({ length: LINKS }, () => ({ p: V(), was: V(), r: 0 }));
  const seen = balls.map(() => V()), gapTo = (a, b, q) => { const d = b.clone().sub(a), l = d.lengthSq(), t = l ? clamp(q.clone().sub(a).dot(d) / l) : 0; return a.clone().addScaledVector(d, t).distanceTo(q); };
  const local = p => fig.j.head.worldToLocal(p.clone()).add(V(...H)).divideScalar(size), world = p => p.clone().multiplyScalar(size).sub(V(...H)).applyMatrix4(fig.j.head.matrixWorld), vec = p => p.isVector3 ? p.clone() : V(...p);
  const want = () => { const o = fig.j.tongue.rotation, z = o.z / D, reach = clamp((z > 0 ? z / 90 : z / 30) + add.reach, -1, 1.3 * me.stretch), k = max(add.own, min(1, max(0, reach) * 4)); return { yaw: YAW0 * (1 - k) + o.y / D + add.yaw, pitch: PITCH0 * (1 - k) - o.x / D + add.pitch, reach }; };
  // a place in the world as he would hit it: no further than he can reach
  const within = place => { const v = local(place).sub(V(...M)), l = v.length(), most = .7 + REACH * 1.3 * me.stretch; return v.multiplyScalar(l > most ? most / l : 1).add(V(...M)); };
  const me = { stretch: 1, rate: 1, light: 1, /* set by the arena: how far past his usual reach, how fast attacks play, and how much it swells */ onHit: null, get busy() { return !!act; }, out: false, tip: V(), last: null, power: 0, get deadly() { return !!act?.live && act.t >= act.live[0] && act.t <= act.live[1]; },
    // puts every link in its place
    lay(push = null, bow = null) { const w = want(), power = me.power = smooth(.05, .42, w.reach) * me.light, jaw = max(fig.j.jaw.rotation.x, 0, (add.jaw + 24 * smooth(.02, .2, w.reach)) * D); fig.j.chin.rotation.set(min(jaw, 27 * D), 0, 0); const T = aim(w.yaw, w.pitch, w.reach), drop = sin(min(jaw, 27 * D)) * 1.1; if (act?.place && add.stick) T.lerp(within(act.place), add.stick); me.last = T.clone(); if (push) T.add(push);
      const { list, len } = links(line(T, drop, bow, act?.arc ?? .05, power)), short = len < rest.len * .75 ? .82 : 1;
      list.forEach(({ p, m }, i) => { const j = fig.j[linkNames[i]], u = i / (LINKS - 1), club = 1.45 + .85 * smooth(.15, .6, u) + 1.35 * smooth(.62, .86, u); j.position.set(p.x * size - H[0], p.y * size - H[1], p.z * size - H[2]); j.quaternion.copy(m).multiply(inv[i]); j.scale.setScalar(mix(1, club, power) * short); balls[i].p.copy(p); balls[i].r = (u < .3 ? .1 : .21) * j.scale.x * size; }); me.at = T; return me; },
    update(dt) {
      clock += dt; feel += ((me.out ? 1 : 0) - feel) * (1 - Math.exp(-6 * dt)); add = none; if (act) { act.t += dt * me.rate; add = act.at(min(act.t, act.long)); if (act.t >= act.long) { act = null; } }
      if (feel > .002 && !act) { const s = clock; add = { yaw: feel * (30 * sin(s * 1.5) + 6 * sin(s * 3.7)), pitch: feel * (4 + 13 * sin(s * 2.1 + 1)), reach: feel * (.36 + .06 * sin(s * 1.1)), jaw: 0, own: feel }; }
      me.lay(); fig.g.updateMatrixWorld(true); const T = world(me.last), tip = T.toArray(), [a, b, c, d] = act?.feel || [300, 20, 110, 11]; if (fresh) { spring.snap(tip); slow.snap(tip); fresh = false; }
      spring.to(tip, a, b, dt); slow.to(tip, c, d, dt); const calm = still ? .4 : 1, gap = (s, k, most) => { const v = local(V(...s.x)).sub(me.last), l = v.length(); return v.multiplyScalar(k * calm * (l > most ? most / l : 1)); }, free = smooth(.05, .8, want().reach * 4), loose = 1 - (add.stick || 0);
      me.lay(gap(spring, (.25 + .75 * free) * loose, 1.2), gap(slow, .9 * free, act?.bow ?? 1.1)); fig.g.updateMatrixWorld(true); me.tip.copy(world(me.at)); for (const [i, q] of balls.entries()) { q.was.copy(seen[i]); q.p.copy(world(q.p)); seen[i].copy(q.p); } if (act?.live && !landed && act.t >= act.land) { landed = true; me.onHit?.(me.tip.clone(), act.name); } },
    hits(place, r = 0) { if (!me.deadly) return false; const q = vec(place); return balls.some((b, i) => i > 4 && gapTo(b.was, b.p, q) < b.r + r); },
    reset() { act = null; add = none; feel = 0; clock = 0; me.out = false; fresh = true; landed = false; return me; },
    play(name, at, long, o = {}) { act = { name, t: 0, long, at, ...o }; landed = false; return me; },
    // his weight behind it. Adds to whatever pose he is in
    brace(k = 1) { const b = act?.body; if (!b) return me; const t = act.t; for (const [joint, axis, K] of b) { const v = keysAt(K, t) * k; if (axis === 'drop') fig.j[joint].position.y -= v * size; else fig.j[joint].rotation[axis] += v * D; } return me; },
    swipe() { const Y = [[0, 0], [.14, 8], [.62, -142], [.8, -146], [1.3, 4], [1.5, 0]], P = [[0, 0], [.2, 6], [.4, 24], [.62, 4], [.8, 0], [1.05, -13], [1.3, 0], [1.5, 0]], J = [[0, 0], [.2, 6], [1.2, 6], [1.5, 0]]; return me.play('swipe', t => ({ yaw: keysAt(Y, t), pitch: keysAt(P, t), reach: .012 * sin(PI * t / 1.5), jaw: keysAt(J, t), own: 0 }), 1.5); },
    lickEye() { const Y = [[0, 0], [.3, -14], [.45, -12], [.8, 14], [1.0, 12], [1.4, 0]], P = [[0, 0], [.3, 22], [.45, 26], [.62, 34], [.8, 27], [1.0, 16], [1.4, 0]], J = [[0, 0], [.25, 7], [1.0, 7], [1.4, 0]]; return me.play('lick', t => ({ yaw: keysAt(Y, t), pitch: keysAt(P, t), reach: .02 * sin(PI * t / 1.4), jaw: keysAt(J, t), own: 0 }), 1.4); },
    stab(place = null) { let yaw = 0, pitch = -4, far = .85; if (place) { place = vec(place); fig.g.updateMatrixWorld(true); const v = within(place).sub(V(...M)), l = v.length(); yaw = clamp(atan2(v.x, v.z) / D, -75, 75); pitch = clamp(asin(v.y / l) / D, -50, 50); far = clamp((l - .72) / REACH, .08, 1.3 * me.stretch); }
      const R = [[0, 0], [.2, -1], [.32, -1], [.42, far, dash], [.6, far], [.86, -1, rush], [1.02, -1], [1.3, 0], [1.4, 0]], J = [[0, 0], [.2, 18], [.32, 26], [.82, 26], [1.0, 3], [1.3, 3], [1.4, 0]], S = [[0, 0], [.18, 0], [.2, 1], [.94, 1], [1.0, 0], [1.4, 0]], K = [[0, 0], [.34, 0], [.42, 1], [.6, 1], [.7, 0], [1.4, 0]];
      return me.play('stab', t => { const own = keysAt(S, t); return { yaw: yaw * own, pitch: pitch * own, reach: keysAt(R, t), jaw: keysAt(J, t), own, stick: place ? keysAt(K, t) : 0 }; }, 1.4, { place, live: [.36, .6], land: .42, feel: [3000, 90, 500, 26], bow: .5,
        body: [['torso', 'x', [[0, 0], [.3, -11], [.42, 13, dash], [.6, 10], [.9, -4], [1.3, 0]]], ['head', 'x', [[0, 0], [.3, -9], [.42, -4, dash], [.6, -4], [.9, 0], [1.3, 0]]], ['hips', 'drop', [[0, 0], [.3, .12], [.42, .2, dash], [.65, .16], [1.3, 0]]], ...legs([[0, 0], [.3, .12], [.42, .2, dash], [.65, .16], [1.3, 0]]), ...arms([[0, 0], [.3, -14], [.42, 30, dash], [.65, 24], [1.3, 0]])] }); },
    lash(way = 1) { const Y = [[0, 0], [.2, 50], [.44, 82], [.5, 84], [.72, -72, t => ease(t) * .6 + dash(t) * .4], [.92, -80], [1.15, -30], [1.6, 0]], R = [[0, 0], [.18, -1], [.26, -1], [.46, .55, dash], [.6, .82], [.74, .7], [.9, .45], [1.12, -1, rush], [1.25, -1], [1.5, 0], [1.6, 0]], P = [[0, 0], [.4, 8], [.5, 6], [.62, -16], [.8, -6], [1.6, 0]], J = [[0, 0], [.2, 20], [1.05, 24], [1.22, 3], [1.5, 0], [1.6, 0]], S = [[0, 0], [.16, 0], [.18, 1], [1.18, 1], [1.24, 0], [1.6, 0]];
      return me.play('lash', t => { const own = keysAt(S, t); return { yaw: way * keysAt(Y, t) * own, pitch: keysAt(P, t) * own, reach: keysAt(R, t), jaw: keysAt(J, t), own }; }, 1.6, { live: [.5, .8], land: .585, feel: [900, 34, 170, 13], bow: 1.9,
        body: [['torso', 'y', [[0, 0], [.44, way * 24], [.72, way * -26, dash], [.95, way * -22], [1.5, 0]]], ['head', 'y', [[0, 0], [.44, way * 16], [.72, way * -20], [.95, way * -14], [1.5, 0]]], ['torso', 'x', [[0, 0], [.5, 4], [.7, 10], [1.4, 0]]], ['hips', 'drop', [[0, 0], [.4, .14], [.7, .22], [1.4, 0]]], ...legs([[0, 0], [.4, .14], [.7, .22], [1.4, 0]]), ...arms([[0, 0], [.4, 10], [.7, 26], [1.4, 0]])] }); },
    slam(place = null) { fig.g.updateMatrixWorld(true); place = place ? vec(place) : fig.g.localToWorld(V(0, .3 * size, 4.7 * size));
      const v = fig.g.worldToLocal(place.clone()), yaw = clamp(atan2(v.x, v.z) / D, -60, 60), R = [[0, 0], [.2, -1], [.3, -1], [.54, .62, dash], [.68, .72], [.82, 1.2, rush], [1.04, 1.2], [1.34, -1], [1.5, -1], [1.75, 0], [1.85, 0]], P = [[0, 0], [.3, 40], [.54, 66], [.68, 70], [.82, -30, rush], [1.04, -30], [1.34, 0], [1.85, 0]], J = [[0, 0], [.2, 20], [1.25, 26], [1.46, 3], [1.75, 0], [1.85, 0]], S = [[0, 0], [.18, 0], [.2, 1], [1.4, 1], [1.48, 0], [1.85, 0]], K = [[0, 0], [.7, 0], [.82, 1, rush], [1.06, 1], [1.24, 0], [1.85, 0]];
      return me.play('slam', t => { const own = keysAt(S, t); return { yaw: yaw * own, pitch: keysAt(P, t) * own, reach: keysAt(R, t), jaw: keysAt(J, t), own, stick: keysAt(K, t) }; }, 1.85, { place, arc: .16, live: [.74, .95], land: .82, feel: [1400, 50, 240, 15], bow: 1.5,
        body: [['torso', 'x', [[0, 0], [.55, -15], [.68, -17], [.82, 26, rush], [1.05, 24], [1.7, 0]]], ['head', 'x', [[0, 0], [.55, -13], [.68, -14], [.82, 13, rush], [1.05, 12], [1.6, 0]]], ['torso', 'y', [[0, 0], [.6, yaw * .3], [1.1, yaw * .3], [1.7, 0]]], ['hips', 'drop', [[0, 0], [.3, .16], [.6, -.02], [.82, .4, rush], [1.05, .34], [1.7, 0]]], ...legs([[0, 0], [.3, .16], [.6, 0], [.82, .4, rush], [1.05, .34], [1.7, 0]]), ...arms([[0, 0], [.6, -40], [.82, 38, rush], [1.05, 32], [1.7, 0]])] }); } };
  return me;
}
// knees that bend as far as the hips drop, so his feet stay about where they are. And arms thrown back or up, elbows bent
const legs = K => ['L', 'R'].flatMap(s => [['leg' + s, 'x', K.map(([t, v, e]) => [t, v * -88, e])], ['shin' + s, 'x', K.map(([t, v, e]) => [t, v * 96, e])], ['foot' + s, 'x', K.map(([t, v, e]) => [t, v * -8, e])]]);
const arms = K => ['L', 'R'].flatMap(s => [['arm' + s, 'x', K], ['arm' + s, 'z', K.map(([t, v, e]) => [t, abs(v) * (s === 'L' ? .45 : -.45), e])], ['fore' + s, 'x', K.map(([t, v, e]) => [t, -abs(v) * .7, e])]]);
