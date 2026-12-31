// MIRE (a placeholder name): a swamp frog brawler, built from a four-view sheet. 8 units tall, toes on y = 0, facing +z, so his right hand is on the -x side.
// 96 pixels of the sheet are 1 unit. SHEET says where each view is, for demo/sheet/ and npm run markings.
// Materials (look.js): hide = green skin (his yellow front and palms are painted on it), web, spot, crease = nostrils and folds, eye, iris, pupil, glint, tongue, mouth,
//   strap = leather, wood = the shoulder mat, roll = its binding and the rings, pend and groove = the pendant and its carving, band = cloth at his waist, skirt and under, rope, twine = pale rope, slime, ink
import { V, noise, rnd, mirror } from 'retros/three/kit.js';
import { Figure } from 'retros/three/figure.js';
import { clay, stack, hose, egg, rod, join, smin, smax, turned, front, drawn, slab, hullInk, glide } from 'retros/three/clay.js';
import { ribbon, hit, cling, slope } from 'retros/three/wrap.js';
import { paint } from 'retros/three/paint.js';
import { createCloth } from 'retros/three/cloth.js';
import { createSoft } from 'retros/three/soft.js';
import { inkAll } from 'retros/three/cel.js';
import { createLook, STUFF, LOOKS } from './look.js';
import { createTongue, tongueShape, linkNames } from './tongue.js';
import { fasten, hooped, rope, drip, between, grain, clamp, mix, smooth, curve, leaf, sweep } from './shapes.js';

const { sin, cos, max, min, abs, hypot, exp, PI } = Math, D = PI / 180;
export { LOOKS };
export const NAME = 'Mire';
export const SHEET = { art: './sheet.png', px: 96, floor: 832, views: ['front', 'right', 'back'], mid: [252, 640, 1060] };

// ---- 1. joints ----
const SH = [1.1, 5.42, -.2], EL = [1.56, 4.5, -.5], WR = [2.0, 3.66, -.06], HP = [.56, 3.62, -.05], KN = [1.0, 2.3, -.08], HK = [1.0, .84, -.86], BALL = [1.35, .22, -.1], EYE = [.68, 7.4, .8], far = p => [-p[0], p[1], p[2]];
const HINGE = [0, 7.12, .42]; // the corners of his mouth. jaw is what you turn, chin is what moves: it also opens by itself for his tongue
export const RIG = { hips: [null, [0, 3.9, .04]], torso: ['hips', [0, 4.4, .06]], head: ['torso', [0, 5.8, -.05]], jaw: ['head', HINGE], chin: ['head', HINGE], tongue: ['head', [0, 6.88, .95]], pendant: ['torso', [.02, 5.42, .93]] };
// where slime hangs: [name, joint, where, how long, how thick]
const DRIPS = [['dripA', 'hand', [2.15, 2.68, .33], 1.0, .062], ['dripB', 'hand', [1.88, 2.3, .52], .4, .04], ['dripC', 'hand', [2.23, 2.72, -.05], .55, .042], ['dripE', 'fore', [1.66, 4.5, -.77], .92, .05]];
for (const [s, f] of [['R', far], ['L', p => p]]) { Object.assign(RIG, { ['pad' + s]: ['torso', f(SH)], ['arm' + s]: ['torso', f(SH)], ['fore' + s]: ['arm' + s, f(EL)], ['hand' + s]: ['fore' + s, f(WR)], ['leg' + s]: ['hips', f(HP)], ['shin' + s]: ['leg' + s, f(KN)], ['foot' + s]: ['shin' + s, f(HK)], ['toes' + s]: ['foot' + s, f(BALL)], ['eye' + s]: ['head', f(EYE)] }); for (const [k, j, p] of DRIPS) RIG[k + s] = [j + s, f(p)]; }
delete RIG.padL;


