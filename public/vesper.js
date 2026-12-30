// VESPER (a placeholder name): an assassin in a dark suit, red cloth and gold-edged plate, built from a four-view sheet. 8 units tall, soles on y = 0, facing +z, so her right hand is on the -x side.
// 108 pixels of the sheet are 1 unit. SHEET says where each view is, for demo/sheet/ and npm run markings.
// Materials (look.js): suit, glove, seam = drawn lines, skin, face, inner and fold = shaded skin, plate = grey-brown armour, lining = inside of armour, red and reddark = cloth, gold, bronze = darker gold,
//   belt, blade, gem, gemlit = its bright facet, boot, cap = toe cap, sole, hair, under = dark hair beneath, streak = red hair, ink
import { V, grid, rodAt, eggAt, smin, mirror } from 'retros/three/kit.js';
import { Figure } from 'retros/three/figure.js';
import { polyAt, solid } from 'retros/three/trim.js';
import { curve, glide, leaf, sweep } from 'retros/three/forms.js';
import { createHead, createCollar } from 'retros/three/people.js';
import { clay, stack, hose, egg, rod, box, ring, join, both, cut, grow, slab, front, sideways, drawn, turned, hullInk, smax, flipped } from 'retros/three/clay.js';
import { poly, path, blade, } from 'retros/three/gear.js';
import { hull } from 'retros/three/plates.js';
import { ribbon, hit } from 'retros/three/wrap.js';
import { createCloth } from 'retros/three/cloth.js';
import { createSoft } from 'retros/three/soft.js';
import { inkAll } from 'retros/three/cel.js';
import { createLook, STUFF, LOOKS } from './look.js';
import { fasten, tress, hanging, draped, hooped, clamp, mix, smooth } from './shapes.js';

const { sin, cos, max, min, abs, hypot, atan2, PI } = Math, D = PI / 180;
export { LOOKS };
export const NAME = 'Vesper';
export const SHEET = { art: './sheet.png', px: 108, floor: 866, views: ['front', 'right', 'back'], mid: [252, 652, 1048] };

// ---- 1. joints ----
const SH = [.66, 6.1, -.06], EL = [.95, 5.08, -.13], WR = [1.29, 4.3, .01], HP = [.45, 4.2, -.14], KN = [.64, 2.72, -.18], AN = [.84, .66, -.26], HEAD = [0, 6.74, .02], far = p => [-p[0], p[1], p[2]];
export const RIG = { hips: [null, [0, 4.6, -.05]], torso: ['hips', [0, 5.1, .08]], head: ['torso', HEAD] };
for (const [s, f] of [['R', far], ['L', p => p]]) Object.assign(RIG, { ['pad' + s]: ['torso', f(SH)], ['arm' + s]: ['torso', f(SH)], ['fore' + s]: ['arm' + s, f(EL)], ['hand' + s]: ['fore' + s, f(WR)], ['leg' + s]: ['hips', f(HP)], ['shin' + s]: ['leg' + s, f(KN)], ['foot' + s]: ['shin' + s, f(AN)] });
RIG.charmA = ['hips', [.33, 4.87, .5]]; RIG.charmB = ['hips', [.56, 4.87, .47]];
const BONES = Object.keys(RIG);

// ---- 2. the body: [height, x from, x to, back, front] ----
const mid = (y, w, b, f) => [y, -w, w, b, f];
const ribs = stack([mid(4.85, .5, -.36, .42), mid(5.0, .43, -.27, .43), mid(5.17, .37, -.2, .43), mid(5.33, .355, -.18, .45), mid(5.5, .385, -.2, .46), mid(5.67, .44, -.25, .45), mid(5.83, .49, -.3, .42), mid(6.0, .52, -.34, .36), mid(6.15, .5, -.35, .29), mid(6.3, .4, -.32, .2), mid(6.42, .26, -.26, .13)], { e: 2.3, k: .1 });
const bust = (x, y, z, k) => { const one = X => smin(eggAt(X, y, z, [.265, 5.82, .36], [.262, .265, .345]), eggAt(X, y, z, [.24, 6.0, .2], [.24, .24, .27]), .16), X = abs(x); return smin(one(x), one(-x), k); };
const yoke = (x, y, z) => { const X = abs(x); return smin(rodAt(X, y, z, [0, 6.3, -.1], [.62, 6.1, -.06], .14, .19), rodAt(X, y, z, [.06, 6.52, -.06], [.42, 6.27, -.1], .08, .11), .1); };
const trunk = (x, y, z) => smin(smin(ribs(x, y, z), yoke(x, y, z), .13), bust(x, y, z, .035), .07);
const neck = (x, y, z) => rodAt(x, y, z, [0, 6.2, -.1], [0, 7.0, .06], .155, .14);
const limb = hose([[...SH, .195], [.745, 5.72, -.1, .172], [.85, 5.38, -.13, .165], [...EL, .172], [1.08, 4.8, -.08, .17], [1.2, 4.52, -.02, .125], [1.29, 4.3, .01, .105]], 4, .05);
const topAt = (x, y, z) => max(smin(smin(trunk(x, y, z), neck(x, y, z), .1), limb(abs(x), y, z), .07), 4.9 - y > 0 && abs(x) < .6 ? 4.9 - y : -9);
const leg = stack([[.3, .66, 1.08, -.56, .1], [.6, .66, 1.05, -.54, .07], [.83, .66, 1.01, -.51, .0], [1.0, .67, .99, -.49, -.05], [1.17, .65, .975, -.51, -.06], [1.33, .61, .985, -.54, -.05], [1.5, .54, 1.02, -.575, -.04], [1.67, .47, 1.05, -.62, -.03], [1.85, .43, 1.06, -.655, -.02], [2.0, .4, 1.06, -.66, -.02], [2.17, .385, 1.05, -.65, -.03], [2.33, .375, 1.03, -.64, -.04], [2.5, .36, .995, -.61, -.02], [2.67, .35, .96, -.53, .035], [2.83, .345, .915, -.46, .08], [3.0, .31, .885, -.43, .12], [3.17, .25, .875, -.44, .18], [3.33, .17, .885, -.48, .26], [3.5, .09, .915, -.525, .31], [3.67, .035, .94, -.555, .35], [3.83, .02, .95, -.61, .375], [4.0, .02, .935, -.715, .385], [4.17, .025, .895, -.765, .385], [4.33, .03, .84, -.77, .385], [4.5, .04, .76, -.7, .39], [4.67, .06, .67, -.57, .4], [4.8, .1, .56, -.4, .38], [4.9, .16, .42, -.28, .3]], { e: 2.2, k: .05 });
const hipsAt = stack([mid(3.86, .28, -.42, .2), mid(4.0, .45, -.5, .32), mid(4.2, .62, -.56, .37), mid(4.5, .68, -.53, .4), mid(4.67, .64, -.46, .415), mid(4.83, .55, -.37, .425), mid(5.0, .435, -.275, .43), mid(5.17, .33, -.16, .4), mid(5.35, .3, -.12, .4)], { e: 2.2, k: .06 });
const lowAt = (x, y, z) => { const l = leg(abs(x), y, z); return y < 3.6 ? l : smin(smin(l, eggAt(abs(x), y, z, [.43, 4.27, -.44], [.4, .4, .35]), .05), hipsAt(x, y, z), mix(.04, .16, smooth(3.9, 4.4, y))); };
const waist = (x, y, z) => smin(lowAt(x, y, z), ribs(x, y, z), .06);

