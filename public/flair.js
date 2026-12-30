// Whole-body movement on top of a pose: a spin on the spot, a somersault about the middle, and being shoved back.
const { sin, cos } = Math;
export const still = () => ({ spin: 0, flip: 0, back: 0 });
export function flair(g, f, yaw, mid = 4) { const y = yaw + f.spin, fwd = -mid * sin(f.flip); g.rotation.y = y; g.rotation.x += f.flip; g.position.y += mid - mid * cos(f.flip); g.position.x += sin(y) * fwd - sin(yaw) * f.back; g.position.z += cos(y) * fwd - cos(yaw) * f.back; }
