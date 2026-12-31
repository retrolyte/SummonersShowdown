// Minions: when they come, where they walk and who they hit. The server runs this for online games and the browser runs the
// same file for practice. No drawing here. Distances are world units.
import { clear, free, nearestFree, path } from './nav.js';
import { GOLD } from './store.js';
const { min, max, hypot, atan2, random, round } = Math, dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const MOBS = [
  { kind: 'melee', name: 'Golemling', hp: 460, dmg: 13, every: 1, range: 1.9, r: 1, ar: 10, speed: 9.4, gold: 26, tall: 4 },
  { kind: 'caster', name: 'Shardling', hp: 290, dmg: 22, every: 1.5, range: 11.5, r: .9, ar: 0, speed: 9.4, gold: 20, tall: 4.2 },
  { kind: 'brute', name: 'Brute', hp: 1050, dmg: 40, every: 1.6, range: 2.6, r: 1.6, ar: 30, speed: 9, gold: 60, tall: 6.4 },
];
export const WAVES = { first: 20, every: 30, melee: 3, casters: 2, bruteEvery: 3, hp: .045, dmg: .035, most: 40, towers: 1.8 }; // hp, dmg: growth a minute. towers: how much harder a tower's shot is on a minion
export const MOB = 1e6; // a minion's number among the people a tower can shoot at starts here
// the way one lane runs, from Blue's side to Red's, in small steps. The other lane and the other team are mirror images
const WAY = (() => { const at = [[17, -92], [37, -81], [51, -61], [56.5, -41], [50, -22], [45.5, 0], [50, 22], [56.5, 41], [51, 61], [37, 81], [20, 92]], out = []; let [x, z] = at[0]; for (const p of at.slice(1)) for (const [a, b] of path(x, z, ...p)) { const n = max(1, round(hypot(a - x, b - z) / 2)); for (let i = 1; i <= n; i++) out.push([x + (a - x) * i / n, z + (b - z) * i / n]); [x, z] = [a, b]; } return out; })();
const wayFor = (team, lane) => WAY.map(([x, z]) => [x * lane, team ? -z : z]), WAYS = [0, 1].map(t => ({ 1: wayFor(t, 1), [-1]: wayFor(t, -1) }));

