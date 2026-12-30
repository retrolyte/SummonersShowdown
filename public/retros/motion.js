// Motion that feels crisp, for any body: springs, easing, strikes, limbs that reach, feet that stay planted,
// things that swing behind (tails, coats, cables), ragdolls, and how hard a hit should feel.
// No Three.js in here: points are plain [x, y, z] arrays, so it works with any version.
// The figure adapter (motion.js in the three folder) puts these on a figure.js character. docs/ANIMATION.md says why each piece works.
import { clamp, lerp } from './math.js';

const { sqrt, sin, cos, abs, min, max, hypot, PI, ceil } = Math;
const sub = (a, b, o = [0, 0, 0]) => (o[0] = a[0] - b[0], o[1] = a[1] - b[1], o[2] = a[2] - b[2], o);
const len = a => hypot(a[0], a[1], a[2]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b, o = [0, 0, 0]) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const norm = (a, o = a) => { const l = len(a) || 1; o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; return o; };
const set = (o, a) => (o[0] = a[0], o[1] = a[1], o[2] = a[2], o);
export const vec = { sub, len, dot, cross, norm, set, add: (a, b, o = [0, 0, 0]) => (o[0] = a[0] + b[0], o[1] = a[1] + b[1], o[2] = a[2] + b[2], o), scale: (a, k, o = [0, 0, 0]) => (o[0] = a[0] * k, o[1] = a[1] * k, o[2] = a[2] * k, o), lerp: (a, b, t, o = [0, 0, 0]) => (o[0] = lerp(a[0], b[0], t), o[1] = lerp(a[1], b[1], t), o[2] = lerp(a[2], b[2], t), o), dist: (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) };

// ---- springs ----
// How stiff and how damped, for each moment of a move. Bell Riot's numbers: loose at rest, stiff in the strike, soft as it settles.
// Give the hips ×1.15 of these and the chest ×0.92, and the hips lead the shoulders by themselves.
export const FEEL = { rest: [170, 21], windup: [330, 30], strike: [620, 38], recover: [210, 25], guard: [260, 27], dodge: [430, 34], hurt: [90, 12], hit: [190, 13], land: [520, 30], float: [60, 9] };
const steps = dt => ceil(dt / (1 / 120) - 1e-9) || 1; // stiff springs stay steady at any frame rate

// A damped spring on one number. Chases a target; kick() shoves it.
//   s.to(target, ...FEEL.strike, dt)    or s.to(target, stiff, damp, dt)
export class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  to(target, stiff, damp, dt) { const n = steps(dt), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((target - this.x) * stiff - this.v * damp) * h; this.x += this.v * h; } return this.x; }
  kick(v) { this.v += v; return this; }
  snap(x) { this.x = x; this.v = 0; return this; }
}
// The same on a point
export class Spring3 {
  constructor(x = [0, 0, 0]) { this.x = [...x]; this.v = [0, 0, 0]; }
  to(t, stiff, damp, dt) { const n = steps(dt), h = dt / n, x = this.x, v = this.v; for (let s = 0; s < n; s++) for (let i = 0; i < 3; i++) { v[i] += ((t[i] - x[i]) * stiff - v[i] * damp) * h; x[i] += v[i] * h; } return x; }
  kick(d, k = 1) { for (let i = 0; i < 3; i++) this.v[i] += d[i] * k; return this; }
  snap(x) { set(this.x, x); this.v = [0, 0, 0]; return this; }
}

// ---- easing: u goes 0 to 1 ----
export const ease = {
  linear: u => clamp(u),
  smooth: u => (u = clamp(u), u * u * (3 - 2 * u)),           // slow, fast, slow. For settling, never for a strike
  in: (u, p = 2) => clamp(u) ** p,                             // slow then fast: speeding into a hit. A strike uses p = 1.35
  out: (u, p = 2) => 1 - (1 - clamp(u)) ** p,                  // fast then slow: a snap that settles
  back: (u, s = 1.6) => (u = clamp(u) - 1, 1 + u * u * ((s + 1) * u + s)), // goes a little past and comes back: weight
  pulse: u => sin(clamp(u) * PI),                              // 0 up to 1 and back: a lift, a dodge
};
// A point along a curve from a to b that bows toward c. A hook bows out to the side, an uppercut dips below.
export const curve = (a, c, b, t, o = [0, 0, 0]) => { const p = 1 - t, A = p * p, B = 2 * t * p, C = t * t; for (let i = 0; i < 3; i++) o[i] = a[i] * A + c[i] * B + b[i] * C; return o; };