// how skin and cloth follow the joints. The same question for everything over one spot, so nothing pokes through
const pair = (x, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace('*', x < 0 ? 'R' : 'L'), v]));
const wTrunk = (x, y) => { const h = smooth(5.3, 4.95, y), n = smooth(6.4, 6.85, y); return { hips: h, torso: 1 - h - n, head: n }; };
const wTop = (x, y, z) => { const X = abs(x), inArm = smooth(-.03, .04, trunk(x, y, z) - limb(X, y, z)), up = smooth(.44, .72, X + (6.1 - y) * .12) * max(inArm, smooth(5.95, 6.15, y)), d = (X - EL[0]) * .35 + (EL[1] - y) * .94, f = smooth(-.16, .16, d), h = smooth(4.4, 4.2, y), t = wTrunk(x, y), a = X > .5 ? up : 0; return { hips: t.hips * (1 - a), torso: t.torso * (1 - a), head: t.head * (1 - a), ...pair(x, { 'arm*': a * (1 - f), 'fore*': a * f * (1 - h), 'hand*': a * f * h }) }; };
const wLow = (x, y, z) => { const g = smooth(4.55 - .25 * smooth(0, -.5, z), 3.75, y), s = smooth(-.05, .05, x), k = smooth(2.95, 2.5, y), f = smooth(.76, .56, y); return { hips: 1 - g, legL: g * s * (1 - k), legR: g * (1 - s) * (1 - k), ...pair(x, { 'shin*': g * k * (1 - f), 'foot*': g * k * f }) }; };

