// SOLARA (a placeholder name): a sorceress of moon and fire, built from two sheets: four views, and both sides. 8 units tall, soles on y = 0, facing +z, so her right hand is on the -x side.
// 108 pixels of either sheet are 1 unit. SHEET says where each view is, for demo/sheet/ and npm run markings.
// Materials (look.js): suit = black cloth, sleeve and plum = purple cloth, wine, lining = inside of the collar and mantle, cream, panel, under = dark skirts, gold, bronze, belt, brace = leather,
//   gem, fire and ember = things that burn, rune = the mark on her glove, skin, face, inner and fold = shaded skin, white = her left glove, glove = her right, boot, heel, hair, under_ = hair beneath, seam, ink
import { V, grid, rodAt, eggAt, smin, mirror, skinOf } from 'retros/three/kit.js';
import { Figure } from 'retros/three/figure.js';
import { polyAt, solid } from 'retros/three/trim.js';
import { glide } from 'retros/three/forms.js';
import { createHead, createCollar } from 'retros/three/people.js';
import { clay, stack, hose, egg, rod, box, ring, join, both, cut, grow, turned, hullInk, smax, flipped } from 'retros/three/clay.js';
import { hull } from 'retros/three/plates.js';
import { ribbon, hit } from 'retros/three/wrap.js';
import { mark } from 'retros/three/paint.js';
import { createCloth } from 'retros/three/cloth.js';
import { createSoft } from 'retros/three/soft.js';
import { Spring } from 'retros/motion.js';
import { inkAll } from 'retros/three/cel.js';
import { createLook, STUFF, LOOKS } from './look.js';
import { fasten, tress, draped, hooped, rope, bent, pan, braid, bubble, swing, plumb, clamp, mix, smooth, curve, leaf, sweep } from './shapes.js';

const { sin, cos, max, min, abs, hypot, atan2, asin, PI } = Math, D = PI / 180;
export { LOOKS };
export const NAME = 'Solara';
export const SHEET = { art: './sheet.png', px: 108, floor: 866, views: ['front', 'right', 'back'], mid: [243, 636, 1060] };

// ---- 1. joints ----
const SH = [.66, 6.1, -.06], EL = [.95, 5.08, -.13], WR = [1.29, 4.3, .01], HP = [.45, 4.2, -.14], KN = [.64, 2.72, -.18], AN = [.84, .66, -.26], HEAD = [0, 6.74, .02], far = p => [-p[0], p[1], p[2]];
export const RIG = { hips: [null, [0, 4.6, -.05]], torso: ['hips', [0, 5.1, .08]], head: ['torso', HEAD], orb: ['hips', [.46, 5.0, .6]] };
for (const [s, f] of [['R', far], ['L', p => p]]) Object.assign(RIG, { ['pad' + s]: ['torso', f(SH)], ['arm' + s]: ['torso', f(SH)], ['fore' + s]: ['arm' + s, f(EL)], ['hand' + s]: ['fore' + s, f(WR)], ['leg' + s]: ['hips', f(HP)], ['shin' + s]: ['leg' + s, f(KN)], ['foot' + s]: ['shin' + s, f(AN)] });
// her braid: [height, depth] of each tie, and how wide and deep the hair below it swells
const TIES = [[7.12, -.76, .37, .3], [6.55, -.97, .37, .29], [6.05, -.94, .38, .31], [5.4, -.9, .34, .29], [4.87, -.9, .31, .27], [4.32, -.92, .22, .2]], TAIL = [0, 3.5, -.88], BRAID = TIES.map((_, i) => 'braid' + i);
TIES.forEach(([y, z], i) => RIG[BRAID[i]] = ['head', [0, y, z]]); for (const [k, x, y] of [['dropL', .47, 6.99], ['dropR', -.47, 6.99]]) RIG[k] = ['head', [x, y, .06]];
const BONES = Object.keys(RIG);

// ---- 2. the body: [height, x from, x to, back, front] ----
const mid = (y, w, b, f) => [y, -w, w, b, f];
const ribs = stack([mid(4.85, .5, -.36, .42), mid(5.0, .43, -.27, .43), mid(5.17, .37, -.2, .43), mid(5.33, .355, -.18, .45), mid(5.5, .385, -.2, .46), mid(5.67, .44, -.25, .45), mid(5.83, .49, -.3, .42), mid(6.0, .52, -.34, .36), mid(6.15, .5, -.35, .29), mid(6.3, .4, -.32, .2), mid(6.42, .26, -.26, .13)], { e: 2.3, k: .1 });
const bust = (x, y, z, k) => { const one = X => smin(eggAt(X, y, z, [.265, 5.82, .36], [.262, .265, .345]), eggAt(X, y, z, [.24, 6.0, .2], [.24, .24, .27]), .16), X = abs(x); return smin(one(x), one(-x), k); };
const yoke = (x, y, z) => { const X = abs(x); return smin(rodAt(X, y, z, [0, 6.3, -.1], [.62, 6.1, -.06], .14, .19), rodAt(X, y, z, [.06, 6.52, -.06], [.42, 6.27, -.1], .08, .11), .1); };
const trunk = (x, y, z) => smin(smin(ribs(x, y, z), yoke(x, y, z), .13), bust(x, y, z, .035), .07);
const neck = (x, y, z) => rodAt(x, y, z, [0, 6.2, -.1], [0, 7.0, .06], .155, .14);
const limb = hose([[...SH, .195], [.745, 5.72, -.1, .172], [.85, 5.38, -.13, .165], [...EL, .172], [1.08, 4.8, -.08, .17], [1.2, 4.52, -.02, .125], [1.29, 4.3, .01, .105]], 4, .05);
const leg = stack([[.3, .66, 1.08, -.56, .1], [.6, .66, 1.05, -.54, .07], [.83, .66, 1.01, -.51, .0], [1.0, .67, .99, -.49, -.05], [1.17, .65, .975, -.51, -.06], [1.33, .61, .985, -.54, -.05], [1.5, .54, 1.02, -.575, -.04], [1.67, .47, 1.05, -.62, -.03], [1.85, .43, 1.06, -.655, -.02], [2.0, .4, 1.06, -.66, -.02], [2.17, .385, 1.05, -.65, -.03], [2.33, .375, 1.03, -.64, -.04], [2.5, .36, .995, -.61, -.02], [2.67, .35, .96, -.53, .035], [2.83, .345, .915, -.46, .08], [3.0, .31, .885, -.43, .12], [3.17, .25, .875, -.44, .18], [3.33, .17, .885, -.48, .26], [3.5, .09, .915, -.525, .31], [3.67, .035, .94, -.555, .35], [3.83, .02, .95, -.61, .375], [4.0, .02, .935, -.715, .385], [4.17, .025, .895, -.765, .385], [4.33, .03, .84, -.77, .385], [4.5, .04, .76, -.7, .39], [4.67, .06, .67, -.57, .4], [4.8, .1, .56, -.4, .38], [4.9, .16, .42, -.28, .3]], { e: 2.2, k: .05 });
const hipsAt = stack([mid(3.86, .28, -.42, .2), mid(4.0, .45, -.5, .32), mid(4.2, .62, -.56, .37), mid(4.5, .68, -.53, .4), mid(4.67, .64, -.46, .415), mid(4.83, .55, -.37, .425), mid(5.0, .435, -.275, .43), mid(5.17, .33, -.16, .4), mid(5.35, .3, -.12, .4)], { e: 2.2, k: .06 });
const puff = (x, y) => x < -.5 ? .05 * smooth(.62, .8, -x) * smooth(5.05, 5.3, y) * smooth(6.1, 5.8, y) : 0; // her right sleeve is fuller
const topAt = (x, y, z) => max(smin(smin(trunk(x, y, z), neck(x, y, z), .1), limb(abs(x), y, z) - puff(x, y), .07), 4.9 - y > 0 && abs(x) < .6 ? 4.9 - y : -9);
const flat = (y, z) => z < 0 && y > 3.2 ? z * mix(1, 1.45, smooth(3.2, 4, y)) : z; // her seat is held in by the dress
const lowAt = (x, y, z_) => { const z = flat(y, z_), l = leg(abs(x), y, z); return y < 3.6 ? l : smin(l, hipsAt(x, y, z), mix(.04, .16, smooth(3.9, 4.4, y))); };
const waist = (x, y, z) => smin(lowAt(x, y, z), ribs(x, y, z), .06);
// how skin and cloth follow the joints. The same question for everything over one spot, so nothing pokes through
const pair = (x, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace('*', x < 0 ? 'R' : 'L'), v]));
const wTrunk = (x, y) => { const h = smooth(5.3, 4.95, y), n = smooth(6.4, 6.85, y); return { hips: h, torso: 1 - h - n, head: n }; };
const wTop = (x, y, z) => { const X = abs(x), inArm = smooth(-.03, .04, trunk(x, y, z) - limb(X, y, z)), up = smooth(.44, .72, X + (6.1 - y) * .12) * max(inArm, smooth(5.95, 6.15, y)), d = (X - EL[0]) * .35 + (EL[1] - y) * .94, f = smooth(-.16, .16, d), h = smooth(4.4, 4.2, y), t = wTrunk(x, y), a = X > .5 ? up : 0; return { hips: t.hips * (1 - a), torso: t.torso * (1 - a), head: t.head * (1 - a), ...pair(x, { 'arm*': a * (1 - f), 'fore*': a * f * (1 - h), 'hand*': a * f * h }) }; };
const wLow = (x, y, z) => { const g = smooth(4.55 - .25 * smooth(0, -.5, z), 3.75, y), s = smooth(-.05, .05, x), k = smooth(2.95, 2.5, y), f = smooth(.76, .56, y); return { hips: 1 - g, legL: g * s * (1 - k), legR: g * (1 - s) * (1 - k), ...pair(x, { 'shin*': g * k * (1 - f), 'foot*': g * k * f }) }; };