// ---- 2. the body: [height, x from, x to, back, front] ----
const mid = (y, w, b, f) => [y, -w, w, b, f];
const trunk0 = stack([mid(3.35, .4, -.36, .36), mid(3.55, .58, -.5, .5), mid(3.8, .68, -.6, .64), mid(4.1, .68, -.62, .69), mid(4.4, .69, -.58, .73), mid(4.65, .76, -.64, .78), mid(4.9, .88, -.72, .8), mid(5.12, .97, -.76, .78), mid(5.35, 1.0, -.75, .7), mid(5.58, .9, -.68, .55), mid(5.8, .64, -.56, .42), mid(6.0, .45, -.45, .36), mid(6.25, .4, -.4, .36)], { e: 2.2, k: .08 });
const trunk = (x, y, z) => { const X = abs(x); let d = trunk0(x, y, z); if (d > .5) return d; d = smin(d, egg([.44, 5.16, .42], [.5, .36, .385])(X, y, z), .06); d = smin(d, egg([.45, 5.3, -.46], [.38, .42, .34])(X, y, z), .05); if (z > 0) d += (.045 * exp(-((X / .045) ** 2)) * smooth(4.35, 4.5, y) + .03 * exp(-(((y - 4.63 - X * .12) / .045) ** 2)) * smooth(.62, .4, X)) * smooth(.2, .5, z); else d += .05 * exp(-((X / .09) ** 2)) * smooth(4.1, 4.4, y) * smooth(5.9, 5.5, y); return d; };
const F1 = [[2.1, 3.4, -.02, .13], [2.21, 3.02, -.17, .115], [2.21, 2.66, -.24, .1], [2.11, 2.44, -.22, .12]], F2 = [[2.12, 3.36, .06, .14], [2.27, 2.95, .1, .115], [2.24, 2.5, .16, .1], [2.12, 2.24, .18, .125]], F3 = [[2.06, 3.36, .14, .14], [2.12, 2.96, .4, .115], [1.99, 2.58, .52, .1], [1.87, 2.36, .52, .125]], TH = [[1.98, 3.54, .02, .13], [1.77, 3.44, .28, .125], [1.56, 3.24, .45, .115], [1.43, 2.97, .48, .14]];
const armA = hose([[.92, 5.42, -.16, .4], [1.14, 5.42, -.2, .4], [1.3, 5.02, -.32, .31], [1.47, 4.68, -.45, .27], [...EL, .27], [1.76, 4.3, -.36, .345], [1.9, 4.02, -.22, .26], [2.0, 3.68, -.06, .165], [2.06, 3.42, .06, .19]], 4, .05), hand = join(.055, ...[F1, F2, F3, TH].map(l => hose(l, 4, 0)));
const arm = (X, y, z) => X < .45 || y < 1.9 ? 1 : y > 3.85 ? armA(X, y, z) : smin(armA(X, y, z), hand(X, y, z), .07);
const T1 = [[.95, .9, -.84, .14], [.84, .62, -.42, .09], [.76, .3, .02, .085], [.72, .14, .42, .13]], T2 = [[1.02, .92, -.8, .15], [1.15, .67, -.27, .1], [1.3, .33, .34, .09], [1.45, .15, 1.02, .14]], T3 = [[1.07, .9, -.84, .14], [1.38, .63, -.45, .09], [1.76, .32, -.02, .085], [2.12, .14, .42, .13]], T4 = [[1.0, .82, -.94, .15], [.98, .46, -.8, .11], [.99, .13, -.56, .11]];
const legA = hose([[.52, 3.7, -.06, .46], [.7, 3.2, 0, .44], [.86, 2.75, .02, .35], [1.0, 2.33, -.02, .29], [1.03, 2.1, -.3, .3], [1.05, 1.7, -.62, .25], [1.04, 1.35, -.76, .165], [1.01, 1.05, -.84, .165], [...HK, .185]], 4, .05), toes = join(.05, ...[T1, T2, T3, T4].map(l => hose(l, 4, 0))), calf = egg([1.03, 2.03, -.58], [.36, .36, .4]), heel = egg([1.0, .82, -.94], [.17, .2, .17]);
const leg = (X, y, z) => y > 4.1 ? 1 : y > 1.15 ? smin(legA(X, y, z), calf(X, y, z), .12) : smin(smin(legA(X, y, z), toes(X, y, z), .06), heel(X, y, z), .06);
const bodyAt = (x, y, z) => { const X = abs(x); let d = y > 2.95 ? trunk(x, y, z) : 1; if (y < 4.1) d = smin(d, leg(X, y, z), .1); if (X > .45 && y > 1.9) { const a = arm(X, y, z); d = smin(d, a, y > 4.3 ? .09 : .001); } return d; };
// how skin, webs and straps follow the joints. The same question for everything over one spot, so nothing pokes through
const pair = (x, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace('*', x < 0 ? 'R' : 'L'), v]));
const wBody = (x, y, z) => { const X = abs(x), s = smooth(-.06, .06, x);
  if (y < 4.25 && arm(X, y, z) > leg(X, y, z) - .02 && X < 1.7 - max(0, 3 - y) * .2 || y < 2) { const g = smooth(4.0, 3.2, y), k = smooth(2.56, 2.08, y + z * .12), f = smooth(1.12, .72, y), t = f * smooth(-.4, .1, z) * smooth(.7, .4, y); return { hips: 1 - g, legL: g * s * (1 - k), legR: g * (1 - s) * (1 - k), ...pair(x, { 'shin*': g * k * (1 - f), 'foot*': g * k * (f - t), 'toes*': g * k * t }) }; }
  const h = smooth(4.62, 4.2, y), up = X > .6 && y > 1.9 ? smooth(-.1, .12, trunk(x, y, z) - arm(X, y, z)) * smooth(.66, 1.02, X + (5.4 - y) * .15) : 0, d = (X - EL[0]) * .42 + (EL[1] - y) * .9, f = smooth(-.2, .2, d), w = smooth(3.86, 3.5, y); return { hips: h * (1 - up), torso: (1 - h) * (1 - up), ...pair(x, { 'arm*': up * (1 - f), 'fore*': up * f * (1 - w), 'hand*': up * f * w }) }; };

