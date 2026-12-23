// The painting itself: every material and every leaf, as plain arrays. It runs in workers while the rest of the game starts.
// Nothing here is downloaded or drawn by hand: it is all seeded noise.
import { hash2 as H, clamp, smooth } from '../core/noise.js';
// Tileable value noise: x,y in cells, wrapping every (px, py) cells.
const RT = new Float32Array(65536); for (let i = 0; i < 65536; i++) RT[i] = H(i & 255, i >> 8, 77);
const vn = (x, y, px, py, s = 0) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = ((X % px) + px) % px, b = (a + 1) % px, c = ((Y % py) + py) % py, d = (c + 1) % py, r = (i, j) => RT[((j * 37 + s * 13) & 255) << 8 | ((i * 5 + j + s * 91) & 255)]; const p = r(a, c), q = r(b, c), e = r(a, d), f = r(b, d); return p + (q - p) * u + (e - p) * v + (p - q - e + f) * u * v; };
const fb = (x, y, f, s = 0) => vn(x * f, y * f, 4 * f, 4 * f, s) * 0.55 + vn(x * f * 2, y * f * 2, 8 * f, 8 * f, s + 1) * 0.3 + vn(x * f * 4, y * f * 4, 16 * f, 16 * f, s + 2) * 0.15;
const h = (i, j, s) => RT[((j & 127) * 2 + s & 255) << 8 | (i * 7 + j * 3 + s * 31) & 255], fr = (v) => v - Math.floor(v), mod = (a, n) => ((a % n) + n) % n;
function voro(x, y, f) { const n = 4 * f; x *= f; y *= f; const X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = h(mod(X + i, n), mod(Y + j, n), 5), w = h(mod(X + i, n), mod(Y + j, n), 9), dx = X + i + 0.15 + q * 0.7 - x, dy = Y + j + 0.15 + w * 0.7 - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = q; } else if (d < b) b = d; } return [Math.sqrt(b) - Math.sqrt(a), id]; }
// Each recipe covers 4x4 cells and returns [brightness, blend towards a second colour, height].
const RECIPES = [
  (x, y) => { const a = fb(x, y, 3), b = vn(x * 14, y * 14, 56, 56, 4); return [0.76 + 0.32 * a + 0.12 * b, 0, a * 0.6 + b * 0.25]; }, // soil
  (x, y) => { const r = Math.floor(y * 6), u = x * 2 + 0.5 * (r % 2), f = fr(u), g = fr(y * 6), e = Math.min(Math.min(f, 1 - f) * 3, Math.min(g, 1 - g)), k = smooth(0.05, 0.17, e + (vn(x * 20, y * 20, 80, 80) - 0.5) * 0.06), id = h(mod(Math.floor(u), 8), r, 3); return [(0.68 + 0.5 * id) * (0.88 + 0.24 * fb(x, y, 7)), 1 - k, k * 0.8 + 0.15 * fb(x, y, 9)]; }, // brick
  (x, y) => { const r = Math.floor(y * 5), f = fr(y * 5), u = x * 0.5 + h(0, r, 6) * 2, j = fr(u), e = Math.min(f, 1 - f), k = Math.min(smooth(0.02, 0.13, e), smooth(0, 0.02, Math.min(j, 1 - j))), g = vn(x * 4, y * 40, 16, 160, r) * 0.6 + vn(x * 2, y * 15, 8, 60, 3) * 0.4; return [(0.70 + 0.36 * h(mod(Math.floor(u), 2), r, 8)) * (0.78 + 0.42 * g) * (0.42 + 0.58 * k), 0, k * 0.8 + g * 0.3]; }, // boards
  (x, y) => { const r = Math.floor(y * 4), u = x * 3 + 0.5 * (r % 2), f = fr(u), g = fr(y * 4), c = 4 * (f - 0.5) * (f - 0.5), lap = smooth(0, 0.12, g + 0.16 * (1 - c) - 0.10), id = h(mod(Math.floor(u), 12), r, 2); return [(0.66 + 0.52 * id) * (0.42 + 0.58 * lap) * (0.88 + 0.24 * fb(x, y, 6)), 0, (1 - g) * 0.8 * lap + 0.4 * (1 - c)]; }, // roof tiles
  (x, y) => { const [d, id] = voro(x, y, 3), k = smooth(0.03, 0.26, d); return [(0.42 + 0.58 * k) * (0.72 + 0.5 * id) * (0.86 + 0.28 * fb(x, y, 7)), 0, k * (0.8 + 0.3 * fb(x, y, 5))]; }, // cobbles
  (x, y) => { const a = fb(x, y, 2), b = vn(x * 24, y * 24, 96, 96), c = Math.abs(vn(x * 1, y * 2, 4, 8, 6) - 0.5) * 2; return [(0.88 + 0.17 * a + 0.05 * b) * (0.90 + 0.10 * smooth(0, 0.03, c)), 0, a * 0.4 + b * 0.14]; }, // plaster
  (x, y) => { const a = vn(x * 26, y * 3, 104, 12), b = vn(x * 10, y * 1.5, 40, 6, 3), l = fr(y * 1.5 + 0.16 * b); return [(0.52 + 0.5 * a + 0.24 * b) * (0.64 + 0.42 * smooth(0, 0.24, l)), 0, a * 0.5 + l * 0.6]; }, // thatch
  (x, y) => { const w = vn(x * 3, y * 3, 12, 12) * 2, a = vn(x * 12 + w, y * 2, 48, 8, 1), k = vn(x * 3, y * 10, 12, 40, 7) > 0.7 ? 1 : 0; return [0.5 + 0.72 * a, k, a]; }, // bark
  (x, y) => { const a = fb(x, y, 2), w = (vn(x * 3, y * 3, 12, 12, 8) - 0.5) * 0.5, [d, id] = voro(x + w * 0.4, y + w * 0.5, 1), [e, j] = voro(x + w * 0.3, y + w * 0.3, 3), l = vn(x * 0.5, y * 9 + w * 6, 2, 36, 3), g = vn(x * 22, y * 22, 88, 88, 4), k = smooth(0, 0.07, d), q = smooth(0, 0.08, e); return [(0.70 + 0.18 * id + 0.10 * j + 0.26 * a + 0.10 * l + 0.06 * g) * (0.66 + 0.34 * k) * (0.88 + 0.12 * q), 0, id * 0.5 + j * 0.22 + a * 0.5 + l * 0.22 + g * 0.05 + k * 0.25]; }, // rock
  (x, y) => { const f = Math.max(Math.abs(fr(x) - 0.5), Math.abs(fr(y) - 0.5)), k = smooth(0.5, 0.465, f); return [(0.93 + 0.1 * vn(x * 3, y * 40, 12, 160)) * (0.68 + 0.32 * k), 0, k * 0.6]; }, // metal
  (x, y) => { const r = Math.floor(y * 2), u = x * 1.5 + 0.5 * (r % 2), f = fr(u), g = fr(y * 2), k = smooth(0.012, 0.07, Math.min(f * 1.3, (1 - f) * 1.3, g, 1 - g)); return [(0.6 + 0.4 * k) * (0.82 + 0.28 * h(mod(Math.floor(u), 6), r, 4)) * (0.9 + 0.18 * fb(x, y, 6)), 0, k * 0.7 + fb(x, y, 6) * 0.1]; }, // paving
  (x, y) => { const f = fr(x), g = fr(y), k = Math.min(f, 1 - f, g, 1 - g) < 0.1 || Math.abs(f - 0.5) < 0.04 || Math.abs(g - 0.5) < 0.035 ? 1 : 0; return [0.5, k, k * 0.7]; }, // window
  (x, y) => { const a = vn(x * 40, y * 40, 160, 160), b = fb(x, y, 1.5); return [0.74 + 0.14 * a + 0.28 * b, 0, a * 0.1 + b * 0.8]; }, // cloth and hide
  (x, y) => { const a = fb(x, y, 3), b = vn(x * 18, y * 18, 72, 72, 3); return [0.76 + 0.26 * a + 0.18 * b, 0, a * 0.5 + b * 0.4]; }, // turf
  (x, y) => { const w = fb(x, y, 1) * 2, a = vn(x * 2 + w, y * 7 + w, 8, 28, 2), b = vn(x * 40, y * 40, 160, 160, 5); return [0.86 + 0.15 * a + 0.1 * b, 0, a * 0.45 + b * 0.12]; }, // sand
];
const RELIEF = [0.9, 1.1, 0.9, 1.5, 1.6, 0.35, 1.0, 1.0, 1.3, 0.6, 0.8, 1.0, 0.6, 0.9, 0.6];
export const LAYERS = RECIPES.length;
export function bakeMaterials(n, from, to) {
  const d = new Uint8Array(n * n * (to - from) * 4), ht = new Float32Array(n * n);
  for (let l = from; l < to; l++) {
    const f = RECIPES[l], o = (l - from) * n * n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [s, m, q] = f(x / n * 4, y / n * 4), i = y * n + x; ht[i] = q; d[o + i * 4] = clamp(s * 127.5, 0, 255); d[o + i * 4 + 1] = m * 255; }
    const k = RELIEF[l] * n / 4 * 0.06; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = ht[y * n + (x + 1) % n] - ht[y * n + (x + n - 1) % n], dy = ht[((y + 1) % n) * n + x] - ht[((y + n - 1) % n) * n + x]; d[o + i * 4 + 2] = clamp(127.5 - dx * k * 127, 0, 255); d[o + i * 4 + 3] = clamp(127.5 - dy * k * 127, 0, 255); }
  }
  return d;
}
// Cards: 0-3 leafy twigs, 4 fir and fern fronds, 5 flower, 6 seed head. Red brightness, green vein or eye, blue a number per leaf, alpha shape.
export function bakeCards(n) {
  const L = 7, d = new Uint8Array(n * n * L * 4), put = (l, x, y, s, g, b, a) => { const i = (l * n * n + y * n + x) * 4; if (a <= d[i + 3] && d[i + 3] > 200) return; if (a < d[i + 3]) return; d[i] = clamp(s, 0, 1) * 255; d[i + 1] = clamp(g, 0, 1) * 255; d[i + 2] = b * 255; d[i + 3] = clamp(a, 0, 1) * 255; };
  const leaf = (l, cx, cy, ang, len, wid, id, over) => { const R = Math.ceil(len * n), ca = Math.cos(ang), sa = Math.sin(ang); for (let y = Math.max(0, Math.floor(cy * n - R)); y < Math.min(n, cy * n + R); y++) for (let x = Math.max(0, Math.floor(cx * n - R)); x < Math.min(n, cx * n + R); x++) { const dx = x / n - cx, dy = y / n - cy, u = (dx * ca + dy * sa) / len, v = (-dx * sa + dy * ca) / wid; if (Math.abs(u) > 1) continue; const w = Math.sqrt(1 - u * u) * (1 - 0.42 * u), e = (w - Math.abs(v)) * wid * n; if (e < -0.5) continue; const i = (l * n * n + y * n + x) * 4; if (over && e > 0.5) d[i + 3] = 0; const vein = Math.max(smooth(0.14, 0, Math.abs(v)), smooth(0.8, 1, Math.sin((u * 1 - Math.abs(v) * 0.5) * 22)) * 0.4); put(l, x, y, 0.42 + id * 0.34 + (v > 0 ? 0.1 : 0) + 0.10 * u, vein, id, e + 0.5); } };
  for (let l = 0; l < 4; l++) { let k = 0; for (let i = 0; i < 46; i++) { const a = H(i, l, 1) * 6.283, r = Math.sqrt(H(i, l, 2)) * 0.40; leaf(l, 0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, a + (H(i, l, 3) - 0.5) * 2.2, 0.085 + H(i, l, 4) * 0.03, 0.040 + H(i, l, 6) * 0.014, H(i, l, 5), true); k++; } }
  for (let i = 0; i < 22; i++) { const y = 0.02 + i / 23, w = 0.47 * (1 - y * 0.72); for (const s of [-1, 1]) leaf(4, 0.5 + s * w * 0.5, y + w * 0.22, s > 0 ? 0.42 : Math.PI - 0.42, w * 0.56, 0.013, 0.35 + H(i, s, 9) * 0.5, false); } for (let y = 0; y < n * 0.97; y++) for (let x = Math.floor(n * 0.485); x < n * 0.515; x++) put(4, x, y, 0.35, 1, 0.3, 1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n - 0.5, v = y / n - 0.5, r = Math.hypot(u, v), a = Math.atan2(v, u), p = Math.pow(Math.abs(Math.cos(a * 2.5)), 0.5), e = (0.48 * (0.45 + 0.55 * p) - r) * n; if (e > -0.5) put(5, x, y, 0.5 + r * 0.7 + 0.12 * Math.sin(a * 25), smooth(0.13, 0.10, r), p, e + 0.5); const q = Math.abs(u), t = y / n, bud = Math.abs(Math.sin(t * 24 + (u > 0 ? 1.6 : 0))), z = (0.2 + 0.24 * bud) * (1 - t * 0.5) - q; if (z * n > -0.5) put(6, x, y, 0.45 + 0.45 * bud, 0, t, z * n + 0.5); }
  return d;
}
export function bakeNoise() { const d = new Uint8Array(65536); for (let i = 0; i < 65536; i++) d[i] = RT[i] * 255; return d; }