// ---- strikes ----
// A move with three timed parts, in seconds: wind-up, strike, recovery. Contact is the exact end of the strike.
//   const m = createStrike({ wind: .05, strike: .09, recover: .19 });   a jab
//   each step: const said = m.update(dt);  'go' as the strike starts, 'contact' once at the moment it lands, 'done' at the end
//   m.phase is 'wind', 'strike', 'recover' or 'done', and m.u goes 0 to 1 through each
//   m.hold(true) keeps it at the top of the wind-up and builds m.load (0 to 1), for charged moves
export const STRIKES = { jab: [.05, .09, .19], cross: [.1, .1, .27], hook: [.13, .11, .29], uppercut: [.15, .12, .31], kick: [.14, .12, .34], heavy: [.22, .13, .42] };
export function createStrike({ wind = .1, strike = .1, recover = .27, speed = 1 } = {}) {
  const m = {
    wind: wind * speed, strike: strike * speed, recover: recover * speed, t: 0, load: 0, held: false, phase: 'wind', u: 0, done: false, landed: false,
    hold(on = true) { m.held = on && m.phase === 'wind'; return m; },
    update(dt) {
      if (m.done) return null;
      if (m.held) { m.load = min(1, m.load + dt * 2.2); m.u = 1; return null; }
      const was = m.phase; m.t += dt; const { wind: w, strike: s, recover: r, t } = m;
      m.phase = t < w ? 'wind' : t < w + s ? 'strike' : t < w + s + r ? 'recover' : 'done';
      m.u = m.phase === 'wind' ? t / w : m.phase === 'strike' ? (t - w) / s : m.phase === 'recover' ? (t - w - s) / r : 1;
      if (!m.landed && t >= w + s) { m.landed = true; if (m.phase === 'done') m.done = true; return 'contact'; } // never skipped, however long the frame
      if (m.phase === 'done') { m.done = true; return 'done'; }
      return was === 'wind' && m.phase === 'strike' ? 'go' : null;
    },
    // which FEEL fits this moment, for the body's springs
    get feel() { return m.phase === 'wind' || m.held ? FEEL.windup : m.phase === 'strike' ? FEEL.strike : FEEL.recover; },
  };
  return m;
}

// ---- limbs ----
// Two-bone reach: an arm or leg from root (shoulder, hip) toward goal, l1 and l2 long, bending toward pole.
// Never quite straight (99.8%), so limbs don't lock and snap. Gives { mid: the elbow or knee, end: the hand or foot, stretch: 0 to 1 }
export function reach(root, goal, l1, l2, pole, out = { mid: [0, 0, 0], end: [0, 0, 0], stretch: 0 }) {
  const e = sub(goal, root), d0 = len(e), lo = abs(l1 - l2) + (l1 + l2) * .001, hi = (l1 + l2) * .998;
  if (d0 < 1e-6) set(e, [0, -1, 0]); else norm(e);
  const d = clamp(d0, lo, hi), b = sub(pole, e.map(v => v * dot(pole, e)));
  if (len(b) < 1e-6) { cross(e, abs(e[1]) < .9 ? [0, 1, 0] : [1, 0, 0], b); } norm(b);
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = sqrt(1 - c * c) * l1;
  for (let i = 0; i < 3; i++) { out.mid[i] = root[i] + e[i] * c * l1 + b[i] * h; out.end[i] = root[i] + e[i] * d; }
  out.stretch = d / (l1 + l2); return out;
}

