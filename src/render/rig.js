// A small skeleton system: joints are 3x4 matrices, and every body part is one instance of a rounded shape.
import * as THREE from 'three';
export const mat = () => new Float32Array(12);
export function root(o, x, y, z, dir, s) { const c = Math.cos(dir) * s, q = Math.sin(dir) * s; o[0] = c; o[1] = 0; o[2] = q; o[3] = x; o[4] = 0; o[5] = s; o[6] = 0; o[7] = y; o[8] = -q; o[9] = 0; o[10] = c; o[11] = z; return o; }
// A child joint at (px,py,pz) in its parent, turned about x (nod), then y (turn), then z (tilt). Positive x swings a hanging limb backwards.
export function joint(o, p, px, py, pz, rx = 0, ry = 0, rz = 0) {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  const m0 = c * e, m1 = -c * f, m2 = d, m3 = a * f + b * d * e, m4 = a * e - b * d * f, m5 = -b * c, m6 = b * f - a * d * e, m7 = b * e + a * d * f, m8 = a * c;
  for (let r = 0; r < 12; r += 4) { const x = p[r], y = p[r + 1], z = p[r + 2], t = p[r + 3]; o[r] = x * m0 + y * m3 + z * m6; o[r + 1] = x * m1 + y * m4 + z * m7; o[r + 2] = x * m2 + y * m5 + z * m8; o[r + 3] = x * px + y * py + z * pz + t; } return o;
}
// A cube puffed out until its corners are soft; `sharp` 2 is a ball, higher is boxier.
export function softBox(sharp = 2.8, n = 3) {
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, c = new Float32Array(p.count * 3), nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { let x = Math.tan(p.getX(i) * 1.35) / Math.tan(0.675), y = Math.tan(p.getY(i) * 1.35) / Math.tan(0.675), z = Math.tan(p.getZ(i) * 1.35) / Math.tan(0.675); const l = Math.pow(Math.abs(x) ** sharp + Math.abs(y) ** sharp + Math.abs(z) ** sharp, 1 / sharp); x /= l * 2; y /= l * 2; z /= l * 2; p.setXYZ(i, x, y, z); const k = (v) => Math.sign(v) * Math.abs(v * 2) ** (sharp - 1), a = k(x), b = k(y), e = k(z), q = Math.hypot(a, b, e) || 1; nr.setXYZ(i, a / q, b / q, e / q); c.fill(0.80 + 0.24 * (y + 0.5), i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export function cone(top = 0.55, sides = 12) { const g = new THREE.CylinderGeometry(top / 2, 0.5, 1, sides, 1), n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill(0.80 + 0.24 * (g.attributes.position.getY(i) + 0.5), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
