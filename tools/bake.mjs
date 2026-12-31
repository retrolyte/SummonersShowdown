// Finishes every champion's shapes ahead of time, so the game doesn't have to. Run it after changing a model:
//   npm run bake      then open the address it prints and wait for "All done"
// It writes public/baked/<champion>.bin. Commit those files.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = fileURLToPath(new URL('..', import.meta.url)), PORT = Number(process.env.PORT) || 3999, TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8' };
createServer(async (req, res) => { const path = new URL(req.url, 'http://x').pathname; try {
    if (req.method === 'POST') { const name = /^\/save\/([a-z]+)$/.exec(path)?.[1]; if (!name) throw 0; const parts = []; for await (const c of req) parts.push(c); const b = Buffer.concat(parts); await mkdir(join(HERE, 'public/baked'), { recursive: true }); await writeFile(join(HERE, `public/baked/${name}.bin`), b); console.log(name, Math.round(b.length / 1024) + ' KB'); return res.end('ok'); }
    const file = path === '/' ? 'tools/bake.html' : path === '/simplifier.js' ? 'node_modules/meshoptimizer/meshopt_simplifier.js' : join('public', normalize(path)); res.setHeader('content-type', TYPES[extname(file)] || 'application/octet-stream'); res.setHeader('cache-control', 'no-store'); res.end(await readFile(join(HERE, file))); } catch { res.statusCode = 404; res.end(); } }).listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT} to bake the champions`));