// Three-bone reach: a hind leg or a bird's or mech's leg, hip to knee to hock (ankle) to foot, l1, l2 and l3 long.
// The knee bends toward pole and the hock the other way, like a dog's hind leg (pole forward) or a reverse-knee mech (pole back).
// By default the foot bone stays parallel to the thigh, which is how dogs, cats, horses and birds stand, and the foot lands exactly on goal.
//   parallel: 1 keeps the foot bone parallel to the thigh, 0 points it along down ([0, -1, 0]), in between leans between the two.
//             Below 1 the foot can fall a little short of goal; out.end says where it is
//   fold: the tightest the knee may close, in degrees between thigh and shin. A mech's hard stop, such as 35. 0 folds all the way
// Gives { mid: the knee, low: the hock, end: the foot, stretch: 0 to 1 }
export function reach3(root, goal, l1, l2, l3, pole, { parallel = 1, down = [0, -1, 0], fold = 0 } = {}, out = { mid: [0, 0, 0], low: [0, 0, 0], end: [0, 0, 0], stretch: 0 }) {
  const A = l1 + l3, f = fold * PI / 180, least = sqrt(max(0, A * A + l2 * l2 - 2 * A * l2 * cos(f))), g = [goal[0], goal[1], goal[2]], e = sub(g, root), d = len(e);
  if (d < least && d > 1e-6) for (let i = 0; i < 3; i++) g[i] = root[i] + e[i] / d * least;
  // a dog's leg is a two-bone leg in disguise: thigh and foot together make one bone, the shin the other
  const v = reach(root, g, A, l2, pole, R3a), u = norm(sub(v.mid, root, U3));
  const w = parallel >= 1 ? u : norm([down[0] + (u[0] - down[0]) * parallel, down[1] + (u[1] - down[1]) * parallel, down[2] + (u[2] - down[2]) * parallel]);
  const r = reach(root, [v.end[0] - w[0] * l3, v.end[1] - w[1] * l3, v.end[2] - w[2] * l3], l1, l2, pole, R3b);
  for (let i = 0; i < 3; i++) { out.mid[i] = r.mid[i]; out.low[i] = r.end[i]; out.end[i] = r.end[i] + w[i] * l3; }
  out.stretch = v.stretch; return out;
}
const R3a = { mid: [0, 0, 0], end: [0, 0, 0], stretch: 0 }, R3b = { mid: [0, 0, 0], end: [0, 0, 0], stretch: 0 }, U3 = [0, 0, 0];

// ---- feet ----
// Feet that stay planted until the body has moved too far from them, then take one quick step.
// Works for any number of legs. Feet in the same group may step together; a foot waits while feet of other groups are in the air.
//   const feet = createFeet(2, { leg: .9 });                      biped. leg = hip to ankle, which sets every distance
//   createFeet(4, { leg, groups: [0, 1, 1, 0] })                   four legs, diagonal pairs.  [0, 1, 0, 1, 0, 1] six legs, tripods
//   each step: feet.update(dt, homes, { velocity, busy, ground })  homes: where each foot would stand now, [[x, y, z], ...]
//   feet.list[i].p is where the foot is, .lift how high it is, .stepping. feet.onStep = (i, foot) => play a footstep
//   busy: true in the middle of a strike, so feet don't shuffle while a blow lands
export function createFeet(count, { leg = 1, groups = [...Array(count)].map((_, i) => i % 2), step = .21, lift = .045, lead = .13, still = .11, moving = .08 } = {}) {
  const list = [...Array(count)].map((_, i) => ({ p: [0, 0, 0], from: [0, 0, 0], home: [0, 0, 0], t: 1, d: step, lift: 0, stepping: false, group: groups[i], ready: false }));
  const feet = {
    list, onStep: null,
    place(homes) { list.forEach((f, i) => { set(f.p, homes[i]); set(f.home, homes[i]); f.t = 1; f.lift = 0; f.stepping = false; f.ready = true; }); return feet; },
    update(dt, homes, { velocity = [0, 0, 0], busy = false, ground = null } = {}) {
      const speed = hypot(velocity[0], velocity[2]), run = clamp(speed / (leg * 1.8), 0, 1.4);
      list.forEach((f, i) => {
        for (let k = 0; k < 3; k++) f.home[k] = homes[i][k] + velocity[k] * lead * (k === 1 ? 0 : 1);
        if (ground) f.home[1] = ground(f.home[0], f.home[2]);
        if (!f.ready) { set(f.p, f.home); f.ready = true; }
        if (f.t < 1) { f.t = min(1, f.t + dt / f.d); const k = ease.smooth(f.t); for (let j = 0; j < 3; j++) f.p[j] = lerp(f.from[j], f.home[j], k); f.lift = ease.pulse(f.t) * leg * (lift + .055 * run); if (f.t >= 1) { f.stepping = false; f.lift = 0; feet.onStep?.(i, f); } }
      });
      // feet step furthest-first, each once every foot of another group is down. Feet of one group go together,
      // so six or eight legs keep up: a foot that has to wait no longer holds back the rest of its group
      const need = (speed > leg * .15 ? moving : still) * leg, off = list.map((f, i) => [f.t < 1 ? 0 : hypot(f.p[0] - f.home[0], f.p[2] - f.home[2]) + abs(f.p[1] - f.home[1]) * .5, i]).filter(([e]) => e > need).sort((a, b) => b[0] - a[0]);
      for (const [e, i] of off) {
        const f = list[i]; if (busy && e < leg * .33) continue;
        if (list.every(o => o.group === f.group || o.t >= .82)) { set(f.from, f.p); f.t = 0; f.stepping = true; f.d = clamp(step - .05 * run, step * .62, step * 1.15); }
      }
      return list;
    },
    // how far the hips should dip and bob with the steps
    get bob() { return list.reduce((a, f) => a + f.lift, 0) / max(1, count) * -.6; },
  };
  return feet;
}