// ---- 3. solid parts ----
// the short jacket: open in front, cut off above the waist, with a black shoulder seam behind
const OPEN = glide([[5.5, .19], [5.6, .23], [5.84, .33], [6.03, .33], [6.2, .23], [6.4, .2]]), BACKSEAM = glide([[5.5, .62], [5.7, .56], [6.0, .46], [6.35, .36], [6.6, .3]]);
const jacket = (x, y, z) => { const X = abs(x), side = z > .02 ? max(OPEN(clamp(y, 5.5, 6.4)) - X, y - 6.26 + X * .1) : X - BACKSEAM(clamp(y, 5.5, 6.5)); return max(5.52 - y, side, y - 6.5, (trunk(x, y, z) - limb(X, y, z)) * 1.2 - .0, X - .62); };
const BR = [0, 6.3, .42], lean = f => turned(f, BR, [-30, 0, 0]), dia = (x, y) => (abs(x - BR[0]) / .175 + abs(y - BR[1]) / .215 - 1) * .135;
const setting = lean((x, y, z) => { const d = dia(x, y), q = z - BR[2]; return max(d, -.012 - q, q - .02 - .5 * min(-d, .035), q + .3 * -d - .08); }), stone = lean((x, y, z) => { const d = dia(x, y) + .036, q = z - BR[2]; return max(d, -q - .02, q - .03 - .9 * -d); });
// heeled shoes. SOLE is how high the underside is at each depth
const SOLE = z => .4 * smooth(.04, -.36, z), toe = z => .14 * (z + .2), shoe0 = stack([[-.02, .7, 1.0, -.42, .76], [.05, .665, 1.04, -.45, .8], [.12, .66, 1.05, -.46, .74], [.2, .67, 1.045, -.47, .58], [.28, .685, 1.03, -.47, .42], [.42, .7, 1.015, -.48, .28], [.6, .7, 1.0, -.48, .17], [.8, .69, .99, -.5, .06], [.92, .68, .98, -.5, .0]], { e: 2.4, k: .05 }), shoe = (x, y, z) => shoe0(x - toe(z), y, z);
const heel = (x, y, z) => { const q = clamp(y / .45), X = x - toe(-.38) - .85, w = mix(.085, .14, q), d = mix(.075, .11, q); return smax(max(abs(X) - w, abs(z + .375 - .02 * q) - d) , max(-y, y - .45), .02); };
// the caged ember at her hip
const OC = [.6, 4.4, .74], OR = .27;

const parts = {
  top: { bend: ['torso'], apart: ['low'], c: 'suit', f: topAt, lo: [-1.5, 4.88, -.5], hi: [1.5, 7.05, .8], h: .027, inlay: [[(x, y, z) => max(6.72 - y, -9), 'skin'], [jacket, 'wine'], [(x, y, z) => max(x + .55, trunk(x, y, z) < limb(-x, y, z) ? .02 : -.02), 'sleeve']] },
  low: { bend: ['hips'], c: 'suit', f: lowAt, lo: [-1.2, .5, -.85], hi: [1.2, 5.42, .52], h: .036, seam: 0, inlay: [[(x, y) => y - 1.7, 'boot']] },
  handL: { on: 'handL', c: 'white', f: null, lo: [1.05, 3.2, -.35], hi: [1.72, 4.45, .42], h: .0185, seam: 0 },
  handR: { on: 'handR', c: 'glove', f: null, lo: [-1.72, 3.2, -.35], hi: [-1.05, 4.45, .42], h: .0185 },
  gloveL: { on: 'foreL', c: 'white', lay: 1, f: both(.015, grow(limb, .02), (x, y, z) => max((y - 5.0) - (x - 1.0) * 1.1, 4.3 - y)), lo: [.8, 4.22, -.4], hi: [1.5, 5.4, .25], h: .02, seam: 0 },
  wristL: { on: 'foreL', c: 'white', lay: 2, f: join(.015, rod([1.258, 4.41, -.004], [1.262, 4.4, -.003], .128), rod([1.276, 4.35, .003], [1.28, 4.34, .003], .126)), lo: [1.0, 4.15, -.25], hi: [1.5, 4.6, .25], h: .018, seam: 0 },
  braceR: { on: 'foreR', c: 'brace', lay: 1, f: flipped(both(.015, grow(limb, .045), (x, y) => max(y - 5.12 - (x - 1) * .4, 4.36 - y))), lo: [-1.55, 4.25, -.42], hi: [-.75, 5.35, .28], h: .02, seam: .012 },
  setting: { on: 'torso', c: 'gold', lay: 4, hard: true, f: setting, lo: [-.24, 6.02, .22], hi: [.24, 6.58, .7], h: .015, seam: 0 }, stone: { on: 'torso', c: 'gem', lay: 5, hard: true, f: stone, lo: [-.16, 6.1, .26], hi: [.16, 6.5, .68], h: .013, seam: 0, inlay: [[lean((x, y) => .062 - (abs(x) * 1.25 + abs(y - BR[1])) > 0 ? 1 : (abs(x) * 1.25 + abs(y - BR[1])) - .1), 'fire']] },
  shoe: { on: 'footL', both: true, c: 'boot', f: (x, y, z) => smax(shoe(x, y, z), SOLE(z) - y, .015), lo: [.45, -.02, -.65], hi: [1.4, 1.0, .95], h: .02, seam: .01, inlay: [[(x, y, z) => { const X = abs(x - toe(z) - .85); return max(.44 + X * -.55 - z, y - .4); }, 'gold'], [(x, y, z) => y - SOLE(z) - .085, 'gold']] },
  heel: { on: 'footL', both: true, c: 'heel', lay: 1, f: heel, lo: [.6, -.03, -.62], hi: [1.15, .5, -.15], h: .018, seam: .012 },
  ember: { on: 'orb', c: 'ember', lay: 0, f: egg(OC, OR), lo: OC.map(v => v - .32), hi: OC.map(v => v + .32), h: .03, seam: 0 },
};
const HAND = (() => { const L = [[WR, [1.38, 4.0, .1], .115, .115, .06], [WR, [1.4, 4.0, -.08], .115, .11, .06], [[1.38, 4.02, .1], [1.46, 3.86, .12], .11, .085, .05], [[1.4, 4.0, -.08], [1.46, 3.86, -.12], .11, .08, .05]], Z = [.135, .015, -.1, -.205], E = [0, .02, .0, .07];
  for (let i = 0; i < 4; i++) { const z = Z[i], e = E[i], r = [.072, .07, .067, .06][i]; L.push([[1.46, 3.88, z], [1.5, 3.68 + e * .5, z + .01], r + .008, r, .02], [[1.5, 3.68 + e * .5, z + .01], [1.43, 3.51 + e, z + .02], r, r - .004, .01], [[1.43, 3.51 + e, z + .02], [1.31, 3.39 + e, z + .03], r - .004, r - .016, .01]); }
  L.push([[1.3, 4.17, .1], [1.235, 4.02, .23], .1, .085, .05], [[1.235, 4.02, .23], [1.2, 3.88, .27], .08, .076, .02], [[1.2, 3.88, .27], [1.19, 3.76, .275], .074, .062, .01]); return L; })();