// ---- 3. what the parts are cut from ----
const NECKLINE = [[-.35, 6.05], [-.2, 5.88], [0, 5.68], [.2, 5.88], [.35, 6.05], [.32, 6.24], [.22, 6.45], [.24, 7.2], [-.24, 7.2], [-.22, 6.45], [-.32, 6.24]], open = (x, y, z) => z > 0 ? polyAt(NECKLINE, x, y) : max(6.36 - y, abs(x) - .3);
const round = (x, z, c) => atan2(abs(x - c[0]), z - c[1]); // the way round from the front, 0 to PI
const strap = (body, y0, w, th = .035) => (x, y, z) => smax(body(x, y, z) - th, abs(y - y0(x, z)) - w, .02);
// the mantle over her right shoulder: two tiers, a flap in front and one down her back, all on two flared shapes
// Its tips point out and back, so a front, side and back view each see the same corner
const TIER1 = draped([[[-.1, 6.36, .4], [-.36, 6.47, .24], [-.45, 6.5, -.1], [-.34, 6.5, -.38], [.02, 6.47, -.5]], [[-.12, 6.31, .455], [-.7, 6.4, .3], [-.97, 6.42, -.2], [-.62, 6.42, -.54], [.02, 6.4, -.56]], [[-.14, 6.245, .48], [-.86, 6.155, .36], [-1.33, 5.9, -.8, 1], [-.68, 6.03, -.79], [-.04, 6.32, -.62]]], true);
const TIER2 = draped([[[-.14, 6.3, .38], [-.36, 6.4, .2], [-.45, 6.42, -.1], [-.34, 6.42, -.36], [-.05, 6.38, -.48]], [[-.22, 6.2, .41], [-.8, 6.15, .28], [-1.09, 6.05, -.25], [-.76, 6.05, -.62], [-.22, 6.15, -.58]], [[-.34, 6.08, .43], [-1.0, 5.74, .33], [-1.53, 5.27, -.78, 1], [-.92, 5.5, -.84], [-.38, 5.8, -.74]]]);
const FLAP = draped([[[-.12, 6.3, .47], [-.36, 6.03, .49], [-.6, 5.83, .47], [-.87, 5.62, .45]], [[-.3, 6.38, .37], [-.62, 6.26, .4], [-.72, 5.98, .45], [-.87, 5.62, .45]]]);
const BACKFLAP = draped([[[.56, 6.4, -.3], [.3, 6.2, -.5], [-.02, 5.9, -.61], [-.34, 5.63, -.76], [-.62, 5.41, -.92]], [[.02, 6.48, -.44], [-.2, 6.38, -.6], [-.42, 6.08, -.73], [-.48, 5.76, -.85], [-.62, 5.41, -.92]]]);
const TORN = draped([[[-.4, 6.05, .34], [-.65, 6.02, .3], [-.8, 6.02, .22], [-.92, 6, .1], [-1.0, 5.95, -.1]], [[-.47, 5.6, .33], [-.8, 5.55, .32], [-.93, 5.55, .27], [-1.1, 5.5, .15], [-1.22, 5.45, -.12]], [[-.57, 5.2, .3], [-1.2, 4.94, .31, 1], [-1.03, 5.27, .24, 1], [-1.4, 5.07, .12, 1], [-1.36, 5.3, -.15]]]);
// her left shoulder
const PADL = draped([[[.1, 6.36, .39], [.4, 6.46, .2], [.46, 6.48, -.1], [.4, 6.46, -.35], [.28, 6.43, -.44]], [[.12, 6.32, .44], [.64, 6.37, .28], [.8, 6.36, -.06], [.7, 6.36, -.36], [.32, 6.34, -.48]], [[.15, 6.25, .47], [.64, 6.1, .41], [1.0, 5.82, -.06, 1], [.72, 6.08, -.48], [.36, 6.22, -.5]]], true);
// belts, greaves and ankle bands: rings laid on the body. s is how far round to the side
const legAxis = y => [(leg.read(0, y) + leg.read(1, y)) / 2, (leg.read(2, y) + leg.read(3, y)) / 2], A = abs;
const CHEST = hooped(trunk, () => [0, .1], (x, z, s, c) => c > 0 ? 5.475 - .15 * A(s) : 5.31 + .015 * A(s), (x, z, s, c) => c > 0 ? 5.59 - .16 * A(s) : 5.42 + .01 * A(s), .022);
const slantA = (x, z) => 4.985 - .24 * x + .1 * z, slantB = (x, z) => 4.85 + .46 * x + (.1 * smooth(0, .3, x) - .06 * smooth(0, -.3, x)) * smooth(0, .2, z);
const BELTA = hooped(waist, () => [0, .05], (x, z) => slantA(x, z) - .075, (x, z) => slantA(x, z) + .075, .062), BELTB = hooped(waist, () => [0, 0], (x, z) => slantB(x, z) - .072, (x, z) => slantB(x, z) + .072, .03);
const GREAVE = hooped(leg, legAxis, (x, z, s, c) => 1.24 + (s > 0 ? .56 : .4) * A(s) + .08 * smooth(.3, -.9, c), (x, z, s, c) => 1.93 + (s > 0 ? .5 : .24) * A(s) + .04 * smooth(.3, -.9, c), (s, v) => .07 + .05 * (1 - A(s)) + .035 * v);
const BAND = hooped((x, y, z) => min(leg(x, y, z), shoe(x - toe(z), y, z)), legAxis, (x, z, s) => .855 - .4 * A(s), (x, z, s) => 1.0 - .4 * A(s), s => .03 + .025 * (1 - A(s)));
const legRing = f => Object.fromEntries([['L', 1], ['R', -1]].map(([s, k]) => [s, () => k > 0 ? f() : mirror(f())]));
// forearm plates and claws, drawn from her side: [depth, height]
const across = glide([[3.4, .12], [4.0, -.02], [4.4, -.12], [4.8, -.2], [5.3, -.28]]), armX = glide([[4.1, 1.33], [4.3, 1.29], [4.52, 1.2], [4.8, 1.08], [5.08, .95], [5.4, .85]]), armZ = glide([[4.1, .01], [4.3, .01], [4.52, -.02], [4.8, -.08], [5.08, -.13], [5.4, -.11]]), away = glide([[3.4, 1.66], [3.62, 1.7], [3.9, 1.69], [4.1, 1.61], [4.25, 1.54], [4.4, 1.47], [4.6, 1.4]]);
const sleeve = (x, y, z) => min(limb(x, y, z), hypot(x - armX(y), z - armZ(y)) - .1), cast = (a, y) => { const S = sin(a), C = cos(a); let lo = 0, hi = .5; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; sleeve(armX(y) + C * m, y, armZ(y) + S * m) < 0 ? lo = m : hi = m; } return lo; };
const GUARD = [[-.3, 5.24], [.02, 4.84], [-.05, 4.62], [-.03, 4.47], [.03, 4.36], [-.1, 4.2], [-.2, 4.32], [-.2, 4.5], [-.28, 4.66], [-.43, 4.76], [-.39, 4.98]], CLAW = path([[-.235, 4.31, 1], [-.17, 4.4], [-.13, 4.52, 1], [-.07, 4.45], [.02, 4.38, 1], [.0, 4.2], [.03, 4.0], [.09, 3.76], [.16, 3.54, 1], [.03, 3.68], [-.1, 3.92], [-.18, 4.12]], 5), JEWEL = [[-.245, 4.92], [-.13, 4.78], [-.135, 4.64], [-.075, 4.42], [-.075, 4.2], [-.16, 4.4], [-.205, 4.58], [-.29, 4.76]];
const ROUND = Array.from({ length: 61 }, (_, j) => Array.from({ length: 35 }, (_, i) => cast(-1.7 + i * .1, 4.1 + j * .02))), wrapped = (a, y) => { const i = clamp((a + 1.7) / 3.4) * 34, j = clamp((y - 4.1) / 1.2) * 60, i0 = min(33, i | 0), j0 = min(59, j | 0), u = i - i0, v = j - j0; return mix(mix(ROUND[j0][i0], ROUND[j0][i0 + 1], u), mix(ROUND[j0 + 1][i0], ROUND[j0 + 1][i0 + 1], u), v); };
// a point on them. Down to the wrist it is wrapped round the glove, with a low crown along the middle, so nothing floats. Below the wrist the blade leaves the arm and curves clear of the hand
const onArm = (z, y, up = 0) => { const free = smooth(4.5, 4.22, y), q = z - across(y), a = clamp((z - mix(armZ(y), across(y), .45)) / .21, -1.7, 1.7), r = wrapped(a, y) + .042 + .03 * max(0, 1 - a * a) + .1 * smooth(4.98, 5.26, y) + up, p = [armX(y) + r * cos(a), y, armZ(y) + r * sin(a)], f = [away(y) - 2 * q * q + up, y, z]; return p.map((v, i) => mix(v, f[i], free)); };
const bent = l => y => { let k = 0; while (k < l.length - 2 && y > l[k + 1][0]) k++; return mix(l[k][1], l[k + 1][1], clamp((y - l[k][0]) / (l[k + 1][0] - l[k][0]))); }; // straight runs between hard corners
const edgeB = bent([[4.2, -.12], [4.32, -.225], [4.5, -.235], [4.66, -.3], [4.76, -.44], [4.98, -.395], [5.24, -.285]]), edgeF = bent([[4.2, -.1], [4.36, .04], [4.47, -.03], [4.62, -.045], [4.84, .035], [5.0, -.09], [5.24, -.275]]);
const guard = () => { const at = (u, v, up = 0) => { const y = mix(5.24, 4.2, v), b = edgeB(y), f = edgeF(y); return onArm(mix(b, f, u), y, up); }, rim = (side) => leaf((u, v) => { const y = mix(5.24, 4.24, v), b = edgeB(y), f = edgeF(y), w = min(.1, (f - b) * .5), w2 = min(.085, (f - b) * .5); return side ? onArm(f - w2 * u, y, .012) : onArm(b + w * u, y, .012); }, .062, 'gold', 5, 60); return [leaf((u, v) => at(u, v), .05, 'plate', 16, 50), rim(0), rim(1)]; };
// two flat faces from the edges up to a ridge, and a flat back
const claw = () => { const c = l => { const k = curve(l.map(([z, y]) => [0, y, z])); return t => { const p = k.getPoint(t); return [p.z, p.y]; }; }, back = c([[-.13, 4.6], [-.2, 4.44], [-.235, 4.3], [-.18, 4.1], [-.09, 3.9], [.03, 3.69], [.165, 3.52]]), fore = c([[-.1, 4.6], [-.04, 4.46], [.025, 4.36], [.005, 4.18], [.035, 3.98], [.09, 3.75], [.165, 3.52]]), mid_ = c([[-.12, 4.6], [-.12, 4.44], [-.1, 4.3], [-.07, 4.1], [-.01, 3.92], [.07, 3.72], [.165, 3.52]]), rise = v => .085 * min(1, .35 + v * 3) * (1 - v ** 2.5);
  const face = e => leaf((u, v) => { const a = e(v), b = mid_(v); return onArm(mix(a[0], b[0], u), mix(a[1], b[1], u), .012 + rise(v) * u); }, .014, 'blade', 6, 60); return [face(back), face(fore), leaf((u, v) => { const a = back(v), b = fore(v); return onArm(mix(a[0], b[0], u), mix(a[1], b[1], u), -.004); }, .014, 'blade', 6, 60)]; };