// Rippled water, tiling: slope in red and green, height in blue, foam cells in alpha.
export function bakeWater(n) {
  const d = new Uint8Array(n * n * 4), q = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * 4, Y = y / n * 4, a = fb(X, Y, 2, 3), w = 1 - Math.abs(fb(X, Y, 1, 7) - 0.5) * 3; q[y * n + x] = a * 0.62 + w * 0.38; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = q[y * n + (x + 1) % n] - q[y * n + (x + n - 1) % n], dy = q[((y + 1) % n) * n + x] - q[((y + n - 1) % n) * n + x], [e] = voro(x / n * 4 + (fb(x / n * 4, y / n * 4, 3) - 0.5) * 0.5, y / n * 4 + (fb(x / n * 4, y / n * 4, 3, 5) - 0.5) * 0.5, 2); d[i * 4] = clamp(127.5 + dx * 1500, 0, 255); d[i * 4 + 1] = clamp(127.5 + dy * 1500, 0, 255); d[i * 4 + 2] = clamp(q[i] * 255, 0, 255); d[i * 4 + 3] = clamp(e * 255, 0, 255); }
  return d;
}
// Billows for the clouds: a tiling block of puffy cells with finer puffs on top.
export function bakePuff(n) {
  const d = new Uint8Array(n * n * n), cell = (f, s) => { const P = new Float32Array(f * f * f * 3); for (let i = 0; i < P.length; i++) P[i] = H(i, s, 61); return (x, y, z) => { x *= f; y *= f; z *= f; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (mod(Z + k, f) * f * f + mod(Y + j, f) * f + mod(X + i, f)) * 3, a = X + i + P[o] - x, b = Y + j + P[o + 1] - y, c = Z + k + P[o + 2] - z, e = a * a + b * b + c * c; if (e < m) m = e; } return 1 - Math.min(1, Math.sqrt(m)); }; }, A = cell(3, 1), C = cell(6, 2), D = cell(12, 3);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n, Y = y / n, Z = z / n; d[(z * n + y) * n + x] = clamp((A(X, Y, Z) * 0.55 + C(X, Y, Z) * 0.3 + D(X, Y, Z) * 0.15) * 1.35, 0, 1) * 255; }
  return d;
}