parts.handL.f = (x, y, z) => { let d = 9; for (const [a, b, r, r2, k] of HAND) d = smin(d, rodAt(x, y, z, a, b, r, r2), k); return d; }; parts.handR.f = flipped(parts.handL.f);
parts.handR.inlay = [[(x_, y, z) => { const x = -x_; return x < 1.33 && z > .14 ? y - 3.985 + (x - 1.2) * .25 : y - 3.72 - (x - 1.46) * .3; }, 'skin']];
const handF = parts.handL.f;

// ---- 4. things laid on the arms ----
const across = glide([[3.4, .12], [4.0, -.02], [4.4, -.12], [4.8, -.2], [5.3, -.28]]), armX = glide([[4.1, 1.33], [4.3, 1.29], [4.52, 1.2], [4.8, 1.08], [5.08, .95], [5.4, .85]]), armZ = glide([[4.1, .01], [4.3, .01], [4.52, -.02], [4.8, -.08], [5.08, -.13], [5.4, -.11]]), away = glide([[3.4, 1.66], [3.62, 1.7], [3.9, 1.69], [4.1, 1.61], [4.25, 1.54], [4.4, 1.47], [4.6, 1.4]]);
const sleeve = (x, y, z) => min(limb(x, y, z), hypot(x - armX(y), z - armZ(y)) - .1), cast = (a, y) => { const S = sin(a), C = cos(a); let lo = 0, hi = .5; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; sleeve(armX(y) + C * m, y, armZ(y) + S * m) < 0 ? lo = m : hi = m; } return lo; };
const ROUND = Array.from({ length: 61 }, (_, j) => Array.from({ length: 35 }, (_, i) => cast(-1.7 + i * .1, 4.1 + j * .02))), wrapped = (a, y) => { const i = clamp((a + 1.7) / 3.4) * 34, j = clamp((y - 4.1) / 1.2) * 60, i0 = min(33, i | 0), j0 = min(59, j | 0), u = i - i0, v = j - j0; return mix(mix(ROUND[j0][i0], ROUND[j0][i0 + 1], u), mix(ROUND[j0 + 1][i0], ROUND[j0 + 1][i0 + 1], u), v); };
const onArm = (z, y, up = 0) => { const free = smooth(4.5, 4.22, y), q = z - across(y), a = clamp((z - mix(armZ(y), across(y), .45)) / .21, -1.7, 1.7), r = wrapped(a, y) + .042 + .03 * max(0, 1 - a * a) + .1 * smooth(4.98, 5.26, y) + up, p = [armX(y) + r * cos(a), y, armZ(y) + r * sin(a)], f = [away(y) - 2 * q * q + up, y, z]; return p.map((v, i) => mix(v, f[i], free)); };
// a guard on her right forearm, drawn on the left and mirrored: a plate, and three burning stones down it
const PLATE_W = bent([[3.98, .015], [4.18, .15], [4.34, .185], [4.5, .135], [4.68, .185], [4.84, .15], [5.02, .2], [5.2, .19], [5.38, .03]]), wristOff = y => .035 * smooth(4.45, 4.2, y), armSpot = (z, y, up) => { const a = z / .2, r = wrapped(clamp(a, -1.7, 1.7), clamp(y, 4.12, 5.28)), Y = max(y, 4.12), drop = min(0, y - 4.12) * .42; return [armX(Y) + (r + up) * cos(a) - drop, y, armZ(Y) + (r + up) * sin(a)]; };
const guard = () => { const at = (u, v, up) => { const y = mix(5.38, 3.98, v), w = PLATE_W(y), z = (u * 2 - 1) * w; return armSpot(z - .01, y, up + .03 * (1 - abs(u * 2 - 1))); }, plate = leaf((u, v) => at(u, v, .075), .05, 'bronze', 14, 70), edge = s => leaf((u, v) => { const y = mix(5.37, 3.99, v), w = PLATE_W(y), k = min(.045, w * .8); return armSpot(s * (w - k * u) - .01, y, .09); }, .05, 'gold', 3, 80);
  const gemAt = (y, w, h) => { const P = (z, dy, up) => armSpot(z - .01, y + dy, up), O = [[0, h], [w, 0], [0, -h], [-w, 0]], I = k => O.map(([a, b]) => [a * k, b * k]), frame = hull([...O.map(([a, b]) => P(a, b, .08)), ...I(.72).map(([a, b]) => P(a, b, .155))], 'bronze', { bevel: .006, step: .3 }), rim = [0, 1, 2, 3].map(i => { const a = I(.8)[i], b = I(.8)[(i + 1) % 4]; return sweep([P(a[0], a[1], .148), P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .148), P(b[0], b[1], .148)], .016, .016, [1, 0, 0], 'gold', { sharp: 1, seg: 8, n: 4 }); });
    return [frame, ...rim, hull([...I(.62).map(([a, b]) => P(a, b, .15)), ...I(.56).map(([a, b]) => P(a, b, .172))], 'fire', { bevel: .004, step: .3 }), hull([...I(.4).map(([a, b]) => P(a, b, .165)), P(0, 0, .2)], 'gem', { bevel: .003, step: .3 })]; };
  return [plate, edge(1), edge(-1), ...gemAt(5.03, .145, .185), ...gemAt(4.68, .14, .175), ...gemAt(4.35, .135, .17)]; };
const cuffRing = (y0, y1, low, up, th, c) => { const f = grow(limb, 0); return hooped(f, y => [armX(clamp(y, 4.1, 5.4)), armZ(clamp(y, 4.1, 5.4))], low, up, th).sheet(c, .045, 56, 3); };
const bands = () => [cuffRing(0, 0, (s, c) => 5.14 + .1 * max(0, s), (s, c) => 5.24 + .12 * max(0, s), .075, 'gold'), cuffRing(0, 0, () => 4.36, () => 4.45, .062, 'bronze')];
// the edge of her long glove: a point on the outside
const cuffL = () => [cuffRing(0, 0, (s, c) => 4.86 + .34 * max(0, s) ** 1.3 - .04 * c, (s, c) => 5.0 + .34 * max(0, s) ** 1.3 - .04 * c, .032, 'plum'), cuffRing(0, 0, (s, c) => 4.98 + .34 * max(0, s) ** 1.3 - .04 * c, (s, c) => 5.05 + .38 * max(0, s) ** 1.3 - .04 * c, .042, 'gold')];
// the rune on the back of her hand
const runes = () => { const P = (z, y) => hit(handF, [2.2, y, z], [-1, 0, 0]).toArray(), C = [-.02, 4.06], line = (l, w, n = 24) => ribbon(handF, l.map(([z, y]) => P(z, y)), w, 'rune', { raise: .006, n, across: 3 }); return [line(Array.from({ length: 17 }, (_, i) => [C[0] + .085 * cos(i / 16 * 2 * PI), C[1] + .1 * sin(i / 16 * 2 * PI)]), .009, 48), line([[-.02, 4.3], [-.02, 4.23], [-.02, 4.16]], .008), line([[-.02, 3.96], [-.02, 3.88], [-.02, 3.8]], [.008, .008, .003]), line([[-.02, 4.12], [-.02, 4.06], [-.02, 4.0]], .008), line([[-.055, 4.075], [-.02, 4.12], [.015, 4.075]], .007), line([[-.045, 4.02], [-.02, 3.995], [.005, 4.02]], .006)]; };

