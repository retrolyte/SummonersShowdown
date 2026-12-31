// The match itself: towers, guardians, titans and the Gold Titan. The server runs this for online games and the browser
// runs the same file for practice, so both play by the same rules. No drawing here. Distances are world units.
const { min, max, hypot } = Math, both = l => l.flatMap(([x, z]) => x ? [[x, z], [-x, z]] : [[x, z]]);
export const RULES = {
  // block: nobody can walk this close. r: how near an attack must land
  tower: { hp: 2800, ar: 40, r: 3.4, block: 3, range: 22, dmg: 95, every: 1.15, ramp: .25, most: 2 }, // each shot in a row at the same person hits 25% harder, up to double
  guardian: { hp: 1500, ar: 30, r: 2.3, block: 1.8, range: 17, dmg: 55, every: 1, ramp: .1, most: 1.5 },
  titan: { hp: 7000, ar: 55, r: 7, block: 6, range: 27, dmg: 210, every: 3.2, warn: .95, slam: 7.5 },
  gold: { hp: 6000, ar: 50, r: 6, block: 5, range: 30, dmg: 190, every: 3, warn: .95, slam: 7.5, calm: 8 },
  goldFirst: 90, goldAgain: 180, // seconds until the Gold Titan wakes, and wakes again
  blessing: { lasts: 90, damage: .2 }, guard: .25, // each living guardian takes a quarter off damage to its titan
  surge: { from: 360, more: .25 }, // so that matches end: past this many seconds, buildings take 25% more damage with every minute
  fountain: 26, hitCap: 500, // no single hit takes more than this from a building
  respawn: t => min(24, 6 + t / 60 * 1.2),
};
const TOWER = both([[61, 40]]), GUARD = both([[18, 80.5], [32.5, 95.5]]);
export const HOME = 104, STRUCTS = [];
for (const team of [0, 1]) { const s = team ? 1 : -1, add = (kind, [x, z]) => STRUCTS.push({ id: STRUCTS.length, kind, team, x, z: z * s }); add('titan', [0, HOME]); TOWER.forEach(p => add('tower', p)); GUARD.forEach(p => add('guardian', p)); }
STRUCTS.push({ id: STRUCTS.length, kind: 'gold', team: 2, x: 0, z: 0 });
export const spawnAt = (team, n = 0) => [[0, -9, 9][n % 3], (team ? 1 : -1) * (HOME - 15 - (n % 3 ? 0 : 1.5))];