const jewel = () => { const g = (pts, ridge, c) => hull([...pts.map(([z, y]) => onArm(z, y, .015)), ...pts.map(([z, y]) => onArm(z, y, -.02)), ...ridge.map(([z, y, h]) => onArm(z, y, h))], c, { bevel: .004, step: .3 }); return [g([[-.245, 4.95], [-.13, 4.78], [-.295, 4.76]], [[-.215, 4.775, .1]], 'gemlit'), g([[-.13, 4.782], [-.295, 4.762], [-.2, 4.5], [-.115, 4.5]], [[-.215, 4.77, .1], [-.155, 4.5, .085]], 'gem'), g([[-.2, 4.51], [-.115, 4.51], [-.145, 4.32], [-.09, 4.32]], [[-.155, 4.5, .1], [-.115, 4.32, .108]], 'gem'), g([[-.145, 4.325], [-.09, 4.325], [-.065, 4.06]], [[-.115, 4.32, .108], [-.07, 4.09, .078]], 'gem')]; };
// the two charms at her belt
const CHARM = path([[0, 4.86, 1], [.05, 4.72], [.1, 4.68, 1], [.085, 4.56], [.17, 4.45, 1], [.235, 4.3], [.255, 4.12], [.225, 3.94], [.13, 3.76, 1], [.17, 4.02], [.14, 4.21], [.07, 4.32], [-.04, 4.37, 1], [.045, 4.47], [.025, 4.6], [-.04, 4.67, 1], [-.02, 4.74]], 5), CHARMGEM = [[.045, 4.68], [.065, 4.52], [.135, 4.4], [.165, 4.3], [.08, 4.4], [.045, 4.52], [.015, 4.64]];
const charm = (x0, tilt, z0) => { const b = blade(CHARM, { edge: [2.4, .02], rise: .2, z: 0, ridge: [[.02, 4.8], [.06, 4.6], [.13, 4.4], [.2, 4.15], [.13, 3.76]], high: .06 }), g = poly(CHARMGEM); return { f: turned((x, y, z) => b(x - x0, y, z - z0), [x0, 4.87, z0], [0, 0, tilt]), gem: turned((x, y, z) => { const d = -g(x - x0, y); return max(-d, abs(z - z0) - .062 - .6 * min(d, .06)); }, [x0, 4.87, z0], [0, 0, tilt]) }; }, C1 = charm(.33, 0, .5), C2 = charm(.56, 3, .47);
// the brooch, leaning back against her collarbones
const BR = [0, 6.22, .46], lean = f => turned(f, BR, [-34, 0, 0]), dia = (x, y) => (abs(x - BR[0]) / .235 + abs(y - BR[1]) / .22 - 1) * .16;
const setting = lean((x, y, z) => { const d = dia(x, y), q = z - BR[2]; return max(d, -.012 - q, q - .02 - .5 * min(-d, .045), q + .3 * -d - .09); }), ruby = lean((x, y, z) => { const d = dia(x, y) + .044, q = z - BR[2]; return max(d, -q - .02, q - .035 - .95 * -d); });
// boots
const toe = z => .16 * (z + .28), sole2 = stack([[-.02, .59, 1.18, -.65, .71], [.06, .59, 1.18, -.65, .71], [.13, .6, 1.17, -.65, .7], [.25, .61, 1.15, -.65, .66], [.4, .64, 1.1, -.63, .6]], { e: 2.7, k: .03 }), shoe = stack([[.06, .61, 1.15, -.62, .67], [.2, .62, 1.14, -.63, .655], [.3, .635, 1.12, -.63, .61], [.36, .645, 1.1, -.62, .5], [.43, .65, 1.08, -.61, .32], [.5, .655, 1.065, -.59, .2], [.6, .655, 1.05, -.57, .11], [.74, .655, 1.03, -.54, .04]], { e: 2.5, k: .04 });
const arch = z => .2 * smooth(-.12, -.34, z), under = f => (x, y, z) => f(x - toe(z), y, z);

const parts = {
  top: { bend: ['torso'], apart: ['low'], c: 'suit', f: topAt, lo: [-1.5, 4.88, -.5], hi: [1.5, 7.05, .8], h: .027, inlay: [[open, 'skin']] },
  low: { bend: ['hips'], c: 'suit', f: lowAt, lo: [-1.2, .28, -.85], hi: [1.2, 5.42, .52], h: .031 },
  hand: { on: 'handL', both: true, c: 'glove', f: null, lo: [1.05, 3.2, -.35], hi: [1.72, 4.45, .42], h: .0185 },
  cuff: { on: 'foreL', both: true, c: 'glove', lay: 1, f: both(.015, grow(limb, .024), (x, y, z) => max((y - 4.98) * .78 - (x - 1.03) * .62, 4.4 - y)), lo: [.8, 4.3, -.4], hi: [1.5, 5.15, .25], h: .02, seam: .012 },
  wrist: { on: 'foreL', both: true, c: 'glove', lay: 2, f: rod([1.262, 4.4, -.003], [1.278, 4.35, .003], .128), lo: [1.0, 4.15, -.25], hi: [1.5, 4.6, .25], h: .02, seam: .012 },
  setting: { on: 'torso', c: 'gold', lay: 4, hard: true, f: setting, lo: [-.3, 5.95, .22], hi: [.3, 6.5, .72], h: .017, seam: 0 },
  ruby: { on: 'torso', c: 'gem', lay: 5, hard: true, f: ruby, lo: [-.2, 6.05, .3], hi: [.2, 6.4, .72], h: .014, seam: 0, inlay: [[lean((x, y) => max(abs(x) * 1.5 + (6.235 - y), y - 6.36)), 'gemlit']] },
  buckle: { on: 'hips', c: 'gold', lay: 3, f: turned(join(.01, box([-.135, 5.04, .535], [.022, .105, .025], .012), box([-.05, 5.128, .535], [.105, .02, .025], .012), box([-.05, 4.952, .535], [.105, .02, .025], .012), box([-.065, 5.04, .55], [.075, .015, .02], .01)), [-.05, 5.04, .535], [0, -2, -13]), lo: [-.25, 4.85, .4], hi: [.15, 5.25, .63], h: .013, seam: .012 },
  ringA: { on: 'charmA', c: 'gold', lay: 3, f: ring([.33, 4.87, .52], .085, .027, 'z'), lo: [.2, 4.74, .45], hi: [.46, 5.0, .59], h: .014, seam: .01 }, ringB: { on: 'charmB', c: 'gold', lay: 3, f: ring([.56, 4.87, .49], .08, .025, 'z'), lo: [.43, 4.74, .42], hi: [.69, 5.0, .56], h: .014, seam: .01 },
  charmA: { on: 'charmA', c: 'gold', lay: 4, hard: true, f: C1.f, lo: [.26, 3.72, .4], hi: [.62, 4.9, .6], h: .0145, seam: .01 }, gemA: { on: 'charmA', c: 'gem', lay: 5, hard: true, f: C1.gem, lo: [.33, 4.28, .38], hi: [.52, 4.7, .62], h: .0125, seam: 0 },
  charmB: { on: 'charmB', c: 'gold', lay: 4, hard: true, f: C2.f, lo: [.48, 3.7, .37], hi: [.9, 4.9, .57], h: .0145, seam: .01 }, gemB: { on: 'charmB', c: 'gem', lay: 5, hard: true, f: C2.gem, lo: [.56, 4.26, .35], hi: [.78, 4.7, .59], h: .0125, seam: 0 },
  boot: { on: 'footL', both: true, c: 'boot', f: (x, y, z) => smax(under(shoe)(x, y, z), arch(z) + .07 - y, .02), lo: [.45, .02, -.7], hi: [1.4, .8, .75], h: .0225, seam: .011, inlay: [[(x, y, z) => max(.275 - y, abs(y - .275) < .3 ? .0 + (-.05 + (y - .275) * 1.45) - z : 1), 'cap']] },
  sole: { on: 'footL', both: true, c: 'sole', lay: 1, f: (x, y, z) => smax(max(under(sole2)(x, y, z), arch(z) - y, y - arch(z) - .11, -.36 - z), -9, .01), lo: [.45, -.03, -.45], hi: [1.45, .4, .8], h: .021, seam: .015 },
  heel: { on: 'footL', both: true, c: 'sole', lay: 1, f: (x, y, z) => max(under(sole2)(x, y, z) + .02 * (.3 - y), z + .31, -y, y - .31), lo: [.45, -.03, -.75], hi: [1.2, .4, -.2], h: .021, seam: .015 },
};
// the open hand: palm in, thumb to the front, fingers curled a little toward her leg. Bare from the first knuckle
const HAND = (() => { const L = [[WR, [1.38, 4.0, .1], .115, .115, .06], [WR, [1.4, 4.0, -.08], .115, .11, .06], [[1.38, 4.02, .1], [1.46, 3.86, .12], .11, .085, .05], [[1.4, 4.0, -.08], [1.46, 3.86, -.12], .11, .08, .05]], Z = [.135, .015, -.1, -.205], E = [0, .02, .0, .07];
  for (let i = 0; i < 4; i++) { const z = Z[i], e = E[i], r = [.072, .07, .067, .06][i]; L.push([[1.46, 3.88, z], [1.5, 3.68 + e * .5, z + .01], r + .008, r, .02], [[1.5, 3.68 + e * .5, z + .01], [1.43, 3.51 + e, z + .02], r, r - .004, .01], [[1.43, 3.51 + e, z + .02], [1.31, 3.39 + e, z + .03], r - .004, r - .016, .01]); }
  L.push([[1.3, 4.17, .1], [1.235, 4.02, .23], .1, .085, .05], [[1.235, 4.02, .23], [1.2, 3.88, .27], .08, .076, .02], [[1.2, 3.88, .27], [1.19, 3.76, .275], .074, .062, .01]); return L; })();