// ---- 5. mantle, shoulder cap, collars ----
const MANTLE = draped([[[-.24, 6.3, .42], [-.44, 6.46, .22], [-.5, 6.5, -.1], [-.42, 6.48, -.36], [-.34, 6.42, -.44]], [[-.25, 6.25, .47], [-.86, 6.42, .32], [-1.12, 6.47, -.12], [-.9, 6.45, -.48], [-.4, 6.36, -.5]], [[-.26, 6.17, .51], [-.88, 5.93, .47], [-1.64, 5.42, -.56, 1], [-.98, 5.98, -.72], [-.44, 6.26, -.53]]], true);
const CAP = draped([[[.36, 6.36, .3], [.46, 6.45, .16], [.5, 6.46, -.1], [.46, 6.44, -.32], [.38, 6.38, -.42]], [[.44, 6.3, .34], [.72, 6.38, .22], [.86, 6.36, -.08], [.74, 6.36, -.36], [.46, 6.31, -.46]], [[.56, 6.06, .37], [.84, 5.99, .3], [1.0, 5.9, -.1], [.88, 5.95, -.44], [.62, 6.02, -.5]]]);
const hem = (w, u0 = 0, u1 = .995) => (a, t) => { const u = mix(u0, u1, t); return [u, mix(1 - (typeof w === 'function' ? w(u) : w), 1, a)]; };
// crescents. O: a place on something, (across, up) => [x, y, z]. gap: which way it opens, in degrees, 90 is up
const crescent = (O, r, gap, c = 'gold', { thick = .62, th = .03, open = 62 } = {}) => leaf((s, t) => { const a = (gap + open + t * (360 - 2 * open)) * D, w = r * thick * sin(PI * clamp(t, .012, .988)) ** .8, k = r - w * s; const cx = -cos(gap * D) * r * 0; return O(cx + cos(a) * k, sin(a) * k); }, th, c, 5, 44);
const onDraped = (m, u0, v0, du, dv, up) => (x, y) => { const u = u0 + x * du, v = v0 - y * dv, p = V(...m.at(u, v)), a = V(...m.at(u + .02, v)).sub(p), b = V(...m.at(u, v + .02)).sub(p), n = V().crossVectors(b, a).normalize(); if (n.y < 0) n.negate(); return p.addScaledVector(n, up).toArray(); };
const mantle = () => [MANTLE.sheet('plum', .05, 48, 16), MANTLE.trim(hem(u => .06 + .11 * min(1, u * 4, (1 - u) * 4)), 'gold', .085, 4, 96), leaf((u, v) => { const p = MANTLE.at(mix(.01, .985, u), mix(.1, .97, v)); return [p[0] * .985 + .0, p[1] - .045, p[2] * .95]; }, .02, 'lining', 40, 12), crescent(onDraped(MANTLE, .45, .67, -.36, .62, .036), .235, 62, 'gold', { th: .03 })];
const cap = () => [CAP.sheet('plum', .045, 40, 14), CAP.trim(hem(.17), 'gold', .075, 4, 70)];
// the great collar: a bowl round her head, rising to two horns behind
const half = l => [...l, ...l.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2], ...p.slice(3)])], BOWL = draped([half([[.3, 6.22, .47], [.4, 6.38, .28], [.46, 6.45, .05], [.45, 6.47, -.15], [.4, 6.48, -.3], [.3, 6.48, -.4], [.18, 6.48, -.46], [0, 6.48, -.5]]), half([[.31, 6.23, .475], [.68, 6.42, .2], [.98, 6.58, -.12], [1.09, 6.74, -.42], [1.02, 6.82, -.62], [.82, 6.76, -.7], [.5, 6.68, -.7], [0, 6.64, -.68]]), half([[.33, 6.25, .48], [.84, 6.47, .2], [1.2, 6.76, -.2], [1.27, 7.08, -.58], [.84, 7.54, -.9, 1], [1.0, 7.16, -.86], [.74, 6.86, -.82], [0, 6.78, -.76]])]);
const bowlOut = (u, v, d) => { const p = V(...BOWL.at(u, v)), a = V(...BOWL.at(min(1, u + .008), v)).sub(V(...BOWL.at(max(0, u - .008), v))), b = V(...BOWL.at(u, min(1, v + .03))).sub(V(...BOWL.at(u, max(0, v - .03)))), n = V().crossVectors(a, b).normalize(), out = V(p.x, -.5, p.z + .1); if (n.dot(out) < 0) n.negate(); return p.addScaledVector(n, d).toArray(); };
const bowl = () => [leaf((u, v) => bowlOut(u, v, .012), .026, 'panel', 110, 16), leaf((u, v) => bowlOut(u, v * .99, -.014), .024, 'lining', 110, 16), // one solid rim over the edge of both sheets, narrower inside the horns and coming to a point at their tips
  solid(grid(6, 220, (q, t) => { const e = min(t, 1 - t), tip = bumpy((e - .286) / .012), tall = max(.12, V(...BOWL.at(t, 1)).distanceTo(V(...BOWL.at(t, .5))) * 2), w = mix(.1, .055, smooth(.24, .34, e)) * smooth(-.004, .03, e) * (1 - .55 * tip), h = .046 * (1 - .45 * tip), [a, d] = [[1, 1], [.45, 1.12], [0, .8], [0, -.8], [.45, -1.12], [1, -1], [1, 1]][Math.round(q * 6)]; return bowlOut(t, 1 - a * w / tall, d * h); }, 'gold'))], bumpy = x => Math.exp(-x * x);
const collar = () => { const c = createCollar([[.045, 6.36, .3], [.22, 6.4, .22], [.29, 6.42, 0], [.25, 6.44, -.2], [.14, 6.45, -.3], [0, 6.45, -.33]], [[.15, 6.73, .3], [.27, 6.74, .19], [.31, 6.75, -.02], [.27, 6.77, -.22], [.15, 6.78, -.32], [0, 6.78, -.35]]); return [c.wall('suit', 0, .03, 0, .93), c.wall('gold', -.01, .045, .9, 1.02), ...c.ends('gold', -.01, .05, 0, 1)]; };

// ---- 6. head and hair ----
const FWD = .04, skull = createHead({ skull: [[6.72, .05, .4, -.08], [6.75, .085, .435, -.1], [6.79, .13, .455, -.12], [6.85, .19, .468, -.16], [6.92, .25, .478, -.2], [7.0, .3, .49, -.24], [7.08, .335, .5, -.28], [7.16, .353, .507, -.32], [7.25, .363, .522, -.36], [7.35, .366, .545, -.4], [7.45, .355, .545, -.42], [7.55, .325, .5, -.4], [7.65, .27, .41, -.34], [7.74, .18, .27, -.22], [7.8, .08, .12, -.08], [7.82, .03, .06, 0]].map(([y, w, f, b]) => [y, w, f - FWD, b - FWD]),
  jaw: [[-.65, 6.9], [-.06, 6.95], [.02, 6.97], [.09, 6.9], [.18, 6.81], [.32, 6.745], [.42, 6.725], [.7, 6.725]].map(([z, y]) => [z - FWD, y]), nose: [[6.975, 0], [6.995, .022], [7.015, .07], [7.035, .092], [7.06, .084], [7.11, .05], [7.18, .016], [7.25, .003], [7.3, 0]], lips: [[6.835, 0], [6.87, .02], [6.9, .022], [6.915, .012], [6.94, .026], [6.975, 0]], eyes: { x: .2, y: 7.215 }, square: .55 });
