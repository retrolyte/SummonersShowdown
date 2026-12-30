// Mouse buttons and mouse look for input.js. Games do not call this directly: pass `mouse: canvas` to createInput().
// If the browser refuses to capture the pointer, look still works: moving turns the view, and pushing
// the pointer to the edge of the window keeps it turning.
export function createMouse(area, { down, up, look, capturing, active, lost, view = globalThis, doc = document }) {
  let locked = false, free = false, want = false, releasing = false, touch = false, eat = false, timer = 0, edgeX = 0, edgeY = 0;
  const refused = () => { view.clearTimeout(timer); if (want && !locked && active()) free = true; };
  function request() {
    if (locked || touch) return;
    view.clearTimeout(timer); timer = view.setTimeout(refused, 1500); // some browsers never answer
    try { const p = area.requestPointerLock(); p?.catch?.(refused); } catch { refused(); }
  }
  function release() { view.clearTimeout(timer); free = false; edgeX = edgeY = 0; if (locked) { releasing = true; doc.exitPointerLock(); } }
  const edge = v => v < 0.08 ? (v - 0.08) / 0.08 : v > 0.92 ? (v - 0.92) / 0.08 : 0;

  const on = {
    // Phones send made-up mouse events after a tap. Remember what the last press really was and skip those.
    pointerdown(e) { touch = e.pointerType === 'touch'; eat = false; },
    mousedown(e) {
      if (touch) return; const code = `Mouse${e.button}`; eat = false;
      if (capturing()) { eat = true; e.preventDefault(); e.stopPropagation(); down(code); return; } // waiting to bind: this click does nothing else
      if (!area.contains(e.target)) return;
      if (e.button > 0) e.preventDefault();
      if (want && !locked && active()) request();
      down(code);
    },
    mouseup(e) { if (!touch) up(`Mouse${e.button}`); },
    // detail is 0 when a key or controller pressed the button, so those still work.
    click(e) { if (eat && e.detail) { e.preventDefault(); e.stopPropagation(); } },
    auxclick(e) { if (eat) { e.preventDefault(); e.stopPropagation(); } },
    contextmenu(e) { if (eat || area.contains(e.target)) e.preventDefault(); },
    mousemove(e) {
      if (touch || !(locked || free) || !active()) return;
      if (free) { edgeX = edge(e.clientX / view.innerWidth); edgeY = edge(e.clientY / view.innerHeight); }
      if (Math.abs(e.movementX) < 500 && Math.abs(e.movementY) < 500) look(e.movementX, -e.movementY); // bigger is a browser glitch
    },
  };
  function change() {
    const was = locked; locked = doc.pointerLockElement === area;
    if (locked) { view.clearTimeout(timer); free = false; edgeX = edgeY = 0; if (!active()) release(); }
    else if (was) { if (!releasing) lost(); releasing = false; }
  }
  for (const n in on) view.addEventListener(n, on[n], true);
  doc.addEventListener('pointerlockchange', change); doc.addEventListener('pointerlockerror', refused);

  return {
    get state() { return locked ? 'locked' : free ? 'free' : 'off'; },
    lock() { if (touch) return; want = true; if (active()) request(); },
    unlock() { want = false; release(); },
    pause: release,                          // a menu opened: give the pointer back
    resume() { if (want) request(); },
    poll(dt) { if (free && (edgeX || edgeY)) look(edgeX * 900 * dt, -edgeY * 500 * dt); },
    blur() { edgeX = edgeY = 0; },
    dispose() { release(); for (const n in on) view.removeEventListener(n, on[n], true); doc.removeEventListener('pointerlockchange', change); doc.removeEventListener('pointerlockerror', refused); },
  };
}
