// How a skinned piece follows the joints.
import { BufferAttribute } from 'three';

// Fastens a piece to joints by a rule: f(x, y, z) gives { joint: share, ... }. bones: every joint name, in the figure's order. The four biggest shares are kept.
// Ask the same f for a body and everything worn over it, so nothing pokes through when it bends
export const fasten = (piece, bones, f) => { const P = piece.g.attributes.position, n = P.count, I = new Float32Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = Object.entries(f(P.getX(i), P.getY(i), P.getZ(i))).filter(q => q[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((q, r) => q + r[1], 0); w.forEach(([k, v], j) => { I[i * 4 + j] = bones.indexOf(k); W[i * 4 + j] = v / s; }); } piece.g.setAttribute('skinIndex', new BufferAttribute(I, 4)); piece.g.setAttribute('skinWeight', new BufferAttribute(W, 4)); return piece; };