// An ear, modelled as one surface: a rolled rim, a groove, the inner fold, a deep bowl, the small flap in front of the hole, and a lobe. Drawn flat as [back, up], then stood on the side of the head
const EARRAW = curve([[.0, .06], [.004, .108], [.034, .146], [.078, .152], [.118, .124], [.136, .07], [.13, .012], [.108, -.036], [.084, -.078], [.062, -.118], [.03, -.134], [.004, -.112], [-.004, -.06], [-.004, 0], [.0, .06]].map(p => [...p, 0])), EARS = Array.from({ length: 144 }, (_, k) => { const o = V(); for (let i = -3; i <= 3; i++) o.add(EARRAW.getPoint((k / 144 + i * .014 + 1) % 1)); return o.divideScalar(7); }), EARLINE = { getPoint: a => EARS[Math.round(a * 144) % 144] };
const EAR = { at: [.362, 7.125, .135], turn: 34 * D, lean: 8 * D, size: 1.06 }, onEar = (u, v, h) => { const { at, turn, lean, size } = EAR, a = (u * cos(lean) + v * sin(lean)) * size, b = (v * cos(lean) - u * sin(lean)) * size, o = h * size; return [at[0] + a * sin(turn) + o * cos(turn), at[1] + b, at[2] - a * cos(turn) + o * sin(turn)]; };
const bump = (d, w) => Math.exp(-(d * d) / (w * w)), relief = (s, u, v) => { const back = smooth(-.01, .04, u + max(0, v - .06) * .8), low = smooth(-.05, -.1, v), rim = .03 * bump(s - .86, .11) * back * (1 - low), fold = .02 * bump(hypot((u - .066) * 1.05, (v - .02) * .72) - .05, .013) * smooth(.045, .07, u) * (1 - low), bowl = -.032 * bump(hypot(u - .044, (v + .012) * .7), .034), flap = .026 * bump(hypot(u - .008, (v + .012) * .8), .016), knob = .014 * bump(hypot(u - .062, v + .062), .014), lobe = .012 * low * (1 - s * s); return .026 + rim + fold + bowl + flap + knob + lobe; };
const earAt = (a, s) => { const e = EARLINE.getPoint(a), u = mix(.055, e.x, s), v = mix(.0, e.y, s); return [u, v, relief(s, u, v)]; };
const ear = () => { const N = 34, B = 8, body = solid(grid(72, N + B, (a, t) => { const j = Math.round(t * (N + B)); if (j <= N) { const s = j / N, [u, v, h] = earAt(a, min(.999, s)); return onEar(u, v, h * mix(1, .45, smooth(.93, 1, s))); } const k = (j - N) / B, [u, v] = earAt(a, 1 - .75 * k); return onEar(u, v, -.05 * sin(k * PI / 2)); }, 'skin', { close: 1 }));
  const shade = (pts, w, c) => { const k = curve(pts.map(q => [...q, 0])); return leaf((s, t) => { const q = k.getPoint(t), g = k.getTangent(t), o = (s - .5) * w * sin(PI * clamp(t, .02, .98)) ** .6, u = q.x - g.y * o, v = q.y + g.x * o; let hi = 1, lo = 0; const d = hypot(u - .055, v); let best = 1, bd = 9; for (let i = 0; i < 72; i++) { const e = EARLINE.getPoint(i / 72), x = e.x - .055, y = e.y, l = hypot(x, y), m = 1 - (x * (u - .055) + y * v) / (l * d + 1e-6); if (m < bd) { bd = m; best = l; } } return onEar(u, v, relief(min(1, d / best), u, v) + .0015); }, .003, c, 6, 30); };
  return [body, shade([[.026, .092], [.052, .118], [.086, .112], [.106, .07], [.1, .02], [.084, -.02]], .017, 'fold'), shade([[.05, .034], [.062, .01], [.056, -.022], [.036, -.034]], .036, 'fold')]; };
EAR.at[2] = .07; EAR.turn = 28 * D; { const p = onEar(.03, -.11, .012); RIG.dropL[1] = p; RIG.dropR[1] = far(p); }
const head = () => { const f = skull.face(); f.g.translate(0, 0, FWD); return [f, ...ear(), ...mirror(ear())]; };
// a long drop in each ear: a hoop, a star of wire, and a spike
const drop = (s, big) => () => { const [x0, y0, z] = RIG.dropL[1], x = x0 * s, k = big, up = [0, 0, 1], w = (l, r) => sweep(l.map(([a, b]) => [x + a * k, y0 - b * k, z]), r, r, up, 'gold', { sharp: 1, seg: 8, n: 20 }); return [w([[0, 0], [0, .05], [0, .11]], .009), w([[0, .1], [-.05, .17], [-.065, .235], [-.04, .31], [0, .36]], .013), w([[0, .1], [.05, .17], [.065, .235], [.04, .31], [0, .36]], .013), w([[0, .14], [0, .23], [0, .33]], .007), w([[-.055, .2], [0, .25], [.055, .2]], .007), w([[-.05, .29], [0, .25], [.05, .29]], .007), sweep([[x, y0 - .34 * k, z], [x, y0 - .4 * k, z], [x, y0 - .52 * k, z]], [.012, .024, 0], [.01, .012, 0], up, 'gold', { sharp: 1.4, seg: 8, n: 16 })]; };
const S = (w, p, c = 'hair', { belly = .45, th = .09, root = .55, turned = 1 } = {}) => tress(p, w, th, c, { belly, root, turned });
const EDGE = [[.62, 8.2], [.6, 7.72], [.5, 7.66], [.36, 7.56], [.22, 7.42], [.1, 7.3], [.02, 7.12], [-.04, 6.9], [-.04, 6.3], [-2, 6.3], [-2, 8.2]];
const massAt = stack([[6.5, -.32, .32, -.42, .2], [6.7, -.42, .4, -.52, .3], [6.9, -.52, .5, -.62, .36], [7.1, -.58, .55, -.69, .42], [7.3, -.62, .56, -.72, .46], [7.5, -.54, .48, -.66, .5], [7.7, -.4, .36, -.5, .5], [7.84, -.22, .22, -.3, .36], [7.9, -.08, .1, -.12, .12]], { e: 2.1, k: .08 });
const hair = () => [
  // the long sweep past her right eye, from a parting left of the middle
  S(.13, [[.12, 7.62, .5], [.0, 7.8, .54], [-.18, 7.76, .52], [-.37, 7.58, .42], [-.53, 7.36, .24], [-.67, 7.15, .04], [-.74, 6.98, -.05], [-.68, 6.82, -.02], [-.54, 6.72, .08]], 'hair', { belly: .42, turned: -1 }),
  S(.1, [[.04, 7.68, .54], [-.08, 7.76, .58], [-.26, 7.6, .54], [-.43, 7.36, .39], [-.56, 7.13, .17], [-.62, 6.92, .08], [-.54, 6.7, .16], [-.38, 6.51, .34], [-.34, 6.36, .5], [-.44, 6.22, .57], [-.58, 6.17, .56]], 'hair', { belly: .5, th: .075 }),
  S(.04, [[-.52, 7.05, .12], [-.58, 6.86, .16], [-.48, 6.7, .26], [-.46, 6.58, .34], [-.56, 6.53, .36]], 'hair', { th: .035 }),
  S(.15, [[.1, 7.7, .42], [-.04, 7.84, .43], [-.28, 7.76, .34], [-.5, 7.52, .14], [-.62, 7.28, -.08], [-.64, 7.04, -.2], [-.52, 6.86, -.24]], 'hair', { belly: .4, turned: -1 }),
  // her right side, drawn back over the ear to the nape
  ...[[.34, .12, 7.5, -.02], [.24, -.02, 7.36, -.1], [.12, -.16, 7.22, -.2]].map(([z0, z1, y1, z2], i) => S(.17, [[.02, 7.84 - i * .01, z0], [-.24, 7.82 - i * .04, z0 - .04], [-.46, 7.6 - i * .05, z1], [-.57, 7.34 - i * .03, z1 - .12], [-.55, 7.08, z2 - .16], [-.42, 6.88 - i * .02, z2 - .24]], 'hair', { belly: .5, turned: i % 2 ? 1 : -1 })),
  // her left: a lock before the ear, the rest behind it
  S(.08, [[.12, 7.66, .5], [.24, 7.7, .45], [.36, 7.5, .3], [.43, 7.3, .17], [.5, 7.14, .12], [.54, 6.96, .14], [.45, 6.83, .18]], 'hair', { belly: .45, th: .05 }),
  S(.15, [[.1, 7.72, .42], [.24, 7.8, .38], [.42, 7.62, .16], [.53, 7.42, -.06], [.61, 7.22, -.24], [.6, 7.0, -.34], [.46, 6.86, -.34]], 'hair', { belly: .5 }),
  ...[[.3, .08, 7.46, -.1], [.18, -.06, 7.32, -.2]].map(([z0, z1, y1, z2], i) => S(.17, [[.06, 7.85, z0], [.27, 7.8 - i * .04, z0 - .04], [.46, 7.6 - i * .05, z1], [.57, 7.32 - i * .03, z1 - .12], [.54, 7.06, z2 - .16], [.4, 6.88, z2 - .24]], 'hair', { belly: .5, turned: i % 2 ? -1 : 1 })),
  // behind, everything is drawn in to the first tie
  ...[[-.62, 1], [-.36, 1], [-.12, 1], [.12, -1], [.36, -1], [.62, -1]].map(([x, f]) => S(.19, [[x * .25, 7.86, -.12], [x * .7, 7.8 - abs(x) * .22, -.34], [x * .92, 7.55 - abs(x) * .2, -.56], [x * .75, 7.32 - abs(x) * .1, -.72], [x * .3, 7.16, -.79], [x * .06, 7.09, -.79]], 'hair', { belly: .45, th: .1, root: .5, turned: f })),
  ...[-1, 1].map(k => S(.17, [[k * .5, 7.12, -.3], [k * .5, 6.98, -.48], [k * .36, 6.95, -.66], [k * .14, 7.04, -.76], [0, 7.1, -.78]], 'hair', { belly: .4, turned: -k })),
];
const PLAIT = [[-.46, 7.06, -.56], [-.53, 7.3, -.46], [-.5, 7.55, -.3], [-.31, 7.76, -.12], [0, 7.85, 0], [.31, 7.76, -.12], [.5, 7.55, -.3], [.53, 7.3, -.46], [.46, 7.06, -.56]];
const slim = l => { for (const p of l) { const P = p.g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * mix(1, .86, smooth(6.55, 6.95, P.getY(i)))); p.g.computeVertexNormals(); } return l; }; // drawn a little too wide, then drawn in
const mass = () => skinOf((x, y, z) => smax(massAt(x * 1.2, y, z), polyAt(EDGE, z, y) * .9, .02), [-.75, 6.4, -.85], [.7, 8, .6], .03, 'under_', { quiet: true });
const BUBBLES = Object.fromEntries(TIES.map(([y, z, w, d], i) => { const next = TIES[i + 1], tail = !next, len = y - (next ? next[0] : TAIL[1]) - (tail ? 0 : .02), dz = next ? next[1] - z : 0; return [BRAID[i], [BRAID[i], [0, 0, -1], () => { const p = bubble([0, y, z], len, w, d, 'hair', { lobes: tail ? 4 : 6, tail, turn: i % 2 ? -.5 : .5 }), P = p.g.attributes.position; for (let j = 0; j < P.count; j++) P.setZ(j, P.getZ(j) + dz * (y - P.getY(j)) / len); p.g.computeVertexNormals(); const r = max(.095, w * .37), t = Array.from({ length: 14 }, (_, j) => { const a = j / 14 * 2 * PI; return [sin(a) * r, y + .0, z + cos(a) * r * .85]; }); return [p, ...[-.032, .0, .032].map(q => sweepRing(t.map(v => [v[0], v[1] + q, v[2]]), .026, 'bronze'))]; }]]; }));
function sweepRing(pts, r, c) { return rope(pts, r, c, { closed: true, strands: 1, twist: .01, seg: 10 }); }

