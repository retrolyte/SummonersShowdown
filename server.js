// Serves the game and runs the online rooms. Each player's browser works out its own champion; this passes messages
// between the players of a room, picks the teams and keeps the score. Nothing is stored: a room is gone when it empties.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
export const CHAMPS = ['viper', 'mire', 'ember', 'ivory', 'crypt', 'cinder'];
export const LIMITS = { players: 6, rooms: 200, bytes: 48 * 1024, perSecond: 260, backlog: 256 * 1024 };
// what one player may say to the others. Everything else is dropped
const RELAY = new Set(['s', 'a', 'fx', 'hit', 'st', 'toss', 'drag', 'heal', 'bond']), LOSSY = new Set(['s', 'fx']);

const cache = new Map();
async function file(path) { const info = await stat(path); if (!info.isFile()) throw new Error('not a file'); const old = cache.get(path); if (old && old.at === info.mtimeMs) return old; const body = await readFile(path), type = TYPES[extname(path)] || 'application/octet-stream', f = { at: info.mtimeMs, body, type, zip: /text|json|svg/.test(type) ? gzipSync(body) : null, tag: `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"` }; cache.set(path, f); return f; }
async function serve(req, res) {
  const url = new URL(req.url, 'http://x'); if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end('{"ok":true,"online":true}'); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  try { const path = normalize(join(ROOT, decodeURIComponent(url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname))); if (!path.startsWith(ROOT + sep)) throw new Error('outside'); const f = await file(path), head = { 'content-type': f.type, etag: f.tag, 'cache-control': 'no-cache', vary: 'accept-encoding', 'x-content-type-options': 'nosniff' };
    if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); } const zip = f.zip && /\bgzip\b/.test(req.headers['accept-encoding'] || ''); if (zip) head['content-encoding'] = 'gzip'; const body = zip ? f.zip : f.body; res.writeHead(200, { ...head, 'content-length': body.length }); res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); } }

export function start(port = 0, host = '0.0.0.0') {
  const http = createServer(serve), rooms = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: LIMITS.bytes, perMessageDeflate: false }); let next = 1;
  http.on('upgrade', (req, socket, head) => { // only our own page may connect
    let ok = req.url === '/ws'; try { if (req.headers.origin) ok &&= new URL(req.headers.origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch { ok = false; } if (!ok) return socket.destroy(); wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws)); });
  const send = (p, m) => { if (p.ws.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }, all = (room, m, but) => { const s = JSON.stringify(m); for (const p of room.players.values()) if (p !== but) send(p, s); };
  const card = p => ({ id: p.id, name: p.name, champ: p.champ, team: p.team, k: p.k, d: p.d }), clean = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14);
  function enter(ws, m) { const code = String(m.room ?? '').toUpperCase(); if (!/^[A-Z0-9]{3,8}$/.test(code)) return ws.close(4000, 'That room code needs 3 to 8 letters or numbers'); if (!CHAMPS.includes(m.champ)) return ws.close(4000, 'Unknown champion'); let room = rooms.get(code); if (!room) { if (rooms.size >= LIMITS.rooms) return ws.close(4001, 'The server is full'); rooms.set(code, room = { code, players: new Map() }); }
    if (room.players.size >= LIMITS.players) return ws.close(4001, 'That room is full'); const n = [0, 0]; for (const q of room.players.values()) n[q.team]++; const p = { id: next++, ws, room, name: clean(m.name) || 'Player', champ: m.champ, team: n[1] < n[0] ? 1 : 0, k: 0, d: 0, seen: 0 }; send(p, { t: 'welcome', id: p.id, team: p.team, room: code, players: [...room.players.values()].map(card) }); room.players.set(p.id, p); all(room, { t: 'join', p: card(p) }, p); return p; }
  wss.on('connection', ws => { let me = null, count = 0, since = Date.now(); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { }); const late = setTimeout(() => { if (!me) ws.close(4000, 'Nobody joined'); }, 10000);
    ws.on('message', (data, binary) => { const now = Date.now(); if (now - since > 1000) { since = now; count = 0; } if (++count > LIMITS.perSecond || binary) return; let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object') return; if (!me) { if (m.t === 'join') me = enter(ws, m) || null; return; }
      const room = me.room; if (m.t === 'champ') { if (CHAMPS.includes(m.champ)) { me.champ = m.champ; all(room, { t: 'champ', from: me.id, champ: me.champ }, me); } return; }
      if (m.t === 'died') { if (now - me.seen < 1500) return; me.seen = now; me.d++; const by = room.players.get(m.by); if (by && by.team !== me.team) by.k++; all(room, { t: 'kill', who: me.id, by: by && by.team !== me.team ? by.id : 0, score: [...room.players.values()].map(p => [p.id, p.k, p.d]) }); return; }
      if (!RELAY.has(m.t)) return; m.from = me.id; const s = JSON.stringify(m), to = m.to ? [room.players.get(m.to)] : room.players.values(); for (const p of to) if (p && p !== me && !(LOSSY.has(m.t) && p.ws.bufferedAmount > LIMITS.backlog)) send(p, s); });
    ws.on('close', () => { clearTimeout(late); if (!me) return; me.room.players.delete(me.id); all(me.room, { t: 'leave', id: me.id }); if (!me.room.players.size) rooms.delete(me.room.code); }); });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000); beat.unref();
  return new Promise(done => http.listen(port, host, () => done({ port: http.address().port, rooms, stop: () => new Promise(r => { clearInterval(beat); for (const ws of wss.clients) ws.terminate(); http.close(r); }) })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) start(Number(process.env.PORT) || 3000).then(s => console.log(`Summoners Showdown on http://localhost:${s.port}`));