// ---- 3. the head ----
const skull0 = stack([mid(5.84, .98, -.42, 1.25), mid(6.01, 1.36, -.72, 1.42), mid(6.17, 1.57, -1.0, 1.53), mid(6.43, 1.76, -1.3, 1.62), mid(6.69, 1.83, -1.42, 1.65), mid(6.9, 1.79, -1.4, 1.64), mid(7.1, 1.64, -1.3, 1.5), mid(7.3, 1.34, -1.08, 1.31), mid(7.5, 1.0, -.82, 1.02), mid(7.66, .74, -.56, .66), mid(7.78, .4, -.36, .3)], { e: 2.15, k: .1 });
const mouthY = x => 6.77 + .37 * (min(abs(x), 1.75) / 1.5) ** 2, chin = y => glide([[5.8, .5], [6.1, .78], [6.58, 1.08], [7.1, 1.3]])(clamp(y, 5.8, 7.1));
const skull = (x, y, z) => { const d = skull0(x, y, z); return d > .8 ? d : smin(smin(d, egg([0, 7.28, -.12], [1.05, .53, .95])(x, y, z), .08), egg([0, 6.24, .52], [1.0, .57, .9])(x, y, z), .08); };
const brow = hose([[.98, 7.5, .1, .05], [1.08, 7.62, .36, .08], [1.08, 7.72, .6, .11], [.96, 7.82, .86, .13], [.77, 7.8, 1.08, .145], [.56, 7.7, 1.2, .15], [.36, 7.5, 1.3, .15], [.2, 7.34, 1.35, .12]], 4, 0), mound = egg([.74, 7.5, .46], [.4, .47, .5]), lid = hose([[1.09, 7.42, .72, .06], [1.0, 7.16, .96, .075], [.72, 7.05, 1.12, .075], [.42, 7.12, 1.24, .07]], 4, 0), ball = (g = 0) => egg(EYE, .385 + g);
const cap = (X, y, z) => smax(ball(.1)(X, y, z), (7.3 + min(.95 * (X - .35), .24 + .42 * (X - .6)) - y) * .75, .03); // the upper lid: it wraps the eye down to a slanted edge, and the brow runs along that
const nostril = (x, y, z) => egg([.115, 7.09, 1.47], [.035, .085, .12])(abs(x) + (y - 7.09) * -.75, y, z);
const headAt = (x, y, z) => { const X = abs(x); let d = skull(x, y, z); if (d > .7 && !(y > 6.8 && X < 1.3 && z > -.2)) return d;
  const m = y - mouthY(x), f = smooth(.22, .55, z); d += f * (.085 * exp(-((m / .036) ** 2)) - .075 * exp(-(((m - .1) / .085) ** 2)) - .035 * exp(-(((m + .1) / .07) ** 2))) - .04 * f * smooth(.05, -.05, X - chin(y)) * smooth(.0, -.1, m) + .05 * smooth(.1, .3, z) * exp(-(((hypot(X - 1.5, (y - 7.02) * 1.1) - .2) / .05) ** 2)) * smooth(-.05, .1, m);
  if (y > 6.8 && z > -.3) { d = smin(d, mound(X, y, z), .14); d = smax(d, -ball(.012)(X, y, z), .02); d = smin(d, lid(X, y, z), .05); d = smin(d, cap(X, y, z), .05); d = smin(d, brow(X, y, z), .06); d = smax(d, -nostril(x, y, z), .03); } return d; };
const on = (f, p, d = [0, 0, -1]) => hit(f, p, d).toArray();
// spots: a place on the skin, how wide, tall and deep. Each is cut into the mesh, a little uneven so no two match
const spotOn = (f, c, r) => { const p = cling(f, V(...c)), q = p.toArray(), a = c[0] * 7 + c[1] * 3; return (x, y, z) => egg(q, r)(x, y, z) + .012 * sin(x * 9 + a) * sin(z * 8 + y * 7 + a); }, atan = Math.atan2, both2 = l => l.flatMap(([c, r]) => [[c, r], [far(c), r]]);
const HEADSPOTS = [[[-.04, 7.42, -1.0], [.31, .15, .3]], [[0, 7.62, .5], [.2, .14, .2]], [[0, 7.8, -.1], [.3, .2, .24]], ...both2([[[.86, 7.98, .8], [.12, .1, .09]], [[1.24, 7.2, -.72], [.2, .15, .27]], [[.98, 6.96, -1.12], [.22, .14, .2]], [[.52, 7.6, -.48], [.24, .16, .24]], [[1.36, 7.34, .05], [.14, .09, .2]], [[.62, 7.95, .4], [.1, .12, .15]], [[.72, 6.88, -1.3], [.08, .045, .1]]])].map(([c, r]) => [spotOn(headAt, c, r), 'spot']);
const BODYSPOTS = both2([[[1.75, 4.62, -.22], [.13, .1, .16]], [[1.93, 4.46, -.1], [.12, .11, .14]], [[2.12, 4.24, -.18], [.1, .12, .12]], [[2.1, 4.0, -.05], [.07, .08, .08]], [[1.02, 2.46, .3], [.17, .13, .16]], [[1.3, 2.3, -.42], [.13, .13, .17]], [[1.38, 2.05, -.6], [.14, .15, .19]], [[1.2, 2.62, .12], [.07, .16, .12]]]).concat([[[1.1, 5.76, .05], [.17, .11, .14]], [[1.2, 5.55, .2], [.14, .11, .12]], [[1.42, 5.5, .05], [.12, .11, .13]], [[1.1, 5.66, -.5], [.17, .11, .13]], [[1.36, 5.45, -.48], [.1, .1, .11]]]).map(([c, r]) => [spotOn(bodyAt, c, r), 'spot']);
const look_ = [4, 9, 0], gaze = f => turned((x, y, z) => z > EYE[2] ? f(x - EYE[0], y - EYE[1]) : 1, EYE, look_), oval = (a, b, cx = 0, cy = 0) => (x, y) => (hypot((x - cx) / a, (y - cy) / b) - 1) * min(a, b);

