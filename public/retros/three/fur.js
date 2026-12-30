// Fur and short hair for any figure, light enough for games. Each lock is one small curved strip with a picture of a few dozen
// hairs on it, fastened to the same joint as the skin it grows from. Good for coats, manes, short hair, stubble, beards, brows and
// fur collars. Not for long or parted hair: locks follow the skin, they can't be laid along a path or swing. For drawn hair use lock() in people.js.
//
//   const coat = growFur(fig, { on: ['hide'], at: (x, y, z, n, w) => zone or null });
//   every frame, after posing and settle():   coat.update(dt)
//   coat.wind.set(.3, 0, 0);   a push on the tips, with a flutter in it, in the figure's own directions. Hardly moves short hair
//   coat.bare = .5;            0 grown, 1 drawn in flat, so the skin shows. For taking a model apart
//   coat.locks, coat.tris      what it costs
//
// on     the pieces or skins it grows from, by name
// at     asked for every spot: x, y, z in the model's own units, n which way the skin faces, w('head') how much that joint holds this
//        spot, 0 to 1. Gives back a zone, or null for bare skin
// share  how many of the locks to keep, 1 all of them. Fewer are drawn wider, so .5 still covers. For packs and faraway copies
// seed   another number, another arrangement of the same coat
// most   the thickest any zone may ask for. Raise it for tiny dense hair, such as a beard. Building takes longer with it
//
// zone: { len, many, card, flow, lift, base, tip }, and the rest if wanted
//   len    how long       many  locks for each square unit       card  how wide a lock is
//   flow   [x, y, z] the way it lies. It is laid along the skin for you
//   lift   0 flat to 1 straight out       base, tip  colours, '#3a2e26' or [r, g, b] from 0 to 1
//   mess   1 wind-blown, 0 combed (1)     wisp  the share of longer stray locks (.06)     deep  how dark the roots are, 0 black (.3)
//   long   a lock longer than this bends more and has shaggy ends (.17). Shorter ones are straight, even, and cast no shadow
//   fine   true for a few separate hairs with skin showing between them, instead of a solid lock: brows, stubble, faded sides, and
//          the last bit before any edge. Solid locks end in a hard, stamped line there
//   hover  how far it floats off the skin (.007). Much under .006 and flat hair sinks into it     puff  multiplies that (1)
// many x card x len is how well it covers: about 15 hides the skin, 6 will do where the skin under it is the same colour. Overlap long locks for soft legs, use narrow short ones for a face.
// Put skin of a similar, darker colour underneath: some always shows
import * as T from 'three';
import { noise, clamp, mix } from './kit.js';
const { sqrt, floor, max, min, sin, cos, PI, hypot, abs } = Math;
const dice = s => () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; // its own, so growing a coat never changes what is built after it
const unit = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const hexes = new Map(), rgb = c => { if (typeof c !== 'string') return c; let v = hexes.get(c); if (!v) { if (!/^#[0-9a-f]{6}$/i.test(c)) throw Error(`growFur: a colour is '#rrggbb' or [r, g, b], not ${c}`); hexes.set(c, v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255)); } return v; };

// ---- the picture: eight locks side by side, roots at the bottom. Five shaggy, three short and even ----
// red: how light each hair is. green: how deep it lies. blue: which side of the hair faces you. alpha: hair or no hair
const LOCKS = 8, SHAGGY = 5, CW = 128, CH = 512, sheets = {};
// fine: another picture, of a few separate hairs with skin between them, each starting at its own height so no row of roots shows
const lockSheet = fine => { if (sheets[fine]) return sheets[fine]; const r = dice(fine ? 911 : 4177), R = (a, b) => a + (b - a) * r(), W = CW * LOCKS, H = CH, D = new Float32Array(W * H * 4);
  for (let c = 0; c < LOCKS; c++) { const shag = !fine && c < SHAGGY, n = fine ? 7 : shag ? 44 : 58, tips = Array.from({ length: shag ? 4 : 9 }, (_, i) => [mix(.16, .84, (i + .5) / (shag ? 4 : 9)) + R(-.06, .06), R(.72, 1)]);
    const hairs = Array.from({ length: n }, (_, i) => { const x = mix(.07, .93, (i + R(0, 1)) / n), g = tips.reduce((a, b) => abs(b[0] - x) < abs(a[0] - x) ? b : a), stray = r() < .14; if (fine) return { x: mix(.12, .88, x), to: x + R(-.14, .14), from: R(0, .4), end: R(.6, 1), w: R(2.6, 4.6), tone: R(.35, .9), bow: R(-.12, .12), z: i }; return { x, to: stray ? x + R(-.12, .12) : mix(x, g[0], R(.6, .97)), end: stray ? R(.55, .95) : shag ? g[1] * R(.74, 1) : R(.42, 1), w: shag ? R(1.9, 3.6) : R(1.2, 2.3), tone: shag ? R(.35, 1) : R(.3, 1), bow: R(-.05, .05), z: i / n + R(-.4, .4) }; }).sort((a, b) => a.z - b.z);
    hairs.forEach((h, k) => { const deep = mix(.45, 1, k / n); for (let y = floor(H * (h.from ?? 0)); y < H * h.end; y++) { const t = y / H, u = t / h.end, cx = clamp(mix(h.x, h.to, u ** 1.5) + sin(u * PI) * h.bow, .03, .97) * CW, hw = h.w * (1 - u ** 2.6) + .35; for (let x = floor(cx - hw - 1); x <= cx + hw + 1; x++) { if (x < 1 || x >= CW - 1) continue; const e = (x + .5 - cx) / hw, a = clamp((1 - abs(e)) * hw + .5); if (a <= 0) continue; const o = (y * W + c * CW + x) * 4, v = [h.tone, deep * (1 - e * e * .45), clamp(e) * .5 + (e < 0 ? e * .5 : 0) + .5]; for (let q = 0; q < 3; q++) D[o + q] = D[o + 3] > 0 ? mix(D[o + q], v[q], a) : v[q]; D[o + 3] = max(D[o + 3], a); } } }); }
  // smaller copies keep the same share of hair, or the coat would go bald from far away
  const mips = []; let d = D, w = W, h = H; const share = q => { let n = 0; for (let i = 3; i < q.length; i += 4) if (q[i] > .5) n++; return n / (q.length / 4); }, want = share(D);
  for (;;) { let k = 1; if (mips.length) { const v = []; for (let i = 3; i < d.length; i += 4) v.push(d[i]); v.sort((a, b) => b - a); k = clamp(.5 / max(.12, v[min(v.length - 1, floor(want * v.length))]), 1, 2.2); } const o = new Uint8Array(w * h * 4); for (let i = 0; i < o.length; i += 4) { const on = d[i + 3] > 0; for (let q = 0; q < 3; q++) o[i + q] = (on ? d[i + q] : .5) * 255; o[i + 3] = clamp(d[i + 3] * k) * 255; } mips.push({ data: o, width: w, height: h }); if (w === 1 && h === 1) break;
    const W2 = max(1, w >> 1), H2 = max(1, h >> 1), e = new Float32Array(W2 * H2 * 4); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { let a = 0; const s = [0, 0, 0]; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const p = (min(h - 1, y * 2 + j) * w + min(w - 1, x * 2 + i)) * 4, b = d[p + 3]; a += b; for (let q = 0; q < 3; q++) s[q] += d[p + q] * b; } const p = (y * W2 + x) * 4; for (let q = 0; q < 3; q++) e[p + q] = a ? s[q] / a : 0; e[p + 3] = a / 4; } d = e; w = W2; h = H2; }
  const t = new T.DataTexture(mips[0].data, W, H); t.mipmaps = mips; t.generateMipmaps = false; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return sheets[fine] = t; };

// ---- where every lock starts: tosses of the dice across each face of the skin ----
function scatter(mesh, zoneAt, { r, R, size, home, joint, most, share }) {
  const A = mesh.geometry.attributes, P = A.position.array, N = A.normal.array, O = A.ao?.array, SI = A.skinIndex?.array, SW = A.skinWeight?.array, I = mesh.geometry.index?.array ?? Uint32Array.from({ length: P.length / 3 }, (_, i) => i), names = mesh.skeleton?.bones.map(b => b.name), roots = [];
  const spot = i => (P[i] + home[i % 3]) / size; let carry = 0, asked = 0;
  for (let f = 0; f < I.length; f += 3) {
    const [a, b, c] = [I[f] * 3, I[f + 1] * 3, I[f + 2] * 3], on = (get, s, t) => [0, 1, 2].map(i => get(a + i) * (1 - s - t) + get(b + i) * s + get(c + i) * t), u = [0, 1, 2].map(i => spot(b + i) - spot(a + i)), v = [0, 1, 2].map(i => spot(c + i) - spot(a + i)), area = hypot(...cross(u, v)) / 2;
    // one toss for every lock this face might hold
    carry += area * most * R(.8, 1.2);
    while (carry > 0) {
      carry--; let s = r(), t = r(); if (s + t > 1) { s = 1 - s; t = 1 - t; }
      const k = s > .5 ? I[f + 1] : t > .5 ? I[f + 2] : 1 - s - t > .34 ? I[f] : s > t ? I[f + 1] : I[f + 2], q = k * 4, chance = r(), p = on(spot, s, t), n = unit(on(i => N[i], s, t));
      const w = SI ? name => { for (let i = 0; i < 4; i++) if (names[SI[q + i]] === name) return SW[q + i]; return 0; } : name => name === joint ? 1 : 0, z = zoneAt(p[0], p[1], p[2], n, w);
      if (!z) continue; asked = max(asked, z.many); if (chance < z.many * share / most) roots.push({ p, n, z, ao: O ? O[k] : 1, si: SI?.subarray(q, q + 4), sw: SW?.subarray(q, q + 4) });
    }
  }
  if (asked * share > most * 1.001) console.warn(`growFur: a zone asks for ${Math.round(asked)} locks and most is ${most}, so it comes out thinner. Raise most`);
  return roots;
}

// ---- the strips themselves ----
function strips(roots, { r, R, size, home, share, skinned }) {
  let n = 0, faces = 0; const fat = 1 / sqrt(share);
  for (const o of roots) { const q = o.z.len / (o.z.long ?? .17); o.segs = q > 1 ? 3 : q > .72 ? 2 : 1; n += (o.segs + 1) * 2; faces += o.segs * 6; }
  const P = new Float32Array(n * 3), F = new Float32Array(n * 3), N = new Int8Array(n * 4), G = new Int8Array(n * 4), C = new Uint8Array(n * 4), UV = new Float32Array(n * 2), X = new Uint32Array(faces), SI = skinned && new Uint8Array(n * 4), SW = skinned && new Uint8Array(n * 4); let v = 0, x = 0;
  for (const { p, n: nn, ao, si, sw, z, segs } of roots) {
    const k = dot(z.flow, nn), q = 2.3, wob = (noise(p[0] * q, p[1] * q, p[2] * q) * .55 + noise(p[0] * 7, p[1] * 7, p[2] * 7) * .35 + R(-.2, .2)) * (z.mess ?? 1), base = rgb(z.base), tip = rgb(z.tip);
    let fl = unit([z.flow[0] - nn[0] * k, z.flow[1] - nn[1] * k, z.flow[2] - nn[2] * k]); const sd = cross(nn, fl); fl = unit(fl.map((c, i) => c * cos(wob) + sd[i] * sin(wob)));
    const across = cross(nn, fl), long = segs > 2, wisp = r() < (z.wisp ?? .06), L = z.len * R(.75, 1.25) * (wisp ? 1.35 : 1) * 1.12, lift = clamp(z.lift * R(.6, 1.5) + (wisp ? .14 : 0)), curl = R(-.3, .3), tone = long ? R(.78, 1.24) : R(.94, 1.12), hot = long ? r() < .1 ? R(.2, .6) : R(0, .2) : R(0, .08);
    // most lie along the body. Some stand on edge, so the outline is shaggy from every side
    const roll = r() < (long ? .32 : .05) ? R(.8, 1.35) * (r() < .5 ? -1 : 1) : long ? R(-.4, .4) : R(-.22, .22), wide = z.card * fat * R(.78, 1.25) * (wisp ? .6 : 1), cell = z.fine ? floor(r() * LOCKS) : long ? floor(r() * SHAGGY) : SHAGGY + floor(r() * (LOCKS - SHAGGY)), turn = r() < .5, hover = (z.hover ?? .007) * (z.puff ?? 1) * (long ? R(.3, 2.2) : R(.5, 1.5)), b = v;
    const path = t => { const a = t * t, out = lift * (t - a * .62) * L + hover * sqrt(t), go = (t * (1 - lift * .45) + a * lift * .2) * L, sway = curl * a * L * .4; return [0, 1, 2].map(i => fl[i] * go + nn[i] * out + across[i] * sway); };
    for (let j = 0; j <= segs; j++) {
      const t = j / segs, c = path(t), d = unit(path(min(1.05, t + .1)).map((e, i) => e - path(min(.95, t))[i])), wv = unit(cross(d, nn)), sx = wv.map((e, i) => e * cos(roll) + nn[i] * sin(roll)), dn = dot(nn, d) * .85, u = clamp(t) ** 1.6;
      for (const s of [-1, 1]) {
        const e = [0, 1, 2].map(i => c[i] + sx[i] * s * wide / 2), bn = unit([0, 1, 2].map(i => nn[i] - d[i] * dn + wv[i] * s * .3));
        for (let i = 0; i < 3; i++) { P[v * 3 + i] = (p[i] + e[i] - nn[i] * .004) * size - home[i]; F[v * 3 + i] = e[i] * size; N[v * 4 + i] = bn[i] * 127; G[v * 4 + i] = d[i] * 127; C[v * 4 + i] = clamp(mix(base[i], mix(tip[i], tip[i] * 1.4, hot), u) * tone) * 255; }
        G[v * 4 + 3] = t * 127; C[v * 4 + 3] = clamp((.3 + .7 * ao) * mix(z.deep ?? .3, 1, clamp(t * 1.7))) * 255; UV[v * 2] = (cell + .5 + (turn ? -s : s) * .485) / LOCKS; UV[v * 2 + 1] = mix(.004, .996, t);
        if (skinned) for (let i = 0; i < 4; i++) { SI[v * 4 + i] = si[i]; SW[v * 4 + i] = Math.round(sw[i] * 255); } v++;
      }
    }
    for (let j = 0; j < segs; j++) { const o = b + j * 2; X.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], x); x += 6; }
  }
  const g = new T.BufferGeometry(), put = (k, a, s, u) => g.setAttribute(k, new T.BufferAttribute(a, s, u)); put('position', P, 3); put('grown', F, 3); put('normal', N, 4, true); put('strand', G, 4, true); put('tint', C, 4, true); put('uv', UV, 2); if (skinned) { put('skinIndex', SI, 4); put('skinWeight', SW, 4, true); } g.setIndex(new T.BufferAttribute(X, 1)); return g;
}

