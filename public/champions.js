// Gets champions ready before they are needed. Their shapes come finished from public/baked (see tools/bake.mjs), all six are
// loaded in the lobby, and a body that is no longer in use is kept for the next player who needs one.
import { bakery, unpack } from './retros/three/bakery.js';
import { pace, unseen } from './retros/three/cloth.js';
pace.light = true;
export const FILES = { viper: './hero.js', mire: './frog.js', ember: './witch.js', ivory: './ronin.js', crypt: './gunner.js', cinder: './magma.js' };
const kinds = {}, spare = Object.fromEntries(Object.keys(FILES).map(k => [k, []])), nap = () => new Promise(r => setTimeout(r, 0)); let line = Promise.resolve();
// one at a time, so the page never stops for long
export const load = name => kinds[name] ||= line = line.catch(() => { }).then(async () => { try { const r = await fetch(`./baked/${name}.bin`); if (!r.ok) throw new Error('no baked file'); unpack(await r.arrayBuffer()); bakery.skip = true; } catch (e) { console.warn(`${name} is carved from scratch:`, e.message); } try { return (await import(FILES[name])).Hero; } finally { bakery.skip = false; } }).catch(e => { delete kinds[name]; throw e; });
// calm() lets the cloth settle by running a second and a half ahead. Only the last step needs drawing
function make(Hero) { const h = new Hero(), him = h.him, calm = him.calm; him.calm = () => { unseen.on = true; try { calm.call(him); } finally { unseen.on = false; } for (const k in him.cloths) him.cloths[k].dress(); return him; }; return h; }
// warm: called with every new body, to get it onto the graphics card before it is first seen
export async function take(name, warm) { const Hero = await load(name); await nap(); let h = spare[name].pop(); if (!h) { h = make(Hero); warm?.(h); } h.kind = name; h.act = null; h.fall = 0; return h; }
export const give = h => { if (!h?.kind) return; h.g.removeFromParent(); h.act = null; h.fall = 0; if (spare[h.kind].length < 5) spare[h.kind].push(h); };