// ---- things that swing behind ----
// A chain of points hanging off a root: a tail, a coat tail, a cable, an antenna, a scarf.
//   const tail = createChain(6, .12, { stiff: .25 })      6 points, .12 apart. stiff 0 is a rope, 1 holds its rest shape
//   each step: tail.update(dt, root, restDir)              restDir: which way it points when nothing moves, e.g. backwards and down
//   tail.points[0] is the root, tail.points[n - 1] the tip
export function createChain(count, gap, { stiff = .2, damp = .92, gravity = [0, -9.8, 0], floor = null } = {}) {
  const points = [...Array(count)].map(() => [0, 0, 0]), prev = points.map(p => [...p]); let ready = false;
  const chain = {
    points,
    place(root, dir) { const d = norm([...dir]); points.forEach((p, i) => { for (let k = 0; k < 3; k++) p[k] = root[k] + d[k] * gap * i; set(prev[i], p); }); ready = true; return chain; },
    update(dt, root, dir) {
      if (!ready) chain.place(root, dir); const d = norm([...dir]), n = steps(dt), h = dt / n;
      for (let s = 0; s < n; s++) {
        for (let i = 1; i < count; i++) { const p = points[i], q = prev[i]; for (let k = 0; k < 3; k++) { const v = (p[k] - q[k]) * damp; q[k] = p[k]; p[k] += v + gravity[k] * h * h; } }
        set(points[0], root); set(prev[0], root);
        for (let it = 0; it < 4; it++) for (let i = 1; i < count; i++) {
          const a = points[i - 1], p = points[i], rest = [a[0] + d[0] * gap, a[1] + d[1] * gap, a[2] + d[2] * gap], k = stiff * (1 - (i - 1) / count * .5) / 4;
          for (let j = 0; j < 3; j++) p[j] += (rest[j] - p[j]) * k;
          const e = sub(p, a), l = len(e) || 1, f = (l - gap) / l; for (let j = 0; j < 3; j++) p[j] -= e[j] * f;
          if (floor !== null && p[1] < floor) p[1] = floor;
        }
      }
      return points;
    },
  };
  return chain;
}