// ---- 4. solid parts ----
const HEX = [[.02, 4.4], [-.18, 4.6], [-.26, 5.1], [-.13, 5.27], [.17, 5.27], [.3, 5.1], [.22, 4.6]], spiral = Array.from({ length: 26 }, (_, i) => { const a = i * 24 * D + 1.2, r = .025 + i * .0042; return [.02 + cos(a) * r, 4.96 + sin(a) * r]; });
const TONGUE = tongueShape((x, y, z) => { const d = headAt(x, y, z); return y > 6.95 && z > .3 ? min(d, ball()(abs(x), y, z)) : d; }, mouthY); TONGUE.rest.list.forEach(({ p }, i) => RIG[linkNames[i]] = ['head', p.toArray()]);
const BONES = Object.keys(RIG);
const parts = {
  skin: { bend: ['hips'], c: 'hide', f: bodyAt, lo: [-2.5, -.05, -1.25], hi: [2.5, 6.2, 1.3], h: .034, seam: 0, inlay: BODYSPOTS },
  head: { bend: ['head', 'chin'], c: 'hide', f: headAt, lo: [-1.95, 5.6, -1.55], hi: [1.95, 8.05, 1.85], h: .032, seam: .04, inlay: [...[1, -1].map(k => [(x, y, z) => { const m = (y - mouthY(x)) * k; return max(-m, m - .08, .42 - z); }, k > 0 ? 'mouth' : 'gum']), [(x, y, z) => nostril(x, y, z) - .012, 'crease'], ...HEADSPOTS] },
  eye: { on: 'eyeL', both: true, c: 'eye', lay: 9, f: ball(), lo: [.2, 6.9, .3], hi: [1.15, 7.9, 1.25], h: .024, seam: .04, inlay: [[gaze(oval(.055, .022, -.1, .1)), 'glint'], [gaze((x, y) => abs(x) / .06 + abs(y) / .2 - 1 < 0 ? -.01 : (abs(x) / .06 + abs(y) / .2 - 1) * .05), 'pupil'], [gaze(oval(.105, .19)), 'iris']] },
  pendant: { on: 'pendant', c: 'pend', lay: 3, hard: true, f: slab(HEX, .84, 1.04, .035), lo: [-.32, 4.35, .8], hi: [.36, 5.32, 1.15], h: .02, seam: 0, inlay: [[drawn(spiral, .016, { taper: .2 }), 'groove'], [(x, y) => abs(hypot(x - .02, y - 4.96) - .175) - .018, 'groove']].map(([f, c]) => [(x, y, z) => z > 1.01 ? f(x, y, z) : 1, c]) },
};
const made = clay({ rig: RIG, parts, seam: .02, ink: 'crease' }), soft = made.soft, bound = l => { const L = [l].flat(9); for (const p of L) fasten(p, BONES, wBody); return L; };
// his yellow: chest and belly, palms, inside of the forearm, back of the calf. Soft-edged, so it is painted
const YEL = '#d8c147';
const bodyYellow = (x, y, z, n) => { const X = abs(x);
  if (y > 3.9 && X < 1.05) { const own = smooth(-.2, .2, arm(X, y, z) - trunk(x, y, z)); if (z > 0) return own * smooth(.74, .5, X - .12 * smooth(4.6, 5.1, y) + max(0, y - 5.3) * .5) * smooth(.12, .4, n.z); return own * .85 * smooth(.62, .4, X + (y - 4.4) * .75) * smooth(5.3, 4.9, y); }
  if (X > 1.2 && y > 2) { const i = -(n.x * Math.sign(x)); return y > 3.78 ? smooth(.05, .45, i * .85 - n.z * .35 - .15) * smooth(4.75, 4.5, y) * .9 : smooth(.12, .7, i * .75 - n.z * .55) * (X > 1.75 || y < 3.3 ? 1 : .6); }
  if (y < 2.6 && y > 1.5) return .5 * smooth(2.6, 2.25, y) * smooth(.1, .7, -n.x * Math.sign(x)) * smooth(1.6, 1.9, y); if (y < .95) return max(smooth(-.1, .5, -n.z) * smooth(-.35, -.55, z) * smooth(.78, .55, y), smooth(.35, .75, -n.y) * smooth(-.9, -.5, z)) * .95; return 0; };
const headYellow = (x, y, z) => { const m = y - mouthY(x), zb = glide([[5.6, .5], [5.95, .55], [6.15, .38], [6.4, .22], [6.7, .14], [7.0, .22], [7.25, .4]])(clamp(y, 5.6, 7.25)); return m < 0 ? max(.3 * smooth(-.6, .4, z), smooth(zb - .1, zb + .1, z)) : max(smooth(.26, .02, m) * smooth(.4, .8, z) * .92, .3 * smooth(.95, .1, m) * smooth(-.6, .4, z)); };
// folds: lines laid on the skin
const jawed = (x, y, z, low) => { const w = low ? smooth(.42, .9, z) * mix(.55, 1, smooth(5.7, 6.9, y)) : 0; return { head: 1 - w, chin: w }; };
const green = p => p.c === 'hide';
{ const old = soft.skin; soft.skin = () => { const l = bound(old()); paint(l.filter(green), YEL, bodyYellow); return l; }; const h = soft.head; soft.head = () => { const l = h(); for (const p of l) fasten(p, BONES, (x, y, z) => jawed(x, y, z, p.c === 'gum' ? true : p.c === 'mouth' ? false : y < mouthY(x) + .02)); paint(l.filter(green), YEL, headYellow);
  // the cut between his lips is wider than the red line, so the mesh always parts cleanly. The rest of that strip is painted as skin
  paint(l.filter(p => p.c === 'mouth' || p.c === 'gum'), (x, y, z) => { const k = headYellow(x, y, z) ** .7; return [[81, 216], [102, 193], [63, 71]].map(([a, b]) => mix(a, b, k) / 255); }, (x, y) => { const w = .032 * smooth(1.62, 1.2, abs(x)); return smooth(w - .006, w + .012, abs(y - mouthY(x))); }); return l; }; const g = made.pieces.pendant[2]; made.pieces.pendant[2] = () => { const l = g(); for (const p of l) grain(p, [1, .1, 0], [0, 1, 0], 9); return l; }; }
