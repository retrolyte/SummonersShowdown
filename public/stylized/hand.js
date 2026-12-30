// Hands with fingers that bend. A finger is a list of angles, so its bones and its joints come from the same place, and any starting shape can open, close or grip.
//   const c = chain([1.5, 3.86, .1], [.27, .17, .14], [4, 26, 26]);      a left finger hanging down: its knuckle, and the end of each bone
//   rig['point' + s] = ['hand' + s, c[0]]; rig['pointTip' + s] = ['point' + s, c[1]];      two joints: the first bone, then the other two as one
// All of it is for the left hand, hanging, palm toward the body. Mirror it for the right
const { sin, cos, PI } = Math, D = PI / 180;
// base: the knuckle. long: the length of each bone. curl: how far each is bent from the one before, in degrees, toward the palm
export const chain = (base, long, curl) => { let a = 0, p = [...base]; return [p, ...long.map((l, i) => { a += curl[i] * D; p = [p[0] - sin(a) * l, p[1] - cos(a) * l, p[2]]; return p; })]; };
// Turns the fingers of hand s ('L' or 'R') from how they were built to how they should be. built and to: { point: [first, second], ... }, in the same degrees as chain()
export const curlTo = (fig, s, built, to) => { const sign = s === 'L' ? -1 : 1; for (const n in built) { fig.turn(n + s, 0, 0, sign * (to[n][0] - built[n][0])); fig.turn(n + 'Tip' + s, 0, 0, sign * (to[n][1] - built[n][1])); } return fig; };
// Between flat and a fist: k is 0 to 1
export const fistOf = (k, flat, fist) => Object.fromEntries(Object.entries(flat).map(([n, f]) => [n, f.map((v, i) => v + (fist[i] - v) * k)]));
