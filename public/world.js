// The arena: a stone lane crossed by a sunken river, with rock walls, tall brush, and fog of war.
// The grid answers every question the game asks: can I walk here, can A see B, how do I get there.
import * as T from 'three';
export const W = 160, H = 120, WATER = -1.75;
const { sin, cos, abs, max, min, hypot, floor, sqrt, PI, random } = Math;
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => mix(a, b, rnd());
const twin = l => l.flatMap(o => [o, [-o[0], -o[1], ...o.slice(2)]]); // the map is the same from both ends
// [x, z, half width, half depth, turn, height]
export const ROCKS = twin([[-54, -20, 13, 4, .05, 5.4], [-29, -21, 6.5, 4.5, -.2, 6], [31, -20, 8, 4, .12, 5.6], [57, -21, 11, 4, -.06, 5.2], [-42, -42, 8, 5, .4, 6], [37, -41, 9, 4.5, -.3, 6], [-66, 0, 4.2, 4.2, 0, 0]]);
export const BRUSH = twin([[-21, -11.5, 5.5, 3.4], [44, -11, 6.5, 3], [1, -43, 6, 5], [-56, -40, 4, 7], [20, -34, 5, 4]]);
export const river = z => 7 * sin(z * .045);
export const height = (x, z) => -2.7 * (1 - smooth(8, 14.5, abs(x - river(z))));
export const floorAt = (x, z) => max(height(x, z), WATER);
const inE = ([x0, z0, a, b, r = 0], x, z, pad = 0) => { const c = cos(r), s = sin(r), dx = x - x0, dz = z - z0, u = (dx * c + dz * s) / (a + pad), v = (-dx * s + dz * c) / (b + pad); return u * u + v * v < 1; };