parts.hand.f = (x, y, z) => { let d = 9; for (const [a, b, r, r2, k] of HAND) d = smin(d, rodAt(x, y, z, a, b, r, r2), k); return d; };
parts.hand.inlay = [[(x, y, z) => x < 1.33 && z > .14 ? y - 3.985 + (x - 1.2) * .25 : y - 3.72 - (x - 1.46) * .3, 'skin']];

// ---- 4. head and hair ----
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
const head = () => { const f = skull.face(); f.g.translate(0, 0, FWD); return [f, ...ear(), ...mirror(ear())]; };
const earring = () => { const [x, y, z] = onEar(.032, -.108, .012); return [sweep(Array.from({ length: 17 }, (_, i) => { const a = (i / 16 * 360 + 90) * D; return [x + .05 * cos(a), y - .092 + .092 * sin(a), z + .02 * cos(a)]; }), t => .012 + .014 * sin(PI * t), t => .012 + .014 * sin(PI * t), [0, 0, 1], 'gold', { seg: 12, n: 48, sharp: 1 })]; }; // only her left ear shows one on the sheet
const S = (w, p, c = 'hair', { belly = .45, th = .09, root = .55, turned = 1 } = {}) => tress(p, w, th, c, { belly, root, turned });
const EDGE = [[.62, 8.2], [.6, 7.72], [.5, 7.66], [.36, 7.56], [.22, 7.42], [.1, 7.3], [.02, 7.12], [-.04, 6.9], [-.04, 6.3], [-2, 6.3], [-2, 8.2]];
const massAt = stack([[6.5, -.32, .32, -.42, .2], [6.7, -.42, .4, -.52, .3], [6.9, -.52, .5, -.62, .36], [7.1, -.58, .55, -.69, .42], [7.3, -.62, .56, -.72, .46], [7.5, -.54, .48, -.66, .5], [7.7, -.4, .36, -.5, .5], [7.84, -.22, .22, -.3, .36], [7.9, -.08, .1, -.12, .12]], { e: 2.1, k: .08 });
const hair = () => [
  // the big sweep from the parting (on her left) over to her right: brow locks first, then the crown
  S(.17, [[.2, 7.68, .5], [.1, 7.86, .54], [-.08, 7.85, .52], [-.24, 7.66, .52], [-.38, 7.42, .46], [-.52, 7.22, .32], [-.66, 7.06, .16], [-.78, 6.96, .04]], 'hair', { belly: .42, turned: -1 }),
  S(.075, [[.02, 7.8, .59], [-.07, 7.71, .62], [-.17, 7.53, .6], [-.28, 7.35, .545], [-.42, 7.19, .43], [-.58, 7.07, .28], [-.75, 6.97, .12]], 'streak', { belly: .5, th: .05, root: .3 }),
  S(.068, [[-.34, 7.32, .42], [-.44, 7.17, .37], [-.52, 7.0, .32], [-.515, 6.86, .3], [-.43, 6.72, .31], [-.3, 6.6, .34]], 'streak', { belly: .4, th: .045 }),
  S(.21, [[.2, 7.74, .36], [.06, 7.89, .36], [-.16, 7.87, .32], [-.38, 7.7, .28], [-.56, 7.45, .2], [-.72, 7.24, .08], [-.88, 7.1, -.04], [-1.0, 6.98, -.12]], 'hair', { belly: .42, turned: -1 }),
  S(.19, [[.2, 7.78, .2], [.04, 7.91, .16], [-.2, 7.87, .12], [-.44, 7.72, .06], [-.62, 7.5, -.02], [-.8, 7.32, -.12], [-.95, 7.12, -.2], [-1.02, 6.96, -.24]], 'hair', { belly: .5, turned: -1 }),
  S(.1, [[-.02, 7.93, .02], [-.24, 7.9, -.02], [-.42, 7.78, -.1], [-.58, 7.7, -.22], [-.69, 7.73, -.34], [-.75, 7.82, -.42]], 'hair', { belly: .4 }), // the flick at the crown
  S(.17, [[-.4, 7.4, .12], [-.58, 7.2, .1], [-.74, 7.03, .06], [-.82, 6.88, .02], [-.77, 6.72, .02]], 'hair', { belly: .4, turned: -1 }),
  S(.16, [[-.36, 7.3, .06], [-.54, 7.08, .1], [-.64, 6.9, .1], [-.62, 6.76, .1], [-.5, 6.68, .12]], 'under'),
  // the short side, over her left temple and round behind the ear
  S(.13, [[.17, 7.66, .46], [.27, 7.76, .46], [.38, 7.68, .38], [.46, 7.5, .24], [.56, 7.32, .0], [.68, 7.14, -.12], [.72, 6.98, -.17], [.61, 6.82, -.16]], 'hair', { belly: .4 }),
  S(.17, [[.16, 7.72, .3], [.28, 7.84, .28], [.44, 7.7, .2], [.55, 7.48, .06], [.67, 7.26, -.1], [.73, 7.06, -.22], [.66, 6.88, -.24], [.57, 6.8, -.24]], 'hair', { belly: .42 }),
  S(.15, [[.34, 7.4, -.2], [.5, 7.18, -.22], [.56, 6.98, -.22], [.5, 6.84, -.2], [.4, 6.76, -.18]], 'under'),
  S(.18, [[.12, 7.82, .1], [.26, 7.88, .04], [.44, 7.7, -.04], [.58, 7.46, -.14], [.7, 7.2, -.26], [.7, 6.98, -.32], [.56, 6.78, -.32]], 'hair', { belly: .42 }),
  // the sides sweep back and down from the brow, one over another, and flick out behind
  S(.2, [[.14, 7.76, .42], [-.08, 7.9, .36], [-.36, 7.8, .2], [-.55, 7.56, -.08], [-.62, 7.34, -.4], [-.6, 7.14, -.68], [-.54, 6.97, -.9]], 'hair', { belly: .4, turned: -1 }),
  S(.19, [[-.2, 7.72, .32], [-.46, 7.58, .16], [-.61, 7.36, -.08], [-.65, 7.12, -.32], [-.58, 6.92, -.52], [-.46, 6.79, -.64]], 'hair', { belly: .5, turned: -1 }),
  S(.19, [[.12, 7.84, .26], [-.1, 7.9, .1], [-.32, 7.78, -.18], [-.42, 7.58, -.48], [-.4, 7.4, -.72], [-.36, 7.22, -.9]], 'hair', { belly: .4, turned: -1 }),
  S(.19, [[.2, 7.8, .2], [.36, 7.76, .04], [.5, 7.56, -.2], [.56, 7.34, -.46], [.55, 7.14, -.68], [.52, 6.98, -.88]], 'hair', { belly: .4 }),
  S(.19, [[.26, 7.72, .1], [.46, 7.52, -.08], [.6, 7.26, -.28], [.6, 7.02, -.44], [.52, 6.84, -.56], [.42, 6.76, -.62]], 'hair', { belly: .5 }),
  S(.18, [[.18, 7.86, .1], [.26, 7.84, -.14], [.32, 7.66, -.44], [.32, 7.44, -.72], [.27, 7.24, -.89]], 'hair', { belly: .4 }),
  // the back, tucked in at the neck
  ...[[150, 6.78, .2, 1], [172, 6.79, .21, 1], [194, 6.79, .21, -1], [216, 6.8, .2, -1]].map(([a, low, w, f]) => { const P = (y, r, d, t = 0) => { const q = (a + t) * D; return [sin(q) * r - .02, y, -.04 + cos(q) * d]; }; return S(w, [[.1, 7.84, .14], P(7.89, .12, .12), P(7.79, .32, .42), P(7.56, .5, .67), P(7.32, .57, .79, f * 3), P(7.08, .55, .78, f * 5), P(low + .1, .45, .66, f * 5), P(low, .36, .54, f * 2)], 'hair', { belly: .55, th: .09, root: .35, turned: f }); }),
  S(.17, [[.08, 7.86, .02], [.12, 7.86, -.22], [.16, 7.68, -.56], [.16, 7.44, -.8], [.1, 7.2, -.9], [.03, 7.0, -.92]], 'hair', { belly: .42 }), S(.16, [[-.02, 7.87, .02], [-.1, 7.86, -.24], [-.18, 7.68, -.56], [-.17, 7.46, -.79], [-.12, 7.28, -.89], [-.08, 7.12, -.93]], 'hair', { belly: .42, turned: -1 }),
  ...[[124, 6.8], [149, 6.8], [172, 6.8], [196, 6.8], [219, 6.8], [242, 6.8]].map(([a, low]) => { const P = (y, r, d) => [sin(a * D) * r - .02, y, -.04 + cos(a * D) * d]; return S(.17, [P(7.8, .28, .32), P(7.5, .5, .62), P(7.15, .54, .7), P(low + .12, .44, .58), P(low, .34, .46)], 'under', { belly: .5 }); }),
];

