// Serves the game and runs the online rooms: the lobby, the teams, and the match with its towers, guardians and titans.
// Each player's browser works out its own champion, and this passes that on to the others. Nothing is stored: a room is
// gone when it empties.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { createSiege, RULES, HOME } from './public/siege.js';
import { createWaves, beat } from './public/waves.js';
import { buy, sell, GOLD } from './public/store.js';
import { createBot, BOT_NAMES } from './bots.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
export const CHAMPS = ['viper', 'mire', 'ember', 'ivory', 'crypt', 'cinder'];
export const LIMITS = { players: 6, side: 3, rooms: 200, countdown: 5, away: 60, patience: 25, burst: 3500, perSec: 1600, bytes: 48 * 1024, perSecond: 260, backlog: 256 * 1024 };
// what one player may say to the others. Everything else is dropped
const RELAY = new Set(['s', 'a', 'fx', 'hit', 'st', 'toss', 'drag', 'heal', 'bond']), LOSSY = new Set(['s', 'fx']);

const cache = new Map();
async function file(path) { const info = await stat(path); if (!info.isFile()) throw new Error('not a file'); const old = cache.get(path); if (old && old.at === info.mtimeMs) return old; const body = await readFile(path), type = TYPES[extname(path)] || 'application/octet-stream', f = { at: info.mtimeMs, body, type, zip: /text|json|svg|octet/.test(type) ? gzipSync(body) : null, tag: `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"` }; cache.set(path, f); return f; }
async function serve(req, res) {
  const url = new URL(req.url, 'http://x'); if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end('{"ok":true,"online":true}'); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  try { const path = normalize(join(ROOT, decodeURIComponent(url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname))); if (!path.startsWith(ROOT + sep)) throw new Error('outside'); const f = await file(path), head = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', vary: 'accept-encoding', 'x-content-type-options': 'nosniff' };
    if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); } const zip = f.zip && /\bgzip\b/.test(req.headers['accept-encoding'] || ''); if (zip) head['content-encoding'] = 'gzip'; const body = zip ? f.zip : f.body; res.writeHead(200, { ...head, 'content-length': body.length }); res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); } }

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', STEP = 100, PURSE = { gold: GOLD.start, items: [], hot: 0, told: 0 };
export function start(port = 0, host = '0.0.0.0', { countdown = LIMITS.countdown, away = LIMITS.away, patience = LIMITS.patience } = {}) {
  const http = createServer(serve), rooms = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: LIMITS.bytes, perMessageDeflate: false }); let next = 1;
  http.on('upgrade', (req, socket, head) => { // only our own page may connect
    let ok = req.url === '/ws'; try { if (req.headers.origin) ok &&= new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch { ok = false; } if (!ok) return socket.destroy(); wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws)); });
  const send = (p, m) => { if (p.ws?.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }, all = (room, m, but) => { const s = JSON.stringify(m); for (const p of room.players.values()) if (p !== but) send(p, s); };
  const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14), side = (room, t) => [...room.players.values()].filter(p => p.team === t), num = v => Number.isFinite(v) ? v : 0;
  // here: a person who is connected, or a bot
  const here = p => p.bot || !!p.ws, people = room => [...room.players.values()].filter(p => !p.bot), pickOne = l => l[Math.random() * l.length | 0];
  const refuse = (ws, code, why) => { ws.close(code, why); };

  // ---- a room, from lobby to match and back ----
  // changes whenever anyone comes, goes or picks someone else. A player who has everything ready sends it back
  const stampOf = room => [...room.players.values()].map(p => p.id + p.champ).join();
  const view = room => ({ t: 'room', code: room.code, stamp: stampOf(room), open: room.open, skill: room.skill, phase: room.phase, left: room.phase === 'starting' ? Math.max(0, Math.ceil((room.at - Date.now()) / 1000)) : 0, players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, champ: p.champ, team: p.team, ready: p.ready, gone: !here(p), bot: !!p.bot, k: p.k, d: p.d })) });
  const tell = room => all(room, view(room));
  const make = (code, open) => { const room = { code, open, phase: 'lobby', players: new Map(), siege: null, waves: null, at: 0, skill: 1 }; rooms.set(code, room); return room; };
  const fresh = () => { for (;;) { const c = Array.from(randomBytes(4), b => LETTERS[b % LETTERS.length]).join(''); if (!rooms.has(c)) return c; } };
  const canStart = room => side(room, 0).length && side(room, 1).length && [...room.players.values()].every(p => p.ready && here(p));
  function check(room) { if (room.phase === 'lobby' && canStart(room)) { room.phase = 'starting'; room.at = Date.now() + countdown * 1000; } else if (room.phase === 'starting' && !canStart(room)) room.phase = 'lobby'; }
  // ---- bots ----
  const seat = (room, o) => { const p = { id: next++, key: randomBytes(12).toString('hex'), ws: null, room, ready: false, k: 0, d: 0, x: 0, z: 0, hp: 1000, max: 1000, vx: 0, vz: 0, ok: false, budget: LIMITS.burst, deadTill: 0, ...PURSE, ...o }; room.players.set(p.id, p); return p; };
  function addBot(room, team) { if (side(room, team).length >= LIMITS.side) return; const all = [...room.players.values()], names = new Set(all.map(p => p.name)), champs = new Set(side(room, team).map(p => p.champ)), p = seat(room, { bot: true, team, ready: true, name: pickOne(BOT_NAMES.filter(n => !names.has(n))), champ: pickOne(CHAMPS.filter(c => !champs.has(c))) }); if (room.phase === 'play') wake(p); return p; }
  // gives a bot its mind when a match is on
  function wake(p) { const room = p.room; p.mind = createBot(p, { all: m => { m.from = p.id; all(room, m); }, to: (q, m) => { m.from = p.id; if (m.t === 'hit') p.hot = Date.now() + 2000; if (room.phase !== 'play' || !room.players.has(q.id)) return; q.bot ? q.mind?.hear(m, p) : send(q, m); }, players: () => [...room.players.values()], siege: () => room.siege, mobs: () => room.waves?.list || [], smack: (id, v) => ASK.mob(p, { h: [[id, v]] }), buy: id => ASK.buy(p, { id }), damage: (id, v) => ASK.sh(p, { s: id, v }), died: (by, from) => { const t = RULES.respawn(room.siege.clock); ASK.died(p, { by, from }); return t; }, skill: () => room.skill }); }
  // gold is private. What everyone carries is not
  const bags = room => ({ bags: [...room.players.values()].map(p => [p.id, p.items]) }), purse = p => { p.told = Math.floor(p.gold); send(p, { t: 'purse', gold: p.told }); };
  const earn = (p, v, at) => { if (!p || !(v > 0)) return; p.gold += v; if (!p.bot) send(p, { t: 'coin', v, m: at }); };
  const go = (room, p) => send(p, { t: 'go', n: side(room, p.team).indexOf(p), siege: room.siege.save(), ...bags(room) });
  function begin(room) { room.phase = 'play'; room.siege = createSiege(); room.waves = createWaves(); room.last = Date.now(); for (const p of room.players.values()) Object.assign(p, { k: 0, d: 0, x: 0, z: 0, ok: false, budget: LIMITS.burst, deadTill: 0, down: false, ...PURSE }); tell(room); for (const p of room.players.values()) p.bot ? wake(p) : go(room, p); }
  function finish(room, winner, why = '') { all(room, { t: 'over', winner, why, time: Math.round(room.siege.clock), stats: [...room.players.values()].map(p => ({ id: p.id, name: p.name, champ: p.champ, team: p.team, bot: !!p.bot, k: p.k, d: p.d, items: p.items, siege: Math.round(room.siege.dealt.get(p.id) || 0) })) }); room.phase = 'lobby'; room.siege = room.waves = null; for (const p of [...room.players.values()]) { p.ready = !!p.bot; p.mind = null; if (!here(p)) drop(p); } if (rooms.has(room.code)) tell(room); }
  function drop(p) { const room = p.room; clearTimeout(p.timer); if (!room.players.delete(p.id)) return; if (!people(room).length) { rooms.delete(room.code); return; } if (room.phase === 'play' && !p.bot && [...room.players.values()].some(q => q.bot)) addBot(room, p.team); /* with bots in the room, one takes an empty seat */ if (room.phase === 'play') for (const t of [0, 1]) if (!side(room, t).length) { finish(room, 1 - t, 'The other team left'); return; } check(room); tell(room); }
  const events = (room, ev) => { if (!ev.length) return; for (const e of ev) if (e.e === 'down') for (const p of side(room, e.team)) earn(p, GOLD[room.siege.list[e.s].kind]); for (const p of room.players.values()) if (p.mind) for (const e of ev) p.mind.event(e); all(room, { t: 'ev', l: ev }); const win = ev.find(e => e.e === 'win'); if (win) finish(room, win.team); };
  // bots move twenty times a second
  let botLast = Date.now(); const beatBots = setInterval(() => { const now = Date.now(), dt = Math.min(.1, (now - botLast) / 1000); botLast = now; for (const room of rooms.values()) { if (room.phase !== 'play') continue; for (const p of [...room.players.values()]) { if (room.phase !== 'play') break; if (!p.mind || !room.players.has(p.id)) continue; try { p.mind.step(dt); } catch (e) { console.error('A bot stumbled:', e); wake(p); } } } }, 50);
  const beatRooms = setInterval(() => { const now = Date.now(); for (const room of rooms.values()) { if (room.phase === 'starting') { const s = Math.ceil((room.at - now) / 1000); if (s <= 0 && (now > room.at + patience * 1000 || people(room).every(p => p.loaded === stampOf(room)))) begin(room); else if (s >= 0 && s !== room.said) { room.said = s; tell(room); } continue; } if (room.phase !== 'play') continue;
    const dt = Math.min(.5, (now - room.last) / 1000), units = []; room.last = now; for (const p of room.players.values()) { p.budget = Math.min(LIMITS.burst, p.budget + LIMITS.perSec * dt); units.push({ id: p.id, team: p.team, x: p.x, z: p.z, ok: p.ok && here(p), hot: now < p.hot }); if (room.siege.clock > GOLD.from) p.gold += GOLD.perSec * dt; }
    try { /* trouble in one room must not stop the others */ const { ev, bites, paid } = beat(room.siege, room.waves, dt, units); for (const o of paid) earn(room.players.get(o.to), o.v, o.m); for (const [id, v] of bites) room.players.get(id)?.mind?.bitten(v); events(room, ev); if (!room.siege) continue; all(room, { t: 'siege', d: room.siege.save() }); all(room, { t: 'mobs', d: room.waves.save() }); for (const p of people(room)) if (Math.floor(p.gold) !== p.told) purse(p); } catch (e) { console.error('A room stumbled:', e); } } }, STEP);

  function enter(ws, m) {
    if (!CHAMPS.includes(m.champ)) return refuse(ws, 4000, 'Unknown champion');
    // back after a dropped connection or a reload: the seat was kept
    if (m.key) for (const room of rooms.values()) for (const p of room.players.values()) if (p.key === m.key) { clearTimeout(p.timer); const old = p.ws; p.ws = ws; p.ok = false; old?.close(4002, 'Opened somewhere else'); send(p, { t: 'you', id: p.id, key: p.key }); tell(room); if (room.phase === 'play') go(room, p); return p; }
    if (m.back) return refuse(ws, 4003, 'That match is over');
    let room; if (m.quick) { const fit = [...rooms.values()].filter(r => r.open && people(r).length < LIMITS.players && (r.phase === 'lobby' || r.phase === 'play' && r.siege.clock < 240)); room = fit.sort((a, b) => (a.phase === 'play') - (b.phase === 'play') || people(b).length - people(a).length)[0]; }
    else if (m.room) { const code = String(m.room).toUpperCase(); if (!/^[A-Z0-9]{3,8}$/.test(code)) return refuse(ws, 4000, 'That room code needs 3 to 8 letters or numbers'); room = rooms.get(code); if (!room) return refuse(ws, 4004, `There is no room called ${code} right now`); }
    if (!room) { if (rooms.size >= LIMITS.rooms) return refuse(ws, 4001, 'The server is full. Try again soon'); room = make(fresh(), !!m.quick); } if (people(room).length >= LIMITS.players) return refuse(ws, 4001, 'That room is full');
    // the side with fewer people on it. If it is full, a bot gives up its seat
    const humans = t => side(room, t).filter(q => !q.bot).length, size = t => side(room, t).length, team = humans(1) !== humans(0) && size(0) + size(1) >= LIMITS.players ? (humans(1) < humans(0) ? 1 : 0) : size(1) < size(0) ? 1 : 0; let took = null; if (size(team) >= LIMITS.side) { took = side(room, team).find(q => q.bot); room.players.delete(took.id); }
    const p = seat(room, { ws, name: clean(m.name) || 'Player', champ: m.champ, team, ...(took && room.phase === 'play' ? { k: took.k, d: took.d, gold: took.gold, items: took.items } : {}) }); check(room); send(p, { t: 'you', id: p.id, key: p.key }); tell(room); if (room.phase === 'play') go(room, p); return p; }

  // what a player may ask of the room
  const ASK = {
    champ(p, m) { if (p.room.phase === 'play' || !CHAMPS.includes(m.champ)) return; p.champ = m.champ; p.ready = false; check(p.room); tell(p.room); },
    team(p, m) { const t = m.team ? 1 : 0; if (p.room.phase === 'play' || t === p.team) return; if (side(p.room, t).length >= LIMITS.side) { const q = side(p.room, t).find(q => q.bot); if (!q) return; q.team = p.team; } p.team = t; p.ready = false; check(p.room); tell(p.room); },
    ready(p, m) { if (p.room.phase === 'play') return; p.ready = !!m.v; check(p.room); tell(p.room); },
    // anyone in the room may add bots: to one side, or to every empty seat
    bots(p, m) { const room = p.room; if (room.phase === 'play') return; if ([0, 1, 2].includes(m.skill)) room.skill = m.skill; if (m.add === 0 || m.add === 1) addBot(room, m.add); if (m.fill) for (const t of [0, 1]) while (side(room, t).length < LIMITS.side) addBot(room, t); const q = room.players.get(m.drop); if (q?.bot) room.players.delete(q.id); if (m.clear) for (const q of [...room.players.values()]) if (q.bot) room.players.delete(q.id); check(room); tell(room); },
    loaded(p, m) { p.loaded = String(m.n).slice(0, 200); },
    leave(p) { const ws = p.ws; p.ws = null; drop(p); ws?.close(1000, 'Left'); },
    died(p, m) { const room = p.room, now = Date.now(); if (room.phase !== 'play' || now < p.deadTill) return; const wait = RULES.respawn(room.siege.clock); p.deadTill = now + wait * 900; p.ok = false; p.d++; const by = room.players.get(m.by); if (by && by.team !== p.team) { by.k++; earn(by, GOLD.kill, 'kill'); for (const q of side(room, by.team)) if (q !== by && Math.hypot(q.x - p.x, q.z - p.z) < GOLD.near) earn(q, GOLD.assist, 'assist'); } all(room, { t: 'kill', who: p.id, by: by && by.team !== p.team ? by.id : 0, from: Number.isInteger(m.from) ? m.from : -1, wait, score: [...room.players.values()].map(q => [q.id, q.k, q.d]) }); },
    // damage to a building: from someone alive and near enough, and no faster than a champion can deal it
    sh(p, m) { const room = p.room, s = room.siege?.list[m.s]; if (room.phase !== 'play' || !s || !p.ok) return; if (p.champ !== 'crypt' && Math.hypot(p.x - s.x, p.z - s.z) > 62) return; const boost = room.siege.bless[p.team] > 0 ? 1 + RULES.blessing.damage : 1, v = Math.min(RULES.hitCap, Math.max(0, num(m.v)), p.budget); if (v <= 0) return; p.budget -= v; const { ev } = room.siege.hurt(s.id, v * boost, p); events(room, ev); },
    // damage to minions, and what holds or moves them
    mob(p, m) { const room = p.room; if (room.phase !== 'play' || !p.ok) return; p.budget -= room.waves.obey(m, p, p.budget); },
    // the shop: only near your own titan, or while waiting to come back
    buy(p, m) { trade(p, () => buy(p, String(m.id))); }, sell(p, m) { trade(p, () => sell(p, m.slot | 0) ? '' : 'Nothing there'); },
  };
  function trade(p, f) { const room = p.room; if (room.phase !== 'play') return; const no = Date.now() > p.deadTill && !p.down && Math.hypot(p.x, p.z - (p.team ? HOME : -HOME)) > GOLD.shop ? 'Go back to your base to shop' : f(); if (no) { send(p, { t: 'shop', no }); return; } purse(p); all(room, { t: 'bags', ...bags(room) }); }
  wss.on('connection', ws => { let me = null, count = 0, since = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { }); const late = setTimeout(() => { if (!me) ws.close(4000, 'Nobody joined'); }, 10000);
    ws.on('message', (data, binary) => { const now = Date.now(); if (now - since > 1000) { since = now; count = 0; } if (++count > LIMITS.perSecond || binary) return; let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object') return; if (!me) { if (m.t === 'join') me = enter(ws, m) || null; return; }
      if (me.ws !== ws) return; if (Object.hasOwn(ASK, m.t)) return ASK[m.t](me, m); const room = me.room; if (room.phase !== 'play' || !RELAY.has(m.t)) return; if (m.t === 's') { me.x = num(m.x); me.z = num(m.z); me.max = Math.max(1, num(m.max)); me.hp = Math.min(me.max, num(m.hp)); me.vx = Math.sin(num(m.yaw)) * num(m.v); me.vz = Math.cos(num(m.yaw)) * num(m.v); me.down = !!m.dead; me.ok = !m.dead && !m.away && !(m.p && (m.p.hidden || m.p.sink > .5 || m.p.gone)); }
      if (m.t === 'hit') me.hot = now + 2000; m.from = me.id; if (m.to) { const q = room.players.get(m.to); if (q?.bot) { q.mind?.hear(m, me); return; } } const s = JSON.stringify(m), to = m.to ? [room.players.get(m.to)] : room.players.values(); for (const p of to) if (p && p !== me && p.ws && !(LOSSY.has(m.t) && p.ws.bufferedAmount > LIMITS.backlog)) send(p, s); });
    // a dropped player keeps their seat for a while: longer in a match than in the lobby
    ws.on('close', () => { clearTimeout(late); if (!me || me.ws !== ws) return; me.ws = null; me.ok = false; const p = me, room = p.room; if (!room.players.has(p.id)) return; p.timer = setTimeout(() => drop(p), (room.phase === 'play' ? away : Math.min(away, 12)) * 1000); p.timer.unref(); check(room); tell(room); }); });
  const pings = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000); pings.unref();
  return new Promise(done => http.listen(port, host, () => done({ port: http.address().port, rooms, stop: () => new Promise(r => { clearInterval(pings); clearInterval(beatRooms); clearInterval(beatBots); for (const r of rooms.values()) for (const p of r.players.values()) clearTimeout(p.timer); for (const ws of wss.clients) ws.terminate(); http.close(r); }) })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) start(Number(process.env.PORT) || 3000).then(s => console.log(`Summoners Showdown on http://localhost:${s.port}`));