const wall = new Uint8Array(W * H), block = new Uint8Array(W * H), brush = new Uint8Array(W * H);
const at = (x, z) => { const i = floor(x + W / 2), j = floor(z + H / 2); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i + .5 - W / 2, z = j + .5 - H / 2, k = j * W + i, edge = p => abs(x) > 75 - p || abs(z) > 54 - p;
  wall[k] = edge(0) || ROCKS.some(r => inE(r, x, z)) ? 1 : 0; block[k] = edge(1.5) || ROCKS.some(r => inE(r, x, z, 1.5)) ? 1 : 0;
  BRUSH.forEach((b, n) => { if (inE(b, x, z)) brush[k] = n + 1; }); }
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
// ---- fog: a small picture of what she sees, laid over everything on the map ----
const FC = Object.assign(document.createElement('canvas'), { width: 240, height: 180 }), fg = FC.getContext('2d'), FT = new T.CanvasTexture(FC); fg.fillStyle = '#000'; fg.fillRect(0, 0, 240, 180); FT.generateMipmaps = false; FT.minFilter = T.LinearFilter;
export const fogCanvas = FC, shared = { uFog: { value: FT }, uTime: { value: 0 }, uOpen: { value: 0 }, uWho: { value: new T.Vector2() } };
export function drawFog(x, z, range, seeAll, reach, k = .3) {
  const px = q => (q + W / 2) * 1.5, py = q => (q + H / 2) * 1.5, own = brushAt(x, z), h0 = height(x, z); fg.globalAlpha = k; fg.fillStyle = '#000'; fg.fillRect(0, 0, 240, 180); fg.fillStyle = '#fff'; fg.beginPath();
  for (let i = 0; i < 200; i++) { const a = i / 200 * 2 * PI, dx = cos(a), dz = sin(a); let s = 1; for (; s < range; s += .7) { const p = x + dx * s, q = z + dz * s, c = at(p, q); if (c < 0) break; if (wall[c]) { s += 2.5; break; } if (brush[c] && brush[c] !== own) { s += 3; break; } if (s > LOW && height(p, q) > h0 + 1.6) break; } fg.lineTo(px(x + dx * s), py(z + dz * s)); }
  fg.fill(); if (seeAll) { fg.beginPath(); fg.arc(px(x), py(z), reach * 1.5, 0, 7); fg.fill(); } fg.globalAlpha = 1; FT.needsUpdate = true;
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
float seen=texture2D(uFog,vec2(vAt.x/${W}.+.5,.5-vAt.y/${H}.)).r;gl_FragColor.rgb*=mix(vec3(.52,.48,.64),vec3(1.),seen);`); if (sway) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); /* both sides of a blade catch the light */ }; m.customProgramCacheKey = () => 'fog' + sway; return m; }

// ---- the ground, painted from above ----
function paint() {
  const S = 10, w = 200, h = 150, c = Object.assign(document.createElement('canvas'), { width: w * S, height: h * S }), g = c.getContext('2d'); g.scale(S, S); g.translate(w / 2, h / 2);
  g.fillStyle = '#7d9560'; g.fillRect(-w / 2, -h / 2, w, h);
  const blob = (x, z, r, col, a) => { const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, z - r, 2 * r, 2 * r); g.globalAlpha = 1; };
  for (let i = 0; i < 260; i++) blob(rr(-100, 100), rr(-75, 75), rr(5, 17), ['#5c7a4c', '#97a868', '#4f7059', '#a9ad6c'][i % 4], .5);
  // worn stone, thickest in the lane, with paths into the side pockets
  const stones = (fn, n, X, Z) => { for (let i = 0; i < n; i++) { const x = rr(-X, X), z = rr(-Z, Z), k = fn(x, z); if (rnd() > k) continue; const r = rr(.7, 1.75) * (.6 + .4 * k), t = rnd() * 7, sides = 5 + (rnd() * 3 | 0), pts = Array.from({ length: sides }, (_, j) => { const a = t + j / sides * 2 * PI, q = r * rr(.82, 1.12); return [x + cos(a) * q, z + sin(a) * q * .9]; }), draw = (ox, oz, col) => { g.beginPath(); pts.forEach(([a, b]) => g.lineTo(a + ox, b + oz)); g.closePath(); g.fillStyle = col; g.fill(); }; draw(.14, .2, '#6d5b4c'); draw(0, 0, ['#cbb494', '#bfa684', '#d6c3a3', '#b89c80', '#c9ae93'][rnd() * 5 | 0]); g.strokeStyle = 'rgba(255,244,220,.35)'; g.lineWidth = .09; g.stroke(); } };
  const lane = (x, z) => smooth(13.5, 8, abs(z + 1.5 * sin(x * .09)) + 1.5 * sin(x * .5)), side = (x, z) => max(...[-1, 1].map(s => smooth(6, 2.5, abs(x - s * 15 - 6 * sin(z * .08) * s)))) * .45;
  for (let x = -98; x < 98; x += 2) for (let z = -13; z < 13; z += 2) if (lane(x, z) > .4) blob(x, z, 4, '#a98f70', .55);
  for (let z = -56; z < 56; z += 2) for (const s of [-1, 1]) blob(s * 15 + 6 * sin(z * .08) * s, z, 4.4, '#a69068', .5);
  stones(lane, 5200, 98, 15); stones(side, 5200, 30, 55);
  // river: sand banks, then pebbles
  for (let z = -75; z < 75; z += 1.2) { const x = river(z); for (const [r, col, a] of [[17, '#c2a878', .22], [12, '#5e8b86', .4], [8, '#3f7479', .5]]) blob(x, z, r, col, a); }
  for (let i = 0; i < 1500; i++) { const z = rr(-75, 75), x = river(z) + rr(-12, 12); g.fillStyle = ['#8fa79c', '#d3c39c', '#5f7f80', '#a78f78'][i % 4]; g.beginPath(); g.ellipse(x, z, rr(.15, .55), rr(.12, .4), rnd() * 3, 0, 7); g.fill(); }
  for (const [x, z, a, b, r] of ROCKS) { g.save(); g.translate(x, z); g.rotate(r); g.scale(a / b, 1); blob(0, 0, b * 2, '#33402f', .75); g.restore(); }
  for (const [x, z, a, b] of BRUSH) { g.save(); g.translate(x, z); g.scale(a / b, 1); blob(0, 0, b * 1.45, '#2f5136', .9); g.restore(); }
  for (let i = 0; i < 5200; i++) { const x = rr(-100, 100), z = rr(-75, 75); if (lane(x, z) > .3 || abs(x - river(z)) < 12) continue; g.strokeStyle = i % 3 ? 'rgba(56,86,52,.55)' : 'rgba(188,196,122,.6)'; g.lineWidth = .12; g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + rr(-.2, .2), z - .5, x + rr(-.5, .5), z - rr(.6, 1.2)); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), P = new T.Vector3(), SC = new T.Vector3();
const put = (m, i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => m.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), SC.set(sx, sy, sz)));
const tint = (g, f) => { const a = g.attributes.position, c = new Float32Array(a.count * 3), q = new T.Color(); for (let i = 0; i < a.count; i++) { q.set(f(a.getX(i), a.getY(i), a.getZ(i))); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const lamb = (o, sway) => foggy(new T.MeshLambertMaterial(o), sway);

export function buildWorld() {
  const root = new T.Group(), add = (m, cast = true, get = true) => { m.castShadow = cast; m.receiveShadow = get; root.add(m); return m; };
  const gg = new T.PlaneGeometry(200, 150, 200, 100).rotateX(-PI / 2), p = gg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); gg.computeVertexNormals(); add(new T.Mesh(gg, lamb({ map: paint() })), false);
  // water
  const wm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: shared, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float uTime;uniform sampler2D uFog;
float w(vec2 p){float a=0.;for(int i=0;i<4;i++){float f=float(i);p+=vec2(sin(p.y*.7+uTime*.6+f),cos(p.x*.8-uTime*.5+f*2.));a+=abs(sin(p.x*.55+f))*abs(cos(p.y*.5));}return a/4.;}
void main(){float x=abs(v.x-7.*sin(v.y*.045)),e=x/11.6;float c=w(v*vec2(1.1,.7)),l=smoothstep(.13,.06,c);vec3 q=mix(vec3(.16,.47,.50),vec3(.38,.69,.66),smoothstep(.35,1.,e));float edge=smoothstep(.86,.95,e+.03*sin(v.y*1.3+uTime));q=mix(q,vec3(.87,.96,.9),max(l*.55,edge*.7));float f=texture2D(uFog,vec2(v.x/${W}.+.5,.5-v.y/${H}.)).r;gl_FragColor=vec4(q*mix(vec3(.52,.48,.64),vec3(1.),f),.72+.2*max(l,edge));}` });
  const water = new T.Mesh(new T.PlaneGeometry(40, 150).rotateX(-PI / 2), wm); water.position.y = WATER; root.add(water); water.renderOrder = 1;
  // rocks
  const rg = new T.IcosahedronGeometry(1, 1), rp = rg.attributes.position, seen = {}; for (let i = 0; i < rp.count; i++) { const k = [rp.getX(i), rp.getY(i), rp.getZ(i)].map(v => v.toFixed(2)).join(); const s = seen[k] ||= rr(.8, 1.18); rp.setXYZ(i, rp.getX(i) * s, rp.getY(i) * s, rp.getZ(i) * s); } rg.computeVertexNormals();
  tint(rg, (x, y) => y > .62 ? '#93a56c' : y > .25 ? '#8f8594' : '#6b6175'); const spots = [];
  for (const [x, z, a, b, r, h] of ROCKS) { if (!h) continue; const n = Math.round(a * 1.5); for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, d = sqrt(1 - u * u * .8), lx = u * a * .86, lz = rr(-.35, .35) * b, s = b * rr(.62, .85) * (.55 + .45 * d); spots.push([x + lx * cos(r) - lz * sin(r), z + lx * sin(r) + lz * cos(r), s, h * rr(.55, 1) * (.6 + .4 * d)]); } }
  for (let i = 0; i < 150; i++) { const t = i / 150 * 2 * (156 + 114), a = 78, b = 57; let x, z; if (t < 156) [x, z] = [t - a, -b]; else if (t < 270) [x, z] = [a, t - 156 - b]; else if (t < 426) [x, z] = [a - (t - 270), b]; else [x, z] = [-a, b - (t - 426)]; if (abs(z) > 50 && abs(x - river(z)) < 9) continue; spots.push([x + rr(-1, 1), z + rr(-1, 1), rr(2.6, 4), z > 50 ? rr(2, 3.6) : rr(4.5, 9)]); }
  const rocks = add(new T.InstancedMesh(rg, lamb({ vertexColors: true, flatShading: true }), spots.length)); spots.forEach(([x, z, s, h], i) => put(rocks, i, x, height(x, z) + h * .28, z, s, h * .78, s, rnd() * 6)); rocks.frustumCulled = false;
  // tall brush, with short tufts elsewhere
  const bg = new T.PlaneGeometry(.95, 1, 2, 4).translate(0, .5, 0), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setXYZ(i, bp.getX(i) * (1 - y ** 1.6) * (.75 + y), y, y * y * .32 - abs(bp.getX(i)) * .3); } bg.computeVertexNormals(); { const n = bg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .9, .43); } tint(bg, (x, y) => new T.Color('#3d7546').lerp(new T.Color('#cbdb74'), y ** 1.3));
  const blades = []; BRUSH.forEach(([x, z, a, b], n) => { for (let i = 0; i < a * b * 9; i++) { const t = rnd() * 7, q = sqrt(rnd()) * .98; blades.push([x + cos(t) * a * q, z + sin(t) * b * q, rr(3.9, 6), n + 1]); } });
  for (let i = 0; i < 1300; i++) { const x = rr(-76, 76), z = rr(-55, 55); if (abs(z) < 14 || abs(x - river(z)) < 12 || brushAt(x, z)) continue; blades.push([x, z, rr(.8, 1.7), 0]); }
  const bm = add(new T.InstancedMesh(bg, lamb({ vertexColors: true, side: T.DoubleSide }, true), blades.length), false); bm.frustumCulled = false; const aB = new Float32Array(blades.length); blades.forEach(([x, z, h, n], i) => { put(bm, i, x, height(x, z), z, n ? rr(1, 1.5) : .6, h, h * .55, rnd() * 6); aB[i] = n; bm.setColorAt(i, new T.Color().setHSL(rr(.2, .29), .1, rr(.82, 1))); }); bg.setAttribute('aB', new T.InstancedBufferAttribute(aB, 1));
  // trees outside the walls
  const trees = []; for (let i = 0; i < 90; i++) { const x = rr(-98, 98), z = rr(-74, 60); if (abs(x) < 81 && z > -61) continue; if (abs(x - river(z)) < 11) continue; trees.push([x, z, rr(3.6, 6)]); }
  const lg = tint(rg.clone(), (x, y) => y > .35 ? '#a9b766' : y > -.2 ? '#6f8f57' : '#41694c'), leaves = add(new T.InstancedMesh(lg, lamb({ vertexColors: true, flatShading: true }), trees.length * 3)), trunks = add(new T.InstancedMesh(new T.CylinderGeometry(.5, .8, 1, 7), lamb({ color: '#6b4a41' }), trees.length)); leaves.frustumCulled = trunks.frustumCulled = false;
  trees.forEach(([x, z, s], i) => { put(trunks, i, x, s * .8, z, 1.3, s * 1.8, 1.3); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; put(leaves, i * 3 + k, x + cos(a) * s * .42, s * (1.7 + k * .32), z + sin(a) * s * .42, s * (.85 - k * .14), s * .66, s * (.85 - k * .14), a); } });
  // a gold serpent coiled on a pillar at each end of the lane
  const eyes = []; for (const s of [-1, 1]) { const g = new T.Group(); g.position.set(66 * s, 0, 0); g.rotation.y = -s * PI / 2; root.add(g); const mk = (geo, col, y = 0, o = {}) => { const m = new T.Mesh(geo, lamb({ color: col, flatShading: true, ...o })); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    mk(new T.CylinderGeometry(4.2, 4.7, 1, 8), '#a08e86', .5); mk(new T.CylinderGeometry(3.4, 3.9, .9, 8), '#b8a698', 1.4); mk(new T.CylinderGeometry(1.7, 2, 7, 8), '#8d7c7c', 5.2);
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * PI * 5 + PI / 2, r = 2.35 + .3 * sin(t * 9); pts.push(new T.Vector3(cos(a) * r, 2.1 + t * 7.2, sin(a) * r)); } pts.push(new T.Vector3(.4, 10.4, 1.2), new T.Vector3(0, 11.2, 2.4), new T.Vector3(0, 11.1, 3.7));
    const col = s < 0 ? '#d89a52' : '#7fa9b3', tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 150, .62, 8), tp = tube.attributes.position; { const n = 9, cv = new T.CatmullRomCurve3(pts), v = new T.Vector3(); for (let i = 0; i <= 150; i++) { const k = .25 + .75 * smooth(0, .4, i / 150); cv.getPointAt(i / 150, v); for (let j = 0; j < n; j++) { const q = i * n + j; tp.setXYZ(q, mix(v.x, tp.getX(q), k), mix(v.y, tp.getY(q), k), mix(v.z, tp.getZ(q), k)); } } } mk(tube, col, 0, { flatShading: false });
    const hd = mk(new T.IcosahedronGeometry(1, 1).scale(1.05, .62, 1.6), col, 11.15); hd.position.z = 4; for (const e of [-1, 1]) { const m = new T.Mesh(new T.SphereGeometry(.24, 8, 6), new T.MeshBasicMaterial({ color: s < 0 ? '#ff3b46' : '#dffcff' })); m.position.set(e * .72, 11.45, 4.7); g.add(m); eyes.push(m); } }
  return { root, water };
}