// ---- 5. hanging cloth: edges read off the front and back views ----
const backZ = glide([[1.1, -.8], [2.2, -.86], [2.9, -.93], [3.5, -.945], [4.1, -.89], [4.4, -.84], [4.7, -.62], [4.95, -.36]]);
const CLOTHS = {
  front: hanging({ a: [[.27, 4.78], [.35, 4.0], [.41, 3.3], [.46, 2.62]], b: [[.68, 4.74], [.9, 4.0], [1.09, 3.3], [1.23, 2.6], [1.34, 1.99]], z: (x, y) => .485 - .3 * max(0, x - .55) - .02 * sin(y * 2 + x * 6) }),
  dark: hanging({ a: [[-.02, 4.76], [.03, 4.2], [.08, 3.57]], b: [[.32, 4.8], [.37, 4.0], [.43, 3.24]], z: (x, y) => .455 - .01 * (4.8 - y) }),
  side: hanging({ a: [[.8, 4.5, -.36], [.98, 3.7, -.42], [1.02, 2.8, -.4], [.98, 1.98, -.3]], b: [[.78, 4.56, -.5], [1.04, 3.8, -.66], [1.2, 2.8, -.74], [1.38, 1.88, -.68]], low: u => .68 * (1 - abs(2 * u - 1)) }),
  rear: hanging({ a: [[.46, 4.74], [.66, 4.25], [.64, 3.85], [.49, 3.48], [.42, 2.7]], b: [[.72, 4.62], [1.0, 4.05], [1.1, 3.35], [1.22, 2.75], [1.42, 1.8]], z: (x, y) => backZ(y) + .42 * max(0, x - .5) }),
  tail: hanging({ a: [[-.03, 5.0], [-.08, 4.4], [-.05, 3.6], [.0, 2.84]], b: [[-.37, 4.95], [-.42, 4.4], [-.42, 3.8], [-.41, 3.26]], z: (x, y) => backZ(y) - .01 }),
  cape: hanging({ a: [[-.08, 6.0], [-.09, 5.6], [-.1, 5.2]], b: [[-1.02, 5.95], [-1.1, 5.2], [-.95, 4.25]], z: (x, y) => glide([[4.2, -.78], [5.0, -.72], [5.5, -.66], [6.0, -.56]])(y) + .3 * max(0, -x - .7) }),
};
const hemline = (u0, u1, w) => (a, t) => { const u = mix(u0, u1, t); return [u, mix(1 - w(u), 1, a)]; };
const MANTLE = { pauldron: ['padL', [.6, .3, 0], () => [PADL.sheet('plate', .05, 40, 14), PADL.trim(hemline(0, .995, u => .07 + .09 * min(1, u * 5, (1 - u) * 5)), 'gold', .078, 4, 80), ...[[.29, .235], [.71, .765]].map(([a, b]) => PADL.trim((s, t) => [mix(a, b, t) + (s - .5) * .055, mix(.46, .92, t)], 'gold', .074, 4, 20))]], tierA: ['padR', [-.6, .5, 0], () => [TIER1.sheet('plate', .05, 48, 16), TIER1.trim(hemline(0, .995, u => .05 + .085 * min(1, u * 5, (1 - u) * 5)), 'gold', .078, 4, 96)]], tierB: ['padR', [-.6, .2, 0], () => [TIER2.sheet('plate', .045, 48, 16), TIER2.trim(hemline(.03, .99, u => .045 + .065 * min(1, u * 5, (1 - u) * 5)), 'gold', .072, 4, 96)]],
  flap: ['padR', [-.2, .2, .5], () => [FLAP.sheet('plate', .045, 24, 10), FLAP.trim((a, t) => [t * .985, a * .3], 'gold', .07, 4, 40), FLAP.trim((a, t) => [mix(.7, .985, t), 1 - a * .22 * smooth(0, .3, t)], 'gold', .066, 4, 24)]], backflap: ['torso', [0, .2, -.6], () => [BACKFLAP.sheet('plate', .05, 30, 14), BACKFLAP.trim((a, t) => [t * .985, a * .24], 'gold', .078, 4, 60), BACKFLAP.trim((a, t) => [mix(.72, .985, t), 1 - a * .24 * smooth(0, .3, t)], 'gold', .072, 4, 24)]],
  torn: ['padR', [-.5, 0, .2], () => [TORN.sheet('red', .032, 48, 20), TORN.trim(hemline(.0, .5, () => .075), 'bronze', .05, 4, 50)]] };
