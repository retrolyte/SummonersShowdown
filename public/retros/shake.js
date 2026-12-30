// Camera shake. render() moves the camera, draws, and puts it back, so shake never drifts
// into your camera code. Players who ask their device for less motion get a fraction of it.
export function createShake({ decay = 3, distance = 0.35, roll = 0.02, calm } = {}) {
  calm ??= globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let amount = 0, time = 0;
  return {
    get amount() { return amount; },
    add(v) { amount = Math.min(1, Math.max(amount, calm ? v * 0.2 : v)); }, // 0.1 = tap, 0.3 = big hit, 1 = explosion
    update(dt) { time += dt; amount = Math.max(0, amount - decay * amount * dt - 0.05 * dt); },
    render(camera, drawScene) {
      if (amount < 0.002) return drawScene();
      const p = camera.position.clone(), q = camera.quaternion.clone(), t = time * 60;
      camera.translateX((Math.sin(t * 1.13) + Math.sin(t * 0.71 + 2)) * 0.5 * distance * amount);
      camera.translateY((Math.sin(t * 0.97 + 1) + Math.sin(t * 1.31 + 4)) * 0.5 * distance * amount);
      camera.rotateZ(Math.sin(t * 0.83 + 3) * roll * amount);
      try { drawScene(); } finally { camera.position.copy(p); camera.quaternion.copy(q); }
    },
  };
}
