// Shapes made in Blender by the scripts in tools/blender. Each is drawn like the sculpted ones: a grey shape with its shade in the corners, tinted when it is placed.
import * as THREE from 'three';
import flagpole from '../models/flagpole.json';
import regalia from '../models/regalia.json';
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
function shape(m) {
  const g = new THREE.BufferGeometry(), p = new Int16Array(bytes(m.p)), n = new Int8Array(bytes(m.n)), c = new Uint8Array(bytes(m.c)), P = new Float32Array(p.length), C = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) { P[i] = p[i] / 32767 * m.size; C[i] = c[i / 3 | 0] / 255 * 1.2; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n, (v) => v / 127), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i)), 1)); return g;
}
export const MODELS = Object.fromEntries([flagpole, regalia].flatMap((f) => Object.entries(f).map(([k, m]) => [k, () => shape(m)])));