const strip = (u0, u1, v0, v1) => (s, t) => [mix(u0, u1, s), mix(v0, v1, t)], hemOf = (w, u0 = 0, u1 = 1) => (s, t) => [mix(u0, u1, t), mix(1 - w, 1, s)];
const SEWN = {
  front: c => [c.sheet('red', .032, 16, 60), c.trim(strip(0, .085, .28, 1)), c.trim(hemOf(.045)), c.trim((s, t) => { const v = mix(.52, .9, t); return [.24 + .03 * t + (s - .5) * .06 * min(1, t * 1.6), v]; }), c.trim((s, t) => [mix(.24, .84, t), .9 + .0 * t + (s - .5) * .032 * (1 - t * .95)]), c.trim((s, t) => [mix(.1, .26, t), mix(.93, .845, t) + (s - .5) * .022])],
  dark: c => [c.sheet('dark', .03, 10, 40), c.trim(strip(0, .2, .03, 1)), c.trim(hemOf(.07))], side: c => [c.sheet('reddark', .03, 20, 60)],
  rear: c => [c.sheet('red', .032, 16, 60), c.trim(strip(0, .11, .5, 1)), c.trim(hemOf(.05))], tail: c => [c.sheet('red', .032, 12, 50), c.trim(strip(0, .16, .02, 1)), c.trim(hemOf(.075))], cape: c => [c.sheet('red', .032, 16, 44)],
};
// ---- 6. collar ----
const collar = () => { const c = createCollar([[.14, 6.27, .37], [.3, 6.36, .27], [.42, 6.42, .04], [.41, 6.44, -.22], [.26, 6.45, -.43], [0, 6.46, -.49]], [[.29, 6.7, .36], [.5, 6.655, .3], [.63, 6.64, .02], [.6, 6.67, -.32], [.35, 6.75, -.6], [0, 6.79, -.7]]);
  return [c.wall('suit', 0, .022, 0, .93), c.wall('red', .022, .036, 0, .93), c.wall('gold', -.012, .05, .91, 1.02), ...c.ends('gold', -.01, .055, 0, 1.0)]; };

// ---- 7. put together ----
const made = clay({ rig: RIG, parts, seam: .014, ink: 'ink' }), soft = made.soft, refasten = (name, f) => { const old = soft[name]; soft[name] = () => { const l = old(); for (const p of l) fasten(p, BONES, f); return l; }; };
refasten('top', wTop);
// lines that lie on the suit: the edge of her neckline, corset seams, a seam on her thigh
const lineOn = (f, w, pts, r_, c, from = 1, o = {}) => () => fasten(ribbon(f, pts.map(([x, y]) => hit(f, [x, y, from * 3], [0, 0, -from]).toArray()), r_, c, { raise: .006, n: 60, across: 4, ...o }), BONES, w);
Object.assign(soft, { binding: lineOn(topAt, wTop, [[-.3, 6.3], [-.352, 6.12], [-.35, 6.05], [-.2, 5.88], [-.07, 5.745], [0, 5.68], [.07, 5.745], [.2, 5.88], [.35, 6.05], [.352, 6.12], [.3, 6.3]], .014, 'seam', 1, { raise: .014, n: 90 }), cleft: lineOn(topAt, wTop, [[0, 6.06], [.003, 5.9], [0, 5.72]], [.002, .012, .012], 'fold'),
  seamC: lineOn(topAt, wTop, [[0, 5.64], [0, 5.35], [0, 5.02]], [.003, .008, .008], 'seam'), seamA: lineOn(topAt, wTop, [[.24, 5.42], [.205, 5.25], [.24, 5.04]], .007, 'seam'), seamB: lineOn(topAt, wTop, [[-.24, 5.42], [-.205, 5.25], [-.24, 5.04]], .007, 'seam'), seamT: lineOn(lowAt, wLow, [[-.24, 4.45], [-.36, 3.95], [-.6, 3.7], [-.8, 3.3]], [.003, .01, .01, .002], 'seam') }); soft.chestStrap = () => fasten(CHEST.sheet('belt', .035, 80, 3), BONES, wTrunk); refasten('low', wLow);
import { skinOf } from 'retros/three/kit.js';
const mass = () => skinOf((x, y, z) => smax(massAt(x, y, z), polyAt(EDGE, z, y) * .9, .02), [-.75, 6.4, -.85], [.7, 8, .6], .026, 'under', { quiet: true });
const pairOf = (k, f) => Object.fromEntries([['L', () => f()], ['R', () => mirror(f())]].map(([s, g]) => [k + s, ['fore' + s, [s === 'L' ? .5 : -.5, 0, 0], g]]));
const greave = legRing(() => [GREAVE.sheet('plate', .05, 80, 10), GREAVE.trim(.76, 1.02, 'gold', .066, .016, 80), GREAVE.trim(-.02, .1, 'bronze', .06, .012, 80), GREAVE.trim(.3, .62, 'plate', .17, -.07, 80)]), band = legRing(() => [BAND.sheet('gold', .05, 64, 3)]);
export const PIECES = { ...made.pieces, beltA: ['hips', [0, .1, .3], () => [BELTA.sheet('belt', .035, 80, 3)]], beltB: ['hips', [0, 0, .2], () => [BELTB.sheet('belt', .035, 80, 3)]], ...Object.fromEntries(['L', 'R'].flatMap(k => [['greave' + k, ['shin' + k, [k === 'L' ? .3 : -.3, 0, .2], greave[k]]], ['band' + k, ['shin' + k, [k === 'L' ? .3 : -.3, -.2, .2], band[k]]]])), ...pairOf('guard', guard), ...pairOf('claw', claw), ...pairOf('jewel', jewel), head: ['head', [0, .9, .3], head], earring: ['head', [0, .9, .5], earring], mass: ['head', [0, 1.1, -.5], mass], hair: ['head', [0, 1.6, -.1], hair], collar: ['torso', [0, .7, 0], collar], ...MANTLE };
for (const k in CLOTHS) PIECES['cloth_' + k] = [k === 'cape' ? 'torso' : 'hips', { front: [.3, 0, 1], dark: [0, 0, .8], side: [1, 0, 0], rear: [.3, 0, -1], tail: [0, 0, -1], cape: [-.4, 0, -1] }[k], () => SEWN[k](CLOTHS[k])];

