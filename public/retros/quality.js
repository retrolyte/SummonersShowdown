// Keeps the game smooth by lowering render resolution on slow devices, and remembers what worked.
// Works with any Three.js version: pass in your renderer and camera.
import { clamp } from './math.js';

export function createQuality({ renderer, camera, store, max = 2, min = 0.75, slowMs = 24, onFloor, view = globalThis, clock = () => performance.now() / 1000 } = {}) {
  const dpr = view.devicePixelRatio || 1, top = Math.min(dpr, max), low = Math.min(top, min), saved = store?.get('quality');
  // Try a little higher than last time, in case that was a bad day.
  let ratio = clamp(typeof saved === 'number' ? saved * 1.1 : top, low, top), times = [], total = 0, gaps = 0, last = null, tries = [], locked = false;
  const q = {
    get ratio() { return ratio; },
    auto: true,
    resize() {
      const w = view.innerWidth, h = view.innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
      for (const c of [].concat(camera ?? [])) { c.aspect = w / h; c.updateProjectionMatrix(); }
    },
    set(r) { ratio = clamp(r, low, top); times = []; total = 0; q.resize(); store?.set('quality', ratio); },
    // Call once per drawn frame. It times frames itself, because the loop's dt is capped at 100 ms
    // and would hide whether a cut helped on a very slow device.
    sample() {
      const now = clock(), ms = last === null ? 0 : (now - last) * 1000; last = now;
      if (!q.auto || locked || ms <= 0 || ms > 1000) return; // over a second is a hidden tab or a load, not a frame
      // One or two long gaps are loading or a hidden tab. A run of them is a device that really is that slow.
      if (ms > 95) { if (++gaps < 3) return; } else gaps = 0;
      times.push(ms); total += ms; if (times.length < 90 && !(total >= 2000 && times.length >= 20)) return; // do not make slow devices wait for 90 frames
      times.sort((a, b) => a - b); const half = times.length / 2, typical = times[Math.floor(half)], late = times.filter(t => t > slowMs).length; times = []; total = 0;
      if (late < half) { if (tries.length) store?.set('quality', ratio); tries = []; return; }
      tries.push({ ratio, typical });
      // Three cuts (or the floor) without getting faster: resolution is not the problem, so give the sharpness back.
      const first = tries[0], stuck = typical > first.typical * 0.9;
      if (tries.length > 3 && stuck || ratio <= low + 0.001) {
        locked = true; if (stuck) { ratio = first.ratio; q.resize(); } else store?.set('quality', ratio);
        onFloor?.(); return; // still slow: turn off shadows or thin out the scene here
      }
      ratio = Math.max(low, ratio * 0.8); q.resize();
    },
  };
  view.addEventListener?.('resize', q.resize); q.resize();
  return q;
}

// FPS readout. Give it an element; call tick(dt) once per frame. "Low" is the slowest 1% of recent frames.
export function createMeter(el, renderer) {
  const ring = new Float32Array(240); let n = 0, since = 0;
  return {
    tick(dt) {
      if (dt <= 0) return; ring[n++ % 240] = dt * 1000; since += dt; if (since < 0.25 || el.hidden) return; since = 0;
      const a = ring.slice(0, Math.min(n, 240)).sort(), recent = a.reduce((s, v) => s + v, 0) / a.length, worst = a[Math.min(a.length - 1, Math.floor(a.length * 0.99))], r = renderer?.info.render;
      el.textContent = `${Math.round(1000 / recent)} FPS, low ${Math.round(1000 / worst)}${r ? `, ${r.calls} draws, ${Math.round(r.triangles / 1000)}k triangles` : ''}`;
    },
  };
}
