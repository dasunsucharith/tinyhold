// Flags: drawn once as pictures, then flown as real cloth that ripples from the pole outwards and hangs when the air is still.
import * as THREE from 'three';
import { U } from './materials.js';
import { NATIONS } from '../sim/nations.js';
const TEAMS = ['#3f6fb0', '#b8433a', '#3f8f5a', '#c9963a', '#7a4f9a', '#2f8f94'], GOLD = '#ffbe29', MAROON = '#8d153a';
export const flagKey = (G, v) => { const o = G.villages[v.flag] ?? v; return NATIONS[o.nation] ? o.nation : 't' + (v.flag % 6); };
export const RATIO = { lanka: 2, england: 5 / 3, norway: 22 / 16, egypt: 1.5, kenya: 1.5, brazil: 10 / 7, japan: 1.5 };
const star = (c, x, y, r, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * 0.4 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
// A leaf of the sacred bo tree, tip pointing along `a`.
function leaf(c, x, y, r, a) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(r * 1.45, 0); c.bezierCurveTo(r * 0.75, r * 0.08, r * 0.62, r * 0.86, -r * 0.2, r * 0.8); c.bezierCurveTo(-r * 0.85, r * 0.72, -r * 0.82, r * 0.12, -r * 0.5, 0); c.bezierCurveTo(-r * 0.82, -r * 0.12, -r * 0.85, -r * 0.72, -r * 0.2, -r * 0.8); c.bezierCurveTo(r * 0.62, -r * 0.86, r * 0.75, -r * 0.08, r * 1.45, 0); c.fill(); c.lineWidth = r * 0.12; c.beginPath(); c.moveTo(-r * 0.4, 0); c.lineTo(-r * 0.95, 0); c.stroke(); c.restore(); }
// The lion of the Kandyan flag: walking towards the pole, tail over its back, a kastane sword held upright. Drawn in a box 200 wide and 200 high.
function lion(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = c.strokeStyle = GOLD; c.lineCap = c.lineJoin = 'round';
  // a smooth line through a list of points, closed or open
  const run = (p, shut) => { const n = p.length / 2, P = (i) => { const k = shut ? (i + n) % n : Math.max(0, Math.min(n - 1, i)); return [p[k * 2], p[k * 2 + 1]]; }; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 0; i < n - (shut ? 0 : 1); i++) { const [q, r, t, u] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; c.bezierCurveTo(r[0] + (t[0] - q[0]) / 6, r[1] + (t[1] - q[1]) / 6, t[0] - (u[0] - r[0]) / 6, t[1] - (u[1] - r[1]) / 6, t[0], t[1]); } };
  const fill = (...p) => { run(p, true); c.fill(); }, line = (w, ...p) => { c.lineWidth = w; run(p, false); c.stroke(); }, dot = (X, Y, r, r2 = r, a = 0) => { c.beginPath(); c.ellipse(X, Y, r, r2, a, 0, 7); c.fill(); };
  line(7, 170, 100, 184, 88, 188, 66, 178, 46, 160, 38, 146, 46, 142, 58); fill(142, 52, 150, 60, 148, 72, 138, 80, 126, 78, 133, 72, 128, 64, 135, 60); // tail over the back, with its tuft
  fill(78, 74, 100, 84, 126, 88, 152, 82, 172, 90, 178, 108, 168, 126, 148, 126, 124, 122, 100, 130, 76, 122, 64, 98); // body
  fill(150, 100, 172, 96, 182, 112, 176, 132, 170, 146, 175, 160, 174, 174, 172, 184, 152, 184, 150, 177, 160, 172, 160, 158, 154, 144, 148, 126); // hind legs, one behind the other
  fill(132, 106, 152, 108, 152, 128, 142, 142, 138, 156, 140, 172, 138, 184, 118, 184, 116, 177, 126, 172, 126, 156, 126, 140, 128, 122);
  fill(82, 104, 104, 108, 102, 130, 98, 150, 98, 172, 98, 184, 76, 184, 74, 177, 84, 172, 84, 150, 78, 128); // the leg it stands on
  line(15, 78, 104, 62, 114, 46, 112, 36, 102); dot(33, 97, 10, 9); // and the paw that holds the sword
  c.beginPath(); c.moveTo(29, 86); c.lineTo(27, 34); c.quadraticCurveTo(29, 12, 36, 2); c.quadraticCurveTo(40, 20, 39, 40); c.lineTo(38, 86); c.fill(); line(5, 19, 82, 25, 88, 41, 88, 48, 82); line(6, 33, 88, 33, 100, 33, 114); dot(33, 118, 6);
  dot(80, 68, 27, 33, -0.15); for (let i = 0; i < 9; i++) { const a = -1.75 + i * 0.42; dot(80 + Math.cos(a) * 25, 68 + Math.sin(a) * 32, 8); } for (let i = 0; i < 4; i++) dot(66 + i * 5, 92 + i * 6, 7); // mane
  fill(80, 40, 66, 38, 56, 44, 50, 53, 45, 59, 45, 66, 50, 69, 48, 74, 53, 81, 62, 82, 72, 80, 84, 66); fill(74, 44, 74, 32, 81, 29, 87, 36, 85, 46); // face and ear
  c.strokeStyle = c.fillStyle = MAROON; dot(62, 54, 3.4, 2.7); line(2.4, 56, 49, 62, 47, 68, 49); line(2.6, 49, 70, 56, 73, 63, 70); dot(47.5, 60, 2.2, 1.8);
  for (const [a, b] of [[84, 46], [92, 58], [95, 74], [90, 90], [80, 62], [82, 78], [74, 90]]) line(2.4, a, b, a + 6, b + 4, a + 4, b + 11);
  line(2.6, 103, 92, 108, 104, 106, 116, 101, 126); line(2.6, 150, 92, 143, 104, 145, 118, 150, 130); for (const X of [82, 89, 124, 131, 158, 165]) line(2, X, 178, X, 184); c.restore();
}
const DRAW = {
  lanka(c, w, h) {
    const b = h * 0.055; c.fillStyle = GOLD; c.fillRect(0, 0, w, h); const x1 = w * 0.292, sw = (x1 - b) / 2; c.fillStyle = '#00534e'; c.fillRect(b, b, sw, h - b * 2); c.fillStyle = '#eb7400'; c.fillRect(b + sw, b, sw, h - b * 2); const X = x1 + b, W = w - X - b, H = h - b * 2; c.fillStyle = MAROON; c.fillRect(X, b, W, H);
    lion(c, X + W / 2 - h * 0.37, h * 0.13, h * 0.74 / 200); c.fillStyle = c.strokeStyle = GOLD; const r = h * 0.05, o = h * 0.105; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) leaf(c, X + (i ? W - o : o), b + (j ? H - o : o), r, Math.atan2(j ? 1 : -1, i ? 1 : -1));
  },
  england(c, w, h) { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#ce1124'; const t = h / 5; c.fillRect(w / 2 - t / 2, 0, t, h); c.fillRect(0, h / 2 - t / 2, w, t); },
  norway(c, w, h) { const u = h / 16; c.fillStyle = '#ba0c2f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(6 * u, 0, 4 * u, h); c.fillRect(0, 6 * u, w, 4 * u); c.fillStyle = '#00205b'; c.fillRect(7 * u, 0, 2 * u, h); c.fillRect(0, 7 * u, w, 2 * u); },
  egypt(c, w, h) {
    for (const [i, k] of ['#ce1126', '#fff', '#101010'].entries()) { c.fillStyle = k; c.fillRect(0, h * i / 3, w, h / 3 + 1); } c.save(); c.translate(w / 2, h / 2); c.scale(h / 300, h / 300); c.fillStyle = '#c09300'; // the eagle of Saladin
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(e * 8, -24 + i * 3); c.quadraticCurveTo(e * (40 - i * 3), -46 + i * 4, e * (38 - i * 6), 14 + i * 5); c.lineTo(e * (31 - i * 6), 14 + i * 4); c.quadraticCurveTo(e * 26, -16, e * 6, -8 + i * 3); c.fill(); } c.beginPath(); c.ellipse(0, -36, 7, 8, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-6, -38); c.lineTo(-15, -33); c.lineTo(-5, -32); c.fill(); c.fillRect(-13, -28, 26, 46); c.beginPath(); c.moveTo(-9, 16); c.lineTo(9, 16); c.lineTo(14, 36); c.lineTo(-14, 36); c.fill(); c.fillRect(-26, 32, 52, 9); c.fillStyle = '#ce1126'; c.fillRect(-9, -22, 6, 28); c.fillStyle = '#fff'; c.fillRect(-3, -22, 6, 28); c.fillStyle = '#101010'; c.fillRect(3, -22, 6, 28); c.restore();
  },
  kenya(c, w, h) {
    const B = [['#101010', 0, 0.3], ['#fff', 0.3, 0.35], ['#bb1600', 0.35, 0.65], ['#fff', 0.65, 0.7], ['#006600', 0.7, 1]]; for (const [k, a, b] of B) { c.fillStyle = k; c.fillRect(0, h * a, w, h * (b - a) + 1); } c.save(); c.translate(w / 2, h / 2); c.scale(h / 200, h / 200); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 4; for (const e of [-1, 1]) { c.save(); c.rotate(e * 0.52); c.beginPath(); c.moveTo(0, -80); c.lineTo(0, 80); c.stroke(); c.beginPath(); c.moveTo(0, -94); c.quadraticCurveTo(10, -78, 0, -58); c.quadraticCurveTo(-10, -78, 0, -94); c.fill(); c.restore(); }
    const S = (r, k) => { c.fillStyle = k; c.beginPath(); c.moveTo(0, -64 * r); c.quadraticCurveTo(54 * r, 0, 0, 64 * r); c.quadraticCurveTo(-54 * r, 0, 0, -64 * r); c.fill(); }; S(1.06, '#fff'); S(1, '#bb1600'); c.save(); c.beginPath(); c.moveTo(0, -64); c.quadraticCurveTo(54, 0, 0, 64); c.quadraticCurveTo(-54, 0, 0, -64); c.clip(); c.fillStyle = '#101010'; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * 30, 0, 17, 42, 0, 0, 7); c.fill(); } c.restore(); S(0.34, '#fff'); c.fillStyle = '#fff'; c.fillRect(-2, -56, 4, 112); c.restore();
  },
  brazil(c, w, h) { const u = h / 14; c.fillStyle = '#009c3b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffdf00'; c.beginPath(); c.moveTo(1.7 * u, h / 2); c.lineTo(w / 2, 1.7 * u); c.lineTo(w - 1.7 * u, h / 2); c.lineTo(w / 2, h - 1.7 * u); c.fill(); c.save(); c.beginPath(); c.arc(w / 2, h / 2, 3.5 * u, 0, 7); c.clip(); c.fillStyle = '#002776'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 0.6 * u; c.beginPath(); c.arc(w / 2 - 2 * u, h, 8.2 * u, 0, 7); c.stroke(); c.fillStyle = '#fff'; for (const [x, y, r] of [[-1.8, 0.6, 0.22], [-1, 1.6, 0.28], [0, 1.1, 0.2], [0.2, 2.2, 0.26], [1.1, 1.4, 0.24], [-0.6, 2.6, 0.18], [1.9, 1.2, 0.2], [1.1, 2.5, 0.18], [0.7, -1.9, 0.24]]) star(c, w / 2 + x * u, h / 2 + y * u, r * u * 1.3); c.restore(); },
  japan(c, w, h) { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#bc002d'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.3, 0, 7); c.fill(); },
};
// A town that belongs to no nation flies its own colour with a white lozenge.
const plain = (c, w, h, i) => { c.fillStyle = TEAMS[i]; c.fillRect(0, 0, w, h); c.fillStyle = '#f4f1ea'; c.beginPath(); c.moveTo(w / 2, h * 0.14); c.lineTo(w * 0.74, h / 2); c.lineTo(w / 2, h * 0.86); c.lineTo(w * 0.26, h / 2); c.fill(); };
const pics = new Map();
export function flagPicture(key) { if (!pics.has(key)) { const e = document.createElement('canvas'), h = 320, w = Math.round(h * (RATIO[key] ?? 1.65)); e.width = w; e.height = h; const c = e.getContext('2d'); if (DRAW[key]) DRAW[key](c, w, h); else plain(c, w, h, +key.slice(1) || 0); pics.set(key, e); } return pics.get(key); }
const urls = new Map(); export const flagURL = (key) => { if (!urls.has(key)) urls.set(key, flagPicture(key).toDataURL()); return urls.get(key); };