// ---- what it is made of ----
function look(fine, shared) {
  const map = lockSheet(fine), U = { ...shared, uLock: { value: map } }, move = 'transformed-=grown*uBare;{float b=strand.w*strand.w,l=length(grown);vec3 q=position*1.7;transformed+=uWind*b*l*(.6+.4*sin(uTime*2.1+q.x+q.z*1.3)+.2*sin(uTime*5.3+q.y*2.+q.z*3.));}', head = 'attribute vec3 grown;attribute vec4 strand;uniform float uBare,uTime;uniform vec3 uWind;\n';
  const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .74, metalness: 0, alphaToCoverage: true }); mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head + 'attribute vec4 tint;varying vec4 vT;varying vec3 vS;varying vec2 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + move + 'vT=tint;vL=uv;').replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nvec3 st_=strand.xyz;\n#ifdef USE_SKINNING\nst_=(skinMatrix*vec4(st_,0.)).xyz;\n#endif\nvS=normalize(normalMatrix*st_);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT;varying vec3 vS;varying vec2 vL;uniform sampler2D uLock;').replace('#include <color_fragment>', 'vec4 lk=texture2D(uLock,vL);float hair=clamp((lk.a-.5)/max(fwidth(lk.a),.08)+.5,0.,1.);if(hair<.3)discard;float dp=clamp(vT.a,0.,1.)*mix(.5,1.12,lk.g);diffuseColor.rgb=pow(clamp(vT.rgb,0.,1.)*(.62+.8*lk.r),vec3(2.2));').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 S0=normalize(vS+vec3(1e-4)),normal=normalize(vNormal+vec3(0.,0.,1e-4));normal=normalize(normal+cross(S0,normal)*(lk.b-.5)*1.1);vec3 nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
   #if NUM_DIR_LIGHTS>0
   { // the long shine hair has: strongest where the strand lies across the light
    vec3 S=normalize(vS+vec3(1e-4)),E=normalize(vViewPosition);
    #pragma unroll_loop_start
    for(int i=0;i<NUM_DIR_LIGHTS;i++){{vec3 L=directionalLights[i].direction,H=normalize(L+E);float sh=dot(S,H),k=sqrt(max(0.,1.-sh*sh));reflectedLight.directSpecular+=directionalLights[i].color*(pow(k,70.)*.014+pow(k,16.)*.012*(.2+diffuseColor.rgb*4.))*(.4+lk.r)*smoothstep(-.15,.5,dot(normal,L))*dp*dp;}}
    #pragma unroll_loop_end
   }
   #endif`).replace('#include <opaque_fragment>', 'if(!(dot(outgoingLight,vec3(1.))<60.))outgoingLight=vec3(.02);\n#include <opaque_fragment>\ngl_FragColor.a=hair;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=dp;reflectedLight.indirectSpecular*=dp*dp*.5;reflectedLight.directDiffuse*=mix(.35,1.,dp);reflectedLight.directSpecular=min(reflectedLight.directSpecular*dp*.6,vec3(2.));'); }; mat.customProgramCacheKey = () => 'fur';
  const shade = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide, map, alphaTest: .5 }); shade.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + move + `if(uv.x>${(SHAGGY / LOCKS).toFixed(4)})transformed=vec3(0.,1e4,0.);`); }; shade.customProgramCacheKey = () => 'furshade';
  return { mat, shade };
}

