// One place for controller, keyboard, mouse and touch. The game asks about actions ("jump"),
// never about keys or buttons, so rebinding and new devices need no game code.
//
// Call input.update(loop.frozen) once per frame, before game logic. Then:
//   held(a)      is it down
//   pressed(a)   went down this frame        (use in per-frame code)
//   take(a, s)   went down in the last s seconds, and nobody has used it yet
//                (use in step(): it cannot be missed or counted twice, and it gives input buffering)
//   released(a)  went up this frame
//   value(a)     0 to 1, for triggers
//   axis(name)   { x, y }, length at most 1, y is up. A speed: multiply it by dt.
//   takeLook()   { x, y } moved by mouse or touch drag since you last asked, y is up.
//                A distance: never multiply it by dt.
import { clamp } from './math.js';
import { createMouse } from './mouse.js';

const PAD_NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Guide'],
  ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'PS'],
};
const DIRS = ['up', 'down', 'left', 'right'], PAD_DIRS = { up: 12, down: 13, left: 14, right: 15 };
const RESERVED = new Set(['Escape', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu']);
const MENU_KEYS = /^(Escape|Enter|NumpadEnter|Space|Tab|Arrow\w+)$/; // these already do something in a menu
const MOUSE_NAMES = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click' };
const typing = t => !!t?.closest?.('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select,[contenteditable=""],[contenteditable=true]');
const DEFAULTS = { deadzone: 0.16, rumble: 1, swapSticks: false, lookSpeed: 1 };

export function createInput({ actions = {}, axes = {}, store, mouse: area, target = globalThis, getPads, clock = () => performance.now() / 1000 } = {}) {
  getPads ??= () => { try { return [...(navigator.getGamepads?.() ?? [])]; } catch { return []; } };

  // Each axis direction is an ordinary action ("move.up"), so it can be rebound like any other.
  const defs = {};
  for (const [name, a] of Object.entries(actions)) defs[name] = { label: a.label ?? name, keys: a.keys ?? [], pad: a.pad ?? [] };
  for (const [name, a] of Object.entries(axes)) for (const d of DIRS) if (a.keys?.[d] || a.dpad) {
    defs[`${name}.${d}`] = { label: `${a.label ?? name} ${d}`, keys: a.keys?.[d] ?? [], pad: a.dpad ? [PAD_DIRS[d]] : [] };
  }
  const names = Object.keys(defs), fresh = () => Object.fromEntries(names.map(n => [n, { key: [...defs[n].keys], pad: [...defs[n].pad] }]));

  // Saved controls are checked field by field: an old or damaged save never breaks the game.
  const settings = { ...DEFAULTS }; let binds = fresh();
  const saved = store?.get('controls');
  if (saved) {
    for (const k in DEFAULTS) if (typeof saved.settings?.[k] === typeof DEFAULTS[k]) settings[k] = saved.settings[k];
    for (const n of names) {
      const b = saved.binds?.[n];
      if (Array.isArray(b?.key) && b.key.every(c => typeof c === 'string')) binds[n].key = b.key;
      if (Array.isArray(b?.pad) && b.pad.every(c => Number.isInteger(c) && c >= 0)) binds[n].pad = b.pad;
    }
  }

  const keys = new Set(), keyTaps = new Set(), touch = new Set(), touchTaps = new Set(), touchAxes = {};
  let menuTaps = new Set();
  const swallow = new Set(), muted = new Set(); // held when a menu closed: ignored until let go, so "select" is not also "jump"
  const state = Object.fromEntries(names.map(n => [n, { held: false, pressed: false, released: false, value: 0, at: -Infinity }]));
  let pad = null, padNow = [], padOld = [], device = 'key', mode = 'game', listening = null, layout = null;
  let age = 0, lastClock = clock(); // the clock for take(): it stands still during hit-stop, so presses made then are kept
  let lookX = 0, lookY = 0;
  const deviceFns = new Set(), padFns = new Set(), lostFns = new Set();
  globalThis.navigator?.keyboard?.getLayoutMap?.().then(m => { layout = m; }, () => {});

  const check = n => { if (!state[n]) throw Error(`Unknown action "${n}". Known: ${names.join(', ')}`); return state[n]; };
  const setDevice = d => { if (d !== device) { device = d; for (const f of deviceFns) f(d); } };
  const save = () => store?.set('controls', { settings, binds });
  const clear = () => { lookX = lookY = 0; mouse?.blur(); keys.clear(); keyTaps.clear(); touch.clear(); touchTaps.clear(); for (const k in touchAxes) delete touchAxes[k]; for (const n of names) state[n].at = -Infinity; };
  const muteHeld = () => { for (const k of keys) muted.add('k' + k); padNow.forEach((v, i) => v > 0.4 && muted.add('p' + i)); for (const t of touch) muted.add('t' + t); };

  const bound = code => names.some(n => binds[n].key.includes(code));
  const onDown = e => {
    if (listening) { e.preventDefault(); if (!e.repeat) { swallow.add(e.code); listening.key(e.code); } return; }
    if (e.repeat && swallow.has(e.code)) { e.preventDefault(); return; } // still holding the key that was just bound
    if (typing(e.target)) return;
    if (e.metaKey || e.ctrlKey && !e.code.startsWith('Control') && !bound('ControlLeft') && !bound('ControlRight')) return; // leave browser shortcuts alone
    setDevice('key');
    if (mode === 'game' && bound(e.code)) e.preventDefault();
    if (!e.repeat) press(e.code);
  };
  const press = code => { keys.add(code); keyTaps.add(code); if (mode !== 'game') muted.add('k' + code); };
  const lift = code => { swallow.delete(code); keys.delete(code); muted.delete('k' + code); };
  const onUp = e => lift(e.code);
  const onBlur = () => { clear(); muted.clear(); swallow.clear(); listening?.finish({ ok: false, reason: 'cancelled' }); };
  // Capture phase: input sees every key before menus and buttons react to it.
  target.addEventListener?.('keydown', onDown, true); target.addEventListener?.('keyup', onUp, true); target.addEventListener?.('blur', onBlur);

  // Mouse buttons are keys named Mouse0 (left), Mouse1 (middle) and Mouse2 (right).
  const mouse = area ? createMouse(area, {
    down: code => { if (listening) listening.key(code); else { setDevice('key'); press(code); } }, up: lift,
    look: (x, y) => { lookX += x; lookY += y; },
    capturing: () => listening?.kind === 'key', active: () => mode === 'game' && !listening,
    lost: () => { for (const f of lostFns) f(); },
  }) : null;

  function pollPad() {
    const list = getPads().filter(g => g && g.connected !== false), val = b => typeof b === 'number' ? b : b?.value || (b?.pressed ? 1 : 0);
    const busy = g => g.buttons.some(b => val(b) > 0.4) || g.axes.slice(0, 4).some(a => Math.abs(a) > 0.5);
    // Stay with the current controller while it is in use; otherwise follow whichever one is being used.
    const mine = pad && list.find(g => g.index === pad.index), g = mine && busy(mine) ? mine : list.find(busy) ?? mine ?? list[0] ?? null;
    const changed = g?.index !== pad?.index, was = !!pad;
    pad = g; padOld = padNow; padNow = g ? g.buttons.map(val) : [];
    if (changed) {
      for (const m of [...muted]) if (m[0] === 'p') muted.delete(m);
      padNow.forEach((v, i) => v > 0.4 && muted.add('p' + i)); padOld = padNow; // the press that woke the controller does nothing else
    }
    for (const m of [...muted]) if (m[0] === 'p' && !(padNow[+m.slice(1)] > 0.4)) muted.delete(m);
    if (g && busy(g)) setDevice('pad');
    if (was !== !!g) { if (!g && device === 'pad') setDevice('key'); for (const f of padFns) f(!!g); }
  }

  const stick = i => {
    const n = settings.swapSticks ? 1 - i : i, x = pad?.axes[n * 2] || 0, y = -(pad?.axes[n * 2 + 1] || 0), l = Math.hypot(x, y), dz = settings.deadzone;
    if (l <= dz) return { x: 0, y: 0 };
    const k = Math.min(1, (l - dz) / (0.95 - dz)) / l; return { x: x * k, y: y * k };
  };

  const input = {
    settings, actions: names,
    get device() { return device; },      // 'key', 'pad' or 'touch': whatever was used last
    get mode() { return mode; },
    get padConnected() { return !!pad; },
    get listening() { return listening?.action ?? null; },
    label: n => { check(n); return defs[n].label; },

    update(frozen = false) {
      const now = clock(); mouse?.poll(Math.min(0.1, now - lastClock)); if (!frozen) age += now - lastClock; lastClock = now;
      pollPad(); menuTaps = new Set(keyTaps);
      if (listening) { listening.poll(); keyTaps.clear(); touchTaps.clear(); }
      const live = mode === 'game' && !listening;
      for (const n of names) {
        const s = state[n], b = binds[n], was = s.held;
        let v = 0, tap = false;
        if (live) {
          for (const c of b.key) if (!muted.has('k' + c)) { if (keys.has(c)) v = 1; if (keyTaps.has(c)) tap = true; }
          for (const c of b.pad) if (!muted.has('p' + c)) { v = Math.max(v, padNow[c] || 0); if (padNow[c] > 0.4 && !(padOld[c] > 0.4)) tap = true; }
          if (!muted.has('t' + n)) { if (touch.has(n)) v = 1; if (touchTaps.has(n)) tap = true; }
        }
        s.held = v > 0.4 || tap; s.value = tap ? Math.max(v, 0.41) : v;
        s.pressed = live && (tap || s.held && !was); s.released = was && !s.held;
        if (s.pressed) s.at = age;
      }
      keyTaps.clear(); touchTaps.clear();
    },

    held: n => check(n).held,
    pressed: n => check(n).pressed,
    released: n => check(n).released,
    value: n => check(n).value,
    take(n, within = 0.15) { const s = check(n); if (age - s.at > within) return false; s.at = -Infinity; return true; },
    axis(name) {
      const a = axes[name]; if (!a) throw Error(`Unknown axis "${name}". Known: ${Object.keys(axes).join(', ')}`);
      if (mode !== 'game' || listening) return { x: 0, y: 0 };
      const v = d => state[`${name}.${d}`]?.value ?? 0, s = a.stick === 'left' ? stick(0) : a.stick === 'right' ? stick(1) : { x: 0, y: 0 }, t = touchAxes[name];
      const x = v('right') - v('left') + s.x + (t?.x ?? 0), y = v('up') - v('down') + s.y + (t?.y ?? 0), l = Math.max(1, Math.hypot(x, y));
      return { x: x / l, y: y / l };
    },

    takeLook() { const v = { x: lookX * settings.lookSpeed, y: lookY * settings.lookSpeed }; lookX = lookY = 0; return v; },
    // Capture the pointer for mouse look. Call it from a click. Opening a menu lets go, closing it captures again.
    lock: () => mouse?.lock(),
    unlock: () => mouse?.unlock(),
    get mouseState() { return mouse?.state ?? 'off'; }, // 'locked', 'free' (capture was refused, look still works) or 'off'
    onLockLost(f) { lostFns.add(f); return () => lostFns.delete(f); }, // the player pressed Escape: open your pause menu

    // 'menu' turns every action off. menu.js switches this for you.
    setMode(m) { if (m === mode) return; mode = m; muteHeld(); keyTaps.clear(); touchTaps.clear(); lookX = lookY = 0; for (const n of names) state[n].at = -Infinity; m === 'game' ? mouse?.resume() : mouse?.pause(); },

    // Used by touch.js
    touchAction(n, down) { check(n); if (down) { setDevice('touch'); touch.add(n); touchTaps.add(n); } else { touch.delete(n); muted.delete('t' + n); } },
    touchAxis(name, x, y) { if (x || y) setDevice('touch'); touchAxes[name] = { x, y }; },
    touchLook(x, y) { setDevice('touch'); if (mode === 'game') { lookX += x; lookY += y; } },

    // For menu.js. padEdge is true only on the frame a button goes down, and not for a press that just bound something.
    padEdge: i => padNow[i] > 0.4 && !(padOld[i] > 0.4) && !listening && !muted.has('p' + i),
    // Was this action's own key or button pressed, even though a menu is open?
    menuPressed: n => !listening && !!binds[n] && (binds[n].key.some(c => menuTaps.has(c) && !MENU_KEYS.test(c)) || binds[n].pad.some(c => input.padEdge(c))),
    padHeld: i => padNow[i] > 0.4,
    stick,

    rumble(strength, ms = 100) {
      if (device !== 'pad' || !settings.rumble) return; const v = clamp(strength * settings.rumble);
      try { pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: v, weakMagnitude: v * 0.7 })?.catch?.(() => {}); } catch { /* no motor */ }
    },

    // Wait for the player to press something, then bind it.
    // Resolves { ok: true, code, swapped }, or { ok: false, reason } with reason 'cancelled', 'timeout', 'no-controller'
    // or 'in-use' (see bind).
    listen(action, kind = 'key', seconds = 5) {
      check(action); listening?.finish({ ok: false, reason: 'cancelled' });
      if (kind === 'pad' && !pad) return Promise.resolve({ ok: false, reason: 'no-controller' });
      return new Promise(resolve => {
        const end = clock() + seconds; let armed = false;
        const finish = r => { listening = null; muteHeld(); resolve(r); };
        const done = code => finish(input.bind(action, kind, code));
        listening = {
          action, kind, finish,
          key(code) { keys.add(code); if (code === 'Escape') finish({ ok: false, reason: 'cancelled' }); else if (kind === 'key' && !RESERVED.has(code)) done(code); },
          poll() {
            if (clock() >= end) return finish({ ok: false, reason: 'timeout' });
            if (!armed) { armed = !padNow.some(v => v > 0.4); return; } // let go of the button that opened this first
            const i = padNow.findIndex((v, j) => v > 0.4 && !(padOld[j] > 0.4)); if (i < 0) return;
            if (kind === 'pad') done(i); else if (i === 1) finish({ ok: false, reason: 'cancelled' });
          },
        };
      });
    },
    cancelListen() { listening?.finish({ ok: false, reason: 'cancelled' }); },

    // Bind one key or button. If another action had it, that action gets the old one: { ok: true, code, swapped: name or null }.
    // If there is no old one to give and the other action would be left with nothing, nothing changes:
    // { ok: false, reason: 'in-use', code, owner: name }.
    bind(action, kind, code) {
      check(action); const old = binds[action][kind][0]; let swapped = null;
      const owner = old === undefined && names.find(n => n !== action && binds[n][kind].length && binds[n][kind].every(c => c === code));
      if (owner) return { ok: false, reason: 'in-use', code, owner };
      for (const n of names) if (n !== action && binds[n][kind].includes(code)) {
        swapped ??= n;
        binds[n][kind] = [...new Set(binds[n][kind].map(c => c === code ? old : c).filter(c => c !== undefined))];
      }
      binds[action][kind] = [code]; save(); return { ok: true, code, swapped };
    },
    resetBinds() { binds = fresh(); save(); },
    set(name, value) { if (!(name in DEFAULTS)) throw Error(`Unknown input setting "${name}"`); settings[name] = value; save(); },

    // What to print for an action on the current device, such as "Space" or "Cross".
    prompt(action, kind = device === 'pad' ? 'pad' : 'key') {
      check(action); const c = binds[action][kind][0]; if (c === undefined) return 'None';
      if (kind === 'pad') return PAD_NAMES[/054c|playstation|dualsense|dualshock/i.test(pad?.id ?? '') ? 'ps' : 'xbox'][c] ?? `Button ${c + 1}`;
      if (c.startsWith('Mouse')) return MOUSE_NAMES[c] ?? `Mouse ${+c.slice(5) + 1}`;
      const l = layout?.get(c); if (l?.trim()) return l.length === 1 ? l.toUpperCase() : l;
      return c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/^Arrow/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    },

    onDevice(f) { deviceFns.add(f); return () => deviceFns.delete(f); },
    onPad(f) { padFns.add(f); return () => padFns.delete(f); },
    dispose() { target.removeEventListener?.('keydown', onDown, true); target.removeEventListener?.('keyup', onUp, true); target.removeEventListener?.('blur', onBlur); mouse?.dispose(); deviceFns.clear(); padFns.clear(); lostFns.clear(); },
  };
  return input;
}