// inside his mouth: a roof that stays with the head, a floor that goes with the jaw. Both start at the lips and meet at the back
soft.maw = () => { const Z = Array.from({ length: 41 }, (_, i) => { const x = mix(-1.52, 1.52, i / 40); return [x, hit(headAt, [x, mouthY(x), 4], [0, 0, -1]).z]; }), sheet = (h, c, low) => fasten(leaf((u, v) => { const q = clamp(u) * 40, i = min(39, q | 0), x = mix(Z[i][0], Z[i + 1][0], q - i), z = mix(Z[i][1], Z[i + 1][1], q - i) - .02; return [x * mix(1, .4, v), mix(mouthY(x), 6.92, v) + h * sin(PI * v) * smooth(1.5, .9, abs(x)), mix(z, min(z - .05, .3), v)]; }, .014, c, 40, 14), BONES, (x, y, z) => jawed(x, y, z, low)); return paint([sheet(.05, 'mouth', false), sheet(-.32, 'gum', true)], '#1c0508', (x, y, z) => smooth(1.35, .45, z) * .85); };
// built out of the way and put in its place in the constructor, or its shadow would stay baked on his lip when it moves (docs/LIMITS.md, problem 24)
let lick = null; soft.tongue = () => { const p = TONGUE.mesh(BONES), P = p.g.attributes.position; lick = P.array.slice(); for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * .02, 6.95 + (P.getY(i) - 6.95) * .02, .3 + P.getZ(i) * .02); return p; };
for (const k of ['eyeL', 'eye' + 'R']) if (made.pieces[k]) { const f = made.pieces[k][2]; made.pieces[k][2] = () => { const l = f(); paint(l.filter(p => p.c === 'eye'), '#a4570e', (x, y, z) => smooth(.02, .24, y - EYE[1]) * .85); return l; }; }

const foldLine = (pts, w, side = 1) => ribbon(bodyAt, pts.map(([x, y]) => hit(trunk, [x, y, side * 4], [0, 0, -side]).toArray()), w, 'fold', { raise: .005, n: 40, across: 4 });
soft.folds = () => bound([1, -1].flatMap(k => [foldLine([[k * .05, 4.93], [k * .2, 4.83], [k * .46, 4.8], [k * .64, 4.83], [k * .74, 4.9]], [.004, .014, .016, .003]), foldLine([[k * .04, 4.6], [k * .22, 4.62], [k * .44, 4.7]], [.003, .011, .002])]).concat([foldLine([[.01, 5.22], [.0, 4.9], [.01, 4.42]], [.003, .012, .004])]));

// ---- 5. webs and slime ----
const cv = l => curve(l.map(p => p.slice(0, 3))), sides = f => () => { const l = f(); return [...l, ...mirror(f())]; };
soft.webs = () => bound([[between(cv(F1), cv(F2), 'web', { from: .12, to: .86, hollow: .34 }), between(cv(F2), cv(F3), 'web', { from: .12, to: .86, hollow: .34 }), between(cv(F3), cv(TH), 'web', { from: .1, to: .95, hollow: .3, sag: [.02, .06, -.06] }), between(cv(T1), cv(T2), 'web', { from: .06, to: .97, hollow: .13, sag: [0, .02, 0], nv: 30 }), between(cv(T2), cv(T3), 'web', { from: .06, to: .97, hollow: .13, nv: 30 }), between(cv(T4), cv(T1), 'web', { from: .06, to: .97, hollow: .1, nv: 26 }), between(cv(T3), cv(T4), 'web', { from: .06, to: .97, hollow: .1, nv: 26 })]].flatMap(l => [...l, ...mirror(l)]));
const DRIP = {}; for (const [s, m] of [['L', l => l], ['R', mirror]]) for (const [k, , p, len, r] of DRIPS) DRIP[k + s] = [k + s, [0, -1, 0], () => m([drip(p, len, r, 'slime', k === 'dripA' ? .02 : 0)])];
const blob = () => { const a = hit(bodyAt, [1.66, 4.52, -3], [0, 0, 1]); const w = t => Math.sqrt(sin(PI * clamp(t, 0, 1)) + 1e-6); return [sweep([[1.6, 4.76, a.z + .1], [1.64, 4.6, a.z + .02], [1.67, 4.45, a.z + .0], [1.67, 4.26, a.z + .06]], t => .15 * w(t ** .8), t => .085 * w(t ** .8), [1, 0, 0], 'slime', { sharp: 1, n: 36, seg: 20 })]; };
const film = () => [between(cv(F2), cv(F3), 'slime', { from: .42, to: .94, hollow: .3, th: .055 }), between(cv(F1), cv(F2), 'slime', { from: .5, to: .92, hollow: .32, th: .05 })];

