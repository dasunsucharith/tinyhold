// The bodies of people. They are made in Blender (tools/blender/wear.py): one small file for each nation and time.
// Everybody who looks alike is drawn in one call. Their joints travel to the graphics card in one shared table, a row for each person.
import * as THREE from 'three';
const BONES = 21, WIDE = BONES * 3 + 5, SIZE = 3, MORPH = 0.05, HAIR = 0.42;
export const NATION = { lanka: 'lanka', temperate: 'england', cold: 'norway', dry: 'egypt', savanna: 'kenya', tropical: 'brazil', east: 'japan' };
export const TIME = [4, 0, 0, 1, 1, 2, 2, 3, 5]; // which wardrobe goes with each age of the world
const B = { pel: 0, ab: 1, ch: 2, nk: 3, hd: 4, ual: 5, fal: 6, hal: 7, fgl: 8, uar: 9, far: 10, har: 11, fgr: 12, tl: 13, sl: 14, fl: 15, tol: 16, tr: 17, sr: 18, fr: 19, tor: 20 };
export const PART = { hair: 1 << 2, hat: 1 << 5, cape: 1 << 6, tash: 1 << 7, sash: 1 << 9 }; // what may be left off
const HEAD = `uniform highp sampler2D uFolk; attribute float aRow; attribute vec4 aP, aJ, aW;
#ifdef FACE
attribute vec4 aBl, aSm, aTa;
#endif
vec4 cell(int n) { return texelFetch(uFolk, ivec2(n, int(aRow + .5)), 0); }
mat3x4 folkBones() { mat3x4 m = mat3x4(0.); for (int k = 0; k < 4; k++) { float w = aW[k]; if (w < .002) continue; int j = int(aJ[k] + .5) * 3; m[0] += cell(j) * w; m[1] += cell(j + 1) * w; m[2] += cell(j + 2) * w; } return m; }
int folkPart() { return int(aP.w * 32767. + .5); }
bool folkOff() { return ((int(cell(${BONES * 3 + 4}).y + .5) >> folkPart()) & 1) == 1; }
vec3 folkPlace(mat3x4 m) { vec4 p = vec4(aP.xyz * ${SIZE.toFixed(1)}, 1.);
#ifdef FACE
  p.xyz += (aBl.xyz * cell(${BONES * 3}).w + aSm.xyz * cell(${BONES * 3 + 1}).w + aTa.xyz * cell(${BONES * 3 + 4}).z) * ${MORPH};
#endif
  return folkOff() ? vec3(0., -900., 0.) : p * m; }
`;
function bodyMaterial(U) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (s) => {
    s.uniforms.uFolk = U; s.vertexShader = HEAD + `attribute vec4 aN; varying vec4 vDye; varying vec3 vTint; varying vec4 vFolk;
` + s.vertexShader.replace('#include <beginnormal_vertex>', 'mat3x4 fm = folkBones(); vec3 objectNormal = normalize(vec4(aN.xyz, 0.) * fm);').replace('#include <begin_vertex>', `vec3 transformed = folkPlace(fm); int fp = folkPart(); vec4 last = cell(${BONES * 3 + 4});
      vTint = fp == 1 ? cell(${BONES * 3}).rgb : fp == 2 || fp == 7 ? cell(${BONES * 3 + 1}).rgb : vec3(1.); vDye = fp == 3 ? cell(${BONES * 3 + 2}) : fp == 4 ? cell(${BONES * 3 + 3}) : vec4(0.);
      vFolk = vec4(aN.w, fp >= 3 && fp <= 9 && fp != 7 && fp != 8 ? last.x : 0., fp == 8 ? 1. : 0., last.w);`);
    s.fragmentShader = 'varying vec4 vDye; varying vec3 vTint; varying vec4 vFolk;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3, .59, .11)); // cloth: another dye of the same weave
        if (abs(vFolk.y) > .01) { float a = cos(vFolk.y), b = sin(vFolk.y); vec3 k = vec3(.57735); c = max(vec3(0.), c * a + cross(k, c) * b + k * dot(k, c) * (1. - a)); c *= min(2., l / max(.004, dot(c, vec3(.3, .59, .11)))); }
        c = mix(c * vTint, vDye.rgb * (.8 + .4 * sqrt(l)), vDye.a); diffuseColor.rgb = c * vFolk.x * vFolk.w; }`)
      .replace('#include <opaque_fragment>', `{ vec3 v = normalize(vViewPosition); float r = 1. - max(dot(v, normal), 0.); outgoingLight += reflectedLight.indirectDiffuse * r * r * r * .55;
        if (vFolk.z > .5) outgoingLight += (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse + .02) * 3. * pow(max(dot(normal, normalize(v + vec3(.25, .45, 0.))), 0.), 90.); }
      #include <opaque_fragment>`);
  }; return m;
}
function depthMaterial(U) { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uFolk = U; s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = folkPlace(folkBones());'); }; m.customProgramCacheKey = () => 'folk'; return m; }

// How people walk, joint by joint, through one stride: from the heel of a foot touching down to the same again. Degrees, after measurements of real walkers.
const curve = (t, v) => { // a smooth loop through the keys, read from a table
  const n = t.length - 1, T = [...t.slice(0, -1).map((x) => x - 100), ...t, ...t.slice(1).map((x) => x + 100)], V = [...v.slice(0, -1), ...v, ...v.slice(1)], L = new Float32Array(129), m = (j) => (V[j + 1] - V[j - 1]) / (T[j + 1] - T[j - 1]);
  for (let k = 0; k < 129; k++) { const u = k / 128 * 100; let i = n; while (T[i + 1] <= u && i < T.length - 3) i++; const h = T[i + 1] - T[i], s = (u - T[i]) / h, a = s * s, b = a * s; L[k] = ((2 * b - 3 * a + 1) * V[i] + (b - 2 * a + s) * h * m(i) + (3 * a - 2 * b) * V[i + 1] + (b - a) * h * m(i + 1)) * Math.PI / 180; }
  return (u) => { const x = (u - Math.floor(u)) * 128, i = x | 0, f = x - i; return L[i] + (L[i + 1] - L[i]) * f; };
};
export const HIP = curve([0, 8, 20, 30, 40, 50, 57, 65, 75, 85, 93, 100], [27, 25, 15, 5, -4, -10, -8, 4, 20, 28, 28.5, 27]), KNEE = curve([0, 7, 14, 22, 32, 40, 48, 55, 62, 70, 76, 84, 92, 97, 100], [4, 13, 17, 14, 7, 5, 9, 21, 43, 60, 60, 41, 14, 4, 4]);
export const ANKLE = curve([0, 5, 9, 15, 30, 42, 48, 55, 61, 67, 76, 88, 100], [1, -5, -5, 0, 6, 10, 9, -4, -17, -13, -1, 1, 1]), TOES = curve([0, 5, 40, 48, 56, 62, 68, 76, 90, 100], [6, 0, 0, 10, 28, 32, 12, 2, 5, 6]);
const AMPS = [0.4, 0.7, 1, 1.3, 1.6];

export class Body { // one kind of person in one nation and time
  constructor(kind, h) {
    this.kind = kind; this.tall = h.tall; this.skin = h.skin; this.hair = h.hair; this.fit = h.fit; this.o = Float32Array.from(h.O.flat()); const O = h.O, d = (a, b) => O[B[a]].map((v, i) => v - O[B[b]][i]);
    this.at = { pel: O[0], ab: d('ab', 'pel'), ch: d('ch', 'ab'), nk: d('nk', 'ch'), hd: d('hd', 'nk') }; for (const q of ['l', 'r']) Object.assign(this.at, { ['ua' + q]: d('ua' + q, 'ch'), ['fa' + q]: d('fa' + q, 'ua' + q), ['ha' + q]: d('ha' + q, 'fa' + q), ['fg' + q]: d('fg' + q, 'ha' + q), ['t' + q]: d('t' + q, 'pel'), ['s' + q]: d('s' + q, 't' + q), ['f' + q]: d('f' + q, 's' + q), ['to' + q]: d('to' + q, 'f' + q) });
    this.TH = -this.at.sl[1]; this.SH = -this.at.fl[1]; const f = O[B.fl], t = O[B.tol]; this.sole = [[0, -f[1], h.heel - f[2]], [0, -f[1], t[2] - f[2]], [0, -t[1], -h.heel * 1.25]]; // heel, ball, and the tip of the toes from the ball
    this.far = AMPS.map((a) => this.travel(a)); this.lod = [];
  }
  // How far one whole stride of a given size carries the body, so that the foot on the ground does not slide.
  travel(amp) {
    const n = 32, pts = (u) => { const L = []; for (const v of [u, u + 0.5]) { const a = -HIP(v) * amp - 0.05, b = a + KNEE(v) * (0.35 + 0.65 * amp), c = b - ANKLE(v), e = c - TOES(v), z = -this.TH * Math.sin(a) - this.SH * Math.sin(b), y = -this.TH * Math.cos(a) - this.SH * Math.cos(b), [h, m, t] = this.sole, P = (q, r, y0, z0) => [y0 + q[1] * Math.cos(r) - q[2] * Math.sin(r), z0 + q[1] * Math.sin(r) + q[2] * Math.cos(r)], up = this.at.tol, k = P(up, c, y, z); L.push(P(h, c, y, z), P(m, c, y, z), P(t, e, k[0], k[1])); } return L; };
    let sum = 0; for (let i = 0; i < n; i++) { const p = pts(i / n), q = pts((i + 1) / n), l0 = Math.min(...p.map((v) => v[0])), l1 = Math.min(...q.map((v) => v[0])); let s = 0, w = 0; p.forEach((v, k) => { const g = Math.exp(-(v[0] - l0 + q[k][0] - l1) / 0.006); s += (v[1] - q[k][1]) * g; w += g; }); sum += s / w; } return sum;
  }
  stride(amp) { const x = Math.max(0, Math.min(3.999, (amp - 0.4) / 0.3)), i = x | 0; return Math.max(0.3, this.far[i] + (this.far[i + 1] - this.far[i]) * (x - i)); }
}
export class Folk {
  constructor(scene) { this.scene = scene; this.packs = new Map(); this.U = { value: null }; this.n = 0; this.table(192); this.near = true; this.depth = [this.defs(depthMaterial(this.U), true), this.defs(depthMaterial(this.U), false)]; this.depth[1].customProgramCacheKey = () => 'folkfar'; this.lods = []; this.load('baby'); }
  defs(m, face) { if (face) m.defines = { ...m.defines, FACE: '' }; return m; }
  table(rows) { const old = this.data; this.rows = rows; this.data = new Float32Array(rows * WIDE * 4); if (old) this.data.set(old); this.U.value?.dispose(); const t = new THREE.DataTexture(this.data, WIDE, rows, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; this.U.value = t; }
  async load(key) {
    const pack = { ready: false, bodies: {} }; this.packs.set(key, pack);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}people/${key}.bin`); if (!res.ok) throw new Error(res.status); const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n;
      await Promise.all(Object.entries(head).map(async ([kind, h]) => { const b = new Body(kind, h); b.lod = await Promise.all(h.lod.map((m, i) => this.make(buf, at, m, i === 0))); pack.bodies[kind] = b; })); pack.ready = true;
    } catch (e) { console.warn('People of', key, 'could not be loaded:', e); }
  }
  async make(buf, at, m, face) {
    const g = new THREE.InstancedBufferGeometry(), raw = (k, T, size, norm) => new THREE.BufferAttribute(new T(buf, at + m[k][0], m[k][1] / T.BYTES_PER_ELEMENT), size, norm), p = raw('p', Int16Array, 4, true), n = raw('n', Int8Array, 4, true); g.setAttribute('position', p); g.setAttribute('aP', p); g.setAttribute('normal', n); g.setAttribute('aN', n); g.setAttribute('uv', raw('u', Uint16Array, 2, true)); g.setAttribute('aJ', raw('j', Uint8Array, 4, false)); g.setAttribute('aW', raw('w', Uint8Array, 4, true)); if (face) { g.setAttribute('aBl', raw('b', Int8Array, 4, true)); g.setAttribute('aSm', raw('s', Int8Array, 4, true)); g.setAttribute('aTa', raw('t', Int8Array, 4, true)); } g.setIndex(raw('i', Uint16Array, 1, false));
    const bmp = await createImageBitmap(new Blob([new Uint8Array(buf, at + m.x[0], m.x[1])], { type: 'image/webp' }), { imageOrientation: 'flipY', colorSpaceConversion: 'none' }), t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
    const mt = this.defs(bodyMaterial(this.U), face); mt.map = t; mt.customProgramCacheKey = () => 'folk' + face; const mesh = new THREE.Mesh(g, mt); mesh.customDepthMaterial = this.depth[face ? 0 : 1]; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false; this.scene.add(mesh); const l = { mesh, n: 0, cap: 0, a: null }; this.room(l, 32); this.lods.push(l); return l;
  }
  room(l, cap) { const old = l.a?.array; l.cap = cap; l.a = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); l.a.setUsage(THREE.DynamicDrawUsage); if (old) l.a.array.set(old); const g = l.mesh.geometry; if (old) { const c = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) if (k !== 'aRow') c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); l.mesh.geometry = c; } l.mesh.geometry.setAttribute('aRow', l.a); }
  // The body for a land, a time and a kind of person. While its file is still on the way, the last clothes of that nation serve, if there are any.
  body(land, era, kind) {
    if (kind === 'baby' || kind === 'pram') return this.packs.get('baby').bodies[kind]; const nation = NATION[land] ?? 'england', key = nation + TIME[era]; const p = this.packs.get(key); if (p?.ready) { this.last ??= {}; this.last[nation] = p; return p.bodies[kind]; } if (!p) this.load(key); return this.last?.[nation]?.bodies[kind];
  }
  // Joints: matrices by name, in the order of B. look: tints and what to leave off.
  put(body, M, L) {
    const l = body.lod[this.near ? 0 : 1]; if (!l) return; if (this.n >= this.rows) this.table(this.rows * 2); if (l.n >= l.cap) this.room(l, l.cap * 2); const row = this.n++, D = this.data, O = body.o; let i = row * WIDE * 4; l.a.array[l.n++] = row;
    for (let b = 0; b < BONES; b++) { const m = M[b] ?? M[0], x = O[b * 3], y = O[b * 3 + 1], z = O[b * 3 + 2]; for (let r = 0; r < 12; r += 4) { D[i++] = m[r]; D[i++] = m[r + 1]; D[i++] = m[r + 2]; D[i++] = m[r + 3] - m[r] * x - m[r + 1] * y - m[r + 2] * z; } }
    const s = L.skin, k = body.skin, h = L.hair; D[i++] = s ? s.r / k[0] : 1; D[i++] = s ? s.g / k[1] : 1; D[i++] = s ? s.b / k[2] : 1; D[i++] = L.blink ?? 0; D[i++] = h ? h.r / HAIR : 1; D[i++] = h ? h.g / HAIR : 1; D[i++] = h ? h.b / HAIR : 1; D[i++] = L.smile ?? 0;
    for (const c of [L.top, L.low]) { D[i++] = c?.r ?? 0; D[i++] = c?.g ?? 0; D[i++] = c?.b ?? 0; D[i++] = c ? L.dye ?? 0.92 : 0; } D[i++] = L.hue ?? 0; D[i++] = L.off ?? 0; D[i++] = L.talk ?? 0; D[i++] = L.shade ?? 1;
  }
  end() {
    const t = this.U.value; if (this.n) t.needsUpdate = true;
    for (const l of this.lods) { l.mesh.visible = l.n > 0; l.mesh.geometry.instanceCount = l.n; if (l.n) { l.a.clearUpdateRanges(); l.a.addUpdateRange(0, l.n); l.a.needsUpdate = true; } l.n = 0; } this.n = 0;
  }
}