export function growFur(fig, { on, at, share = 1, seed = 1, most = 3000, size = fig.size ?? 1 }) {
  const r = dice(seed * 7919 + 13), R = (a, b) => a + (b - a) * r(), U = { uBare: { value: 0 }, uWind: { value: new T.Vector3() }, uTime: { value: 0 } }, looks = {}, made = [], from = [on].flat().flatMap(k => { if (!fig.m[k]) throw Error(`growFur: no piece called ${k}. Pieces: ${Object.keys(fig.m).join(', ')}`); return fig.m[k]; }); let locks = 0, tris = 0;
  for (const skin of from) {
    const skinned = !!skin.isSkinnedMesh, joint = skinned ? null : skin.parent.name, home = skinned ? [0, 0, 0] : fig.where[joint], o = { r, R, size, home, joint, most, share, skinned }, all = scatter(skin, at, o);
    for (const fine of [false, true]) { // fine hair has its own picture, so it is a mesh of its own. Without any, there is one
      const roots = all.filter(q => !!q.z.fine === fine); if (!roots.length) continue;
      const { mat, shade } = looks[fine] ||= look(fine, U), g = strips(roots, o), m = skinned ? new T.SkinnedMesh(g, mat) : new T.Mesh(g, mat); m.customDepthMaterial = shade; m.receiveShadow = true; m.castShadow = !fine;
      fig.mesh(m, skin.parent, skin.pull.toArray(), 'fur'); if (skinned) m.bind(skin.skeleton, skin.bindMatrix); else m.position.copy(skin.position); made.push(m); locks += roots.length; tris += g.index.count / 3;
    }
  }
  if (!locks) console.warn(`growFur: nothing grew on ${[on].flat().join(', ')}. at() gave back no zone, or many is too low`);
  fig.tris += tris;
  return { meshes: made, uniforms: U, locks, tris, wind: U.uWind.value, get bare() { return U.uBare.value; }, set bare(v) { U.uBare.value = v; }, update(dt) { U.uTime.value += dt; },
    // shaves it off the figure again
    dispose() { for (const m of made) { m.parent?.remove(m); m.geometry.dispose(); fig.m.fur = fig.m.fur?.filter(q => q !== m); } if (!fig.m.fur?.length) delete fig.m.fur; fig.tris -= tris; tris = 0; made.length = 0; for (const k in looks) { looks[k].mat.dispose(); looks[k].shade.dispose(); } } };
}