// ---- 6. straps, ropes, the mat on his shoulder ----
const skinAt = (x, y, side) => on(trunk, [x, y, side * 4], [0, 0, -side]);
const strapLine = [skinAt(-.52, 5.5, 1), skinAt(-.3, 5.28, 1), skinAt(0, 5.0, 1), skinAt(.32, 4.71, 1), skinAt(.58, 4.47, 1), [.74, 4.33, .1], skinAt(.58, 4.5, -1), skinAt(.2, 5.0, -1), skinAt(-.1, 5.32, -1), skinAt(-.3, 5.53, -1)];
soft.strap = () => bound(ribbon(trunk, strapLine, .135, 'strap', { raise: .045, n: 110, across: 6, crown: .1 }));
soft.over = () => bound(ribbon(bodyAt, [skinAt(-.62, 5.62, 1), [-.8, 5.86, .1], [-.78, 5.86, -.3], skinAt(-.45, 5.64, -1)], .12, 'strap', { raise: .04, n: 40, across: 6, crown: .1 }));
soft.cord = () => bound([1, -1].map(k => ribbon(trunk, [skinAt(.02 + k * .04, 5.36, 1), skinAt(k * .26, 5.6, 1), [k * .5, 5.84, .22], [k * .5, 5.95, -.2]], .028, 'strap', { raise: .05, n: 40, across: 5 })));
const loopOn = (x, y, side, r, th, c, o) => { const p = V(...skinAt(x, y, side)), n = slope(trunk0, p, .05), a = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), b = V().crossVectors(n, a); p.addScaledVector(n, th * .9 + .03); return rope(Array.from({ length: 12 }, (_, i) => { const t = i / 12 * 2 * PI; return p.clone().addScaledVector(a, cos(t) * r).addScaledVector(b, sin(t) * r).toArray(); }), th, c, { closed: true, ...o }); };
const rings = () => [loopOn(-.6, 5.58, 1, .185, .066, 'roll', { strands: 1, twist: .6 }), loopOn(-.36, 5.58, -1, .185, .066, 'roll', { strands: 1, twist: .6 })];
// the mat: a half-barrel over the shoulder. a is how far round, in degrees from the top toward the front, v runs from his neck out
const A0 = [-.79, 5.48, -.25], DIR = [-.77, -.638, 0], UP = [-.638, .77, 0], END = v => mix(100, 122, smooth(0, .7, v)), matAt = (a, v, up = 0) => { const t = a * D, r = mix(.53, .7, v) + up, q = v * .98 + .03 * cos(t), over = max(0, abs(t) - PI / 2), c = over ? -over * .62 : cos(t) * r, s = (over ? Math.sign(t) * (1 + over * .06) : sin(t)) * r * 1.1; return [A0[0] + DIR[0] * q + UP[0] * c, A0[1] + DIR[1] * q + UP[1] * c, A0[2] + s]; };
const mat = () => { const out = [], slat = (a0, a1, v0, v1, up, tilt = 0, lift = 0) => { const p = leaf((u, v) => matAt((mix(a0, a1, u) + tilt * v) * END(mix(v0, v1, v)), mix(v0, v1, v), up + lift * v), .075, 'wood', 5, 14), k = 5 + rnd() * 3, q = rnd() * 9; const P = p.g.attributes.position; void P; return grain(p, [.3, .2, 1], DIR, 11 + q * .3 + k * .1); };
  const N = 12, W = 2 / N; for (let i = 0; i < N; i++) { const a = -1 + i * W; let v = 0; const cutAt = .36 + rnd() * .3, end = .93 + rnd() * .1; out.push(slat(a + .008, a + W - .008, v, cutAt - .008, rnd() * .02, rnd() * .016 - .008), slat(a + .008, a + W - .008, cutAt + .008, end, .008 + rnd() * .02, rnd() * .02 - .01, .015)); }
  out.push(leaf((u, v) => matAt(mix(-1, 1, u) * END(v) * .99, mix(.0, .93, v), -.055), .035, 'under', 40, 12)); return out; };
const matRopes = () => { const arc = (v0, v1, a0, a1, up, r, c, o) => rope(Array.from({ length: 15 }, (_, i) => { const t = i / 14; return matAt(mix(a0, a1, t), mix(v0, v1, t) + .025 * sin(t * 9), up); }), r, c, o); const stick = (l, r) => grain(sweep(l, [r * .7, r, r, r * .85], [r * .7, r, r, r * .85], [0, 1, 0], 'twine', { sharp: .8, seg: 10, n: 14 }), [0, .6, 1], [1, 0, 0], 12);
  return [arc(.07, .07, -103, 103, .02, .055, 'roll', { strands: 2, twist: 1.4 }), arc(.36, .31, -106, 106, .062, .036, 'twine'), arc(.7, .66, -112, 112, .062, .032, 'twine'),
    // loose straw at the outer edge
    ...[[14, .5, .3, .034, .1], [4, .55, .24, .028, .12], [54, .6, .28, .034, -.02], [-44, .6, .22, .032, -.03], [80, .6, .2, .03, -.05]].map(([a, v0, more, r, lift]) => { const p = matAt(a, v0, .05), q = matAt(a - 3, .97, .06), e = q.map((v, i) => v + DIR[i] * more + UP[i] * lift * 2.2 + (i === 2 ? sin(a * D) * .06 : 0)); return stick([p, p.map((v, i) => mix(v, q[i], .5)), q, q.map((v, i) => mix(v, e[i], .5)), e], r); }),
    // tied to the rings
    ...[1, -1].map(k => { const a = matAt(k * 96, .1, .03), b = [k > 0 ? -.68 : -.5, 5.72, k * (k > 0 ? .56 : .74)]; return rope([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .05, (a[2] + b[2]) / 2 + k * .1], b], .05, 'twine', { ends: 0 }); })]; };