export class Flags {
  constructor(scene) { this.scene = scene; this.pool = []; this.n = 0; this.mats = new Map(); this.uT = { value: 0 }; this.uW = { value: 0.2 }; this.geo = new THREE.PlaneGeometry(1, 1, 22, 8).translate(0.5, 0, 0); }
  material(key) {
    let m = this.mats.get(key); if (m) return m; const tex = new THREE.CanvasTexture(flagPicture(key)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; m = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => { s.uniforms.uFt = this.uT; s.uniforms.uFw = this.uW; s.uniforms.uSkyC = U.uSkyC;
      s.vertexShader = `uniform float uFt,uFw; varying float vFold;
        float cloth(vec2 p){ float ph=modelMatrix[3].x*.9+modelMatrix[3].z*.7,x=p.x,a=x*(.55+.45*x)*(.09+.13*uFw),t=uFt*(2.6+uFw*4.5); return a*(sin(t-x*7.4+p.y*1.1+ph)+.42*sin(t*1.63-x*12.7-p.y*2.3+ph*2.)); }
        ` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec2 fp=vec2(uv.x,position.y); float e=.02,z0=cloth(fp),zx=(cloth(fp+vec2(e,0.))-z0)/e,zy=(cloth(fp+vec2(0.,e))-z0)/e; vFold=clamp(zx*.8,-1.,1.); vec3 objectNormal=normalize(vec3(-zx*.8,-zy*.8,1.));').replace('#include <begin_vertex>', 'float hang=1.-min(.94,.25+uFw*1.7); vec3 transformed=vec3(position.x*(1.-hang*.2*uv.x),position.y-uv.x*uv.x*hang*.62-.03*uv.x*sin(uFt*1.7+uv.x*4.),z0);');
      s.fragmentShader = 'varying float vFold; uniform vec3 uSkyC;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec2 w=vMapUv*vec2(190.,120.); diffuseColor.rgb*=.93+.05*sin(w.x*6.283)*sin(w.y*6.283)+.1*vFold;').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*uSkyC*.1;\n#include <opaque_fragment>'); };
    this.mats.set(key, m); return m;
  }
  // `j` is the pole's frame (rows of a rig matrix); the cloth runs along its x axis from (x, y, z), h high.
  put(j, x, y, z, h, key) {
    let o = this.pool[this.n]; if (!o) { o = new THREE.Mesh(this.geo, this.material(key)); o.matrixAutoUpdate = false; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.scene.add(o); this.pool.push(o); } this.n++; o.visible = true; o.material = this.material(key); const w = h * (RATIO[key] ?? 1.65);
    o.matrix.set(j[0] * w, j[1] * h, j[2] * h, j[0] * x + j[1] * y + j[2] * z + j[3], j[4] * w, j[5] * h, j[6] * h, j[4] * x + j[5] * y + j[6] * z + j[7], j[8] * w, j[9] * h, j[10] * h, j[8] * x + j[9] * y + j[10] * z + j[11], 0, 0, 0, 1); o.matrixWorldNeedsUpdate = true;
  }
  end(t, wind) { this.uT.value = t; this.uW.value += (wind - this.uW.value) * 0.02; for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false; this.n = 0; }
}
