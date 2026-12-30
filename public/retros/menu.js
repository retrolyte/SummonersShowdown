// Makes any HTML menu work on a controller and arrow keys. Write normal buttons and sliders.
//   menu.open(el, { back })  show el, send controls to it. back() runs on B, Escape, the controller's Menu button,
//                            or whatever the player has bound to the pause action. Without back() the menu stays open.
//   menu.close()             hide it and return to the menu under it, or to the game.
//   menu.update(dt)          once per frame, right after input.update().
// The selected element gets the class "sel", so style .sel clearly.
const CAN_FOCUS = 'button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])';
const center = r => [r.left + r.width / 2, r.top + r.height / 2];

export function createMenu(input, { onMove, onSelect, onBack, pauseAction = 'pause', doc = document } = {}) {
  const stack = []; let sel = null, at = null, dir = '', wait = 0;
  const top = () => stack[stack.length - 1];
  const items = () => top() ? [...top().el.querySelectorAll(CAN_FOCUS)].filter(e => !e.disabled && e.getClientRects().length) : [];
  function select(e) {
    if (sel !== e) sel?.classList.remove('sel');
    sel = e ?? null; if (!e) return; e.classList.add('sel'); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); at = center(e.getBoundingClientRect());
  }
  // Menus often redraw after a press. If the selected button is gone, take whatever now sits closest to it.
  function settle() {
    const l = items(); if (!l.length) return false; if (l.includes(sel)) return true;
    const far = e => { const p = center(e.getBoundingClientRect()); return Math.hypot(p[0] - at[0], p[1] - at[1]); };
    select(at ? l.reduce((a, b) => far(b) < far(a) ? b : a) : top().el.querySelector('[data-first]') ?? l[0]); return true;
  }
  function move(d) {
    if (!settle()) return;
    if (sel.type === 'range' && (d === 'left' || d === 'right')) {
      const v = sel.value; d === 'right' ? sel.stepUp() : sel.stepDown();
      if (sel.value !== v) { sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); onMove?.(); } return;
    }
    const c = sel.getBoundingClientRect(), [x, y] = center(c), side = d === 'left' || d === 'right', sign = d === 'left' || d === 'up' ? -1 : 1; let best = null, score = Infinity;
    for (const e of items()) {
      if (e === sel) continue; const r = e.getBoundingClientRect(), p = center(r), along = (side ? p[0] - x : p[1] - y) * sign; if (along < 4) continue;
      const gap = side ? Math.max(0, r.top - c.bottom, c.top - r.bottom) : Math.max(0, r.left - c.right, c.left - r.right); if (side && gap > 0) continue;
      const s = along + gap * 3 + Math.abs(side ? p[1] - y : p[0] - x) * 0.3; if (s < score) { score = s; best = e; }
    }
    if (best) { select(best); onMove?.(); }
  }
  const back = () => { if (top()?.back) { onBack?.(); top().back(); } };
  const onKey = e => {
    if (!top() || input.listening || e.defaultPrevented) return;
    if (e.code === 'Escape') { if (!e.repeat) { e.preventDefault(); back(); } return; }
    if (!e.code.startsWith('Arrow')) return;
    const t = e.target, d = e.code.slice(5).toLowerCase();
    if (t?.matches?.('textarea,select,input:not([type=range]):not([type=checkbox]):not([type=radio])')) return;
    if (t?.type === 'range' && (d === 'left' || d === 'right')) return; // the browser already moves sliders
    e.preventDefault(); move(d);
  };
  const onFocus = e => { if (top()?.el.contains(e.target) && e.target !== sel && e.target.matches(CAN_FOCUS)) { sel?.classList.remove('sel'); sel = e.target; sel.classList.add('sel'); at = center(sel.getBoundingClientRect()); } };
  doc.addEventListener('keydown', onKey); doc.addEventListener('focusin', onFocus);

  return {
    get isOpen() { return stack.length > 0; },
    open(el, { back } = {}) {
      if (top()) { top().sel = sel; top().el.hidden = true; }
      stack.push({ el, back }); el.hidden = false; input.setMode('menu'); sel?.classList.remove('sel'); sel = at = null; settle();
    },
    close() {
      const m = stack.pop(); if (!m) return; m.el.hidden = true; sel?.classList.remove('sel'); sel = at = null;
      if (top()) { top().el.hidden = false; if (items().includes(top().sel)) select(top().sel); else settle(); } else { doc.activeElement?.blur?.(); input.setMode('game'); }
    },
    closeAll() { while (stack.length) this.close(); },
    update(dt) {
      if (!top() || input.listening) { dir = ''; return; }
      if (!sel?.isConnected || !sel.getClientRects().length) settle(); // the menu was redrawn: keep something selected
      const s = input.stick(0), d = input.padHeld(12) ? 'up' : input.padHeld(13) ? 'down' : input.padHeld(14) ? 'left' : input.padHeld(15) ? 'right'
        : Math.max(Math.abs(s.x), Math.abs(s.y)) < 0.5 ? '' : Math.abs(s.x) > Math.abs(s.y) ? (s.x < 0 ? 'left' : 'right') : s.y > 0 ? 'up' : 'down';
      if (d !== dir) { dir = d; wait = 0.35; if (d) move(d); } else if (d && (wait -= dt) <= 0) { wait = 0.1; move(d); }
      if (input.padEdge(0) && settle()) { onSelect?.(); sel.click(); } else if (input.padEdge(1) || input.padEdge(9) || input.menuPressed(pauseAction)) back();
    },
    dispose() { doc.removeEventListener('keydown', onKey); doc.removeEventListener('focusin', onFocus); },
  };
}