// a rope laid round the left upper arm, square to it
const armband = () => [[-.055, 0], [.055, 1]].map(([o, q]) => { const c = V(1.33, 4.96, -.35), n = V(.36, -.86, -.3).normalize(), a = V(0, 0, 1).addScaledVector(n, -n.z).normalize(), b = V().crossVectors(n, a); c.addScaledVector(n, o); return rope(Array.from({ length: 18 }, (_, i) => { const t = (i / 18 + q * .5) * 2 * PI, d = a.clone().multiplyScalar(cos(t)).addScaledVector(b, sin(t)); let r = .1; while (armA(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r) < 0 && r < .7) r += .006; return c.clone().addScaledVector(d, r + .03).toArray(); }), .058, 'twine', { closed: true }); });
// at his waist: folded cloth, dipping in front, two turns of rope, a knot
const WRAP = hooped(trunk, () => [0, .04], (s, c) => 4.0 - .03 * s, (s, c) => 4.4 + (c > 0 ? -.04 - .2 * exp(-(((s - .42) / .36) ** 2)) * c : 0) + .04 * abs(s), (s, v) => .035 + .11 * v * v), waistRope = (y, o) => rope(Array.from({ length: 30 }, (_, i) => { const u = i / 30, a = (u + .5) * 2 * PI, p = WRAP.at(u, .15); return [p[0] + sin(a) * o, y - .05 * sin(a) + .03 * sin(a * 2), p[2] + cos(a) * o]; }), .062, 'rope', { closed: true, twist: 2 });
const KNOT = [.5, 4.03, .74], K = (x, y, z) => [KNOT[0] + x, KNOT[1] + y, KNOT[2] + z];
const belt = () => [WRAP.sheet('band', .05, 90, 8), leaf((u, v) => { const a = mix(28, 62, u + (1 - u) * v * .35) * D, r = .79 + .12 * v; return [sin(a) * r * .98, 4.1 + v * mix(.12, .33, u), cos(a) * r + .02 + .05 * v]; }, .05, 'band', 12, 8), waistRope(4.13, .04), waistRope(4.0, .055)];
const knot = () => [rope([K(-.1, .06, 0), K(-.06, .13, .08), K(.06, .1, .11), K(.09, -.04, .1), K(0, -.12, .06)], .066, 'rope', { ends: .6 }), rope([K(-.1, -.08, .04), K(.02, -.02, .13), K(.13, .07, .06)], .064, 'rope', { ends: .6 }), rope([K(.08, .04, 0), K(.2, .12, -.02), K(.33, .06, -.12), K(.3, -.06, -.08), K(.16, -.05, .0)], .05, 'rope', { ends: .6 })];
// ---- 7. the skirt: torn leaves in two layers, on one ring of cloth. It opens under the knot ----
const SEAM = 35, ringAt = (deg, v) => { const a = deg * D, k = max(0, v) ** .6, s = sin(a), c = cos(a); return [s * mix(.76, 1.5, k), 4.04 - 1.82 * v, c > 0 ? c * mix(.77, .9, v) : c * mix(.68, 1.16, k)]; }, skirtAt = (u, v) => ringAt(SEAM + u * 360, v);
const torn = (deg, w, len, c, up, barb = .5, n = 60) => { const wide = (t, sd) => { const a = 1 - t * .97 - .03 * t ** 6, k = barb + (sd < 0 ? .12 : 0); return max(0, a * (t < k ? 1 : mix(1, .74, clamp((t - k) / .03)))); }, p = leaf((s, t) => { const d = deg + (s * 2 - 1) * w * wide(t, s - .5), v = t * len, q = ringAt(d, v), o = up + .02 * sin(s * 5 + deg) * sin(t * PI); return [q[0] + sin(d * D) * o, q[1], q[2] + cos(d * D) * o]; }, .03, c, 26, n); return paint(p, '#74791f', (x, y, z) => smooth(.17, .27, noise(x * 5 + deg, y * 3, z * 5) + .6 * noise(x * 11, y * 7 + deg, z * 11) - .12) * smooth(3.85, 3.5, y) * .62); };
const skirt = () => [...[[-66, 46, .44], [-40, 44, .6], [72, 42, .64], [44, 26, .54], [-100, 42, .5], [106, 40, .56], [138, 36, .68], [-138, 38, .66]].map(([a, w, l], i) => torn(a, w, l, 'skirt', .035 + (i < 4 ? .035 : 0) + (i % 2) * .026, .5 + (i % 3) * .1)), torn(-6, 34, 1, 'skirt', .02, .72), torn(180, 62, 1, 'skirt', .075, .6)];
const under = () => [[-48, 40, .6], [17, 38, .84], [58, 40, .7], [88, 38, .66], [-82, 40, .64], [-118, 38, .72], [122, 38, .66], [154, 36, .8], [-158, 38, .84]].map(([a, w, l], i) => torn(a, w, l, 'under', -.012 - (i % 2) * .016, .5));
const tails = () => { const drop = (deg, w, v0, v1, up, c = 'rope') => grain(leaf((s, t) => { const v = mix(v0, v1, t), d = deg + (s - .5) * w + 3 * sin(t * 4), q = ringAt(d, v), o = up + .03 * (1 - (2 * s - 1) ** 2); return [q[0] + sin(d * D) * o, q[1], q[2] + cos(d * D) * o]; }, .045, c, 8, 26), [1, 0, 0], [0, 1, 0], 16); return [drop(27, 8, 0, .5, .12), drop(37, 8, 0, .54, .1)]; };
const curl = () => rope([K(.2, .0, -.02), K(.42, .02, -.14), [1.06, 3.8, .42], [1.14, 3.55, .4], [1.16, 3.4, .42]], .036, 'rope', { twist: 3 });

const pad = (joint, f, pull = [0, 0, 0]) => [joint, pull, f];
export const PIECES = { ...made.pieces, ...DRIP, blobL: pad('foreL', blob), blobR: pad('foreR', () => mirror(blob())), filmL: pad('handL', film), filmR: pad('handR', () => mirror(film())), rings: pad('torso', rings), mat: pad('padR', mat, [-.6, .4, 0]), matRopes: pad('padR', matRopes, [-.6, .5, 0]), armband: pad('armL', armband), belt: pad('hips', belt), knot: pad('hips', knot), curl: pad('hips', () => [curl()]),
  loop: pad('pendant', () => [rope([[.02, 5.44, .8], [.02, 5.45, .94], [.02, 5.34, 1.06], [.02, 5.2, 1.06], [.02, 5.18, .91], [.02, 5.3, .8]], .035, 'twine', { closed: true })]), skirt: pad('hips', skirt), under: pad('hips', under), tails: pad('hips', tails) };