// ---- ragdolls ----
// Points joined by sticks, falling and landing. Hand a pose to it when someone is knocked out.
//   createRagdoll({ points: [[x, y, z], ...], sticks: [[a, b], [a, b, min, max, strength], ...] })
//     a stick with no lengths keeps the distance it starts with. min and max are fractions of that: [a, b, .6, 1] lets a knee bend but never past straight
//   hold: seconds the whole body stays stiff first, so it topples before it folds. Bell Riot keeps only the knees straight,
//         for up to .2 s (less for a light hit), and lets them go over the next .4 s. Holding everything is simpler and reads the same
//   rag.kick(i, [vx, vy, vz])    shove a point. Kick the head hardest
//   each step: rag.update(dt)     rag.points, and rag.settled once it has stopped moving
export function createRagdoll({ points, sticks, radius = .06, floor = 0, gravity = -9.8, friction = .82, bounce = .25, hold = 0 }) {
  const p = points.map(q => [...q]), prev = p.map(q => [...q]), r = [].concat(radius), R = i => r[i] ?? r[0];
  const S = sticks.map(([a, b, lo = 1, hi = 1, k = 1]) => { const d = vec.dist(p[a], p[b]); return [a, b, d * lo, d * hi, k, d]; });
  // while held, every pair of points keeps its distance, so the whole body moves as one piece
  const rigid = []; if (hold > 0) for (let a = 0; a < p.length; a++) for (let b = a + 1; b < p.length; b++) rigid.push([a, b, vec.dist(p[a], p[b])]);
  let last = 1 / 60, calm = 0, age = 0;
  const rag = {
    points: p, settled: false, onLand: null,
    kick(i, v) { for (let k = 0; k < 3; k++) prev[i][k] -= v[k] * last; rag.settled = false; calm = 0; return rag; },
    update(dt) {
      const n = steps(dt), h = dt / n; last = h; let moved = 0;
      for (let s = 0; s < n; s++) {
        for (let i = 0; i < p.length; i++) { const q = p[i], o = prev[i], v = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; set(o, q); q[0] += v[0] * .998; q[1] += v[1] * .998 + gravity * h * h; q[2] += v[2] * .998; moved += len(v); }
        age += h; const locked = age < hold;
        for (let it = 0; it < 8; it++) {
          for (const [a, b, lo0, hi0, k0, d0] of S) { const lo = locked ? d0 : lo0, hi = locked ? d0 : hi0, k = locked ? 1 : k0, e = sub(p[b], p[a]), l = len(e) || 1e-6, t = l < lo ? lo : l > hi ? hi : l; if (t === l) continue; const f = (l - t) / l * .5 * k; for (let j = 0; j < 3; j++) { p[a][j] += e[j] * f; p[b][j] -= e[j] * f; } }
          if (locked) for (const [a, b, d] of rigid) { const e = sub(p[b], p[a]), l = len(e) || 1e-6, f = (l - d) / l * .5; for (let j = 0; j < 3; j++) { p[a][j] += e[j] * f; p[b][j] -= e[j] * f; } }
          for (let i = 0; i < p.length; i++) { const q = p[i], fl = floor + R(i); if (q[1] < fl) { const vy = q[1] - prev[i][1]; q[1] = fl; prev[i][1] = fl + vy * bounce; prev[i][0] = lerp(prev[i][0], q[0], friction * .2); prev[i][2] = lerp(prev[i][2], q[2], friction * .2); if (vy < -.04) rag.onLand?.(i, -vy / h); } }
        }
      }
      calm = moved / p.length / dt < .05 ? calm + dt : 0; rag.settled = calm > .5; return p;
    },
  };
  return rag;
}

