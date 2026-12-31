// The arena in 3D: a floating island with stone lanes, jungle paths, two bases and the Gold Titan's pit. Its shape is in land.js.
// The grid answers every question the game asks: can I walk here, can A see B, how do I get there.
import * as T from 'three';
import { W, H, BRUSH, ROCKS, ROADS, PATHS, STRUCTS, wallAt, blockAt, inE, road, trail, pit, plaza, meadow, land, rim } from './land.js';
export { W, H, BRUSH, ROCKS, STRUCTS, ROADS, PATHS };
const { sin, cos, abs, max, min, hypot, floor, sqrt, PI, random, atan2 } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => mix(a, b, rnd());
// everywhere anyone can stand is level. Past the edge the island falls away
export const height = (x, z) => 0, floorAt = height;

const wall = new Uint8Array(W * H), block = new Uint8Array(W * H), brush = new Uint8Array(W * H);
const at = (x, z) => { const i = floor(x + W / 2), j = floor(z + H / 2); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
// a point is walkable, blocked, or a wall that also stops sight. Worked out once for a quarter of the map and mirrored
for (let j = 0; j < H / 2; j++) for (let i = 0; i < W / 2; i++) { const x = i + .5 - W / 2, z = j + .5 - H / 2, a = wallAt(x, z) ? 1 : 0, b = blockAt(x, z) || i < 1 || j < 1 ? 1 : 0; for (const [p, q] of [[i, j], [W - 1 - i, j], [i, H - 1 - j], [W - 1 - i, H - 1 - j]]) { wall[q * W + p] = a; block[q * W + p] = b; } }
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i + .5 - W / 2, z = j + .5 - H / 2, k = j * W + i; if (!wall[k]) BRUSH.forEach((b, n) => { if (inE(b, x, z)) brush[k] = n + 1; }); }
export const wallAtGrid = (x, z) => { const k = at(x, z); return k < 0 || !!wall[k]; };
export const free = (x, z) => { const k = at(x, z); return k >= 0 && !block[k]; };
export const brushAt = (x, z) => { const k = at(x, z); return k < 0 ? 0 : brush[k]; };
export function nearestFree(x, z) { if (free(x, z)) return [x, z]; for (let r = 1; r < 60; r++) for (let a = 0; a < 8 + r * 4; a++) { const t = a / (8 + r * 4) * 2 * PI, p = x + cos(t) * r, q = z + sin(t) * r; if (free(p, q)) return [p, q]; } return [x, z]; }
const clear = (ax, az, bx, bz) => { const d = hypot(bx - ax, bz - az), n = Math.ceil(d / .5); for (let i = 1; i <= n; i++) if (!free(mix(ax, bx, i / n), mix(az, bz, i / n))) return false; return true; };
// where a dash ends: the farthest open spot along it. It may cross a wall if there is room behind
export function dashEnd(x, z, dx, dz, d) { for (let s = d; s > 0; s -= .5) if (free(x + dx * s, z + dz * s)) return [x + dx * s, z + dz * s, s]; return [x, z, 0]; }
// can someone standing at a see b? Walls block, brush hides unless you share it, and high ground is hidden from the river bed
export const LOW = 15;
export function sees(ax, az, bx, bz, range) { const d = hypot(bx - ax, bz - az); if (d > range) return false; const own = brushAt(ax, az), n = Math.ceil(d); if (d > LOW && height(bx, bz) > height(ax, az) + 1.6) return false;
  for (let i = 1; i <= n; i++) { const k = at(mix(ax, bx, i / n), mix(az, bz, i / n)); if (k < 0 || wall[k] || (brush[k] && brush[k] !== own)) return false; } return true; }
