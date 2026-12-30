// Music played live from oscillators and noise, that follows what is happening: from the score of The Bell and the Cage and
// The Bell and the Veil. Nothing to load. It goes through createSound()'s volume and mute, and slow motion muffles it.
//   const music = createMusic(sound);
//   each frame: music.update(mood, loop.rate, playing)    mood: a name from MOODS, or your own. rate: the game's speed, 1 or less
//   music.hush()           drop the drone at once, for a silence before something big
//   music.level(.5)        how loud, 0 to 1
// It starts once the sound has started, which browsers allow only after the player has pressed something. Until then update() does nothing.
//
// A mood says how loud the drone is (0 to 1), how fast (beats a minute), and what plays on each eighth note:
//   play(i, bar, at, p)   i: 0 to 15 through the bar, bar: 0 to 3, at: when (audio time).
//   p.drum(at, v)  p.tone(type, note, at, attack, volume, length, brightness, bend)  p.tick(at, pitch, volume, length)  p.chord: this bar's notes
// Notes are MIDI numbers: 60 is middle C. Change the key and the chords with createMusic(sound, { chords, riff }).
const HZ = n => 440 * 2 ** ((n - 69) / 12);
export const MOODS = {
  silent: { drone: 0 },
  drone: { drone: .05 },                                              // a low hum and nothing else
  still: { drone: .1, play(i, bar, at, p) { if (i === 0) for (const n of [50, 57, bar % 2 ? 60 : 62]) p.tone('triangle', n, at, 1.2, .03, 3.6, 900); } },
  calm: { drone: .22, play(i, bar, at, p) { if (i === 0) for (const n of [50, 57, bar % 2 ? 60 : 62]) p.tone('triangle', n, at, 1.2, .05, 3.6, 900); } },
  dread: { drone: .35, play(i, bar, at, p) { if (i % 8 === 0) p.drum(at, .55); if (i === 0) for (const n of p.chord) p.tone('sawtooth', n, at, .7, .03, 2.4, 500); } },
  breath: { drone: .3, play(i, bar, at, p) { if (i % 8 === 0) { p.tone('sine', 31, at, .01, .7, .2, 200, .7); p.tone('sine', 30, at + .17, .01, .5, .25, 200, .7); } } }, // a heartbeat
  fight: { drone: .85, play: (i, bar, at, p) => battle(i, at, p, .8, false) },
  hunt: { drone: 1, tempo: 152, play: (i, bar, at, p) => battle(i, at, p, 1, true) },
  charge: { drone: 1.1, tempo: 152, play: (i, bar, at, p) => battle(i, at, p, 1, true) },
};
function battle(i, at, p, k, hard) {
  if ([0, 3, 6, 8, 11, 14].includes(i)) p.drum(at, (i % 8 ? .42 : .8) * k); if (hard && i % 2) p.drum(at, .22);
  p.tone('sawtooth', p.chord[0] + 12 + p.riff[i], at, .008, .075 * k, .13, 900 + 700 * k); if (i % 4 === 2) p.tick(at, 5200, .05 * k, .05);
  if (i === 0) for (const n of p.chord) { p.tone('sawtooth', n + 12, at, .08, .038 * k, 1.7, 1300); p.tone('sawtooth', n + 12.1, at, .08, .034 * k, 1.7, 1100); }
  if (hard && i % 8 === 0) { p.tone('square', p.chord[0], at, .03, .06, .9, 420); p.tone('sawtooth', p.chord[3] + 24, at, .2, .022, 1.1, 2400); }
}

export function createMusic(sound, { moods = MOODS, chords = [[38, 45, 50, 53], [38, 45, 50, 53], [34, 41, 50, 53], [36, 43, 48, 52]], riff = [0, 0, 12, 0, 3, 0, 7, 0, 0, 0, 12, 0, 8, 7, 3, 0], drone = [26, 26, 38, 45], tempo = 132, room = .32 } = {}) {
  let c = null, out, low, noise, hum = [], next = 0, beat = 0, mood = null, slow = 1, loud = .5;
  const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const p = {
    chord: chords[0], riff,
    tone(type, n, t, a, v, d, cut, bend = 1) { const f = HZ(n), o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + d * .6); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); l.connect(g); g.connect(low); env(g, t, a, v, d); o.start(t); o.stop(t + a + d + .05); },
    tick(t, f, v, d, q = 1, type = 'bandpass') { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); g.connect(low); env(g, t, .003, v, d); s.start(t, Math.random()); s.stop(t + d + .1); },
    drum(t, v) { p.tone('sine', 43, t, .004, v, .5, 400, .36); p.tick(t, 140, v * .7, .22, .8, 'lowpass'); p.tick(t, 1500, v * .1, .06); },
  };
  function boot() {
    c = sound?.context; if (!c || c.state !== 'running') { c = null; return false; }
    try {
      noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      out = c.createGain(); out.gain.value = 0; low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 9000; low.connect(out); out.connect(sound.output);
      // a big stone room: a tail of fading noise
      if (room > 0) { const ir = c.createBuffer(2, c.sampleRate * 3.2, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 3.2; } const rv = c.createConvolver(), rg = c.createGain(); rv.buffer = ir; rg.gain.value = room; low.connect(rv); rv.connect(rg); rg.connect(out); }
      drone.forEach((n, i) => { const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = HZ(n); o.detune.value = [-6, 7, 3, -4][i % 4]; l.type = 'lowpass'; l.frequency.value = 190; g.gain.value = 0; o.connect(l); l.connect(g); g.connect(low); o.start(); hum.push({ g: g.gain, l: l.frequency, v: [.16, .16, .07, .045][i % 4] }); });
      next = c.currentTime + .1; return true;
    } catch { c = null; return false; }
  }
  return {
    get mood() { return mood; },
    level(v) { loud = Math.max(0, Math.min(1, v)) * .5; },
    hush() { if (c) for (const d of hum) d.g.setTargetAtTime(0, c.currentTime, .1); },
    update(name, rate = 1, playing = true) {
      if (!c && !boot()) return; const t = c.currentTime, M = moods[name] || moods.silent || { drone: 0 };
      slow += ((rate < .6 ? 0 : 1) - slow) * .2; out.gain.setTargetAtTime(playing ? loud : 0, t, .12); low.frequency.setTargetAtTime(260 + 9000 * slow * slow, t, .05);
      if (name !== mood) { mood = name; beat = Math.ceil(beat / 8) * 8; } // a new mood comes in on the next half bar
      const L = M.drone || 0; for (const d of hum) { d.g.setTargetAtTime(playing ? d.v * (L ? .5 + L * .6 : 0) : 0, t, .8); d.l.setTargetAtTime(150 + 320 * L, t, 1.2); }
      if (next < t - .5) next = t + .05; const step = 60 / (M.tempo || tempo) / 2;
      while (next < t + .22) { const i = beat % 16, bar = (beat / 16 | 0) % 4; p.chord = chords[bar % chords.length]; if (playing && M.play) M.play(i, bar, next, p); beat++; next += step; }
    },
  };
}