// ---- key poses ----
// A move as poses on a clock, from The Bell and the Cage and The Bell and the Veil. Every number in a pose gets its own smooth curve
// through the keys that name it, and the curve never overshoots, so nothing drifts past a pose. A key with hit: true is
// reached at full speed and stopped dead there: the blow lands.
//   const swing = keys([
//     { t: 0, hip: [0, -.1, 0], hand: [.3, 1.2, .2] },
//     { t: .4, hand: [.5, 1.8, -.3] },                  wind-up. Channels a key leaves out just carry on between the keys that name them
//     { t: .55, hand: [.2, .9, .9], hit: true },         lands
//     { t: 1.2, hip: [0, -.1, 0], hand: [.3, 1.2, .2] },
//   ], { head: [0, 0, 0] });                              rest: channels no key names
//   const pose = swing(t);  pose.hand, pose.hip, pose.head      then reach() or createLimb() puts the limbs there
//   swing.end is the last key's time, swing.hits the times of the hit keys
// Say where the hips, the feet and the hands or weapon go, not elbow and knee angles: let the limbs reach. That is how all
// three of those films pose their characters, and it keeps feet planted and blows on target whatever the body does.
export function keys(list, rest = {}) {
  // a channel can be a plain number (jaw: 20) or a list ([x, y, z]). A number comes back as a number
  const one = new Set(), wrap = o => Object.fromEntries(Object.entries(o).map(([k, v]) => typeof v === 'number' && k !== 't' ? (one.add(k), [k, [v]]) : [k, v]));
  list = list.map(wrap); rest = wrap(rest);
  const K = [...list].sort((a, b) => a.t - b.t), names = [...new Set([...K.flatMap(k => Object.keys(k)), ...Object.keys(rest)])].filter(n => n !== 't' && n !== 'hit');
  const line = name => {
    const at = K.filter(k => Array.isArray(k[name])); if (!at.length) return () => [...rest[name]];
    if (at.length === 1) return () => [...at[0][name]];
    const n = at[0][name].length, out = at.map(() => [Array(n).fill(0), Array(n).fill(0)]); // the slope arriving at each key, and leaving it
    for (let c = 0; c < n; c++) for (let i = 1; i < at.length; i++) {
      const d0 = (at[i][name][c] - at[i - 1][name][c]) / (at[i].t - at[i - 1].t);
      if (at[i].hit) { out[i][0][c] = d0 * 1.5; continue; } // arrives fast, leaves from a standstill
      if (i === at.length - 1) continue; const d1 = (at[i + 1][name][c] - at[i][name][c]) / (at[i + 1].t - at[i].t);
      if (d0 * d1 > 0) out[i][0][c] = out[i][1][c] = 3 * d0 * d1 / (d0 + d1 + Math.sign(d0) * max(abs(d0), abs(d1))); // no overshoot
    }
    return t => {
      let i = 0; while (i < at.length - 2 && at[i + 1].t <= t) i++;
      const A = at[i], B = at[i + 1], h = B.t - A.t, u = clamp((t - A.t) / h, 0, 1), u2 = u * u, u3 = u2 * u;
      return A[name].map((a, c) => (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * out[i][1][c] + (3 * u2 - 2 * u3) * B[name][c] + (u3 - u2) * h * out[i + 1][0][c]);
    };
  };
  const lines = Object.fromEntries(names.map(n => [n, line(n)]));
  const pose = t => Object.fromEntries(names.map(n => { const v = lines[n](t); return [n, one.has(n) ? v[0] : v]; }));
  pose.end = K.at(-1).t; pose.hits = K.filter(k => k.hit).map(k => k.t); return pose;
}

// ---- a walk cycle ----
// Where one sole is, p of the way through a stride (0 to 1, it wraps). The foot is down for `hold` of the stride, sliding back
// from +reach to -reach under the body, then swings forward through the air, picked up `lift` high.
// heel and toe tip the foot: up at the heel as it lands, toe down as it pushes off. Give the other foot p + .5.
//   const [z, y, pitch] = stride(p, .75, .6, .18, 12, 20)      walk: about .6 down. Run: under .5, so both feet leave the ground
// The ground covered is 2 * reach per stride while the foot is down: move the body 2 * reach / (hold * time) per second
export function stride(p, reach, hold = .6, lift = .15, heel = 0, toe = 0) {
  p = ((p % 1) + 1) % 1; const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  if (p < hold) return [reach - 2 * reach * p / hold, 0, -heel * (1 - sm(0, .1, p)) + toe * sm(hold * .6, hold, p)];
  const u = (p - hold) / (1 - hold), m = -2 * reach / hold * (1 - hold), u2 = u * u, u3 = u2 * u; // swings forward, starting at the speed it slid back
  const z = (2 * u3 - 3 * u2 + 1) * -reach + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * reach + (u3 - u2) * m;
  return [z, lift * sin(PI * min(1, u * 1.02)) ** 1.25, toe * (1 - sm(.05, .7, u)) - heel * sm(.55, 1, u)];
}

// ---- how hard a hit should feel ----
// k: about .15 for a tap, 1 for a clean heavy blow, up to 1.4. Gives what to do with RetrOS's loop, shake and input:
//   const f = impact(k); loop.hitstop(f.freeze); shake.add(f.shake); input.rumble(f.rumble, f.ms);
// calm: true when the player asks for less motion. Then nothing freezes or shakes.
export const calmMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
export function impact(k, { calm = calmMotion() } = {}) {
  k = clamp(k, 0, 1.4);
  return { freeze: calm ? 0 : clamp(k * .062, .012, .1), shake: calm ? 0 : k * .055 * 4, rumble: clamp(k * .8, 0, 1), ms: 90 + k * 120, k };
}
// slow motion for a big moment, never below 60% speed for players who ask for less motion
export const calmSlow = (scale, { calm = calmMotion() } = {}) => calm ? max(scale, .6) : scale;

// ---- blending ----
// Switch between two ways of moving without a pop: copy where things are now, then fade from that copy.
//   const fade = createFade();  fade.start(currentNumbers, .3);   each step, after working out the new pose: fade.apply(newNumbers, dt)
export function createFade() {
  let from = null, t = 1, d = .3;
  return {
    get active() { return t < 1; },
    start(now, seconds = .3) { from = [...now]; t = 0; d = max(1e-3, seconds); },
    apply(target, dt) { if (t >= 1 || !from) return target; t = min(1, t + dt / d); const k = ease.smooth(t); for (let i = 0; i < target.length; i++) target[i] = lerp(from[i], target[i], k); return target; },
  };
}
// a gentle never-still idle: breathing and sway, -1 to 1, different for each seed
export const idle = (time, seed = 0) => ({ breathe: sin(time * 2.6 + seed), sway: sin(time * 1.3 + seed * 1.7) * .6 + sin(time * 2.1 + seed) * .4, bob: abs(sin(time * 3.6 + seed)) });
export const _test = { steps };
