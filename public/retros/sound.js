// Sound effects made from noise and tones: no files to load.
// A sound is a list of layers. Pitch slides from `from` to `to` (Hz) over `time` seconds.
//   { noise: 'lowpass' | 'bandpass' | 'highpass', from, to, time, vol, wait }
//   { tone: 'sine' | 'triangle' | 'square' | 'sawtooth', from, to, time, vol, wait }
import { clamp } from './math.js';

export const SOUNDS = {
  click: [{ tone: 'square', from: 520, to: 780, time: 0.07, vol: 0.1 }],
  back: [{ tone: 'square', from: 620, to: 380, time: 0.08, vol: 0.1 }],
  jump: [{ tone: 'triangle', from: 240, to: 620, time: 0.16, vol: 0.3 }],
  step: [{ noise: 'lowpass', from: 180, to: 60, time: 0.1, vol: 0.35 }],
  swing: [{ noise: 'bandpass', from: 1800, to: 900, time: 0.12, vol: 0.2 }],
  hit: [{ noise: 'lowpass', from: 2600, to: 600, time: 0.1, vol: 0.5 }, { tone: 'triangle', from: 210, to: 60, time: 0.12, vol: 0.5 }],
  bigHit: [{ noise: 'lowpass', from: 1100, to: 120, time: 0.35, vol: 0.8 }, { tone: 'sine', from: 140, to: 32, time: 0.4, vol: 0.9 }],
  block: [{ tone: 'square', from: 900, to: 500, time: 0.07, vol: 0.12 }, { noise: 'lowpass', from: 4000, to: 1500, time: 0.06, vol: 0.25 }],
  pickup: [{ tone: 'square', from: 440, to: 880, time: 0.1, vol: 0.14 }, { tone: 'square', from: 660, to: 1320, time: 0.16, vol: 0.12, wait: 0.08 }],
  shot: [{ noise: 'lowpass', from: 1800, to: 300, time: 0.12, vol: 0.4 }],
  boom: [{ noise: 'lowpass', from: 420, to: 40, time: 0.9, vol: 1 }, { tone: 'sine', from: 90, to: 26, time: 0.7, vol: 0.8 }],
};

export function createSound({ store, sounds = {}, volume = 0.6, maxVoices = 24 } = {}) {
  const bank = { ...SOUNDS, ...sounds }, last = {}; let ctx = null, out = null, noise = null, voices = 0;
  const levels = { master: clamp(store?.get('volume', volume) ?? volume), muted: store?.get('muted', false) === true };
  const gain = () => levels.muted ? 0 : levels.master;
  // Browsers only allow sound after a tap, click or key press. A controller button alone does not count.
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return;
    try {
      ctx = new AC(); out = ctx.createGain(); out.gain.value = gain(); const squash = ctx.createDynamicsCompressor(); out.connect(squash); squash.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
  }
  for (const n of ['pointerdown', 'keydown']) globalThis.addEventListener?.(n, unlock, true);
  globalThis.document?.addEventListener('visibilitychange', () => { if (ctx) (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); });
  const apply = () => out?.gain.setTargetAtTime(gain(), ctx.currentTime, 0.02);

  return {
    unlock, names: Object.keys(bank),
    get context() { return ctx; }, get output() { return out; }, // plug your own music or engine sound in here
    get volume() { return levels.master; }, set volume(v) { levels.master = clamp(v); store?.set('volume', levels.master); apply(); },
    get muted() { return levels.muted; }, set muted(v) { levels.muted = !!v; store?.set('muted', levels.muted); apply(); },
    // volume 0 to 1, pan -1 (left) to 1 (right), pitch 1 = normal. A little random pitch keeps repeats from sounding robotic.
    play(name, { volume = 1, pan = 0, pitch = 1, vary = 0.05 } = {}) {
      const layers = bank[name]; if (!layers) throw Error(`Unknown sound "${name}". Known: ${Object.keys(bank).join(', ')}`);
      if (!ctx || ctx.state !== 'running' || levels.muted) return; const now = ctx.currentTime;
      if (now - (last[name] ?? -1) < 0.03 || voices >= maxVoices) return; last[name] = now;
      const k = pitch * (1 + (Math.random() * 2 - 1) * vary), side = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (side.pan) side.pan.value = clamp(pan, -1, 1); side.connect(out);
      let open = layers.length;
      for (const l of layers) {
        const t = now + (l.wait ?? 0), end = t + l.time, g = ctx.createGain(), f = l.noise ? ctx.createBiquadFilter() : null, src = l.noise ? ctx.createBufferSource() : ctx.createOscillator();
        const freq = f ? f.frequency : src.frequency; freq.setValueAtTime(l.from * k, t); freq.exponentialRampToValueAtTime(Math.max(20, l.to * k), end);
        g.gain.setValueAtTime(Math.max(0.0011, l.vol * volume), t); g.gain.exponentialRampToValueAtTime(0.001, end);
        if (f) { src.buffer = noise; src.loop = true; f.type = l.noise; src.connect(f); f.connect(g); } else { src.type = l.tone; src.connect(g); }
        g.connect(side); voices++; src.onended = () => { voices--; if (--open === 0) side.disconnect(); }; f ? src.start(t, Math.random() * 0.5) : src.start(t); src.stop(end);
      }
    },
  };
}