// ---- 7. the dress: every layer lies on one ring of cloth, so none can cut into another ----
const RX = glide([[.3, 1.27], [1.4, 1.34], [2.4, 1.29], [3.4, 1.1], [4.3, .87], [4.87, .65], [5.05, .49], [5.2, .4]]), ZF = glide([[.3, .82], [1.4, .86], [2.2, .85], [3.4, .74], [4.3, .6], [4.87, .5], [5.05, .45], [5.2, .42]]), ZB = glide([[.3, .84], [1.2, .95], [1.8, .95], [2.6, .84], [3.4, .72], [4.3, .58], [4.87, .42], [5.05, .32], [5.2, .24]]);
const ringAt = (deg, y, up_ = 0) => { const up = up_ * mix(.3, 1, smooth(5.12, 4.55, y)), a = deg * D, s = sin(a), c = cos(a); return [s * (RX(y) + up), y, c * ((c > 0 ? ZF : ZB)(y) + up)]; }, skirtAt = (u, v) => ringAt(180 + u * 360, mix(5.12, .48, v));
const P_ = o => pan(ringAt, o), sideOf = k => l => l.map(v => v * k), pleats = (n, k) => (u, v) => k * sin(u * PI * 2 * n) * smooth(.1, .6, v);
const HEMU = [[0, .92], [.06, .5], [.13, .95], [.2, .72], [.27, 1.02], [.34, .78], [.42, .98], [.5, .54], [.58, .98], [.66, .78], [.73, 1.02], [.8, .72], [.87, .95], [.94, .5], [1, .92]].map(([u, y]) => [u, y]);
const UNDER = P_({ T: [-180, 180], B: [-180, 180], top: 5.05, hem: HEMU, up: -.12, pleat: pleats(9, .022) });
const layers = k => { const T = (a, b) => k > 0 ? [a, b] : [-a, -b], flip = l => l; return {
  creamF: P_({ T: T(8, 44), B: T(12, 66), top: 4.7, hem: flip([[0, 1.05], [.3, 1.42], [.36, 1.6], [.42, 1.12], [1, 1.32]]), up: -.03, pleat: pleats(2.2, .028) }),
  creamB: P_({ T: T(172, 145), B: T(168, 134), top: 4.6, hem: flip([[0, .74], [.5, .95], [.62, 1.1], [.7, 1.5], [1, 1.42]]), up: -.03, pleat: pleats(1.2, .028) }),
  tail: P_({ T: T(30, 146), B: T(60, 138), top: 4.9, hem: flip([[0, .8], [.42, 1.36], [.5, 1.42], [.6, 1.3], [1, .78]]), up: .055, pleat: (u, v) => .022 * sin(u * 19) * smooth(.1, .6, v) + .1 * smooth(.72, .97, v) }),
  flap: P_({ T: T(9, 146), B: T(17, 139), top: 5.0, hem: glide([[0, 3.2], [.14, 2.98], [.3, 2.72], [.45, 2.46], [.58, 2.36], [.7, 2.5], [.85, 2.95], [1, 3.4]]), up: .11, pleat: (u, v) => .022 * sin(u * 16) * v * smooth(.2, .45, u) + .1 * smooth(.6, 1, v) * bumpy((u - .5) / .3) }) }; };
