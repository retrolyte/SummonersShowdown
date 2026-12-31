// Ready-made shapes. Carving a champion takes seconds, so tools/bake.mjs does it once and keeps the finished points in
// public/baked. When a champion's file is loaded here, clay() and Figure use it and skip the carving.
// Without a file everything still works, only slowly.
import * as T from 'three';
// sets: finished shapes by the figure's seed. skip: true while a champion's code is loading and its shapes are already here
export const bakery = { sets: {}, skip: false };
const TYPE = { u8: Uint8Array, u16: Uint16Array, u32: Uint32Array };
// how each list of numbers is kept: whole numbers as they are, everything else in 256 or 65536 even steps
const FINE = { position: 'u16', home: 'u16', normal: 'u16', mark: 'u16', paint: 'u16', edge: 'u16' };
export function pack(seed, pieces) {
  const parts = []; let at = 0; const put = a => { const pad = (4 - at % 4) % 4; if (pad) { parts.push(new Uint8Array(pad)); at += pad; } const from = at; parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); at += a.byteLength; return from; };
  const list = pieces.map(({ name, index, attrs }) => { const n = attrs.position.array.length / 3, I = n > 65535 ? new Uint32Array(index) : new Uint16Array(index), o = { name, n, tris: [put(I), I.length, n > 65535 ? 'u32' : 'u16'], attrs: {} };
    for (const [k, { array: a, size }] of Object.entries(attrs)) { const lo = Array(size).fill(Infinity), hi = Array(size).fill(-Infinity); let whole = true; for (let i = 0; i < a.length; i++) { const c = i % size; if (a[i] < lo[c]) lo[c] = a[i]; if (a[i] > hi[c]) hi[c] = a[i]; if (a[i] !== Math.round(a[i]) || a[i] < 0) whole = false; }
      if (lo.every((v, c) => v === hi[c])) { o.attrs[k] = { size, same: lo }; continue; } const most = Math.max(...hi), type = whole ? most < 256 ? 'u8' : 'u16' : FINE[k] || 'u8', steps = type === 'u8' ? 255 : 65535, q = new TYPE[type](a.length); for (let i = 0; i < a.length; i++) { const c = i % size; q[i] = whole ? a[i] : hi[c] > lo[c] ? Math.round((a[i] - lo[c]) / (hi[c] - lo[c]) * steps) : 0; } o.attrs[k] = { size, type, at: put(q), ...(whole ? {} : { lo, hi }) }; }
    return o; });
  let head = new TextEncoder().encode(JSON.stringify({ seed, list })); const pad = (4 - (head.length + 4) % 4) % 4; head = Uint8Array.from([...head, ...Array(pad).fill(32)]); const out = new Uint8Array(4 + head.length + at); new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); let p = 4 + head.length; for (const b of parts) { out.set(b, p); p += b.length; } return out;
}
export function unpack(buffer) {
  const n = new DataView(buffer).getUint32(0, true), { seed, list } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n, shapes = {};
  for (const { name, n: count, tris: [at, len, type], attrs } of list) { const g = shapes[name] = { index: new T.BufferAttribute(new TYPE[type](buffer, base + at, len), 1), attrs: {} };
    for (const [k, { size, type, at, lo, hi, same }] of Object.entries(attrs)) { const a = new Float32Array(count * size); if (same) for (let i = 0; i < a.length; i++) a[i] = same[i % size]; else { const q = new TYPE[type](buffer, base + at, a.length), steps = type === 'u8' ? 255 : 65535; if (!lo) a.set(q); else { const w = lo.map((v, c) => (hi[c] - v) / steps); for (let i = 0; i < a.length; i++) { const c = i % size; a[i] = lo[c] + q[i] * w[c]; } } } g.attrs[k] = new T.BufferAttribute(a, size); } }
  // a geometry of its own for each figure, over the same numbers, so ten of one champion cost the memory of one
  return bakery.sets[seed] = { has: name => name in shapes, geo(name) { const s = shapes[name], g = new T.BufferGeometry(); g.setIndex(s.index); for (const k in s.attrs) g.setAttribute(k, s.attrs[k]); return g; } };
}
