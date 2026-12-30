// Game loop with a fixed physics step, hit-stop and slow motion.
//   before(dt)       once per frame, real time. Read input and run menus here. Runs while paused.
//   step(dt)         game logic, always the same dt. Runs 0, 1 or several times per frame.
//   draw(dt, alpha)  once per frame. alpha (0 to 1) is how far you are between two steps.
export function createLoop({ before, step, draw, hz = 60, maxFrame = 0.1 } = {}) {
  const fixed = 1 / hz;
  let last = null, bank = 0, freeze = 0, slow = 1, slowLeft = 0, raf = 0, running = false;
  const loop = {
    paused: false,
    get frozen() { return freeze > 0; }, // true during hit-stop. Pass it to input.update().
    time: 0, // game time in seconds: stops when paused or frozen
    hitstop(seconds) { freeze = Math.max(freeze, seconds); },
    slowmo(scale, seconds) { slow = scale; slowLeft = seconds; },
    // Runs one frame by hand. start() calls it for you; tests call it directly.
    tick(ms) {
      const real = last == null ? 0 : Math.min(maxFrame, Math.max(0, (ms - last) / 1000));
      last = ms;
      before?.(real);
      if (!loop.paused) {
        let dt = real;
        if (freeze > 0) { const used = Math.min(freeze, dt); freeze -= used; dt -= used; }
        if (slowLeft > 0) { slowLeft -= dt; dt *= slow; }
        bank += dt;
        // The tiny margin stops rounding from skipping a step on an exact match.
        while (bank >= fixed - 1e-9 && !loop.paused) {
          bank = Math.max(0, bank - fixed); loop.time += fixed; step?.(fixed);
          if (freeze > 0) { bank = Math.min(bank, fixed * 0.999); break; }
        }
      }
      draw?.(real, Math.min(1, bank / fixed));
    },
    start() {
      if (running) return; running = true; last = null;
      const frame = ms => { if (!running) return; raf = requestAnimationFrame(frame); loop.tick(ms); };
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
  return loop;
}
