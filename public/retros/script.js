// Plays a script: scenes on a clock, each with things that happen at set times, stretches of slow motion and camera shots.
// From The Bell and the Cage and The Bell and the Veil, which play their whole films this way. Good for cutscenes, intros, replays.
// No Three.js in here: a shot is whatever your own function returns, and aimCamera() uses only the camera's own methods.
//
//   const film = createScript([
//     { name: 'Arrival', len: 8,                        seconds on the story's clock
//       set(k) { ... },                                 everyone in their places as the scene starts
//       do: [[2.5, k => boss.play('roar')]],             things that happen at a time. They always fire, however long the frame
//       slow: [[3, 4.2, .25]],                           from 3 s to 4.2 s, time runs at a quarter. Optional [.., in, out] ease seconds
//       hit: 4,                                          the clock stops exactly here once, so a blow lands on its frame
//       cuts: [[0, k => ({ e: eye, l: lookAt, f: 40 })], [5, k => (...), { anything: 'else' }]],   shots: from when, what the camera does
//       mood: { music: 'dread' } },                      anything you like: your page reads it
//   ], { context: k, calm });
//
//   each frame: film.update(dt); aimCamera(camera, film.shot(), aspect)
//   film.scene, film.index, film.time (story seconds into the scene), film.rate (1, or less in slow motion), film.cut (the current [t, fn, extra])
//   film.go(i, t)       jump to scene i, t seconds in: its set() runs, then everything due by t
//   film.onScene = (scene, i) => {}   film.onCut = (cut, n, scene) => {}   film.onEnd = () => {}   film.done
//   film.length         the whole film in real seconds, slow motion included.  film.elapsed  how far through, in real seconds
// k, the context, is yours: the script adds k.now (story seconds into the scene), k.u (into the shot), k.g (0 to 1 through the shot),
// k.real (real seconds into the shot) and k.later(seconds, f). calm: true when the player asks for less motion. Slow motion
// then never drops below 40%.
import { clamp } from './math.js';

const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// how fast the story's clock runs at t seconds into a scene
export const pace = (scene, t) => { let r = 1; for (const [a, b, v, i = .05, o = .09] of scene.slow || []) r = Math.min(r, v + (1 - v) * (1 - smooth(a - i, a, t) * (1 - smooth(b, b + o, t)))); return r; };

export function createScript(scenes, { context = {}, calm = false } = {}) {
  if (!scenes.length) throw Error('createScript: give it at least one scene');
  scenes.forEach((s, i) => { if (!(s.len > 0)) throw Error(`Scene ${s.name ?? i} needs a len in seconds`); if (!s.cuts?.length) throw Error(`Scene ${s.name ?? i} needs at least one cut`); });
  const k = context, real = scenes.map(S => { let q = 0; for (let t = 0; t < S.len; q += 1 / 60) t += Math.max(calm ? .4 : 0, pace(S, t)) / 60; return q; });
  const before = real.map((_, i) => real.slice(0, i).reduce((a, b) => a + b, 0)); let soon = [], live = 0, cutN = -1, cutAt = 0, cutReal = 0;
  const film = {
    index: 0, time: 0, rate: 1, cut: null, done: false, onScene: null, onCut: null, onEnd: null,
    get scene() { return scenes[film.index]; }, length: real.reduce((a, b) => a + b, 0), get elapsed() { return before[film.index] + live; },
    go(i = 0, t = 0) {
      film.index = clamp(i | 0, 0, scenes.length - 1); film.time = 0; film.done = false; soon = []; live = 0; cutN = -1; k.now = 0;
      film.scene.set?.(k); film.onScene?.(film.scene, film.index); fire(-1, 0); look();
      while (film.time < t - 1e-9) step(Math.min(1 / 60, t - film.time), true);
      return film;
    },
    update(dt) { if (!film.done) step(dt, false); return film; },
    // the current shot: what the cut's function returns for this moment, with the cut's extra settings as .extra
    shot() { const o = film.cut[1](k); if (o && film.cut[2]) o.extra = film.cut[2]; return o; },
  };
  function fire(from, to) { for (const [t, f] of film.scene.do || []) if (t > from && t <= to) f(k); for (const q of [...soon]) if (q[0] <= to) { soon.splice(soon.indexOf(q), 1); q[1](k); } }
  function look() {
    const C = film.scene.cuts; let n = 0; while (n < C.length - 1 && C[n + 1][0] <= film.time) n++;
    if (n !== cutN) { cutN = n; film.cut = C[n]; cutAt = C[n][0]; cutReal = 0; film.onCut?.(film.cut, n, film.scene); }
    const end = C[n + 1]?.[0] ?? film.scene.len; k.u = film.time - cutAt; k.g = clamp(k.u / (end - cutAt), 0, 1); k.real = cutReal;
  }
  // story time moves at the scene's pace. A hit stops the clock on its exact moment once, whatever the frame
  function step(dt, fast) {
    const S = film.scene; film.rate = Math.max(calm ? .4 : 0, pace(S, film.time)); let d = dt * film.rate; const s0 = film.time;
    if (S.hit !== undefined && s0 < S.hit && s0 + d > S.hit) d = S.hit - s0;
    film.time += d; k.now = film.time; live += dt; cutReal += dt; fire(s0, film.time); look();
    if (film.time >= S.len - 1e-9) { if (film.index < scenes.length - 1) film.go(film.index + 1); else if (!film.done) { film.done = true; if (!fast) film.onEnd?.(); } }
  }
  k.later = (t, f) => soon.push([film.time + t, f]);
  return film.go(0);
}

// Points a camera at a shot: { e: where the eye is, l: what it looks at, f: lens in degrees, r: roll }. e and l are the camera's own
// kind of vector. aspect: width / height. On a narrow screen the lens widens, so a shot framed for a wide screen still fits.
export function aimCamera(camera, o, aspect = camera.aspect) {
  camera.position.copy(o.e); camera.lookAt(o.l); if (o.r) camera.rotateZ(o.r); camera.aspect = aspect;
  if (o.f) camera.fov = 2 * Math.atan(Math.tan(o.f * Math.PI / 360) * clamp((1.95 / aspect) ** .75, 1, 1.75)) * 180 / Math.PI;
  camera.updateProjectionMatrix?.(); return camera;
}