export function createWaves() {
  const w = { list: [], clock: 0, n: 0, hits: [], paid: [] }; let next = 1, people = [], later = [];
  const add = (team, lane, k, back, side) => { const K = MOBS[k], m = w.clock / 60, hp = round(K.hp * (1 + WAVES.hp * m)), way = WAYS[team][lane], [x, z] = nearestFree(way[0][0] + side, way[0][1] + (team ? 1 : -1) * back); w.list.push({ ...K, kind: 'mob', sort: K.kind, k, id: next++, team, lane, side, x, z, yaw: team ? Math.PI : 0, hp, max: hp, dmg: K.dmg * (1 + WAVES.dmg * m), i: 0, wait: random() * .4, look: random() * .3, foe: null, stun: 0, slow: 0, by: .4, root: 0, fly: null, way: null, re: 0, still: 0 }); };
  function wave(siege) { w.n++; for (const team of [0, 1]) { if (w.list.filter(m => m.team === team).length >= WAVES.most) continue; const open = siege.standing(1 - team, 'guardian') === 0; for (const lane of [1, -1]) { if (open || w.n % WAVES.bruteEvery === 0) add(team, lane, 2, 0, 0); for (let i = 0; i < WAVES.melee; i++) add(team, lane, 0, 1.5, (i - 1) * 2.1); for (let i = 0; i < WAVES.casters; i++) add(team, lane, 1, 4, (i - .5) * 2.6); } } }
  w.get = id => w.list.find(m => m.id === id);
  // v is after armor. by: { id, team } of a player, or nothing
  w.hurt = (m, v, by) => { if (!m || !(m.hp > 0) || !(v > 0) || by && by.team === m.team) return 0; const took = min(m.hp, v); m.hp -= took; if (m.hp > .01) return took; m.hp = 0; if (by?.id) { w.paid.push({ to: by.id, v: m.gold, m: m.id }); for (const p of people) if (p.team === by.team && p.id !== by.id && p.ok && dist(p, m) < GOLD.near) w.paid.push({ to: p.id, v: round(m.gold * GOLD.share), m: m.id }); } return took; };
  // what a player did to minions: h [id, damage], s [id, 'stun' | 'slow' | 'root', seconds, how much], t [id, x, z, seconds]. room: how much damage they may still do. Gives what was used
  w.obey = (p, by, room = 1e9) => { let used = 0; const ok = v => Number.isFinite(v), list = l => Array.isArray(l) ? l.slice(0, 80).filter(Array.isArray) : [], reach = m => m && m.hp > 0 && m.team !== by.team && (by.champ === 'crypt' || dist(m, by) < 62);
    for (const [id, x, z, t] of list(p.t)) { const m = w.get(id); if (!reach(m) || ![x, z, t].every(ok) || hypot(x - m.x, z - m.z) > 45) continue; const [a, b] = nearestFree(x, z); m.fly = { x0: m.x, z0: m.z, x1: a, z1: b, t: 0, time: min(2, max(.05, t)) }; m.way = null; }
    for (const [id, k, t, v] of list(p.s)) { const m = w.get(id); if (!reach(m) || !['stun', 'slow', 'root'].includes(k) || !ok(t)) continue; m[k] = max(m[k], min(5, t)); if (k === 'slow') m.by = ok(v) ? min(.9, max(0, v)) : .4; }
    for (const [id, v] of list(p.h)) { const m = w.get(id); if (!reach(m) || !ok(v)) continue; const n = min(max(0, v), room - used, 4000); if (n > 0) { used += n; w.hurt(m, n, by); } } return used; };
  w.units = () => w.list.map(m => ({ id: MOB + m.id, mob: true, team: m.team, x: m.x, z: m.z, ok: m.hp > 0 }));
  // shots and slams from the buildings
  w.hear = ev => { for (const e of ev) { if (e.e === 'shot' && e.to >= MOB) later.push({ t: .35, run: () => w.hurt(w.get(e.to - MOB), e.v * WAVES.towers) }); if (e.e === 'slam') later.push({ t: .95, run: s => { const team = s.list[e.s].team; for (const m of w.list) if (m.team !== team && hypot(m.x - e.x, m.z - e.z) < e.r + m.r) w.hurt(m, e.v); } }); } };
  function step(m, dt, siege, near) { const ev = []; if (m.fly) { const f = m.fly; f.t = min(1, f.t + dt / f.time); m.x = f.x0 + (f.x1 - f.x0) * f.t; m.z = f.z0 + (f.z1 - f.z0) * f.t; if (f.t >= 1) { m.fly = null; m.stun = max(m.stun, .15); } return ev; } m.wait -= dt; m.slow = max(0, m.slow - dt); m.root = max(0, m.root - dt); if (m.stun > 0) { m.stun -= dt; return ev; }
    // who to hit: the nearest enemy minion, then a building, then a champion
    m.look -= dt; const alive = f => f && (f.person ? f.ok : f.hp > 0 && !f.asleep); if (m.look <= 0 || !alive(m.foe)) { m.look = .3; const best = (l, d, off = 0) => { let b = null; for (const f of l) { const q = dist(f, m) - off * (f.r || 0); if (q < d && (off || clear(m.x, m.z, f.x, f.z))) { d = q; b = f; } } return b; }; m.foe = best(near, 14) || best(siege.list.filter(s => s.team === 1 - m.team && siege.open(s) > 0), 13, 1) || best(people.filter(p => p.ok && p.team !== m.team), 11); }
    let gx, gz; const f = m.foe; if (f) { const d = dist(f, m); m.yaw = atan2(f.x - m.x, f.z - m.z); if (d <= m.range + (f.r || 1.3) + .3) { m.still = 0; if (m.wait > 0) return ev; m.wait = m.every; if (f.kind === 'mob') { w.hits.push([m.id, f.id]); later.push({ t: m.k === 1 ? .3 : .12, run: () => w.hurt(f, m.dmg * 100 / (100 + f.ar)) }); } else if (f.person) w.hits.push([m.id, -f.id, round(m.dmg)]); else { w.hits.push([m.id, MOB + f.id]); ev.push(...siege.hurt(f.id, m.dmg * 100 / (100 + f.ar), { id: 0, team: m.team }).ev); } return ev; } gx = f.x; gz = f.z; }
    else { const way = WAYS[m.team][m.lane]; while (m.i < way.length - 1 && hypot(way[m.i][0] - m.x, way[m.i][1] - m.z) < 3) m.i++; const a = way[m.i], b = way[min(way.length - 1, m.i + 1)], c = way[max(0, m.i - 1)], l = hypot(b[0] - c[0], b[1] - c[1]) || 1; gx = a[0] - (b[1] - c[1]) / l * m.side; gz = a[1] + (b[0] - c[0]) / l * m.side; if (!free(gx, gz)) [gx, gz] = a;
      // past the end of the lane: on to whatever is left standing
      if (m.i === way.length - 1) { let d = 1e9; for (const s of siege.list) if (s.team === 1 - m.team && siege.open(s) > 0 && dist(s, m) < d) { d = dist(s, m); gx = s.x; gz = s.z; } } }
    if (m.root > 0) return ev; m.re -= dt; if (!clear(m.x, m.z, gx, gz)) { if (!m.way || m.re <= 0) { m.re = .8; m.way = path(m.x, m.z, gx, gz)[0] || null; } if (m.way) { if (hypot(m.way[0] - m.x, m.way[1] - m.z) < .8) m.re = 0; [gx, gz] = m.way; } } else m.way = null;
    const dx = gx - m.x, dz = gz - m.z, l = hypot(dx, dz); if (l < .1) return ev; const v = min(l, m.speed * (m.slow > 0 ? 1 - m.by : 1) * dt); let x = m.x + dx / l * v, z = m.z + dz / l * v; if (!f) m.yaw = atan2(dx, dz); m.x = x; m.z = z; return ev; }
  // people: [{ id, team, x, z, ok }]
  w.tick = (dt, who, siege) => { w.clock += dt; people = who.filter(p => !p.mob).map(p => ({ ...p, person: true, r: 1.3 })); for (const m of w.list) if (m.foe?.person) m.foe = people.find(p => p.id === m.foe.id && p.ok) || null; const ev = []; while (w.clock >= WAVES.first + w.n * WAVES.every) wave(siege);
    for (const l of later.splice(0)) (l.t -= dt) > 0 ? later.push(l) : l.run(siege);
    const side = [0, 1].map(t => w.list.filter(m => m.team === t && m.hp > 0)); for (const m of w.list) if (m.hp > 0) ev.push(...step(m, dt, siege, side[1 - m.team]));
    // keep shoulder room
    for (const l of side) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = a.x - b.x, dz = a.z - b.z, gap = (a.r + b.r) * 1.05; if (dx > gap || dx < -gap || dz > gap || dz < -gap) continue; const d = hypot(dx, dz) || .01, push = (gap - d) * .3; if (push <= 0) continue; for (const [m, s] of [[a, 1], [b, -1]]) { const x = m.x + dx / d * push * s, z = m.z + (dz / d || .1) * push * s; if (free(x, z)) { m.x = x; m.z = z; } } }
    w.list = w.list.filter(m => m.hp > 0); return ev; };
  w.save = () => ({ l: w.list.map(m => [m.id, m.k * 2 + m.team, round(m.x * 10) / 10, round(m.z * 10) / 10, Math.ceil(m.hp), m.max, round(m.yaw * 10) / 10]), h: w.hits.splice(0) });
  return w;
}
// one beat of the whole match: the buildings, then the minions. Gives the news, what minions did to players [[player, damage]] and the gold earned
export function beat(siege, waves, dt, people) { const ev = siege.tick(dt, waves ? [...people, ...waves.units()] : people); if (!waves || siege.winner >= 0) return { ev, bites: [], paid: [] }; waves.hear(ev); ev.push(...waves.tick(dt, people, siege)); return { ev, bites: waves.hits.filter(h => h[1] < 0).map(h => [-h[1], h[2]]), paid: waves.paid.splice(0) }; }