export function createSiege() {
  const list = STRUCTS.map(s => ({ ...s, ...RULES[s.kind], max: RULES[s.kind].hp, wait: 1, aim: 0, n: 0, asleep: s.kind === 'gold', seenHit: 99, struck: 99 })), gold = list.at(-1);
  const g = { list, clock: 0, wakes: RULES.goldFirst, bless: [0, 0], winner: -1, dealt: new Map() };
  const alive = s => s.hp > 0 && !s.asleep, of = (team, kind) => list.filter(s => s.team === team && s.kind === kind);
  g.standing = (team, kind) => of(team, kind).filter(alive).length;
  // how much of a hit gets through: guardians wait for a tower to fall, and titans hide behind their guardians
  g.open = s => !alive(s) ? 0 : s.kind === 'guardian' ? (g.standing(s.team, 'tower') < 2 ? 1 : 0) : s.kind === 'titan' ? 1 - RULES.guard * g.standing(s.team, 'guardian') : 1;
  // v is after armor. by: { id, team }, with id 0 for minions. Gives what it took off and anything that happened because of it
  g.surge = () => 1 + max(0, g.clock - RULES.surge.from) / 60 * RULES.surge.more;
  g.hurt = (id, v, by) => { const s = list[id], ev = []; if (!s || g.winner >= 0 || s.team === by.team || !(v > 0)) return { took: 0, ev }; const took = min(s.hp, min(v, RULES.hitCap) * g.open(s) * (s.team < 2 ? g.surge() : 1)); if (!took) return { took, ev }; s.hp -= took; s.seenHit = 0; if (by.id) { s.struck = 0; s.foe = by.id; g.dealt.set(by.id, (g.dealt.get(by.id) || 0) + took); }
    if (s.hp <= .01) { s.hp = 0; ev.push({ e: 'down', s: id, team: by.team, by: by.id }); if (s.kind === 'titan') { g.winner = by.team; ev.push({ e: 'win', team: by.team }); } if (s.kind === 'gold') { s.asleep = true; g.wakes = g.clock + RULES.goldAgain; g.bless[by.team] = RULES.blessing.lasts; ev.push({ e: 'bless', team: by.team }); } } return { took, ev }; };
  // units: [{ id, team, x, z, ok, mob, hot }]. ok: alive and can be seen and hit. mob: a minion. hot: a champion who just hurt another champion
  g.tick = (dt, units) => { const ev = []; if (g.winner >= 0) return ev; g.clock += dt; for (const t of [0, 1]) g.bless[t] = max(0, g.bless[t] - dt);
    if (g.clock >= RULES.surge.from && g.clock - dt < RULES.surge.from) ev.push({ e: 'surge' }); if (gold.asleep && g.clock >= g.wakes) { gold.asleep = false; gold.hp = gold.max; gold.wait = 1.5; gold.seenHit = 99; ev.push({ e: 'wake' }); }
    for (const s of list) { if (!alive(s)) continue; s.seenHit += dt; s.struck += dt; s.wait -= dt; const near = units.filter(u => u.ok && u.team !== s.team && !(u.mob && s.kind === 'gold') && hypot(u.x - s.x, u.z - s.z) < s.range);
      if (s.kind === 'gold') { if (s.seenHit > s.calm || !near.length && s.seenHit > 3) { s.hp = min(s.max, s.hp + s.max * .12 * dt); continue; } } else if (s.kind === 'titan' && s.seenHit > 10) s.hp = min(s.max, s.hp + s.max * .02 * dt);
      if (!near.length) { s.aim = 0; s.n = 0; s.wait = max(s.wait, .35); continue; } if (s.wait > 0) continue; s.wait += s.every; if (s.wait < 0) s.wait = s.every;
      if (s.slam) { const t = near.find(u => u.id === s.foe && s.n % 2) || near[s.n % near.length]; s.n++; const own = s.n % 3 === 0; ev.push({ e: 'slam', s: s.id, x: own ? s.x : t.x, z: own ? s.z : t.z, r: own ? 14 : s.slam, v: s.dmg }); continue; }
      // minions first, unless a champion here is hurting one of ours
      let t = near.find(u => u.id === s.aim); const hot = near.find(u => u.hot); if (hot && t?.mob) t = null; if (!t) { t = hot || near.sort((a, b) => (b.mob ? 1 : 0) - (a.mob ? 1 : 0) || hypot(a.x - s.x, a.z - s.z) - hypot(b.x - s.x, b.z - s.z))[0]; s.aim = t.id; s.n = 0; } ev.push({ e: 'shot', s: s.id, to: t.id, v: Math.round(s.dmg * min(s.most, 1 + s.ramp * s.n)) }); s.n++; }
    return ev; };
  g.save = () => ({ c: Math.round(g.clock * 10) / 10, hp: list.map(s => s.asleep ? -1 : Math.ceil(s.hp)), w: Math.round(g.wakes), b: g.bless.map(b => Math.round(b * 10) / 10), win: g.winner });
  g.load = d => { g.clock = +d.c || 0; list.forEach((s, i) => { const v = +d.hp[i]; s.asleep = v < 0; s.hp = max(0, v || 0); }); g.wakes = +d.w || 0; g.bless = [+d.b[0] || 0, +d.b[1] || 0]; g.winner = d.win; };
  return g;
}