const SIDES = { L: layers(1), R: layers(-1) };
const TABARD = P_({ T: [-11, 11], B: [-20, 20], top: 5.02, hem: [[0, 2.24], [.5, 1.76], [1, 2.24]], up: .15, lean: .8 }), APRON = P_({ T: [142, 218], B: [138, 222], top: 5.05, hem: [[0, 3.4], [.5, 2.44], [1, 3.4]], up: .15 }), FALL = P_({ T: [163, 197], B: [159.5, 200.5], top: 4.4, hem: [[0, 1.22], [.5, .78], [1, 1.22]], up: .05 });
const YOKE = P_({ T: [-172, 172], B: [-168, 168], top: 5.12, hem: [[0, 4.72], [.1, 4.6], [.22, 4.82], [.32, 4.62], [.41, 4.86], [.5, 4.66], [.59, 4.86], [.68, 4.62], [.78, 4.82], [.9, 4.6], [1, 4.72]], up: .17 });
// drawings on the cloth. across is measured along it, so a circle stays round
const onRing = (a0, up) => (x, y) => { const a = a0 * D, r = hypot(cos(a) * RX(y), sin(a) * (cos(a) > 0 ? ZF : ZB)(y)); return ringAt(a0 + x / r / D, y, up); };
const fill = (O, A, B, c, { th = .02, nu = 5, nv = 40, smoothly = true } = {}) => { const f = l => { const k = curve(l.map(p => [p[0], p[1], 0])); return t => k.getPointAt(clamp(t)); }, a = f(A), b = f(B); return leaf((s, t) => { const p = a(t).lerp(b(t), s); return O(p.x, p.y); }, th, c, nu, nv); };
const flame = (a0, k) => { const O = onRing(a0, .155), q = l => l.map(([x, y]) => [(x - 178) / 108 * k, (866 - y) / 108 + .02]); return [fill(O, q([[183, 440], [178, 478], [164, 503], [161, 525], [170, 545], [169, 562]]), q([[183.5, 440], [185, 478], [172, 503], [176, 522], [180, 540], [170, 562]]), 'cream'), fill(O, q([[189, 478], [190, 498], [181, 512], [177, 524], [174, 542], [169, 562]]), q([[190, 478], [197, 503], [195, 523], [188, 540], [182, 552], [170, 562]]), 'cream')]; };
const spike = (O, x, y, dx, dy, w, c = 'gold') => { const l = hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w; return leaf((s, t) => { const k = (s * 2 - 1) * (t < .22 ? t / .22 : 1 - (t - .22) / .78); return O(x + dx * t + nx * k, y + dy * t + ny * k); }, .02, c, 3, 16); };
const hoop = (O, x, y, r, w, c, n = 64) => leaf((s, t) => { const a = t * 2 * PI, k = r + (s - .5) * w; return O(x + cos(a) * k, y + sin(a) * k); }, .024, c, 3, n), disc = (O, x, y, r, c) => leaf((s, t) => { const a = t * 2 * PI; return O(x + cos(a) * r * s, y + sin(a) * r * s); }, .018, c, 4, 28);
const star = (O, x, y, r) => [0, 1, 2, 3].map(i => { const a = i * 90 * D + .1; return spike(O, x, y, cos(a) * r, sin(a) * r, r * .22, 'fire'); });
const crest = () => { const O = onRing(180, .182), U = onRing(180, .2), C = 3.83, M = [90, 18, -52, -128, 162].map(a => [cos(a * D) * .475, C + sin(a * D) * .475]); return [hoop(O, 0, C, .475, .045, 'gold', 96), ...M.flatMap(([x, y]) => [disc(O, x, y, .115, 'ember_'), hoop(U, x, y, .108, .034, 'gold', 32), ...star(U, x, y, .07)]), crescent((x, y) => O(x, C + .02 + y), .21, 90, 'gold', { thick: .56, th: .024, open: 38 }), spike(O, .24, C, .17, 0, .025), spike(O, -.24, C, -.17, 0, .025), spike(O, 0, C - .2, 0, -.34, .03), spike(O, 0, C - .5, 0, -.34, .03), spike(O, 0, C + .36, 0, -.13, .02), ...[-1, 1].map(k => spike(O, k * .16, C - .16, k * .13, -.13, .012))]; };
const sigil = () => { const O = onRing(0, .18); return [spike(O, 0, 2.44, 0, .36, .032), crescent((x, y) => O(x, 2.36 + y), .115, -90, 'gold', { thick: .5, th: .022, open: 40 }), spike(O, 0, 2.24, 0, -.27, .026)]; };
const relabel = l => { for (const p of l) if (p.c === 'ember_') { p.c = 'lining'; } return l; };
const both_ = f => [SIDES.L, SIDES.R].flatMap(f);
const DRESS = { under: () => [UNDER.sheet('under', .026, 150, 26)], cream: () => both_(s => [s.creamF.sheet('cream', .024, 24, 30), s.creamB.sheet('cream', .024, 20, 30)]), wine: () => both_(s => [s.tail.sheet('wine', .026, 40, 32)]), flaps: () => [...both_(s => [s.flap.sheet('wine', .028, 56, 28), s.flap.foot(.035, 'bronze', 0, 1, .038)]), ...flame(37, 1), ...flame(-37, -1)],
  fall: () => [FALL.sheet('panel', .026, 14, 34), FALL.side(0, .055), FALL.side(1, .055), FALL.foot(.07)], apron: () => [APRON.sheet('panel', .028, 34, 26), APRON.side(0, .05), APRON.side(1, .05), APRON.foot(.075, 'gold', 0, 1, .045, .012, 60), ...relabel(crest())], tabard: () => [TABARD.sheet('panel', .028, 14, 38), TABARD.side(0, .05), TABARD.side(1, .05), TABARD.foot(.085), ...sigil()], yoke: () => [YOKE.sheet('suit', .026, 110, 8), YOKE.foot(.03, 'bronze', 0, 1, .036, .01, 160)] };
// ropes slung round her hips: each point is [degrees round, height]
const slung = (l, r = .03, up = .21) => sweep(l.map(([a, y]) => ringAt(a, y, up)), r, r, [0, 1, 0], 'gold', { sharp: 1, seg: 9, n: 44 });
const slings = () => [slung([[38, 5.12], [10, 5.02], [-20, 4.86], [-48, 4.76], [-72, 4.72]]), slung([[36, 5.06], [22, 4.86], [10, 4.76], [0, 4.86], [-8, 4.98]], .024), slung([[-8, 4.98], [-14, 4.74], [-30, 4.42], [-50, 4.34], [-68, 4.48], [-72, 4.76]]), slung([[-9, 4.9], [-18, 4.46], [-36, 4.16], [-54, 4.12], [-74, 4.34], [-82, 4.6], [-80, 4.76]], .03, .2), slung([[-72, 4.74], [-92, 4.86], [-125, 5.0], [-160, 5.06], [-178, 5.06]]), slung([[-78, 4.72], [-96, 4.4], [-118, 4.3], [-136, 4.5], [-146, 4.9]]), slung([[38, 5.1], [62, 4.84], [90, 4.8], [125, 5.0], [160, 5.06], [178, 5.06]]), slung([[84, 4.8], [100, 4.4], [120, 4.3], [137, 4.5], [147, 4.9]]), slung([[46, 5.0], [64, 4.6], [82, 4.5], [98, 4.66]], .026)];

// ---- 8. at her waist ----
const WAIST = (a, b, o, c) => hooped(waist, () => [0, .08], a, b, o).sheet(c, .035, 80, 3);
const belt = () => [WAIST(() => 5.2, () => 5.33, .04, 'belt'), WAIST(() => 5.31, () => 5.44, .05, 'belt'), WAIST(() => 5.425, () => 5.455, .062, 'bronze'), WAIST((s, c) => 5.14 - .03 * s, (s, c) => 5.23 - .03 * s, .07, 'bronze'), crescent((x, y) => [x, 5.36 + y, .555], .055, 0, 'gold', { thick: .5, th: .02, open: 50 })];
// the caged ember: a ring, a link, a cage of bent wire, a cap and a spike
const cage = () => { const w = (f, r = .024) => rope(Array.from({ length: 24 }, (_, i) => f(i / 24 * 2 * PI)), r, 'gold', { closed: true, strands: 1, twist: .01, seg: 9 }), R = .33, [x, y, z] = OC, hoopAt = a => w(t => [x + sin(t) * R * cos(a), y + cos(t) * R * 1.02, z + sin(t) * R * sin(a)]);
  return [...[8, 68, 128].map(a => hoopAt(a * D)), w(t => [x + cos(t) * R, y + .05 + .05 * sin(2 * t), z + sin(t) * R], .02), w(t => [x + cos(t) * R * .99, y - .03 - .1 * sin(t + .6), z + sin(t) * R * .99], .018), w(t => [.46 + sin(t) * .095, 5.02 + cos(t) * .095, .67 + .0 * t], .03), sweep([[.47, 4.94, .67], [.52, 4.87, .7], [.57, 4.8, .73]], [.03, .026, .03], [.03, .026, .03], [1, 0, 0], 'bronze', { sharp: 1, seg: 9, n: 10 }), sweep([[x - .02, y + .42, z], [x, y + .37, z], [x, y + .32, z]], [.03, .07, .05], [.03, .07, .05], [1, 0, 0], 'gold', { sharp: 1, seg: 12, n: 12 }), sweep([[x, y - .3, z], [x, y - .36, z], [x, y - .41, z], [x, y - .52, z]], [.05, .075, .045, 0], [.05, .075, .045, 0], [1, 0, 0], 'gold', { sharp: 1, seg: 12, n: 18 })]; };