// ---- the way round walls: A* on the grid, then pulled straight ----
const G = new Float32Array(W * H), from = new Int32Array(W * H), done = new Uint8Array(W * H), DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export function path(ax, az, bx, bz) {
  [bx, bz] = nearestFree(bx, bz); if (clear(ax, az, bx, bz)) return [[bx, bz]]; const [sx, sz] = nearestFree(ax, az), S = at(sx, sz), E = at(bx, bz), ei = E % W, ej = floor(E / W); G.fill(1e9); done.fill(0); G[S] = 0; from[S] = -1;
  const heap = [[0, S]], up = i => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, down = () => { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } };
  while (heap.length) { const k = heap[0][1], l = heap.pop(); if (heap.length) { heap[0] = l; down(); } if (done[k]) continue; done[k] = 1; if (k === E) break; const i = k % W, j = floor(k / W);
    for (const [di, dj, c] of DIR) { const a = i + di, b = j + dj, q = b * W + a; if (a < 0 || b < 0 || a >= W || b >= H || block[q] || done[q] || (c > 1 && (block[j * W + a] || block[b * W + i]))) continue; const g = G[k] + c; if (g < G[q]) { G[q] = g; from[q] = k; const u = abs(a - ei), v = abs(b - ej); heap.push([g + max(u, v) + .414 * min(u, v), q]); up(heap.length - 1); } } }
  if (!done[E]) return []; const pts = [[bx, bz]]; for (let k = from[E]; k >= 0; k = from[k]) pts.push([k % W + .5 - W / 2, floor(k / W) + .5 - H / 2]); pts.reverse();
  const out = []; let cx = ax, cz = az, i = 0; while (i < pts.length) { let j = min(pts.length - 1, i + 60); while (j > i && !clear(cx, cz, ...pts[j])) j--; out.push(pts[j]); [cx, cz] = pts[j]; i = j + 1; } return out;
}
// ---- fog: a small picture of what your team sees, laid over everything on the map ----
const FK = 1.5, FW = W * FK, FH = H * FK, FC = Object.assign(document.createElement('canvas'), { width: FW, height: FH }), fg = FC.getContext('2d'), FT = new T.CanvasTexture(FC); fg.fillStyle = '#000'; fg.fillRect(0, 0, FW, FH); FT.generateMipmaps = false; FT.minFilter = T.LinearFilter;
export const fogCanvas = FC, shared = { uFog: { value: FT }, uTime: { value: 0 }, uOpen: { value: 0 }, uWho: { value: new T.Vector2() } };
const px = q => (q + W / 2) * FK, py = q => (q + H / 2) * FK, still = new Map();
function outline(x, z, range) { const own = brushAt(x, z), o = []; for (let i = 0; i < 160; i++) { const a = i / 160 * 2 * PI, dx = cos(a), dz = sin(a); let s = 1; for (; s < range; s += .8) { const c = at(x + dx * s, z + dz * s); if (c < 0) break; if (wall[c]) { s += 7; break; } if (brush[c] && brush[c] !== own) { s += 3; break; } } o.push(px(x + dx * s), py(z + dz * s)); } return o; }
// eyes: [{ x, z, range, fixed }] everyone on your side who can see. fixed: it never moves, so its view is kept
export function drawFog(eyes, seeAll, reach, k = .3) {
  fg.globalAlpha = k; fg.fillStyle = '#000'; fg.fillRect(0, 0, FW, FH); fg.fillStyle = '#fff'; fg.beginPath();
  for (const e of eyes) { let o = e.fixed && still.get(e.fixed); if (!o) { o = outline(e.x, e.z, e.range); if (e.fixed) still.set(e.fixed, o); } fg.moveTo(o[0], o[1]); for (let i = 2; i < o.length; i += 2) fg.lineTo(o[i], o[i + 1]); fg.closePath(); if (e === eyes[0] && seeAll) { fg.moveTo(px(e.x) + reach * FK, py(e.z)); fg.arc(px(e.x), py(e.z), reach * FK, 0, 7); } }
  fg.fill(); fg.globalAlpha = 1; FT.needsUpdate = true;
}
// gives a built-in material the fog, and sway for things that grow
export function foggy(m, sway = false) { m.onBeforeCompile = s => { Object.assign(s.uniforms, shared);
    s.vertexShader = `varying vec2 vAt;uniform float uTime,uOpen;uniform vec2 uWho;${sway ? 'attribute float aB;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
${sway ? `{vec3 o=vec3(instanceMatrix[3]);float bend=transformed.y*transformed.y;if(aB>0.&&abs(aB-uOpen)<.5)transformed.y*=.45;vec2 d=o.xz-uWho;float n=exp(-dot(d,d)*.12);transformed.x+=bend*(.09*sin(uTime*1.7+o.x*.35+o.z*.2)+.3*n*sign(d.x+.01));}` : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
{vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vAt=(modelMatrix*q).xz;}`);
    s.fragmentShader = 'varying vec2 vAt;uniform sampler2D uFog;\n' + s.fragmentShader.replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
vec2 fu=vec2(vAt.x/${W}.+.5,.5-vAt.y/${H}.);float seen=texture2D(uFog,clamp(fu,.004,.996)).r;gl_FragColor.rgb*=mix(vec3(.52,.48,.64),vec3(1.),seen);`); if (sway) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); /* both sides of a blade catch the light */ }; m.customProgramCacheKey = () => 'fog' + sway; return m; }

// ---- the ground, painted from above ----
const EX = 260, EZ = 340, TEAM = ['#4aa3ff', '#ff4b4b', '#ffc23d'];
function paint() {
  const S = 7.5, c = Object.assign(document.createElement('canvas'), { width: EX * S, height: EZ * S }), g = c.getContext('2d'); g.scale(S, S); g.translate(EX / 2, EZ / 2);
  g.fillStyle = '#4c6a40'; g.fillRect(-EX / 2, -EZ / 2, EX, EZ);
  const blob = (x, z, r, col, a) => { const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, z - r, 2 * r, 2 * r); g.globalAlpha = 1; };
  for (let i = 0; i < 420; i++) blob(rr(-125, 125), rr(-165, 165), rr(5, 15), ['#3d5a38', '#5d7a45', '#35513a', '#6a7f48'][i % 4], .5);
  // open grass in the meadows and the pit
  for (let x = -84; x < 84; x += 2.4) for (let z = -48; z < 48; z += 2.4) if (min(meadow(x, z), pit(x, z)) < 0) blob(x + rr(-1, 1), z + rr(-1, 1), rr(3, 5), ['#7f9c4c', '#90a955', '#748f49', '#a3ae5e'][rnd() * 4 | 0], .62);
  // dirt, then worn paving, thinner on the jungle paths
  for (let x = -90; x < 90; x += 1.7) for (let z = -128; z < 128; z += 1.7) { const a = min(road(x, z), plaza(x, z)), b = trail(x, z); if (min(a, b) < -.4) blob(x, z, 3, a < -.4 ? '#b0906a' : '#9c8258', .6); }
  for (let i = 0; i < 26; i++) blob(rr(-13, 13), rr(-13, 13), rr(4, 8), '#a08a62', .45);
  const slab = (x, z, r, sq) => { const t = rnd() * 7, sides = 5 + (rnd() * 3 | 0), pts = Array.from({ length: sides }, (_, j) => { const a = t + j / sides * 2 * PI, q = r * rr(.84, 1.1); return [x + cos(a) * q, z + sin(a) * q * .92]; }), draw = (o, col) => { g.beginPath(); pts.forEach(([a, b]) => g.lineTo(a + o, b + o * 1.3)); g.closePath(); g.fillStyle = col; g.fill(); }; draw(.13, '#5c4a3c'); draw(0, sq[rnd() * sq.length | 0]); g.strokeStyle = 'rgba(255,240,214,.32)'; g.lineWidth = .09; g.stroke(); };
  const PAVE = ['#d3b68c', '#c7a87c', '#dcc29a', '#bd9d72', '#cfb083'], DUSTY = ['#c0a274', '#b09166', '#cbb083'];
  for (let i = 0; i < 26000; i++) { const x = rr(-90, 90), z = rr(-128, 128), a = min(road(x, z), plaza(x, z)), b = trail(x, z); if (a < -.7) slab(x, z, rr(.75, 1.6) * (a > -1.8 ? .75 : 1), PAVE); else if (b < -.8 && rnd() < .5) slab(x, z, rr(.6, 1.25), DUSTY); }
  // a kerb along both sides of every road
  for (const [l, w] of ROADS) for (const s of [-1, 1]) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], d = hypot(bx - ax, bz - az), nx = -(bz - az) / d, nz = (bx - ax) / d; for (let q = 0; q < d; q += 1.15) { const x = ax + (bx - ax) * q / d + nx * s * (w - .25), z = az + (bz - az) * q / d + nz * s * (w - .25); if (min(plaza(x, z), trail(x, z), pit(x, z)) < 0 || rnd() < .14) continue; g.save(); g.translate(x, z); g.rotate(atan2(bz - az, bx - ax) + rr(-.12, .12)); g.fillStyle = '#5a4b41'; g.fillRect(-.52, -.32, 1.1, .8); g.fillStyle = ['#c9bba3', '#b8a890', '#d3c6ae'][rnd() * 3 | 0]; g.fillRect(-.52, -.38, 1.02, .68); g.restore(); } }
  // round floors under everything that stands
  for (const s of STRUCTS) { const R = { titan: 18, tower: 9.5, guardian: 5, gold: 19 }[s.kind], col = TEAM[s.team]; g.save(); g.translate(s.x, s.z); g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = s.team === 2 ? '#a3936d' : '#a08f80'; g.globalAlpha = .93; g.fill(); g.globalAlpha = 1; g.clip();
    const n = Math.round(R / 1.9); for (let k = n; k > 0; k--) { const r = k * R / n, m = Math.round(r * 2.3), off = rnd(); for (let q = 0; q < m; q++) { const a = (q + off) / m * 2 * PI, b = (q + .93 + off) / m * 2 * PI; if (s.team === 2 && k > n * .6 && rnd() < .32) continue; g.beginPath(); g.arc(0, 0, r - .1, a, b); g.arc(0, 0, r - R / n + .1, b, a, true); g.closePath(); g.fillStyle = ['#b9a68f', '#ad9a84', '#c6b59d', '#a18e7a'][rnd() * 4 | 0]; g.fill(); } }
    g.strokeStyle = col; for (const [r, w, a] of [[R * .72, .5, .85], [R * .78, .16, .8], [R * .98, .5, .55]]) { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.globalAlpha = 1; g.restore(); }
  // a rune pointing out of each base, and down from the pit
  for (const [z, d, col] of [[-85, 1, TEAM[0]], [85, -1, TEAM[1]]]) { g.save(); g.translate(0, z); g.scale(1.15, d * 1.15); g.strokeStyle = g.fillStyle = col; g.lineWidth = .5; g.globalAlpha = .85; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 5); g.moveTo(-3, -3); g.quadraticCurveTo(-2.6, 1, 0, 2.4); g.quadraticCurveTo(2.6, 1, 3, -3); g.stroke(); g.beginPath(); g.moveTo(0, 6.4); g.lineTo(-1.3, 4); g.lineTo(0, 2.8); g.lineTo(1.3, 4); g.fill(); g.restore(); }
  // shade where the jungle leans over the paths, and under brush and boulders
  for (let x = -100; x < 100; x += 2) for (let z = -134; z < 134; z += 2) { const d = land(x, z); if (d > .4 && d < 5) blob(x, z, 2.7, '#1d3024', .5); }
  for (const [l, col, k] of [[ROCKS, '#33402f', 2], [BRUSH, '#2f5136', 1.45]]) for (const [x, z, a, b, r = 0] of l) { g.save(); g.translate(x, z); g.rotate(r); g.scale(a / b, 1); blob(0, 0, b * k, col, .85); g.restore(); }
  for (let i = 0; i < 9000; i++) { const x = rr(-100, 100), z = rr(-130, 130); if (min(road(x, z), trail(x, z), plaza(x, z)) < .4) continue; g.strokeStyle = i % 3 ? 'rgba(48,80,44,.55)' : 'rgba(186,198,112,.6)'; g.lineWidth = .13; g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + rr(-.2, .2), z - .5, x + rr(-.5, .5), z - rr(.6, 1.2)); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), P = new T.Vector3(), SC = new T.Vector3(), CO = new T.Color();
const tint = (g, f) => { const a = g.attributes.position, c = new Float32Array(a.count * 3), q = new T.Color(); for (let i = 0; i < a.count; i++) { q.set(f(a.getX(i), a.getY(i), a.getZ(i))); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const lamb = (o, sway) => foggy(new T.MeshLambertMaterial(o), sway);

export function buildWorld() {
  const root = new T.Group();
  // many copies of one shape. They are split into squares of the map, so the ones out of view cost nothing
  // each item: [x, y, z, sx, sy, sz, turn, colour, tilt x, tilt z, extra]
  const scatter = (geo, mat, items, { cast = true, extra } = {}) => { const cells = new Map(); for (const i of items) { const k = floor((i[0] + 200) / 62) + ',' + floor((i[2] + 200) / 58); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
    for (const l of cells.values()) { const g = extra ? geo.clone() : geo, m = new T.InstancedMesh(g, mat, l.length); l.forEach(([x, y, z, sx, sy, sz, ry = 0, col, rx = 0, rz = 0], i) => { m.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), SC.set(sx, sy, sz))); if (col) m.setColorAt(i, CO.set(col)); }); if (extra) g.setAttribute(extra, new T.InstancedBufferAttribute(new Float32Array(l.map(i => i[10] || 0)), 1)); m.computeBoundingSphere(); m.boundingSphere.radius += 3; m.castShadow = cast; m.receiveShadow = true; root.add(m); } };
  // the island: level on top, broken cliffs at the edge
  const gg = new T.PlaneGeometry(EX, EZ, 130, 170).rotateX(-PI / 2), p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = rim(x, z); if (d > 0) p.setY(i, -min(46, d * d * .16 + d * 2.2) + sin(x * .5) * cos(z * .4) * min(3, d * .3)); } gg.computeVertexNormals(); const ground = new T.Mesh(gg, lamb({ map: paint() })); ground.receiveShadow = true; root.add(ground);
  // clouds below
  const sky = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: shared, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float uTime;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=v*.028+vec2(uTime*.012,uTime*.005);float a=n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7)*.08;vec3 c=mix(vec3(.10,.16,.26),vec3(.42,.52,.68),smoothstep(.3,.68,a));c=mix(c,vec3(.80,.86,.95),smoothstep(.6,.82,a));gl_FragColor=vec4(c,1.);}` })); sky.position.y = -30; root.add(sky);
  // ---- shapes ----
  const rg = new T.IcosahedronGeometry(1, 1), rp = rg.attributes.position, seen = {}; for (let i = 0; i < rp.count; i++) { const k = [rp.getX(i), rp.getY(i), rp.getZ(i)].map(v => v.toFixed(2)).join(); const s = seen[k] ||= rr(.8, 1.18); rp.setXYZ(i, rp.getX(i) * s, rp.getY(i) * s, rp.getZ(i) * s); } rg.computeVertexNormals();
  const lg = tint(rg.clone(), (x, y) => y > .35 ? '#ffffff' : y > -.2 ? '#cfd9bd' : '#8fa392'); tint(rg, (x, y) => y > .62 ? '#93a56c' : y > .25 ? '#978d90' : '#6c6372');
  const flat = lamb({ vertexColors: true, flatShading: true }), leafy = lamb({ vertexColors: true, flatShading: true }), stone = lamb({ color: '#ffffff', flatShading: true }), bark = lamb({ color: '#5f4438' }), box = new T.BoxGeometry(1, 1, 1), glow = new T.MeshBasicMaterial({ color: '#ffffff' }), drum = new T.CylinderGeometry(.5, .56, 1, 8), gemG = new T.OctahedronGeometry(1, 0), coneG = new T.ConeGeometry(1, 1, 7);
  const rocks = [], leaves = [], trunks = [], bricks = [], drums = [], gems = [], flames = [], GREENS = ['#87a84c', '#749946', '#9db352', '#668e48', '#8dad57'], BLUES = ['#5e9cf5', '#74b4ff', '#4c86e0'], REDS = ['#e8505a', '#f56a70', '#c93f4c'];
  const tree = (x, z, s, cols = GREENS) => { const y = rim(x, z) > 0 ? -rim(x, z) : 0; trunks.push([x, y + s * .7, z, 1, s * 1.6, 1, rnd() * 6]); for (let k = 0; k < 4; k++) { const a = k * 2.1 + rnd(), d = k < 3 ? s * .5 : 0, q = s * (k < 3 ? .74 : .66); leaves.push([x + cos(a) * d, y + s * (k < 3 ? 1.35 + k * .14 : 1.95), z + sin(a) * d, q, q * .74, q, rnd() * 6, cols[rnd() * cols.length | 0]]); } };
  const bush = (x, z, s) => leaves.push([x, s * .35, z, s, s * .72, s, rnd() * 6, GREENS[rnd() * 5 | 0]]), brazier = (x, z) => { drums.push([x, 1.1, z, 1, 2.2, 1, 0, '#8d8078'], [x, 2.4, z, 1.7, .5, 1.7, 0, '#5b4a44']); flames.push([x, 3.2, z, .55, .95, .55, rnd() * 3, '#ffab3d'], [x, 3.1, z, .32, .6, .32, rnd() * 3, '#fff0a8']); };
  const pillar = (x, z, h, s = 1) => { bricks.push([x, .4, z, 2.6 * s, .8, 2.6 * s, 0, '#94897f']); drums.push([x, .8 + h / 2, z, 1.9 * s, h, 1.9 * s, rnd() * 3, '#b3a698']); if (rnd() < .7) bricks.push([x, h + 1.1, z, 2.5 * s, .7, 2.5 * s, rr(-.1, .1), '#c2b5a4']); };
  // an arch of cut stone, facing along its turn
  const arch = (x, z, ry, w = 4.4, h = 6, s = 1) => { const at = (u, y, sx, sy, sz, rz = 0, c = '#b0a392') => bricks.push([x + cos(ry) * u, y, z - sin(ry) * u, sx, sy, sz, ry, c, 0, rz]); for (const q of [-1, 1]) { at(q * w, .5, 2.4 * s, 1, 2.6 * s, 0, '#8f8479'); for (let y = 1.6; y < h; y += 1.45) at(q * w + rr(-.08, .08), y, 1.7 * s, 1.36, 1.9 * s, 0, ['#b0a392', '#a39686', '#bbaf9d'][rnd() * 3 | 0]); } for (let i = 0; i <= 8; i++) { const a = PI * i / 8; at(cos(a) * w, h + sin(a) * w * .8, 1.5 * s, 1.8 * s, 1.8 * s, a, i === 4 ? '#d0c4b0' : i % 2 ? '#b0a392' : '#a19484'); } };
  // ---- the jungle fills everything between the roads, low on the side that would cover a path ----
  for (let x = -104; x < 104; x += 2.7) for (let z = -140; z < 140; z += 2.7) { const X = x + rr(-1, 1), Z = z + rr(-1, 1), d = land(X, Z), e = rim(X, Z); if (d < 1.1 || e > 2) continue; const covers = land(X + 5, Z + 5) < -.5 || land(X + 2.8, Z + 2.8) < 0;
    if (d < 3.2) { const s = rr(1.4, 2.5); rnd() < .42 ? rocks.push([X, s * .3, Z, s, s * rr(.7, covers ? 1 : 2), s, rnd() * 6]) : bush(X, Z, rr(1.5, 2.4)); } else if (d < 5.5 || covers) { rnd() < .6 ? bush(X, Z, rr(1.7, 2.8)) : rnd() < .4 && rocks.push([X, .6, Z, 1.7, rr(1, 2), 1.7, rnd() * 6]); } else if (rnd() < .26) tree(X, Z, rr(2.6, 3.9)); else if (rnd() < .7) bush(X, Z, rr(2, 3.1));
    if (d > 2 && rnd() < .018) for (let k = 0; k < 3; k++) gems.push([X + rr(-.9, .9), 1.4, Z + rr(-.9, .9), .45, rr(1.1, 2.1), .45, rnd() * 3, '#6fc4ff', rr(-.3, .3), rr(-.3, .3)]); if (d > 1.6 && d < 3 && rnd() < .05) pillar(X, Z, covers ? rr(1.4, 2.4) : rr(3, 5.4), .85); }
  for (const [x, z, a, b, r, h] of ROCKS) for (let i = 0; i < 4; i++) { const u = (i - 1.5) / 2; rocks.push([x + cos(r) * u * a, h * .25, z + sin(r) * u * a, b * rr(.7, .95), h * rr(.5, .85), b * rr(.7, .95), rnd() * 6]); }
  for (let i = 0; i < 70; i++) { const x = rr(-84, 84), z = rr(-46, 46); if (min(meadow(x, z), pit(x, z)) > -2 || road(x, z) < 1 || trail(x, z) < 1 || hypot(x, z) < 20) continue; const s = rr(.25, .6); rocks.push([x, s * .2, z, s, s * .7, s, rnd() * 6]); }
  // big trees at the corners: blue behind one base, red behind the other, green along the sides
  for (const [x, z, s, c] of [[56, -108, 9, BLUES], [49, -121, 6, BLUES], [-60, -112, 9, GREENS], [-60, -95, 5.5, GREENS], [60, -96, 5, GREENS], [-56, 108, 8, REDS], [-60, 96, 5, REDS], [-47, 118, 5.5, REDS], [56, 108, 8, REDS], [60, 96, 5, REDS], [47, 118, 5.5, REDS], [73, -72, 5, GREENS], [-73, -72, 5, GREENS], [92, -30, 4.5, GREENS], [-92, -30, 4.5, GREENS]]) { tree(x, z, s, c); trunks.push([x, 1, z, 2.4, 3.4, 2.4, 0]); }
  // ---- the bases: a curved ruin behind each titan, with banners and fires ----
  for (const team of [0, 1]) { const s = team ? 1 : -1, col = TEAM[team], low = team ? 1 : .5; for (let i = -9; i <= 9; i++) { const a = i / 9 * 1.28, x = sin(a) * 46.5, z = s * (101 + cos(a) * 26), ry = -s * a; if (i % 3 === 0) { arch(x, z, ry, 3.1, (i ? 5 : 7) * low, 1); bricks.push([x, (i ? 5 : 7) * low, z - s * .3, 2.6, 5 * low, .25, ry, team ? '#b32630' : '#2c67c9'], [x, (i ? 5 : 7) * low, z - s * .45, .7, 1.6 * low, .25, ry, '#e8c36a']); } else { bricks.push([x, 1.6 * low, z, 7.6, 3.2 * low, 1.7, ry, '#9c9084'], [x, 3.4 * low, z, 8, .6, 2.2, ry, '#beb2a1']); pillar(x + 1, z - s * .4, 4.6 * low, .9); } }
    for (const [x, z] of [[25, 96], [44, 98], [11, 82.5], [35, 86]]) for (const q of [-1, 1]) brazier(x * q, z * s); gems.push([0, 15 * low, s * 127, 1, 3, 1, 0, col]); }
  for (const [x, z] of [[61, 40]]) for (const a of [1, -1]) for (const b of [1, -1]) { brazier((x + 11) * a, (z + 6) * b); brazier((x - 10.5) * a, (z + 7) * b); } for (const a of [1, -1]) for (const b of [1, -1]) { brazier(84.5 * a, 20 * b); }
  arch(16, -46.5, 0, 3.6, 5); arch(-88.5, -31, .9, 3.6, 5.5); arch(89, -31, -.9, 3.6, 5.5); arch(-79, -66, .8, 4, 6); arch(80, -66, -.8, 4, 6);
  for (const a of [1, -1]) for (const b of [1, -1]) for (const z of [8, 17]) pillar(27.3 * a, z * b, 3.6 + (z % 3), .9);
  scatter(rg, flat, rocks); scatter(lg, leafy, leaves); scatter(drum, bark, trunks); scatter(box, stone, bricks); scatter(drum, stone, drums); scatter(gemG, glow, gems, { cast: false }); scatter(coneG, glow, flames, { cast: false });
  // tall brush, with short tufts elsewhere
  const bg = new T.PlaneGeometry(.95, 1, 2, 4).translate(0, .5, 0), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setXYZ(i, bp.getX(i) * (1 - y ** 1.6) * (.75 + y), y, y * y * .32 - abs(bp.getX(i)) * .3); } bg.computeVertexNormals(); { const n = bg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .9, .43); } tint(bg, (x, y) => new T.Color('#3d7546').lerp(new T.Color('#cbdb74'), y ** 1.3));
  const blades = [], shade = () => '#' + new T.Color().setHSL(rr(.2, .29), .1, rr(.82, 1)).getHexString(); BRUSH.forEach(([x, z, a, b, r = 0], n) => { for (let i = 0; i < a * b * 9; i++) { const t = rnd() * 7, q = sqrt(rnd()) * .98, u = cos(t) * a * q, v = sin(t) * b * q, X = x + u * cos(r) - v * sin(r), Z = z + u * sin(r) + v * cos(r), h = rr(3.6, 5.4); if (land(X, Z) > .3) continue; blades.push([X, 0, Z, rr(1, 1.5), h, h * .55, rnd() * 6, shade(), 0, 0, n + 1]); } });
  for (let i = 0; i < 2600; i++) { const x = rr(-84, 84), z = rr(-46, 46); if (min(meadow(x, z), pit(x, z)) > -.6 || road(x, z) < .5 || trail(x, z) < .5 || plaza(x, z) < .5 || brushAt(x, z) || hypot(x, z) < 17) continue; const h = rr(.7, 1.5); blades.push([x, 0, z, .6, h, h * .55, rnd() * 6, shade(), 0, 0, 0]); }
  scatter(bg, lamb({ vertexColors: true, side: T.DoubleSide }, true), blades, { cast: false, extra: 'aB' });
  // waterfalls off the edge
  const wm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: shared, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float uTime;void main(){float s=sin(u.x*26.+sin(u.y*9.+uTime*5.)*.7),f=fract(u.y*2.2+uTime*.75+s*.12);vec3 c=mix(vec3(.25,.58,.9),vec3(.86,.96,1.),smoothstep(.35,.95,abs(f-.5)*2.)*.7+.2*s);float e=smoothstep(0.,.14,u.x)*smoothstep(1.,.86,u.x);gl_FragColor=vec4(c,e*smoothstep(0.,.25,u.y)*.88);}' });
  for (const [x, z] of [[-86, -78], [86, -80], [-93, 46], [93, 48], [-70, 104], [70, 104], [-104, 0], [104, 4]]) { const a = atan2(x, z * .5), m = new T.Mesh(new T.PlaneGeometry(6.5, 34, 6, 12), wm), q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const t = .5 - q.getY(i) / 34; q.setXYZ(i, q.getX(i) * (1 + t * .4), 1.2 - t * t * 33 - t * 2, t < .12 ? -3 + t * 40 : 1.8 + t * 9); } m.position.set(x - sin(a) * 3, 0, z - cos(a) * 3); m.rotation.y = a; m.renderOrder = 1; root.add(m); }
  return { root };
}
