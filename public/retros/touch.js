// On-screen controls. You supply the HTML and look; these wire it to the input system.
// Give the elements `touch-action: none` in CSS or the browser will scroll instead.

// An analog stick. `el` is the touch area, `knob` (optional) is the part that moves.
export function touchStick(el, knob, input, axis, { radius = 46, dead = 0.18 } = {}) {
  let id = null, cx = 0, cy = 0;
  const move = e => {
    let x = (e.clientX - cx) / radius, y = (e.clientY - cy) / radius; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (knob) knob.style.transform = `translate(${x * radius}px,${y * radius}px)`;
    l < dead ? input.touchAxis(axis, 0, 0) : input.touchAxis(axis, x, -y);
  };
  el.addEventListener('pointerdown', e => {
    if (id !== null) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* already gone */ }
    const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; move(e);
  });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => {
    if (e.pointerId !== id) return; id = null; input.touchAxis(axis, 0, 0); if (knob) knob.style.transform = '';
  });
}

// Every element inside `root` with data-action="jump" becomes that button. It gets the class "on" while held.
export function touchButtons(root, input) {
  for (const b of root.querySelectorAll('[data-action]')) {
    let id = null; const a = b.dataset.action;
    b.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { b.setPointerCapture(id); } catch { /* already gone */ } b.classList.add('on'); input.touchAction(a, true); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; b.classList.remove('on'); input.touchAction(a, false); });
  }
  root.addEventListener('contextmenu', e => e.preventDefault());
}

// Drag anywhere on `el` to look around. Read it with input.takeLook(), the same as mouse look.
export function touchLook(el, input, { speed = 1.5 } = {}) {
  let id = null, x = 0, y = 0;
  el.addEventListener('pointerdown', e => { if (id !== null || e.pointerType === 'mouse') return; id = e.pointerId; x = e.clientX; y = e.clientY; try { el.setPointerCapture(id); } catch { /* already gone */ } });
  el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; input.touchLook((e.clientX - x) * speed, (y - e.clientY) * speed); x = e.clientX; y = e.clientY; });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, e => { if (e.pointerId === id) id = null; });
}