// ---- 9. put together ----
const made = clay({ rig: RIG, parts, seam: .014, ink: 'ink' }), soft = made.soft, bind = (l, w) => { const L = [l].flat(9); for (const p of L) fasten(p, BONES, w); return L; }, refasten = (name, f) => { const old = soft[name]; soft[name] = () => bind(old(), f); };
refasten('top', wTop); refasten('low', wLow);
{ const f = made.pieces.ember[2]; made.pieces.ember[2] = () => mark(f(), () => [0, 0, 0, 1]); }
const lineOn = (f, w, pts, r_, c, side = 1, o = {}) => bind(ribbon(f, pts.map(([x, y]) => hit(f, [x, y, side * 3], [0, 0, -side]).toArray()), r_, c, { raise: .012, n: 60, across: 5, ...o }), w);
soft.lapels = () => [1, -1].flatMap(k => [...lineOn(topAt, wTop, [6.27, 6.2, 6.1, 6.0, 5.88, 5.75, 5.62, 5.54].map(y => [k * OPEN(y), y]), .028, 'gold', 1, { raise: .022 }), ...lineOn(topAt, wTop, [6.42, 6.25, 6.05, 5.85, 5.65, 5.54].map(y => [k * BACKSEAM(y), y]), .026, 'gold', -1, { raise: .02 }), ...lineOn(topAt, wTop, [[k * .22, 6.26], [k * .34, 6.2], [k * .46, 6.14]], .02, 'gold', 1, { raise: .02 })]);
const HEM = hooped(trunk, () => [0, .06], (s, c) => 5.5, (s, c) => 5.585, .022); soft.jacketHem = () => { const cutAt = asin(.42) * 0 + 27, f = (a0, a1) => leaf((s, t) => { const a = mix(a0, a1, t); return HEM.at(((a / 360 - .5) % 1 + 1) % 1, s); }, .045, 'gold', 4, 80); return bind([f(cutAt, 360 - cutAt)], wTrunk); };
soft.seams = () => [...lineOn(topAt, wTop, [[0, 5.98], [0, 5.7], [0, 5.46]], [.003, .008, .006], 'seam', 1, { raise: .005 })];
const ANKLE = hooped((x, y, z) => min(leg(x, y, z), shoe(x, y, z)), y => [(leg.read(0, clamp(y, .35, 9)) + leg.read(1, clamp(y, .35, 9))) / 2, -.2], (s, c) => .74 - .3 * abs(s) - .06 * max(0, -c), (s, c) => .83 - .3 * abs(s) - .06 * max(0, -c), .03), ankle = () => [ANKLE.sheet('gold', .045, 64, 3)];
const on = (joint, f, pull = [0, 0, 0]) => [joint, pull, f];
export const PIECES = { ...made.pieces, ...BUBBLES, guardR: on('foreR', () => mirror(guard())), bandsR: on('foreR', () => mirror(bands())), cuffL: on('foreL', cuffL), runes: on('handL', runes), mantle: on('padR', mantle, [-.6, .3, 0]), cap: on('padL', cap, [.5, .3, 0]), bowl: on('torso', bowl, [0, .3, -.4]), collar: on('torso', collar), head: on('head', head), dropL: on('dropL', drop(1, 1)), dropR: on('dropR', drop(-1, .85)), mass: on('head', mass), hair: on('head', () => slim(hair())), plait: on('head', () => braid(PLAIT, .17, 9, 'hair', [0, 7.25, -.1])),
  belt: on('hips', belt), cage: on('orb', cage), ankleL: on('shinL', ankle), ankleR: on('shinR', () => mirror(ankle())), ...Object.fromEntries(Object.entries(DRESS).map(([k, f]) => [k, on('hips', f)])), slings: on('hips', slings) };

// ---- 10. for the animator. [note, x, y, z] in degrees ----
const no = [0, 0];
export const GUIDE = { hips: ['The root. Move its position to drop, lift or shift the whole body', [-20, 24], [-180, 180], [-14, 14]], torso: ['Waist. Carries chest, arms and head', [-12, 24], [-30, 30], [-12, 12]], head: ['Neck. Her braid swings by itself', [-10, 12], [-35, 35], [-8, 8]] };
for (const [s, w, z, l] of [['R', 'Right', [-60, 6], [-25, 4]], ['L', 'Left', [-6, 60], [-4, 25]]]) Object.assign(GUIDE, { ['arm' + s]: [w + ' shoulder. The mantle over it follows part of the way', [-80, 35], [-35, 35], z], ['fore' + s]: [w + ' elbow. Bends one way', [-110, 4], [-45, 45], [-6, 6]], ['hand' + s]: [w + ' wrist', [-35, 35], [-25, 25], [-20, 20]], ['leg' + s]: [w + ' hip', [-60, 28], [-20, 20], l], ['shin' + s]: [w + ' knee. Bends one way', [0, 95], no, no], ['foot' + s]: [w + ' ankle', [-25, 25], [-10, 10], [-10, 10]] });

// ---- 11. weight and cloth ----
const halfOf = (k, x) => smooth(-.12, .12, k * x), ROOT = glide([[5.5, .42], [5.62, .32], [5.8, .2], [6.0, .14], [6.2, .12]]), breast = k => (x, y, z) => halfOf(k, x) * smooth(ROOT(clamp(y, 5.5, 6.2)) - .04, ROOT(clamp(y, 5.5, 6.2)) + .17, z) * smooth(5.5, 5.64, y) * smooth(6.22, 5.98, y) * smooth(.62, .5, abs(x));
const bustSpot = k => ({ joint: 'torso', at: [k * .27, 5.83, .42], weight: breast(k), pieces: ['top', 'lapels', 'seams'], feel: [170, 13], sag: .045, drawn: .8, limit: .07, wall: [[0, 0, 1], .04], splay: [[k, -.2, 0], .4] }); // held in by the jacket, so firm
const SPOTS = { bustL: bustSpot(1), bustR: bustSpot(-1), lock: { joint: 'head', root: [-.4, 7.3, .5], at: [-.42, 6.5, .5], weight: (x, y, z) => x < -.2 && z > .22 ? smooth(7.15, 6.25, y) : 0, pieces: ['hair'], feel: [90, 7], sag: .12, limit: .22, wall: [[0, 0, 1], .02] } };
const LEGS = ['L', 'R'].flatMap(s => { const k = s === 'L' ? 1 : -1, m = p => [k * p[0], p[1], p[2]]; return [{ rod: [m([.45, 4.2, -.02]), m([.62, 2.78, -.12]), .36], joint: 'leg' + s }, { rod: [m([.62, 2.7, -.16]), m([.8, 1.0, -.24]), .32], joint: 'shin' + s }]; }).concat([{ ball: [[0, 4.4, 0], .55], joint: 'hips' }]);

export class Model extends Figure {
  constructor(options) {
    super({ rig: RIG, pieces: PIECES, body: { bones: BONES }, soft, extra: made.extra, seed: 44, stuff: STUFF, follow: { padL: ['armL', .45], padR: ['armR', .35] }, surfaces: ({ size }) => createLook({ size, head: HEAD }), ...options });
    hullInk(inkAll(this)); this.soft = createSoft(this, { spots: SPOTS, pieces: [] });
    this.cloths = { dress: createCloth(this, { joint: 'hips', pieces: [...Object.keys(DRESS), 'slings'], at: skirtAt, cols: 31, rows: 13, keep: 240, body: LEGS }) };
    this.braid = swing(this, { root: 'head', names: BRAID, last: TAIL, stiff: .012, balls: [{ joint: 'torso', at: [0, 6.75, -.38], r: .5 }, { joint: 'torso', at: [0, 6.0, -.1], r: .62 }, { joint: 'torso', at: [0, 5.4, 0], r: .62 }, { joint: 'hips', at: [0, 4.6, -.12], r: .62 }, { joint: 'hips', at: [0, 3.8, -.1], r: .74 }] });
    this.sway = { orb: [new Spring(), new Spring()], drop: [new Spring(), new Spring()], was: null }; this.settle();
  }
  // what hangs straight down: the ember at her hip and her earrings
  settle() { super.settle(); if (!this.sway) return this; this.g.updateMatrixWorld(true); const s = this.sway; plumb(this, 'orb', s.orb.map(q => q.x)); for (const k of ['dropL', 'dropR']) plumb(this, k, s.drop.map(q => q.x)); this.braid.put(); return this; }
  // every frame, after posing and settle()
  live(dt) { const s = this.sway, at = k => this.j[k].getWorldPosition(V()), o = at('orb'), h = at('dropL'); if (s.was && dt > 0) { for (const [k, p, q, stiff, damp] of [['orb', o, s.was[0], 60, 3.2], ['drop', h, s.was[1], 110, 4]]) [p.x - q.x, p.z - q.z].forEach((d, i) => { s[k][i].kick(clamp(-d / this.size * 5, -1.5, 1.5) * .6); s[k][i].to(0, stiff, damp, dt); s[k][i].x = clamp(s[k][i].x, -.6, .6); }); } s.was = [o, h];
    this.braid.gravity = this.soft.gravity; this.braid.down = Array.isArray(this.soft.down) ? this.soft.down : [0, -1, 0]; this.braid.update(dt); this.settle(); this.soft.update(dt); for (const k in this.cloths) this.cloths[k].update(dt); }
  // after a teleport or a cut. The dress can't start inside a raised leg, so she stands for a moment and moves into the pose again, unseen
  calm() { const pose = Object.entries(this.j).map(([k, o]) => [o, o.quaternion.clone(), o.position.clone()]); super.reset(); this.soft.reset(); this.braid.reset(); this.sway.was = null; for (const k in this.cloths) this.cloths[k].reset();
    for (let i = 1; i <= 90; i++) { const t = min(1, i / 45); for (const [o, q, p] of pose) { o.quaternion.identity().slerp(q, t); o.position.copy(o.rest).lerp(p, t); } this.settle(); this.live(1 / 60); } return this; }
}