// ---- 8. for the animator. [note, x, y, z] in degrees ----
const no = [0, 0];
export const GUIDE = { hips: ['The root. Move its position to drop, lift or shift the whole body', [-20, 26], [-180, 180], [-14, 14]], torso: ['Waist. Carries chest, arms and head', [-12, 26], [-30, 30], [-12, 12]], head: ['Neck. His throat and cheeks wobble by themselves', [-14, 12], [-35, 35], [-10, 10]], jaw: ['Mouth. Also opens by itself when his tongue goes out', [0, 26], no, no], tongue: ['Tongue. X down and up, Y side to side round his lips, Z how far out (minus draws it in)', [-45, 40], [-145, 60], [-30, 90]] };
for (const [s, w, z, l] of [['R', 'Right', [-60, 6], [-25, 6]], ['L', 'Left', [-6, 60], [-6, 25]]]) Object.assign(GUIDE, { ['arm' + s]: [w + ' shoulder' + (s === 'R' ? '. The mat follows part of the way' : ''), [-85, 35], [-35, 35], z], ['fore' + s]: [w + ' elbow. Bends one way', [-105, 6], [-40, 40], [-6, 6]], ['hand' + s]: [w + ' wrist', [-40, 40], [-25, 25], [-20, 20]], ['leg' + s]: [w + ' hip', [-70, 30], [-20, 20], l], ['shin' + s]: [w + ' knee. Bends one way', [-20, 70], no, no], ['foot' + s]: [w + ' heel, high off the ground', [-40, 30], [-10, 10], [-10, 10]], ['toes' + s]: [w + ' ball of the foot. Lifts the toes, or lets him push off them', [-35, 30], no, no], ['eye' + s]: [w + ' eye. Looks about', [-10, 10], [-18, 18], no] });

// ---- 9. weight, cloth ----
const cheek = k => ({ joint: 'head', at: [k * 1.4, 6.5, .1], weight: (x, y, z) => smooth(1.05, 1.6, k * x) * smooth(7.1, 6.75, y) * smooth(-1.1, -.4, z) * .8, pieces: ['head'], feel: [150, 10], sag: .05, drawn: .9, limit: .09, splay: [[k, 0, 0], .3] });
const strand = (k, pieces, top, len) => ({ joint: k, at: RIG[k][1], weight: (x, y) => smooth(top, top - len, y) ** 1.4, pieces, feel: [70, 5], sag: .04, limit: .28 });
const SPOTS = { throat: { joint: 'chin', at: [0, 6.1, .95], weight: (x, y, z) => smooth(6.72, 6.2, y) * smooth(.0, .5, z) * smooth(1.5, .8, abs(x)), pieces: ['head'], feel: [120, 8], sag: .08, drawn: .85, limit: .13, splay: [[0, -.3, 1], .3] }, cheekL: cheek(1), cheekR: cheek(-1) };
for (const s of ['L', 'R']) { SPOTS['slime' + s] = strand('dripA' + s, ['dripA' + s, 'dripB' + s, 'dripC' + s], 2.5, 1); SPOTS['elbow' + s] = strand('dripE' + s, ['dripE' + s], 4.3, .8); }
const BODY = [1, -1].flatMap(k => { const s = k > 0 ? 'L' : 'R', m = p => [k * p[0], p[1], p[2]]; return [{ rod: [m([.56, 3.55, .02]), m([.93, 2.5, .02]), .43], joint: 'leg' + s }, { rod: [m([.56, 3.5, -.14]), m([.93, 2.6, -.1]), .43], joint: 'leg' + s }, { ball: [m([1.02, 2.05, -.4]), .5], joint: 'shin' + s }]; }).concat([{ ball: [[0, 3.75, 0], .62], joint: 'hips' }]);

export class Model extends Figure {
  constructor(options) {
    super({ rig: RIG, pieces: PIECES, body: { bones: BONES }, soft, extra: made.extra, seed: 33, stuff: STUFF, follow: { padR: ['armR', .45] }, hang: ['pendant', ...['L', 'R'].flatMap(s => DRIPS.map(([k]) => k + s))], surfaces: createLook, ...options });
    if (lick) for (const { geometry: g } of this.m.tongue) { /* a ready-made tongue (bakery.js) already has these points */ if (g.attributes.position.array.length !== lick.length) throw Error('the tongue was built with a different number of points'); g.attributes.position.copyArray(lick.map(v => v * this.size)); g.attributes.ao?.array.fill(1); g.computeBoundingBox(); g.computeBoundingSphere(); }
    hullInk(inkAll(this)); this.soft = createSoft(this, { spots: SPOTS, pieces: [] }); this.tongue = createTongue(this, TONGUE); this.settle();
    this.cloths = { skirt: createCloth(this, { joint: 'hips', pieces: ['skirt', 'under', 'tails'], at: skirtAt, cols: 25, rows: 9, keep: 260, body: BODY }) };
  }
  settle() { super.settle(); this.tongue?.lay(); return this; }
  copied(from, copy) { copy.tongue = createTongue(copy, TONGUE); }
  live(dt) { this.tongue.update(dt); this.soft.update(dt); for (const k in this.cloths) this.cloths[k].update(dt); } // every frame, after posing and settle()
  // after a teleport or a cut. The cloth can't start inside a raised leg, so he stands for a moment and moves into the pose again, unseen
  calm() { const pose = Object.entries(this.j).map(([k, o]) => [o, o.quaternion.clone(), o.position.clone()]); super.reset(); this.tongue.reset(); this.soft.reset(); for (const k in this.cloths) this.cloths[k].reset();
    for (let i = 1; i <= 90; i++) { const t = min(1, i / 45); for (const [o, q, p] of pose) { o.quaternion.identity().slerp(q, t); o.position.copy(o.rest).lerp(p, t); } this.settle(); this.live(1 / 60); } return this; }
}