// ---- 8. for the animator. [note, x, y, z] in degrees ----
const no = [0, 0];
export const GUIDE = { hips: ['The root. Move its position to drop, lift or shift the whole body', [-20, 24], [-180, 180], [-14, 14]], torso: ['Waist. Carries chest, arms and head', [-12, 24], [-30, 30], [-12, 12]], head: ['Neck. Her hair swings by itself', [-12, 14], [-40, 40], [-10, 10]] };
for (const [s, w, z, l] of [['R', 'Right', [-60, 6], [-25, 4]], ['L', 'Left', [-6, 60], [-4, 25]]]) Object.assign(GUIDE, { ['arm' + s]: [w + ' shoulder. The armour over it follows part of the way', [-80, 35], [-35, 35], z], ['fore' + s]: [w + ' elbow, with the claw. Bends one way', [-110, 4], [-45, 45], [-6, 6]], ['hand' + s]: [w + ' wrist', [-35, 35], [-25, 25], [-20, 20]], ['leg' + s]: [w + ' hip', [-70, 28], [-20, 20], l], ['shin' + s]: [w + ' knee. Bends one way', [0, 95], no, no], ['foot' + s]: [w + ' ankle', [-25, 25], [-10, 10], [-10, 10]] });

// ---- 9. weight. Areas go by how far a point stands out from the body behind it, not by distance from a tip ----
const half = (k, x) => smooth(-.12, .12, k * x), ROOT = glide([[5.5, .42], [5.62, .32], [5.8, .2], [6.0, .14], [6.2, .12]]);
const breast = k => (x, y, z) => half(k, x) * smooth(ROOT(clamp(y, 5.5, 6.2)) - .04, ROOT(clamp(y, 5.5, 6.2)) + .17, z) * smooth(5.48, 5.62, y) * smooth(6.24, 5.98, y) * smooth(.62, .5, abs(x));
const bustSpot = k => ({ joint: 'torso', at: [k * .27, 5.83, .42], weight: breast(k), pieces: ['top', 'binding', 'cleft'], feel: [150, 11], sag: .06, drawn: .75, limit: .09, wall: [[0, 0, 1], .05], splay: [[k, -.2, 0], .4] }); // held in by the suit, so firm
const seatSpot = k => ({ joint: 'hips', at: [k * .45, 4.25, -.45], weight: (x, y, z) => half(k, x) * smooth(-.14, -.42, z) * smooth(4.8, 4.5, y) * smooth(3.72, 3.98, y), pieces: ['low'], feel: [175, 12], sag: .05, drawn: .8, limit: .07, wall: [[0, 0, -1], .04], splay: [[k, 0, 0], .3] });
const SPOTS = { bustL: bustSpot(1), bustR: bustSpot(-1), seatL: seatSpot(1), seatR: seatSpot(-1), hair: { joint: 'head', root: [0, 7.5, 0], at: [0, 6.95, -.3], weight: (x, y, z) => smooth(7.45, 6.75, y) * .8, pieces: ['hair'], feel: [110, 9], sag: .25, limit: .2, wall: [[0, 0, -1], .05] } };
// what the cloth bumps into: two rods in each thigh, front and back, so it lies over a raised leg
const BODY = ['L', 'R'].flatMap(s => { const k = s === 'L' ? 1 : -1, m = p => [k * p[0], p[1], p[2]]; return [{ rod: [m([.47, 4.35, .0]), m([.62, 2.78, -.19]), .385], joint: 'leg' + s }, { rod: [m([.47, 4.2, -.34]), m([.62, 2.85, -.24]), .41], joint: 'leg' + s }, { rod: [m([.65, 2.7, -.2]), m([.8, 1.1, -.28]), .4], joint: 'shin' + s }]; }).concat([1, -1].map(k => ({ ball: [[k * .3, 4.3, -.35], .42], joint: 'hips' })));

export class Model extends Figure {
  constructor(options) {
    super({ rig: RIG, pieces: PIECES, body: { bones: BONES }, soft, extra: made.extra, seed: 21, stuff: STUFF, follow: { padL: ['armL', .45], padR: ['armR', .35] }, hang: ['charmA', 'charmB'], surfaces: ({ size }) => createLook({ size, head: HEAD }), ...options });
    hullInk(inkAll(this)); this.soft = createSoft(this, { spots: SPOTS, pieces: [] });
    const cloth = (k, o = {}) => createCloth(this, { joint: k === 'cape' ? 'torso' : 'hips', pieces: ['cloth_' + k], at: CLOTHS[k].at, cols: 6, rows: 12, keep: 260, body: k === 'cape' ? [{ rod: [[-.66, 6.0, -.1], [-.95, 5.1, -.13], .2], joint: 'armR' }, ...BODY.slice(-1)] : BODY, ...o });
    this.cloths = { front: cloth('front', { rows: 14, cols: 7 }), dark: cloth('dark', { cols: 4, rows: 8 }), side: cloth('side', { cols: 7, rows: 14 }), rear: cloth('rear', { cols: 6, rows: 14 }), tail: cloth('tail', { cols: 4, rows: 10 }), cape: cloth('cape', { rows: 9 }) };
  }
  settle() { super.settle(); const lift = max(0, -this.j.legL.rotation.x - .12) * .8; for (const k of ['charmA', 'charmB']) this.j[k].rotateX(-lift); return this; } // a raised thigh carries her charms with it
  live(dt) { this.soft.update(dt); for (const k in this.cloths) this.cloths[k].update(dt); } // every frame, after posing and settle()
  // after a teleport or a cut. The cloth can't start inside a raised leg, so she stands for a moment and moves into the pose again, unseen
  calm() { const pose = Object.entries(this.j).map(([k, o]) => [o, o.quaternion.clone(), o.position.clone()]); super.reset(); this.soft.reset(); for (const k in this.cloths) this.cloths[k].reset();
    for (let i = 1; i <= 90; i++) { const t = min(1, i / 45); for (const [o, q, p] of pose) { o.quaternion.identity().slerp(q, t); o.position.copy(o.rest).lerp(p, t); } this.settle(); this.live(1 / 60); } return this; }
}
